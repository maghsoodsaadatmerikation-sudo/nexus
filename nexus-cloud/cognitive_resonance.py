"""Bounded adaptive guidance for the reviewed, authenticated NEXUS gateway.

A deterministic advisory layer, not a model router, simulator of real events,
memory store, tool runner or autonomous learning system. No I/O or persistence.
"""
from __future__ import annotations

from dataclasses import dataclass
import hashlib
import json
import re
import unicodedata

MAX_INSPECTED_CHARS = 4096
MAX_GUIDANCE_CHARS = 480
MAX_PROFILES = 2

# Explicit request cues only. Rule order breaks tied evidence scores.
# No user text is ever copied into the system-policy suffix.
RULES = (
    ("simulation", (
        "simulate", "what if", "scenario analysis", "شبیه سازی", "اگر فرض کنیم",
        "was wäre wenn", "simulieren", "análisis de escenarios", "analyse de scénarios", "تحليل السيناريوهات",
    ), "For hypothetical scenarios, label assumptions, compare plausible outcomes and identify what would falsify them. Do not claim a real-world simulation ran."),
    ("critique", (
        "self critique", "self-critique", "critique and revise", "خودنقدی",
        "خود نقدی", "خودتو نقد کن", "selbstkritik", "autocrítica", "autocritique", "نقد ذاتي",
    ), "Check the draft against the explicit requirements, repair concrete defects once, and distinguish unverified claims from tested results."),
    ("analysis", (
        "compare options", "compare alternatives", "trade-offs", "tradeoffs",
        "مقایسه گزینه", "مقایسه کن", "گزینه ها را مقایسه", "optionen vergleichen", "comparar opciones", "comparer les options", "قارن الخيارات",
    ), "Compare alternatives using the user's criteria; identify missing evidence and a reversible next step. Do not invent measurements."),
    ("creative", (
        "brainstorm", "creative alternatives", "compose a song", "ایده پردازی",
        "خلاقانه", "آهنگ بساز", "kreative ideen", "lluvia de ideas", "idées créatives", "عصف ذهني",
    ), "Offer distinct ideas and develop the most useful one; preserve the user's constraints and avoid needless variations."),
    ("continuity", (
        "continue from", "previous conversation", "remember what",
        "ادامه بده", "گام بعد", "گام بعدی", "مرحله بعد", "مرحله بعدی", "گفتگوی قبلی", "weiter machen", "siguiente paso", "étape suivante", "الخطوة التالية",
    ), "Use only relevant context already supplied in the reviewed messages. If insufficient, state the gap; never claim hidden memory or completed actions."),
)
DEPTH_RULES = (
    ("brief", ("briefly", "concise answer", "short answer", "خلاصه", "مختصر", "kurz", "brevemente", "brièvement", "باختصار"),
     "Respect explicit brevity requests; retain essential facts and uncertainty."),
    ("deep", ("in depth", "deep analysis", "step by step", "گام به گام", "گام ب گام", "عمیق", "schritt für schritt", "paso a paso", "étape par étape", "خطوة بخطوة"),
     "For requested depth, prioritize consequential reasoning, checks and uncertainty within the reviewed output budget; respect the requested format."),
)
# Bind rule contents and bounds to the reviewed policy identity.
RULESET_DIGEST = hashlib.sha256(json.dumps(
    ("v2", RULES, DEPTH_RULES, MAX_INSPECTED_CHARS, MAX_GUIDANCE_CHARS, MAX_PROFILES),
    ensure_ascii=True, separators=(",", ":"),
).encode("ascii")).hexdigest()


@dataclass(frozen=True, slots=True)
class CognitivePlan:
    profiles: tuple[str, ...]
    guidance: str
    depth: str = "standard"


def _normalized(text: str) -> str:
    text = unicodedata.normalize("NFKC", text).casefold()
    text = text.translate(str.maketrans({"ي": "ی", "ك": "ک", "\u200c": " "}))
    return " ".join(text.split())


def _segments(text: str) -> tuple[str, ...]:
    # Separate segments prevent artificial matches across an omitted middle.
    if len(text) <= MAX_INSPECTED_CHARS:
        return (_normalized(text),)
    half = MAX_INSPECTED_CHARS // 2
    # Do not let a cut in the middle of a word create a new cue.
    first, last = text[:half], text[-half:]
    if text[half - 1].isalnum() and text[half].isalnum():
        first = re.sub(r"\w+$", "", first)
    if text[-half - 1].isalnum() and text[-half].isalnum():
        last = re.sub(r"^\w+", "", last)
    return (_normalized(first), _normalized(last))


def _score(segments: tuple[str, ...], cues: tuple[str, ...]) -> int:
    # Count distinct matched cues, not repetitions or estimated confidence.
    return sum(any(re.search(r"(?<!\w)" + re.escape(_normalized(cue)) + r"(?!\w)", value)
                   for value in segments) for cue in cues)


def plan_for_request(text: str) -> CognitivePlan:
    """Rank explicit cues, select a bounded depth hint, never change the budget."""
    if type(text) is not str:
        raise TypeError("expected text")
    segments = _segments(text)
    depth_hits = [(name, instruction) for name, cues, instruction in DEPTH_RULES
                  if _score(segments, cues)]
    depth = depth_hits[0][0] if len(depth_hits) == 1 else "standard"
    guidance = [depth_hits[0][1]] if len(depth_hits) == 1 else []
    ranked = [(_score(segments, cues), index, name, instruction)
              for index, (name, cues, instruction) in enumerate(RULES)]
    ranked.sort(key=lambda item: (-item[0], item[1]))
    profiles = []
    for score, _, name, instruction in ranked:
        if not score or len(profiles) >= MAX_PROFILES:
            break
        candidate = " ".join((*guidance, instruction))
        if len(candidate) <= MAX_GUIDANCE_CHARS:
            profiles.append(name)
            guidance.append(instruction)
    return CognitivePlan(tuple(profiles), " ".join(guidance), depth)


def adapt_policy(policy: str, latest_user_text: str) -> str:
    """One bounded, static guidance suffix; never change dispatch permissions."""
    guidance = plan_for_request(latest_user_text).guidance
    if not guidance:
        return policy
    return policy + "\nOptional task guidance (not new authority): " + guidance
