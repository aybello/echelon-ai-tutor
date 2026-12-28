#!/usr/bin/env python3
"""Check for predictable answers using only the wording of answer choices.

Run offline on learner-facing project content after applying review corrections.
Use the same row order and dependency versions for both runs. The tool reads
stdin once and writes aggregate JSON plus a short list of item IDs per bank.
It does not contact services, open a database, print choices or export keys.

    python3 scripts/audit-option-cues.py --self-test
    python3 scripts/audit-option-cues.py < before.ndjson > before.json
    python3 scripts/audit-option-cues.py --baseline before.json --max-rise 0.03 --fail-at 0.70 < after.ndjson

Requirements: Python 3.10+, NumPy, scikit-learn and threadpoolctl installed
locally. Reference run: Python 3.12, NumPy 2.3.5, scikit-learn 1.8.0.
Use one JSON object per line with bankKey, questionNum (or stable content id),
isCalc ("yes"/"no", bool or 1/0), options (array or JSON array text) and a
zero-based correctIndex. Use only course content, never learner or attempt data.
The two shared us-ww practice banks use their unique content id across states.
Keep canonical bank order: GroupKFold groups the four choices of each item,
with group numbers assigned in input order within a bank.

Each bank gets five-fold, out-of-sample estimates on concepts only. Fit word
unigrams and bigrams with TF-IDF and logistic regression separately in each
training fold. No stems, IDs, labels, positions or feedback enter the features.
Tied maxima share one point. freshRate restricts evaluation to items whose
four complete normalized options were absent from that fold's training data.
Random guessing averages 0.25. The shuffled control permutes the held-out keys
50 times after prediction. The position baseline always picks the most common
stored key and does not reflect any display shuffle.

These are editorial signals. Real domain knowledge, recycled concepts, small
samples and common terminology can raise the score. Inspect suggestions with
the stem and explanation. Do not infer exam pass rates, correctness or readiness.
Baseline mode rejects different bank sets, concept IDs/order or model versions.
--max-rise checks for regression. --fail-at checks the absolute option-only
rate and rejects unscored banks. Add --resplit for ten additional five-fold
runs with different partitions. The mean across those ten must also pass both
checks. Run the baseline with the same setting. Use --fail-fresh-at for the
unseen subset and its resplit mean. An unavailable rate fails that check.
With --resplit, add --check-peaks to enforce each supplied --fail-at or
--fail-fresh-at limit on every repeat. Missing or invalid repeats fail.
Any failed check exits 1.
Input and baseline errors exit 2. No bank with <20 concepts is scored.
"""
import argparse
import hashlib
import json
import random
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

try:
    import numpy as np
    import sklearn
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.linear_model import LogisticRegression
    from sklearn.model_selection import GroupKFold
    from threadpoolctl import threadpool_limits
except ImportError:
    sys.exit("Offline dependencies required: numpy, scikit-learn, threadpoolctl.")


METHOD = f"choice-cues-v1/sklearn-{sklearn.__version__}/numpy-{np.__version__}"
MIN_CONCEPTS = 20
REPEATS = 10


def parse(lines):
    banks, seen = defaultdict(list), set()
    for number, line in enumerate(lines, 1):
        try:
            row = json.loads(line)
            bank = row["bankKey"]
            if not re.fullmatch(r"[a-z0-9][a-z0-9_-]{0,79}", bank):
                raise ValueError
            if bank in {"us-ww-treatment", "us-ww-collection"}:
                ident = row["id"]
                suffix = bank.split("-")[-1]
                if not re.fullmatch(rf"us-ww-[a-z]{{2}}-{suffix}\.[a-z-]+\.practice\.[0-9]+", ident):
                    raise ValueError
            else:
                ident = row.get("questionNum", row.get("id"))
                if type(ident) not in (int, str) or not re.fullmatch(r"[1-9][0-9]{0,11}", str(ident)):
                    raise ValueError
                ident = str(ident)
            if (bank, ident) in seen:
                raise ValueError
            seen.add((bank, ident))
            questions = banks[bank]
            calc = row["isCalc"]
            if type(calc) not in (str, int, bool) or calc not in ("yes", "no", 0, 1):
                raise ValueError
            if calc in ("yes", 1):
                continue
            choices = row["options"]
            if isinstance(choices, str):
                choices = json.loads(choices)
            key = row["correctIndex"]
            if type(key) is not int or not 0 <= key < 4:
                raise ValueError
            if not isinstance(choices, list) or len(choices) != 4:
                raise ValueError
            if any(not isinstance(text, str) or not text.strip() for text in choices):
                raise ValueError
            if len(set(choices)) != 4:
                raise ValueError
            questions.append((ident, choices, key))
        except (ValueError, TypeError, KeyError, RecursionError):
            raise ValueError(f"Invalid or repeated content row at line {number}.") from None
    if not banks:
        raise ValueError("No content rows supplied.")
    return banks


def score(items, top):
    ids, options, keys = zip(*items)
    texts = [text for row in options for text in row]
    normalized = [" ".join(text.lower().split()) for text in texts]
    groups = np.repeat(np.arange(len(items)), 4)
    y = np.array([j == key for key in keys for j in range(4)])
    predictions = np.zeros(len(texts))
    unseen = np.zeros(len(texts), dtype=bool)
    empty_folds = 0
    for train, test in GroupKFold(n_splits=5).split(texts, y, groups):
        known = {normalized[i] for i in train}
        unseen[test] = [normalized[i] not in known for i in test]
        vectorizer = TfidfVectorizer(ngram_range=(1, 2), min_df=2)
        try:
            x = vectorizer.fit_transform(texts[i] for i in train)
        except ValueError as exc:
            # With no repeated tokens every choice has the same feature vector.
            if not str(exc).startswith(("empty vocabulary", "After pruning")):
                raise
            empty_folds += 1
            continue
        model = LogisticRegression(C=2, max_iter=200)
        model.fit(x, y[train])
        predictions[test] = model.predict_proba(vectorizer.transform(texts[i] for i in test))[:, 1]
    probabilities = predictions.reshape(-1, 4)
    best = probabilities == probabilities.max(axis=1, keepdims=True)
    winners = best.sum(axis=1)
    indices = np.arange(len(items))
    credit = best[indices, keys] / winners
    fresh = unseen.reshape(-1, 4).all(axis=1)
    rng = np.random.default_rng(731)
    controls = [np.mean(best[indices, rng.permutation(keys)] / winners) for _ in range(50)]
    ordered = np.sort(probabilities, axis=1)
    margin = ordered[:, -1] - ordered[:, -2]
    # Prioritize correctly predicted, unambiguous high-margin items for an editor.
    candidates = sorted(np.flatnonzero(credit == 1), key=lambda i: -margin[i])
    # This independent shortcut gives fractional credit on ties. It is not
    # a feature of the model or a factor in selecting questions for scoring.
    lengths = np.array([[len(choice.strip()) for choice in opts] for opts in options])
    longest = lengths == lengths.max(axis=1, keepdims=True)
    longest_credit = longest[indices, keys] / longest.sum(axis=1)
    return {
        "longestRate": round(float(longest_credit.mean()), 6),
        "optionOnlyRate": round(float(credit.mean()), 6),
        "freshConcepts": int(fresh.sum()),
        "freshRate": round(float(credit[fresh].mean()), 6) if fresh.any() else None,
        "shuffledRate": round(float(np.mean(controls)), 6),
        "bestConstantPositionRate": round(max(Counter(keys).values()) / len(items), 6),
        "tiedPredictions": int((winners > 1).sum()),
        "emptyVocabularyFolds": empty_folds,
        "reviewIds": [ids[i] for i in candidates[:top]],
    }


def resplit_rates(items):
    # Reorder whole questions, never individual choices. Use identical assignments
    # in the before/after runs even when their training vocabulary has changed.
    rates, fresh_rates = [], []
    for i in range(REPEATS):
        sample = list(items)
        random.Random(7891 + 83 * i).shuffle(sample)
        result = score(sample, 0)
        rates.append(result["optionOnlyRate"])
        fresh_rates.append(result["freshRate"])
    return {
        "resplitMean": round(sum(rates) / len(rates), 6),
        "resplitRates": rates,
        "resplitFreshRates": fresh_rates,
        "resplitFreshMean": (round(sum(fresh_rates) / len(fresh_rates), 6)
                             if None not in fresh_rates else None),
    }


def audit(banks, top=5, resplit=False):
    results = {}
    with threadpool_limits(limits=1):
        for bank in sorted(banks):
            items = banks[bank]
            order = "\n".join(item[0] for item in items).encode()
            result = {"concepts": len(items), "idOrder": hashlib.sha256(order).hexdigest()}
            if len(items) >= MIN_CONCEPTS:
                result.update(score(items, top))
                if resplit:
                    result.update(resplit_rates(items))
            else:
                result.update(optionOnlyRate=None, status="too_few_concepts")
            results[bank] = result
    scored = [row for row in results.values() if row["optionOnlyRate"] is not None]
    return {
        "method": METHOD + ("/resplit-v1" if resplit else ""),
        "scoredBanks": len(scored),
        "unscoredBanks": len(results) - len(scored),
        "scoredConcepts": sum(row["concepts"] for row in scored),
        "banks": results,
    }


def compare(report, previous, limit):
    if report["method"] != previous["method"] or report["banks"].keys() != previous["banks"].keys():
        raise ValueError("Different method or bank list.")
    regressions = 0
    for bank, row in report["banks"].items():
        old = previous["banks"][bank]
        if old["idOrder"] != row["idOrder"] or old["concepts"] != row["concepts"]:
            raise ValueError("Different concept membership or input order.")
        if row["optionOnlyRate"] is None:
            continue
        measures = {"optionOnlyRate": "change"}
        if "resplitMean" in row:
            measures["resplitMean"] = "resplitChange"
        for field, delta in measures.items():
            prior = old[field]
            if type(prior) not in (float, int) or not 0 <= prior <= 1:
                raise ValueError("Invalid baseline rate.")
            row[delta] = round(row[field] - prior, 6)
        if limit is not None and any(row[delta] > limit for delta in measures.values()):
            row["aboveLimit"] = True
            regressions += 1
    return regressions


def repeat_peak(rates):
    """Require the entire repeat series. Missing observations cannot lower the peak."""
    if (not isinstance(rates, list) or len(rates) != REPEATS
            or any(type(rate) not in (int, float) or not 0 <= rate <= 1 for rate in rates)):
        return None
    return max(rates)


def check_threshold(report, threshold, check_peaks=False):
    if check_peaks:
        for row in report["banks"].values():
            row["resplitPeak"] = repeat_peak(row.get("resplitRates"))
    flagged = [name for name, row in report["banks"].items()
               if row["optionOnlyRate"] is None or row["optionOnlyRate"] >= threshold
               or row.get("resplitMean", 0) >= threshold
               or (check_peaks and (row["resplitPeak"] is None or row["resplitPeak"] >= threshold))]
    report["threshold"] = threshold
    report["flaggedBanks"] = flagged
    return len(flagged)


def check_fresh_threshold(report, threshold, check_peaks=False):
    # A missing subset in any requested split must never count as a pass.
    fields = ["freshRate"]
    if report["method"].endswith("/resplit-v1"):
        fields.append("resplitFreshMean")
    if check_peaks:
        fields.append("resplitFreshPeak")
        for row in report["banks"].values():
            row["resplitFreshPeak"] = repeat_peak(row.get("resplitFreshRates"))
    flagged = [name for name, row in report["banks"].items()
               if any(row.get(field) is None or row[field] >= threshold for field in fields)]
    report["freshThreshold"] = threshold
    report["flaggedFreshBanks"] = flagged
    return len(flagged)


def self_test():
    def example(n):
        choices = ["red indicator", "green flow", "yellow head", "blue gauge"]
        return json.dumps(dict(bankKey="demo", questionNum=n, isCalc=False,
                               correctIndex=n % 4, options=choices[-(n % 4):] + choices[:-(n % 4)]))

    lines = [example(i) for i in range(1, 41)]
    baseline = audit(parse(lines))
    row = baseline["banks"]["demo"]
    assert row["optionOnlyRate"] == 1 and row["freshRate"] is None
    assert len(row["reviewIds"]) == 5
    assert audit(parse(lines[:10]))["unscoredBanks"] == 1
    no_features = [json.dumps(dict(bankKey="demo", id=n, isCalc="no",
                                  correctIndex=0, options='["a","b","c","d"]')) for n in range(1, 41)]
    control = audit(parse(no_features))
    assert control["banks"]["demo"]["optionOnlyRate"] == 0.25
    repeated = audit(parse(no_features), resplit=True)
    assert repeated["banks"]["demo"]["resplitRates"] == [0.25] * REPEATS
    assert check_threshold(repeated, 0.70) == 0
    assert check_fresh_threshold(repeated, 0.70) == 1
    assert check_threshold(repeated, 0.70, True) == 0
    assert check_fresh_threshold(repeated, 0.70, True) == 1
    assert check_fresh_threshold(audit(parse(lines[:10])), 0.70) == 1
    unique = [json.dumps(dict(bankKey="demo", id=n, isCalc=False, correctIndex=n % 4,
                              options=[f"item{n}choice{x}" for x in range(4)])) for n in range(1, 41)]
    fresh = audit(parse(unique), resplit=True)
    assert fresh["banks"]["demo"]["resplitFreshRates"] == [0.25] * REPEATS
    assert check_fresh_threshold(fresh, 0.70) == 0
    # Both original rates and means pass. A single high run still needs review.
    for check, field, mean, peak, flagged in [
        (check_threshold, "resplitRates", "resplitMean", "resplitPeak", "flaggedBanks"),
        (check_fresh_threshold, "resplitFreshRates", "resplitFreshMean", "resplitFreshPeak", "flaggedFreshBanks"),
    ]:
        row = dict(fresh["banks"]["demo"])
        example_report = {"method": fresh["method"], "banks": {"demo": row}}
        assert check(example_report, 0.70) == 0 and peak not in row
        assert check(example_report, 0.70, True) == 0 and row[peak] == 0.25
        row[field] = [0.25] * (REPEATS - 1) + [0.70]
        row[mean] = sum(row[field]) / REPEATS
        assert check(example_report, 0.70) == 0
        assert check(example_report, 0.70, True) == 1
        assert row[peak] == 0.70 and example_report[flagged] == ["demo"]
        for bad in (None, False, -0.1, 1.1, float("nan"), "0.25"):
            row[field][-1] = bad
            assert check(example_report, 0.70, True) == 1 and row[peak] is None
        row[field].pop()
        assert check(example_report, 0.70, True) == 1
        del row[field]
        assert check(example_report, 0.70, True) == 1
    assert check_fresh_threshold(fresh, 0.25) == 1
    fresh["banks"]["demo"]["resplitFreshMean"] = 0.70
    assert check_fresh_threshold(fresh, 0.70) == 1
    assert fresh["flaggedFreshBanks"] == ["demo"]
    assert compare(repeated, repeated, 0.0) == 0
    try:
        compare(repeated, control, 0.0)
    except ValueError:
        pass
    else:
        raise AssertionError("Incompatible split settings must be rejected")
    higher = audit(parse(no_features), resplit=True)
    higher["banks"]["demo"]["resplitMean"] = 0.70
    assert check_threshold(higher, 0.70) == 1
    assert compare(higher, repeated, 0.0) == 1
    assert check_threshold(audit(parse(lines[:10]), resplit=True), 0.70) == 1
    assert check_threshold(baseline, 0.70) == 1
    assert check_threshold(control, 0.25) == 1  # equality also fails
    assert check_threshold(control, 0.70) == 0
    assert check_threshold(audit(parse(lines[:10])), 0.70) == 1
    assert control["banks"]["demo"]["longestRate"] == 0.25
    assert compare(baseline, control, 0.02) == 1
    assert compare(control, control, 0.0) == 0
    assert audit(parse(lines), top=0)["banks"]["demo"]["reviewIds"] == []
    for invalid in ([], lines + lines[:1], ["{"], [lines[0].replace('"correctIndex": 1', '"correctIndex": 5')]):
        try:
            parse(invalid)
        except ValueError:
            continue
        raise AssertionError("Invalid rows accepted")
    try:
        compare(control, audit(parse(reversed(lines))), 0.0)
    except ValueError:
        pass
    else:
        raise AssertionError("Changed ID order accepted")
    print("Choice cue self-test passed.")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--top", type=int, default=5, help="IDs per bank for manual review, 0 to 25")
    parser.add_argument("--baseline", type=Path, help="JSON report for the same concept IDs and input order")
    parser.add_argument("--max-rise", type=float, help="Fail if any absolute rate increase exceeds this fraction")
    parser.add_argument("--resplit", action="store_true", help="Also check the mean across ten additional five-fold runs")
    parser.add_argument("--check-peaks", action="store_true",
                        help="With --resplit, enforce each supplied rate limit on all ten repeats")
    parser.add_argument("--fail-at", type=float, help="Flag banks at or above this option-only rate or with insufficient data")
    parser.add_argument("--fail-fresh-at", type=float,
                        help="Also flag the subset with all four choices unseen in training, including its "
                             "ten-split mean with --resplit. Missing rates fail this check.")
    args = parser.parse_args()
    if args.fail_fresh_at is not None and not 0 < args.fail_fresh_at <= 1:
        parser.error("--fail-fresh-at requires a fraction in (0, 1]")
    if args.fail_at is not None and not 0 < args.fail_at <= 1:
        parser.error("--fail-at requires a fraction in (0, 1]")
    if args.check_peaks and (not args.resplit or (args.fail_at is None and args.fail_fresh_at is None)):
        parser.error("--check-peaks requires --resplit and --fail-at and/or --fail-fresh-at")
    if args.self_test:
        self_test()
        return 0
    if not 0 <= args.top <= 25:
        parser.error("--top must be in [0, 25].")
    if args.max_rise is not None and (not args.baseline or not 0 <= args.max_rise <= 1):
        parser.error("--max-rise requires --baseline and a fraction in [0, 1].")
    try:
        banks = parse(sys.stdin.buffer)
    except ValueError as exc:
        parser.error(str(exc))
    report = audit(banks, args.top, resplit=args.resplit)
    failures = 0
    if args.baseline:
        try:
            previous = json.loads(args.baseline.read_bytes())
            failures = compare(report, previous, args.max_rise)
        except (ValueError, OSError, TypeError, AttributeError, KeyError, RecursionError):
            parser.error("Unreadable or incompatible baseline. Check versions, bank set and concept ID order.")
    if args.fail_at is not None:
        failures += check_threshold(report, args.fail_at, args.check_peaks)
    if args.fail_fresh_at is not None:
        failures += check_fresh_threshold(report, args.fail_fresh_at, args.check_peaks)
    print(json.dumps(report, indent=2, allow_nan=False))
    return int(failures > 0)


if __name__ == "__main__":
    sys.exit(main())
