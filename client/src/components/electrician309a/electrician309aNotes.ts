import type { StudyLesson } from "@shared/courseSuite";
import type { Electrician309AModuleCode } from "@shared/electrician309aBlueprint";

/**
 * Study notes for the free 309A course, one per exam section. These are the
 * facts, formulas and checks a learner revises from; the section's big ideas
 * and exam tips stay in the module overview. `lesson` is empty because these
 * notes are already the complete study text.
 *
 * Values are standard trade relationships and arithmetic. Code references are
 * to the Canadian Electrical Code (CEC); the learner's current edition and the
 * authority having jurisdiction always govern actual work.
 */
export const ELECTRICIAN_309A_NOTES: Record<Electrician309AModuleCode, StudyLesson> = {
  A: {
    area: "A",
    title: "Performs common occupational skills",
    objectives: [
      "Put a safe-isolation and lockout sequence in the right order.",
      "Set up ladders and access equipment, and choose inspected tools for electrical work.",
      "Work from current drawings and commission, document and hand over a system.",
    ],
    summary: "Section A is about how you work: control every energy source before you touch anything, prove the circuit is dead, use the right access and tools, follow the current drawings, and test and document before handing over.",
    keyFacts: [
      { label: "Test before touch", value: "Prove the tester on a known source, test the circuit, then prove the tester again. Use a rated contact tester, never a non-contact pen" },
      { label: "Your lock", value: "Only you apply and remove your personal lock, except under a documented abandoned-lock removal procedure" },
      { label: "PPE", value: "The last line of defence, after elimination, isolation and other controls" },
      { label: "Ladder angle", value: "1 out for every 4 up (the 4-to-1 rule)" },
      { label: "Ladder height", value: "Extend at least 900 mm (3 ft) above the landing" },
      { label: "Arc flash", value: "Use the equipment label and CSA Z462 to choose PPE and boundaries" },
    ],
    formulas: [
      { name: "Ladder base distance", formula: "base = height to the support point ÷ 4" },
    ],
    table: {
      title: "Ladder set-up (4-to-1 rule)",
      columns: ["Height to the support point", "Base out from the wall"],
      rows: [
        ["4 m", "1.0 m"],
        ["6 m", "1.5 m"],
        ["8 m", "2.0 m"],
      ],
    },
    topics: [
      { heading: "Safe isolation and lockout", points: [
        "Plan the task and identify every energy source, including back-feeds, generators, UPS units, capacitors and stored mechanical energy.",
        "Notify affected people, shut down, then open the approved isolating device and check the visible break where possible.",
        "Release stored electrical energy (such as capacitors), and release or block mechanical, hydraulic and pneumatic energy.",
        "Apply your personal lock and tag.",
        "Verify absence of voltage with the test-before-touch sequence on every conductor (phase to phase, phase to neutral and phase to ground), then apply temporary grounds where required.",
      ] },
      { heading: "Hazard controls in order", points: [
        "Elimination first, then substitution, engineering controls, administrative controls, and PPE last.",
        "Assess the task before choosing PPE. PPE never replaces isolation.",
        "Arc-flash and shock boundaries come from the equipment label and the risk assessment.",
      ] },
      { heading: "Tools and access", points: [
        "Inspect tools, cords and test equipment before use, and tag out anything damaged.",
        "Use non-conductive (fibreglass) ladders for electrical work.",
        "Set straight and extension ladders at 4 to 1, extend them at least 900 mm above the landing, and secure them; use stepladders fully open with the spreaders locked.",
        "Check the rated load of supports, anchors and lifting equipment before use.",
      ] },
      { heading: "Drawings and organizing work", points: [
        "Work from the latest drawing revision. An outdated drawing causes rework and errors.",
        "Read the legend and symbols first, then the one-line, then the plan.",
        "Record every authorized field change so the as-built drawings stay accurate.",
      ] },
      { heading: "Commissioning and handover", points: [
        "Test each function against the design, including every protective function.",
        "A failed protective function prevents acceptance even when everything else passes.",
        "Document results, labels and settings, then hand over in a controlled state.",
      ] },
    ],
    workedExample: "A fibreglass extension ladder must reach a roof edge 6 m above level ground. Step 1: base distance = 6 ÷ 4 = 1.5 m out from the wall. Step 2: the ladder must extend at least 900 mm above the roof edge; allowing 1 m, it needs about 7.2 m of usable length (√(6² + 1.5²) ≈ 6.2 m to the edge, plus 1 m). Step 3: check the ladder's duty rating covers you, your tools and materials. Step 4: secure the base, or have a co-worker foot the ladder, before climbing to tie off the top; keep three points of contact.",
    mistakes: [
      "Choosing PPE before assessing the task.",
      "Skipping the second tester check after testing the circuit.",
      "Missing a second source such as a generator, UPS or back-feed.",
      "Working from an old drawing revision.",
      "Accepting a system with one failed protective test.",
    ],
    takeaway: "Assess, isolate, verify, work, test, document. Follow that order every time.",
    lesson: [],
  },
  B: {
    area: "B",
    title: "Generating, distribution and service systems",
    objectives: [
      "Identify common Canadian supply systems and their voltages.",
      "Calculate transformer currents and ratios, and three-phase power.",
      "Explain bonding, grounding and protective-device selection.",
    ],
    summary: "Section B follows power from the supply to the load: services and metering, protection, distribution, transformers, generation, grounding and bonding. Most questions need you to connect a rating or a measurement to that path.",
    keyFacts: [
      { label: "Wye voltages", value: "Line voltage = √3 × phase voltage (120 → 208 V, 347 → 600 V)" },
      { label: "Delta voltages", value: "Line voltage = phase voltage" },
      { label: "Bonding", value: "Gives fault current a low-impedance path back to the source so the protective device trips" },
      { label: "Grounding", value: "Connects the system to earth to set a reference and limit voltage from lightning or surges" },
      { label: "Class A GFCI", value: "Trips at about 5 mA of ground-fault current to protect people" },
      { label: "Protective device", value: "Must be able to interrupt the available fault current at its location, unless part of an approved series-rated combination" },
    ],
    formulas: [
      { name: "Single-phase power", formula: "kVA = V × I ÷ 1000" },
      { name: "Three-phase power", formula: "kVA = √3 × V(line) × I(line) ÷ 1000", note: "√3 ≈ 1.732" },
      { name: "Real power", formula: "kW = kVA × power factor" },
      { name: "Transformer ratio", formula: "Vp ÷ Vs = Np ÷ Ns = Is ÷ Ip", note: "Per winding. On three-phase delta-wye units the line-voltage ratio differs from the turns ratio" },
    ],
    table: {
      title: "Common supply systems in Canada",
      columns: ["System", "Typical use"],
      rows: [
        ["120/240 V, single-phase, 3-wire", "Houses and small buildings"],
        ["120/208 V, three-phase, 4-wire wye", "Commercial buildings and apartments"],
        ["347/600 V, three-phase, 4-wire wye", "Larger commercial and industrial; 347 V lighting"],
        ["600 V, three-phase, 3-wire", "Industrial motor loads"],
      ],
    },
    topics: [
      { heading: "Services and metering", points: [
        "Trace the path on the one-line: supply, service equipment, main protection, bus, feeders, loads.",
        "Confirm the voltage, phases and calculated load before selecting service equipment.",
        "Check phase rotation before connecting three-phase motors or transferring supplies.",
      ] },
      { heading: "Protection devices", points: [
        "Fuses and breakers protect conductors and equipment from overload and short circuit.",
        "The interrupting rating must be at least equal to the available fault current at that point, unless the device is part of an approved series-rated combination.",
        "Coordination means the device nearest the fault opens first and upstream supply stays on.",
        "A GFCI protects people; ground-fault protection on large services protects equipment.",
      ] },
      { heading: "Grounding and bonding", points: [
        "Bonding ties non-current-carrying metal together and back to the source. Bonding and grounding do different jobs; one does not replace the other.",
        "A broken bonding path can leave metal enclosures live during a fault without tripping the breaker.",
        "Bond the neutral to ground only at the service or the source of a separately derived system.",
      ] },
      { heading: "Transformers", points: [
        "Voltage changes with the turns ratio; current changes the opposite way.",
        "Full-load current is set by the kVA rating and the voltage on each side.",
        "Check polarity and phase relationships before paralleling transformers.",
      ] },
      { heading: "Generation, UPS and renewables", points: [
        "A standard open-transition transfer switch must never connect a generator to the utility supply at the same time. Closed-transition or parallel systems need utility approval, synchronizing and dedicated protection.",
        "Solar arrays and batteries stay live in daylight or when disconnected from the load; treat them as energized.",
        "UPS and inverter outputs can stay live after the input is isolated.",
      ] },
    ],
    workedExample: "A 75 kVA three-phase transformer is fed at 600 V and supplies 120/208 V. Step 1: primary full-load current = 75000 ÷ (1.732 × 600) ≈ 72.2 A. Step 2: secondary full-load current = 75000 ÷ (1.732 × 208) ≈ 208 A. Step 3: the voltage ratio is 600 ÷ 208 ≈ 2.9 to 1, and the currents are in the opposite ratio (208 ÷ 72.2 ≈ 2.9). Step 4: size the protection and conductors on each side from these currents and the code rules.",
    mistakes: [
      "Using single-phase formulas on a three-phase system (forgetting √3).",
      "Treating grounding and bonding as the same thing.",
      "Bonding the neutral to ground at a sub-panel.",
      "Choosing a breaker that cannot interrupt the available fault current.",
      "Assuming a solar or UPS output is dead because its input is off.",
    ],
    takeaway: "Follow the energy from source to load, and check every rating and fault path along the way.",
    lesson: [],
  },
  C: {
    area: "C",
    title: "Wiring systems",
    objectives: [
      "Plan raceway runs, bends and pulls, and calculate offset bends.",
      "Calculate voltage drop and decide whether a conductor needs upsizing.",
      "Wire and test branch circuits, controls, heating, HVAC and emergency lighting.",
    ],
    summary: "Section C treats a wiring system as one route from supply to device: raceway, conductors, supports, terminations, the connected device and the environment. It is the largest section of the exam.",
    keyFacts: [
      { label: "Bends between pull points", value: "No more than 360° in total (four 90° bends)" },
      { label: "Voltage drop limit (CEC 8-102)", value: "3% on a feeder or branch circuit, 5% overall" },
      { label: "Conductor colours", value: "Neutral white or grey; bonding green or bare; three-phase commonly red, black, blue" },
      { label: "Continuous loads", value: "Most breakers and panels are rated for 80% continuous loading unless marked 100%" },
      { label: "Fire separations", value: "Restore every penetration with an approved firestop system" },
      { label: "Emergency lighting", value: "Battery units run at least 30 minutes in most buildings" },
    ],
    formulas: [
      { name: "Two-wire voltage drop", formula: "Vd = 2 × L × I × R", note: "L = one-way length, R = conductor resistance per metre" },
      { name: "Voltage drop percent", formula: "% = Vd ÷ supply voltage × 100" },
      { name: "Offset bend spacing", formula: "distance between bends = offset × multiplier" },
    ],
    table: {
      title: "Offset bends",
      columns: ["Bend angle", "Multiplier", "Shrink per 100 mm of offset"],
      rows: [
        ["10°", "5.76", "about 9 mm"],
        ["22.5°", "2.61", "about 20 mm"],
        ["30°", "2.00", "about 27 mm"],
        ["45°", "1.41", "about 41 mm"],
      ],
    },
    topics: [
      { heading: "Raceways, cables and pulling", points: [
        "Plan the run as one system: route, bends, supports, pull points, moisture and corrosion.",
        "Keep total bends to 360° between pull points, and lubricate long pulls.",
        "Ream every cut end, and fit bushings or insulated-throat fittings where the code requires them, so insulation is not damaged during the pull.",
        "Support raceway and cable at the spacing the code requires, and seal runs that pass between warm and cold areas.",
      ] },
      { heading: "Bending conduit", points: [
        "Distance between offset bends = offset × the multiplier for the angle.",
        "Shallower angles need more space but are easier to pull through.",
        "Allow for shrink: an offset shortens the run, so add the shrink when measuring from your fixed reference end, and trim the free end after bending."]},
      { heading: "Branch circuits and devices", points: [
        "Keep polarity: the hot to the brass screw, neutral to the silver screw, bonding to green.",
        "Three-way switching uses two travellers between the switches; four-way switches go between two three-ways.",
        "Identify every conductor and label circuits at the panel.",
      ] },
      { heading: "Voltage drop", points: [
        "Long runs and high current cause drop; the fix is usually a larger conductor.",
        "Use the one-way length in the formula and multiply by 2 for the return conductor on a two-wire circuit.",
      ] },
      { heading: "Heating, HVAC and controls", points: [
        "Electric heat is a continuous load; size conductors and protection for that.",
        "Low-voltage HVAC controls run on a Class 2 transformer. Add up every connected load against its VA rating.",
        "Test interlocks and sequences through the complete operating cycle.",
      ] },
      { heading: "Emergency lighting and cathodic protection", points: [
        "Test emergency units on battery for their full rated time and record the result.",
        "New and replacement exit signs in Ontario use the green running-man pictogram; older buildings may still have red EXIT signs.",
        "Cathodic protection current must flow in the intended direction; reversing it speeds up corrosion.",
      ] },
    ],
    workedExample: "A 120 V branch circuit feeds a 16 A load 30 m away using 12 AWG copper, about 5.2 Ω per km (0.0052 Ω/m). Step 1: Vd = 2 × 30 × 16 × 0.0052 ≈ 5.0 V. Step 2: percent drop = 5.0 ÷ 120 × 100 ≈ 4.2%, which is over the 3% branch-circuit limit. Step 3: try 10 AWG at about 3.3 Ω per km: Vd = 2 × 30 × 16 × 0.0033 ≈ 3.17 V, which is 2.6%. Step 4: use 10 AWG, and check the device terminals accept the larger conductor.",
    mistakes: [
      "Using the one-way length without doubling it for the return conductor.",
      "Putting more than 360° of bends between pull points.",
      "Reversing polarity at a receptacle or lamp holder.",
      "Leaving a fire separation open after a penetration.",
      "Overloading a Class 2 control transformer by adding devices.",
    ],
    takeaway: "Plan the whole route, check voltage drop on long runs, and test the complete circuit before handover.",
    lesson: [],
  },
  D: {
    area: "D",
    title: "Motors and control systems",
    objectives: [
      "Calculate synchronous speed and slip from motor nameplate data.",
      "Read a three-wire start-stop circuit and a reversing starter.",
      "Set overload protection and troubleshoot starters, drives and control loops.",
    ],
    summary: "Section D is cause and effect. Separate the power circuit from the control circuit, then follow the command, permissives, interlocks, protection and feedback in order.",
    keyFacts: [
      { label: "Synchronous speed", value: "4-pole motor at 60 Hz = 1800 rpm" },
      { label: "Reverse a three-phase motor", value: "Swap any two motor leads on the load side of the starter (on a drive, change the direction setting or swap two output leads, not the input lines)" },
      { label: "Seal-in contact", value: "An auxiliary contact in parallel with START that keeps the coil energized" },
      { label: "Stop and overload contacts", value: "Wired in series, normally closed, so any one opens the circuit" },
      { label: "Wye-delta starting", value: "Cuts starting current and torque to about one third" },
      { label: "Overload setting (CEC 28-306)", value: "Not more than 125% of nameplate full-load current for a service factor of 1.15 or more (or a temperature rise of 40 °C or less), 115% otherwise; higher settings only where the code allows because the motor will not start or carry its load" },
    ],
    formulas: [
      { name: "Synchronous speed", formula: "Ns (rpm) = 120 × f ÷ P", note: "f = frequency in Hz, P = number of poles" },
      { name: "Slip", formula: "slip % = (Ns − N) ÷ Ns × 100", note: "N = actual rotor speed" },
      { name: "Three-phase motor current", formula: "I = kW × 1000 ÷ (√3 × V × PF × efficiency)", note: "kW = rated output power, V = line-to-line voltage" },
    ],
    table: {
      title: "Synchronous speed at 60 Hz",
      columns: ["Poles", "Synchronous speed", "Typical full-load speed"],
      rows: [
        ["2", "3600 rpm", "about 3450 rpm"],
        ["4", "1800 rpm", "about 1750 rpm"],
        ["6", "1200 rpm", "about 1150 rpm"],
        ["8", "900 rpm", "about 870 rpm"],
      ],
    },
    topics: [
      { heading: "Starter logic", points: [
        "A three-wire circuit: STOP (normally closed) in series, START (normally open) with a seal-in contact in parallel, then the coil.",
        "The overload contact opens the coil circuit when the motor draws too much current for too long.",
        "A two-wire control (such as a float or thermostat) restarts the motor automatically when power returns if its contact is still closed; three-wire control does not.",
      ] },
      { heading: "Reversing and interlocks", points: [
        "Forward and reverse contactors swap two lines.",
        "Electrical interlocks (normally closed contacts) and a mechanical interlock stop both contactors closing at once.",
        "Closing both would short two phases together.",
      ] },
      { heading: "Motors", points: [
        "Read the nameplate: voltage, full-load current, speed, service factor, frame and code letter.",
        "An induction motor's rotor turns slightly below synchronous speed when producing torque; a synchronous motor runs at synchronous speed.",
        "Check rotation before coupling the motor to its load.",
      ] },
      { heading: "Variable-frequency drives", points: [
        "Enter the nameplate data before running the drive.",
        "Keep drive output cables separate from control wiring, and bond the drive and motor properly.",
        "Read the fault history before changing parameters.",
        "A drive's DC bus can hold a dangerous charge after power is removed; wait the stated time, then verify zero DC voltage with a properly rated meter.",
      ] },
      { heading: "Automated control and troubleshooting", points: [
        "Confirm sensor range, scaling, action direction, actuator response and fail-safe state as one loop.",
        "Trace the control circuit de-energized before predicting how it will operate.",
        "Change one confirmed cause at a time, then run the whole sequence again.",
      ] },
    ],
    workedExample: "A 60 Hz, 4-pole motor has a nameplate speed of 1750 rpm, a full-load current of 28 A and a service factor of 1.15. Step 1: synchronous speed = 120 × 60 ÷ 4 = 1800 rpm. Step 2: slip = (1800 − 1750) ÷ 1800 × 100 ≈ 2.8%. Step 3: with a service factor of 1.15, the overload may be set at not more than 125% of full-load current: 28 × 1.25 = 35 A. Step 4: confirm rotation, then check the running current against the nameplate under load.",
    mistakes: [
      "Wiring the seal-in contact in series instead of in parallel with START.",
      "Leaving out the interlock on a reversing starter.",
      "Setting the overload from the breaker size instead of the motor nameplate.",
      "Changing drive parameters before reading the fault history.",
      "Working on a drive before the DC bus has discharged.",
    ],
    takeaway: "Trace the control path in order, protect the motor from its nameplate, and fix one confirmed cause at a time.",
    lesson: [],
  },
  E: {
    area: "E",
    title: "Signalling and communication systems",
    objectives: [
      "Explain normal, alarm and trouble conditions on a supervised circuit.",
      "Size standby batteries from supervisory and alarm current.",
      "Install and test data cabling, and commission integrated controls.",
    ],
    summary: "Section E follows the signal: how a condition is detected, supervised, processed, communicated and confirmed at the final device or connected system.",
    keyFacts: [
      { label: "Supervised circuit", value: "Detects wiring faults as trouble; an alarm initiating circuit also tells normal, alarm and trouble apart" },
      { label: "End-of-line device", value: "Lets the panel see a healthy circuit; an open circuit shows trouble" },
      { label: "Battery check", value: "Open-circuit voltage alone does not prove capacity; load-test it" },
      { label: "Copper data channel", value: "100 m maximum: 90 m permanent link plus up to 10 m of cords" },
      { label: "Twisted-pair bend radius", value: "At least 4 times the cable diameter for 4-pair UTP; follow the maker's figure for shielded or multi-pair cable" },
      { label: "Fibre safety", value: "Never look into a fibre end or connector" },
    ],
    formulas: [
      { name: "Battery capacity", formula: "Ah = (standby A × standby h) + (alarm A × alarm h)" },
      { name: "With safety margin", formula: "required Ah = capacity × (1 + margin)", note: "A 20% margin means × 1.20" },
    ],
    table: {
      title: "Conventional initiating circuit (Class B) conditions",
      columns: ["What happens", "Panel shows"],
      rows: [
        ["End-of-line resistor in place, no device active", "Normal"],
        ["Detector or pull station operates", "Alarm"],
        ["Wire broken (open circuit)", "Trouble"],
        ["Ground fault on the circuit", "Trouble"],
      ],
    },
    topics: [
      { heading: "Fire alarm and signalling", points: [
        "Initiating devices (detectors, pull stations) report to the control unit; notification appliances (horns, strobes) warn occupants.",
        "Supervision watches the wiring itself, so a broken wire shows as trouble rather than going unnoticed.",
        "Install the end-of-line device where the drawings show it, usually at the last device on the circuit.",
        "Test every device and record each result, deficiency and correction.",
      ] },
      { heading: "Standby power", points: [
        "Size batteries for the supervisory time plus the alarm time the building code requires.",
        "Load-test batteries; voltage at rest can look fine on a battery that cannot carry the alarm load.",
      ] },
      { heading: "Communication cabling", points: [
        "Keep copper channels within 100 m, keep the pair twists to the termination, and respect bend radius.",
        "Terminate to one wiring scheme (T568A or T568B) at both ends.",
        "Certify each link with a tester and keep the results.",
        "Keep the code-required separation or barriers between data and power cables for safety, and keep data cables away from power wiring and fluorescent ballasts to reduce interference.",
      ] },
      { heading: "Integrated and building controls", points: [
        "Work from the points list: every input, output, signal range and alarm.",
        "Check addressing, polarity and termination on communication networks.",
        "Confirm each associated action, such as door release or fan shutdown, under a controlled test.",
        "Separate a communication fault from a configuration fault and a field-device fault before replacing equipment.",
      ] },
    ],
    workedExample: "A fire alarm panel draws 0.25 A on standby and 2.0 A in alarm. For this example the code requires 24 hours of standby followed by 30 minutes of alarm, and the manufacturer recommends a 20% safety margin. Step 1: standby = 0.25 × 24 = 6.0 Ah. Step 2: alarm = 2.0 × 0.5 = 1.0 Ah. Step 3: total = 7.0 Ah, and with the margin 7.0 × 1.2 = 8.4 Ah. Step 4: choose the next standard battery size above 8.4 Ah, then load-test it after installation.",
    mistakes: [
      "Treating every change on a supervised circuit as an alarm.",
      "Approving a battery from its open-circuit voltage.",
      "Running a copper channel past 100 m (or a permanent link past 90 m), or kinking the cable.",
      "Mixing T568A and T568B on the same link.",
      "Replacing equipment before separating a wiring, configuration or device fault.",
    ],
    takeaway: "Trace the signal end to end, prove supervision and standby power, and record every tested point.",
    lesson: [],
  },
};
