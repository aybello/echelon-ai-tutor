"""Read a built New York package offline. Never change release state or print item text."""
import argparse
import ast
import hashlib
import json
import math
import operator
import os
from pathlib import Path
import re
import subprocess
from decimal import Decimal
from fractions import Fraction

from sources import OUT, fingerprint

OPERATORS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv}
NUMBER = re.compile(r"^(\$?)(-?\d+(?:\.\d+)?)(.*)$")
TEXT_TYPES = {".js", ".cjs", ".mjs", ".json", ".html", ".txt", ".css", ".map", ".svg", ".xml"}


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def arithmetic(shown):
    """Use exact rational arithmetic on the learner-facing substitution step."""
    expr = shown.split("=")[0].replace(",", "").strip().translate(str.maketrans("×x÷−", "**/-"))
    require(0 < len(expr) < 1000 and re.fullmatch(r"[\d .+*/()-]+", expr), "Invalid arithmetic")
    tree = ast.parse(expr, mode="eval")
    def evaluate(node):
        if isinstance(node, ast.Constant) and type(node.value) in (int, float):
            return Fraction(ast.get_source_segment(expr, node))
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.USub):
            return -evaluate(node.operand)
        if isinstance(node, ast.BinOp) and type(node.op) in OPERATORS:
            return OPERATORS[type(node.op)](evaluate(node.left), evaluate(node.right))
        raise ValueError("Unsupported calculation")
    return evaluate(tree.body)


def check_math(q):
    options = [NUMBER.fullmatch(option.replace(",", "")) for option in q["options"]]
    require(all(options), "Non-numeric calculation option")
    require(len({(o[1], o[3].strip().lower()) for o in options}) == 1, "Different answer units")
    require(len({Decimal(o[2]) for o in options}) == 4, "Equivalent distractors")
    answer = Decimal(options[q["correctIndex"]][2])
    steps = q["steps"]
    require(len(steps) == 3 and steps[-1]["c"] == q["options"][q["correctIndex"]], "Steps differ from answer")
    value = arithmetic(steps[1]["c"])
    # Round once, to the displayed precision. A midpoint rounds away from zero.
    scale = 10 ** -answer.as_tuple().exponent
    nearest = math.floor(abs(value) * scale + Fraction(1, 2))
    require(Fraction(answer) == Fraction(-nearest if value < 0 else nearest, scale), "Arithmetic mismatch")


def anchored_file(path):
    require(not path.is_symlink() and path.is_file(), "Missing or linked file")
    return path.read_bytes()


def scan_public(directory, prompts):
    require(not directory.is_symlink() and directory.is_dir(), "Missing or linked public directory")
    require(anchored_file(directory / "index.html"), "Empty public index")
    targets = []
    for file in directory.rglob("*"):
        require(not file.is_symlink(), "Unexpected link in public output")
        require(file.name != "ny-grade-practice", "Public grade directory")
        if file.is_file() and file.suffix.lower() in TEXT_TYPES:
            targets.append(str(file))
    require(any(path.endswith(".js") for path in targets), "No application scripts in public output")
    # Search all literal stems at once, without emitting any matching line.
    patterns = {json.dumps(text, ensure_ascii=False)[1:-1] for text in prompts}
    patterns.update(text for text in prompts if "\n" not in text)
    require(patterns and "" not in patterns, "Missing prompt scan patterns")
    result = subprocess.run(["grep", "-aFl", "-f", "-", "--", *targets],
                            input="\n".join(patterns).encode(), env={"LC_ALL": "C", "PATH": os.environ["PATH"]},
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False)
    require(result.returncode == 1, "Private prompt detected or public scan incomplete")
    return len(targets)


def verify(dist):
    inventory = json.loads(anchored_file(OUT / "inventory.json"))
    pins = inventory["byGrade"]
    body = json.dumps(pins, separators=(",", ":"), ensure_ascii=False).encode()
    revision = "ny-" + hashlib.sha256(body).hexdigest()[:16]
    require(revision == inventory["revision"] and len(pins) == 19, "Invalid inventory")
    server = anchored_file(dist / "index.js")
    require(revision.encode() in server, "Different server revision")
    private = dist / "ny-grade-practice"
    require(not private.is_symlink() and private.is_dir(), "Missing or linked private directory")
    require({file.name for file in private.iterdir()} == {key + ".json" for key in pins}, "Wrong grade files")
    prompts, normalized = set(), set()
    placements = calculations = 0
    for key, pin in pins.items():
        raw = anchored_file(private / (key + ".json"))
        require(hashlib.sha256(raw).hexdigest() == pin["sha256"] and pin["sha256"].encode() in server,
                "Grade revision mismatch for " + key)
        bank = json.loads(raw)
        rows = bank["questions"]
        require(bank["id"] == key and len(rows) == pin["count"] == 1000, "Grade count mismatch for " + key)
        require(len({q["module"] for q in rows}) == pin["modules"], "Incorrect module count for " + key)
        require(sum(q["isCalc"] for q in rows) == pin["calculations"], "Incorrect math count for " + key)
        stems = set()
        for number, q in enumerate(rows, 1):
            try:
                require(q["id"] == number and q["explanation"].strip(), "Incomplete item")
                answers = {answer.strip().casefold() for answer in q["options"]}
                require(len(q["options"]) == len(answers) == 4 and "" not in answers, "Answer choices")
                require(type(q["correctIndex"]) is int and q["correctIndex"] in range(4), "Key position")
                stem = fingerprint(q)
                require(stem and stem not in stems, "Repeated stem")
                stems.add(stem)
                prompts.add(q["question"].strip())
                if q["isCalc"]:
                    check_math(q)
                    calculations += 1
                else:
                    require(not q["steps"], "Unexpected calculation")
                    if key.startswith("ny-wastewater-"):
                        lengths = sorted(len(option.strip()) for option in q["options"])
                        require(lengths[-1] - lengths[-2] < 20, "Review choice lengths")
                placements += 1
            except Exception:
                raise ValueError(f"Check {key} question {number}") from None
        normalized.update(stems)
    require(len(normalized) == inventory["unique"], "Distinct stem count mismatch")
    scanned = scan_public(dist / "public", prompts)
    return {"revision": revision, "gradeFiles": len(pins), "placements": placements,
            "uniqueNormalized": len(normalized), "calculations": calculations,
            "publicTextFiles": scanned, "publicStemMatches": 0}


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--dist", required=True, type=Path, help="Private build root containing index.js and public/")
    try:
        print(json.dumps(verify(cli.parse_args().dist.resolve()), indent=2))
    except (OSError, ValueError, KeyError, TypeError) as error:
        message = str(error) if type(error) is ValueError else "Unreadable package or missing scan utility"
        raise SystemExit("NY release verification failed. " + message) from None
