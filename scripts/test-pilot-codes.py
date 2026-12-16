"""Synthetic only. No account access or network."""
from pathlib import Path
import runpy

module = runpy.run_path(str(Path(__file__).with_name("pilot-codes.py")))
aggregate = module["aggregate"]
rows = []
for lang in module["LANGUAGES"]:
    rows.extend([f"MERIKATION / start-v2 / {lang} / repeat / useful / day7",
                 f"MERIKATION / review-v1 / {lang} / unavailable / pass / fail"])
bad = ["PRIVATE-271", rows[0] + " / PRIVATE-271", rows[1].replace("fail", "unavailable"),
       rows[1].replace("unavailable / pass / fail", "skip / skip / skip"),
       rows[0].replace("useful", "ok"), rows[0].replace("en", "xx")]
result = aggregate(rows + bad)
assert result["rejected"] == len(bad) and "PRIVATE-271" not in str(result)
assert not aggregate([])["by_form_and_language"]
for lang in module["LANGUAGES"]:
    group = result["by_form_and_language"]
    assert group["start-v2"][lang]["task"] == {"repeat": 1}
    assert group["review-v1"][lang]["local_privacy"] == {"fail": 1}
    assert group["review-v1"][lang]["schedule"] == {"unavailable": 1}
print("PASS: seven languages, both forms, no raw fields in output")
