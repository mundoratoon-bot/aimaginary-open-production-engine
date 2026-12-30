import json
import re
import unittest
from pathlib import Path

SKILL = Path(__file__).resolve().parents[1] / ".claude" / "skills" / "real-3d-look"


class Real3dLook(unittest.TestCase):
    def test_three_is_pinned_where_gtaopass_still_exists(self):
        deps = json.loads((SKILL / "assets" / "package.json").read_text())["dependencies"]
        self.assertEqual(deps["three"], "0.187.0")

    def test_every_library_name_in_the_skill_exists(self):
        code = (SKILL / "assets" / "look.js").read_text()
        exported = set(re.findall(r"export (?:function|class|const) (\w+)", code))
        rows = re.findall(r"^\| \d+ \|[^|]+\|([^|]+)\|", (SKILL / "SKILL.md").read_text(), re.M)
        self.assertEqual(len(rows), 12)
        named = set(re.findall(r"`(\w+)`", " ".join(rows)))
        self.assertTrue(named)
        self.assertEqual(named - exported, set())

    def test_demo_and_city_use_only_exported_names(self):
        exported = set(re.findall(r"export (?:function|class|const) (\w+)", (SKILL / "assets" / "look.js").read_text()))
        for page in ("demo.js", "city.js"):
            used = set(re.findall(r"\blook\.(\w+)", (SKILL / "assets" / page).read_text())) - {"js"}
            self.assertEqual(used - exported, set(), page)

    def test_files_named_in_the_skill_exist(self):
        for name in re.findall(r"`((?:references|scripts|assets)/[\w.-]+)`", (SKILL / "SKILL.md").read_text()):
            self.assertTrue((SKILL / name).is_file(), name)


if __name__ == "__main__":
    unittest.main()
