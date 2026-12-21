"""Build the two NY distribution study indexes from local, unreleased candidate material."""
from collections import Counter, defaultdict
from hashlib import sha256
import json
import re

from sources import OUT, fingerprint, load


NY = "us:ny-water-distribution:"
# New York credential decisions: select from the projected revision, including
# the boundary and purchasing-system exceptions in both sets. Skip the second
# agency question (171), repeated D credential (19) and treatment-only items.
CREDENTIALS = {
    "C": {1, 2, 5, 6, 7, 11, 13, 20, 21, 22, 172},
    "D": {1, 2, 5, 6, 8, 9, 11, 12, 13, 15, 18, 21, 22, 172},
}
ROLES = "New York operator roles"

# Technical subject headings. Prefer the actual task over the broad source
# module (many are simply labelled "General", "Processes" or "Math").
SUBJECTS = {
    "Cross-connection control":
        r"backflow|back[- ]?siphon\w*|cross[- ]?connections?|air gaps?|back[- ]?pressure|"
        r"assembly test|testable assembl\w*|vacuum breakers?|"
        r"reduced[- ]pressure (?:principle|zone|assembly)|double check|rpz",
    "Safety and emergency response":
        r"confined|rescue|trench|shoring|excavat\w*|traffic|work zone|safety|gas alarm|"
        r"lock[- ]?out|tag[- ]?out|energized|energization|atmospheric|ppe|"
        r"respirator\w*|electrical shock|gas detector|oxygen|emergency (?!storage|reserve)|security|"
        r"intrusion|evacuat\w*|unconscious|advisory|incident command|barricades?",
    "Metering and water loss":
        r"water[- ]loss\w*|meters?|metering|metered|apparent loss\w*|real loss\w*|"
        r"water (?:audit|balance)|night flow|non[- ]?revenue|dma|billing|"
        r"leak(?:s|age|ing)?|acoustic|correlator",
    "Valves and hydrants":
        r"hydrants?|valves?|prv|actuator|bonnet|gate stem|curb stop",
    "Disinfection and flushing":
        r"chlor\w*|hypochlor\w*|disinfect\w*|residuals?(?! pressure)|contact time|"
        r"thiosulfate|dechlor\w*|flushing|flush|dose|dosing|chemical feed\w*|"
        r"dpd|nitrification|ammonia|ct|trihalomethanes?",
    "Water quality and sampling":
        r"quality|laboratory|water age|samples?|sampling|bacteri\w*|"
        r"microb\w*|turbid\w*|hardness|ph|alkalinity|corrosion|lead|copper|"
        r"pathogen\w*|coliform\w*|coli|contamin\w*|color|odor|taste|biofilm\w*|"
        r"sediment|discol\w*|fluoride|iron|manganese|chain of custody|langelier",
    "Storage and demand":
        r"tanks?|standpipes?|reservoirs?|storage|water tower|turnover|"
        r"detention|peak hour|peak demand|demand patterns?|per capita|fire flow",
    "Pumps and hydraulics":
        r"pumps?|pumping|impellers?|motor\w*|seal|cavitat\w*|pressure|gauges?|"
        r"friction|(?<!drill )head|hydraulic\w*|hammer|surge\w*|transient\w*|booster|"
        r"velocity|headloss|elevation|flow rate|power|energy|horsepower|affinity|"
        r"bearings?|vibration|suction|shaft|generators?|inverters?|psi|npsh|vfd",
    "Mains and service lines":
        r"pipes?|piping|mains?|watermains?|line|installation|breaks?|joints?|"
        r"service connections?|service lines?|connections?|restraint|thrust|"
        r"couplings?|bedding|fittings?|tees?|saddle|looped|ductile|pvc|tracer",
    "System operations and planning":
        r"management|strategy|program|financial|costs?|budget\w*|risk|map\w*|"
        r"assets?|planning|staff\w*|scada|telemetry|documentation|inventory|"
        r"schedule\w*|priorit\w*|leadership|customer\w*|complaint\w*|operations?|"
        r"maintenance|logbook|records?|training|gis|inspection|communication",
}
PATTERNS = [(key, re.compile(r"\b(?:" + pattern + r")\b", re.I))
            for key, pattern in SUBJECTS.items()]

# Distribution-only source folders. A source may have a state-specific title,
# but only jurisdiction-neutral technical tasks can transfer to New York.
FOLDER = re.compile(r"us:[a-z]+-(?:class-e-)?water-(?:[bc]-)?distribution(?:-\w+)?"
                    r"|(?:exp|gap):wpi-class[1-4]-water-dist")
LOCAL = re.compile(
    r"\b(?:canad\w*|provinc\w*|ontario|alberta|manitoba|qu[eé]bec|saskatchewan|whmis|"
    r"prairie|overall responsible|responsible operator|operator in charge|adverse|"
    r"dwqms|mecp|owwco|ccohs|ohsa|csa|oro|oic|e\.?c\.?a|o\.?\s*reg|"
    r"california|colorado|delaware|florida|iowa|indiana|kentucky|louisiana|michigan|"
    r"missouri|mississippi|north carolina|north dakota|new mexico|ohio|oklahoma|"
    r"pennsylvania|texas|utah|vermont|wisconsin|virginia|tceq|deq|dep|dnr|ddw|"
    r"nmed|ccwp|idem|iawea|wpi|abc|state|states|jurisdiction\w*|regulat(?:ion\w*|ory)|"
    r"certif\w*|credential\w*|licens\w*|licenc\w*|exam\w*|applicant\w*|"
    r"ds[1-4]|training credits?|chapter|administrative code|"
    r"statut\w*|grade [a-d]|class [a-d1-4]|federal|law|legally|"
    r"compliance|mcl\w*|action level|maximum contaminant|boil water notice)\b", re.I)
METRIC = re.compile(
    r"\b(?:imperial|metric|kilomet\w*|millimet\w*|centimet\w*|litres?|metres?|kilograms?|"
    r"colour\w*|odour\w*|labour|centre\w*|neighbour\w*|practised|"
    r"prioritis\w*|programme\w*|kpa|mm|kg|km|m[²³23]|l/s|l/min|"
    r"m/s|mld|ml/d|lps|lpm|liters? per second)\b|\d\s*(?:m|l|ml|°c)\b", re.I)
SKIP_MODULE = re.compile(
    r"certification|licensing|rules|regulation\w*|program overview|dwqms|regulatory|"
    r"leadership for distribution|adverse response|canadian|oic|oro duties", re.I)


def answer_length_cue(row):
    """Skip conspicuously longer keyed answers without rewriting any choice."""
    answers = [len(text.strip()) for text in row["options"]]
    keyed = answers.pop(row["correctIndex"])
    longest = max(answers)
    return keyed - longest >= 20 and keyed >= 1.5 * longest


def candidates(rows):
    for key, r in rows.items():
        if not FOLDER.fullmatch(key.rsplit(":", 1)[0]):
            continue
        if answer_length_cue(r):
            continue
        if key.startswith(NY) and (r["questionNum"] <= 22 or r["questionNum"] in (171, 172)):
            if any(r["questionNum"] in allowed for allowed in CREDENTIALS.values()):
                yield key, ROLES
            continue
        body = " ".join([r["question"], *r["options"], r["explanation"], r["formula"]])
        if ("?" not in r["question"] or len(r["question"]) < 36 or len(r["explanation"]) < 78
                or LOCAL.search(body) or METRIC.search(body)
                or (not key.startswith(NY) and SKIP_MODULE.search(r["module"] + " " + r["topic"]))
                or "Canadian" in r["sourceTitle"]):
            continue
        for text in [r["question"] + " " + r["correctAnswer"], r["topic"], r["module"]]:
            subject = next((s for s, pattern in PATTERNS if pattern.search(text)), None)
            if subject:
                yield key, subject
                break


# Editorial study targets, independent of exam weights. Each entry gives
# easy, medium and hard concept counts, then all calculations.
# Rows follow SUBJECTS in order.
PLAN = {
    "C": [
        (29, 46, 5, 0), (35, 54, 7, 0), (21, 30, 6, 8), (44, 60, 8, 3),
        (45, 51, 14, 22), (46, 62, 16, 3), (32, 37, 8, 19), (47, 47, 13, 28),
        (46, 55, 8, 17), (8, 8, 1, 0),
    ],
    "D": [
        (12, 47, 11, 0), (20, 46, 20, 3), (13, 61, 27, 17), (20, 53, 20, 5),
        (14, 38, 26, 30), (16, 45, 22, 5), (15, 48, 20, 29), (25, 57, 45, 49),
        (21, 46, 10, 12), (16, 17, 5, 0),
    ],
}
FOCUS = {
    "C": re.compile(r"\b(?:small|house\w*|residen\w*|service|well|individual|domestic|tap|"
                    r"single|curb|customer|inspect\w*|check\w*|install\w*|field|repair\w*|"
                    r"dry[- ]barrel|replace\w*|elevated|dead[- ]end|routine)\b", re.I),
    "D": re.compile(r"\b(?:interconnect\w*|district|dma|transient|surge|zones?|large|"
                    r"network|strateg\w*|program\w*|leadership|transmission|system[- ]wide|"
                    r"manag\w*|design|capacity|priorit\w*|trend\w*|pattern|peak|balance|"
                    r"forecast\w*|purchase\w*|loss\w*|emergency|coordinate\w*|audit\w*|"
                    r"plan\w*|risk|explain\w*|compare\w*|scada|booster|parallel)\b", re.I),
}
COMMON = set("a an the what where how why which for would does is at and to of if in on are from "
             "was be it can should with has that or when uses this most only by as about water "
             "system operator distribution utility crew during best one so after its per".split())


def words(text):
    return set(re.findall("[a-z]+", text.casefold())) - COMMON


def source_class(key):
    return int(key.split("class")[1][0])


def grades_for(key):
    if key.startswith("us:"):
        return ("C", "D")
    # Class numbers in the Echelon supplements indicate depth only.
    return ("C",) if source_class(key) <= 2 else ("D",)


def rank(key, row, grade):
    """Prioritize New York, then grade-specific technical settings and source depth."""
    other = "D" if grade == "C" else "C"
    stem = row["question"]
    hits = len(set(FOCUS[grade].findall(stem))) - len(set(FOCUS[other].findall(stem)))
    value = 7 * hits + (48 if key.startswith(NY) else 0)
    if not key.startswith("us:"):
        value += 13 if source_class(key) in (1, 4) else 9
    if row["isCalc"] == "yes":
        value += 7 if (row["difficulty"] == "hard") == (grade == "D") else -7
    return -value, sha256((grade + key).encode()).digest()


# Same technical decision phrased in different words across regional banks.
# Keep a single example of each, even when the prompt shares little text.
REPEATS = [
    (r"1 psi|cubic feet|head for water|pressure reading", r"2\.31"),
    (r"cubic (?:foot|feet)", r"7\.48"),
    (r"pump|booster|impeller|suction", r"cavitation|vapou?r bubbles?"),
    (r"parallel|identical pumps?", r"twice|friction|system head|requires more head"),
    (r"parallel", r"(?:higher|more|larger).*(?:share|flow)"),
    (r"reducing valve|pressure slowly", r"leak\w*.*seat|seat.*leak"),
    (r"hydrant", r"drain.*(?:restrict|plug|obstruct|block|clog)"),
    (r"dry.barrel", r"barrel drains"),
    (r"night flow", r"(?:use|demand).*lowest"),
    (r"night flow", r"leak(?:age)? (?:or|control|detection|survey)"),
    (r"dead.end|cul.de.sac", r"flush|replac\w*.*fresh"),
    (r"dead.end|cul.de.sac", r"stay|longer|residual (?:can )?fall|lower chlorine|ages|water sits"),
    (r"dead.end|cul.de.sac", r"blow.off|blowoff"),
    (r"dead.end|loop", r"another|alternate|alternative|second (?:route|path)"),
    (r"pipe|main|coupling", r"outside diameters?"),
    (r"rerout|move|shift|offset|location", r"record drawing|as.built"),
    (r"trench", r"load.*edge|edge.*load"),
    (r"pressure|elevation", r"0\.433"),
]
PAIRS = [(re.compile(q, re.I), re.compile(a, re.I)) for q, a in REPEATS]


class Variety:
    """Exclude number swaps, repeated arithmetic tasks and similar wording across both sets."""

    def __init__(self):
        self.seen = set()
        self.stems = []
        self.index = defaultdict(list)

    def accept(self, r):
        signature = fingerprint(r)
        calc = r["isCalc"] == "yes"
        if calc:
            shape = re.sub(r"\d+(?:\.\d+)?", "#", r["calculationExpression"])
            task = shape, r["unit"].replace("percent", "%")
        else:
            task = fingerprint({"question": r["correctAnswer"]})
        families = {i for i, (q, a) in enumerate(PAIRS) if not calc and
                    q.search(r["question"]) and a.search(r["correctAnswer"])}
        if signature in self.seen or task in self.seen or families & self.seen:
            return False
        stem = words(signature)
        full = stem | words(r["correctAnswer"])
        # Dice overlap catches superficial changes in syntax, numbers and order.
        max_stem, max_body = (.59, .55) if calc else (.52, .50)
        common = Counter(ix for token in stem for ix in self.index[token])
        for ix, n in common.items():
            prev, body = self.stems[ix]
            if (2 * n >= max_stem * (len(prev) + len(stem))
                    or 2 * len(full & body) >= max_body * (len(full) + len(body))):
                return False
        self.seen.update((signature, task, *families))
        for token in stem:
            self.index[token].append(len(self.stems))
        self.stems.append((stem, full))
        return True


def build(rows):
    topics = dict(candidates(rows))
    by_type = defaultdict(list)
    indexes = {g: [] for g in PLAN}
    for key, subject in topics.items():
        row = rows[key]
        if subject == ROLES:
            for grade in PLAN:
                if row["questionNum"] in CREDENTIALS[grade]:
                    indexes[grade].append(key)
            continue
        depth = "math" if row["isCalc"] == "yes" else row["difficulty"]
        by_type[subject, depth].append(key)

    variety = Variety()
    for subject_index, subject in enumerate(SUBJECTS):
        for col, depth in enumerate(("easy", "medium", "hard", "math")):
            pool = by_type[subject, depth]
            targets = {g: PLAN[g][subject_index][col] for g in PLAN}
            ranked = ((rank(k, rows[k], g), g, k) for k in pool for g in grades_for(k))
            for _, grade, key in sorted(ranked):
                if targets[grade] and variety.accept(rows[key]):
                    indexes[grade].append(key)
                    targets[grade] -= 1
            if any(targets.values()):
                raise ValueError(f"Insufficient unique {subject} questions at {depth}: {targets}")
    return indexes, {k: topics[k] for keys in indexes.values() for k in keys}


def main():
    rows = load()
    banks, topics = build(rows)
    for grade, keys in banks.items():
        if len(keys) != 1000 or len({fingerprint(rows[k]) for k in keys}) != 1000:
            raise ValueError(f"Grade {grade} must contain 1,000 distinct prompts")
        print(grade, Counter(topics[k] for k in keys))
    OUT.mkdir(parents=True, exist_ok=True)
    for name, index in (("distribution", banks), ("distribution.topics", topics)):
        (OUT / f"{name}.json").write_text(json.dumps(index, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
