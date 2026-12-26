"""Strict single-operation arithmetic; no eval or provider calls."""
import re
from fractions import Fraction

_TRANSLATE = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩٫−×÷", "01234567890123456789.-*/")
_NUMBER = r"[+-]?[0-9]{1,32}(?:\.[0-9]{1,32})?"
_EXPRESSION = re.compile(rf"\s*({_NUMBER})\s*([+*/-])\s*({_NUMBER})\s*=?\s*")

_PERCENT = re.compile(rf"\s*({_NUMBER})\s*[%٪]\s*(?:(?:of|از)\s*({_NUMBER}))?\s*=?\s*")

def calculate(expression):
    """Return exact Fraction, or None for unsupported input; zero division raises."""
    if not isinstance(expression, str) or len(expression) > 160:
        return None
    normalized = expression.translate(_TRANSLATE)
    percent = _PERCENT.fullmatch(normalized)
    if percent:
        value, base = percent.groups()
        return Fraction(value) / 100 * (Fraction(base) if base is not None else 1)
    match = _EXPRESSION.fullmatch(normalized)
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


def exact_answer_guidance(expression):
    """Server-owned answer hint for a standalone, fully parsed expression.

    Return None on unsupported input; never interpolate the raw expression.
    This grounds a model call, not a verification of its generated reply.
    """
    try:
        result = calculate(expression)
    except ZeroDivisionError:
        return "Exact arithmetic: division by zero is undefined. State that directly."
    if result is None:
        return None
    return f"Exact arithmetic result: {result}. Give this exact result (or an equivalent exact form); do not change it."
