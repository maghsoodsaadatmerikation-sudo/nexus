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



# Exact prefixes emitted by the existing public Studio composer. Never search
# inside arbitrary preambles, sources, quotes, or study/context hints.
_PUBLIC_BROWSER_PREFIX = re.compile(
    r"\A(?:(?:Use the language and script of the latest user request\.|"
    r"Answer language \(BCP 47\): [A-Za-z0-9-]{1,35}\.)"
    r" Honor explicit language requests\. Avoid unrelated scripts\. Preserve names, quotes and code\."
    r" Answer directly; follow explicit word counts and formats\.\n\n|"
    r"Answer language \(BCP 47\): [A-Za-z0-9-]{1,35}\.\n|"
    r"مگر اینکه کاربر زبان دیگری بخواهد، ساده و دقیق به فارسی بنویس\. از واژه‌های رایج فارسی استفاده کن\. "
    r"پیش از پاسخ، املای واژه‌ها و یکدستی خط فارسی را بررسی کن\. نام‌ها، نقل‌قول‌ها و کد را حفظ کن\.\n\n)"
)

def unwrap_public_browser_request(expression, *, max_length=512):
    """Strip at most one exact reviewed wrapper, never an arbitrary preamble."""
    if isinstance(expression, str) and len(expression) <= max_length:
        return _PUBLIC_BROWSER_PREFIX.sub("", expression, count=1)
    return expression


def exact_answer_guidance(expression, *, public_browser=False):
    """Server-owned answer hint for a standalone, fully parsed expression.

    Return None on unsupported input; never interpolate the raw expression.
    This grounds a model call, not a verification of its generated reply.
    """
    if public_browser:
        expression = unwrap_public_browser_request(expression)
    try:
        result = calculate(expression)
    except ZeroDivisionError:
        return "Exact arithmetic: division by zero is undefined. State that directly."
    if result is None:
        return None
    return f"Exact arithmetic result: {result}. Give this exact result (or an equivalent exact form); do not change it."

