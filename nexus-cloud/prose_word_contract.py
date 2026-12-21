"""Conservative English prose length contract for the public single-call route.

Only explicit bounded requests in the leading instruction are recognized.
Never turn ambiguous source text into a system instruction. No inference,
output rewriting, token-budget increase, or automatic retry.
"""
from __future__ import annotations

from dataclasses import dataclass
import re


VERSION = "whitespace-v1"
MAX_WORDS = 512

# The public browser prepends this exact language guidance before the user's
# literal request. Only strip this known wrapper, not arbitrary preambles.
_BROWSER_PREFIX = re.compile(
    r'(?:^|\n)(?:Use the language and script of the latest user request\.|'
    r'Answer language \(BCP 47\): [A-Za-z0-9-]{1,35}\.)'
    r' Honor explicit language requests\. Avoid unrelated scripts\. Preserve names, quotes and code\.'
    r' (?:Answer directly, briefly unless detail is needed\.|Answer directly; follow explicit word counts and formats\.)\n\n'
)
_FALLBACK_STYLE = re.compile(r'^Answer language \(BCP 47\): [A-Za-z0-9-]{1,35}\.\n')
_IMPERATIVE = re.compile(
    r'^(?:please\s+)?(?:write|rewrite|draft|compose|summari[sz]e|produce|create|generate|answer|respond|provide)\b',
    re.IGNORECASE,
)
_COUNT = re.compile(
    r'(?<![\d.,])(-?\d{1,4})(?:\s*(?:[-–—]|to)\s*(-?\d{1,4}))?'
    r'\s*(?:[-–—]\s*)?words?\b',
    re.IGNORECASE,
)
# These forms are not a supported exact count or closed range.
_AMBIGUOUS = re.compile(
    r'\b(?:about|around|approximately|roughly|at\s+least|at\s+most|up\s+to|'
    r'no\s+more\s+than|no\s+less\s+than|fewer\s+than|more\s+than|less\s+than|'
    r'under|over|maximum|minimum)\s+\d',
    re.IGNORECASE,
)
# A source length or a one-sided/approximate bound is not an exact output
# requirement. Fail conservatively rather than adding a contradictory hint.
_POSTFIX_BOUND = re.compile(
    r"^\s*[,;]?\s*(?:or\s+(?:fewer|less|more)|at\s+(?:most|least)|"
    r"max(?:imum)?|min(?:imum)?|approximately|roughly)\b|^\s*(?:about|around)\s*$", re.I
)
_SOURCE_LENGTH = re.compile(
    r"\b(?:first|last|initial|opening|final|preceding|previous|next|following)\s*$|"
    r"\b(?:to|of|from|on|about|for|using|based\s+on|given|with)\s+"
    r"(?:the|this|that|these|those|a|an)\s*$|"
    r"^(?:please\s+)?(?:rewrite|summari[sz]e)\s+(?:the|this|that|a|an)\s*$", re.I
)
_NON_PROSE = re.compile(r'\b(?:json|yaml|xml|code|codeblock|table|csv|bullet(?:ed|s)?|list)\b', re.IGNORECASE)


@dataclass(frozen=True, slots=True)
class ProseWordRange:
    minimum: int
    maximum: int

    def guidance(self, max_output_tokens: int) -> str:
        # Resource ceiling remains authoritative. Never request an impossible
        # minimum just because a client provided a large number.
        if self.minimum > max_output_tokens:
            return ""
        target = min((self.minimum + self.maximum) // 2, max_output_tokens)
        return (
            f"Explicit prose word contract for the latest request: {self.minimum} to "
            f"{self.maximum} whitespace-separated words; target {target}. "
            "Plan enough source-grounded detail, check the word count silently before sending, "
            "and return only the requested prose. Do not invent facts or pad. "
            "If the answer cannot fit the output budget, follow the existing budget rule."
        )

    def paragraph_guidance(self, text: str, max_output_tokens: int) -> str:
        """A narrow, optional drafting plan, never another output constraint.

        Only use it on a recognized, adequately funded prose paragraph range.
        It allocates the existing midpoint across sentences; it neither
        generates text nor authorizes another model call.
        """
        if not (40 <= self.minimum < self.maximum <= 180
                and self.maximum - self.minimum >= 10
                and max_output_tokens >= 2 * self.maximum):
            return ""
        instruction = unwrap_latest_user_instruction(text)
        if instruction is None or explicit_prose_word_range(text) != self:
            return ""
        # If a distinct source marker exists, inspect only its instruction.
        # Otherwise scan conservatively for conflicting sentence/format cues.
        markers = list(re.finditer(r"\b(?:notes|source|passage)\s*:", instruction, re.I))
        if len(markers) > 1:
            return ""
        instruction = instruction[:markers[0].start()] if markers else instruction
        if len(instruction) > 1000:
            return ""
        leading = re.split(r'[\n\r:.!?“”"\x60]', instruction[:500], maxsplit=1)[0]
        if (not re.search(r"\b(?:a|an|one|single)\s+[^.!?;:\n]{0,100}\bparagraph\b", leading, re.I)
                or re.search(r"\b(?:sentences?|paragraphs|verse|poems?|lyrics|bullets?|lists?|tables?|json|code)\b",
                             instruction, re.I)):
            return ""
        target = (self.minimum + self.maximum) // 2
        sentences = max(2, (target + 9) // 18)
        # A calculation-heavy reply often ends immediately after giving the
        # result. Reserve separate space for the evidence and its limits
        # when the actual request explicitly asks for a comparison.
        comparison = (
            target >= 65
            and re.search(r"\b(?:calculate|compute)\b", instruction, re.I)
            and re.search(r"\b(?:difference|comparison|proportions?|percentage points)\b", instruction, re.I)
            and re.search(r"\b(?:analytical|analysis|interpretation|experiment|research|study)\b", leading, re.I)
        )
        if comparison:
            sentences = max(sentences, 5)
        lower, remainder = divmod(target, sentences)
        upper = lower + bool(remainder)
        per_sentence = str(lower) if lower == upper else f"{lower}–{upper}"
        return (
            f"Drafting plan for this paragraph, not a new output constraint: aim for {sentences} natural "
            f"sentences averaging {per_sentence} words (about {target} words total). "
            "Allocate distinct supplied facts and qualifications across the sentences before drafting. "
            + ("For a group comparison, allocate separate space to setup, each group's observations, "
               "the requested calculation and its interpretation, and the stated uncertainty or limits. "
               f"Do not end immediately after the calculation; check that the final prose reaches at least {self.minimum} words. "
               if comparison else "")
            + "If the draft is short, explain supported relationships or limitations more fully; if long, "
            "remove repetition. Preserve all requested facts and format; never add filler or invented details. "
            "Return only the final prose, not the plan."
        )

    def check(self, text: str, truncated: bool) -> dict:
        count = len(text.split())
        status = (
            "incomplete" if truncated else
            "below_minimum" if count < self.minimum else
            "above_maximum" if count > self.maximum else
            "within_range"
        )
        return {
            "method": VERSION,
            "requested_min": self.minimum,
            "requested_max": self.maximum,
            "actual": count,
            "status": status,
        }


def unwrap_latest_user_instruction(text: str) -> str | None:
    """Strip only the bounded, known public-browser wrapper."""
    prefixes = list(_BROWSER_PREFIX.finditer(text))
    if len(prefixes) > 1:
        return None
    if prefixes:
        # Bounded known browser hints; do not strip a wrapper deep inside a source.
        if prefixes[0].start() > 2048:
            return None
        text = text[prefixes[0].end():]
    else:
        text = _FALLBACK_STYLE.sub("", text, count=1)
    return text.lstrip()


def explicit_prose_word_range(text: str) -> ProseWordRange | None:
    """Recognize leading English imperative plus one explicit exact/range count.

    Quoted instructions, multiple counts, approximate/unbounded requests and
    non-prose formats are deliberately not inferred. It is not a general
    natural-language intent classifier.
    """
    text = unwrap_latest_user_instruction(text)
    if text is None or not _IMPERATIVE.match(text):
        return None
    # Inspect the leading instruction only; never scan a quoted source passage.
    leading = re.split(r'[\n\r:.!?“”"\x60]', text[:500], maxsplit=1)[0]
    if _NON_PROSE.search(leading) or _AMBIGUOUS.search(leading):
        return None
    if re.match(r'^(?:please\s+)?(?:write|draft|compose|create)\s+about\b', leading, re.I):
        return None
    matches = list(_COUNT.finditer(leading))
    if len(matches) != 1:
        return None
    m = matches[0]
    if (_SOURCE_LENGTH.search(leading[:m.start()])
            or _POSTFIX_BOUND.match(leading[m.end():])):
        return None
    minimum = int(m.group(1))
    maximum = int(m.group(2) or m.group(1))
    if not 1 <= minimum <= maximum <= MAX_WORDS:
        return None
    return ProseWordRange(minimum, maximum)
