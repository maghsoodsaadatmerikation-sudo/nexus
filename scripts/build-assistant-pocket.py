#!/usr/bin/env python3
"""Build a self-contained offline browser toolkit from reviewed NEXUS sources."""
import argparse
import base64
import hashlib
from pathlib import Path
import re

ROOT=Path(__file__).resolve().parents[1]
SCRIPTS=("studio-core.js","assistant-live-memory.js","assistant-pocket.js","assistant-live.js")
# Allow the shared encrypted recovery UI while keeping a strict portable size cap.
MAX_BYTES=120_000

def build():
    html=(ROOT/"web/assistant-live.html").read_text(encoding="utf-8")
    old=''.join(f'<script src="/{name}"></script>' for name in SCRIPTS)
    if html.count(old)!=1:
        raise ValueError("unexpected shell script contract")
    scripts=[]
    hashes=[]
    for name in SCRIPTS:
        content=(ROOT/"web"/name).read_text(encoding="utf-8")
        if name=="assistant-live.js":
            # The offline engine only returns local workflow results. Exclude
            # server-only model/research renderers, not storage, transport or safety checks.
            begin=" // BEGIN ONLINE-ONLY RESEARCH RENDERERS\n"
            end=" // END ONLINE-ONLY RESEARCH RENDERERS\n"
            if content.count(begin)!=1 or content.count(end)!=1:
                raise ValueError("unexpected online-only renderer boundary")
            before,rest=content.split(begin,1)
            if end not in rest:
                raise ValueError("invalid online-only renderer order")
            _,after=rest.split(end,1)
            content=before+after
        if re.search(r"</script",content,re.I):
            raise ValueError("unsafe inline script boundary")
        hashes.append("'sha256-"+base64.b64encode(hashlib.sha256(content.encode()).digest()).decode()+"'")
        scripts.append("<script>"+content+"</script>")
    policy="default-src 'none'; script-src "+" ".join(hashes)+"; style-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'"
    meta='<meta http-equiv="Content-Security-Policy" content="'+policy+'">'
    if html.count("<head>")!=1:
        raise ValueError("unexpected head")
    if html.count('<html lang="en" dir="ltr">')!=1:
        raise ValueError("unexpected execution marker")
    html=html.replace('<html lang="en" dir="ltr">','<html lang="en" dir="ltr" data-execution="offline">')
    html=html.replace("<head>","<head>"+meta).replace(old,"".join(scripts))
    html=html.replace("<title>NEXUS Local Workspace</title>","<title>NEXUS Pocket — offline toolkit</title>")
    result=html.encode("utf-8")
    if len(result)>MAX_BYTES:
        raise ValueError("pocket size budget exceeded")
    return result

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",type=Path,required=True)
    args=parser.parse_args()
    payload=build()
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_bytes(payload)
    print(f"Pocket: {len(payload)} bytes; SHA-256 {hashlib.sha256(payload).hexdigest()}")

if __name__=="__main__":
    main()
