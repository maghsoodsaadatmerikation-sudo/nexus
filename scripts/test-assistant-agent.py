#!/usr/bin/env python3
"""Exercise the actual local CLI with a two-step user-selected sequence."""
import json
import subprocess
import unittest

PROPOSAL = json.dumps({"kind":"workflow","steps":[
    {"intent":"analyze_data","depends_on":[]},
    {"intent":"document_export","depends_on":[0]}
]})

def run(sequence):
    return subprocess.run(
        ["cargo","run","--locked","--quiet","--example","assistant_model_bridge"],
        input=json.dumps({"user_text":"Analyze and report","proposal":PROPOSAL,
                          "sequence":sequence}), text=True, capture_output=True,
        timeout=120
    )

class AgentAcceptance(unittest.TestCase):
    def test_analysis_flows_into_document(self):
        r=run([{"kind":"numbers","step":0,"values":[10,20,30]},
               {"kind":"report_from","step":1,"source":0,"title":"Report"}])
        self.assertEqual(r.returncode,0,r.stderr)
        result=json.loads(r.stdout)
        self.assertEqual([s["state"] for s in result["steps"]],["succeeded","succeeded"])
        self.assertEqual(result["steps"][1]["depends_on"],[0])
        self.assertTrue(result["summary"]["all_planned_steps_succeeded"])
        self.assertEqual(result["summary"]["succeeded"],2)
        html=bytes(result["steps"][1]["output"]["artifact"]["bytes"]).decode()
        self.assertIn("Mean: 20",html)
        self.assertIn("Count: 3",html)

    def test_out_of_order_fails_closed(self):
        r=run([{"kind":"report_from","step":1,"source":0,"title":"Report"}])
        self.assertNotEqual(r.returncode,0)
        self.assertEqual(r.stdout,"")

    def test_plan_alone_is_not_execution(self):
        r=run([])
        self.assertEqual(r.returncode,0,r.stderr)
        result=json.loads(r.stdout)
        self.assertFalse(result["summary"]["all_planned_steps_succeeded"])
        self.assertEqual(result["summary"]["succeeded"],0)
        steps=result["steps"]
        self.assertTrue(all(s["output"] is None for s in steps))
        self.assertEqual([s["state"] for s in steps],["ready_for_review","waiting_for_dependencies"])

if __name__=="__main__":
    unittest.main()
