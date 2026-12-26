"""Bounded propositional entailment: no eval, network, or model authority.

Syntax: A-Z atoms, ! negation, & conjunction, | disjunction, -> implication,
parentheses. Unicode logical operator equivalents are accepted. This proves
only relations between symbolic propositions, not factual truth in the world.
"""
from dataclasses import dataclass
from itertools import product
import re

_MAX_QUERY = 512
_MAX_PREMISES = 8
_MAX_ATOMS = 8
_MAX_TOKENS = 128
_MAX_DEPTH = 16
_TRANSLATE = str.maketrans({"¬": "!", "∧": "&", "∨": "|", "→": "->"})
_TOKEN = re.compile(r"[ \t]*(->|[A-Z!&|()])")


@dataclass(frozen=True)
class Entailment:
    status: str
    premise_models: int
    counterexample: tuple[tuple[str, bool], ...] | None = None


class _Parser:
    def __init__(self, formula):
        if not isinstance(formula, str) or not 1 <= len(formula) <= _MAX_QUERY:
            raise ValueError("Invalid bounded formula")
        normalized = formula.translate(_TRANSLATE).strip(" \t")
        self.tokens = []
        self.atoms = set()
        self.pos = 0
        offset = 0
        while offset < len(normalized):
            match = _TOKEN.match(normalized, offset)
            if not match or len(self.tokens) >= _MAX_TOKENS:
                raise ValueError("Unsupported or oversized formula")
            self.tokens.append(match[1])
            offset = match.end()

    def take(self, token):
        if self.pos < len(self.tokens) and self.tokens[self.pos] == token:
            self.pos += 1
            return True
        return False

    def parse(self):
        node = self.implies(0)
        if self.pos != len(self.tokens):
            raise ValueError("Unexpected trailing formula tokens")
        return node

    def implies(self, depth):
        left = self.disjunction(depth)
        if self.take("->"):
            if depth >= _MAX_DEPTH:
                raise ValueError("Formula nesting limit")
            return ("->", left, self.implies(depth + 1))
        return left

    def disjunction(self, depth):
        node = self.conjunction(depth)
        while self.take("|"):
            node = ("|", node, self.conjunction(depth))
        return node

    def conjunction(self, depth):
        node = self.unary(depth)
        while self.take("&"):
            node = ("&", node, self.unary(depth))
        return node

    def unary(self, depth):
        if depth > _MAX_DEPTH:
            raise ValueError("Formula nesting limit")
        if self.take("!"):
            return ("!", self.unary(depth + 1))
        if self.take("("):
            node = self.implies(depth + 1)
            if not self.take(")"):
                raise ValueError("Missing closing parenthesis")
            return node
        if self.pos < len(self.tokens):
            atom = self.tokens[self.pos]
            if len(atom) == 1 and "A" <= atom <= "Z":
                self.pos += 1
                self.atoms.add(atom)
                return ("atom", atom)
        raise ValueError("Expected symbolic atom")


def _evaluate(node, assignment):
    op = node[0]
    if op == "atom":
        return assignment[node[1]]
    if op == "!":
        return not _evaluate(node[1], assignment)
    if op == "&":
        return _evaluate(node[1], assignment) and _evaluate(node[2], assignment)
    if op == "|":
        return _evaluate(node[1], assignment) or _evaluate(node[2], assignment)
    if op == "->":
        return not _evaluate(node[1], assignment) or _evaluate(node[2], assignment)
    raise ValueError("Invalid internal formula")


def assess(premises, conclusion):
    """Exhaustively check at most 2**8 assignments.

    Status is entailed, not_entailed, or inconsistent_premises. Contradictory
    premises are reported separately instead of disguising vacuous entailment.
    A witness for not_entailed satisfies every premise and falsifies conclusion.
    """
    if not isinstance(premises, (list, tuple)) or len(premises) > _MAX_PREMISES:
        raise ValueError("Invalid premise list")
    formulas = [*premises, conclusion]
    if any(not isinstance(f, str) for f in formulas):
        raise ValueError("Expected symbolic formula strings")
    if sum(map(len, formulas)) > _MAX_QUERY:
        raise ValueError("Combined formula limit")
    parsers = [_Parser(formula) for formula in formulas]
    trees = [parser.parse() for parser in parsers]
    atoms = sorted(set.union(*(parser.atoms for parser in parsers)))
    if len(atoms) > _MAX_ATOMS:
        raise ValueError("Atom limit")
    premise_models = 0
    counterexample = None
    for values in product((False, True), repeat=len(atoms)):
        assignment = dict(zip(atoms, values))
        if all(_evaluate(tree, assignment) for tree in trees[:-1]):
            premise_models += 1
            if counterexample is None and not _evaluate(trees[-1], assignment):
                counterexample = tuple(zip(atoms, values))
    if premise_models == 0:
        return Entailment("inconsistent_premises", 0)
    if counterexample is not None:
        return Entailment("not_entailed", premise_models, counterexample)
    return Entailment("entailed", premise_models)


def assess_query(query):
    """Opt-in syntax: logic: A; A -> B |= B (or منطق: ... ⊨ ...).

    Return None for unsupported, malformed, or oversized input. Do not infer
    formulas from natural language, arbitrary code, or untrusted preambles.
    """
    if not isinstance(query, str) or len(query) > _MAX_QUERY or "\n" in query or "\r" in query:
        return None
    text = query.strip(" \t")
    if text.startswith("logic:"):
        body = text[len("logic:"):]
    elif text.startswith("منطق:"):
        body = text[len("منطق:"):]
    else:
        return None
    body = body.replace("⊨", "|=")
    if body.count("|=") != 1:
        return None
    left, right = body.split("|=")
    premises = left.split(";") if left.strip(" \t") else []
    try:
        return assess(premises, right)
    except ValueError:
        return None


def entailment_guidance(query):
    """Fixed server-owned symbolic result; never copy arbitrary query text.

    A provider may still misstate it; generated replies are not verified.
    """
    result = assess_query(query)
    if result is None:
        return None
    if result.status == "inconsistent_premises":
        detail = "premises are inconsistent; do not treat vacuous entailment as meaningful proof."
    elif result.status == "entailed":
        detail = "the conclusion is entailed by the premises."
    else:
        witness = ", ".join(f"{atom}={'true' if value else 'false'}"
                            for atom, value in result.counterexample)
        detail = f"the conclusion is not entailed. Counterexample: {witness}."
    return ("Exact symbolic logic result: " + detail +
            " Explain this result faithfully; it establishes only symbolic entailment, not factual truth.")
