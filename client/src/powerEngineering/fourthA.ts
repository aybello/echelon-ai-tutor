/**
 * Fourth Class, Part A. Topic scope follows the November 2022 SOPEEC syllabus
 * https://www.sopeec.org/media/b34fhmra/syllabusfourthclass.pdf
 * Store both section identifiers. Display the topic title to learners.
 * Examples illustrate principles and include supporting calculations.
 * Steam values use IAPWS-IF97 from the International Association for the
 * Properties of Water and Steam, https://iapws.org/documents/release/IF97-Rev
 */
type Topic = `A${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12}`;

interface TopicNote {
  code: Topic;
  section: string;
  title: string;
  goal: string;
  facts: readonly string[];
  example: string;
  mistake: string;
}

interface Formula {
  code: Topic;
  title: string;
  formula: string;
  units: string;
  example: string;
  mistake: string;
}

export const fourthANotes: readonly TopicNote[] = [
  {
    code: "A1",
    section: "A",
    title: "Mechanics and motion",
    goal: "Draw the forces on a moving part, predict which way it turns and relate the load to stress and power.",
    facts: [
      "Mass measures inertia in kilograms. Weight is the downward force of gravity in newtons. To combine forces graphically, draw arrows head to tail at one scale. The resultant runs from the first tail to the last head.",
      "A steady velocity can be nonzero when forces balance. A body in static equilibrium also needs balanced moments. Use the shortest distance from the pivot to each force’s line of action.",
      "Speed uses distance travelled. Velocity includes direction. On a velocity–time plot the slope gives acceleration and signed area gives displacement. A return trip can cancel displacement while adding distance.",
      "Static friction adjusts up to a limit. Sliding friction opposes relative motion. A hoist can trade a long pull for a large load force, but friction reduces its useful output.",
      "Tension stretches, compression shortens and shear tends to slide adjacent sections apart. Elastic deformation recovers after unloading. Plastic deformation leaves a permanent change.",
      "In a belt drive the difference in belt tensions transmits torque. In a gear train, count teeth on the two wheels in each mesh. A simple idler changes direction without changing the overall speed ratio.",
    ],
    example:
      "A support takes a 600 N load 0.30 m to the left of a pivot. Its moment is 180 N·m counterclockwise. A downward force 0.90 m to the right needs 180 ÷ 0.90 = 200 N to balance it. The pivot then carries 800 N upward if the beam’s weight is negligible.",
    mistake:
      "A force through the pivot contributes to the force balance even though its turning moment is zero.",
  },
  {
    code: "A2",
    section: "B",
    title: "Chemistry, heat and steam",
    goal: "Recognize a chemical change, follow heat through an exchanger and select the steam table that describes the fluid.",
    facts: [
      "Protons identify an element. Electron sharing forms covalent bonds, electrical attraction holds oppositely charged ions together, and mobile electrons help metals conduct. Boiling preserves water molecules. Combustion rearranges atoms into new substances.",
      "Balance an equation by changing the number of molecules on each side. Those coefficients give mole ratios. Multiplying each mole amount by its molar mass gives reacting masses.",
      "The first law accounts for energy transferred by heat and work and carried by flowing material. The second law sets a direction for spontaneous heat flow, from hotter to cooler regions.",
      "A flame radiates to metal. Heat conducts across a tube wall, and moving fluid transfers heat by convection. Scale adds thermal resistance. A trapped gas pocket can reduce wetted area, while a tube leak can mix two streams.",
      "Warming ice, melting it, warming water and boiling it are separate energy changes. At fixed pressure, pure water can absorb latent heat at constant temperature. Heating dry saturated vapour further produces superheat.",
      "On a temperature–enthalpy chart, the two edges of the dome represent saturated liquid and saturated vapour. In the tables f denotes liquid, g vapour and fg the difference. Specific volume v, internal energy u, enthalpy h and entropy s are all per unit mass.",
      "Steam values here use IAPWS-IF97 from the International Association for the Properties of Water and Steam. Printed tables may round differently.",
    ],
    example:
      "At 700 kPa absolute the saturation temperature is about 165 °C. A sample at 250 °C is superheated, so the pressure and temperature together locate its enthalpy of about 2,954 kJ/kg in IAPWS-IF97. A sample at saturation would need more information about its phase.",
    mistake:
      "The temperature of a saturated mixture does not reveal how much of its mass is vapour. Using the dry vapour column assumes all of it has evaporated.",
  },
  {
    code: "A3",
    section: "C",
    title: "Legislation, codes and standards",
    goal: "Separate an operator’s legal duties from the technical rules for a boiler, pressure vessel or refrigeration system.",
    facts: [
      "In a steam cycle, a pump supplies feedwater, the boiler adds heat, a process or turbine uses steam and a condenser or heating load returns liquid. Operators monitor the cycle, document changes and carry unresolved issues across shifts.",
      "Shift changes can disrupt sleep and alertness. Protected sleep time and a structured handover reduce the chance of losing an important trend or an outstanding permit.",
      "Start with the law and regulations where the plant operates. They identify the authority, the people who may supervise the equipment and the circumstances requiring inspection, reporting or registration.",
      "An operator’s certificate, an equipment registration and a pressure welder’s qualification address different duties. A technical standard becomes a legal requirement to the extent the jurisdiction adopts it, including local amendments.",
      "CSA B51 concerns boilers, pressure vessels and pressure piping. CSA B52 addresses mechanical refrigeration. ASME Section I covers power boiler construction and Section IV heating boiler construction. Sections VII and VI respectively cover care of those boilers.",
      "ASME CSD-1 addresses controls and safety devices on automatically fired boilers within its scope. Establish the equipment type, application and adopted edition before relying on a provision.",
    ],
    example:
      "A hospital has a Section IV heating boiler and a chiller. The boiler construction file points to Section IV. Its care guidance belongs with Section VI. A mechanical refrigeration safety review starts with B52. Staffing requirements still come from the local rules.",
    mistake:
      "An edition permitted in an exam room may differ from the edition in force at a plant. Record which document governs each decision.",
  },
  {
    code: "A4",
    section: "D",
    title: "Power and heating plant safety",
    goal: "Identify hazardous energy, explain what a permit controls and recognize the purpose of each fire protection system.",
    facts: [
      "A hazard assessment considers both the likelihood and severity of harm. Removing the hazard or separating people from it reduces reliance on instructions and personal protective equipment.",
      "A work permit records scope, controls and responsibilities. Isolation and lockout control energy sources. Stored electrical charge, elevated masses, springs and pressurized fluid can remain hazardous after a motor stops.",
      "WHMIS uses labels, safety data sheets and worker education. A cylinder’s pressure adds a mechanical hazard to its contents. Hydrocarbon vapours can travel to distant ignition sources.",
      "Fire needs fuel, oxygen, heat and a continuing reaction. Classes A, B, C, D and K identify ordinary combustibles, flammable liquids or gases, energized electrical equipment, combustible metals and cooking oils or fats.",
      "Extinguisher ratings matter. Water cools many Class A fuels. Rated dry chemical agents interrupt combustion. Class D powders are metal-specific. Wet chemical agents for Class K cool the oil and form a surface layer.",
      "A typical closed sprinkler head opens locally in response to heat. Wet piping holds water, while dry piping holds pressurized gas until the system trips. Standpipes supply hose outlets. A fire pump provides pressure and flow when demand exceeds the ordinary supply.",
    ],
    example:
      "A fan drive shows zero speed during planned maintenance. The motor supply is one energy source. Air through a shared duct can also turn the wheel. The work assessment must account for both before the job can be considered isolated.",
    mistake:
      "A stopped indication, an acknowledged alarm or a signed permit alone cannot establish a safe energy state. Site procedures and authorized isolation checks govern the work.",
  },
  {
    code: "A5",
    section: "E",
    title: "Environmental protection",
    goal: "Trace a release from its source to the receiving environment and identify what a monitoring result can establish.",
    facts: [
      "Water carries dissolved material through soil and waterways. Combustion moves carbon to the atmosphere, and nitrogen and sulphur compounds can return to land and water in precipitation. Effects can persist after a plant closes.",
      "Carbon dioxide contributes to warming. Sulphur dioxide and nitrogen oxides contribute to acid deposition. Carbon monoxide is toxic and can indicate incomplete combustion. Each needs a suitable measurement method.",
      "A cyclone separates heavier particles by inertia. Fabric filters capture smaller particles, electrostatic precipitators collect charged particles and wet scrubbers transfer pollutants into a liquid stream that also needs treatment.",
      "A hot discharge can stress aquatic life and reduce the oxygen water can hold. Chemical contamination and temperature rise are separate concerns. Track flow as well as concentration to judge the total load.",
      "Noise control can target the source, the transmission path or the exposed person. Decibels use a logarithmic scale. Incident records need the time, place, measurements and notifications required by the response plan.",
    ],
    example:
      "A discharge carries 12 mg/L of suspended solids at 5 L/s. The mass rate is 60 mg/s. After dilution the reading falls to 6 mg/L at 10 L/s. Both streams still carry the same mass each second.",
    mistake:
      "A clearer stack can signal better particle capture while leaving invisible gases unchanged. Match the instrument to the pollutant.",
  },
  {
    code: "A6",
    section: "F",
    title: "Materials, welding and inspection",
    goal: "Relate material behaviour to service conditions and match an inspection method to the location of a possible flaw.",
    facts: [
      "Stiffness measures resistance to elastic deformation. Hardness concerns local indentation, ductility allows stretching before fracture and toughness describes energy absorbed before failure. A brittle fracture can occur with little visible stretching.",
      "Carbon and alloying elements change steel strength, weldability and corrosion behaviour. Chromium helps suitable stainless steels form a protective surface film. Copper alloys conduct heat well, but fluid chemistry can limit their use.",
      "Brazing and soldering melt a filler while the parent metals stay solid. Fusion welding melts the joint edges with an arc or flame. Forge welding uses heat and pressure. Adjacent unmelted material can still change properties in the heat-affected zone.",
      "A butt joint brings edges together. A fillet weld joins intersecting surfaces. Openings in pressure vessels interrupt load paths, so their reinforcement and attachments are part of the design. Heat treatment can change hardness and residual stress.",
      "Visual inspection shows surface shape and alignment. Penetrant reveals flaws open to a clean, nonporous surface. Radiography shows differences in transmitted radiation. Ultrasonic testing uses reflected sound and depends on beam direction.",
    ],
    example:
      "A weld looks smooth, but an ultrasonic scan shows a repeatable reflection below the surface. A clear penetrant result can coexist with that indication because the suspected discontinuity may have no opening to the surface.",
    mistake:
      "An indication needs interpretation against the applicable acceptance criteria. The name of a test alone cannot establish fitness for service.",
  },
  {
    code: "A7",
    section: "G",
    title: "Piping, valves and steam traps",
    goal: "Read a piping layout and explain how it accommodates heat, drains condensate and controls flow.",
    facts: [
      "Nominal pipe size identifies a size family. For a given steel pipe outside diameter, a thicker wall reduces the bore. Markings help identify the material and rating. Pressure capability depends on temperature and the complete joint.",
      "Threads allow compact joints, flanges allow components to be removed and welds form permanent connections. Anchors set fixed points, guides direct movement and loops or expansion joints accommodate thermal growth. Insulation reduces heat loss.",
      "A steam line loses heat and forms condensate. Accumulation in a low point can create a liquid slug that moving steam accelerates. A sudden change in the slug’s speed can produce a sharp pressure surge.",
      "A float trap responds to liquid level, a thermostatic trap to temperature and a disc trap to pressure and flow changes. Backpressure reduces the driving pressure available to discharge condensate.",
      "Gate and full-port ball valves commonly provide isolation. Globe valves suit throttling, check valves resist reverse flow and a boiler stop-check valve combines isolation with a non-return function.",
      "A pressure-reducing valve senses downstream pressure and changes the flow opening. Separate overpressure protection may be necessary where downstream equipment has a lower pressure rating.",
    ],
    example:
      "A trap sees 310 kPa gauge at its inlet. Return pressure rises from 80 to 260 kPa gauge. The pressure available across it falls from 230 to 50 kPa. Condensate can back up even with a functioning trap.",
    mistake:
      "A hot discharge line alone cannot distinguish leaking live steam from normal flash steam formed when hot condensate enters a lower-pressure return.",
  },
  {
    code: "A8",
    section: "H",
    title: "Electricity, motors and distribution",
    goal: "Read the path from a supply to a motor and distinguish electrical demand, useful shaft power and metered energy.",
    facts: [
      "Voltage is a potential difference. Current is the rate of charge flow. A series path carries the same current through each resistor. Parallel branches share the same voltage. A longer wire or smaller conducting area increases resistance.",
      "A voltmeter senses the difference between two points. An ammeter measures current through a path. A wattmeter combines current and voltage information, while a kilowatt-hour meter accumulates real energy over time.",
      "A generator uses changing magnetic flux to induce voltage. A motor uses magnetic forces to produce torque. A DC commutator switches connections as the rotor turns. A loaded induction motor runs below the rotating field’s speed.",
      "AC equipment ratings usually use root-mean-square voltage and current. Apparent power sets current demand. Real power includes power factor. A motor’s shaft rating excludes internal losses, so its electrical input is higher.",
      "A transformer couples windings through a changing magnetic field. More secondary turns raise the voltage and reduce the available current at the same apparent power. Cooling carries away core and winding losses.",
      "A single-line drawing represents a multi-conductor system with simplified paths. Fuses and circuit breakers interrupt overcurrent. A transfer switch selects the supply to a load, which may have a standby source even when the utility is unavailable.",
    ],
    example:
      "A single-phase motor takes 10 A at 240 V and 0.80 power factor. Its apparent power is 2.40 kVA and real input is 1.92 kW. At 85% efficiency the shaft delivers 1.63 kW. Two steady hours use 3.84 kWh.",
    mistake:
      "Power factor relates real power to apparent power. Efficiency relates useful output to real input. Interchanging them gives the wrong electrical demand.",
  },
  {
    code: "A9",
    section: "I",
    title: "Instrumentation and controls",
    goal: "Trace a disturbance through a control loop and distinguish a measured value, a command and actual equipment response.",
    facts: [
      "A sensor responds to a physical quantity. A transmitter scales it into a signal. The controller compares this process value with a setpoint and sends an output to a final element such as a valve. A local indicator can be independent of the loop.",
      "Pressure can straighten a curved Bourdon tube. A differential pressure cell measures the difference between two connections. A liquid column’s pressure depends on density as well as height, which matters when inferring level.",
      "For steady flow of a fluid of constant density through a fixed orifice, flow varies approximately with the square root of differential pressure. A transmitter may already perform that conversion.",
      "Thermocouples generate a voltage related to a temperature difference. Resistance temperature detectors change resistance with temperature. Other instruments can sense moisture or the fraction of oxygen in flue gas.",
      "A programmable logic controller evaluates inputs, permissives and interlocks to determine outputs. Relay contacts can also implement logic. The operator display may show requests, feedback and alarms as separate signals.",
      "A trend captures changes over time. Compare timestamps, signal quality and independent indications when interpreting an alarm. Acknowledgement records that an operator has seen it. The initiating condition may still be present.",
    ],
    example:
      "A linear level transmitter represents 0 to 4 m with 4 to 20 mA. A 10 mA reading is 6 mA above the lower limit. That is 6 ÷ 16 of the span, or 1.5 m. A separate valve command of 60% says nothing certain about actual valve travel.",
    mistake:
      "A commanded valve opening is a controller output. Confirmed travel needs position feedback, and actual flow also depends on pressure conditions.",
  },
  {
    code: "A10",
    section: "J",
    title: "Drawings and plant communication",
    goal: "Use the right drawing for a line trace and leave a record that distinguishes an observation from a diagnosis.",
    facts: [
      "A block diagram shows major functions. A process flow diagram follows the principal streams. A piping and instrumentation diagram (P&ID) adds tagged valves, instruments, signal paths and control relationships.",
      "A general arrangement drawing shows physical locations. In orthographic views, align features across the front, side and plan. Centre lines locate axes, and section hatching shows material intersected by a cutting plane.",
      "For a line trace, follow a tagged line from one known item to the next, including branches and references to other sheets. Check the legend and revision. A crossing may have no connection.",
      "Use an equipment tag, location, time, reading and unit in a handover. A radio read-back can catch a transposed tag or decimal. Keep measured facts separate from possible causes and flag any unresolved condition.",
      "A work request records a need. A work order defines assigned work and tracks its status. The shift log preserves events. Controlled procedures and drawings carry revision histories so that changes can be traced.",
    ],
    example:
      "A log records that the bearing temperature on fan F-2 rose from 56 °C to 68 °C in 30 minutes at steady load. The change is 12 °C. The time, load and tag let the next shift compare the trend. The readings alone cannot establish bearing damage.",
    mistake:
      "The length of a line on a P&ID is schematic. Use the dimensions on a layout or fabrication drawing for physical distance.",
  },
  {
    code: "A11",
    section: "K",
    title: "Boiler designs and circulation",
    goal: "Identify the fluid inside the tubes, follow the circulation path and relate construction features to boiler duty.",
    facts: [
      "A packaged boiler arrives largely assembled. A field-assembled unit arrives in sections, while a large field-erected boiler is built up at the site. These terms describe construction logistics and can apply to different flow paths.",
      "In a firetube boiler, hot gas travels in passages surrounded by water in a shell. A Scotch marine design reverses gas direction at the rear. Water surrounds the wetback reversal chamber, while a dryback uses a refractory-lined enclosure.",
      "In a watertube boiler, water and steam flow inside tubes heated from outside. The column of denser water in an unheated downcomer develops more hydrostatic pressure than the lighter steam–water mixture in a heated riser of equal height. The difference drives natural circulation.",
      "A steam drum separates vapour from circulating water. An economizer transfers flue gas heat to feedwater. A superheater adds energy to vapour downstream of separation. A once-through coil can operate without a recirculating drum.",
      "Cast iron sectional heaters form water passages between joined sections. Immersion electric units heat through resistance elements. Electrode boilers pass current through water, so water conductivity affects output.",
      "ASME Section I and Section IV address different classes of boiler service. Establish the service and design classification from equipment records. Either a firetube or watertube layout can appear in a heating plant.",
    ],
    example:
      "A drawing shows gas in small tubes terminating at a common rear chamber. The shell water surrounds the tubes and the rear chamber. The gas path identifies a firetube unit, and the chamber’s water jacket identifies a wetback.",
    mistake:
      "Drum shape or burner location alone can mislead. Trace the tube contents first, then identify which surfaces contact water or flue gas.",
  },
  {
    code: "A12",
    section: "L",
    title: "Combustion, draft and boiler water systems",
    goal: "Connect burner air supply and flue gas readings to combustion, then explain how a boiler manages water inventory and deposits.",
    facts: [
      "Theoretical air supplies the oxygen required by a balanced combustion equation. Real burners need mixing as well as oxygen. Gas mixes with air, oil relies on atomization, and solid fuel burns on a bed or as suspended particles.",
      "Excess air carries heat out of the stack. Carbon monoxide suggests incomplete combustion, even when oxygen is present. Air entering a duct after the furnace can raise measured oxygen without improving combustion.",
      "A forced-draft fan pushes air toward the furnace. An induced-draft fan draws gas toward the stack. Balanced draft coordinates both. Furnace pressure is a small difference relative to a reference, often the boiler room.",
      "A condensate receiver collects returned water. Treated makeup replaces losses. A deaerator reduces dissolved gases, and the feed pump raises water pressure for delivery to the boiler.",
      "Single-element control responds to drum level. A common two-element scheme adds steam flow. Three-element control also measures feedwater flow, so actual inflow can be compared with demand.",
      "Continuous blowdown limits dissolved solids. Bottom blowoff removes settled material. Sootblowers target fireside deposits that impede heat transfer. Flame impingement and rapid temperature changes can damage refractory.",
    ],
    example:
      "A sudden increase in steam demand lowers drum pressure. Steam bubbles in the water expand and indicated level rises even as water mass falls. This temporary swell explains why a level-only signal can disagree with steam and feedwater flow trends.",
    mistake:
      "A high indicated level during swell does not establish that the drum has gained water. Level, pressure and both mass flows describe different parts of the event.",
  },
];

export const fourthAFormulas: readonly Formula[] = [
  {
    code: "A1",
    title: "Force and weight",
    formula: "F = ma   ·   W = mg",
    units: "F and W in N, mass m in kg, acceleration a and gravity g in m/s².",
    example:
      "A 50 kg carriage accelerating horizontally at 0.40 m/s² needs 50 × 0.40 = 20 N net force. Its weight is 50 × 9.81 = 490.5 N downward.",
    mistake:
      "Mass remains the same when the reference value of gravity changes. Weight changes.",
  },
  {
    code: "A1",
    title: "Turning moment",
    formula: "M = Fd⊥   ·   ΣM = 0 in equilibrium",
    units: "Moment M in N·m, force F in N, perpendicular arm d⊥ in m.",
    example:
      "A vertical 120 N force acts 0.45 m horizontally from a pivot. Its moment is 54 N·m. Balance requires an opposing 54 N·m and zero net force.",
    mistake:
      "Using the full length of a sloping arm overstates the moment unless the force acts at right angles to it.",
  },
  {
    code: "A1",
    title: "Mechanical advantage and efficiency",
    formula:
      "MA = load / effort   ·   VR = effort travel / load travel   ·   η = 100 × MA / VR",
    units:
      "Forces in N, both distances in m, ratios unitless and efficiency η in %.",
    example:
      "A 200 N pull through 3 m lifts 900 N through 0.50 m. MA = 4.5 and VR = 6. Efficiency is 100 × 4.5 ÷ 6 = 75%.",
    mistake:
      "Reversing the distance ratio can make an ordinary hoist appear to produce energy.",
  },
  {
    code: "A1",
    title: "Perpendicular forces",
    formula: "R = √(F₁² + F₂²)",
    units:
      "Force components and resultant R in N. Use one scale for both arrows.",
    example:
      "A 300 N east force and a 400 N north force draw as 3 cm and 4 cm at 100 N/cm. The 5 cm diagonal means 500 N, about 53° north of east.",
    mistake:
      "This square-root rule needs perpendicular components. A straight sum assumes both forces point the same way.",
  },
  {
    code: "A1",
    title: "Average velocity and acceleration",
    formula: "v̄ = Δx / Δt   ·   ā = Δv / Δt",
    units:
      "Position x in m, time t in s, velocity v in m/s and acceleration a in m/s².",
    example:
      "A carriage moves 9 m east and 3 m west in 4 s. Average velocity is (9 − 3) ÷ 4 = 1.5 m/s east. On a separate run, a rise from rest to 3 m/s east in 4 s gives 0.75 m/s² east.",
    mistake:
      "Total path length gives average speed. Signed displacement gives average velocity.",
  },
  {
    code: "A1",
    title: "Straight-line motion at constant acceleration",
    formula: "v = u + at   ·   s = ut + at²/2   ·   v² = u² + 2as",
    units:
      "Initial and final velocities u and v in m/s, displacement s in m, t in s, a in m/s².",
    example:
      "Starting at 2 m/s and gaining 0.50 m/s each second for 4 s gives v = 4 m/s. Travel is 2 × 4 + 0.50 × 4² ÷ 2 = 12 m. A check gives v² = 4 + 12 = 16 m²/s².",
    mistake:
      "The final velocity multiplied by the whole time overstates travel during acceleration from a lower speed.",
  },
  {
    code: "A1",
    title: "Work and power",
    formula: "W = F∥s   ·   P = W / t",
    units:
      "Work W in J, force along travel F∥ in N, displacement s in m, time t in s, power P in W.",
    example:
      "A constant 750 N pull through 8 m transfers 6,000 J. Over 12 s the average power is 6,000 ÷ 12 = 500 W.",
    mistake:
      "A force perpendicular to travel does no work on the load along that path.",
  },
  {
    code: "A1",
    title: "Stored mechanical energy",
    formula: "ΔEₚ = mgΔh   ·   Eₖ = mv²/2",
    units:
      "Energy in J, mass in kg, g in m/s², elevation change Δh in m and speed v in m/s.",
    example:
      "Raising a 40 kg part by 1.5 m adds 40 × 9.81 × 1.5 = 588.6 J. Its kinetic energy at 2 m/s is 40 × 2² ÷ 2 = 80 J.",
    mistake:
      "Doubling speed quadruples kinetic energy. Doubling height doubles the change in potential energy.",
  },
  {
    code: "A1",
    title: "Pressure on a surface",
    formula: "p = F / A",
    units:
      "Average pressure p in Pa, normal force F in N and loaded area A in m². A kN/m² equals a kPa.",
    example:
      "A piston carries 3.6 kN over 0.012 m². The average pressure difference is 3.6 ÷ 0.012 = 300 kPa.",
    mistake:
      "A circular face has area πd²/4. Using diameter in place of radius gives four times the area.",
  },
  {
    code: "A1",
    title: "Gauge, absolute and vacuum pressure",
    formula: "p(abs) = p(gauge) + p(atm)",
    units:
      "Use one pressure unit throughout, such as kPa. A vacuum reading represents negative gauge pressure.",
    example:
      "With 98 kPa local atmosphere and 22 kPa vacuum, gauge pressure is −22 kPa. Absolute pressure is 98 − 22 = 76 kPa.",
    mistake:
      "Steam tables require absolute pressure. Adding atmospheric pressure to an already absolute value counts it twice.",
  },
  {
    code: "A1",
    title: "Static liquid head",
    formula: "Δp = ρgΔh",
    units:
      "Pressure increase in Pa, density ρ in kg/m³, g in m/s² and vertical depth Δh in m.",
    example:
      "For 2.5 m of still water at 1,000 kg/m³ the rise is 1,000 × 9.81 × 2.5 = 24,525 Pa, about 24.5 kPa.",
    mistake:
      "Use vertical depth. A long horizontal section adds no static head.",
  },
  {
    code: "A1",
    title: "Horizontal sliding friction",
    formula: "Fₖ = μₖN   ·   Fₛ ≤ μₛN",
    units:
      "Friction forces and normal reaction N in newtons, friction coefficients μ unitless.",
    example:
      "A 400 N normal reaction with μₛ = 0.40 permits up to 160 N static friction. With μₖ = 0.30, sliding resistance is 120 N.",
    mistake:
      "The maximum static friction is a limit. A smaller applied horizontal force can be balanced by a smaller static friction force.",
  },
  {
    code: "A1",
    title: "Normal and shear stress",
    formula: "σ = F / A   ·   τ = V / Aₛ",
    units:
      "Axial force F and shear force V in N, resisting areas in mm². Stress in N/mm² equals MPa.",
    example:
      "An axial load of 12,000 N on 240 mm² produces 50 MPa. A pin carrying that force across two equal 100 mm² shear planes averages 12,000 ÷ 200 = 60 MPa in shear.",
    mistake:
      "Using one shear area for a symmetrical double-shear joint doubles the calculated average stress.",
  },
  {
    code: "A1",
    title: "Strain and elastic modulus",
    formula: "ε = ΔL / L₀   ·   E = σ / ε",
    units:
      "Change ΔL and original length L₀ in the same units, strain ε unitless, modulus E and stress σ in MPa.",
    example:
      "Extension of 0.30 mm over 600 mm gives ε = 0.00050. At 100 MPa within the linear elastic range, E = 100 ÷ 0.00050 = 200,000 MPa.",
    mistake: "A strain of 0.05% enters the modulus calculation as 0.00050.",
  },
  {
    code: "A1",
    title: "Factor of safety",
    formula: "n = reference strength / working stress",
    units: "Both stresses in MPa. The factor n is unitless.",
    example:
      "With an ultimate-strength basis of 360 MPa and a working stress of 90 MPa, n = 360 ÷ 90 = 4.",
    mistake:
      "A factor based on yield strength differs from one based on ultimate strength. This ratio cannot replace a code design calculation.",
  },
  {
    code: "A1",
    title: "Belt, gear and chain speeds",
    formula: "N₁D₁ = N₂D₂   ·   N₁Z₁ = N₂Z₂",
    units:
      "N in revolutions per minute, belt pitch diameters D in matching units, gear or sprocket teeth Z as counts.",
    example:
      "A 150 mm pulley at 900 rpm drives a 450 mm pulley at 900 × 150 ÷ 450 = 300 rpm without slip. A 16-tooth driver and a 48-tooth follower give the same reduction.",
    mistake:
      "The larger driven wheel turns more slowly. For several stages keep track of which wheels share a shaft.",
  },
  {
    code: "A1",
    title: "Belt power and drive efficiency",
    formula: "P = (T₁ − T₂)v   ·   η = 100 × Pout / Pin",
    units:
      "Tight and slack tensions in N, belt speed v in m/s, transmitted power P in W and efficiency η in %.",
    example:
      "Tensions of 340 N and 100 N at 5 m/s transmit (340 − 100) × 5 = 1,200 W. Delivering 1,080 W from that input gives 90% efficiency.",
    mistake:
      "Adding the tensions confuses shaft loading with the net pull that transmits power.",
  },
  {
    code: "A1",
    title: "Pressure and length conversions",
    formula: "1 psi ≈ 6.89476 kPa   ·   1 in = 25.4 mm",
    units:
      "Pressure in kilopascals or pounds-force per square inch. Length in millimetres or inches.",
    example:
      "A reading of 345 kPa gauge is 345 ÷ 6.89476 ≈ 50.0 psi gauge. A measured 76.2 mm length is 76.2 ÷ 25.4 = 3 in.",
    mistake:
      "Converting units preserves the pressure reference. For area, square the length conversion factor.",
  },
  {
    code: "A1",
    title: "Temperature scales",
    formula: "°F = 1.8 × °C + 32   ·   K = °C + 273.15",
    units:
      "Temperature in degrees Celsius, degrees Fahrenheit or kelvins. The conversion offsets apply to readings.",
    example:
      "Water warming from 20 °C to 50 °C moves from 68 °F to 122 °F. The increase is 30 K or 54 °F.",
    mistake:
      "Adding 32 to a Celsius temperature difference gives the wrong Fahrenheit difference.",
  },
  {
    code: "A2",
    title: "Moles and reacting masses",
    formula: "n = m / M   ·   m = nM",
    units: "Amount n in kmol, mass m in kg, molar mass M in kg/kmol.",
    example:
      "In 2H₂ + O₂ → 2H₂O, 4 kg of hydrogen at 2 kg/kmol is 2 kmol. The reaction needs 1 kmol of oxygen, about 32 kg, and yields about 36 kg of water using rounded masses.",
    mistake:
      "The coefficients in the balanced reaction count molecules or moles. Their ratio is rarely the mass ratio.",
  },
  {
    code: "A2",
    title: "Sensible heating",
    formula: "Q = mc(T₂ − T₁)",
    units:
      "Heat Q in kJ, mass m in kg, average specific heat c in kJ/(kg·K), temperature change in K or °C.",
    example:
      "Heating 65 kg of liquid water from 18 °C to 46 °C raises its temperature 28 K. With c = 4.18 kJ/(kg·K), Q = 65 × 4.18 × 28 = 7,607.6 kJ.",
    mistake:
      "The equation covers a temperature change within a phase. Add a separate latent term for melting or boiling.",
  },
  {
    code: "A2",
    title: "Latent heat",
    formula: "Q = mL",
    units:
      "Heat Q in kJ, mass changing phase m in kg, specific latent heat L in kJ/kg.",
    example:
      "At the melting point, converting 12 kg of ice to water with L = 334 kJ/kg takes 12 × 334 = 4,008 kJ. The temperature stays constant at fixed pressure.",
    mistake:
      "Ice below its melting point also needs sensible heating before the phase change begins.",
  },
  {
    code: "A2",
    title: "Free thermal expansion",
    formula: "ΔL = αL₀ΔT   ·   ΔV = βV₀ΔT",
    units:
      "Linear and volumetric coefficients α and β in 1/K. Use initial length in m, volume in L and temperature change in K.",
    example:
      "A free 10 m pipe at α = 0.000012/K grows 0.006 m over 50 K. A 200 L liquid sample at β = 0.0008/K expands by 8 L over the same rise.",
    mistake:
      "Linear and volumetric coefficients describe different changes. Restraint can turn free expansion into thermal stress.",
  },
  {
    code: "A2",
    title: "Wet steam enthalpy",
    formula: "h = hf + x × hfg   ·   hfg = hg − hf",
    units:
      "Enthalpies in kJ/kg. Quality x is the mass fraction of vapour between 0 and 1. Table pressure is absolute.",
    example:
      "At 500 kPa absolute, IAPWS-IF97 gives hf ≈ 640.2 and hfg ≈ 2,107.9 kJ/kg. At 90% quality, h ≈ 640.2 + 0.90 × 2,107.9 = 2,537.3 kJ/kg.",
    mistake:
      "Quality multiplies the latent difference. Multiplying the full dry vapour enthalpy by quality omits the liquid’s contribution.",
  },
  {
    code: "A2",
    title: "Heating feedwater to superheated steam",
    formula: "Q = m(hout − hin)",
    units:
      "Heat delivered to the fluid in kJ, mass in kg and specific enthalpies in kJ/kg. Neglect shaft work and changes in speed and elevation.",
    example:
      "At 900 kPa absolute and 250 °C, IAPWS-IF97 gives hout ≈ 2,946.9 kJ/kg. For 8 kg entering at 410 kJ/kg, Q = 8 × (2,946.9 − 410) = 20,295.2 kJ.",
    mistake:
      "Use the superheated entry for both the specified pressure and temperature. Adding latent heat again double counts vaporization.",
  },
  {
    code: "A2",
    title: "Linear table interpolation",
    formula: "y ≈ y₁ + (x − x₁)(y₂ − y₁) / (x₂ − x₁)",
    units:
      "Use the same units for all x values and the same units for all y values. The interval fraction is unitless.",
    example:
      "At 500 and 700 kPa absolute, IAPWS-IF97 gives saturation temperatures of 151.84 and 164.95 °C. At 550 kPa the fraction is 50 ÷ 200 = 0.25. The estimate is 151.84 + 0.25 × 13.11 ≈ 155.12 °C.",
    mistake:
      "Interpolate between nearby entries in one table. A wide interval on a curved line can give a noticeably different value from a direct lookup.",
  },
  {
    code: "A8",
    title: "Ohm’s law and a series path",
    formula: "V = IR   ·   Rtotal = R₁ + R₂ + …",
    units:
      "Voltage V in volts, current I in amperes and resistance R in ohms (Ω).",
    example:
      "Two series resistors of 8 Ω and 16 Ω give 24 Ω. A 48 V DC supply drives 48 ÷ 24 = 2 A. Their voltage drops are 16 V and 32 V, which sum to 48 V.",
    mistake:
      "The same current passes through each series resistor. The voltage division depends on resistance.",
  },
  {
    code: "A8",
    title: "Parallel branches",
    formula: "1/Rtotal = 1/R₁ + 1/R₂ + …   ·   Itotal = I₁ + I₂ + …",
    units:
      "Resistance in Ω, branch voltage in V and currents in A for a resistive circuit.",
    example:
      "At 24 V, parallel 6 Ω and 12 Ω branches carry 4 A and 2 A. Total current is 6 A. Equivalent resistance is 24 ÷ 6 = 4 Ω.",
    mistake:
      "A positive parallel equivalent must fall below the smallest branch resistance.",
  },
  {
    code: "A8",
    title: "Conductor resistance",
    formula: "R = ρL / A",
    units:
      "Resistivity ρ in Ω·mm²/m, conductor length L in m and area A in mm² give resistance in Ω.",
    example:
      "A two-wire run extends 30 m each way. With ρ = 0.0175 Ω·mm²/m and A = 2.5 mm², loop resistance is 0.0175 × 60 ÷ 2.5 = 0.42 Ω.",
    mistake:
      "A cable route length may describe one way. Include both conductors when calculating the complete loop.",
  },
  {
    code: "A8",
    title: "Resistance and temperature",
    formula: "R₂ ≈ R₁[1 + α(T₂ − T₁)]",
    units:
      "Resistance in Ω, temperature change in K or °C, coefficient α at T₁ in 1/K.",
    example:
      "A 10 Ω winding at 20 °C has α = 0.004/K. At 70 °C the estimated resistance is 10 × (1 + 0.004 × 50) = 12 Ω.",
    mistake:
      "This local linear model needs the coefficient for the material and reference temperature used.",
  },
  {
    code: "A8",
    title: "Resistive power",
    formula: "P = VI = I²R = V²/R",
    units:
      "Real power P in W, voltage in V, current in A and resistance in Ω. For a resistive AC load use RMS values.",
    example:
      "A 24 Ω heater on 120 V draws 5 A. Input is 120 × 5 = 600 W. Checking by resistance gives 120² ÷ 24 = 600 W.",
    mistake:
      "Voltage times current alone can overstate the real input to an AC motor.",
  },
  {
    code: "A8",
    title: "Metered energy",
    formula: "E = Pt   ·   E = (end − start) × multiplier",
    units:
      "Energy E in kWh, steady real power P in kW and time t in hours. Apply any stated meter multiplier once.",
    example:
      "A constant 18 kW load runs 90 minutes, or 1.5 h. Energy use is 27 kWh. A register rise of 2.7 with a multiplier of 10 gives the same 27 kWh.",
    mistake:
      "Multiplying kilowatts by minutes without converting time overstates the kilowatt-hours by a factor of 60.",
  },
  {
    code: "A8",
    title: "Sinusoidal AC voltage and period",
    formula: "Vrms = Vpeak / √2   ·   T = 1 / f",
    units: "Peak and RMS voltage in V, frequency f in Hz and period T in s.",
    example:
      "A 60 Hz sine wave with 170 V peak has 170 ÷ √2 ≈ 120.2 V RMS. A cycle takes 1 ÷ 60 s, about 16.7 ms.",
    mistake:
      "Peak-to-peak voltage is twice the peak for a sine wave centred on zero. Halve it before finding RMS.",
  },
  {
    code: "A8",
    title: "Single-phase AC power",
    formula: "S = VI / 1,000   ·   P = S × PF   ·   |Q| = √(S² − P²)",
    units:
      "RMS voltage V in volts and current I in amperes. S in kVA, P in kW, reactive power Q in kvar and power factor PF unitless. Assume sinusoidal waveforms.",
    example:
      "At 240 V and 25 A, S = 6 kVA. With PF = 0.80, P = 4.8 kW. Reactive power magnitude is √(36 − 23.04) = 3.6 kvar.",
    mistake:
      "Reactive and real power are perpendicular components of apparent power. Adding their magnitudes directly gives the wrong kVA.",
  },
  {
    code: "A8",
    title: "Power factor correction",
    formula: "Qc = P[tan(arccos PF₁) − tan(arccos PF₂)]",
    units:
      "Real load P in kW and required capacitive correction Qc in kvar. Assume sinusoidal operation and two lagging power factors.",
    example:
      "For a steady 60 kW load, moving from 0.60 to 0.80 power factor reduces reactive demand from 60 × 4/3 = 80 kvar to 60 × 3/4 = 45 kvar. The difference is 35 kvar.",
    mistake:
      "The reduction in kVA is different from the reduction in kvar. Keep real load constant in the power triangle.",
  },
  {
    code: "A8",
    title: "Ideal single-phase transformer",
    formula: "Vp / Vs = Np / Ns = Is / Ip",
    units:
      "Primary and secondary voltages in V, currents in A and winding turns N as counts.",
    example:
      "An ideal 600 V to 120 V transformer has a 5 to 1 turn ratio. A 15 A secondary current corresponds to 15 ÷ 5 = 3 A primary. Each side carries 1,800 VA.",
    mistake:
      "Current transforms in the opposite direction to voltage. Real transformers also draw magnetizing current and have losses.",
  },
  {
    code: "A12",
    title: "Theoretical dry air",
    formula: "n(air) = n(O₂ required) / y(O₂)",
    units:
      "Air and oxygen amounts in kmol, dry-air oxygen mole fraction y about 0.21.",
    example:
      "CH₄ + 2O₂ → CO₂ + 2H₂O. One kmol of methane needs 2 kmol of oxygen. That corresponds to 2 ÷ 0.21 ≈ 9.52 kmol of dry air.",
    mistake:
      "Use the oxygen mole fraction with mole quantities. The mass fraction of oxygen in air is different.",
  },
  {
    code: "A12",
    title: "Excess air",
    formula: "Excess air (%) = 100 × (actual − theoretical) / theoretical",
    units:
      "Use air masses or flows in matching units at the same fuel rate. The result is a percentage.",
    example:
      "A fuel stream requires 850 kg/h of air theoretically and receives 1,020 kg/h. Surplus air is 170 kg/h. Excess air is 100 × 170 ÷ 850 = 20%.",
    mistake:
      "The percentage uses the theoretical amount as the base. A stack oxygen reading is a different percentage.",
  },
  {
    code: "A12",
    title: "Direct boiler efficiency",
    formula: "η = 100 × mₛ(hₛ − hfw) / (mf × HV)",
    units:
      "Steam and fuel masses in kg over the same interval. Steam and feedwater enthalpies and fuel heating value HV in kJ/kg. Efficiency η in %.",
    example:
      "Producing 12 kg of steam per kg of fuel with an enthalpy gain of 2,400 kJ/kg supplies 28,800 kJ. With a 36,000 kJ/kg fuel heating value, useful steam output is 80% of the fuel input.",
    mistake:
      "Specify whether heating value is gross or net. Changing the fuel energy basis changes the reported efficiency.",
  },
  {
    code: "A12",
    title: "Blowdown on a feedwater basis",
    formula: "B = F − S   ·   Blowdown (%) = 100 × B / F",
    units:
      "At steady inventory with no other streams, use feedwater F, steam S and blowdown B in kg/h.",
    example:
      "A boiler receives 5,000 kg/h of feedwater and produces 4,800 kg/h of steam. Blowdown is 200 kg/h, or 100 × 200 ÷ 5,000 = 4% of feedwater.",
    mistake:
      "Some records express blowdown as a fraction of steam output. State the denominator before comparing percentages.",
  },
];
