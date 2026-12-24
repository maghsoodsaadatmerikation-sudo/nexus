import unittest
from fractions import Fraction
from exact_arithmetic import calculate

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
