"""Bounded exact one-variable linear equations, not a general CAS.

Opt-in syntax: ``algebra: 2*x + 3 = 7`` or ``جبر: ۲x + ۳ = ۷``.
Each side is a signed sum of x, numeric coefficients times x, and constants.
No parentheses, variable products, powers, functions, or arbitrary evaluation.
"""
from dataclasses import dataclass
from fractions import Fraction
import re

_MAX_QUERY = 256
_MAX_TERMS = 16  # per side
_MAX_BITS = 192  # reduced numerator and denominator, at every accumulation
_TRANSLATE = str.maketrans(
    "۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩٫−×", "01234567890123456789.-*"
)
_NUMBER = r"[0-9]{1,12}(?:\.[0-9]{1,12}|/[0-9]{1,12})?"
_TERM = re.compile(
    rf"[ \t]*(?:(?P<coef>{_NUMBER})[ \t]*\*?[ \t]*x|(?P<unit>x)|(?P<const>{_NUMBER}))[ \t]*"
)
_SIGN = re.compile(r"[ \t]*([+-])[ \t]*")


@dataclass(frozen=True)
class LinearSolution:
    status: str
    value: Fraction | None = None


def _bounded(value: Fraction) -> Fraction:
    if max(value.numerator.bit_length(), value.denominator.bit_length()) > _MAX_BITS:
        raise ValueError("Exact rational bound exceeded")
    return value


def _side(text: str) -> tuple[Fraction, Fraction, bool]:
    """Return coefficient, constant, and whether x appeared syntactically."""
    text = text.strip(" \t")
    coefficient = constant = Fraction(0)
    seen_x = False
    offset = count = 0
    while offset < len(text):
        sign = _SIGN.match(text, offset)
        if count and not sign:
            raise ValueError("Expected term separator")
        negative = sign is not None and sign[1] == "-"
        if sign:
            offset = sign.end()
        term = _TERM.match(text, offset)
        if not term or count >= _MAX_TERMS:
            raise ValueError("Unsupported or too many terms")
        count += 1
        offset = term.end()
        variable = term["const"] is None
        value = Fraction(term["coef"] or term["const"] or "1")
        if negative:
            value = -value
        if variable:
            seen_x = True
            coefficient = _bounded(coefficient + value)
        else:
            constant = _bounded(constant + value)
    if not count:
        raise ValueError("Empty equation side")
    return coefficient, constant, seen_x


def solve_query(query: str) -> LinearSolution | None:
    """Solve an explicit equation over real x using exact rational arithmetic.

    Return None for malformed, unsupported, or oversized inputs; never guess
    that an ambiguous expression is an equation. Distinguish identities from
    contradictions even when coefficients cancel. No I/O or model authority.
    """
    if not isinstance(query, str) or len(query) > _MAX_QUERY or "\r" in query or "\n" in query:
        return None
    query = query.strip(" \t")
    prefix = next((p for p in ("algebra:", "جبر:") if query.startswith(p)), None)
    if prefix is None:
        return None
    body = query[len(prefix):].translate(_TRANSLATE)
    if body.count("=") != 1:
        return None
    try:
        left, right = body.split("=")
        a, b, lx = _side(left)
        c, d, rx = _side(right)
        if not (lx or rx):
            return None
        coefficient, constant = _bounded(a - c), _bounded(d - b)
        if not coefficient:
            return LinearSolution("no_solution" if constant else "all_real")
        return LinearSolution("unique", _bounded(constant / coefficient))
    except (ValueError, ZeroDivisionError):
        return None


def linear_guidance(query: str) -> str | None:
    """Fixed result hint; provider output itself is not verified."""
    result = solve_query(query)
    if result is None:
        return None
    if result.status == "unique":
        detail = f"unique real solution x = {result.value}."
    elif result.status == "all_real":
        detail = "every real x is a solution."
    else:
        detail = "no real solution."
    return ("Exact linear equation result: " + detail +
            " Explain this result faithfully; do not round the exact value.")
