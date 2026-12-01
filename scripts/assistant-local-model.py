#!/usr/bin/env python3
"""Opt-in loopback Ollama inference -> validated NEXUS local planning.

No credentials, automatic download, cloud fallback, shell execution, or
automatic tool calls. The user must run an already-installed local model.
"""
import argparse
import http.client
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
MAX_REQUEST = 16_384
MAX_HTTP = 131_072
MAX_PROPOSAL = 24_576
MAX_INPUT = 196_608
MODEL_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9_.:/-]{0,127}\Z")

class BridgeError(Exception):
    pass

def infer(model, question, instruction, connection_factory=http.client.HTTPConnection, *, history=None):
    if not MODEL_RE.fullmatch(model):
        raise BridgeError("invalid local model name")
    if not question.strip() or len(question.encode("utf-8")) > MAX_REQUEST:
        raise BridgeError("invalid request size")
    history = [] if history is None else history
    if not isinstance(history,list) or len(history)>16 or len(history)%2:
        raise BridgeError("invalid history")
    total=0
    for i,turn in enumerate(history):
        if not isinstance(turn,dict) or set(turn)!={"role","content"} or turn["role"]!=("user" if i%2==0 else "assistant"):
            raise BridgeError("invalid history role")
        content=turn["content"]
        if not isinstance(content,str) or not content.strip():
            raise BridgeError("invalid history content")
        n=len(content.encode("utf-8"))
        total+=n
        if n>4096 or total>16384:
            raise BridgeError("history limit")
    # Fixed loopback endpoint. No proxy, redirects, provider token or remote URL.
    conn = connection_factory("127.0.0.1", 11434, timeout=90)
    try:
        body = json.dumps({
            "model": model, "stream": False, "format": "json",
            "messages": [
                {"role": "system", "content": instruction},
                *history,
                {"role": "user", "content": question},
            ],
            "options": {"temperature": 0, "num_predict": 1024},
        }, ensure_ascii=False).encode("utf-8")
        conn.request("POST", "/api/chat", body=body,
                     headers={"Content-Type": "application/json"})
        response = conn.getresponse()
        if response.status != 200:
            raise BridgeError("local model request rejected")
        raw = response.read(MAX_HTTP + 1)
        if len(raw) > MAX_HTTP:
            raise BridgeError("model response too large")
        result = json.loads(raw)
        if not isinstance(result, dict) or result.get("done") is not True:
            raise BridgeError("incomplete model response")
        if result.get("done_reason") not in (None, "stop"):
            raise BridgeError("model response did not stop normally")
        message = result.get("message")
        if not isinstance(message, dict) or message.get("role") != "assistant" or message.get("tool_calls"):
            raise BridgeError("unexpected model message")
        proposal = message.get("content")
        if not isinstance(proposal, str) or not proposal.strip() or len(proposal.encode("utf-8")) > MAX_PROPOSAL:
            raise BridgeError("invalid proposal size")
        return proposal
    except (OSError, http.client.HTTPException, ValueError, UnicodeError) as exc:
        raise BridgeError("local inference failed") from exc
    finally:
        conn.close()

def core(arguments=(), payload=None):
    cmd = ["cargo", "run", "--quiet", "--offline", "--locked",
           "--example", "assistant_model_bridge", "--", *arguments]
    try:
        data = None if payload is None else json.dumps(payload, ensure_ascii=False).encode("utf-8")
        if data is not None and len(data) > MAX_INPUT:
            raise BridgeError("core input too large")
        result = subprocess.run(cmd, cwd=ROOT, input=data, capture_output=True,
                                timeout=120, check=False)
        if result.returncode:
            raise BridgeError("core rejected request or offline build unavailable")
        return result.stdout.decode("utf-8")
    except (OSError, subprocess.TimeoutExpired, UnicodeError) as exc:
        raise BridgeError("core unavailable") from exc

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", required=True, help="already installed local Ollama model")
    args = parser.parse_args()
    # Read a bounded UTF-8 request from stdin, not a process argument or history.
    try:
        raw = sys.stdin.buffer.read(MAX_REQUEST + 1)
        if len(raw) > MAX_REQUEST:
            raise BridgeError("request too large")
        question = raw.decode("utf-8")
        instruction = core(("--instruction",))
        proposal = infer(args.model, question, instruction)
        # No tool execution in this entrypoint: only validated workflow preview.
        result = core(payload={"user_text": question, "proposal": proposal})
        print(result.strip())
    except (BridgeError, UnicodeError) as exc:
        print(str(exc), file=sys.stderr)
        return 1
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
