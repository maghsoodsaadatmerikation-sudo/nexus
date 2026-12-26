from fractions import Fraction
import random
import unittest
from linear_equation import LinearSolution, solve_query


class LinearEquationTests(unittest.TestCase):
    def test_exact_fractions_and_decimals(self):
        examples = {
            'algebra: 2*x+3=7': Fraction(2),
            'algebra: 3x=1': Fraction(1, 3),
            'algebra: 0.1x + 0.2 = 0.3': Fraction(1),
            'algebra: 1/2 x - 1/3 = 1/4': Fraction(7, 6),
            'algebra: -x + 2 = 4': Fraction(-2),
            'algebra: 3x - 2 = x + 7': Fraction(9, 2),
            'algebra: 999999999999x = 1': Fraction(1, 999999999999),
            'algebra: 0 = x': Fraction(0),
        }
        for query, answer in examples.items():
            with self.subTest(query=query):
                self.assertEqual(solve_query(query), LinearSolution('unique', answer))

    def test_persian_arabic_digits_and_symbols(self):
        for query in ('جبر: ۲×x+۳=۷', 'جبر: ٢x+٣=٧', 'جبر: ۰٫۵x−۱=۲'):
            answer = Fraction(6) if '٫' in query else Fraction(2)
            self.assertEqual(solve_query(query), LinearSolution('unique', answer))

    def test_identities_and_contradictions(self):
        for q in ('algebra: x=x', 'algebra: 0x=0', 'algebra: x-x=0', 'algebra: 2x+1=x+x+1'):
            self.assertEqual(solve_query(q), LinearSolution('all_real'))
        for q in ('algebra: x=x+1', 'algebra: 0x=1', 'algebra: -x+2=-x-3'):
            self.assertEqual(solve_query(q), LinearSolution('no_solution'))

    def test_unsupported_and_injection_rejected(self):
        for q in ('x=2', 'algebra: 2=2', 'algebra: x*x=4', 'algebra: x^2=4',
                  'algebra: x/2=1', 'algebra: (x+1)=2', 'algebra: y=1',
                  'algebra: sin(x)=0', 'algebra: x=1; import os', 'algebra: x=1\n',
                  'algebra: x=1=2', 'algebra: x=', 'algebra: x++2=4',
                  'algebra: 1/0x=1', 'algebra: x=1/0', 'algebra: x=0.1/2',
                  'algebra: x=1 2', 'algebra: 2*=x', 'algebra: 2x 3=1',
                  'algebra: x=NaN', 'algebra: x=1e2', 'algebra: x=1,2',
                  'algebra: x\u00a0=1', None, 123):
            with self.subTest(query=q):
                self.assertIsNone(solve_query(q))

    def test_limits(self):
        self.assertIsNone(solve_query('algebra: x=' + '1'*13))
        self.assertIsNone(solve_query('algebra: x=' + '1+'*16 + '1'))
        self.assertIsNone(solve_query('algebra: x=1' + ' '*256))
        self.assertEqual(solve_query('algebra: x=' + '1+'*15 + '1'), LinearSolution('unique', Fraction(16)))
        # Pairwise coprime denominators can exceed reduced rational bit bound.
        large = [999999999989,999999999937,999999999929,999999999893,999999999883,999999999797]
        q = 'algebra: x=' + '+'.join(f'1/{n}' for n in large)
        self.assertIsNone(solve_query(q))

    def test_independent_integer_oracle(self):
        rng = random.Random(833)
        for _ in range(1200):
            a,b,c,d = [rng.randrange(-1000,1001) for _ in range(4)]
            q = f'algebra: {a}x{b:+d}={c}x{d:+d}'
            expected = (LinearSolution('all_real' if b == d else 'no_solution') if a == c
                        else LinearSolution('unique', Fraction(d-b,a-c)))
            actual = solve_query(q)
            self.assertEqual(actual, expected, q)
            if actual.status == 'unique':
                self.assertEqual(a*actual.value+b, c*actual.value+d, q)

    def test_independent_rational_oracle(self):
        rng = random.Random(834)
        for _ in range(600):
            a,b,c,d = [Fraction(rng.randrange(-40,41), rng.randrange(1,13)) for _ in range(4)]
            fmt = lambda x: f'{x.numerator}/{x.denominator}'
            add = lambda x: ('+' if x >= 0 else '-') + fmt(abs(x))
            q = f'algebra: {fmt(a)}x{add(b)}={fmt(c)}x{add(d)}'
            expected = (LinearSolution('all_real' if b == d else 'no_solution') if a == c
                        else LinearSolution('unique', (d-b)/(a-c)))
            self.assertEqual(solve_query(q), expected, q)

if __name__ == '__main__':
    unittest.main()
