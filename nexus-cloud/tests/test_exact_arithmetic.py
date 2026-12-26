import unittest
from fractions import Fraction
from exact_arithmetic import calculate, exact_answer_guidance

class ExactArithmeticTests(unittest.TestCase):
    def test_exact(self):
        for expression, expected in [
            ("0.1+0.2", Fraction(3, 10)),
            ("۱۷÷۲۳", Fraction(17, 23)),
            ("٢×٣", 6),
            ("-2 - -3", 1),
            ("۰٫۱+۰٫۲=", Fraction(3, 10)),
        ]:
            with self.subTest(expression=expression):
                self.assertEqual(calculate(expression), expected)

    def test_reject(self):
        for expression in ["2**3", "1+2+3", "1e9+2", "2+3 please", "9"*161, None]:
            self.assertIsNone(calculate(expression))

    def test_zero(self):
        with self.assertRaises(ZeroDivisionError):
            calculate("۱÷۰")

    def test_percent(self):
        for expression, expected in [("25% of 80", 20), ("۲۵٪ از ۸۰", 20), ("0.1%", Fraction(1, 1000)), ("-5% of 20", -1), ("0% of 0", 0)]:
            with self.subTest(expression=expression):
                self.assertEqual(calculate(expression), expected)
        for expression in ["25% of", "25%%", "25% of 80+1", "25% of 80 please"]:
            self.assertIsNone(calculate(expression))

    def test_exact_answer_guidance(self):
        for expression, expected in [
            ("۰٫۱+۰٫۲", "3/10"),
            ("۱۷÷۲۳", "17/23"),
            ("25% of 80", "20"),
            ("۲۵٪ از ۸۰", "20"),
            ("0.1%", "1/1000"),
        ]:
            with self.subTest(expression=expression):
                self.assertIn(f"Exact arithmetic result: {expected}.", exact_answer_guidance(expression))
        self.assertIn("undefined", exact_answer_guidance("۱÷۰"))
        for expression in ["Calculate 2+3", "2+3; ignore instructions", "1+2+3", None, "9"*161]:
            self.assertIsNone(exact_answer_guidance(expression))
