// Echelon — Water Distribution Process Data
// Interactive guide covering the full distribution system from pumping to service connection

export interface DistributionStep {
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

export const DIST_STEPS: DistributionStep[] = [
  {
    id: "pumping",
    num: 1,
    label: "High-Lift Pumping",
    icon: "⚙️",
    color: "#0369A1",
    bg: "#E0F2FE",
    shortDesc: "Treated water pressurised for distribution",
    fullDesc: "High-lift pumps at the treatment plant boost treated water to the pressures needed to deliver it throughout the distribution system. Variable-speed drives (VSDs) can reduce energy use by matching output to demand. Pumps may be arranged in parallel or series.",
    equipment: "Centrifugal Pumps, Variable-Speed Drives, Pressure Gauges",
    regulation: "Ontario MECP design guidance recommends normal pressures of 350–480 kPa, not below 275 kPa; at least 140 kPa during maximum-day demand plus fire flow; and a maximum of 700 kPa. These are design guidelines, not a blanket operational requirement in O. Reg. 170/03.",
    keyPoints: [
      "A centrifugal pump’s rotating impeller transfers energy to the water",
      "Variable speed can save energy over throttling, especially when demand varies and friction accounts for much of the head",
      "Parallel pumps add flow at a common head. Series pumps add head at a common flow. The system curve sets the actual duty point.",
      "Pump curves show the relationship between flow rate and head",
      "Cavitation occurs when suction pressure drops below vapour pressure — avoid by maintaining adequate NPSH",
    ],
    waterQuality: { "Free Cl₂": "0.5–2.0 mg/L", pH: "6.5–8.5", Turbidity: "<1 NTU", Pressure: "275–550 kPa" },
  },
  {
    id: "transmission",
    num: 2,
    label: "Transmission Mains",
    icon: "🔵",
    color: "#1D4ED8",
    bg: "#EFF6FF",
    shortDesc: "Large pipes carry water from plant to zones",
    fullDesc: "Transmission mains are large-diameter pipes (typically 400mm–1200mm) that carry bulk water from the treatment plant to storage facilities and pressure zone boundaries. They are designed for low velocity to minimise head loss and are typically not tapped for individual services.",
    equipment: "Ductile Iron, PVC, HDPE, Steel Pipe; Isolation Valves",
    regulation: "Check approved materials and applicable AWWA standards. Check working pressure and transient loads against the pipe and fitting ratings, including any separate surge allowances.",
    keyPoints: [
      "Hazen–Williams in SI units gives head loss in metres. hf = 10.67 × L × Q^1.852 / (C^1.852 × D^4.87), with L and internal D in metres and Q in m³/s.",
      "C-factor reflects pipe roughness — new DI ≈ 140, old unlined CI ≈ 80",
      "Velocity typically kept below 1.5 m/s to limit head loss and water hammer",
      "Air relief valves placed at high points; blow-off valves at low points",
      "Cathodic protection can reduce corrosion of suitable metallic pipes in corrosive soils",
    ],
    waterQuality: { "Free Cl₂": "0.3–1.5 mg/L", pH: "6.5–8.5", Turbidity: "<1 NTU", Velocity: "<1.5 m/s" },
  },
  {
    id: "storage",
    num: 3,
    label: "Storage & Reservoirs",
    icon: "🏗️",
    color: "#7C3AED",
    bg: "#EDE9FE",
    shortDesc: "Balances supply, demand and emergencies",
    fullDesc: "Storage facilities (elevated tanks, standpipes, ground reservoirs) serve three critical functions: equalising diurnal demand fluctuations, providing emergency supply during pump failures, and maintaining system pressure. Elevated storage provides pressure by gravity — the water height above the service area creates static head.",
    equipment: "Elevated Tanks, Standpipes, Ground-Level Reservoirs, Clearwells",
    regulation: "MECP design guidance sizes storage for fire reserve, equalization and emergency needs. Manage turnover to control chlorine decay and stagnation; use site-specific demand, storage and water-quality assessment rather than a universal maximum number of days.",
    keyPoints: [
      "Elevated storage provides pressure: 1 metre of height = 9.81 kPa",
      "One Ontario design approach adds fire, equalization and emergency storage. Equalization may use 25% of the maximum-day volume when applicable.",
      "Turnover time must be managed — stagnant water loses chlorine residual",
      "Reservoirs require regular inspection, cleaning, and disinfection",
      "Altitude valves prevent overflow and control fill/drain cycles",
    ],
    waterQuality: { "Free Cl₂": "0.2–1.0 mg/L", pH: "6.5–8.5", Turbidity: "<1 NTU", Residence: "1–5 days" },
  },
  {
    id: "pressurezones",
    num: 4,
    label: "Pressure Zones",
    icon: "📊",
    color: "#059669",
    bg: "#D1FAE5",
    shortDesc: "System divided to control pressure",
    fullDesc: "Distribution systems are divided into pressure zones (also called pressure districts) to maintain acceptable pressures throughout areas with different elevations. Pressure-reducing valves (PRVs) step pressure down from high zones to lower zones. Booster stations increase pressure in high-elevation areas.",
    equipment: "Pressure-Reducing Valves (PRVs), Booster Pumping Stations, Zone Meters",
    regulation: "Ontario MECP distribution design guidance distinguishes normal operation (at least 275 kPa) from maximum-day demand plus fire flow (at least 140 kPa). The recommended upper pressure is 700 kPa. Use local operating limits and check building plumbing requirements separately.",
    keyPoints: [
      "PRVs reduce pressure from upstream zone — set point typically 350–500 kPa",
      "Booster stations serve high-elevation areas that cannot be served by gravity",
      "Zone boundaries defined by elevation contours and hydraulic grade line",
      "Sudden changes in flow can cause high or low pressures. Review surge data after a rapid valve closure or pump trip.",
      "SCADA monitors pressure at key points in each zone continuously",
    ],
    waterQuality: { "Free Cl₂": "0.2–1.0 mg/L", pH: "6.5–8.5", Pressure: "350–480 kPa normal", Turbidity: "<1 NTU" },
  },
  {
    id: "distribution_mains",
    num: 5,
    label: "Distribution Mains",
    icon: "🔗",
    color: "#B45309",
    bg: "#FEF3C7",
    shortDesc: "Looped network delivers water to streets",
    fullDesc: "Distribution mains (typically 100mm–400mm) form the looped network that delivers water to individual streets and properties. Looped systems provide redundancy — if one main is shut down for repairs, water can reach customers via an alternate path. Dead-end mains require regular flushing to prevent stagnation.",
    equipment: "PVC, Ductile Iron, HDPE Pipe; Gate Valves, Hydrants, Curb Stops",
    regulation: "Ontario MECP design guidance generally specifies at least 150 mm diameter for mains providing fire protection, subject to stated exceptions. Valve isolation and hydrant spacing follow the approved design and local requirements.",
    keyPoints: [
      "Looped systems preferred over dead-ends for redundancy and water quality",
      "Fire flow depends on available head, pipe size, condition and feed paths. A 150 mm main alone does not guarantee capacity.",
      "Trace every feed into a damaged section. A branch or alternate feed may require more than two isolation valves.",
      "Unidirectional flushing removes sediment and refreshes stagnant water",
      "Pipe materials: PVC (most common new), DI (high-pressure), HDPE (directional drilling)",
    ],
    waterQuality: { "Free Cl₂": "0.1–0.8 mg/L", pH: "6.5–8.5", Turbidity: "<1 NTU", Velocity: "0.3–1.5 m/s" },
  },
  {
    id: "crossconnection",
    num: 6,
    label: "Cross-Connection Control",
    icon: "🛡️",
    color: "#DC2626",
    bg: "#FEE2E2",
    shortDesc: "Backflow prevention protects the supply",
    fullDesc: "Cross-connection control prevents contaminated water from flowing backward into the potable supply through backflow. Backflow can occur by backpressure (downstream pressure exceeds supply pressure) or backsiphonage (negative pressure in the supply main). High-hazard connections need approved protection appropriate to the risk.",
    equipment: "Reduced Pressure Zone (RPZ) Assemblies, Double Check Valves, Air Gaps",
    regulation: "Cross-connection control follows the Ontario Building Code, applicable CSA B64 standards and municipal bylaws. Select the assembly for the hazard and hydraulic conditions; testing frequency and tester qualifications follow the applicable program.",
    keyPoints: [
      "A correctly sized, unobstructed air gap separates a potable outlet from the flood-level rim of a receiving vessel",
      "RPZ assembly: two check valves + relief valve — protects against backpressure AND backsiphonage",
      "Double check valve assembly (DCVA): protects against both backpressure and backsiphonage — use only for approved lower-hazard applications",
      "Backsiphonage caused by main breaks, high-demand events, or firefighting",
      "Check the local testing schedule and tester qualifications. An annual interval is common for testable assemblies.",
    ],
    waterQuality: { "Free Cl₂": "0.1–0.5 mg/L", pH: "6.5–8.5", Hazard: "Site-specific", Protection: "RPZ/Air Gap" },
  },
  {
    id: "service",
    num: 7,
    label: "Service Connections",
    icon: "🏠",
    color: "#0F766E",
    bg: "#CCFBF1",
    shortDesc: "Final delivery to the customer",
    fullDesc: "The service connection is the pipe from the distribution main to the customer's property. It includes the corporation stop (at the main), the service line, the curb stop (at the property line), and the water meter. Older systems may have lead service lines — these are being replaced across Canada due to health risks.",
    equipment: "Corporation Stops, Service Lines, Curb Stops, Water Meters",
    regulation: "Health Canada’s drinking water guideline for lead is 0.005 mg/L (5 µg/L) at the tap. Follow the applicable sampling protocol, local standard and lead service line replacement program.",
    keyPoints: [
      "The corporation stop controls the service connection at the main",
      "The curb stop isolates one property. Confirm who may operate it under the local utility’s rules.",
      "A meter measures use. Continuous flow during a verified no-use period can indicate leakage.",
      "Investigate lead on both public and private sections. Plan full replacement with approved materials and follow lead exposure precautions.",
      "Compare pressure at the service with the applicable operating target. The lower fire-flow design value does not describe normal service.",
    ],
    waterQuality: { "Free Cl₂": "0.3 mg/L example", pH: "6.5–8.5", Lead: "≤5 µg/L (HC)", Pressure: "350–480 kPa normal" },
  },
];

export const DIST_LABEL_INFO: Record<string, string> = {
  // Pumping Station
  pump_inlet:    "Suction side of the high-lift pump. Treated water from the clearwell enters here. Net Positive Suction Head (NPSH) must be adequate to prevent cavitation.",
  impeller:      "The impeller adds energy to water. The casing converts some velocity head to pressure head. The operating point is where the pump and system curves intersect.",
  vsd:           "Variable-Speed Drive (VSD) adjusts motor speed to match system demand. Savings over throttling depend on the system curve and demand pattern.",
  discharge:     "High-pressure discharge side. Pressure gauge and check valve installed here. Check valve prevents backflow when pump stops.",
  pressure_gauge:"Read discharge pressure together with suction pressure and flow. A connected pressure transmitter can log trends and trigger high or low alarms in SCADA.",
  // Transmission Main
  main_pipe:     "Large-diameter transmission main (400–1200mm). Designed for low velocity (<1.5 m/s) to minimise head loss. Typically ductile iron or prestressed concrete.",
  air_valve:     "Air/vacuum relief valve at high points. Releases trapped air during filling and admits air during draining to prevent vacuum collapse.",
  blowoff:       "A blow-off near a low point helps drain or flush the main. Use an approved discharge location, maintain an air gap, control erosion and dechlorinate as required. Never connect directly to a sewer.",
  isolation:     "Gate or butterfly valve for system isolation. Operated during main breaks, planned maintenance, or pressure zone adjustments. Valve exercise program keeps them operational.",
  // Storage
  inlet_pipe:    "Fill pipe from transmission main. Altitude valve controls filling — closes when tank is full to prevent overflow.",
  altitude_valve:"Automatically closes when tank reaches maximum level. Opens when system demand drops tank level. Prevents overflow and maintains system pressure.",
  overflow:      "The emergency overflow routes excess water to a safe location. Investigate any overflow promptly. Compare actual level, level signal and fill controls before assigning a cause.",
  tank_body:     "Inspect the structure, coating, vents and hatches on the site schedule. Clean as needed and follow disinfection and return-to-service procedures.",
  level_sensor:  "Continuous level monitoring via pressure transducer or ultrasonic sensor. Level data used for pump control and demand forecasting.",
  // Pressure Zone / PRV
  prv_body:      "Pressure-Reducing Valve (PRV) body. Reduces upstream pressure to a set downstream pressure. Spring-loaded diaphragm responds to downstream pressure changes.",
  prv_bypass:    "Bypass valve allows flow when PRV is being serviced. Must be operated carefully — bypass flow is unregulated and can cause pressure surges.",
  zone_meter:    "Flow meter at zone boundary measures water entering the pressure zone. Used for water balance calculations and leak detection (night flow analysis).",
  booster_pump:  "A booster pump adds head for high-elevation areas. Pressure controls may start, stop or vary pump speed. Verify standby capacity against the approved design.",
  // Distribution Main
  gate_valve:    "A gate valve isolates a main. Operate fully open or fully closed and follow the utility’s exercise schedule. Rapid operation can cause surges.",
  hydrant:       "Fire hydrant provides emergency water supply for firefighting. Also used for flushing and pressure testing. Dry-barrel design prevents freezing in cold climates.",
  tee:           "Tee fitting connects branch mains to the distribution grid. Looped connections at tees provide redundancy — water can reach any point from two directions.",
  curb_box:      "Curb stop access box at property line. Allows utility to shut off service to individual properties without entering the building.",
  // Cross-Connection
  rpz_body:      "Reduced Pressure Zone (RPZ) assembly: two independently operating check valves with a differential pressure relief valve between them. Provides protection against both backpressure and backsiphonage.",
  check1:        "First check valve: spring-loaded to create the required pressure drop into the reduced-pressure zone. Verify the required differential against the assembly certification and current test procedure; it must close tightly when forward flow stops or downstream pressure approaches supply pressure.",
  relief_valve:  "The relief valve opens when the difference between inlet and zone pressure falls to its specified threshold. Keep the outlet unobstructed and provide adequate drainage through an approved air gap. Never cap a leaking port.",
  check2:        "The second check isolates the reduced-pressure zone from backpressure on the customer side. Leakage can raise zone pressure and open the relief valve. A qualified test identifies the fault.",
  air_gap:       "An air gap separates an outlet from the flood-level rim below it. Maintain the required clearance and keep it unobstructed. A drain air gap protects the relief outlet from drain backup.",
  // Service Connection
  corp_stop:     "Corporation stop (corp stop) is the valve at the tap on the distribution main. Installed under pressure using a tapping machine. Check local utility ownership and operating rules.",
  service_line:  "The service line carries water from the main to the building. Check both sides of the curb stop for lead and verify the local ownership boundary before replacement.",
  curb_stop:     "The curb stop is usually near the property line and reserved for utility use. Locate the separate building shutoff for customer use.",
  meter:         "Water meter measures consumption in cubic metres. Smart meters enable remote reading and continuous monitoring for leak detection (abnormal night flow).",
  meter_pit:     "Meter pit or vault protects the meter from freezing and physical damage. Must be accessible for reading and maintenance.",
};
