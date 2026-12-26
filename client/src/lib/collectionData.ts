// Echelon — Wastewater Collection Process Data
// Interactive guide covering the full wastewater collection system

export interface CollectionStep {
  id: string;
  num: number;
  label: string;
  icon: string;
  color: string;
  bg: string;
  shortDesc: string;
  fullDesc: string;
  equipment: string;
  regulation: string;
  keyPoints: string[];
  waterQuality: Record<string, string>;
}

export const COLL_STEPS: CollectionStep[] = [
  {
    id: "sources",
    num: 1,
    label: "Wastewater Sources",
    icon: "🏠",
    color: "#7C3AED",
    bg: "#EDE9FE",
    shortDesc: "Domestic, commercial & industrial flows",
    fullDesc: "Wastewater originates from domestic sources (toilets, sinks, showers), commercial establishments, and industrial facilities. It also includes infiltration (groundwater entering cracked pipes) and inflow (stormwater entering through manholes or illegal connections). Understanding flow sources is essential for system design and capacity planning.",
    equipment: "Building Drains, Lateral Connections, Cleanouts",
    regulation: "Check the local sewer-use bylaw and discharge approval for prohibited wastes, concentration limits, permit conditions and pretreatment requirements.",
    keyPoints: [
      "Domestic wastewater: 200–400 L/person/day typical in Ontario",
      "Infiltration and inflow (I/I) can double dry-weather flow during wet events",
      "Industrial wastewater may need pretreatment to protect workers, pipes and downstream treatment",
      "Sanitary sewer separate from storm sewer in most modern systems",
      "Roof drains and sump pumps connected to a separate sanitary sewer can cause rapid inflow. Confirm and correct unauthorized connections under local rules.",
    ],
    waterQuality: { BOD: "200–300 mg/L", TSS: "200–350 mg/L", pH: "6.5–8.5", Flow: "200–400 L/cap/day" },
  },
  {
    id: "lateral",
    num: 2,
    label: "Lateral & House Connection",
    icon: "🔌",
    color: "#0369A1",
    bg: "#E0F2FE",
    shortDesc: "Building drain connects to the sewer",
    fullDesc: "The building sewer (lateral) connects the building drain to the sanitary sewer main. The property line is one possible maintenance boundary. Confirm ownership locally. Sags can trap solids even if the average slope is adequate.",
    equipment: "PVC Pipe, Cleanouts, Wye Connections, Backwater Valves",
    regulation: "Check the plumbing code and municipal connection standard for sizing, slope, cleanout spacing and backwater protection. Compare vulnerable fixture elevations with the potential sewer backup level.",
    keyPoints: [
      "A 100 mm pipe is a common residential example. Size the connection for the expected discharge.",
      "A 2% slope (1:50) gives 200 mm of fall over 10 m. Velocity also depends on flow depth, diameter and roughness.",
      "Cleanout at property line for maintenance access",
      "A functioning backwater valve limits reverse flow. Fixtures upstream of a closed valve cannot drain normally.",
      "Check permit and inspection requirements before connecting or backfilling",
    ],
    waterQuality: { Flow: "Intermittent", Slope: "2% example", Velocity: "Varies with depth", Pipe: "100 mm example" },
  },
  {
    id: "gravity_sewer",
    num: 3,
    label: "Gravity Sewer Mains",
    icon: "📐",
    color: "#059669",
    bg: "#D1FAE5",
    shortDesc: "Sewage flows downhill by gravity",
    fullDesc: "Gravity sewer mains collect wastewater from laterals and convey it downhill to lift stations or the treatment plant. They typically run partly full. Check capacity at peak wet-weather flow and the risk of deposits during low flows.",
    equipment: "PVC, Concrete, HDPE Pipe; Manholes; Service Connections",
    regulation: "Check local design criteria for peak wet-weather flow, allowable depth and velocity. Ontario sewage design guidance commonly uses 0.6 m/s at full flow as a gravity sewer design check. Actual low-flow velocity can be much lower.",
    keyPoints: [
      "Manning’s equation in SI units gives V = (1/n) × R^(2/3) × S^(1/2). R is flow area divided by wetted perimeter in metres, S is energy slope and n is roughness.",
      "A sewer flowing 75% full by depth has some space above the flow. This does not imply 25% spare flow capacity.",
      "Check for recurring deposits during low flow even when full-flow velocity meets design guidance",
      "Check high velocities for abrasion and potential damage at drops or bends",
      "Egg-shaped pipes used in large sewers to maintain velocity at low flows",
    ],
    waterQuality: { Flow: "Partly full", Velocity: "Varies with depth", Slope: "Check inverts", "H2S": "Risk at low V" },
  },
  {
    id: "manholes",
    num: 4,
    label: "Manholes & Access",
    icon: "🔵",
    color: "#B45309",
    bg: "#FEF3C7",
    shortDesc: "Access points for inspection & maintenance",
    fullDesc: "Manholes provide access for inspection, cleaning and maintenance. Common locations include junctions and changes in direction, size or grade. Covers can limit surface inflow. Hazardous atmospheres can exist even in vented sewers.",
    equipment: "Precast Concrete Manholes, Frames and Covers, Drop Connections",
    regulation: "Avoid entry where possible. Only trained, authorized crews may enter under the applicable confined-space program. Follow the hazard assessment, entry permit, isolation, ventilation and monitoring plan. An attendant, communication and rescue arrangements must be in place before entry.",
    keyPoints: [
      "Spacing depends on local design criteria, sewer size and the reach of cleaning equipment",
      "A drop connection controls a large difference between inlet and outlet elevations",
      "Test from outside at multiple depths for oxygen, flammables and relevant toxic gases, including H₂S. Monitor throughout entry.",
      "H₂S can collect in low spots or mix throughout the space. Never rely on smell or attempt an unplanned rescue.",
      "Invert channels direct flow smoothly through the manhole",
    ],
    waterQuality: { "H2S": "Toxic", "CH4": "Flammable", "O2": "Test levels", Access: "Controlled" },
  },
  {
    id: "liftstation",
    num: 5,
    label: "Lift Station",
    icon: "⬆️",
    color: "#DC2626",
    bg: "#FEE2E2",
    shortDesc: "Pumps sewage uphill when gravity fails",
    fullDesc: "Lift stations (pumping stations) are required when the sewer system cannot maintain gravity flow due to topography. A wet well collects incoming sewage; submersible pumps activate when the wet well reaches a set level. Duplex pump arrangements (duty + standby) provide redundancy. Emergency storage and backup arrangements help protect against spills.",
    equipment: "Wet Well, Submersible Pumps, Level Controls, Emergency Generator",
    regulation: "In Ontario, check the applicable Environmental Compliance Approval (ECA) and station response plan. Confirm standby capacity, alarms, emergency storage and backup power or alternate pumping arrangements. Report incidents as required.",
    keyPoints: [
      "Size working volume to limit starts without excessive detention. Check the motor’s allowable starts per hour.",
      "Pumps cycle on/off based on high and low level floats or sensors",
      "Duplex arrangement: duty pump alternates to equalise wear",
      "A high-level alarm calls for the station response plan. An overflow structure does not authorize a discharge.",
      "H₂S generation in wet wells — corrosion and safety hazard",
    ],
    waterQuality: { "H2S": "High risk", Odour: "Significant", Pump: "Duty + Standby", Backup: "Site plan" },
  },
  {
    id: "forcemain",
    num: 6,
    label: "Force Main",
    icon: "💨",
    color: "#0F766E",
    bg: "#CCFBF1",
    shortDesc: "Pressurised pipe from lift station",
    fullDesc: "Force mains are pressurised pipes that convey sewage from a lift station to the next gravity sewer or treatment plant. They normally run full while pumping. Low velocity can allow solids to settle. Long detention can lead to septic conditions and H₂S generation.",
    equipment: "PVC, HDPE, Ductile Iron Pipe; Air Release Valves; Isolation Valves",
    regulation: "Check local velocity criteria and verify flow for each pump combination. Assess surge pressure, air management and isolation points along the actual pipe profile.",
    keyPoints: [
      "Force mains flow full under pressure — no free surface",
      "At 0.9 m/s, a full 200 mm internal diameter pipe carries about 28 L/s. Check measured flow for the pumps in service.",
      "Sewage-rated air valves at selected high points help release trapped gas and limit air locking",
      "Check for H₂S exposure and corrosion where wastewater discharges to a gravity sewer",
      "Consider pressure surges during pump starts, stops and power failures",
    ],
    waterQuality: { Pressure: "Check gauge", Velocity: "Q ÷ area", "H2S": "Septic risk", Surge: "Check transients" },
  },
  {
    id: "cso",
    num: 7,
    label: "Overflow & CSO Control",
    icon: "⚠️",
    color: "#D97706",
    bg: "#FEF3C7",
    shortDesc: "Managing combined sewer overflows",
    fullDesc: "Combined sewers carry sanitary wastewater and stormwater in the same pipe. During heavy rain, flow can exceed conveyance or treatment capacity. A combined sewer overflow (CSO) releases combined flow to receiving waters. Diverting excess flow into storage for later treatment can prevent a release.",
    equipment: "CSO Regulators, Storage Tunnels, Real-Time Control Systems",
    regulation: "Ontario MECP Procedure F-5-5 addresses overflow control and pollution prevention planning. Check the applicable approval and response plan for site-specific control, monitoring and reporting duties.",
    keyPoints: [
      "A dry-weather overflow warrants immediate investigation and response. Rainfall alone does not authorize discharge.",
      "A Pollution Prevention and Control Plan (PPCP) identifies sources, control measures and wet-weather capture objectives",
      "Real-time control (RTC) optimises system capacity during storm events",
      "Storage tunnels capture peak flows for treatment after the storm",
      "Sewer separation can reduce combined flow. Storage and source controls are other options.",
    ],
    waterQuality: { Event: "Wet-weather risk", Receiving: "Pollution risk", Control: "Storage", Solution: "Separation option" },
  },
];

export const COLL_LABEL_INFO: Record<string, string> = {
  // Sources
  house_drain:    "The building drain collects wastewater from fixtures. A continuous grade supports drainage. Check cleanout locations against the plumbing code.",
  lateral_pipe:   "The lateral connects the building drain to the municipal sewer. Check the local service agreement to confirm who maintains each section.",
  cleanout:       "A cleanout provides access for clearing a drain. A blocked lateral can hold sewage under pressure. Follow the safe work procedure before opening.",
  backwater_valve:"A backwater valve helps prevent reverse flow during surcharge. Limit fixture use while the valve is closed and keep it accessible for inspection.",
  // Lateral
  wye_conn:       "A wye directs flow into the main, often at 45°. Check connection and inspection requirements before backfilling.",
  slope_arrow:    "A 2% slope means 20 mm of fall per metre. Check local minimum grades and look for sags that collect solids.",
  // Gravity Sewer
  pipe_section:   "The space above normal flow allows air movement and some increase in depth. A downstream restriction can still cause surcharge.",
  flow_arrow:     "Flow direction in gravity sewer. Wastewater flows downhill by gravity — no pumping required. Slope and pipe size determine velocity and capacity.",
  manhole_conn:   "Manhole connection point. Sewers connect at manholes, which provide access for inspection and maintenance. Invert elevation changes at manholes allow for changes in slope.",
  // Manholes
  frame_cover:    "The frame supports the cover. Check for movement, damage and surface inflow. Use the specified cover type and follow traffic and fall protection procedures.",
  steps:          "Manhole steps (rungs) for entry. Must be in good condition — corroded or missing steps are a safety hazard. OHSA confined space procedures apply to all manhole entry.",
  invert:         "Invert channel at manhole base. Smooth, curved channel directs flow from incoming to outgoing pipe with minimal turbulence and head loss.",
  drop_conn:      "Drop connection used when incoming pipe is significantly higher than outgoing pipe. External drop preferred — internal drops are difficult to maintain.",
  // Lift Station
  wet_well:       "The wet well stores wastewater between pump cycles. Frequent starts can overheat motors. Compare actual starts with the manufacturer’s limit.",
  float_switch:   "Float switches or level sensors control pump start/stop. High-level alarm triggers when wet well approaches overflow level. Low-level cutoff prevents pump running dry.",
  submersible:    "Submersible pump installed in the wet well. Handles raw sewage including solids — non-clog impeller design. Pulled for maintenance using a guide rail system.",
  standby_pump:   "A second pump may alternate duty, start after a fault or assist at a higher level. Check the control sequence and verify discharge flow.",
  generator:      "A standby generator can power pumps through a utility outage. Verify transfer and capacity under the station test plan. Check how long emergency storage will last.",
  // Force Main
  fm_pipe:        "A pressurised main needs suitable pipe and joint restraint. Thrust blocks or restrained joints can resist forces at bends and fittings.",
  air_release:    "An air release valve vents pockets of gas under pressure. A combination valve also passes larger volumes of air during filling and draining. Treat vented gas as hazardous.",
  fm_isolation:   "Isolation valves let crews separate a section for maintenance. Lock out energy sources and verify isolation and pressure release under the site procedure before opening a line.",
  // CSO
  regulator:      "A regulator directs normal flow toward treatment. Depending on the layout and available capacity, excess flow can enter storage or reach an overflow outfall.",
  storage:        "CSO storage tunnel or tank captures overflow for treatment after the storm event. Reduces overflow volume and frequency significantly.",
  rtc:            "Real-time control (RTC) system monitors levels and flows throughout the system. Optimises valve positions to maximise use of available capacity and reduce overflows.",
};
