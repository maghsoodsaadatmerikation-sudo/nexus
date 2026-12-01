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

    def test_natural_nonnumeric_requests_are_routed_only_to_configured_model(self):
        from unittest.mock import patch
        class Fixture:
            class BridgeError(Exception): pass
            def __init__(self): self.calls=[]
            def core(self,args): return "Planner instruction"
            def infer(self,model,message,instruction,*,history=None):
                self.calls.append(message)
                return json.dumps({"kind":"answer","text":"Text analysis draft"})
        requests=("Analyze this poem", "این شعر را تحلیل کن",
                  "Make a report on climate policy", "از این داستان گزارش بساز")
        fixture=Fixture()
        with patch.object(live.Handler,"model","fixture"), patch.object(live.Handler,"adapter",fixture):
            for message in requests:
                status,body,_=self.call("POST","/api/local",json.dumps({"message":message}))
                self.assertEqual(status,200)
                result=json.loads(body)
                self.assertEqual(result["kind"],"model_draft")
                self.assertFalse(result["executed"])
            for message in ("Analyze: this poem","Analyze 1, 2 and send email",
                            "Analyze NaN","Analyze Infinity","Analyze 1, foo"):
                self.assertEqual(self.call("POST","/api/local",json.dumps({"message":message}))[0],400)
            status,body,_=self.call("POST","/api/local",json.dumps({"message":"Analyze 1, 2, 3"}))
            self.assertEqual(status,200)
            self.assertEqual(json.loads(body)["steps"][0]["output"]["mean"],2)
        self.assertEqual(fixture.calls,list(requests))
        for message in requests:
            self.assertEqual(self.call("POST","/api/local",json.dumps({"message":message}))[0],400)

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

    def test_relevance_prefers_matching_user_topic_and_preserves_pairs(self):
        history=[
            {"role":"user","content":"پروژهٔ موسيقی نور"},{"role":"assistant","content":"طرح موسیقی"},
            {"role":"user","content":"Private unrelated vacation"},{"role":"assistant","content":"Unrelated itinerary"},
            {"role":"user","content":"ریتم موسیقی نور"},{"role":"assistant","content":"ریتم آرام"},
        ]
        selected,info=live.select_history("موسیقی نور",history)
        self.assertEqual(selected,history[:2]+history[4:])
        self.assertEqual(info,{"selected_turns":2,"available_turns":3,"method":"lexical_overlap"})
        for query in ("مرحله بعد", "گام بعدی", "قدم بعدی", "next", "Weiter",
                      "siguiente paso", "étape suivante", "下一步"):
            selected,info=live.select_history(query,history)
            self.assertEqual(selected,history[-2:])
            self.assertEqual(info["method"],"explicit_continuation")
        selected,info=live.select_history("astronomy",history)
        self.assertEqual(selected,[])
        self.assertEqual(info["selected_turns"],0)

    def test_relevance_caps_pairs_bytes_and_handles_cjk(self):
        history=[]
        for i in range(4):
            history.extend([{"role":"user","content":"music "+str(i)+" x"*1000},
                            {"role":"assistant","content":"y"*3000}])
        # Each pair costs roughly 5 KiB; total input limit is 16 KiB.
        history=history[:6]
        selected,info=live.select_history("music",history)
        self.assertEqual(info["selected_turns"],1)
        self.assertEqual(selected,history[-2:])
        history=[{"role":"user","content":"音楽制作"},{"role":"assistant","content":"作曲"},
                 {"role":"user","content":"料理"},{"role":"assistant","content":"献立"}]
        selected,_=live.select_history("音楽の計画",history)
        self.assertEqual(selected,history[:2])
        history=[turn for i in range(8) for turn in [{"role":"user","content":"music "+str(i)},{"role":"assistant","content":"draft"}]]
        selected,info=live.select_history("music",history)
        self.assertEqual(info["selected_turns"],3)
        self.assertEqual(selected,history[-6:])

    def test_model_receives_selected_context_only(self):
        history=[{"role":"user","content":"music design"},{"role":"assistant","content":"instrumental"},
                 {"role":"user","content":"unrelated confidential topic"},{"role":"assistant","content":"private draft"}]
        class Fixture:
            def core(self,args): return "Planner instruction"
            def infer(self,model,message,instruction,*,history=None):
                self.history=history
                return json.dumps({"kind":"answer","text":"Music answer"})
        fixture=Fixture()
        result=live.model_reply("fixture","music",fixture,history)
        self.assertEqual(fixture.history,history[:2])
        self.assertEqual(result["context"]["selected_turns"],1)
        self.assertFalse(result["executed"])
        result=live.model_reply("fixture","astronomy",fixture,history)
        self.assertIsNone(fixture.history)
        self.assertEqual(result["context"]["selected_turns"],0)

    def test_model_plan_binds_real_user_data_through_http(self):
        class Fixture:
            def core(self,args): return "Planner instruction"
            def infer(self,model,message,instruction,*,history=None):
                return json.dumps({"kind":"workflow","steps":[
                    {"intent":"analyze_data","depends_on":[]},
                    {"intent":"document_export","depends_on":[0]}]})
        plan=live.model_reply("fixture","Please make a statistical document",Fixture())
        self.assertEqual(plan["kind"],"model_plan")
        self.assertEqual(plan["local_input_kind"],"numbers")
        self.assertEqual(plan["summary"]["succeeded"],0)
        status,body,_=self.call("POST","/api/execute-plan",json.dumps({
            "steps":plan["local_plan"],"input":"۱۰، ۲۰، ۳۰"}))
        self.assertEqual(status,200)
        result=json.loads(body)
        self.assertTrue(result["summary"]["all_planned_steps_succeeded"])
        self.assertEqual(result["steps"][0]["output"]["mean"],20)
        self.assertIn("Mean: 20",bytes(result["steps"][1]["output"]["artifact"]["bytes"]).decode())

    def test_selected_text_is_literal_and_dependency_is_real(self):
        steps=[{"intent":"read_file","depends_on":[]},{"intent":"document_export","depends_on":[0]}]
        literal="<script>example</script> /etc/passwd"
        status,body,_=self.call("POST","/api/execute-plan",json.dumps({"steps":steps,"input":literal}))
        self.assertEqual(status,200)
        result=json.loads(body)
        self.assertEqual(result["steps"][0]["output"]["content"],literal)
        html=bytes(result["steps"][1]["output"]["artifact"]["bytes"]).decode()
        self.assertIn("&lt;script&gt;example&lt;/script&gt;",html)
        self.assertTrue(result["summary"]["all_planned_steps_succeeded"])

    def test_selected_plan_rejects_external_actions_and_forged_arguments(self):
        cases=[
            ([{"intent":"email_send","depends_on":[]}],"text"),
            ([{"intent":"run_code","depends_on":[]}],"print(1)"),
            ([{"intent":"read_file","depends_on":[],"path":"/etc/passwd"}],"text"),
            ([{"intent":"analyze_data","depends_on":[]},{"intent":"document_export","depends_on":[True]}],"1,2"),
            ([{"intent":"analyze_data","depends_on":[]}],"1,2 and send"),
        ]
        for steps,value in cases:
            status,_,_=self.call("POST","/api/execute-plan",json.dumps({"steps":steps,"input":value}))
            self.assertEqual(status,400)
        payload=json.dumps({"steps":[{"intent":"analyze_data","depends_on":[]}],"input":"1,2"})
        self.assertEqual(self.call("POST","/api/execute-plan",payload,origin="https://example.invalid")[0],403)

    def test_self_review_revises_using_real_rust_gate(self):
        class Fixture:
            class BridgeError(Exception): pass
            def __init__(self):
                self.responses=iter([
                    {"kind":"answer","text":"Uncorrected answer"},
                    {"findings":[{"kind":"unsupported_claim","severity":"blocking","note":"Unsupported assertion","source_ids":[]}]},
                    {"kind":"answer","text":"Revised answer with uncertainty"},
                    {"findings":[]},
                ])
            def core(self,args,payload=None):
                if payload is None: return "Instruction"
                import subprocess
                result=subprocess.run(["cargo","run","--quiet","--offline","--locked","--example","assistant_model_bridge","--",*args],
                    cwd=live.ROOT,input=json.dumps(payload).encode(),capture_output=True,timeout=120)
                if result.returncode: raise self.BridgeError("review rejected")
                return result.stdout.decode()
            def infer(self,model,message,instruction,*,history=None):
                return json.dumps(next(self.responses))
        result=live.model_reply("fixture","Explain this",Fixture(),self_review=True)
        self.assertEqual(result["text"],"Revised answer with uncertainty")
        self.assertEqual(result["review"]["state"],"no_blocking_findings")
        self.assertEqual(result["review"]["revisions"],1)
        self.assertFalse(result["review"]["independent_verification"])
        self.assertFalse(result["executed"])

    def test_self_review_rejects_fake_source_and_preserves_original(self):
        class Fixture:
            class BridgeError(Exception): pass
            def core(self,args,payload=None):
                if payload is None: return "Instruction"
                import subprocess
                result=subprocess.run(["cargo","run","--quiet","--offline","--locked","--example","assistant_model_bridge","--",*args],
                    cwd=live.ROOT,input=json.dumps(payload).encode(),capture_output=True,timeout=120)
                if result.returncode: raise self.BridgeError("review rejected")
                return result.stdout.decode()
            def infer(self,model,message,instruction,*,history=None):
                return json.dumps({"findings":[{"kind":"uncertainty","severity":"warning","note":"Source","source_ids":["fake"]}]})
        answer,review=live.review_answer("fixture","Question","Original draft",Fixture())
        self.assertEqual(answer,"Original draft")
        self.assertEqual(review["state"],"review_unavailable")
        self.assertFalse(review["independent_verification"])

    def test_self_review_budget_and_repeated_answer(self):
        class Fixture:
            class BridgeError(Exception): pass
            def __init__(self,revised): self.revised=revised;self.calls=0
            def core(self,args,payload=None):
                if payload is None: return "Instruction"
                import subprocess
                result=subprocess.run(["cargo","run","--quiet","--offline","--locked","--example","assistant_model_bridge","--",*args],
                    cwd=live.ROOT,input=json.dumps(payload).encode(),capture_output=True,timeout=120)
                if result.returncode: raise self.BridgeError("review rejected")
                return result.stdout.decode()
            def infer(self,model,message,instruction,*,history=None):
                self.calls+=1
                if self.calls==2: return json.dumps({"kind":"answer","text":self.revised})
                return json.dumps({"findings":[{"kind":"false_completion","severity":"warning","note":"No receipt","source_ids":[]}]})
        fixture=Fixture("Revised")
        answer,review=live.review_answer("fixture","Question","Original",fixture)
        self.assertEqual(fixture.calls,3)
        self.assertEqual(answer,"Revised")
        self.assertEqual(review["state"],"unresolved_at_review_budget")
        fixture=Fixture("Original")
        answer,review=live.review_answer("fixture","Question","Original",fixture)
        self.assertEqual(answer,"Original")
        self.assertEqual(review["state"],"review_interrupted")

    def test_grounded_draft_validates_quotes_through_rust(self):
        class Fixture:
            class BridgeError(Exception): pass
            def __init__(self,proposal): self.proposal=proposal
            def core(self,args,payload=None):
                if payload is None: return "Research instruction"
                import subprocess
                result=subprocess.run(["cargo","run","--quiet","--offline","--locked","--example","assistant_model_bridge","--",*args],
                    cwd=live.ROOT,input=json.dumps(payload,ensure_ascii=False).encode(),capture_output=True,timeout=120)
                if result.returncode: raise self.BridgeError("grounding rejected")
                return result.stdout.decode()
            def infer(self,model,message,instruction,*,history=None):
                self.prompt=json.loads(message)
                return json.dumps(self.proposal,ensure_ascii=False)
        fixture=Fixture({"claims":[{"text":"نتیجه محدود است","citations":[{"source_id":"s1","quote":"داده‌های پژوهش"}]},
                                    {"text":"An interpretation","citations":[]}]})
        result=live.grounded_reply("fixture","What does this say?","مقدمه: داده‌های پژوهش محدودند.",fixture)
        self.assertFalse(result["independent_verification"])
        self.assertEqual(result["report"]["claims"][0]["status"],"exact_quote_matched")
        self.assertEqual(result["report"]["claims"][1]["status"],"no_citation")
        self.assertEqual(fixture.prompt["sources"][0]["id"],"s1")
        self.assertIn("entailment_and_source_quality_unverified",result["report"]["verification"])
        for citation in [{"source_id":"fake","quote":"داده‌های پژوهش"},{"source_id":"s1","quote":"invented"}]:
            fixture.proposal={"claims":[{"text":"Claim","citations":[citation]}]}
            with self.assertRaises(fixture.BridgeError):
                live.grounded_reply("fixture","Question","داده‌های پژوهش",fixture)

    def test_grounded_endpoint_requires_valid_input_and_configured_model(self):
        payload=json.dumps({"question":"Question","excerpt":"Source excerpt"})
        self.assertEqual(self.call("POST","/api/grounded",payload)[0],503)
        self.assertEqual(self.call("POST","/api/grounded",payload,origin="https://example.invalid")[0],403)
        for data in [{"question":"Q","excerpt":""},{"question":"Q","excerpt":"x"*10001},
                     {"question":"Q","excerpt":"text","sources":[{"id":"fake"}]}]:
            self.assertEqual(self.call("POST","/api/grounded",json.dumps(data))[0],400)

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
