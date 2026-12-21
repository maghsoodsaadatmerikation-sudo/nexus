"""Bounded numeric-source cues for explicit English research rewrites.

This is a lexical check, not research validation or semantic entailment.
Never promote arbitrary source text; only safe numeric literals and fixed
wording can influence the single existing provider call.
"""
from __future__ import annotations

from dataclasses import dataclass
import re

from prose_word_contract import unwrap_latest_user_instruction


VERSION = "research-integer-cues-v1"
MAX_NUMBERS = 16
MAX_PAIRS = 8
_MAX_SOURCE_CHARS = 4000
_MAX_INSTRUCTION_CHARS = 600

_ACTION = re.compile(r"^(?:please\s+)?(?:rewrite|write|draft|compose|summari[sz]e|produce)\b", re.I)
_DOMAIN = re.compile(r"\b(?:research|study|academic|trial)\b", re.I)
_KEEP = re.compile(r"\b(?:preserve|retain|keep|include)\s+(?:all\s+)?(?:the\s+)?(?:counts|numbers|numerical (?:data|details|values)|participant counts)\b", re.I)
_MARKER = re.compile(r"\b(?:(?:research|study)\s+)?notes\s*:\s*", re.I)
# Deliberately skip source passages with structured, signed, decimal, percent,
# date-like or non-ASCII numbers rather than misclassifying their fragments.
_PERCENT_SUFFIX = r"\s*(?:[%‰]|percent\b|per\s+cent\b)"
_NUMBER = re.compile(
    r"(?<![\w.,+−-])(?:0|[1-9][0-9]{0,5})(?![\w%]|[.,][0-9]|" + _PERCENT_SUFFIX + r")",
    re.I,
)
_UNSUPPORTED_SOURCE = re.compile(r"(?:[0-9]\s*[%‰/\\:–—-]|[+−–—-]\s*[0-9]|[0-9][.,][0-9]|[<>≤≥]\s*[0-9]|[0-9]\s*[<>≤≥])")
_PAIR_SOURCE = re.compile(
    r"(?<![\w.,+−-])((?:0|[1-9][0-9]{0,5}))\s+(?:out\s+of|of)\s+((?:0|[1-9][0-9]{0,5}))(?![\w%]|[.,][0-9])",
    re.I,
)
_PAIR_ANSWER = re.compile(
    r"(?<![\w.,+−-])((?:0|[1-9][0-9]{0,5}))(?:\s+(?:out\s+of|of)\s+|\s*/\s*)((?:0|[1-9][0-9]{0,5}))(?![\w%]|[.,][0-9])",
    re.I,
)


_PAIR_TRAILING_FRAGMENT = re.compile(r"\s*[/⁄]|" + _PERCENT_SUFFIX, re.I)


def _standalone_pair(answer: str, match: re.Match[str]) -> bool:
    # Inspect only the preceding whitespace run; do not rescan the entire
    # answer for each match. A long provider response stays cheaply bounded.
    left = match.start() - 1
    while left >= 0 and answer[left].isspace():
        left -= 1
    return ((left < 0 or answer[left] not in "/⁄")
            and not _PAIR_TRAILING_FRAGMENT.match(answer, match.end()))


def _unique(values):
    return tuple(dict.fromkeys(values))


@dataclass(frozen=True, slots=True)
class ResearchIntegerCues:
    numbers: tuple[str, ...]
    pairs: tuple[tuple[str, str], ...]

    def guidance(self, max_output_tokens: int) -> str:
        # Keep a small, bounded hint. Never increase the output ceiling.
        if max_output_tokens < 64 or len(self.numbers) * 4 + len(self.pairs) * 4 > max_output_tokens:
            return ""
        required = ", ".join(self.numbers)
        pairs = "; ".join(f"{n} of {d}" for n, d in self.pairs)
        return (
            f"Research notes numeric-retention checklist: include the supplied integer literals {required}. "
            + (f"Keep the supplied count/denominator pairs intact: {pairs}. " if pairs else "")
            + "Use each with its original group or total, not as a new claim. Preserve assignment and limitations; "
            "before returning the requested prose, silently check that no listed count or pair was omitted. "
            "Do not pad, invent statistics, or infer causation."
        )

    def check(self, answer: str, truncated: bool) -> dict:
        observed = set(_NUMBER.findall(answer))
        # A two-part ratio must not be a fragment of a longer slash expression.
        # Inspect the complete match and its neighbors, including spaced slashes.
        observed_pairs = {
            match.groups() for match in _PAIR_ANSWER.finditer(answer)
            if _standalone_pair(answer, match)
        }
        number_hits = sum(n in observed for n in self.numbers)
        pair_hits = sum(pair in observed_pairs for pair in self.pairs)
        status = (
            "incomplete" if truncated else
            "missing_cues" if number_hits != len(self.numbers) or pair_hits != len(self.pairs) else
            "all_cues_present"
        )
        return {
            "method": VERSION,
            "number_literals_expected": len(self.numbers),
            "number_literals_found": number_hits,
            "pair_cues_expected": len(self.pairs),
            "pair_cues_found": pair_hits,
            "status": status,
        }


def explicit_research_integer_cues(text: str) -> ResearchIntegerCues | None:
    """Only explicit retain-count requests with a distinct English notes marker.

    Reject ambiguity and unsupported numeric formats as a whole; never return
    partial source coverage. Pair/numeral presence cannot prove attribution,
    arithmetic correctness, absence of invented data, or academic validity.
    """
    text = unwrap_latest_user_instruction(text)
    if text is None or not _ACTION.match(text):
        return None
    markers = list(_MARKER.finditer(text))
    if len(markers) != 1 or markers[0].start() > _MAX_INSTRUCTION_CHARS:
        return None
    instruction, source = text[:markers[0].start()], text[markers[0].end():]
    if (not _DOMAIN.search(instruction) or not _KEEP.search(instruction)
            or re.search(r'["“”\x60]', instruction)
            or not source or len(source) > _MAX_SOURCE_CHARS
            or _UNSUPPORTED_SOURCE.search(source)
            or any(ch.isdecimal() and not ch.isascii() for ch in source)):
        return None
    literals = _NUMBER.findall(source)
    if literals != re.findall(r"[0-9]+", source):
        return None
    numbers = _unique(literals)
    pairs = _unique(_PAIR_SOURCE.findall(source))
    if not 1 <= len(numbers) <= MAX_NUMBERS or len(pairs) > MAX_PAIRS:
        return None
    # In this small contract, a count of a denominator must be plausible.
    if any(int(d) == 0 or int(n) > int(d) for n, d in pairs):
        return None
    return ResearchIntegerCues(numbers, pairs)
