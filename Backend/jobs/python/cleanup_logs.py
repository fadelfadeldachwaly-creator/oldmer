"""Optional job: trims Database/logs/json/events.json to the last 500 entries."""
import json, pathlib

f = pathlib.Path(__file__).resolve().parents[3] / "Database" / "logs" / "json" / "events.json"
data = json.loads(f.read_text() or "[]")
f.write_text(json.dumps(data[-500:], indent=2))
print("kept", len(data[-500:]), "entries")
