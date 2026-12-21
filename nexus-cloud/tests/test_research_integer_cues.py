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

    def test_captured_815_denominator_first_reply_is_not_a_missing_pair(self):
        plan = explicit_research_integer_cues(PROMPT)
        live = (
            "Seventy-two participants chose their own group, and assignment was not randomized. "
            "Of 36 participants using a journal, 18 reported better sleep; "
            "of 36 not using a journal, 9 reported better sleep. "
            "These figures show an association between journaling and self-reported sleep improvement among self-selected participants. "
            "Because groups were not randomly assigned, self-selection may affect the comparison. "
            "The data cannot establish that journaling caused better sleep."
        )
        self.assertEqual(len(live.split()), 65)
        self.assertEqual(plan.check(live, False)["pair_cues_found"], 2)
        self.assertEqual(plan.check(live, False)["status"], "all_cues_present")
        self.assertEqual(plan.check(live, True)["status"], "incomplete")
        self.assertEqual(plan.check(
            "Seventy-two people. Among the thirty-six participants, eighteen reported better sleep; "
            "of thirty-six non-users, nine reported better sleep.", False)["status"], "all_cues_present")

    def test_reverse_pairs_do_not_bridge_unrelated_numeric_fragments(self):
        plan = explicit_research_integer_cues(PROMPT)
        for malformed in (
            "Of 36 participants, 18 percent reported improvement",
            "Of 36 participants, 18.5 reported improvement",
            "Of 36 participants, 18 of 20 reported improvement",
            "Of 36 participants, 18 million people reported improvement",
            "Of 36 participants. 18 reported improvement",
            "Of 36 participants and 5 staff, 18 reported improvement",
            "Of 36 participants and staff, 18 reported improvement",
            "Of 36 participants, 18 to 20 reported improvement",
            "Of 36 participants, 18/20 reported improvement",
            "Of 136 participants, 18 reported improvement",
            "Of 36 participants, 118 reported improvement",
        ):
            with self.subTest(malformed=malformed):
                reply = f"72 people. {malformed}; 9 of 36 reported improvement."
                self.assertEqual(plan.check(reply, False)["pair_cues_found"], 1)
                self.assertEqual(plan.check(reply, False)["status"], "missing_cues")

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

    def test_single_call_candidate_selection_preserves_a_complete_model_draft(self):
        from prose_word_contract import explicit_prose_word_range
        from research_integer_cues import explicit_research_draft_selection
        word_range = explicit_prose_word_range(PROMPT)
        cues = explicit_research_integer_cues(PROMPT)
        plan = explicit_research_draft_selection(PROMPT, word_range, cues, 512)
        self.assertIsNotNone(plan)
        first = (
            "Of the 72 participants who self-selected their groups, 18 of 36 journal users and 9 of 36 non-users reported better sleep. "
            "Assignment was not randomized, so self-selection may influence the comparison. "
            "Consequently, the data indicate an association between journaling and reported sleep quality but cannot establish causation."
        )
        second = (
            "The study included 72 participants who selected their own groups rather than being assigned through a randomized procedure. "
            "Among participants who used a journal, 18 of 36 reported better sleep during the comparison. "
            "Among those who did not use a journal, 9 of 36 reported better sleep. "
            "Although improvement was reported more frequently in the journaling group, self-selection may affect the observed difference between groups. "
            "Consequently, these findings describe an association and cannot establish that journaling caused the improvement in sleep."
        )
        frame = "\n=== ALTERNATE DRAFT ===\n"
        self.assertEqual(len(first.split()), 47)
        self.assertTrue(75 <= len(second.split()) <= 100)
        self.assertEqual(plan.select(first + frame + second, False), second)
        self.assertEqual(plan.select(second + frame + first, False), second)
        missing = second.replace("72", "70")
        self.assertEqual(plan.select(first + frame + missing, False), first)
        self.assertEqual(plan.select(first + frame + second, True), first)
        self.assertEqual(plan.select(first + frame + second + frame + second, False), first)
        self.assertEqual(plan.select(first, False), first)
        self.assertEqual(plan.select(first + frame, False), first)
        self.assertEqual(plan.select(frame + second, False), second)
        self.assertEqual(plan.select(frame, False), "")
        self.assertEqual(plan.select(first + frame + second.replace("Among those", "\n\nAmong those"), False), first)
        self.assertIn("independently complete revised paragraph", plan.guidance())
        self.assertIn("aim for 91 words using about 6 natural sentences averaging 15–16 words", plan.guidance())
        self.assertIn("at least 75 words and at most 100", plan.guidance())
        self.assertIn("without combining both results", plan.guidance())
        self.assertNotIn("72", plan.guidance())
        self.assertIsNone(explicit_research_draft_selection(PROMPT, word_range, cues, 431))
        self.assertIsNone(explicit_research_draft_selection(PROMPT + frame, word_range, cues, 512))
        self.assertIsNone(explicit_research_draft_selection(PROMPT, word_range, None, 512))

    def test_captured_817_definite_denominator_is_recognized(self):
        plan = explicit_research_integer_cues(PROMPT)
        live = (
            "Seventy-two participants chose their own group rather than being randomly assigned. "
            "Of the 36 participants who used a journal, 18 reported better sleep, compared with 9 of the 36 who did not use one. "
            "Because assignment was not randomized and participants self-selected into conditions, the higher reported rate "
            "among journal users may reflect pre-existing differences rather than the intervention itself. "
            "These findings therefore show only an association between journaling and self-reported sleep improvement "
            "and cannot establish that journaling caused better sleep."
        )
        self.assertEqual(len(live.split()), 81)
        self.assertEqual(plan.check(live, False)["status"], "all_cues_present")
        self.assertEqual(plan.check(live, False)["pair_cues_found"], 2)
        self.assertEqual(plan.check("72 people; eighteen out of the thirty-six and nine of the thirty-six.", False)["status"],
                         "all_cues_present")
        for bad in ("9 of the 136", "9 of the 36%", "9 of the 36.5", "9 of the 36 / 100",
                    "2 / 9 of the 36", "9 / the 36", "9 of some 36"):
            with self.subTest(bad=bad):
                self.assertEqual(plan.check(f"72 people; 18 of 36 and {bad} reported.", False)["pair_cues_found"], 1)

    def test_unified_research_plan_captured_818_and_different_counts(self):
        from prose_word_contract import explicit_prose_word_range
        from research_integer_cues import explicit_research_draft_selection
        word_range = explicit_prose_word_range(PROMPT)
        cues = explicit_research_integer_cues(PROMPT)
        plan = explicit_research_draft_selection(PROMPT, word_range, cues, 512)
        self.assertIsNone(plan.comparison)
        hint = plan.guidance()
        self.assertIn("aim for 91 words", hint)
        self.assertIn("about 6 natural sentences", hint)
        self.assertIn("without combining both results", hint)
        self.assertIn("If assignment, uncertainty or a limitation is not supplied, do not invent it", hint)
        self.assertNotIn("journaling", hint)
        self.assertNotIn("72", hint)
        captured = (
            "Seventy-two participants chose their own study group rather than being randomly assigned. "
            "Of the 36 participants using a journal, 18 reported better sleep, compared with 9 of 36 who did not use a journal. "
            "The journal-using group reported better sleep at twice the frequency of the non-journaling group. "
            "Because assignment was not randomized, self-selection may affect this comparison. "
            "The data show an association and cannot establish that journaling caused better sleep."
        )
        self.assertEqual(len(captured.split()), 71)
        self.assertEqual(word_range.check(captured, False)["status"], "below_minimum")
        self.assertEqual(cues.check(captured, False)["status"], "all_cues_present")
        valid = (
            "The study included 72 participants who selected their own groups rather than being assigned through a randomized procedure. "
            "Among participants who used a journal, 18 of 36 reported better sleep during the comparison. "
            "Among those who did not use a journal, 9 of 36 reported better sleep. "
            "Although improvement was reported more frequently in the journaling group, self-selection may affect the observed difference between groups. "
            "Consequently, these findings describe an association and cannot establish that journaling caused the improvement in sleep."
        )
        boundary = "\n=== ALTERNATE DRAFT ===\n"
        self.assertEqual(plan.select(captured, False), captured)
        self.assertEqual(plan.select(captured + boundary + valid, False), valid)
        self.assertEqual(plan.select(captured + boundary + valid.replace("9 of 36", "8 of 36"), False), captured)
        self.assertEqual(plan.select(captured + boundary + valid, True), captured)
        prompt = (
            "Write a 70–90-word research paragraph. Preserve all counts. Notes: "
            "65 volunteers chose groups themselves. 13 of 25 first-group volunteers completed the task; "
            "12 of 40 second-group volunteers completed it. Assignment was not randomized."
        )
        other_range = explicit_prose_word_range(prompt)
        other_cues = explicit_research_integer_cues(prompt)
        other_plan = explicit_research_draft_selection(prompt, other_range, other_cues, 512)
        self.assertIsNone(other_plan.comparison)
        self.assertIn("aim for 83 words", other_plan.guidance())
        self.assertIn("about 5 natural sentences", other_plan.guidance())
        self.assertEqual(other_cues.pairs, (("13", "25"), ("12", "40")))
        self.assertEqual(other_cues.check("65 volunteers; 13 of the 25 and 12 of 40 completed the task.", False)["status"],
                         "all_cues_present")
        self.assertNotIn("72", other_plan.guidance())
        heading = prompt.replace("Preserve all counts.", "Preserve all counts. Include a heading.")
        self.assertIsNone(explicit_research_draft_selection(heading, explicit_prose_word_range(heading),
                          explicit_research_integer_cues(heading), 512))
        self.assertIsNone(explicit_research_draft_selection(prompt, other_range, other_cues, 391))

    def test_exact_comparison_arithmetic_and_captured_816_regression(self):
        from prose_word_contract import explicit_prose_word_range
        from research_integer_cues import explicit_research_draft_selection
        prompt = (
            "Write a 60–80-word analytical paragraph summarizing the following fictional experiment. "
            "Preserve all counts, calculate the observed difference in proportions in percentage points, "
            "and distinguish observed results from statistical certainty. Use no heading. "
            "Do not invent statistical significance, confidence intervals, citations, or mechanisms. "
            "Notes: 40 seedlings were randomly assigned to two groups. 14 of 20 seedlings receiving treatment "
            "and 8 of 20 receiving the control met the growth criterion. No uncertainty estimate was provided."
        )
        word_range = explicit_prose_word_range(prompt)
        cues = explicit_research_integer_cues(prompt)
        plan = explicit_research_draft_selection(prompt, word_range, cues, 512)
        self.assertIsNotNone(plan.comparison)
        hint = plan.guidance()
        self.assertIn("14 of 20 = 70%; 8 of 20 = 40%", hint)
        self.assertIn("First proportion minus second = 30 percentage points", hint)
        self.assertIn("count AND corresponding percentage", hint)
        self.assertIn("at least 60 words and at most 80", hint)
        self.assertIn("aim for 73 words", hint)
        self.assertIn("averaging 14–15 words", hint)
        self.assertIn("Do not combine the two group results into one sentence", hint)
        self.assertNotIn("prioritize the FIRST", hint)
        self.assertNotIn("seedlings receiving treatment", hint)
        captured = (
            "Forty seedlings were randomly assigned to treatment or control groups. "
            "The treatment group showed 14 of 20 seedlings meeting the growth criterion, "
            "while the control group showed 8 of 20. The observed difference is 30 percentage points. "
            "This is only an observed result and does not establish statistical certainty, since no uncertainty estimate was provided."
        )
        compliant = (
            "Forty seedlings were randomly assigned to two groups for comparison. "
            "In the treatment group, fourteen of twenty seedlings met the growth criterion, representing seventy percent. "
            "In the control group, eight of twenty seedlings met the same criterion, representing forty percent. "
            "The observed difference was thirty percentage points in favor of treatment. "
            "However, without an uncertainty estimate, the observed difference does not establish statistical certainty."
        )
        self.assertEqual(len(captured.split()), 55)
        self.assertEqual(word_range.check(captured, False)["status"], "below_minimum")
        self.assertTrue(plan.comparison.has_point_cue(captured))
        self.assertTrue(plan.comparison.has_point_cue(compliant))
        frame = "\n=== ALTERNATE DRAFT ===\n"
        self.assertEqual(plan.select(captured + frame + compliant, False), compliant)
        observed_817 = (
            "Forty seedlings were randomly assigned to two groups. Fourteen of twenty treatment-group seedlings met the growth criterion, "
            "giving 70 percent, while eight of twenty control-group seedlings met it, giving 40 percent. "
            "The observed difference is 30 percentage points in favor of treatment. Because no uncertainty estimate was provided, "
            "this descriptive result does not establish statistical certainty or inferential significance."
        )
        self.assertEqual(len(observed_817.split()), 59)
        self.assertEqual(word_range.check(observed_817, False)["status"], "below_minimum")
        self.assertTrue(plan.comparison.has_rate_cues(observed_817))
        self.assertEqual(plan.select(observed_817 + frame + compliant, False), compliant)
        for bad_rates in (
            compliant.replace("seventy percent", "seventy-five percent"),
            compliant.replace("forty percent", "a lower rate"),
            compliant.replace("forty percent", "forty percent or fifty percent"),
        ):
            self.assertFalse(plan.comparison.has_rate_cues(bad_rates))
            self.assertEqual(plan.select(observed_817 + frame + bad_rates, False), observed_817)
        for wrong in (
            compliant.replace("thirty percentage points", "forty percentage points"),
            compliant.replace("thirty percentage points", "negative 30 percentage points"),
            compliant.replace("thirty percentage points", "30 percent"),
            compliant.replace("thirty percentage points", "30 percentage points or 31 percentage points"),
            compliant.replace("thirty percentage points", "30.5 percentage points"),
        ):
            with self.subTest(wrong=wrong):
                self.assertFalse(plan.comparison.has_point_cue(wrong))
                self.assertEqual(plan.select(captured + frame + wrong, False), captured)
        self.assertEqual(plan.select(captured, False), captured)
        self.assertEqual(plan.select(captured + frame + compliant, True), captured)
        self.assertIsNone(explicit_research_draft_selection(prompt, word_range, cues, 351))

    def test_exact_comparison_scope_and_fraction_boundaries(self):
        from research_integer_cues import explicit_comparison_arithmetic
        prefix = (
            "Write a 60–80-word analytical research paragraph. Preserve all counts. "
            "Calculate the observed difference in proportions in percentage points. Notes: "
        )
        def plan(text):
            cues = explicit_research_integer_cues(text)
            return explicit_comparison_arithmetic(text, cues) if cues else None
        a = plan(prefix + "1 of 8 improved in the first group; 3 of 4 improved in the second.")
        self.assertEqual((a.first_percent, a.second_percent, a.signed_difference, a.absolute_difference),
                         ("12.5", "75", "-62.5", "62.5"))
        self.assertTrue(a.has_point_cue("62.5 percentage points"))
        self.assertTrue(a.has_point_cue("-62.5 percentage points"))
        self.assertFalse(a.has_point_cue("+62.5 percentage points"))
        equal = plan(prefix + "1 of 2 improved in the first group; 2 of 4 improved in the second.")
        self.assertEqual(equal.absolute_difference, "0")
        self.assertTrue(equal.has_point_cue("zero percentage points"))
        self.assertIsNone(plan(prefix + "1 of 3 improved; 2 of 3 improved."))
        self.assertIsNone(plan(prefix + "1 of 2 improved; 2 of 4 improved; 1 of 2 improved."))
        self.assertIsNone(plan(prefix + "1 of 2 improved; 2 of 4 improved; 3 of 5 improved."))
        self.assertIsNone(plan(prefix.replace("Calculate", "Do not calculate") + "1 of 2 improved; 2 of 4 improved."))
        self.assertIsNone(plan(prefix.replace("Calculate", "Describe") + "1 of 2 improved; 2 of 4 improved."))
        self.assertIsNone(plan(prefix.replace("Notes:", "Do not report individual percentages. Notes:") +
                               "1 of 2 improved; 2 of 4 improved."))
        self.assertIsNone(plan(PROMPT))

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
