import unittest
from fractions import Fraction
from numeric_core import percentage, percentage_point_difference, relative_change


class NumericCoreTests(unittest.TestCase):
    def test_percentage(self):
        self.assertEqual(percentage(12, 20), 60)
        self.assertEqual(percentage(1, 3), Fraction(100, 3))

    def test_distinct_changes(self):
        self.assertEqual(percentage_point_difference(40, 60), 20)
        self.assertEqual(relative_change(40, 60), 50)
        self.assertEqual(relative_change("0.2", "0.3"), 50)

    def test_invalid(self):
        for part, total in [(1, 0), (-1, 20), (21, 20), (True, 20), ("1/2", 20)]:
            with self.assertRaises(ValueError):
                percentage(part, total)
        with self.assertRaises(ValueError):
            relative_change(0, 60)


if __name__ == "__main__":
    unittest.main()
