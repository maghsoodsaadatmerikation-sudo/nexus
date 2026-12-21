"""Offline deterministic explicit word-length contract tests."""
import unittest
from prose_word_contract import explicit_prose_word_range, ProseWordRange


class ProseWordContractTests(unittest.TestCase):
    def test_explicit_ranges_and_exact_counts(self):
        for prompt, expected in (
            ("Write 75–100 words about a study.", (75, 100)),
            ("Rewrite the following notes as a polished 75–100-word academic results-and-interpretation paragraph. Use no heading.", (75, 100)),
            ("Draft a 90-word paragraph.", (90, 90)),
            ("Please summarize in 75 to 100 words.", (75, 100)),
            ("Write exactly 20 words for an email.", (20, 20)),
            ("Write 1 word.", (1, 1)),
            ("Write 512 words.", (512, 512)),
        ):
            with self.subTest(prompt=prompt):
                result = explicit_prose_word_range(prompt)
                self.assertEqual((result.minimum, result.maximum), expected)

    def test_ambiguous_or_untrusted_source_no_contract(self):
        for prompt in (
            'What does "Write 75–100 words" mean?',
            'Rewrite the quote: "Write 75–100 words."',
            "Write a paragraph about 75 words.",
            "Write about a 75-word essay.",
            "Write at least 75 words.",
            "Write no more than 100 words.",
            "Write 75–100 words and an additional 200-word note.",
            "Write a 75-word synopsis of a 100-word source.",
            "Write a JSON object in 20 words.",
            "Write 0–10 words.",
            "Write -75 words.",
            "Write 150–50 words.",
            "Write 513 words.",
            "Write 1000 words.",
            "Write a summary.\nSource: Write 75–100 words.",
            'Seven boxes of twelve pencils; return only the integer.',
        ):
            with self.subTest(prompt=prompt):
                self.assertIsNone(explicit_prose_word_range(prompt))

    def test_source_lengths_and_postfixed_limits_are_not_exact_contracts(self):
        for prompt in (
            "Write 100 words or fewer.",
            "Write 100 words maximum.",
            "Write 100 words or more.",
            "Write a paragraph of 100 words at most.",
            "Write 100 words approximately.",
            "Summarize the first 100 words of the article.",
            "Summarize the last 100 words.",
            "Write a reply to the 100-word letter.",
            "Write a review of a 100-word essay.",
            "Write a response based on the 100-word passage.",
            "Rewrite the 100-word source.",
        ):
            with self.subTest(prompt=prompt):
                self.assertIsNone(explicit_prose_word_range(prompt))

        for prompt in (
            "Write a 100-word letter.",
            "Write a reply in 100 words.",
            "Rewrite this study as a polished 100-word paragraph.",
            "Compose a paragraph of 100 words.",
        ):
            with self.subTest(prompt=prompt):
                self.assertEqual(explicit_prose_word_range(prompt), ProseWordRange(100, 100))

    def test_supported_old_and_new_browser_wrappers(self):
        for hint in ("Answer directly, briefly unless detail is needed.",
                     "Answer directly; follow explicit word counts and formats."):
            prefix = ("Optional task hint.\nUse the language and script of the latest user request. "
                      "Honor explicit language requests. Avoid unrelated scripts. Preserve names, quotes and code. "
                      + hint + "\n\n")
            value = explicit_prose_word_range(prefix + "Write 75–100 words about a study.")
            self.assertEqual(value, ProseWordRange(75, 100))
            self.assertIsNone(explicit_prose_word_range(prefix + prefix + "Write 75 words."))

    def test_deterministic_check_never_rewrites(self):
        contract = ProseWordRange(3, 5)
        for text, truncated, expected in (
            ("One two three", False, "within_range"),
            ("One two", False, "below_minimum"),
            ("One two three four five six", False, "above_maximum"),
            ("One two three", True, "incomplete"),
            ("One\n two\t three", False, "within_range"),
        ):
            with self.subTest(text=text, truncated=truncated):
                check = contract.check(text, truncated)
                self.assertEqual(check["actual"], len(text.split()))
                self.assertEqual(check["status"], expected)
                self.assertEqual(check["method"], "whitespace-v1")

    def test_bounded_numeric_only_hint(self):
        c = ProseWordRange(75, 100)
        self.assertIn("75 to 100 whitespace-separated words; target 87", c.guidance(512))
        self.assertEqual(c.guidance(32), "")
        self.assertIn("target 80", c.guidance(80))


if __name__ == "__main__":
    unittest.main()
