#!/usr/bin/env python3
"""Local-only browser entry point for the Rust assistant. No hosted deployment."""
import http.server
import json
import math
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
HOST = "127.0.0.1"
PORT = 8765
ORIGIN = f"http://{HOST}:{PORT}"
MAX_BODY = 49152

def request_for(message):
    """Deliberately limited command grammar, not natural-language inference."""
    if not isinstance(message, str) or not message.strip() or len(message.encode("utf-8")) > 16384:
        raise ValueError("invalid input")
    command, sep, body = message.partition(":")
    if not sep:
        command, sep, body = message.partition("：")
    command = command.strip().lower()
    body = body.strip()
    if not sep or not body:
        raise ValueError("unknown command")
    if command in ("analyze", "report", "تحلیل", "گزارش"):
        # Explicit comma/whitespace separated decimal numbers, no evaluation.
        parts = re.split(r"[,،;\s]+", body)
        if not 1 <= len(parts) <= 5000:
            raise ValueError("invalid count")
        values = [float(p) for p in parts]
        if not all(math.isfinite(x) for x in values):
            raise ValueError("nonfinite")
        steps = [{"intent":"analyze_data","depends_on":[]}]
        sequence = [{"kind":"numbers","step":0,"values":values}]
        if command in ("report", "گزارش"):
            steps.append({"intent":"document_export","depends_on":[0]})
            sequence.append({"kind":"report_from","step":1,"source":0,
                             "title":"Data report"})
    elif command in ("document", "سند"):
        steps = [{"intent":"document_export","depends_on":[]}]
        sequence = [{"kind":"document","step":0,"title":"Document","body":body}]
    elif command in ("read", "خواندن"):
        steps = [{"intent":"read_file","depends_on":[]}]
        sequence = [{"kind":"text","step":0,"text":body}]
    else:
        raise ValueError("unknown command")
    return {"user_text":message,"proposal":json.dumps({"kind":"workflow","steps":steps}),
            "sequence":sequence}

def run_core(payload):
    result = subprocess.run(
        ["cargo","run","--quiet","--offline","--locked","--example","assistant_model_bridge"],
        cwd=ROOT, input=json.dumps(payload,ensure_ascii=False).encode("utf-8"),
        capture_output=True, timeout=120, check=False)
    if result.returncode or len(result.stdout)>2_000_000:
        raise ValueError("core unavailable")
    return json.loads(result.stdout)

class Handler(http.server.BaseHTTPRequestHandler):
    core = staticmethod(run_core)

    def setup(self):
        super().setup()
        self.connection.settimeout(10)

    def log_message(self, *args):
        pass  # No prompt, response or request logging.

    def reply(self, status, body, mime="application/json; charset=utf-8"):
        self.send_response(status)
        self.send_header("Content-Type",mime)
        self.send_header("Content-Length",str(len(body)))
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Referrer-Policy","no-referrer")
        self.send_header("Content-Security-Policy",
                         "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
        self.send_header("Connection","close")
        self.end_headers()
        self.close_connection=True
        self.wfile.write(body)

    def failure(self,status,code):
        self.reply(status,json.dumps({"error":code}).encode())

    def valid_host(self):
        return self.headers.get_all("Host")==[f"{HOST}:{PORT}"]

    def do_GET(self):
        if not self.valid_host():
            return self.failure(403,"forbidden")
        files={"/":("assistant-live.html","text/html; charset=utf-8"),
               "/assistant-live.js":("assistant-live.js","text/javascript; charset=utf-8")}
        if self.path not in files:
            return self.failure(404,"not_found")
        name,mime=files[self.path]
        self.reply(200,(ROOT/"web"/name).read_bytes(),mime)

    def do_POST(self):
        if not self.valid_host() or self.headers.get_all("Origin")!=[ORIGIN]:
            return self.failure(403,"forbidden")
        if self.path!="/api/local":
            return self.failure(404,"not_found")
        if self.headers.get_all("Content-Type")!=["application/json"] or self.headers.get("Transfer-Encoding") is not None:
            return self.failure(415,"invalid_content_type")
        lengths=self.headers.get_all("Content-Length")
        if not lengths or len(lengths)!=1 or not lengths[0].isascii() or not lengths[0].isdigit() or len(lengths[0])>6:
            return self.failure(400,"invalid_length")
        length=int(lengths[0])
        if not 1<=length<=MAX_BODY:
            return self.failure(413,"input_limit")
        try:
            raw=self.rfile.read(length)
            if len(raw)!=length:
                raise ValueError("incomplete")
            data=json.loads(raw)
            if not isinstance(data,dict) or set(data)!={"message"}:
                raise ValueError("invalid schema")
            payload=request_for(data["message"])
        except (ValueError,TypeError,OverflowError,OSError):
            return self.failure(400,"invalid_request")
        try:
            result=self.core(payload)
            body=json.dumps(result,ensure_ascii=False,allow_nan=False).encode("utf-8")
            if len(body)>2_000_000:
                raise ValueError("output limit")
        except (ValueError,OSError,subprocess.TimeoutExpired):
            return self.failure(503,"core_unavailable")
        self.reply(200,body)

def main():
    # Fixed loopback, never bind public interfaces or accept a remote URL.
    with http.server.HTTPServer((HOST,PORT),Handler) as server:
        print("NEXUS local workspace:",ORIGIN,flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

if __name__=="__main__":
    main()
