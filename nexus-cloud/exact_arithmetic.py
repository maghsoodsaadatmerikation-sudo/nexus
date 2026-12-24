"""Strict single-operation arithmetic; no eval or provider calls."""
import re
from fractions import Fraction

_TRANSLATE = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩٫−×÷", "01234567890123456789.-*/")
_NUMBER = r"[+-]?[0-9]{1,32}(?:\.[0-9]{1,32})?"
_EXPRESSION = re.compile(rf"\s*({_NUMBER})\s*([+*/-])\s*({_NUMBER})\s*=?\s*")

def calculate(expression):
    """Return exact Fraction, or None for unsupported input; zero division raises."""
    if not isinstance(expression, str) or len(expression) > 160:
        return None
    match = _EXPRESSION.fullmatch(expression.translate(_TRANSLATE))
    if not match:
        return None
    left, op, right = match.groups()
    a, b = Fraction(left), Fraction(right)
    if op == "+":
        return a + b
    if op == "-":
        return a - b
    if op == "*":
        return a * b
    return a / b
