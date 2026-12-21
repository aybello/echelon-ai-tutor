"""Build the four non-A wastewater study sets locally. No database access."""
import json
import re
import unicodedata
from collections import Counter, defaultdict
from hashlib import sha256

from collection import valid_math
from sources import CONTENT, OUT, fingerprint, load


def words(pattern):
    return re.compile(r"\b(?:" + pattern + r")\b", re.IGNORECASE).search


# Apply to everything a student could see, including the incorrect options.
OTHER = words(
    r"Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|"
    r"Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|"
    r"Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|"
    r"Nevada|New Hampshire|New Jersey|New Mexico|New York|Carolina|Dakota|Ohio|Oklahoma|"
    r"Oregon|Pennsylvania|Rhode Island|Tennessee|Texas|Utah|Vermont|Virginia|Washington|"
    r"Wisconsin|Wyoming|Canad\w*|provinc\w*|Ontari\w*|Quebec|Alberta|Saskatchewan|Manitoba|"
    r"approval limits?|facility.s approval|TCEQ|TAC|TPDES|DEQ|DNR|SWRCB|CWEA|IEPA|NMED|KDHE|MPCA|TNRCC|IDEM|NPDWR|"
    r"NDEQ|WPDES|CDPHE|DNREC|ADEQ|NDPDES|LDEQ|DEP|DOH|TAC|CSM|NEWEA|PDEP|SWRCB|"
    r"OWWCO|MOECC?|MECP|WHMIS|CSA|ORE|OIC|ORO|OHSA|ECA|NMAC|jurisdiction\w*|state(?:s|wide)?|"
    r"grade [1-4a-d]|class [1-4a-div]+|level [iv1-4]+|WPI|ABC|NEWEA|licen[cs]\w*|certific\w*|exam\w*|"
    r"CEUs?|operators? in training"
)
ACTIVATED = words(
    r"activated[ -]+sludge|mixed[ -]+liquor|aeration[ -]+(?:basins?|tanks?|zones?|trains?)|"
    r"aeration (?:return|volume)|"
    r"suspended[ -]+growth|bioreactors?|solids? retention|sludge (?:age|volume index|wasting|return)|"
    r"returns? (?:\w+ )?sludge|waste(?:d)? (?:\w+ )?sludge|foaming|filament\w*|wasting|"
    r"sludge blanket control|bulking|"
    r"svi|mlv?ss|ras|mcrt|srt|sbrs?|mb[br]+s?|ifas|aerobic selector|"
    r"food[ -]+to[ -]+micro\w*|f\s*[/\-:]\s*m|oxidation ditch\w*|extended aeration|"
    r"enhanced biological phosphorus|ebpr|paos?|a2o|sequencing batch|step[ -]feed|pin[ -]floc|"
    r"anoxic zone|denitrification zone|return pump|sludge settleability"
)
METRIC = words(
    r"cubic met(?:er|re)s?|met(?:er|re)s? (?:deep|long|wide)|m\^?[23²³]|kg|kpa|lpm|lps|ml/day|m/s|l/min|"
    r"imperial|CAD|metric|ml/d|litres?|meters? in diameter|hectares?|metres?|kilomet\w*|kilograms?|MLD|"
    r"megalit\w*|L/s"
)
NETWORK = words(
    r"sewer\w*|manholes?|collection[ -]system\w*|trench\w*|excavat\w*|force[ -]mains?|trunk lines?|PVC|"
    r"clay pipe|carrier pipe|HDPE|bell and spigot|road patch|CCTV|"
    r"hydro.?jet\w*|cleanouts?|lateral\w*|pipe burst\w*|hydrant\w*|infiltration|I/I|CMOM"
)
MECHANICAL = words(
    r"pumps?|pumping|wet[ -]?well\w*|lift station\w*|impellers?|level (?:control\w*|sensors?)|"
    r"float switch\w*|standby|generators?|motor\w*|bearings?|hydraulic control|SCADA|coupling\w*|"
    r"telemetry|instrument\w*|drives?|valves?|blowers?|diffuser\w*|switch\w*|compressors?|"
    r"VFD\w*|seals?|cavitati\w*|starters?|relay\w*|flow ?meters?|check valves?|transmitters?"
)
UPKEEP = words(
    r"maintenan\w*|lubricat\w*|wear|worn|calibrat\w*|vibrat\w*|alignment|"
    r"inspect\w*|fault\w*|fail\w*|test runs?|dry run\w*|exercise\w*|reliab\w*|"
    r"repairs?|foul\w*|scal(?:ed|ing)|cleaning|clogg?\w*|plug\w*|dirty|buildup|"
    r"malfunction\w*|damag\w*|blockage\w*|nois\w*|rattl\w*|rags?|jam\w*|"
    r"broken|drift\w*|overheat\w*|short[ -]cycl\w*|bearings?|cavitat\w*|"
    r"smell\w*|overflowing|turn\w* slowly|torque|tripp?\w*|ponding|uneven|"
    r"obstruct\w*|preventive|corro\w*|greasing|seal\w*|spare\w*|isolate\w*|guard\w*"
)
SAFETY = words(
    r"safety|hazard\w*|PPE|protective|confined|rescue|combustible|exposure|expos\w*|"
    r"asphyxi\w*|gas (?:leak|monitor|detector|alarm)|SDS|LOTO|lock[ -]?out|tag[ -]?out|"
    r"permit.required|emergenc\w*|spill response|flammable|ventilat\w*|atmospheric|"
    r"incident|injur\w*|rescu\w*|fire\w*|explosi\w*|oxygen.deficient|evacuat\w*|security"
)
LAB = words(
    r"laborator\w*|labs?|(?:grab|composite)\w*|sampling|custody|preserv\w*|"
    r"sample (?:bottles?|handling|storage|collection|preparation|volume|refriger\w*)|"
    r"quality assurance|quality control|data quality|blanks?|QA|QC|duplicate\w*|analysis method|"
    r"burett?e\w*|pipett?e\w*|sample[sd]? (?:is |are )?(?:collect\w*|dilut\w*|test\w*)|"
    r"dilution|incubat\w*|titrati\w*|BOD (?:test|bottle)|Imhoff|dried (?:solids|filter)|"
    r"analyst|probe|test (?:method|result|procedure)|filter paper|colony|colonies|standard solution"
)
ADMIN = words(
    r"administr\w*|management|staff\w*|budget\w*|record\w*|reporting|report\w*|"
    r"training|renewal|handover|shift change|DMR\w*|NPDES|compliance|permit\w*|audit|"
    r"supervis\w*|regulato\w*|document\w*|schedule\w*|leadership|purchas\w*|disciplin\w*|"
    r"logbook|policy|chain of command|cost\w*|asset\w*|capital|planning|agency"
)
FIXED = words(
    r"trickling|fixed[ -]film|biofilm\w*|RBCs?|biological contactor\w*|attached[ -]growth|distributor\w*"
)
POND = words(r"lagoons?|ponds?|levees?|dikes?|algae|algal|facultative")
HEAD = words(r"screen\w*|comminut\w*|headworks|grit|scum|skimm\w*|preliminary|primary|scrapers?|settling basins?")
SOLIDS = words(
    r"dewater\w*|solids handling|thicken\w*|digest\w*|biosolids|sludge|biogas|cake|centrifuge\w*|"
    r"press\w*|volatile solids"
)
DISINFECT = words(
    r"disinfect\w*|chlor\w*|dechlor\w*|ultraviolet|UV|ozone|contact (?:basin|chamber)|hypochlorite|"
    r"bisulfite"
)
ADVANCED = words(
    r"phosph\w*|nitr\w*|denitr\w*|tertiary|nutrient\w*|ammonia|floccu\w*|coagul\w*|alum|ferric|"
    r"advanced treatment|effluent polishing"
)
PHYSICAL = words(
    r"press\w*|centrifuge\w*|rake\w*|screen\w*|scrapers?|clarifiers?|grit|media|filter\w*|"
    r"distributor\w*|shaft\w*|discs?|lamps?|UV|sleeve\w*|weirs?|dikes?|aerator\w*|skimm\w*"
)


# Transferable machinery only. These plant tasks use the same pumps,
# drives and sensors regardless of which process the plant treats.
EQUIPMENT = {
    'us:abc-water-treatment': (135, 140, 141, 145, 146, 182, 186),
    'us:co-water-treatment': (106, 107, 108, 109, 110, 111, 115, 116, 117, 119, 120, 121, 181),
    'us:de-water-treatment': (70, 166, 175),
    'us:in-water-treatment': (146, 147, 182, 184, 186),
    'us:la-water-treatment': (185,),
    'us:mi-water-treatment': (182,),
    'us:nc-water-treatment': (146, 148, 186),
    'us:ne-water-treatment': (137, 174),
    'us:nm-water-treatment': (22, 126, 129, 133, 134, 135, 138, 144, 180, 182, 189, 190),
    'us:oh-water-treatment': (190,),
    'us:ut-water-treatment': (143, 146),
    'us:wi-water-treatment': (43, 46, 51, 52, 53, 96, 97, 98, 141, 148, 158),
    'us:wv-water-treatment': (139, 145, 149, 189),
    'exp:wpi-class1-water': (2326, 2328, 2329, 2330),
    'exp:wpi-class2-water': (2327,),
    'exp:wpi-class3-water': (2357, 2418),
    'exp:wpi-class4-water': (2284, 2434),
    'gap:wpi-class1-water': (2497, 2505, 2513, 2521),
    'gap:wpi-class2-water': (2506, 2514, 2522),
    'gap:wpi-class3-water': (2527, 2535, 2604, 2608, 2626, 2631),
}


# Only established wastewater treatment and collection sources. Transfer
# from collection is further limited to common equipment tasks below.
SOURCE = re.compile(
    r'(?:exp|gap):wpi-class[1-4]-(?:wastewater|water-coll)|'
    r'us:(?:abc|ar|ca|co|de|fl|ia|il|in|ks|ky|la|mi|mn|mo|ms|nc|nd|ne|nm|oh|ok|ri|ut|vt|wv)'
    r'-wastewater-(?:treatment|collection)|'
    r'us:(?:wi-wastewater-general|tx-wastewater-[ab]|ca-wastewater-collection-csm1|'
    r'nm-cs1-wastewater-collection)'
)


def candidates(rows):
    excluded = set()
    for review in sorted((CONTENT / 'us-banks').glob('*/REVIEW-RESULT.md')):
        matches = re.findall(r"Cue flags left as recorded: items ([\d, ]+)", review.read_text())
        for flagged in matches:
            excluded.update(f"us:{review.parent.name}:{n}" for n in re.findall(r"\d+", flagged))
    seen = set()
    for key, row in rows.items():
        folder = key.split(':')[1]
        collection = '-coll' in folder
        bank, num = key.rsplit(':', 1)
        if not SOURCE.fullmatch(bank) and int(num) not in EQUIPMENT.get(bank, ()):
            continue
        if key in excluded or key in ('us:tx-wastewater-a:34', 'us:tx-wastewater-a:168'):
            continue
        if re.search(r'certification|licensing|rules|statutes|activated sludge|exam|'
                     r'program overview|sewer grading', row['module'], re.I):
            continue
        visible = unicodedata.normalize('NFKC', ' '.join((
            row['question'], *row['options'], row['explanation'], row.get('formula') or '',
            row.get('unit') or ''
        )))
        # WAS means waste activated sludge only when capitalized.
        if (OTHER(visible) or ACTIVATED(visible + ' ' + row['topic'])
                or re.search(r'\bWAS\b', visible) or METRIC(visible)):
            continue
        prompt = row['question']
        if NETWORK(prompt) or collection and (NETWORK(visible) or not MECHANICAL(prompt) or SAFETY(prompt)):
            continue
        if 'aeration' in prompt.lower() and not (POND(prompt) or MECHANICAL(prompt) or SOLIDS(prompt)):
            continue
        if len(prompt) < 28 or len(row['explanation']) < 45:
            continue
        options = row['options']
        if (len(options) != 4 or len({s.strip().lower() for s in options}) != 4
                or not all(s.strip() for s in options) or row['correctIndex'] not in range(4)
                or options[row['correctIndex']] != row['correctAnswer']):
            continue
        if row['isCalc'] == 'yes' and not valid_math(row):
            continue
        if len(row['correctAnswer']) > 1.60 * max(len(o) for o in row['options'] if o != row['correctAnswer']):
            continue
        if re.search(r'\b(?:(?:all|none) of (?:the above|these)|both [a-d] and [a-d]|'
                     r'(?:choice|answer|option) [a-d])\b', visible, re.I):
            continue
        category = classify(row, collection)
        stem = fingerprint(row)
        if (bank in EQUIPMENT or collection) and (category is None or category[0] not in (0, 1)):
            continue
        if category is not None and stem not in seen:
            seen.add(stem)
            yield key, category


INSTRUMENTS = words(
    r"flow ?meter\w*|meters?|metering|transmitter\w*|instrumentation|telemetry|probe\w*|"
    r"SCADA|level readings?|sensors?|analyzers?|UV intensity|quartz|DPD instrument|autosa\w*|"
    r"gas monitors?|alarm\w*|floats?|high.water|detector\w*|controller\w*|totalizer\w*"
)
TROUBLE = words(
    r"troubleshoot\w*|performance|decreas\w*|drop\w*|suction|priming|rises?|drawdown|"
    r"alarm\w*|backflow|erratic|stuck|leaks?|backward|above normal|excessive|capacity|"
    r"power out\w*|abnormal|loud|crack\w*|shutdown|standby|cuts? out|low pressure|"
    r"declin\w*|deteriorat\w*|steady|prevent\w*|redundancy|test\w*|changes?|fluctuat\w*"
)


WORKER = words(
    r"worker\w*|fatal\w*|safety|incident|PPE|exposure (?:limits?|control)|entry|leak|rescue|personnel|"
    r"respirator\w*|harmful|fatal|injur\w*|LOTO|lockout|combustible|flammable|hot work|weld\w*|"
    r"gas detector"
)


OFFICE = words(
    r"handover|logbook|shift log|on shift|disciplin\w*|training|funding|capital|budget\w*|annual cost|"
    r"compliance report|schedules?|overtime|supervisors?|work order|inspection records|documentation|"
    r"new hire|compliance meeting|review records|regulatory|project\w*|fund|citizen|complaint\w*|staff\w*"
)


REGULATORY = words(r"permit\w*|reporting|document\w*|NPDES|regulation\w*|compliance|standards?|notification")


def classify(row, collection):
    prompt = row['question']
    subject = ' '.join((row['module'], row['topic']))
    if SAFETY(row['module']) or WORKER(prompt) or (
        SAFETY(prompt) and not (FIXED(prompt) or DISINFECT(prompt))
    ):
        return None if collection else (4, 'safety')
    if OFFICE(prompt):
        return None if collection else (4, 'administration')
    if LAB(prompt) and not INSTRUMENTS(prompt):
        return None if collection else (3, 'lab')
    if INSTRUMENTS(prompt) and (UPKEEP(prompt) or TROUBLE(prompt) or MECHANICAL(prompt) or UPKEEP(row['explanation'])):
        return 0, 'instruments'
    if collection or MECHANICAL(prompt):
        if UPKEEP(prompt) or TROUBLE(prompt):
            return 0, 'mechanical'
        return 1, 'pumps'
    if LAB(prompt) or LAB(subject):
        return 3, 'lab'
    if PHYSICAL(prompt) and UPKEEP(prompt) or 'maintenance' in row['topic'].lower():
        return 0, 'inspection'
    if (ADMIN(prompt) or ADMIN(row['topic']) and 'monitoring' not in row['topic'].lower()) and (
            row['isCalc'] == 'yes' or not (FIXED(prompt) or POND(prompt) or SOLIDS(prompt) or ADVANCED(prompt))
            or REGULATORY(prompt)):
        return 4, 'administration'
    if FIXED(prompt) or FIXED(subject):
        return (1 if PHYSICAL(prompt) else 2), 'fixed'
    if POND(prompt) or POND(subject):
        return 2, 'ponds'
    if HEAD(prompt) or HEAD(subject):
        return 1, 'primary'
    if SOLIDS(prompt) or SOLIDS(subject):
        return (1 if PHYSICAL(prompt) else 2), 'solids'
    if DISINFECT(prompt) or DISINFECT(subject):
        return (1 if PHYSICAL(prompt) or 'feed' in prompt else 2), 'disinfection'
    if ADVANCED(prompt) or ADVANCED(subject):
        return 2, 'nutrients'
    return 2, 'control'


# Family targets put extra practice on ponds, fixed films and plant machinery.
# The section totals and overall calculation targets scale the linked outlines.
# Family weights and math placement within the sections are Echelon decisions.
FAMILIES = [
    ('inspection', 'instruments', 'mechanical'),
    ('primary', 'fixed', 'disinfection', 'solids', 'pumps'),
    ('ponds', 'fixed', 'solids', 'disinfection', 'nutrients', 'control'),
    ('lab',),
    ('safety', 'administration'),
]
TARGETS = {
    '1': [(55, 75, 120), (87, 60, 25, 18, 60), (102, 23, 54, 54, 19, 48), (100,), (74, 26)],
    '2': [(50, 65, 85), (65, 77, 30, 35, 43), (82, 26, 69, 56, 33, 34), (150,), (63, 37)],
    '3': [(42, 73, 85), (55, 67, 36, 50, 42), (66, 20, 81, 57, 42, 34), (150,), (51, 49)],
    '4': [(33, 57, 60), (39, 52, 33, 44, 32), (63, 24, 82, 54, 71, 56), (200,), (39, 61)],
}
MATH = {
    '1': (10, 27, 45, 10, 8),
    '2': (12, 36, 51, 11, 10),
    '3': (15, 48, 65, 12, 10),
    '4': (20, 58, 80, 12, 10),
}
BASIC = words(
    r"basic\w*|purpose|identify|main (?:function|purpose|reason)|typical|describe|definition|routine|"
    r"normal operation"
)
ADVANCED_TASK = words(
    r"trend\w*|quality (?:control|assurance)|recovery|troubleshoot\w*|evaluat\w*|"
    r"evidence|supervis\w*|predict\w*|priority|prioriti\w*|optim\w*|forecast\w*|"
    r"compar\w*|capacit\w*|constraint\w*|reliab\w*|management|leadership|"
    r"valid\w*|audit\w*|mass balance|load\w*|approv\w*|interferen\w*|long[ -]term"
)
STOP = set("""a about after an also and are as at be before best by can change could did do
does during each even find first for from had has have how if in increase into is it more most
new of on one only operator or other out plant process same should shows so that the their these
they this time to two using was wastewater water were what when which while why will with would""".split())


def tokens(text):
    return {term.removesuffix('s') for term in re.findall(r'[a-z]+', text.lower()) if term not in STOP}


def detail(grade, key, row):
    # Source difficulty is editorial. Favor progressively harder prompts and
    # supervisory tasks, while retaining distinct fundamental practice.
    level = int(grade)
    prompt = row['question']
    score = {
        'easy': (-1, 6, 11, 11), 'medium': (0, 4, 7, 8), 'hard': (-5, 1, 13, 29),
    }[row['difficulty']][level-1]
    shift = (level * 2 - 5) / 2
    score += shift * (3 * bool(ADVANCED_TASK(prompt)) + (len(prompt) >= 180)
                      - 2 * bool(BASIC(prompt)) - 3 * (row['cognitiveLevel'] == 'recall'))
    match = re.match(r'(?:exp|gap):wpi-class([1-4])', key)
    if match:
        score += 29 - 23 * abs(level - int(match[1]))
    if key.rsplit(':', 1)[0] in EQUIPMENT:
        score += 12
    if '-coll' in key:
        score -= 14
    if FIXED(prompt) or POND(prompt):
        score += 10
    # Favor options of comparable specificity.
    distractors = [len(o) for o in row['options'] if o != row['correctAnswer']]
    if len(row['correctAnswer']) > 1.25 * max(distractors):
        score -= 19
    return score


def alike(a, b, threshold):
    """Sørensen–Dice token similarity with an integer percentage threshold."""
    return min(len(a), len(b)) * 200 >= threshold * (len(a) + len(b)) and (
        200 * len(a & b) >= threshold * (len(a) + len(b))
    )


def math_signature(row):
    # The same arithmetic operations and output on the same equipment suggest
    # a numeric reskin, even if the two authors used different sentence forms.
    unit = unicodedata.normalize('NFKC', row.get('unit') or '').lower()
    unit = unit.replace('percent', '%').replace('days', 'day').replace('gpd', 'gal/day')
    unit = re.sub(r'\s+|\^', '', unit).replace('lbs', 'lb')
    shape = re.sub(r'/\s*100(?![\d.])', '', row['calculationExpression'])
    ops = ''.join(re.findall(r'[-+*/]', shape))
    return unit, ''.join(sorted(ops))


# Some frequent tasks occur under very different wording in the source
# libraries. Bound these families explicitly in addition to text similarity.
LIMITS = [
    (words(pattern), limit) for pattern, limit in [
        (r'comminutor\w*|comminution', 1),
        (r'rotten.egg|sense of smell|odor fatigue', 1),
        (r'filter flies|filter fly|psychoda', 2),
        (r'pH (?:meter|probe)\w*|pH (?:verification|check) buffer\w*', 3),
        (r'quartz|lamp sleeves?|UV intensity', 4),
        (r'holding times?|hold time', 4),
        (r'flow.proportional|flow.paced composite\w*', 4),
        (r'cavitat\w*|sound\w* like gravel', 2),
        (r'calibration column', 2),
        (r'ponding|water pools|surface pooling|water ponds|standing water', 4),
        (r'underdrain\w*', 7),
        (r'dawn|sunrise|sun comes up', 3),
        (r'rotating biological contactors?|RBCs?', 20),
        (r'wet.wells?', 24),
        (r'breakpoint|dose.response|combined chlorine|residual first rises', 2),
        (r'approval limits?|weekly average|daily maximum', 3),
        (r'shift log\w*|shift change|logbook\w*', 5),
        (r'baffle\w*', 8),
    ]
]


class Screen:
    """One prompt, one normalized rationale and no obvious near-clones per grade."""

    def __init__(self, rows):
        self.rows = rows
        self.stems = set()
        self.rationales = set()
        self.choices = set()
        self.index = defaultdict(list)
        self.similar = []
        self.calculations = defaultdict(list)
        self.results = set()
        self.frequency = Counter()

    def accept(self, key):
        row = self.rows[key]
        stem = fingerprint(row)
        rationale = fingerprint({'question': row['explanation']})
        choices = tuple(sorted(o.lower().strip() for o in row['options']))
        if stem in self.stems or rationale in self.rationales or choices in self.choices:
            return False
        prompt = tokens(stem)
        answer = tokens(row['correctAnswer'])
        math = row['isCalc'] == 'yes'
        # Calculations use a shared rounding instruction. Compare their
        # derivations, stripping that boilerplate before token similarity.
        reason = tokens(rationale.split("substitute the stated values")[0]) if math else tokens(rationale)
        if math:
            pattern = math_signature(row)
            result = (row['correctAnswer'].casefold(), row['topic'])
            if result in self.results:
                return False
            for previous, label in self.calculations[pattern]:
                if alike(prompt, previous, 31) or row['topic'] == label:
                    return False
        groups = []
        if not math:
            for i, (match, cap) in enumerate(LIMITS):
                if match(row['question']):
                    if self.frequency[i] >= cap:
                        return False
                    groups.append(i)
        nearby = Counter(i for t in prompt for i in self.index[t])
        for i, shared in nearby.items():
            other, response, why, calc = self.similar[i]
            if shared < 2 or math != calc:
                continue
            if alike(prompt, other, 64 if math else 54) or alike(reason, why, 81 if math else 59):
                return False
            if alike(prompt, other, 44 if math else 40) and (
                alike(reason, why, 59 if math else 34) or (not math and alike(answer, response, 50))
            ):
                return False
        if math:
            self.results.add(result)
            self.calculations[pattern].append((prompt, row['topic']))
        self.frequency.update(groups)
        self.stems.add(stem)
        self.rationales.add(rationale)
        self.choices.add(choices)
        for t in prompt:
            self.index[t].append(len(self.similar))
        self.similar.append((prompt, answer, reason, math))
        return True


def build(rows):
    pool = dict(candidates(rows))
    by_grade = {}
    topic = {}
    use_count = Counter()
    for grade, quotas in TARGETS.items():
        screen = Screen(rows)
        chosen = []
        for sec, targets in enumerate(quotas):
            demand = Counter(dict(zip(FAMILIES[sec], targets, strict=True)))
            for is_math, count in ((True, MATH[grade][sec]), (False, sum(targets) - MATH[grade][sec])):
                def rank(key):
                    value = detail(grade, key, rows[key]) - 25 * use_count[fingerprint(rows[key])]
                    return -(value + sha256((grade + key).encode()).digest()[0] // 7), key

                ordered = sorted((k for k, (s, _) in pool.items()
                                  if s == sec and (rows[k]['isCalc'] == 'yes') == is_math), key=rank)
                # Spread calculations across multiple tasks even with a large
                # number of candidate calculations about a single operation.
                need = count
                caps = {name: min(n, round(n * count / sum(targets)) + 1) for name, n in demand.items()}
                if not is_math:
                    caps = demand.copy()
                # Relax family targets only. Section counts, math totals,
                # eligibility and duplication screens remain mandatory.
                for limit in (caps, demand.copy(), None):
                    for key in ordered:
                        name = pool[key][1]
                        if limit is not None and limit[name] <= 0:
                            continue
                        if not screen.accept(key):
                            continue
                        chosen.append(key)
                        topic[key] = sec
                        demand[name] -= 1
                        if limit is not None:
                            limit[name] -= 1
                        need -= 1
                        if need == 0:
                            break
                    if need == 0:
                        break
                if need:
                    raise ValueError(f'Grade {grade} section {sec} short by {need} (math={is_math})')
        assert [sum(topic[k] == s for k in chosen) for s in range(5)] == list(map(sum, quotas))
        assert len(chosen) == len(set(chosen)) == len(screen.stems) == 1000
        assert sum(rows[k]['isCalc'] == 'yes' for k in chosen) == (100, 120, 150, 180)[int(grade) - 1]
        by_grade[grade] = chosen
        use_count.update(screen.stems)
        print(grade, Counter(rows[k]['difficulty'] for k in chosen),
              Counter(pool[k][1] for k in chosen), Counter(rows[k]['correctIndex'] for k in chosen))
    return by_grade, topic


if __name__ == '__main__':
    banks, topics = build(load())
    OUT.mkdir(exist_ok=True)
    (OUT / 'nonactivated.json').write_text(json.dumps(banks, indent=2) + '\n')
    (OUT / 'nonactivated.topics.json').write_text(json.dumps(topics, sort_keys=True, indent=2) + '\n')
