"""Build the independent NY 1A–4A practice indexes from local Echelon content.

Run python3 scripts/ny-grade/activated.py. No mocks, runtime data or review
state changes. See docs/us-launch/NY-1000-ACTIVATED.md for selection limits.
"""
import ast
from collections import Counter, defaultdict
from hashlib import sha256
import json
import re
import unicodedata

from sources import OUT, fingerprint, load
from collection import valid_math

EQUIPMENT, PROCESS, LAB, ADMIN = range(4)
# WPI 2025 wastewater treatment outlines, page 4, scaled for practice.
COUNTS = ((390, 380, 100, 130), (370, 400, 100, 130),
          (300, 400, 150, 150), (280, 420, 150, 150))

BANK = re.compile(r'(?:wpi-class[1-4]-wastewater|[a-z]{2,3}-wastewater-treatment'
                  r'|tx-wastewater-(?:[abd]|treatment-c)|wi-wastewater-general'
                  r'|pa-wastewater-treatment-part1-general)')
# Source labels stay in the authoring manifest. Review what the learner sees,
# including distractors, to avoid importing other jurisdictions' requirements.
LOCAL = re.compile(
    r'\b(?:canad\w*|provinc\w*|ontario|alberta|british columbia|manitoba|'
    r'qu[eé]bec|saskatchewan|nova scotia|new brunswick|yukon|newfoundland|'
    r'mecp|oro|oic|owwco|whmis|ohsa|o\.\s*reg|ec[ao]|csa|'
    r'arkansas|california|colorado|delaware|florida|iowa|illinois|indiana|'
    r'kansas|kentucky|louisiana|michigan|minnesota|missouri|mississippi|'
    r'north carolina|north dakota|nebraska|new mexico|ohio|oklahoma|'
    r'pennsylvania|rhode island|texas|utah|vermont|wisconsin|virginia|'
    r'abc|wpi|tceq|tpdes|ndeq|pa dep|dnrec|swrcb|newea|cwea|dnr|adeq|'
    r'ndpdes|ldeq|deq|kdhe|dphe|cdphe|awea|mpca|dep|des|doh|d[cw]q|'
    r'federal|jurisdiction\w*|state(?:s|wide)?|grade [1-4a-d]|level [iv1-4]+|'
    r'class [iv1-4a-d]+|licen[cs]\w*|certific\w*|renewals?|ceus?|'
    r'exams?|examination|continuing education|contact hours?|'
    r'drinking water|water distribution|water treatment operator)\b', re.I)
EXCLUDE = re.compile(
    r'\b(?:septic tanks?|drainfields?|sewer (?:repair|history|trench)|'
    r'collection systems?|statutes|design criteria|land application|'
    r'licensing|certification|effluent disposal|sewer[ -]cleaning|'
    r'general knowledge|program overview|regulatory requirements)\b', re.I)
# Keep US plant units and normal laboratory conventions (mg/L, mL, °C).
METRIC = re.compile(
    r'\b(?:imperial|metric|cad|m\^?[23]|mld|kg|kilograms?|kilomet\w+|'
    r'cubic met\w+|metres?|litres?|tonnes?|hectares?|ml/day|ml/d|l/s|kpa)\b', re.I)
BAD_CHOICE = re.compile(
    r'\b(?:(?:all|none) of (?:these|the above)|both [abc] and [bcd]|'
    r'option [abcd]|answer [abcd]|choice [abcd])\b', re.I)


def eligible(row):
    options = row['options']
    if (len(options) != 4 or len({o.strip().lower() for o in options}) != 4
            or row['correctIndex'] not in range(4) or not all(o.strip() for o in options)
            or row['correctAnswer'] != options[row['correctIndex']]
            or len(row['explanation']) < 45 or len(row['question']) < 28):
        return False
    text = unicodedata.normalize('NFKC', ' '.join([
        row['question'], *options, row['explanation'],
        row.get('formula') or '', row.get('unit') or '', row.get('steps') or '',
    ]))
    if (re.search(r'\boro\b', row['topic'], re.I) or LOCAL.search(text)
            or METRIC.search(text) or BAD_CHOICE.search(text)
            or EXCLUDE.search(' '.join([row['module'], row['topic'], text]))
            or row['module'].lower() in {'collection', 'permits'}):
        return False
    if row['isCalc'] == 'yes':
        return valid_math(row)
    distractors = [len(o) for o in options if o != row['correctAnswer']]
    return len(row['correctAnswer']) <= 1.8 * max(distractors)


SAFETY = re.compile(
    r'\b(?:ppe|protective equipment|first aid|eyewash|evacuat\w+|'
    r'risk management|emergency|respirator\w*|injur\w+|hazard\w*|'
    r'incident report|safety|fire|oxygen deficient|alarm response|flammab\w*|'
    r'lockout|tagout|confined space|gas leak|chemical spill|osha|'
    r'training|security|employee\w*|public|personnel|staff\w*|'
    r'budget|costs?|expenditure\w*|invoice|overtime|labor hours|'
    r'violations?|permit compliance|discharge (?:record|monitoring report)|dmrs?|'
    r'notification|falsif\w+|recordkeeping|logbook|audit|annual report|shift log)\b|\$')
ANALYSIS = re.compile(
    r'\b(?:aliquot\w*|calibrat\w* standard|dilution|blank|chain of custody|'
    r'composite|grab|bottles?|duplicates?|sample preservation|samples?|'
    r'sampling|laboratory|glassware|graduated cylinder|reagent\w*|'
    r'titrat\w+|standard method\w*|pipet\w*|seed control|incubat\w*|'
    r'settleometer|microscop\w+|sludge volume index|svi|filter weight)\b')
MACHINE = re.compile(
    r'\b(?:centrifug\w+|screens?|screening|rakes?|grit|comminutor|'
    r'grinders?|grinding|macerator|conveyor\w*|scraper\w*|flights?|'
    r'weirs?|baffles?|skimmer\w*|collector\w*|flume\w*|'
    r'pump\w*|impeller\w*|head loss|headloss|hp|horsepower|'
    r'press\w*|gauge\w*|pipes?|piping|manifold|valves?|seals?|'
    r'bearings?|mixers?|blowers?|aerators?|diffusers?|headers?|'
    r'flowmeters?|meters?|probes?|sensors?|scada|instrument\w*|'
    r'transmitter\w*|analyzers?|alarms?|controller\w*|actuator\w*|'
    r'backwash\w*|uv|lamps?|sleeves?|chlorinator\w*|feeders?|'
    r'belt\w*|rollers?|motors?|drives?|generators?|electrical|'
    r'transformer\w*|breaker\w*|circuit\w*|compressor\w*|'
    r'chain\w*|heat exchanger\w*|vibration|maintenance|lubricat\w*)\b')
ACTIVATED = re.compile(
    r'\b(?:activated[ -]sludge|mixed[ -]liquor|mlv?ss|'
    r'sludge (?:age|volume index|return|wasting)|solids retention|'
    r'ras|waste activated|wasting|return sludge|f/m|food.to.microorganism|'
    r'srt|svi|mcrt|mean cell residence|settleomet\w*|bulking|'
    r'filament\w*|pin floc|biomass|aeration (?:basin|tank)\w*|'
    r'aerobic zone\w*|anoxic|anaerobic zone\w*|nutrient removal|'
    r'biological phosphorus|ebpr|nitrif\w*|denitrif\w*|'
    r'secondary clarifier\w*|final clarifier\w*|sequencing batch|sbr)\b')


def domain(row, stem):
    """Use the decision being tested for topics that span several outlines."""
    module = row['module'].lower()
    if row['isCalc'] == 'yes':
        if module.startswith('management') or re.search(
                r'air change|room measure|closed room|air supplied|'
                r'retrieval line|discharge (?:monitoring report|record)|'
                r'confined space|safety shower|emergency|cost|invoice', stem):
            return ADMIN
        if 'budget' in stem or module == 'safety':
            return PROCESS
    if module.startswith(('safety', 'management')):
        return ADMIN
    if row['isCalc'] == 'yes' and re.search(
            r'detention time|feed (?:rate|solution)|wasting rate|chemical dosage|'
            r'contact time|f/m ratio|operator budget|mass load|lb/day|cake solids|'
            r'product|reagent dose|flow rate|did the plant remove|load was removed|'
            r'removal across|combined tss concentration', stem):
        return EQUIPMENT if MACHINE.search(stem) else PROCESS
    if module.startswith(('laboratory', 'sampling')):
        return LAB
    if module.startswith(('equipment', 'pumping', 'pumps', 'mechanical')):
        return EQUIPMENT
    if SAFETY.search(stem):
        return ADMIN
    if ANALYSIS.search(stem) and (row['isCalc'] != 'yes' or re.search(
            r'settl|svi|volume index|reagent|analys|concentration|composite|'
            r'aliquot|solution|dilut|test|bottle|filter|duplicates?|laboratory', stem)):
        return LAB
    # A return pump can be incidental to a question about biology.
    if ACTIVATED.search(stem) and re.search(
            r'carbon source|phosphorus|volatile fatty|oxygen demand|ammonia|'
            r'nitrif|denitrif|filament|sludge age|solids retention', stem):
        return PROCESS
    if (MACHINE.search(stem) or module.startswith('preliminary') or re.search(
            r'rotor|distributor arm|rotating|nozzle|shaft|drive assembly|underdrain', stem)):
        return EQUIPMENT
    return PROCESS


# Few distinct administrative and laboratory calculations survive screening.
# Reallocate excess practice slots to equipment and process control. A calculation counts once, in its assigned subject.
MATH = ((0, 90, 10, 0), (25, 65, 20, 10), (50, 60, 20, 10), (70, 80, 0, 10))
# Entry-level foundation through increasingly complex operating decisions.
# Source difficulty tags are editorial estimates, not calibrated exam scores.
DIFFICULTY = ((35, 6), (29, 12), (23, 20), (16, 30))
TX = {'tx-wastewater-d': 1, 'tx-wastewater-treatment-c': 2,
      'tx-wastewater-b': 3, 'tx-wastewater-a': 4}


def level(folder):
    if folder.startswith('wpi-class'):
        return int(folder[9])
    return TX.get(folder)


# Reduce the effect of changes to articles and question framing when
# checking for near copies from different regional packages.
STOP = set('a an the for to by of on in what which where when why how does are '
           'would should might is with it from at and or be if operator plant '
           'wastewater most likely best first that this has so into'.split())


def terms(text):
    return frozenset(w.rstrip('s') for w in re.findall('[a-z]+', text)
                     if len(w) > 1 and w not in STOP)


def expression_shape(node):
    """Group arithmetic by operation, ignoring numbers and operand order."""
    if isinstance(node, ast.Constant):
        return '#'
    symbol = '+' if isinstance(node.op, (ast.Add, ast.Sub)) else '*'
    parts = []

    def collect(child, sign):
        if isinstance(child, ast.BinOp):
            add = isinstance(child.op, (ast.Add, ast.Sub))
            if (symbol == '+') == add:
                collect(child.left, sign)
                inverse = isinstance(child.op, (ast.Sub, ast.Div))
                collect(child.right, -sign if inverse else sign)
                return
        parts.append((sign, expression_shape(child)))

    collect(node, 1)
    return symbol + str(sorted(parts))


def math_key(row):
    """Reject arithmetic clones with cosmetically different result units."""
    expr = row['calculationExpression']
    if expr.count('*8.34') >= 2:
        expr = re.sub(r'\*8\.34\b', '', expr)
    shape = expression_shape(ast.parse(expr, mode='eval').body)
    unit = re.sub(r'^[$\d., ]+', '', row['correctAnswer'].lower())
    unit = unit.replace('percent', '%').replace('minutes', 'min').replace('hours', 'hr')
    unit = unit.replace('gallons', 'gal').replace('per ', '/').replace('gpd', 'gal/day')
    unit = unit.replace('square feet', 'ft2').replace('sq ft', 'ft2').replace('²', '2')
    unit = unit.replace('oxygen', 'o2').replace('bod5', 'bod').replace('short tons', 'tons')
    unit = unit.replace('active polymer', '').replace('dry solids', 'dry')
    if 'mlvss' in unit and 'bod' in unit:
        unit = 'f/m'
    if unit.startswith('mg/l'):
        unit = 'mg/l'
    return (shape, re.sub(r'\s+', '', unit))


def concept(stem):
    """Common multi-state scenarios where a new story adds little practice."""
    cues = (
        ('daily maximum', 'monthly average'),
        ('uv', 'intensity', 'declin'),
        ('positive displacement', 'blower'),
        ('comminutor', 'mechanically'),
        ('oxygen', 'bod', '4.57'),
        ('alkalinity', '7.14', '3.57'),
        ('centrifuge', 'bowl speed'),
        ('ph rises', 'free chlorine'),
        ('analyte', 'report'),
        ('dewatering', 'active polymer', 'dry ton'),
        ('intensity', 'sleeve', 'foul'),
        ('centrate', 'cake', 'steady'),
        ('bisulfite', 'dissolved oxygen'),
        ('dechlorination', 'why'),
        ('anaerobic', 'phosphorus', 'nitrate'),
        ('phosphorus', 'stored', 'remov'),
        ('phosphorus', 'suspended solids', 'effluent'),
        ('brown foam', 'aeration'),
        ('seed', 'bottle', 'corrected'),
        ('svi', 'mlss', 'ml/g'),
    )
    return next((c for c in cues if all(v in stem for v in c)), None)


class Distinct:
    """Reject number swaps, paraphrased variants and repeated answer sets."""
    def __init__(self):
        self.seen = set()
        self.by_word = defaultdict(list)

    def take(self, row, fp):
        stem = row['question'].lower()
        scenario = concept(stem)
        keys = [('prompt', fp)]
        if scenario:
            keys.append(('scenario', scenario))
        if row['isCalc'] == 'yes':
            keys.append(('arithmetic', math_key(row)))
            keys.append(('result', row['correctAnswer'].strip().lower()))
        else:
            keys.append(('options', tuple(sorted(o.lower() for o in row['options']))))
            keys.append(('answer', row['correctAnswer'].strip().lower()))
        if any(k in self.seen for k in keys):
            return False
        words = terms(fp + ' ' + row['correctAnswer'].lower())
        if not words:
            return False
        neighbors = Counter(v for w in words for v in self.by_word[w])
        for other, common in neighbors.items():
            # Sørensen-Dice similarity on informative words, independent of order.
            if 2 * common >= 0.61 * (len(words) + len(other)):
                return False
        self.seen.update(keys)
        for w in words:
            self.by_word[w].append(words)
        return True


# Secondary systems vary by grade in the NYWEA-linked WPI outlines, pp. 6–7.
# Avoid later-stage solids topics at the foundation level.
POND = re.compile(r'\b(?:lagoons?|ponds?)\b')
ATTACHED = re.compile(r'\b(?:rbcs?|rotating biological|trickling|fixed[ -]film|attached[ -]growth)\b')
ADVANCED = re.compile(r'anaerobic digest|cogeneration|methane|biogas|thicken|membrane')
SPECIALIZED = re.compile(r'ozon|non.potable reuse|membrane bioreactor')
PRIORITIES = (
    re.compile(r'purpose|normal|basic|function|routine|identify|indicate|rounds|main role|aerobic digest'),
    re.compile(r'measur|confirm|check|adjust|control|trend|test|calibrat|compare|aerobic digest'),
    re.compile(r'trend|carryover|troubleshoot|capacity|phosphorus|solids retention|digest|recycle'),
    re.compile(r'budget|strategy|management|supervisor|forecast|winter|anaerobic|cost|'
               r'failure|capacity|constraint|priority|compliance|optimization|performance|'
               r'compared|limited|stability|risk|planning|energy|return flow'),
)


def eligible_grades(row):
    text = ' '.join([row['question'], *row['options'], row['explanation']]).lower()
    grades = {1, 2, 3, 4}
    if POND.search(text):
        grades &= {1}
    if ATTACHED.search(text):
        grades &= {1, 2}
    if SPECIALIZED.search(text):
        grades &= {4}
    if ADVANCED.search(text):
        grades &= {3, 4}
    if re.search(r'\baerobic digest', text):
        grades &= {1, 2, 3}
    return grades


def priority(item, grade, used):
    key, row, fp, active = item
    origin = level(key.split(':')[1])
    difficulty = row['difficulty']
    # Prefer same-level class material, then level-neutral state technical
    # items. Operate on normalized prompts when rewarding cross-grade variety.
    fit = (3 if key.startswith('us:') else 5) if origin == grade else 0
    if origin and origin != grade:
        fit -= 6
    bonus = 4.5 if active else 0
    text = row['question'].lower()
    if PRIORITIES[grade - 1].search(text):
        bonus += 2
    if grade == 1 and (POND.search(text) or ATTACHED.search(text)):
        bonus -= 1
    if row['isCalc'] == 'yes':
        fit += {'easy': 1, 'medium': 0, 'hard': -1}[difficulty] * (2.5 - grade)
    else:
        distractors = [len(o) for o in row['options'] if o != row['correctAnswer']]
        ratio = len(row['correctAnswer']) / max(distractors)
        fit -= max(ratio - 1.05, 0) * 5
    tie = int(sha256(f'{grade}/{key}'.encode()).hexdigest()[:6], 16) / 0x1000000
    return fit + bonus + 4 * tie - used[fp] * 5


def select(candidates, grade, used):
    chosen = []
    distinct = Distinct()
    totals, calc = COUNTS[grade - 1], MATH[grade - 1]
    easy, hard = DIFFICULTY[grade - 1]
    # Scarce administration and lab calculations take precedence.
    for math in (True, False):
        for section in (ADMIN, LAB, EQUIPMENT, PROCESS):
            n = calc[section] if math else totals[section] - calc[section]
            quota = Counter(easy=round(n * easy / 100), hard=round(n * hard / 100))
            quota['medium'] = n - sum(quota.values())
            # Keep room for disinfection, solids management and other plant work.
            active_limit = round(n * (0.20, 0.62, 0.34, 0.12)[section])
            other_secondary_limit = round(n * (0.08, 0.08, 0.03, 0.00)[section])
            ranked = sorted(candidates[grade, section, math],
                            key=lambda item: priority(item, grade, used), reverse=True)
            for item in ranked:
                if n == 0:
                    break
                key, row, fp, active = item
                if not math and not quota[row['difficulty']]:
                    continue
                secondary = bool(POND.search(fp) or ATTACHED.search(fp))
                if (active and not active_limit) or (secondary and not other_secondary_limit):
                    continue
                if not distinct.take(row, fp):
                    continue
                active_limit -= int(active)
                other_secondary_limit -= int(secondary)
                chosen.append(key)
                quota[row['difficulty']] -= 1
                n -= 1
            if n:
                raise ValueError(f'Grade {grade}A topic {section} math {math} missing {n} {quota}')
    return chosen


def generate():
    candidates = defaultdict(list)
    domains = {}
    rows = {}
    active = set()
    for key, row in load().items():
        if not BANK.fullmatch(key.split(':')[1]) or not eligible(row):
            continue
        stem = (row['question'] + ' ' + row['correctAnswer']).lower()
        section = domain(row, stem)
        if ACTIVATED.search(stem):
            active.add(key)
        rows[key] = row
        domains[key] = section
        item = (key, row, fingerprint(row), key in active)
        for grade in sorted(eligible_grades(row)):
            candidates[grade, section, row['isCalc'] == 'yes'].append(item)

    used = Counter()
    sets = {}
    for grade in (4, 1, 3, 2):
        ids = select(candidates, grade, used)
        normalized = {fingerprint(rows[key]) for key in ids}
        if len(ids) != 1000 or len(normalized) != 1000 or len(active.intersection(ids)) < 300:
            raise ValueError(f'Unexpected count or insufficient activated coverage for grade {grade}A')
        sets[f'{grade}A'] = sorted(ids, key=domains.get)
        used.update(normalized)
        print(f'{grade}A', 'activated or related cues', len(active.intersection(ids)),
              'difficulty', dict(Counter(rows[k]['difficulty'] for k in ids)),
              'sources', dict(Counter(k.split(':')[0] for k in ids)))
    topics = {key: domains[key] for ids in sets.values() for key in ids}
    print('Distinct source references', len(topics), 'normalized prompts', len(used))
    OUT.mkdir(parents=True, exist_ok=True)
    for filename, value in [('activated.json', sets), ('activated.topics.json', topics)]:
        (OUT / filename).write_text(json.dumps(value, indent=2, sort_keys=True) + '\n')


if __name__ == '__main__':
    generate()
