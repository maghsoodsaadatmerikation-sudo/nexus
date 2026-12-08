#!/usr/bin/env python3
"""Read only public gateway status. No credentials, prompts or inference."""
import json
import socket
import time
import urllib.request
import urllib.error

URL = "https://nexus-studio-connections.onrender.com/studio-api/public/status"
MAX_BYTES = 16384

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def classify(value):
    if not isinstance(value, dict) or type(value.get("configured")) is not bool:
        return {"state": "INVALID_STATUS"}
    if value.get("authority") != "none" or value.get("provider_access_verified") is not False:
        return {"state": "INVALID_STATUS"}
    attempts = value.get("remaining_process_attempts")
    retry = value.get("retry_after_seconds")
    if type(attempts) is not int or not 0 <= attempts <= 8:
        return {"state": "INVALID_STATUS"}
    if not value["configured"]:
        if attempts != 0 or retry is not None:
            return {"state": "INVALID_STATUS"}
        return {"state": "NOT_CONFIGURED"}
    if type(retry) is not int or not 0 <= retry <= 86400:
        return {"state": "INVALID_STATUS"}
    if (attempts == 0) != (retry > 0):
        return {"state": "INVALID_STATUS"}
    return {"state": "LOCAL_BUDGET_AVAILABLE" if attempts else "LOCAL_BUDGET_EXHAUSTED",
            "remaining_process_attempts": attempts, "retry_after_seconds": retry}

def observe_once(timeout):
    opener = urllib.request.build_opener(NoRedirect())
    try:
        request = urllib.request.Request(URL, headers={"Accept": "application/json", "Cache-Control": "no-cache"})
        with opener.open(request, timeout=timeout) as response:
            if response.status != 200 or response.headers.get_content_type() != "application/json":
                return {"state": "INVALID_STATUS"}
            raw = response.read(MAX_BYTES + 1)
            if len(raw) > MAX_BYTES:
                return {"state": "INVALID_STATUS"}
            return classify(json.loads(raw))
    except urllib.error.HTTPError as error:
        return {"state": "HTTP_ERROR", "http_status": error.code}
    except (socket.timeout, TimeoutError):
        return {"state": "STATUS_TIMEOUT"}
    except urllib.error.URLError as error:
        if isinstance(error.reason, TimeoutError):
            return {"state": "STATUS_TIMEOUT"}
        return {"state": "NETWORK_UNREACHABLE"}
    except ValueError:
        return {"state": "INVALID_STATUS"}
    except OSError:
        return {"state": "NETWORK_UNREACHABLE"}

def observe(fetch=observe_once, pause=time.sleep):
    # A sleeping free web service can need more than 30s to start.
    # Retry only this read-only status GET, never a model request.
    first = fetch(60)
    retryable = (first["state"] in {"STATUS_TIMEOUT", "NETWORK_UNREACHABLE"}
                 or (first["state"] == "HTTP_ERROR"
                     and first.get("http_status") in {502, 503, 504}))
    if not retryable:
        return {**first, "status_attempts": 1}
    pause(2)
    return {**fetch(30), "status_attempts": 2, "first_status_state": first["state"]}

if __name__ == "__main__":
    print(json.dumps({**observe(), "provider_access_verified": False,
                      "inference_performed": False, "authority": "none"}))
