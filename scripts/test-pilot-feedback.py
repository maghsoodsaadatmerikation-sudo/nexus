"""Synthetic local feedback checks. Never read participants' files."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import runpy

summarize = runpy.run_path(str(Path(__file__).with_name("pilot-feedback.py")))["summarize"]
assert summarize([])["useful_share"] is None
with TemporaryDirectory() as root:
    items = []
    for i, (visit, quality) in enumerate([("skip","mixed"),("first","good"),("return","poor"),("return","good")]):
        path = Path(root) / str(i)
        data = dict(schema="merikation.pilot.v1", source="model", outcome="yes", quality=quality, visit=visit)
        path.write_text(json.dumps(data))
        items.append(path)
    assert summarize(items[:1])["self_reported_return_share"] is None
    invalid = Path(root) / "invalid"
    invalid.write_text(json.dumps(dict(data, text="synthetic")))
    result = summarize(items + [items[0], invalid])
    assert result["invalid_files"] == 1 and result["valid_files"] == 4
    assert result["useful_share"] == .5 and result["self_reported_return_share"] == .6667
    assert result["answered_visit"] == 3 and result["quality_by_visit"]["return"]["poor"] == 1
print("Feedback checks passed")
