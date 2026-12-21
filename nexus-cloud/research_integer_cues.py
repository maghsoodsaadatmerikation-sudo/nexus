"""Bounded numeric-source cues for explicit English research rewrites.

This is a lexical check, not research validation or semantic entailment.
Never promote arbitrary source text; only safe numeric literals and fixed
wording can influence the single existing provider call.
"""
from __future__ import annotations

from dataclasses import dataclass
import re

from prose_word_contract import ProseWordRange, unwrap_latest_user_instruction


VERSION = "research-integer-cues-v1"
MAX_NUMBERS = 16
MAX_PAIRS = 8
_MAX_SOURCE_CHARS = 4000
_MAX_INSTRUCTION_CHARS = 600

_ACTION = re.compile(r"^(?:please\s+)?(?:rewrite|write|draft|compose|summari[sz]e|produce)\b", re.I)
_DOMAIN = re.compile(r"\b(?:research|study|academic|trial|experiment)\b", re.I)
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


# Denominator-first prose is common in academic English. Accept only a
# clause-initial group description, comma, and standalone numerator. Never
# search across another numeral, clause, or sentence to infer a relationship.
_REVERSE_PAIR = re.compile(
    r"(?:^|(?<=[.!?;]))[ \t\r\n]*(?:of|among)\s+(?:the\s+)?"
    r"(?P<denominator>0|[1-9][0-9]{0,5})[ \t]+"
    r"(?P<group>[A-Za-z]+(?:[-'][A-Za-z]+)*(?:[ \t]+[A-Za-z]+(?:[-'][A-Za-z]+)*){0,11})"
    r"[ \t]*,[ \t]*(?P<numerator>0|[1-9][0-9]{0,5})"
    r"(?![\w%]|[.,][0-9]|" + _PERCENT_SUFFIX + r")(?=[ \t]+[A-Za-z])",
    re.I,
)
_REVERSE_NUMERATOR_CONTINUATION = re.compile(r"\s+(?:of|out\s+of|and|or|to|per)\b", re.I)
_REVERSE_GROUP_COORDINATION = re.compile(r"\b(?:and|or|but|plus|minus|percent)\b", re.I)


_PAIR_TRAILING_FRAGMENT = re.compile(r"\s*[/⁄]|" + _PERCENT_SUFFIX, re.I)


def _standalone_pair(answer: str, match: re.Match[str]) -> bool:
    # Inspect only the preceding whitespace run; do not rescan the entire
    # answer for each match. A long provider response stays cheaply bounded.
    left = match.start() - 1
    while left >= 0 and answer[left].isspace():
        left -= 1
    return ((left < 0 or answer[left] not in "/⁄")
            and not _PAIR_TRAILING_FRAGMENT.match(answer, match.end()))


# Only canonical English cardinals 0–99 are normalized in the ANSWER for
# lexical checks. Source extraction and the displayed model answer stay
# untouched. Consume longer number-word runs as a whole so a fragment of
# "one hundred and seventy-two" cannot satisfy 72.
_SMALL = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
_TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split()
_WORD_VALUES = {word: str(i) for i, word in enumerate(_SMALL)}
for i, word in enumerate(_TENS, 2):
    _WORD_VALUES[word] = str(i * 10)
    for j in range(1, 10):
        _WORD_VALUES[f"{word} {_SMALL[j]}"] = str(i * 10 + j)
_NUMBER_WORD = "(?:" + "|".join(_SMALL + _TENS + [
    "hundred", "thousand", "million", "billion", "trillion", "point",
    "dozen", "score", "half", "halves", "quarter", "quarters", "third", "thirds",
    "fourth", "fourths", "fifth", "fifths", "sixth", "sixths", "seventh", "sevenths",
    "eighth", "eighths", "ninth", "ninths", "tenth", "tenths",
]) + ")"
_WORD_RUN = re.compile(
    r"(?<![\w-])" + _NUMBER_WORD + r"(?:[ \t-]+" + _NUMBER_WORD + r")*(?![\w-])",
    re.I,
)
_WORD_BLOCKER_BEFORE = re.compile(r"(?:\b(?:minus|negative|plus|positive|point|decimal)\b|\b(?:hundred|thousand|million|billion|trillion)\s+and\b|[+−-])\s*$", re.I)


def _normalize_answer_cardinals(answer: str) -> str:
    """Replace supported tokens in a private lexical copy, not model prose."""
    def replace(match: re.Match[str]) -> str:
        value = _WORD_VALUES.get(re.sub(r"[ \t-]+", " ", match.group().lower()))
        if value is None:
            return match.group()
        # Limit the prefix inspection: blockers are fixed short words.
        if _WORD_BLOCKER_BEFORE.search(answer[max(0, match.start() - 32):match.start()]):
            return match.group()
        return value
    return _WORD_RUN.sub(replace, answer)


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
        answer = _normalize_answer_cardinals(answer)
        observed = set(_NUMBER.findall(answer))
        # A two-part ratio must not be a fragment of a longer slash expression.
        # Inspect the complete match and its neighbors, including spaced slashes.
        observed_pairs = {
            match.groups() for match in _PAIR_ANSWER.finditer(answer)
            if _standalone_pair(answer, match)
        }
        for match in _REVERSE_PAIR.finditer(answer):
            group = match["group"]
            following = match.end()
            while following < len(answer) and answer[following] in " \t":
                following += 1
            if (_WORD_RUN.search(group) or _REVERSE_GROUP_COORDINATION.search(group)
                    or _REVERSE_NUMERATOR_CONTINUATION.match(answer, match.end())
                    or _WORD_RUN.match(answer, following)
                    or not _standalone_pair(answer, match)):
                continue
            observed_pairs.add((match["numerator"], match["denominator"]))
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

 
_ALTERNATE_DRAFT = "=== ALTERNATE DRAFT ==="
_DRAFT_BOUNDARY = re.compile(r"(?m)^[ \t]*=== ALTERNATE DRAFT ===[ \t]*\r?$")


@dataclass(frozen=True, slots=True)
class ResearchDraftSelection:
    """Pick a complete model-authored candidate; never write or pad prose."""
    word_range: ProseWordRange
    cues: ResearchIntegerCues

    def guidance(self) -> str:
        return (
            "For this bounded research paragraph, prioritize the FIRST complete answer. "
            f"Target {(self.word_range.minimum + self.word_range.maximum) // 2} words; "
            f"do not finalize below {self.word_range.minimum} words. "
            "Use separate natural sentences for study setup and assignment, each group's count with its denominator, "
            "the comparison (and calculation only if requested), and the interpretation with the supplied limitations. "
            "Before ending, silently check the full paragraph: expand distinct source-supported explanations if too short, "
            "remove repetition if too long, and retain every count and uncertainty. "
            "Only if there is enough budget AFTER a complete first paragraph, you may output two self-contained "
            "alternative paragraphs in this same response, each independently satisfying the original request. "
            f"Separate an optional second draft with exactly one standalone line {_ALTERNATE_DRAFT}. "
            "No headings, labels, word-count announcements, filler, or invented information."
        )

    def select(self, text: str, truncated: bool) -> str:
        parts = _DRAFT_BOUNDARY.split(text)
        if len(parts) == 1:  # Provider returned one paragraph: no transformation.
            return text
        candidates = [part.strip() for part in parts if part.strip()]
        if not candidates:
            return ""
        first = candidates[0]
        # Never combine drafts or count the delimiter as user-facing prose.
        # The first nonempty paragraph is the conservative default whenever
        # the alternate frame is malformed or generation was cut off.
        if len(parts) != 2 or len(candidates) != 2 or truncated:
            return first
        second = candidates[1]
        def valid(candidate: str) -> bool:
            return (not re.search(r"\r?\n[ \t]*\r?\n", candidate)
                    and self.word_range.check(candidate, False)["status"] == "within_range"
                    and self.cues.check(candidate, False)["status"] == "all_cues_present")
        # Never trade a missing source cue for a compliant word count.
        if not valid(first) and valid(second):
            return second
        return first


def explicit_research_draft_selection(text: str, word_range: ProseWordRange | None,
                                      cues: ResearchIntegerCues | None,
                                      max_output_tokens: int) -> ResearchDraftSelection | None:
    # Narrow opt-in by explicit source/paragraph contract only. The 4 tokens
    # per max word allowance is a conservative planning heuristic for two
    # English paragraphs, not a tokenizer guarantee or a cap increase.
    if (word_range is None or cues is None or len(cues.pairs) != 2
            or not 40 <= word_range.minimum < word_range.maximum <= 100
            or max_output_tokens < 4 * word_range.maximum + 32
            or _ALTERNATE_DRAFT.casefold() in text.casefold()
            or not word_range.paragraph_guidance(text, max_output_tokens)):
        return None
    return ResearchDraftSelection(word_range, cues)
