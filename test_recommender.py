import unittest
from pathlib import Path

from recommender import Recommender


class ActivityPreferencesTest(unittest.TestCase):
    def setUp(self):
        data = Path(__file__).resolve().parent / "data"
        self.engine = Recommender(data / "destinations.csv", data / "roads.csv")

    def test_rejects_non_lists_even_when_falsy(self):
        for value in (None, 0, False, "", {}, "Photography"):
            with self.subTest(value=value):
                results, error = self.engine.recommend({"activities": value})
                self.assertTrue(error)
                self.assertEqual(results, [])

    def test_invalid_choices_do_not_change_history(self):
        self.engine.recommend({"activities": ["Photography"]})
        before = self.engine.history()
        self.assertTrue(before)
        for choices in ([""], [None], [{}], ["Unknown"], ["Photography", "Unknown"]):
            with self.subTest(choices=choices):
                results, error = self.engine.recommend({"activities": choices})
                self.assertTrue(error)
                self.assertEqual(results, [])
                self.assertEqual(self.engine.history(), before)

    def test_empty_and_omitted_activities_are_equivalent(self):
        results, error = self.engine.recommend({})
        self.assertIsNone(error)
        self.assertTrue(results)
        self.assertEqual(self.engine.recommend({"activities": []}), (results, None))

    def test_all_listed_activities_are_accepted(self):
        for activity in self.engine.meta()["activities"]:
            with self.subTest(activity=activity):
                results, error = self.engine.recommend({"activities": [activity]})
                self.assertIsNone(error)
                self.assertTrue(results)
                self.assertTrue(all(activity in row["activities"] for row in results))


if __name__ == "__main__":
    unittest.main()
