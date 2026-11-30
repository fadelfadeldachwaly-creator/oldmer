"""Checks the four-folder structure. Run: python3 -m unittest discover -s Backend/tests/python"""
import pathlib, unittest

ROOT = pathlib.Path(__file__).resolve().parents[3]


class Structure(unittest.TestCase):
    def test_top_level(self):
        self.assertEqual(sorted(p.name for p in ROOT.iterdir() if p.is_dir() and not p.name.startswith(".")),
                         ["Backend", "Database", "Frontend", "shared"])

    def test_backend_split(self):
        for d in ("api", "routes", "controllers", "middleware", "config", "utils", "helpers", "jobs", "tests", "debug"):
            for sub in ("js", "python"):
                self.assertTrue((ROOT / "Backend" / d / sub).is_dir(), f"{d}/{sub}")

    def test_database_files(self):
        for f in ("schema.sql", "indexes.sql", "views.sql"):
            self.assertTrue((ROOT / "Database" / f).is_file())

    def test_port(self):
        self.assertIn("3013", (ROOT / "Backend" / "server.js").read_text())


if __name__ == "__main__":
    unittest.main()
