#!/usr/bin/env python3
"""Cumulative acceptance for actual local outputs through the unified CLI."""
import json
import subprocess
import unittest

def run(steps, sequence, independent=False, corrections=None):
    args=["cargo", "run", "--locked", "--quiet", "--example", "assistant_model_bridge"]
    if corrections is not None:
        args += ["--", "--recover-local"]
    elif independent:
        args += ["--", "--continue-independent"]
    payload={"user_text":"Local project", "proposal":json.dumps({"kind":"workflow","steps":steps}),"sequence":sequence}
    if corrections is not None:
        payload["corrections"]=corrections
    result = subprocess.run(
        args,
        input=json.dumps(payload),
        text=True, capture_output=True, timeout=120
    )
    return result

def step(intent, deps=()):
    return {"intent":intent,"depends_on":list(deps)}

class UnifiedAcceptance(unittest.TestCase):
    def test_science_patch_music_and_report_in_one_session(self):
        r=run([step("analyze_data"),step("document_export",[0]),
               step("code_edit"),step("music"),step("document_export",[2])], [
            {"kind":"paired","step":0,"before":[0]*6,"after":[1,2,3,4,5,6]},
            {"kind":"report_from","step":1,"source":0,"title":"Paired analysis"},
            {"kind":"code_patch","step":2,"original":"x=1","edits":[{"start":2,"end":3,"expected":"1","replacement":"2"}]},
            {"kind":"melody","step":3,"bpm":120,"notes":[{"pitch":60,"velocity":80,"duration_ticks":480,"rest_ticks":0}]},
            {"kind":"report_from","step":4,"source":2,"title":"Patch report"},
        ])
        self.assertEqual(r.returncode,0,r.stderr)
        out=json.loads(r.stdout)
        self.assertEqual(out["summary"]["succeeded"],5)
        self.assertTrue(out["summary"]["all_planned_steps_succeeded"])
        outputs=[s["output"] for s in out["steps"]]
        self.assertEqual(outputs[0]["result"]["p_value"],0.03125)
        self.assertIn("0.03125",bytes(outputs[1]["artifact"]["bytes"]).decode())
        self.assertEqual(outputs[2]["result"]["source"],"x=2")
        self.assertFalse(outputs[2]["result"]["compilation_verified"])
        self.assertFalse(outputs[2]["result"]["tests_verified"])
        self.assertTrue(bytes(outputs[3]["artifact"]["bytes"]).startswith(b"MThd"))
        self.assertIn("not been verified",bytes(outputs[4]["artifact"]["bytes"]).decode())

    def test_combined_report_synthesizes_actual_outputs(self):
        plan=[step("read_file"),step("analyze_data"),step("code_edit"),step("document_export",[0,1,2])]
        sequence=[
            {"kind":"text","step":0,"text":"Project context"},
            {"kind":"numbers","step":1,"values":[10,20,30]},
            {"kind":"code_patch","step":2,"original":"x=1","edits":[{"start":2,"end":3,"expected":"1","replacement":"2"}]},
            {"kind":"report_all","step":3,"title":"Combined report"},
        ]
        r=run(plan,sequence)
        self.assertEqual(r.returncode,0,r.stderr)
        out=json.loads(r.stdout)
        self.assertTrue(out["summary"]["all_planned_steps_succeeded"])
        html=bytes(out["steps"][3]["output"]["artifact"]["bytes"]).decode()
        for value in ("Project context","Mean: 20","x=2","not been verified"):
            self.assertIn(value,html)
        r=run(plan,sequence[:2]+sequence[3:])
        self.assertNotEqual(r.returncode,0)
        self.assertEqual(r.stdout,"")

    def test_partial_execution_never_appears_complete(self):
        r=run([step("read_file"),step("email_send",[0]),step("document_export",[1])],
              [{"kind":"text","step":0,"text":"local text"}])
        self.assertEqual(r.returncode,0,r.stderr)
        out=json.loads(r.stdout)
        self.assertFalse(out["summary"]["all_planned_steps_succeeded"])
        self.assertEqual((out["summary"]["succeeded"],out["summary"]["unavailable"],out["summary"]["blocked"]),(1,1,1))
        self.assertIsNone(out["steps"][1]["output"])

    def test_independent_mode_orders_steps_and_preserves_partial_success(self):
        plan=[step("code_edit"),step("document_export",[0]),step("analyze_data"),
              step("document_export",[2]),step("email_send",[2])]
        sequence=[
            {"kind":"report_from","step":3,"source":2,"title":"Numbers"},
            {"kind":"text","step":4,"text":"Never send"},
            {"kind":"numbers","step":2,"values":[10,20,30]},
            {"kind":"report_from","step":1,"source":0,"title":"Invalid patch"},
            {"kind":"code_patch","step":0,"original":"x=1",
             "edits":[{"start":2,"end":3,"expected":"9","replacement":"2"}]},
        ]
        r=run(plan,sequence,independent=True)
        self.assertEqual(r.returncode,0,r.stderr)
        out=json.loads(r.stdout)
        self.assertEqual([s["state"] for s in out["steps"]],
                         ["failed","blocked_by_dependency","succeeded","succeeded","unavailable"])
        self.assertFalse(out["summary"]["all_planned_steps_succeeded"])
        self.assertEqual(out["summary"]["succeeded"],2)
        self.assertEqual(out["steps"][2]["output"]["mean"],20)
        self.assertIn("Mean: 20",bytes(out["steps"][3]["output"]["artifact"]["bytes"]).decode())
        self.assertTrue(all(out["steps"][i]["output"] is None for i in [0,1,4]))

    def test_independent_mode_rejects_duplicate_and_unknown_selections(self):
        plan=[step("analyze_data")]
        selected={"kind":"numbers","step":0,"values":[1,2]}
        for sequence in ([selected,selected],[{**selected,"step":1}]):
            r=run(plan,sequence,independent=True)
            self.assertNotEqual(r.returncode,0)
            self.assertEqual(r.stdout,"")

    def test_independent_mode_does_not_invent_missing_inputs(self):
        plan=[step("analyze_data"),step("document_export",[0]),step("read_file")]
        r=run(plan,[{"kind":"report_from","step":1,"source":0,"title":"Missing"},
                    {"kind":"text","step":2,"text":"Independent"}],independent=True)
        self.assertEqual(r.returncode,0,r.stderr)
        out=json.loads(r.stdout)
        self.assertEqual([s["state"] for s in out["steps"]],
                         ["ready_for_review","waiting_for_dependencies","succeeded"])
        self.assertFalse(out["summary"]["all_planned_steps_succeeded"])

    def test_host_supplied_correction_recovers_once_and_unlocks_dependencies(self):
        plan=[step("code_edit"),step("document_export",[0])]
        bad={"kind":"code_patch","step":0,"original":"x=1",
             "edits":[{"start":2,"end":3,"expected":"9","replacement":"2"}]}
        good={**bad,"edits":[{"start":2,"end":3,"expected":"1","replacement":"2"}]}
        sequence=[bad,{"kind":"report_from","step":1,"source":0,"title":"Patch"}]
        r=run(plan,sequence,corrections=[good])
        self.assertEqual(r.returncode,0,r.stderr)
        out=json.loads(r.stdout)
        self.assertTrue(out["summary"]["all_planned_steps_succeeded"])
        self.assertEqual(out["diagnostics"],[{"step":0,"attempt":1,"reason":"patch_rejected","corrected":True}])
        self.assertEqual(out["steps"][0]["output"]["result"]["source"],"x=2")
        r=run(plan,sequence,corrections=[bad])
        self.assertEqual(r.returncode,0,r.stderr)
        out=json.loads(r.stdout)
        self.assertEqual([s["state"] for s in out["steps"]],["failed","blocked_by_dependency"])
        self.assertEqual(len(out["diagnostics"]),2)
        for corrections in ([good,good],[{"kind":"text","step":0,"text":"not a patch"}]):
            self.assertNotEqual(run(plan,sequence,corrections=corrections).returncode,0)
        out=json.loads(run(plan,[good,sequence[1]],corrections=[bad]).stdout)
        self.assertEqual(out["unused_corrections"],[0])
        self.assertEqual(out["diagnostics"],[])

    def test_recovery_completes_independent_work_before_retry_without_replay(self):
        plan=[step("code_edit"),step("document_export",[0]),step("analyze_data"),step("document_export",[2])]
        bad={"kind":"code_patch","step":0,"original":"x=1",
             "edits":[{"start":2,"end":3,"expected":"9","replacement":"2"}]}
        good={**bad,"edits":[{"start":2,"end":3,"expected":"1","replacement":"2"}]}
        sequence=[bad,{"kind":"report_from","step":1,"source":0,"title":"Patch"},
                  {"kind":"numbers","step":2,"values":[1,2,3]},
                  {"kind":"report_from","step":3,"source":2,"title":"Numbers"}]
        r=run(plan,sequence,corrections=[good])
        self.assertEqual(r.returncode,0,r.stderr)
        out=json.loads(r.stdout)
        self.assertEqual(out["execution_order"],[{"step":0,"attempt":1},{"step":2,"attempt":1},
                         {"step":3,"attempt":1},{"step":0,"attempt":2},{"step":1,"attempt":1}])
        self.assertTrue(out["summary"]["all_planned_steps_succeeded"])
        self.assertEqual(out["steps"][2]["output"]["mean"],2)
        self.assertEqual(out["steps"][0]["output"]["result"]["source"],"x=2")

    def test_stale_edit_fails_closed(self):
        r=run([step("code_edit")],[{"kind":"code_patch","step":0,"original":"x=1",
            "edits":[{"start":2,"end":3,"expected":"9","replacement":"2"}]}])
        self.assertNotEqual(r.returncode,0)
        self.assertEqual(r.stdout,"")

if __name__=="__main__":
    unittest.main()
