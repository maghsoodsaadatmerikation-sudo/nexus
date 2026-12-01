"""Synthetic adapter tests; no Ollama service or model download."""
import importlib.util
import json
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("bridge", Path(__file__).with_name("assistant-local-model.py"))
bridge = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bridge)

class Reply:
    status = 200
    def __init__(self, value):
        self.body = json.dumps(value).encode()
    def read(self, size):
        return self.body[:size]

class Connection:
    def __init__(self, reply):
        self.reply = reply
        self.closed = False
        self.sent = None
    def request(self, method, path, body, headers):
        self.sent = (method, path, json.loads(body))
    def getresponse(self):
        return self.reply
    def close(self):
        self.closed = True

class AdapterTests(unittest.TestCase):
    def run_infer(self, reply):
        conn = Connection(reply)
        def factory(host, port, timeout):
            self.assertEqual((host, port, timeout), ("127.0.0.1", 11434, 90))
            return conn
        return conn, lambda: bridge.infer("model:local", "داده‌ها را تحلیل کن", "fixed", factory)

    def test_exact_roles_and_local_endpoint(self):
        proposal = '{"kind":"workflow","steps":[{"intent":"analyze_data","depends_on":[]}]}'
        conn, call = self.run_infer(Reply({"done": True, "done_reason": "stop",
            "message": {"role": "assistant", "content": proposal}}))
        self.assertEqual(call(), proposal)
        method, path, body = conn.sent
        self.assertEqual((method, path), ("POST", "/api/chat"))
        self.assertFalse(body["stream"])
        self.assertEqual(body["messages"], [{"role":"system","content":"fixed"},
            {"role":"user","content":"داده‌ها را تحلیل کن"}])
        self.assertTrue(conn.closed)

    def test_no_redirect_following(self):
        reply = Reply({})
        reply.status = 302
        conn, call = self.run_infer(reply)
        with self.assertRaises(bridge.BridgeError): call()
        self.assertTrue(conn.closed)

    def test_incomplete_and_tool_requests_rejected(self):
        for value in [
            {"done": False},
            {"done": True, "done_reason": "length", "message": {"role":"assistant","content":"{}"}},
            {"done": True, "message": {"role":"assistant","content":"{}", "tool_calls":[{}]}},
            {"done": True, "message": {"role":"user","content":"{}"}},
            {"done": True, "message": {"role":"assistant","content":"x"*(bridge.MAX_PROPOSAL+1)}},
        ]:
            with self.subTest(value=str(value)[:100]):
                conn, call = self.run_infer(Reply(value))
                with self.assertRaises(bridge.BridgeError): call()
                self.assertTrue(conn.closed)

    def test_invalid_input_never_connects(self):
        def forbidden(*args, **kwargs):
            self.fail("unexpected connection")
        for model, text in [("bad model", "hello"), ("ok", " "), ("ok", "x"*(bridge.MAX_REQUEST+1))]:
            with self.assertRaises(bridge.BridgeError):
                bridge.infer(model, text, "fixed", forbidden)

    def test_economy_profile_requests_smaller_budgets_without_silent_truncation(self):
        bridge.configure_resources("economy")
        self.addCleanup(bridge.configure_resources,"standard")
        conn=Connection(Reply({"done":True,"done_reason":"stop",
                               "message":{"role":"assistant","content":'{"kind":"answer","text":"ok"}'}}))
        calls=[]
        def factory(host,port,timeout):
            calls.append((host,port,timeout))
            return conn
        bridge.infer("model:local","Question","Instruction",factory)
        self.assertEqual(calls,[("127.0.0.1",11434,45)])
        self.assertEqual(conn.sent[2]["keep_alive"],0)
        self.assertEqual(conn.sent[2]["options"],{"temperature":0,"num_predict":512,"num_ctx":8192})
        self.assertEqual(conn.sent[2]["messages"][-1]["content"],"Question")
        self.assertTrue(conn.closed)
        with self.assertRaises(bridge.BridgeError):
            bridge.infer("model:local","x"*12000,"Instruction",factory)
        self.assertEqual(len(calls),1)
        with self.assertRaises(bridge.BridgeError):
            bridge.configure_resources("unlimited")

    def test_exact_benchmark_checks_types_duplicates_and_no_extra_keys(self):
        for raw in ('{"answer":true}','{"answer":1.0}','{"answer":1,"answer":1}','{"answer":1,"other":2}'):
            self.assertFalse(bridge.benchmark_matches(raw,1))
        self.assertTrue(bridge.benchmark_matches('{"answer":1}',1))
        self.assertTrue(bridge.benchmark_matches('{"answer":false}',False))

    def test_benchmark_measures_only_fixed_probes_and_does_not_change_routing(self):
        answers={q:a for _,_,q,a in bridge.BENCHMARK_PROBES}
        calls=[]
        def fixture(model, question, instruction):
            calls.append((model,question))
            self.assertEqual(instruction,bridge.BENCHMARK_INSTRUCTION)
            if model=="unavailable":
                raise bridge.BridgeError("offline")
            return json.dumps({"answer":answers[question]},ensure_ascii=False)
        out=bridge.benchmark(["local","unavailable"],fixture,clock=lambda:1.0)
        self.assertFalse(out["routing_changed"])
        self.assertEqual(out["reports"][0]["passed"],len(answers))
        self.assertEqual(out["reports"][1]["unavailable"],len(answers))
        self.assertIsNone(out["reports"][1]["median_completed_ms"])
        self.assertEqual(len(calls),2*len(answers))
        self.assertNotIn("question",out["reports"][0]["probes"][0])
        for models in (["x","x:latest"],["cloud-model"],["bad model"],[]):
            with self.assertRaises(bridge.BridgeError):
                bridge.benchmark(models,fixture)

if __name__ == "__main__":
    unittest.main()
