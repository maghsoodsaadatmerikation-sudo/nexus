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

    def test_static_ui_and_scope(self):
        status,body,headers=self.call("GET","/")
        self.assertEqual(status,200)
        self.assertIn(b'id="composer"',body)
        self.assertIn("frame-ancestors 'none'",headers["Content-Security-Policy"])
        self.assertEqual(self.call("GET","/assistant-live.js")[0],200)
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
