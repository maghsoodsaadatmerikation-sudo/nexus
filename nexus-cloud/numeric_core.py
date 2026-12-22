"""Deterministic arithmetic primitives; no model calls or text evaluation."""
from fractions import Fraction


def _number(value):
    if isinstance(value, bool) or not isinstance(value, (int, str)):
        raise ValueError("Expected integer or decimal string")
    raw = str(value)
    if len(raw) > 64 or not raw or any(c not in "0123456789.-+" for c in raw):
        raise ValueError("Invalid bounded decimal")
    return Fraction(raw)


def percentage(part, total):
    denominator = _number(total)
    numerator = _number(part)
    if denominator <= 0 or numerator < 0 or numerator > denominator:
        raise ValueError("Invalid part or total")
    return 100 * numerator / denominator


def percentage_point_difference(before, after):
    return _number(after) - _number(before)


def relative_change(before, after):
    baseline = _number(before)
    if baseline <= 0:
        raise ValueError("Expected positive baseline")
    return 100 * (_number(after) - baseline) / baseline
