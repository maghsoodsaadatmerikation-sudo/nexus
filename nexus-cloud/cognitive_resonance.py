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
LAYERED_GUIDANCE = "Check premises and material conflicts before synthesizing the conclusion."
LAYERED_PROFILES = ("simulation", "critique", "analysis", "creative")
EQUILIBRIUM_DEPTH = "Keep the essential reasoning concise; expand only where needed for the requested depth or checks."
EQUILIBRIUM_CREATIVE = "Keep invented possibilities distinct from factual claims; check only what matters."

# Explicit request cues only. Rule order breaks tied evidence scores.
# No user text is ever copied into the system-policy suffix.
RULES = (
    ("simulation", (
        "simulate", "what if", "scenario analysis", "شبیه سازی", "اگر فرض کنیم",
        "was wäre wenn", "simulieren", "análisis de escenarios", "analyse de scénarios", "تحليل السيناريوهات",
    ), "For hypothetical scenarios, label assumptions, compare plausible outcomes and identify what would falsify them. Do not claim a real-world simulation ran."),
    ("critique", (
        "self critique", "self-critique", "critique and revise", "خودنقدی",
        "خود نقدی", "خودتو نقد کن", "selbstkritik", "autocrítica", "autocritique", "نقد ذاتي", "ونقد ذاتي",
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
# Whole-turn correction cues only. A quoted example or unrelated long request
# does not activate this layer. These are instructions, not verified criticism.
FEEDBACK_RULES = (
    ("brevity", ("too long", "make it shorter", "خیلی طولانی بود", "کوتاه ترش کن", "zu lang",
                 "demasiado largo", "trop long", "طويل جدا"),
     "brief", "Revise the preceding answer more concisely; preserve necessary facts and material caveats."),
    ("depth", ("too shallow", "too short", "go deeper", "سطحی بود", "عمق بیشتری بده", "خیلی کوتاه بود",
               "zu oberflächlich", "demasiado superficial", "trop superficiel", "سطحي جدا"),
     "deep", "Expand the relevant reasoning and evidence, not filler; respect the reviewed output budget."),
    ("specificity", ("too vague", "be more specific", "کلی گویی نکن", "خیلی کلی بود", "zu vage",
                     "demasiado vago", "trop vague", "كن أكثر تحديدا"),
     "standard", "Address the concrete requested problem with specific, checkable details; avoid generic restatement."),
    ("accuracy", ("check your answer", "check again", "دوباره بررسی کن", "دوباره چک کن",
                  "prüfe noch einmal", "revisa de nuevo", "vérifie encore", "تحقق مرة أخرى"),
     "standard", "Recheck the prior answer against supplied evidence and explicit constraints; correct actual errors and label unresolved uncertainty."),
    ("directness", ("answer directly", "just answer the question", "مستقیم جواب بده", "فقط جواب سوال رو بده",
                    "antworte direkt", "responde directamente", "réponds directement", "أجب مباشرة"),
     "standard", "Answer the actual question directly, retaining necessary safety and uncertainty; avoid unrelated alternatives."),
    ("creativity", ("be more creative", "too repetitive", "خلاقانه ترش کن", "تکراری بود",
                    "sei kreativer", "sé más creativo", "sois plus créatif", "كن أكثر إبداعا"),
     "standard", "Develop a meaningfully different approach while preserving the original constraints; do not invent facts or completed actions."),
)
MAX_FEEDBACK_CHARS = 160
# Prefixes of explicit requests, not a general intent classifier. The text
# gateway has no tools; browsing and action completion cannot be claimed.
CAPABILITY_RULES = (
    ("live_lookup", (
        "search the web", "browse the web", "look up the latest", "check live",
        "جستجو در وب", "در اینترنت جستجو کن", "آخرین اخبار را پیدا کن",
        "im web suchen", "busca en internet", "cherche sur internet", "ابحث في الإنترنت",
    ), "Live lookup is unavailable in this text-only route. Do not claim a search or current verification; use supplied evidence or explain how to verify."),
    ("external_action", (
        "send the email", "send this email", "deploy the app", "deploy the project",
        "publish the post", "publish this post", "book the flight", "ایمیل را بفرست",
        "پروژه را مستقر کن", "پست را منتشر کن", "ایمیل رو بفرست",
        "sende die e-mail", "envía el correo", "envoie le courriel", "أرسل البريد",
    ), "External execution is unavailable in this text-only route. Provide a usable draft or precise next step; do not claim an action ran or succeeded."),
    ("private_retrieval", (
        "read my emails", "open my calendar", "check my inbox", "find my previous chat",
        "ایمیل هایم را بخوان", "تقویم من را باز کن", "گفتگوی قبلی ام را پیدا کن",
        "lies meine e-mails", "lee mis correos", "lis mes courriels", "اقرأ رسائلي",
    ), "Private retrieval is unavailable in this text-only route. Use only supplied context; identify missing records without implying access or inventing details."),
)
MAX_CAPABILITY_CHARS = 320
# Bind rule contents and bounds to the reviewed policy identity.
RULESET_DIGEST = hashlib.sha256(json.dumps(
    ("v6", RULES, DEPTH_RULES, FEEDBACK_RULES, CAPABILITY_RULES, MAX_FEEDBACK_CHARS, MAX_CAPABILITY_CHARS, MAX_INSPECTED_CHARS, MAX_GUIDANCE_CHARS, MAX_PROFILES, LAYERED_GUIDANCE, LAYERED_PROFILES, EQUILIBRIUM_DEPTH, EQUILIBRIUM_CREATIVE),
    ensure_ascii=True, separators=(",", ":"),
).encode("ascii")).hexdigest()


@dataclass(frozen=True, slots=True)
class CognitivePlan:
    profiles: tuple[str, ...]
    guidance: str
    depth: str = "standard"
    feedback: str | None = None
    capability_limit: str | None = None
    depth_basis: str = "default"
    equilibrium_hints: tuple[str, ...] = ()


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
    if re.fullmatch(r"\w\w", text[half - 1:half + 1]):
        first = re.sub(r"\w+$", "", first)
    if re.fullmatch(r"\w\w", text[-half - 1:-half + 1]):
        last = re.sub(r"^\w+", "", last)
    return (_normalized(first), _normalized(last))


def _score(segments: tuple[str, ...], cues: tuple[str, ...]) -> int:
    # Count distinct matched cues, not repetitions or estimated confidence.
    return sum(any(re.search(r"(?<!\w)" + re.escape(_normalized(cue)) + r"(?!\w)", value)
                   for value in segments) for cue in cues)


def _feedback(text: str, has_prior_answer: bool):
    if not has_prior_answer or len(text) > MAX_FEEDBACK_CHARS:
        return None
    # Deliberately do not strip quotation marks or arbitrary punctuation.
    value = _normalized(text).rstrip(".!?؟").rstrip()
    for name, cues, depth, instruction in FEEDBACK_RULES:
        if value in {_normalized(cue) for cue in cues}:
            return name, depth, instruction
    return None


def _capability_limit(text: str):
    # Inspect the start only, without concatenating omitted text or scanning
    # quoted examples later in a request. Match full prefix words.
    value = _normalized(text[:MAX_CAPABILITY_CHARS])
    for name, cues, instruction in CAPABILITY_RULES:
        if any(re.match(re.escape(_normalized(cue)) + r"(?!\w)", value)
               for cue in cues):
            return name, instruction
    return None


def plan_for_request(text: str, *, has_prior_answer: bool = False) -> CognitivePlan:
    """Rank explicit cues, select a bounded depth hint, never change the budget."""
    if type(text) is not str:
        raise TypeError("expected text")
    if type(has_prior_answer) is not bool:
        raise TypeError("expected boolean prior-answer flag")
    feedback = _feedback(text, has_prior_answer)
    if feedback is not None:
        name, depth, instruction = feedback
        return CognitivePlan((), instruction, depth, name, depth_basis="explicit_feedback")
    segments = _segments(text)
    depth_hits = [(name, instruction) for name, cues, instruction in DEPTH_RULES
                  if _score(segments, cues)]
    depth = depth_hits[0][0] if len(depth_hits) == 1 else "standard"
    depth_basis = ("explicit" if len(depth_hits) == 1 else
                   "conflicting_explicit" if depth_hits else "default")
    capability = _capability_limit(text)
    guidance = [capability[1]] if capability else []
    equilibrium = []
    if len(depth_hits) > 1 and not capability:
        guidance.append(EQUILIBRIUM_DEPTH)
        equilibrium.append("conflicting_depth")
    if len(depth_hits) == 1 and len(" ".join((*guidance, depth_hits[0][1]))) <= MAX_GUIDANCE_CHARS:
        guidance.append(depth_hits[0][1])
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
    # A combination of distinct selected reasoning lenses can justify a
    # small layered-review hint, but never override explicit depth, feedback
    # or a capability boundary. Mere message length and continuity do not
    # imply complexity. If the hint cannot fit, keep the original guidance.
    if (not depth_hits and not capability
            and sum(p in LAYERED_PROFILES for p in profiles) >= 2
            and len(" ".join((*guidance, LAYERED_GUIDANCE))) <= MAX_GUIDANCE_CHARS):
        guidance.append(LAYERED_GUIDANCE)
        depth = "deep"
        depth_basis = "layered_selected_cues"
    if (not capability and "creative" in profiles
            and any(p in {"analysis", "critique", "simulation"} for p in profiles)
            and len(" ".join((*guidance, EQUILIBRIUM_CREATIVE))) <= MAX_GUIDANCE_CHARS):
        guidance.append(EQUILIBRIUM_CREATIVE)
        equilibrium.append("creative_evidence_boundary")
    return CognitivePlan(tuple(profiles), " ".join(guidance), depth,
                         capability_limit=capability[0] if capability else None,
                         depth_basis=depth_basis,
                         equilibrium_hints=tuple(equilibrium))


def adapt_policy(policy: str, latest_user_text: str, *, has_prior_answer: bool = False) -> str:
    """One bounded, static guidance suffix; never change dispatch permissions."""
    guidance = plan_for_request(latest_user_text, has_prior_answer=has_prior_answer).guidance
    if not guidance:
        return policy
    return policy + "\nOptional task guidance (not new authority): " + guidance
