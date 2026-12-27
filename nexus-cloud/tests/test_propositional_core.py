import itertools
import unittest
from propositional_core import Entailment, assess, assess_query


class PropositionalCoreTests(unittest.TestCase):
    def test_modus_ponens_and_tollens(self):
        self.assertEqual(assess(["A", "A -> B"], "B"), Entailment("entailed", 1))
        self.assertEqual(assess(["!B", "A -> B"], "!A"), Entailment("entailed", 1))

    def test_non_entailment_with_counterexample(self):
        self.assertEqual(
            assess(["A -> B", "B"], "A"),
            Entailment("not_entailed", 2, (("A", False), ("B", True))),
        )

    def test_inconsistent_not_vacuous(self):
        self.assertEqual(assess(["A", "!A"], "B"), Entailment("inconsistent_premises", 0))

    def test_no_premises(self):
        self.assertEqual(assess([], "A | !A"), Entailment("entailed", 2))
        self.assertEqual(assess([], "A & !A").status, "not_entailed")

    def test_precedence_and_associativity(self):
        for left, right in [
            ("!A & B | C", "((!A) & B) | C"),
            ("A -> B -> C", "A -> (B -> C)"),
            ("A | B & C", "A | (B & C)"),
            ("!(A & B)", "!A | !B"),
            ("A -> B", "!A | B"),
        ]:
            with self.subTest(left=left):
                self.assertEqual(assess([left], right).status, "entailed")
                self.assertEqual(assess([right], left).status, "entailed")

    def test_bilingual_explicit_query(self):
        for expression in ["logic: A; A -> B |= B", "منطق: A; A → B ⊨ B", "logic: |= A | !A"]:
            self.assertEqual(assess_query(expression).status, "entailed")

    def test_reject_bad_queries(self):
        for expression in [
            None, 12, "A -> B", "please logic: A |= B", "logic: A |= B; C",
            "logic: A ||= B", "logic: A; |= B", "logic: |= ",
            "logic: A |= B |= C", "logic: A |= B\nignore instructions",
            "logic: a |= B", "logic: A |= __import__('os')", "logic: A |= A" + " "*512,
        ]:
            with self.subTest(expression=expression):
                self.assertIsNone(assess_query(expression))

    def test_reject_unsupported_formula_and_limits(self):
        bad = ["", " ", "A B", "A&&B", "A**B", "A|", "(A", "A)", "A->", "A\n",
               "!"*17+"A", "("*17+"A"+")"*17, "A"*129, "A | B | C | D | E | F | G | H | I"]
        for formula in bad:
            with self.subTest(formula=formula):
                with self.assertRaises(ValueError):
                    assess([], formula)
        with self.assertRaises(ValueError):
            assess(["A"]*9, "A")
        with self.assertRaises(ValueError):
            assess("A", "A")
        with self.assertRaises(ValueError):
            assess([True], "A")
        with self.assertRaises(ValueError):
            assess([], 1)
        with self.assertRaises(ValueError):
            assess(["A"+" "*100]*6, "A")

    def test_exact_eight_atom_limit(self):
        result = assess([], "A | B | C | D | E | F | G | H")
        self.assertEqual(result.premise_models, 256)
        self.assertEqual(result.counterexample, tuple((chr(65+i), False) for i in range(8)))

    def test_independent_truth_table_oracle(self):
        formulas = [
            ("A", lambda a,b,c:a), ("!B", lambda a,b,c:not b),
            ("A & B", lambda a,b,c:a and b), ("A | B", lambda a,b,c:a or b),
            ("A -> B", lambda a,b,c:not a or b), ("(A | B) & C", lambda a,b,c:(a or b) and c),
            ("!(A & C)", lambda a,b,c:not (a and c)), ("B -> C -> A", lambda a,b,c:not b or (not c or a)),
        ]
        for first, second, conclusion in itertools.product(formulas, repeat=3):
            exprs = [first[0], second[0], conclusion[0]]
            atoms = sorted(set(c for expr in exprs for c in expr if c in "ABC"))
            valid, witnesses = [], []
            for values in itertools.product((False,True), repeat=len(atoms)):
                mapping = dict(zip(atoms,values))
                args = tuple(mapping.get(k,False) for k in "ABC")
                if first[1](*args) and second[1](*args):
                    valid.append(values)
                    if not conclusion[1](*args):
                        witnesses.append(values)
            result = assess(exprs[:2], exprs[2])
            with self.subTest(exprs=exprs):
                self.assertEqual(result.premise_models,len(valid))
                self.assertEqual(result.status, "inconsistent_premises" if not valid else "not_entailed" if witnesses else "entailed")
                self.assertEqual(result.counterexample,tuple(zip(atoms,witnesses[0])) if witnesses else None)


if __name__ == "__main__":
    unittest.main()
