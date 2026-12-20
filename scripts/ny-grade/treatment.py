"""Select Echelon New York water treatment practice IDs from local review sources."""
import ast
from collections import Counter, defaultdict
from dataclasses import dataclass
from fractions import Fraction
import hashlib
from itertools import chain
import json
import operator
import re

from sources import OUT, fingerprint, load

NY = "ny-water-treatment"
SOURCE = re.compile(r"(?:us:[a-z]+-water-treatment(?:-[a-z0-9]+)?|(?:exp|gap):wpi-class[1-4]-water):[0-9]+")
# Test all learner-facing fields, including distractors and worked steps.
FOREIGN = re.compile(
    r"\b(?:California|Colorado|Delaware|Florida|Indiana|Iowa|Kentucky|Louisiana|Michigan|Missouri|"
    r"Mississippi|North Carolina|North Dakota|Nebraska|New Mexico|Ohio|Oklahoma|Pennsylvania|"
    r"Utah|Vermont|Wisconsin|Virginia|WPI|ABC|OIT|CEUs?|training credits?|Canada|Canadian|"
    r"Ontario|DWQMS|WHMIS|ORO|OIC|MECP|MOECC|AWWOA|Walkerton|provinc\w*|ministry|"
    r"regulation 170|O\. ?Reg|class|classes|applicant|ged|endorsements?|licens\w*|certification rules)\b", re.I)
LOCAL = re.compile(
    r"\b(?:state|certificat\w*|grades?|examination|candidate|renewal hours|operator exam|"
    r"department|board of|jurisdiction|to the cabinet|subclass|administrative code|credential|permit class|dlc|"
    r"regulator approval|\w*litres?|\w*metres?|\d+\s*(?:kg|kpa)|m3|l/s|program overview)\b", re.I)

# Physical treatment requiring clarification is intentionally outside the basic/well tracks.
CLARIFY = re.compile(
    r"\b(?:sludge withdrawal|settled solids|settled turbidity|presediment\w*|sediment basins?|"
    r"coagul\w*|floc\w*|clarif\w*|alum|jar tests?|rapid mix\w*|sedimentation|settlers?|"
    r"weirs?|settling basins?|settled water|sludge blankets?|surface overflow|flash mix\w*)\b")
SURFACE = re.compile(
    r"\b(?:surface water|gwudi|combined filter|conventional|rapid gravity|river|lake|raw water intake|"
    r"direct filtration|giardia|cryptosporidium|slow sand|watershed|alga\w*|bloom|cyanobacter\w*)\b")
WELL = re.compile(
    r"\b(?:wells?|wellhead\w*|wellfields?|specific drawdown|aquifer\w*|specific capacity|ground ?water|"
    r"submersible|water table|pumping water level|artesian|borehole\w*)\b")
MINERAL = re.compile(
    r"\b(?:iron|manganese|arsenic|greensand|hardness|soften\w*|resin|regenerat\w*|ion.exchange|"
    r"sulfide|air stripping|radon|nitrate|sequest\w*|permanganate|aeration)\b")
ADVANCED = re.compile(
    r"\b(?:membrane\w*|reverse osmosis|nanofiltration|ultrafiltration|microfiltration|"
    r"permeate|ozon\w*|activated carbon|advanced oxidation|ultraviolet|uv\w*|electrodialysis)\b")
FILTER = re.compile(r"\b(?:filter\w*|filtration|underdrain\w*|backwash\w*|media|head ?loss|ripening)\b")
DISINFECT = re.compile(
    r"\b(?:chlor\w*|disinfect\w*|ct|hypochlor\w*|inactivat\w*|contact time|by.?products?|"
    r"baffl\w*|t10|thms?|tthms?|trihalomethane\w*|haloacetic|breakpoint|residual)\b")
SAFETY = re.compile(
    r"\b(?:flood access|chlorine leak|gas detector|cylinder cap|gas alarm|dust cloud|"
    r"hazard\w*|emergency|safety|eyewash|protective|spill\w*|ppe|lockout|tagout|"
    r"confined space|shower|injur\w*|rescue|respirator\w*|leak alarm|security|unauthorized|sds)\b")
MEASURE = re.compile(
    r"\b(?:eye level|meniscus|graduated cylinder|samples?|sampling|reagents?|analy[sz]er\w*|calibrat\w*|titr\w*|probe\w*|blank|"
    r"laboratory|lab|grab|interference|standard solution|turbidimeter|dpd|spectrophotometer)\b")
OPERATIONS = re.compile(
    r"\b(?:acre foot|cavitation|pump\w*|valves?|meters?|gauges?|tanks?|pressure|storage|piping|hydraulic\w*|"
    r"reservoir|maintenance|motor\w*|clearwell|flow rate|tank|backflow|cross.connection|"
    r"instrument\w*|scada|alarm|transmitter|booster|flowmeter|piping|pipes?|check valve)\b")
REGULATORY = re.compile(
    r"\b(?:intermunicipal|utility remains|compliance|reporting|waiver|exemption|regulation\w*|"
    r"public notice|recordkeeping|sdwa|consumer confidence|mcl\w*|"
    r"federal|violation|mandatory|notification|monitoring plan|documentation|logbook|records?)\b")
CHEMICAL = re.compile(
    r"\b(?:feeder\w*|chemicals?|feed\w*|calibration column|stroke|dosing|injection|day tank|"
    r"stock solution|solution strength|corros\w*|stabiliz\w*|ph|orthophosphate|fluorid\w*|alkalinity)\b")
MANAGE = re.compile(
    r"\b(?:selection stud\w*|supervis\w*|leadership|management|strategy|strategic|planning|staff\w*|workforce|"
    r"capital|benchmark\w*|utility scale|asset\w*|audit\w*|master plan|performance targets?|"
    r"program review|succession|budget\w*|pilot|procurement|risk assessment|governance|"
    r"infrastructure|optimization|optimisation|regulatory change|program design|forecast\w*)\b")
SPECIAL = re.compile(
    r"\b(?:lime.soda|recarbonation|ozon\w*|membrane\w*|permeate|advanced oxidation|nanofiltration|"
    r"microfiltration|ultrafiltration|reverse osmosis|uv dose|capital program|chloramin\w*|"
    r"sludge|pilot plant|gas chlor\w*|chlorine dioxide|fluorid\w*|advanced|full.scale|"
    r"tube settler|polymer|dual.media|rapid filter\w*|gravity filter\w*|nitrification|chlorite|bromate)\b")
TOPICS = [
    (MANAGE, "leadership"), (SAFETY, "safety"), (REGULATORY, "records"),
    (CLARIFY, "settling"), (ADVANCED, "advanced"), (MINERAL, "minerals"),
    (WELL, "wells"), (FILTER, "filters"), (MEASURE, "lab"), (DISINFECT, "disinfection"),
    (CHEMICAL, "chemistry"), (OPERATIONS, "equipment"), (SURFACE, "source"),
]

def normalized(text):
    plain = re.sub(r"[-‐–]", " ", text.casefold()).replace("clear well", "clearwell")
    # Prevent common adverbial uses of "well" from assigning a groundwater tag.
    return re.sub(r"\bas well as\b|\bwell (?=downstream|mixed|operated|above|below|before|ahead|within)|residual well\.", "", plain)


def domain(q):
    if q["isCalc"] == "yes":
        return "math"
    if q["bankKey"] == NY and (q["questionNum"] <= 20 or q["questionNum"] == 151):
        return "NY"
    for text in (q["question"] + " " + q["correctAnswer"], q["topic"], q["module"]):
        s = normalized(text)
        for pattern, name in TOPICS:
            if pattern.search(s):
                return name
    if re.search(r"source|taste|odou?r|intake|microb|quality|turbidity|coliform|runoff|contamin|"
                 r"lead|copper|colloid|alga|raw.?water|conductiv", normalized(q["question"] + " " + q["module"])):
        return "source"
    return None


def eligible(q, d, text, grade):
    if d == "NY":
        return q["questionNum"] in ROLE[grade]
    if grade == "C" or grade.startswith("II"):
        # Prefer smaller arithmetic examples at C. 0.5 MGD is an editorial
        # filter, never a substitute for the 1,000-person basic treatment rule.
        limit = 0.5 if grade == "C" else 2.5
        if any(float(x) > limit for x in re.findall(r"([0-9]+(?:[.][0-9]+)?) (?:mgd|million gallons per day)", text)):
            return False
    if grade.endswith("A"):
        return not WELL.search(text) or "direct influence" in text
    if CLARIFY.search(text) or SURFACE.search(text) or re.search(r"lime softening|lime soda|recarbonation", text):
        return False
    if grade == "C":
        return not (SPECIAL.search(text) or MANAGE.search(text)
                    or q["bankKey"].startswith(("wpi-class3", "wpi-class4")))
    return True


ROLE = {
    "C":   (1, 3, 4, 5, 6, 7, 8, 9, 11, 18),
    "IIB": (1, 3, 5, 6, 7, 8, 9, 12, 16, 20),
    "IB":  (1, 3, 6, 7, 8, 9, 10, 16, 18, 20),
    "IIA": (1, 2, 6, 7, 8, 9, 10, 15, 20, 151),
    "IA":  (1, 2, 6, 8, 9, 10, 15, 17, 19, 20),
}

# The grades and assignments use 10 NYCRR Table 5-4.2. The allocations are editorial.
# Wells and other sources share a study filter. Only IA and IIA draw clarification.
LAYOUT = ("NY", "wells", "source", "minerals", "filters", "disinfection", "chemistry",
          "lab", "equipment", "safety", "records", "advanced", "leadership", "settling", "math")
PLAN = {
    "C":   (10, 75, 20, 110, 65, 120, 90, 115, 110, 90, 75,  0,   0,   0, 120),
    "IIB": (10, 80, 20, 130, 65, 105, 85,  95,  85, 65, 55, 55,   0,   0, 150),
    "IB":  (10, 75, 10,  95, 40,  80, 60,  75,  85, 55, 60, 85, 100,   0, 170),
    "IIA": (10,  0, 40,  65, 135,110, 75,  85,  60, 60, 45, 40,  10, 115, 150),
    "IA":  (10,  0, 30,  45, 110, 75, 55,  75,  45, 45, 45, 65, 105, 115, 180),
}
TOPIC_NAMES = {
    "NY": "New York operator roles", "records": "Operations and compliance",
    "wells": "Sources and water quality", "source": "Sources and water quality",
    "minerals": "Chemical treatment and feed", "filters": "Filtration and backwash",
    "disinfection": "Disinfection and CT", "chemistry": "Chemical treatment and feed",
    "lab": "Sampling and laboratory", "equipment": "Equipment and hydraulics",
    "safety": "Safety and emergencies", "advanced": "Specialized treatment",
    "leadership": "Operations and compliance", "settling": "Coagulation and clarification",
    "math": "Treatment calculations",
}

# Every calculation must recompute from the stored expression, in US plant units.
OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv}


def value(node):
    if isinstance(node, ast.Constant) and type(node.value) in (int, float):
        return Fraction(str(node.value))
    if isinstance(node, ast.BinOp) and type(node.op) in OPS:
        return OPS[type(node.op)](value(node.left), value(node.right))
    raise ValueError("Unexpected calculation operator")


def math_key(q):
    expr = q["calculationExpression"]
    result = value(ast.parse(expr, mode="eval").body)
    places = 10 ** int(q["decimalPlaces"])
    rounded = (result * places + Fraction(1, 2)) // 1
    number, unit = q["correctAnswer"].split(" ", 1)
    if Fraction(number.replace(",", "")) * places != rounded or unit != q["unit"]:
        raise ValueError(f"Calculation mismatch for {q['itemId']}")
    units = (unit.lower().replace("percent", "%").replace("hours", "hr").replace("hour", "hr")
             .replace("ft²", "sq ft").replace("ft2", "sq ft").replace(" per ", "/")
             .replace("gal/day/", "gpd/").replace("·", "-").split(" as ")[0])
    return re.sub(r"[0-9.]+", "_", expr.replace(" ", "")), units


STOP = set("in a has the to from into or and at by on use is an this that are for of as with what "
           "be which should how when why it water plant operator one does would most after during "
           "if its do who more time these can through before other than your must all first have "
           "same so best much many who needs change was give provide will only their then over".split())


def terms(text):
    return frozenset(w.rstrip("s") for w in re.findall("[a-z]+", text.lower()) if len(w) > 1 and w not in STOP)


@dataclass
class Item:
    key: str
    q: dict
    subject: str
    text: str
    stem: str
    identity: tuple
    terms: frozenset
    feedback: frozenset


def concept_key(q):
    """Collapse common definitions that recur with different wording across states."""
    answer = normalized(q["correctAnswer"])
    prompt = normalized(q["question"])
    if "contact time" in answer and re.search(r"residual|concentration", answer) and re.search(
            r"which (?:pair|two)|what (?:two|is ct|does ct)|ct (?:concept|represent|mean|value combine)", prompt):
        return ("definition", "ct")
    if "conduct" in prompt and "dissolved ion" in answer:
        return ("definition", "conductivity")
    if "specific capacity" in prompt and re.search(r"(?:per|each) (?:foot|ft)", answer):
        return ("definition", "specific capacity")
    if "ct" in terms(prompt) and "ratio" in answer and "add" in answer:
        return ("definition", "combined inactivation ratio")
    if "chlorine demand" in answer and re.search("higher|increase|greater|rose", answer):
        return ("diagnosis", "chlorine demand")
    return ("answer", fingerprint({"question": answer}))


SHORTCUT = re.compile(r"\b(without|solely|alone|only|every|all|cannot|independent|despite|unverified)\b", re.I)


def has_answer_cue(q):
    # Match scripts/lib/oitAnswerCues.mjs for conceptual questions.
    answer = q["correctAnswer"]
    distractors = [opt for opt in q["options"] if opt != answer]
    shortest, longest = min(map(len, distractors)), max(map(len, distractors))
    return (len(answer) - longest >= 12 or len(answer) >= longest * 1.25
            or (len(answer) < shortest * 0.65 and shortest - len(answer) >= 20)
            or (not SHORTCUT.search(answer) and all(SHORTCUT.search(opt) for opt in distractors)))


def inventory():
    # One canonical source per value-masked stem across the five tracks.
    # Reuse its ID when a shared exercise is selected at more than one grade.
    canonical = {}
    for key, q in load().items():
        if not SOURCE.fullmatch(key) or q["isCalc"] == "yes" and not key.startswith("us:"):
            continue
        visible = " ".join(str(q.get(field) or "") for field in (
            "question", "explanation", "options", "topic", "module", "tip", "steps", "formula"))
        if q["bankKey"] != NY and (FOREIGN.search(visible) or LOCAL.search(visible)):
            continue
        if q["bankKey"] == NY and q["questionNum"] == 150:
            continue  # repeats #1 and adds an unneeded written-exam assumption
        # Hold chlorine leak-testing and re-entry advice pending scope review.
        if re.search(r"ammonia vapou?r|enter later|re.enter|ammonia test", q["correctAnswer"], re.I):
            continue
        subject = domain(q)
        if not subject:
            continue
        text = normalized(" ".join([q["question"], q["correctAnswer"], q["explanation"]]))
        if subject == "math":
            identity = math_key(q)
        else:
            if has_answer_cue(q):
                continue
            identity = concept_key(q)
        stem = fingerprint(q)
        if stem not in canonical or q["bankKey"] == NY:
            canonical[stem] = Item(key, q, subject, text, stem, identity, terms(q["question"]),
                                   terms(q["correctAnswer"] + " " + q["explanation"])
                                   if subject != "math" else frozenset())
    return canonical.values()


def rank(item, grade, use):
    q = item.q
    # Favor foundational prompts at small plants, scenario analysis and
    # supervision at larger plants. Class numbers are source metadata only.
    senior = grade in {"IA", "IB"}
    level = {"easy": 1, "medium": 2, "hard": 3}[q["difficulty"]]
    weight = (level - 2) * (4 if senior else -4 if grade == "C" else 0)
    if q["cognitiveLevel"] == "application":
        weight += 4 if senior else 1
    if item.subject != "math":
        wrong = [len(text) for text in q["options"] if text != q["correctAnswer"]]
        if not min(wrong) <= len(q["correctAnswer"]) <= max(wrong):
            weight -= 1
    if q["bankKey"] == NY:
        weight += 8
    if not item.key.startswith("us:"):
        source_level = int(q["bankKey"].split("-")[1][-1])
        preferred = 4 if senior else 1 if grade == "C" else 2
        weight += 6 - 4 * abs(source_level - preferred)
    if item.subject == "math":
        steps = len(re.findall(r"[-+*/]", q["calculationExpression"]))
        weight += min(6, steps) * (2 if senior else -2 if grade == "C" else 0)
    seed = hashlib.sha256(f"{grade}/{item.key}".encode()).digest()[0]
    return weight + seed / 32 - use[item.key] * 4


def select(grade, candidates, use):
    targets = dict(zip(LAYOUT, PLAN[grade], strict=True))
    assert sum(targets.values()) == 1000
    ranked = defaultdict(list)
    for item in candidates:
        if targets[item.subject] and eligible(item.q, item.subject, item.text, grade):
            ranked[item.subject].append(item)

    chosen, identities = [], set()
    index, feedback = defaultdict(list), defaultdict(list)
    answers = Counter()
    for subject, count in targets.items():
        pool = sorted(ranked[subject], key=lambda item: -rank(item, grade, use))
        # Balance positions without changing the original options. A sparse
        # topic may overrun its share and the next topic restores the balance.
        ceiling = (len(chosen) + count + 3) // 4
        overflow = []
        for i, item in enumerate(chain(pool, overflow)):
            letter = item.q["correctIndex"]
            if answers[letter] >= 250:
                continue
            if i < len(pool) and answers[letter] >= ceiling:
                overflow.append(item)
                continue
            if item.identity in identities:
                continue
            # Reject close rewrites even when a sentence or number changed.
            tokens = item.terms
            if any(2 * len(tokens & seen) >= 0.54 * (len(tokens) + len(seen))
                   for word in tokens for seen in index[word]):
                continue
            if subject != "NY" and any(2 * len(item.feedback & seen) >= 0.52 * (len(item.feedback) + len(seen))
                   for word in item.feedback for seen in feedback[word]):
                continue
            chosen.append(item)
            answers[letter] += 1
            identities.add(item.identity)
            for word in tokens:
                index[word].append(tokens)
            for word in item.feedback:
                feedback[word].append(item.feedback)
            count -= 1
            if not count:
                break
        if count:
            raise ValueError(f"{grade} short {count} in {subject} of {len(pool)}")
    if len({item.stem for item in chosen}) != 1000 or sorted(answers.values()) != [250] * 4:
        raise ValueError(f"{grade} requires 1,000 distinct prompts with balanced keys")
    use.update(item.key for item in chosen)
    return chosen


def main():
    items, use = inventory(), Counter()
    banks, topics = {}, {}
    for grade in PLAN:
        selected = select(grade, items, use)
        banks[grade] = [item.key for item in selected]
        topics.update({item.key: TOPIC_NAMES[item.subject] for item in selected})
        print(grade, len(selected), Counter(item.q["difficulty"] for item in selected))
    OUT.mkdir(exist_ok=True)
    for name, data in [("treatment", banks), ("treatment.topics", dict(sorted(topics.items())))]:
        (OUT / (name + ".json")).write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(len(topics), "distinct treatment prompts")


if __name__ == "__main__":
    main()
