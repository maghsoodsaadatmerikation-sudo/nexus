#!/usr/bin/env python3
"""Supervise a loopback-only Studio with private, reusable gateway credentials.

Run with: uv run --project nexus-cloud --frozen python scripts/run-local-studio.py
This launches the optional Studio adapter, not the Rust constitutional gateway.
"""
import argparse
import errno
import fcntl
import importlib.util
import json
import os
from pathlib import Path
import signal
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parent.parent


def pilot_helpers():
    spec = importlib.util.spec_from_file_location("local_pilot", ROOT / "scripts/run-local-pilot.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--state-dir", type=Path,
                        default=Path.home() / ".local/share/nexus-local-studio")
    parser.add_argument("--port", type=int, default=8000,
                        help="loopback port, or 0 to select a free port")
    args = parser.parse_args()
    if args.port != 0 and not 1024 <= args.port <= 65535:
        parser.error("port must be 0 or between 1024 and 65535")
    process = None
    lock_fd = None
    listener = None
    stopped = False

    def stop(signum, frame):
        nonlocal stopped
        stopped = True
        if process is not None and process.poll() is None:
            process.terminate()

    try:
        # Validate dependencies and provider configuration before creating state.
        sys.path.insert(0, str(ROOT / "nexus-cloud"))
        import uvicorn  # noqa: F401 -- validates the selected Python environment
        import studio_model
        if not (ROOT / "web/studio.html").is_file():
            raise ValueError("Studio HTML is missing; use a complete repository checkout")
        # Use the gateway's exact slot field allowlist. Prefix forwarding would
        # inherit unrelated settings; the old four-field list silently lost
        # streaming, workspace routing and every alternative model.
        provider_names = tuple(
            "NEXUS_MODEL_" + prefix + field
            for prefix in ("", "SECONDARY_", "TERTIARY_")
            for field in studio_model.MODEL_ENV_FIELDS
        )
        provider_env = {name: os.environ[name] for name in provider_names if name in os.environ}
        # Forward the separate local attempt guard without treating it as a
        # provider credential or silently discarding the operator's limit.
        budget_name = studio_model.MODEL_REQUEST_LIMIT_ENV
        budget_env = {budget_name: os.environ[budget_name]} if budget_name in os.environ else {}
        studio_model.parse_model_request_limit(budget_env.get(budget_name))
        connector_names = ("NEXUS_CONNECTOR_GITHUB_REPO", "NEXUS_CONNECTOR_GITHUB_TOKEN",
                           "NEXUS_CONNECTOR_RENDER_SERVICE", "NEXUS_CONNECTOR_RENDER_TOKEN",
                           "NEXUS_CONNECTOR_GITHUB_BRANCH_TOKEN", "NEXUS_CONNECTOR_GITHUB_FILE_TOKEN")
        connector_env = {name: os.environ[name] for name in connector_names if name in os.environ}
        # A saved operator credential, not an ambient Studio token, is used below.
        catalog = studio_model.read_model_catalog({**provider_env, "NEXUS_STUDIO_TOKEN": "x" * 64})
        configured = "primary" in catalog
        requested_slots = {
            slot for slot, prefix in (("primary", "NEXUS_MODEL_"),
                                      ("secondary", "NEXUS_MODEL_SECONDARY_"),
                                      ("tertiary", "NEXUS_MODEL_TERTIARY_"))
            if any(provider_env.get(prefix + field, "") for field in studio_model.MODEL_ENV_FIELDS)
        }
        if requested_slots - catalog.keys():
            raise ValueError("incomplete or invalid model configuration; review NEXUS_MODEL settings")
        helpers = pilot_helpers()
        state = args.state_dir.absolute()
        helpers.private_directory(state)
        # The local pilot has a private state directory already, so use a
        # host-durable counter by default instead of resetting model allowance
        # whenever uvicorn is restarted. Never inherit an arbitrary budget
        # directory override from the ambient shell.
        model_budget_dir = state / "provider-model-budget"
        helpers.private_directory(model_budget_dir)
        lock_fd = os.open(state / "operator.lock",
                          os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW | os.O_NONBLOCK, 0o600)
        helpers.check_private_file(lock_fd)
        try:
            fcntl.flock(lock_fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise ValueError("this Studio state is already in use") from None
        token_path = state / "api-token"
        token = helpers.stored_token(token_path)
        # Reserve the exact socket before spawning: no port-selection/probe race.
        listener = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            listener.bind(("127.0.0.1", args.port))
        except OSError as error:
            if error.errno == errno.EADDRINUSE:
                raise ValueError(f"port {args.port} is already in use; choose another with --port") from None
            raise
        listener.listen(128)
        port = listener.getsockname()[1]
        base = "http://127.0.0.1:" + str(port)
        # Do not inherit core authority tokens, proxy settings, Python injection,
        # external CORS origins or unrelated service credentials into this child.
        env = {"PATH": os.defpath, "LANG": "C.UTF-8", "PYTHONNOUSERSITE": "1",
               "PYTHONDONTWRITEBYTECODE": "1", "NEXUS_STUDIO_TOKEN": token, **provider_env,
               **budget_env, "NEXUS_MODEL_BUDGET_DIR": str(model_budget_dir), **connector_env}
        signal.signal(signal.SIGTERM, stop)
        signal.signal(signal.SIGINT, stop)
        process = subprocess.Popen(
            [sys.executable, "-m", "uvicorn", "main:app", "--app-dir", str(ROOT / "nexus-cloud"),
             "--fd", str(listener.fileno()), "--no-access-log", "--log-level", "error"],
            env=env, cwd=ROOT, pass_fds=(listener.fileno(), lock_fd),
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        # Retain the reserved socket through startup and supervision, so even a
        # child exit cannot redirect probes to a replacement listener. The child
        # independently retains the socket and operator lock if this process dies.
        opener = helpers.local_opener()
        readiness_probe = urllib.request.Request(
            base + "/studio-api/operator-readiness", headers={"Authorization": "Bearer " + token}
        )
        deadline = time.monotonic() + 10
        while not stopped and time.monotonic() < deadline:
            if process.poll() is not None:
                raise ValueError("Studio exited before startup completed")
            try:
                with opener.open(base + "/healthz", timeout=.5) as response:
                    health = json.loads(response.read(4096))
                with opener.open(base + "/studio-api/status", timeout=.5) as response:
                    model = json.loads(response.read(8192))
                if (health != {"status": "ok", "scope": "transport-liveness-only"}
                        or model.get("configured") is not configured or model.get("authority") != "none"):
                    raise ValueError("Studio startup probe returned unexpected metadata")
                model_readiness = "NOT_CONFIGURED"
                if configured:
                    with opener.open(readiness_probe, timeout=.5) as response:
                        diagnostic = json.loads(response.read(4096))
                    model_readiness = diagnostic.get("readiness")
                    if (model_readiness not in {"READY_TO_TEST", "LOCAL_BUDGET_EXHAUSTED",
                                                "LOCAL_BUDGET_UNAVAILABLE"}
                            or diagnostic.get("provider_contact_attempted") is not False
                            or diagnostic.get("authority") != "none"):
                        raise ValueError("Studio model readiness probe returned unexpected metadata")
                if process.poll() is not None:
                    raise ValueError("Studio exited during startup")
                print(json.dumps({"url": base + "/studio", "gateway_pid": process.pid,
                    "state": "ready", "model_configured": configured,
                    "model_readiness": model_readiness,
                    "model_availability": "not-probed", "token_file": str(token_path),
                    "authority": "none"}), flush=True)
                # Poll so a stop request reaches bounded cleanup even if the
                # child ignores SIGTERM; an unbounded wait would never unwind.
                while not stopped:
                    try:
                        code = process.wait(timeout=.2)
                        return 0 if stopped else code if code > 0 else 1
                    except subprocess.TimeoutExpired:
                        continue
                return 0
            except (OSError, json.JSONDecodeError):
                time.sleep(.05)
        if stopped:
            return 0
        raise ValueError("Studio startup timed out")
    except ImportError:
        print("NEXUS LOCAL STUDIO: BLOCKED (run with uv run --project nexus-cloud --frozen python)", file=sys.stderr)
        return 1
    except (OSError, ValueError) as error:
        message = str(error) if isinstance(error, ValueError) else type(error).__name__
        print("NEXUS LOCAL STUDIO: BLOCKED (" + message + ")", file=sys.stderr)
        return 1
    finally:
        if listener is not None:
            listener.close()
        if process is not None and process.poll() is None:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait(timeout=5)
        if lock_fd is not None:
            os.close(lock_fd)


if __name__ == "__main__":
    raise SystemExit(main())
