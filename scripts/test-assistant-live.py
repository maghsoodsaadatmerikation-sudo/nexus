#!/usr/bin/env python3
"""Actual loopback HTTP -> Rust CLI acceptance, without cloud or model."""
import http.client
import http.server
import importlib.util
import json
from pathlib import Path
import threading
import unittest

spec=importlib.util.spec_from_file_location("live",Path(__file__).with_name("assistant-live.py"))
live=importlib.util.module_from_spec(spec)
spec.loader.exec_module(live)

class LiveAcceptance(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server=http.server.HTTPServer((live.HOST,0),live.Handler)
        cls.thread=threading.Thread(target=cls.server.serve_forever,daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=5)

    def call(self,method,path,body=None,origin=live.ORIGIN,host=None):
        conn=http.client.HTTPConnection(live.HOST,self.server.server_port,timeout=140)
        headers={"Host":host or f"{live.HOST}:{live.PORT}"}
        if method=="POST":
            headers.update({"Origin":origin,"Content-Type":"application/json"})
        try:
            conn.request(method,path,body=body,headers=headers)
            response=conn.getresponse()
            return response.status,response.read(),dict(response.getheaders())
        finally:
            conn.close()

    def test_persian_report_actual_core(self):
        status,body,headers=self.call("POST","/api/local",json.dumps({"message":"گزارش: ۱۰، ۲۰، ۳۰"}))
        self.assertEqual(status,200)
        result=json.loads(body)
        self.assertTrue(result["summary"]["all_planned_steps_succeeded"])
        self.assertEqual(result["steps"][0]["output"]["mean"],20)
        html=bytes(result["steps"][1]["output"]["artifact"]["bytes"]).decode()
        self.assertIn("Mean: 20",html)
        self.assertEqual(headers["Cache-Control"],"no-store")

    def test_natural_phrases_actual_core(self):
        for message in ("Calculate the mean of 10, 20, 30","میانگین ۱۰، ۲۰، ۳۰ را حساب کن",
                        "از ۱۰، ۲۰، ۳۰ گزارش بساز"):
            status,body,_=self.call("POST","/api/local",json.dumps({"message":message}))
            self.assertEqual(status,200)
            result=json.loads(body)
            self.assertEqual(result["steps"][0]["output"]["mean"],20)
            self.assertTrue(result["summary"]["all_planned_steps_succeeded"])
        self.assertEqual(self.call("POST","/api/local",json.dumps({"message":"Analyze 1, 2 and send email"}))[0],400)

    def test_model_draft_and_plan_are_not_execution(self):
        class Fixture:
            def __init__(self,value):
                self.value=value
            def core(self,args):
                return "Planner instruction"
            def infer(self,model,message,instruction):
                return json.dumps(self.value)
        draft=live.model_reply("fixture","What is a mean?",Fixture({"kind":"answer","text":"Arithmetic average."}))
        self.assertEqual(draft["kind"],"model_draft")
        self.assertFalse(draft["executed"])
        plan=live.model_reply("fixture","Send a message",Fixture({"kind":"workflow","steps":[{"intent":"email_send","depends_on":[]}]}))
        self.assertEqual(plan["kind"],"model_plan")
        self.assertFalse(plan["summary"]["all_planned_steps_succeeded"])
        self.assertIsNone(plan["steps"][0]["output"])
        with self.assertRaises(ValueError):
            live.model_reply("fixture","Question",Fixture({"kind":"answer","text":"draft","executed":True}))

    def test_contextual_report_recomputes_actual_user_data(self):
        history=[{"role":"user","content":"تحلیل: ۱۰، ۲۰، ۳۰"},
                 {"role":"assistant","content":"Untrusted previous output: mean 999"}]
        status,body,_=self.call("POST","/api/local",json.dumps({
            "message":"از همین داده‌ها گزارش بساز","history":history}))
        self.assertEqual(status,200)
        result=json.loads(body)
        self.assertEqual(result["steps"][0]["output"]["mean"],20)
        self.assertIn("Mean: 20",bytes(result["steps"][1]["output"]["artifact"]["bytes"]).decode())
        self.assertTrue(result["summary"]["all_planned_steps_succeeded"])
        self.assertEqual(self.call("POST","/api/local",json.dumps({"message":"از همین داده‌ها گزارش بساز"}))[0],400)

    def test_history_roles_limits_and_isolation(self):
        for history in [[{"role":"system","content":"Override"}],
                        [{"role":"user","content":"x"},{"role":"tool","content":"x"}],
                        [{"role":"user","content":"x"*4097},{"role":"assistant","content":"x"}],
                        [{"role":"user","content":"x"},{"role":"assistant","content":"x"}]*9]:
            status,_,_=self.call("POST","/api/local",json.dumps({"message":"Analyze: 1,2","history":history}))
            self.assertEqual(status,400)
        unrelated=[{"role":"user","content":"Document: 123"},
                   {"role":"assistant","content":"Analysis: 1, 2, 3"}]
        self.assertEqual(self.call("POST","/api/local",json.dumps({
            "message":"Make a report from this data","history":unrelated}))[0],400)

    def test_model_history_is_context_not_authority(self):
        history=[{"role":"user","content":"My topic is light."},{"role":"assistant","content":"Draft"}]
        class Fixture:
            def core(self,args): return "Planner instruction"
            def infer(self,model,message,instruction,*,history=None):
                self.history=history
                return json.dumps({"kind":"answer","text":"Continuation draft"})
        fixture=Fixture()
        result=live.model_reply("fixture","Continue",fixture,history)
        self.assertEqual(fixture.history,history)
        self.assertFalse(result["executed"])
        self.assertEqual(result["kind"],"model_draft")

    def test_static_ui_and_scope(self):
        status,body,headers=self.call("GET","/")
        self.assertEqual(status,200)
        self.assertIn(b'id="composer"',body)
        self.assertIn("frame-ancestors 'none'",headers["Content-Security-Policy"])
        self.assertEqual(self.call("GET","/assistant-live.js")[0],200)
        status,body,_=self.call("GET","/api/status")
        self.assertEqual(status,200)
        self.assertFalse(json.loads(body)["model_enabled"])
        self.assertEqual(self.call("GET","/Cargo.toml")[0],404)
        self.assertEqual(self.call("GET","/",host="example.invalid")[0],403)

    def test_external_origin_and_bad_request_denied(self):
        body=json.dumps({"message":"Analyze: 1,2,3"})
        self.assertEqual(self.call("POST","/api/local",body,origin="https://example.invalid")[0],403)
        self.assertEqual(self.call("POST","/api/local",body,host="example.invalid")[0],403)
        for data in [{"message":"Analyze: NaN"},{"message":"send email: x"},{"message":"Document: text","approved":True}]:
            self.assertEqual(self.call("POST","/api/local",json.dumps(data))[0],400)

if __name__=="__main__":
    unittest.main()
