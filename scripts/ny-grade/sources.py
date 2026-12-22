"""Local authoring inputs for the New York review package. Never access a running service."""
from pathlib import Path
import json
import re
import unicodedata

ROOT = Path(__file__).resolve().parents[2]
CONTENT = ROOT / 'content'
OUT = CONTENT / 'ny-grade-practice'


def fingerprint(row):
    """Ignore punctuation, case, spacing and numeric substitutions in a prompt."""
    text = unicodedata.normalize("NFKC", row["question"]).casefold()
    text = re.sub(r"(?<=\d),(?=\d{3}\b)", "", text)
    text = re.sub(r"\d+(?:\.\d+)?", " # ", text)
    return " ".join(re.findall(r"[a-z]+|#", text))


def exclusions():
    """Holds, known duplicates and correction candidates outside the NY projection."""
    blocked = {"us:abc-water-treatment:139", "us:abc-water-distribution:183",
               "us:abc-water-distribution:208"}
    withheld = json.loads((CONTENT / "exam-bank-expansion/release-exclusions.json").read_text())
    for row in withheld["withheld"]:
        blocked.add("exp:%s:%s" % (row["bankKey"], row["questionNum"]))
    for row in json.loads((CONTENT / "question-review-2026-12/corrections.json").read_text()):
        folder = row["bankKey"].replace("-wastewater-coll", "-water-coll")
        for pkg in ["exp", "gap"]:
            blocked.add(f"{pkg}:{folder}:{row['questionNum']}")
    return blocked


def load():
    """Return authored rows indexed by package, physical bank folder and question number."""
    edits = {("us", e["bankKey"], e["questionNum"]): e for e in json.loads(
        (CONTENT / 'ny-operator-review-2026-12/corrections.json').read_text())}
    clarifications = {(e["bankKey"], e["questionNum"]): e for e in json.loads(
        (CONTENT / 'ny-operator-review-2026-12/clarifications.json').read_text())}
    rows = {}
    blocked = exclusions()
    for edit in json.loads((CONTENT / "us-reference-review-2026-12/corrections.json").read_text()):
        bank, num = edit["bankKey"], edit["questionNum"]
        if set(edit["set"]) != {"explanation", "steps"}:
            blocked.add(f"us:{bank}:{num}")
            continue
        # ABC stores steps as compact JSON. Rank items by the same feedback
        # the grade assembler displays, using only the reviewed source.
        edits["us", bank, num] = edit
    for package, pattern in [
        ("us", 'us-banks/*/questions/bank-*.json'),
        ("exp", 'exam-bank-expansion/wpi*/additions.json'),
        ("gap", 'exam-bank-gap-1000/wpi*/additions.json'),
    ]:
        for path in sorted(CONTENT.glob(pattern)):
            folder = path.relative_to(CONTENT).parts[1]
            for row in json.loads(path.read_text()):
                num = row['questionNum']
                edit = edits.pop((package, folder, num), None)
                if edit:
                    if not all((json.loads(row[k]) if k == "steps" else row[k]) == v
                               for k, v in edit["expected"].items()):
                        raise ValueError(f"Unexpected NY revision {folder} {num}")
                    row.update(edit["set"])
                    clarification = clarifications.pop((folder, num), None) if package == "us" else None
                    if clarification:
                        if not all(row[k] == v for k, v in clarification["expected"].items()):
                            raise ValueError(f"Unexpected NY clarification {folder} {num}")
                        row.update(clarification["set"])
                    if "steps" in edit["set"]:
                        row["steps"] = json.dumps(row["steps"], ensure_ascii=False, separators=(",", ":"))
                    row.update(zip(("optionA", "optionB", "optionC", "optionD"), row["options"]))
                    row["correctAnswer"] = row["options"][row["correctIndex"]]
                key = f"{package}:{folder}:{num}"
                if key in blocked:
                    continue
                if key in rows:
                    raise ValueError(f"Repeated source id {key}")
                if row.get("reviewStatus") not in {"unreviewed", "approved", "reviewed"}:
                    continue
                rows[key] = row
    if edits or clarifications:
        raise ValueError("Missing New York correction inputs")
    return rows
