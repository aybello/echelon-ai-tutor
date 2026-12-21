"""Select existing, traceable New York collection practice candidates offline.

Run from the repository root with python3 scripts/ny-grade/collection.py.
The index is study material. It does not grant access or approve a question.
"""
import ast
from collections import Counter, defaultdict
from fractions import Fraction
from dataclasses import dataclass
from hashlib import sha256
import json
import operator
import re
import unicodedata

from sources import OUT, fingerprint, load


# Page 4 of each NYWEA-linked WPI collection outline, scaled to 1,000.
# E equipment, R sewer operations and repair, L lift stations, M monitoring,
# S safety and administration. A calculation also belongs to its subject.
E, R, L, M, S = range(5)
QUOTAS = ((270, 270, 180, 140, 140), (250, 250, 180, 160, 160),
          (230, 240, 180, 180, 170), (230, 230, 160, 200, 180))
MATH_COUNTS = (100, 100, 120, 160)
CLASS = re.compile(r'^wpi-class([1-4])-water-coll$')
LOCAL = re.compile(
    r'\b(?:canad\w*|can/|ontario|qu[eé]bec|provinc\w*|alberta|saskatchewan|manitoba|'
    r'bc|pei|nova scotia|new brunswick|newfoundland|yukon|oro|oic|owwco|o\.\s*reg|'
    r'whmis|mecp|ohsa|csa|environm\w* compliance approval|ec[ao]|'
    r'colorado|california|iowa|illinois|kentucky|louisiana|minnesota|missouri|'
    r'mississippi|north carolina|north dakota|new mexico|ohio|oklahoma|'
    r'pennsylvania|texas|utah|vermont|new england|wisconsin|'
    r'tceq|tpdes|pa dep|nywea|newea|cwea|mwea|iawea|cac|csmi?|cal-?osha|'
    r'abc|wpi|nmac|certificate|certification|certified operator|continuing education|'
    r'licen[sc]\w*|licensing|competency exams?|regulation 129|'
    r'grade [1-4a-d]|class (?:[1-4a-d]|i{1,3}|iv)|jurisdiction\w*|state law|statewide|'
    r'by-?laws?|authorized state|state rule\w*|state agency|state permit|state regulat\w*|'
    r'odour\w*|labour\w*|neighbour\w*|colour\w*|centre\w*|behaviour\w*|authoris\w*|recognis\w*|sulph\w*)\b', re.I)
METRIC = re.compile(
    r'\b(?:imperial|cad|metric|m\^?[23]|mm|km|cm|ha|hectares?|metres?|'
    r'megalit(?:res?|ers?)|milli(?:metres?|meters?)|kilo(?:metres?|meters?|grams?)|kg|kpa|lit(?:res?|ers?)|'
    r'l/s|l/min|lpm|lps|ml/d|mld|ml/day|m/s|m/h|m/day|l/day|l/minute)\b|'
    r'\d\s*(?:m|l|ml)(?:$|[\s./²³,;])|°\s*c\b', re.I)
EXCLUDE = re.compile(
    r'certification|program overview|statutes and rules|wastewater treatment|'
    r'regulations$|traffic control devices|removal and loading calculations|'
    r'design criteria|general information|oro duties|oro leadership|'
    r'regulation 129|regulatory reporting|regulatory leadership|operator duties|'
    r'public notification programs|regulatory change|governance awareness|'
    r'operator licensing|operating authority|removal efficiency|'
    r'underground service alert|general regulatory|regulatory inspection', re.I)
OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv}


def rational(tree):
    if isinstance(tree, ast.Constant) and type(tree.value) in (int, float):
        return Fraction(str(tree.value))
    if isinstance(tree, ast.BinOp) and type(tree.op) in OPS:
        return OPS[type(tree.op)](rational(tree.left), rational(tree.right))
    raise ValueError('Outside basic arithmetic')


def valid_math(q):
    expr = q.get('calculationExpression') or ''
    if not re.fullmatch(r'[\s\d()+*/.-]{1,180}', expr):
        return False
    try:
        exact = rational(ast.parse(expr.strip(), mode='eval').body)
        raw = q['correctAnswer'].replace(',', '').lstrip('$')
        n = re.match(r'(\d+(?:\.\d+)?)', raw)
        if not n or exact < 0:
            return False
        # Positive, final rounding only. Match the printed precision.
        factor = 10 ** len(n.group(1).partition('.')[2])
        return (exact * factor + Fraction(1, 2)) // 1 == Fraction(n.group(1)) * factor
    except (ArithmeticError, SyntaxError, ValueError, RecursionError):
        return False


def eligible(q):
    if q['module'] != 'Safety & Regulations' and EXCLUDE.search(q['module']):
        return False
    if EXCLUDE.search(q['topic']):
        return False
    options = q['options']
    if (len(options) != 4 or len({o.strip().casefold() for o in options}) != 4
            or q['correctIndex'] not in range(4) or options[q['correctIndex']] != q['correctAnswer']
            or options != [q['option' + ch] for ch in 'ABCD']):
        return False
    if min(map(len, options)) == 0 or len(q['explanation'])<42:
        return False
    text = unicodedata.normalize('NFKC', ' '.join([
        q['question'], q['explanation'], * options, q.get('formula') or '', q.get('unit') or '',
        q.get('steps') or ''
    ]))
    if LOCAL.search(text) or METRIC.search(text):
        return False
    if q['isCalc'] == 'yes':
        return valid_math(q)
    # Exclude a strong visual cue when the keyed answer dwarfs every foil.
    return len(q['correctAnswer']) < 2.2 * max(len(o) for o in options if o != q['correctAnswer'])


def subject(q):
    """Classify by the task being assessed, including cross-cutting modules."""
    mod = q['module'].lower()
    topic = q['topic'].lower()
    stem = (q['question'] + ' ' + q['correctAnswer']).lower()
    if q['isCalc'] == 'yes' and re.search(r'\$|\b(?:usd|dollars?|costs?|labor|crew[- ]hours?|billing)\b', stem):
        return S
    # Some expansion modules span multiple domains. In these rows the
    # specific task label is more reliable than the parent module.
    if mod in {'equipment operation & maintenance', 'collection system components',
               'collection system monitoring & evaluation', 'lift station operation and maintenance',
               'safety & regulations'}:
        if re.match(r'air release|cctv|cleaning production|equipment care|jetting|technology evaluation|'
                    r'innovation|sewer cleaning|optimization of cleaning|pipe bursting|spot repair', topic):
            return E
        if re.match(r'flow monitoring|i&i|odour|odor|infiltration|night flow|private side|'
                    r'long term i&i|rdii|step testing|capacity|performance benchmarking|'
                    r'basin comparison|monitoring program|sampling|condition |rainfall|defect', topic):
            return M
        if re.match(r'force main|energy |lift station|pump type|fleet reliability|wet wells', topic):
            return L
        if re.match(r'blockage|collection system mapping|corrosion|fog|grate and cover|'
                    r'gravity|manhole|lateral|rehabilitation|sewer rehabilitation', topic):
            return R
        return S
    if mod.startswith('industrial pretreatment'):
        return M
    if topic.startswith(('pump arithmetic', 'wet well', 'lift station concepts')):
        return L
    if mod.startswith(('equipment ', 'tools ', 'mechanical systems', 'cross-connection')):
        return E
    if mod.startswith(('lift ', 'pumping')):
        return L
    if mod.startswith(('safety', 'work hazard', 'admin', 'management', 'regulations')):
        return S
    if mod.startswith(('inflow', 'infiltration', 'sampling', 'wastewater characteristics',
                       'flow, hydraulics', 'collection system monitoring,')):
        return M
    if re.search(r'\b(?:trenchless|bursting head|grout\w* packer|sliplin\w*|roller|ram|mandrel|'
                 r'vacuum pump|dye|smoke|nozzle\w*|rodder|compactor\w*|injector|'
                 r'pipe laser|location equipment|locator|vibration sensor|'
                 r'sonar|cctv camera|inclinometer|gauge|jetter|tow winch)\b', stem):
        return E
    if mod.startswith(('pipe materials', 'system construction', 'rehabilitation',
                       'collection system operation,', 'gravity sewer', 'manhole', 'mapping')):
        return R
    if re.search(r'^(inspection, cctv|cleaning and maintenance)', mod):
        # The equipment domain includes hydraulic and mechanical cleaning,
        # condition inspection technologies and physical repair tools.
        if re.search(r'\b(camera|machine|tool|jet\w*|hydraulic|pressure|rod\w*|'
                     r'vacuum|cleaning truck|reel|flush\w*|nozzle|equipment|'
                     r'cutter|pig|cable|winch|sonar|robot\w*|lens)\b', stem):
            return E
        return R
    if mod == 'force mains':
        if re.search(r'\bair\b|valve|appurtenance|surge|pig\b', stem):
            return E
        return L
    if mod.startswith(('odor', 'odour')):
        return M
    if re.search(r'\b(?:wells?|pump\w*|float\w*|lift stations?|force mains?|impeller|'
                 r'volute|head loss|horsepower|motor\w*)\b', stem):
        return L
    if re.search(r'\b(?:budget|contract|labor|costs?|price|invoice|overtime|'
                 r'crew-hours?|unit rate|productivity|per day of work|work orders?|'
                 r'public (?:safety|notification|communication)|dollars?|training|annual|spill|hazards?|emergency|safety)\b|\$', stem):
        return S
    if re.search(r'cctv|cleaning equipment|inspection technique|leak detection|'
                 r'inspection methods|chemical feeder|locating|air release|'
                 r'usage and care|hand tool|hydraulic cleaning|equipment', topic):
        return E
    if re.search(r'\b(?:cameras?|sonar|dye|smoke|jets?|jetting|nozzles?|'
                 r'cleaning truck|rodding|cleaning equipment|vacuum truck|'
                 r'mechanical cleaning|air release|valve\w*|hoses?|meters?|'
                 r'calibrat\w*|chemical feed\w*|hoist\w*|cctv|sensor\w*|'
                 r'compactor|blower\w*|tools?|equipment)\b', stem):
        return E
    if re.search(r'infiltration|inflow|flow rate|flow data|tracer|surcharge|'
                 r'\bmgd\b|\bcfs\b|flowmeter|sampling|composite|rain\w*|'
                 r'monitor\w*|velocity', stem):
        return M
    return R


# Practice questions can emphasize different kinds of math than the
# 100-question mock. Preserve the total, avoid recycling one problem type.
# Preferred easy/hard percentages for non-math items. Other seats go to
# applied, medium questions, including troubleshooting at every grade.
MIX = ((58, 3), (38, 10), (23, 22), (14, 37))
CALCS = ((18, 35, 31, 12, 4), (12, 32, 37, 15, 4), (15, 36, 36, 27, 6), (20, 43, 43, 41, 13))
NOISE = frozenset("""
a an the and for what why how who when where does which best most first is are do
should can be of in with to from at on as by many more this that it has have next
or so than each after before will during must would if into one two use used
usually typical typically main purpose primarily primary mainly cause likely most
crew operator sewer wastewater normal collection system common about inch
feet gallons minutes ft day gal gpm calculate min total round nearest answer
""".split())


def tokens(s):
    words = re.findall('[a-z]+', s.lower())
    return frozenset(re.sub(r'(?:ing|ed|s)$', '', t) if len(t)>4 else t
                     for t in words if t not in NOISE)


def shape(s):
    return fingerprint({'question': s})


def calc_pattern(q):
    # Treat the operation, output and scenario together as a calculation.
    # Preserve common unit conversions, not instances of the measured data.
    expr = q['calculationExpression'].replace(' ', '')
    fixed = {'0.785', '0.7854', '3.14', '3.1416', '7.48', '8.34', '2.31', '0.746', '3960', '448.8', '1440'}
    expr = re.sub(r'\d+(?:\.\d+)?', lambda m: m[0] if m[0] in fixed else '#', expr)
    # Ignore ordering, extra parentheses and multiplying via division by an
    # efficiency factor. Percent and decimal efficiencies use one structure.
    expr = expr.replace('/(#/#)', '/#').replace('*(#/#)', '*#')
    ops = (expr.count('+'), expr.count('-'), expr.count('#'), tuple(sorted(re.findall(r'[\d.]+', expr))))
    unit = q.get('unit', '').replace('percent', '%').lower()
    stem = q['question'].lower()
    context = next((label for label, pattern in (
        ('power', 'efficiency|power|horsepower|kwh| kw'), ('work', 'crew-hour|budget|cost|labor|price|expenses'),
        ('drive', 'rpm|motor'), ('monitor', 'rain|infiltra|inflow and infiltration|basin'),
        ('fall', 'slope|elevation|invert|fall'), ('chemical', 'chemical|dose|dosing|chlorine'),
        ('jet', 'jet|nozzle|hose'), ('cleaning', 'clean|flush|sediment|grit'),
        ('station', 'wet.well|pump|station'), ('pressure', 'force main|pressure'),
        ('civil', 'trench|backfill|pavement|excavat'), ('volume', 'tank|storage|manhole'),
        ('flow', 'velocity|flow'), ('inspection', 'program|inspection|inspect|cctv')
    ) if re.search(pattern, stem)), 'other')
    if context == 'station' and unit == 'ft' and re.fullmatch(r'#(?:\+#)+', expr):
        return context, unit, 'static plus losses'
    return context, unit, ops


# Common paraphrases in the state practice banks can point to the same
# field decision despite very different wording. Keep one representative
# per grade for these answers, across domain and package boundaries.
DECISIONS = re.compile(
    r'(?P<sag>\bsag\b|low spot in the pipe|pipe sag|localized low spot)|'
    r'(?P<backflow>check valve)|(?P<roots>root cutt|rotary cutter)|'
    r'(?P<air>air release valve)|(?P<wire>tracer wire)|'
    r'(?P<hammer>water hammer)|(?P<power>three phase.*rotation)|'
    r'(?P<cavitation>cavitation|vapor bubbles)|'
    r'(?P<smell>sense of smell|dull.*smell|olfactory|loss of odor)|'
    r'(?P<goggles>face shield.*goggles|goggles.*face shield)|'
    r'(?P<pressure>operating pressure.*surge|surge.*operating pressure)|'
    r'(?P<acid>sulfuric acid|hydrogen sulfide.*acid|acid attack)|'
    r'(?P<storage>wet well.*(?:holds|stores|receives))|'
    r'(?P<frequency>motor speed.*frequency|frequency.*motor speed)|'
    r'(?P<fall>static.*friction)|(?P<head>higher combined flow.*friction)|'
    r'(?P<alarm>high level alarm)|(?P<battery>low battery)|'
    r'(?P<groundwater>groundwater infiltration through (?:defects|a leaking|pipe joints))')


def decision(q):
    key = DECISIONS.search(shape(q['correctAnswer']))
    if key:
        return key.lastgroup
    return shape(q['correctAnswer'])


@dataclass
class Item:
    key: str
    topic: int
    grade: int
    difficulty: str
    calc: bool
    level: int
    stem: str
    words: tuple
    answer: str
    solution: str
    options: tuple
    quality: int


def vocabulary(q):
    prompt = tokens(q['question'])
    evidence = tokens(q['explanation']) | tokens(q['correctAnswer'])
    return prompt, prompt | evidence, tokens(q['correctAnswer'])


def candidates(rows):
    for key, q in rows.items():
        folder = key.split(':')[1]
        wpi = CLASS.fullmatch(folder)
        if not (wpi or key.startswith('us:') and '-collection' in folder and 'v2' not in folder):
            continue
        # This energy-ranking question mistakes baseline consumption for savings.
        # It lacks the projected efficiency improvement needed to compare options.
        if key == 'gap:wpi-class4-water-coll:2588':
            continue
        # Five US banks reuse this absolute minimum. 29 CFR 1926.651(j)(2)
        # also permits adequate retaining devices or a combination.
        if fingerprint(q) == "how far from the trench edge should spoil piles be kept at minimum":
            continue
        if not eligible(q):
            continue
        direct = int(wpi[1]) if wpi else {
            'tx-wastewater-collection-i': 1, 'tx-wastewater-collection-ii': 2,
            'tx-wastewater-collection-iii': 3, 'newea-collection-grade-1': 1,
            'nm-cs1-wastewater-collection': 1, 'ca-wastewater-collection-csm1': 1,
        }.get(folder, 0)
        # Source class and editorial difficulty are signals for progression.
        # No outside jurisdiction's class determines a NY credential.
        level = {'easy': 9, 'medium': 24, 'hard': 35}[q['difficulty']]
        level += 3 if q['cognitiveLevel'] == 'application' else -4
        level += max(-3, min(3, len(q['question']) // 38 - 3))
        if re.search(r'program|budget|leadership|strateg|prioriti|asset|planning|supervis|'
                     r'capital|audit|CMOM|resilience|contract|reliability|policy|financial',
                     q['topic'] + ' ' + q['question'], re.I):
            level += 4
        calc = q['isCalc'] == 'yes'
        if calc:
            level += min(4, len(re.findall('[+*/-]', q['calculationExpression']))) - 3
        if direct:
            level = (level * 2 + 10 * direct) // 3
        longest = max(len(o) for o in q['options'] if o != q['correctAnswer'])
        quality = min(4, len(q['explanation']) // 48)
        if not calc:
            quality -= max(0, 26 * len(q['correctAnswer']) // longest - 24)
        opts = tuple(sorted(shape(o) for o in q['options'])) if not calc else calc_pattern(q)
        yield Item(key, subject(q), direct, q['difficulty'], calc, level, fingerprint(q), vocabulary(q),
                   decision(q), shape(q['explanation']), opts, quality)


class Similarity:
    """Integer term weights and cosine comparison, with no package dependency."""
    def __init__(self, scale):
        self.scale = scale
        self.index = defaultdict(list)
        self.norms = []

    def close(self, words, threshold):
        dot = Counter()
        norm = 0
        for word in words:
            w = self.scale[word]
            norm += w
            for i in self.index[word]:
                dot[i] += w
        return any(10000 * x * x >= threshold**2 * norm * self.norms[i] for i, x in dot.items())

    def include(self, words):
        for word in words:
            self.index[word].append(len(self.norms))
        self.norms.append(sum(self.scale[word] for word in words))


class Selected:
    """Block number substitutions and repeated solutions within a grade."""
    def __init__(self, scale):
        self.stems = set()
        self.answers = set()
        self.solutions = set()
        self.patterns = set()
        self.prompts = Similarity(scale)
        self.combined = Similarity(scale)
        self.keys = Similarity(scale)

    def add(self, x):
        if (x.stem in self.stems or x.solution in self.solutions or x.options in self.patterns
                or (not x.calc and x.answer in self.answers)):
            return False
        prompt, combined, key = x.words
        if not x.calc and self.keys.close(key, 78):
            return False
        if self.prompts.close(prompt, 55) or self.combined.close(combined, 48):
            return False
        self.prompts.include(prompt)
        self.combined.include(combined)
        self.stems.add(x.stem)
        self.solutions.add(x.solution)
        self.patterns.add(x.options)
        if not x.calc:
            self.answers.add(x.answer)
            self.keys.include(key)
        return True


def build(rows):
    grouped = defaultdict(list)
    seen = set()
    df = Counter()
    for item in candidates(rows):
        if item.stem not in seen:
            seen.add(item.stem)
            grouped[item.topic, item.calc].append(item)
            df.update(item.words[1])
    scale = {w: (len(seen) // freq).bit_length()**2 for w, freq in df.items()}
    history = Counter()
    grades, topics = {}, {}
    # Select the two ends of the progression first. Penalize reuse
    # when filling the intermediate grades, preserving shared fundamentals.
    for g in (1, 4, 2, 3):
        chosen = Selected(scale)
        result = []

        def rank(x):
            return (abs(x.level - 10 * g) * 2 + (abs(x.grade - g) * 7 - 7 if x.grade else 0)
                    + history[x.stem] * 10 - x.quality,
                    sha256(f'ny-collection-{g}-{x.key}'.encode()).digest())

        for topic, count in enumerate(QUOTAS[g - 1]):
            math = CALCS[g - 1][topic]
            easy, hard = (round(p * (count - math)/100) for p in MIX[g - 1])
            carry = 0
            for calc, difficulty, target in ((True, None, math), (False, 'easy', easy),
                                             (False, 'hard', hard), (False, 'medium', count - math - easy - hard)):
                remaining = target + (carry if difficulty == 'medium' else 0)
                # Keep the Echelon WPI-aligned expansion within one class of
                # the study grade. Generic US field scenarios are ranked by
                # their tasks rather than their originating exam title.
                rows_by_level = [x for x in grouped[topic, calc]
                                 if (not difficulty or x.difficulty == difficulty)
                                 and (x.key.startswith('us:') or abs(x.grade - g) <= 1)]
                for item in sorted(rows_by_level, key=rank):
                    if chosen.add(item):
                        result.append(item.key)
                        topics[item.key] = topic
                        history[item.stem] += 1
                        remaining -= 1
                    if not remaining:
                        break
                if difficulty in {'easy', 'hard'}:
                    carry += remaining
                elif remaining:
                    raise ValueError(f'Grade {g} topic {topic} {difficulty}: short by {remaining}')
        if len(chosen.stems) != 1000 or len(result) != 1000:
            raise ValueError(f'Incorrect number of distinct questions in grade {g}')
        if sum(rows[k]['isCalc'] == 'yes' for k in result) != MATH_COUNTS[g - 1]:
            raise ValueError(f'Incorrect calculation count in grade {g}')
        grades[str(g)] = result
    return grades, topics


if __name__ == '__main__':
    grades, topics = build(load())
    OUT.mkdir(exist_ok=True)
    for name, data in [('collection', grades), ('collection.topics', topics)]:
        (OUT / f'{name}.json').write_text(json.dumps(data, indent=2, sort_keys=True) + '\n')
