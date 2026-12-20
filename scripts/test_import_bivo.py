import copy
import hashlib
import unittest

from import_bivo import COMPETENCES, installation_sql, unique_keys, validate

PDF = b"%PDF-1.7\nSynthetic test bytes only\n"


def fixture():
    goals = [{"id": f"{parent}.1", "competence": parent, "text": "Fictitious fixture",
              "k_level": 3, "page": 1, "school_modules": [], "uek_modules": []}
             for parent in sorted(COMPETENCES)]
    return {"version_key": "synthetic-v1", "source_url": "https://example.invalid/source.pdf",
            "source_sha256": hashlib.sha256(PDF).hexdigest(), "retrieved_on": "2020-11-19",
            "reviewed_goal_ids": [g["id"] for g in goals], "goals": goals}


class ImportTests(unittest.TestCase):
    def test_idempotent_normalization(self):
        original = fixture()
        other = copy.deepcopy(original)
        other["goals"].reverse()
        other["reviewed_goal_ids"].reverse()
        other["retrieved_on"] = "2021-01-01"
        self.assertEqual(validate(PDF, original)["content_sha256"], validate(PDF, other)["content_sha256"])

    def test_reject_changed_source(self):
        with self.assertRaises(ValueError):
            validate(PDF + b"changed", fixture())

    def test_reject_missing_duplicate_and_invalid_ids(self):
        for mutate in (
            lambda f: f["goals"].pop(),
            lambda f: f["goals"].append(f["goals"][0]),
            lambda f: f["goals"][0].update(id="h1.1"),
            lambda f: f["reviewed_goal_ids"].pop(),
            lambda f: f["goals"][0].update(k_level=True),
            lambda f: f["goals"][0].update(school_modules=["fake"]),
        ):
            manifest = fixture()
            mutate(manifest)
            with self.assertRaises(ValueError):
                validate(PDF, manifest)

    def test_changed_text_gets_new_content_digest(self):
        original = fixture()
        other = copy.deepcopy(original)
        other["goals"][0]["text"] += " changed"
        self.assertNotEqual(validate(PDF, original)["content_sha256"], validate(PDF, other)["content_sha256"])

    def test_sql_input_is_encoded_not_interpolated(self):
        manifest = fixture()
        manifest["goals"][0]["text"] = "Synthetic '; DROP TABLE version; -- \\n $install$"
        sql = installation_sql(validate(PDF, manifest))
        self.assertNotIn("DROP TABLE", sql)
        self.assertIn("ON CONFLICT (version_key) DO NOTHING", sql)
        self.assertIn("IS DISTINCT FROM", sql)

    def test_duplicate_json_keys_rejected(self):
        with self.assertRaises(ValueError):
            unique_keys([("id", 1), ("id", 2)])


if __name__ == "__main__":
    unittest.main()
