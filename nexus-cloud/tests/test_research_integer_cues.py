from unittest import TestCase

from research_integer_cues import explicit_research_integer_cues


PROMPT = (
    "Rewrite the following fictional research notes as a polished 75–100-word academic results-and-interpretation paragraph. "
    "Use no heading. Preserve all counts and the distinction between association and causation. "
    "Do not invent p-values, significance, citations, or mechanisms. Notes: 72 participants chose their own group. "
    "18 of 36 participants using a journal and 9 of 36 not using a journal reported better sleep. "
    "Assignment was not randomized. Self-selection may affect the comparison. "
    "The data cannot establish that journaling caused better sleep."
)
PREFIX = "Rewrite this study as an academic paragraph. Preserve all counts. Notes: "


class ResearchIntegerCueTests(TestCase):
    def test_numeric_only_guidance_excludes_instruction_counts_and_raw_text(self):
        plan = explicit_research_integer_cues(PROMPT)
        self.assertEqual(plan.numbers, ("72", "18", "36", "9"))
        self.assertEqual(plan.pairs, (("18", "36"), ("9", "36")))
        hint = plan.guidance(512)
        self.assertIn("72, 18, 36, 9", hint)
        self.assertIn("18 of 36; 9 of 36", hint)
        self.assertNotIn("participants chose their own group", hint)
        self.assertNotIn("75", hint)
        self.assertNotIn("100", hint)
        self.assertEqual(plan.guidance(32), "")

    def test_lexical_checks_do_not_claim_semantic_validity(self):
        plan = explicit_research_integer_cues(PROMPT)
        self.assertEqual(plan.check("18 participants and 9 of 36 reported better sleep.", False), {
            "method": "research-integer-cues-v1", "number_literals_expected": 4,
            "number_literals_found": 3, "pair_cues_expected": 2, "pair_cues_found": 1,
            "status": "missing_cues",
        })
        result = plan.check("Among 72 people, 18/36 and 9 out of 36 reported better sleep.", False)
        self.assertEqual(result["status"], "all_cues_present")
        self.assertEqual(result["pair_cues_found"], 2)
        self.assertEqual(plan.check("172 people, 18 of 136, and 9 out of 36.", False)["number_literals_found"], 3)
        self.assertEqual(plan.check("72% participants, 18 of 36 and 9 of 36.", False)["number_literals_found"], 3)
        self.assertEqual(plan.check("72 people, 18 and 9 of 36.", True)["status"], "incomplete")

    def test_percentages_and_composite_ratios_do_not_pass_integer_cues(self):
        plan = explicit_research_integer_cues(PROMPT)
        for percentage in ("72 %", "72 percent", "72 per cent", "72 ‰"):
            with self.subTest(percentage=percentage):
                result = plan.check(f"{percentage}; 18/36 and 9/36.", False)
                self.assertEqual(result["number_literals_found"], 3)
                self.assertEqual(result["status"], "missing_cues")
        for chained_pair in ("18/36/100", "18 / 36 / 100", "2 / 18/36",
                             "2/18 of 36", "18 of 36 / 100"):
            with self.subTest(chained_pair=chained_pair):
                result = plan.check(f"72 participants; {chained_pair}; 9 of 36.", False)
                self.assertEqual(result["pair_cues_found"], 1)
                self.assertEqual(result["status"], "missing_cues")
        for source in ("72 % improved.", "72 percent improved.", "72 per cent improved."):
            with self.subTest(source=source):
                self.assertIsNone(explicit_research_integer_cues(PREFIX + source))

    def test_worded_integer_cues_and_pairs(self):
        plan = explicit_research_integer_cues(PROMPT)
        live_answer = (
            "Seventy-two participants chose their own group rather than being randomly assigned. "
            "Of the 36 participants who used a journal, 18 reported better sleep, compared with 9 of 36 who did not use a journal. "
            "The 18 of 36 versus 9 of 36 comparison shows a higher rate among journal users, but self-selection may affect this difference. "
            "Association does not establish causation; journal use is linked to self-reported better sleep without proving that journaling caused it."
        )
        self.assertEqual(plan.check(live_answer, False)["status"], "all_cues_present")
        for reply in (
            "Seventy two people; eighteen of thirty-six and nine out of thirty-six.",
            "SEVENTY-TWO people; 18 of thirty-six and nine of 36.",
        ):
            with self.subTest(reply=reply):
                self.assertEqual(plan.check(reply, False)["status"], "all_cues_present")
        for wrong in ("seventy-two percent", "seventy two %", "one hundred and seventy-two",
                      "seventy-two thousand", "seventy-two point five", "negative seventy-two",
                      "seventy-two-thirds", "seventy-two hundred"):
            with self.subTest(wrong=wrong):
                result = plan.check(f"{wrong}; 18 of 36 and 9 of 36.", False)
                self.assertEqual(result["number_literals_found"], 3)
                self.assertEqual(result["status"], "missing_cues")
        result = plan.check("72 people; eighteen of thirty-six / 100 and nine of thirty-six.", False)
        self.assertEqual(result["pair_cues_found"], 1)

    def test_explicit_experiment_counts_are_covered(self):
        prompt = (
            "Write a 60–80-word analytical paragraph summarizing the following fictional experiment. "
            "Preserve all counts and calculate the difference in proportions. Notes: "
            "40 seedlings were randomly assigned. 14 of 20 in treatment and 8 of 20 in control met the criterion."
        )
        plan = explicit_research_integer_cues(prompt)
        self.assertEqual(plan.numbers, ("40", "14", "20", "8"))
        self.assertEqual(plan.pairs, (("14", "20"), ("8", "20")))
        result = plan.check("Forty seedlings; fourteen of twenty and eight of twenty met the criterion.", False)
        self.assertEqual(result["status"], "all_cues_present")
        self.assertEqual(result["number_literals_found"], 4)

    def test_known_browser_wrappers(self):
        wrapper = ("Use the language and script of the latest user request. Honor explicit language requests. "
                   "Avoid unrelated scripts. Preserve names, quotes and code. "
                   "Answer directly; follow explicit word counts and formats.\n\n")
        self.assertEqual(explicit_research_integer_cues(wrapper + PROMPT), explicit_research_integer_cues(PROMPT))
        old = wrapper.replace("Answer directly; follow explicit word counts and formats.",
                              "Answer directly, briefly unless detail is needed.")
        self.assertEqual(explicit_research_integer_cues(old + PROMPT), explicit_research_integer_cues(PROMPT))

    def test_ambiguous_or_unsupported_requests_are_skipped(self):
        for prompt in (
            "Write a poem. Preserve all counts. Notes: 72 participants.",
            "Rewrite this study. Notes: 72 participants.",
            'Explain "Rewrite this study, preserve counts. Notes: 72 participants."',
            "Rewrite this study. Preserve all counts. Notes: 72 participants. Notes: 33 participants.",
            PREFIX + "18.5% of 36 participants improved.",
            PREFIX + "n=1,000 people.",
            PREFIX + "12–15 participants.",
            PREFIX + "15/6/2026 study.",
            PREFIX + "72 people, ۱۸ others.",
            PREFIX + "18 of 0 participants.",
            PREFIX + "36 of 18 participants.",
            PREFIX + "p<5; 72 people.",
            PREFIX + "0.5 mg.",
            PREFIX + "007 subjects.",
            PREFIX + "a" * 4001 + " 72 participants.",
            PREFIX + " ".join(str(i) for i in range(17)),
            PREFIX + " ".join(f"{i} of 20" for i in range(1, 10)),
            PREFIX + "No numbers at all.",
        ):
            with self.subTest(prompt=prompt[:90]):
                self.assertIsNone(explicit_research_integer_cues(prompt))

    def test_numbers_are_unique_and_not_echoed_in_receipt(self):
        plan = explicit_research_integer_cues(PREFIX + "60 participants. 15 of 30 improved; 15 of 30 repeated.")
        self.assertEqual(plan.numbers, ("60", "15", "30"))
        self.assertEqual(plan.pairs, (("15", "30"),))
        self.assertNotIn("60", str(plan.check("15 of 30 improved.", False)))
