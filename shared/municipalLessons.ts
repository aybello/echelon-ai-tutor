import type { MunicipalId } from "./municipality";

// The overview, tour and tutor read the same explanation and operator check.
type Lesson = [
  title: string,
  purpose: string,
  check: string,
  observation: string,
];
type Part = [name: string, purpose: string, observation: string];

export const municipalLessons: Record<MunicipalId, Lesson> = {
  highlift: [
    "High-lift pumping",
    "Treated water leaves the plant through pumps that add enough energy to overcome elevation and friction on the way to customers.",
    "Match pressure to flow",
    "A pump can develop pressure against a closed outlet while delivering no water. Compare the flow meter with both pump gauges.",
  ],
  transmission: [
    "Transmission mains",
    "A large pipe carries water between major supply points. Bends change the direction of flow and transfer forces to the pipe supports.",
    "Compare the same flow",
    "Friction losses grow as flow rises. Compare readings at similar flows and account for the elevation of each gauge.",
  ],
  reservoir: [
    "Elevated storage",
    "The tower stores water when supply exceeds demand. During peak use it can supply the difference as the water level falls.",
    "Read the level trend",
    "A falling level tells you water is leaving storage faster than it enters. Compare the timing with pump output and local demand.",
  ],
  zones: [
    "Pressure zones",
    "Low streets can see high pressure from a hilltop supply. A pressure reducing valve limits the pressure entering a lower zone.",
    "Check both sides",
    "A reducing valve needs enough inlet pressure to maintain its target. A falling outlet reading can have an upstream cause.",
  ],
  mains: [
    "Distribution mains",
    "Street mains feed hydrants and customer services. On a loop, water can approach a break from two directions.",
    "Trace both feeds",
    "Find the limits of the damaged section and the alternate route. In the model, watch which streets keep a supply when the break is isolated.",
  ],
  backflow: [
    "Cross-connection control",
    "A connection to a non-potable system can let flow reverse. This reduced pressure zone assembly uses two checks and a relief valve to protect the supply.",
    "Identify the driving pressure",
    "Backpressure can occur when the private system exceeds supply pressure. A drop below atmospheric pressure on the supply side can cause backsiphonage.",
  ],
  service: [
    "Service connections",
    "A small branch connects the street main to a building. Here the water passes a curb stop before reaching the indoor meter.",
    "Locate a pressure loss",
    "Compare nearby buildings at the same time. A problem confined to one property points toward its service or plumbing.",
  ],
  sources: [
    "Wastewater sources",
    "Homes and businesses produce wastewater. In a separate sanitary sewer, runoff and groundwater can also take up capacity intended for sewage.",
    "Compare rain and flow",
    "A fast spike suggests a direct path for runoff. A flow increase that persists after rain can reflect groundwater entering through defects.",
  ],
  lateral: [
    "House connections",
    "Wastewater leaves the building through a sloping lateral and enters the public sewer at an angled fitting called a wye.",
    "Trace the shared path",
    "If several properties back up together, find the first pipe they share. Compare upstream and downstream reports before assigning a cause.",
  ],
  gravity: [
    "Gravity sewers",
    "Wastewater normally runs downhill with air above the flow. A restriction can raise the upstream water level until the pipe runs full.",
    "Find the change in depth",
    "A rising level above a reach and a falling flow below it suggest a restriction between the two observation points.",
  ],
  manhole: [
    "Manholes and access",
    "An access chamber connects sewer reaches. A shaped channel through the base guides flow past the junction.",
    "Recognize confined spaces",
    "Use remote readings and inspection records. Hazardous gases and low oxygen can be present even without an odour. Entry requires authorized procedures.",
  ],
  lift: [
    "Lift station",
    "Wastewater collects in a wet well. Level controls call for pumps to lift it into the pressurized pipe that follows.",
    "Compare inflow with discharge",
    "When inflow exceeds total pump discharge, the wet well rises even with a pump running. Check both flow trends and the level signal.",
  ],
  force: [
    "Force main",
    "Pumps move wastewater under pressure across terrain where gravity flow would require a very deep sewer. Here it returns to gravity flow at a manhole.",
    "Track the operating point",
    "Compare discharge pressure and flow at the same pump speed and similar wet well levels. Higher pressure with lower flow can indicate added resistance.",
  ],
  overflow: [
    "Combined sewer control",
    "In this combined district, one sewer carries sewage and storm runoff. A weir diverts excess flow to temporary storage during wet weather.",
    "Trace the destination",
    "Flow over this weir enters a basin. Confirm the route and any outfall measurements before concluding that a discharge to the environment occurred.",
  ],
};

// The order within each unit matches the four numbered pins on its cutaway.
export const municipalParts: Record<MunicipalId, [Part, Part, Part, Part]> = {
  highlift: [
    [
      "Suction header",
      "This common inlet can supply several pumps with treated water. As more water moves through it, friction losses increase.",
      "A falling inlet pressure as another pump starts can reduce the pressure available at each impeller eye.",
    ],
    [
      "Impeller",
      "Water enters the centre of the spinning impeller. The vanes add energy as the water moves outward.",
      "If pressure at the eye falls too low, vapour bubbles can form and collapse. Noise and vibration warrant checking suction conditions.",
    ],
    [
      "Check valve",
      "Forward flow opens this valve. When the pump stops, the valve limits reverse flow from the pressurized main.",
      "Look for recorded reverse flow after shutdown. A check valve alone cannot provide safe maintenance isolation.",
    ],
    [
      "Discharge gauge",
      "This gauge reads pressure on the delivery side. Compare it with inlet pressure to estimate the pressure rise across the pump.",
      "Subtract inlet pressure from discharge pressure. Include elevation and velocity differences when calculating total pump head.",
    ],
  ],
  transmission: [
    [
      "Trunk main",
      "The trunk carries bulk flow to a supply point. Friction along the pipe uses up part of the available head.",
      "At the same flow, an increase in head loss can indicate a restriction. Compare with the normal trend for this reach.",
    ],
    [
      "Air valve",
      "Air can collect at a high point and reduce the space available for water. This valve releases trapped air.",
      "Review pressure and flow changes after a refill. A persistent loss of capacity can warrant checking for trapped air.",
    ],
    [
      "Isolation valve",
      "This valve separates sections of the trunk for maintenance. A partially closed valve adds resistance to flow.",
      "Compare valve status with pressure readings under demand. With little flow, even a restriction can show little pressure difference.",
    ],
    [
      "Thrust block",
      "At this bend, water pressure produces a net force on the fitting. The block spreads that load into supporting soil.",
      "Review construction records for excavation near the bearing surface. Loss of soil support can compromise restraint.",
    ],
  ],
  reservoir: [
    [
      "Riser",
      "This common pipe carries water up during filling and down during drawdown. Flow direction depends on the head difference.",
      "Compare the signed flow reading with the level trend and the meter’s convention for positive flow.",
    ],
    [
      "Stored water",
      "In a direct connection with no flow, the height of the water surface above the customer determines static pressure.",
      "Track how much water turns over each day. A small exchange can allow water to age and disinfectant residual to decline.",
    ],
    [
      "Overflow",
      "This separate outlet carries excess water away if the tank rises beyond its normal range.",
      "An overflow report warrants comparing the level signal, high-level alarm and pump stop history.",
    ],
    [
      "Roof vent",
      "Air leaves as the tank fills and enters as it empties. The protected opening helps keep debris and pests out.",
      "Review inspection records for ice, blockage or damaged screens. A blocked vent can allow a vacuum to develop during drawdown.",
    ],
  ],
  zones: [
    [
      "Upstream gauge",
      "The inlet gauge shows what pressure the supply can provide at the valve station.",
      "Check for an inlet drop during peak demand before attributing low outlet pressure to the valve.",
    ],
    [
      "Pressure reducing valve",
      "The valve changes its opening to maintain a lower downstream pressure within its operating range.",
      "If downstream pressure rises above target during light use, check for leakage across the seat or another supply path.",
    ],
    [
      "Pilot line",
      "The sensing line carries downstream pressure to the pilot, which controls the opening of the main valve.",
      "A restricted sensing line can delay the response. Compare the pilot signal with an independent downstream reading.",
    ],
    [
      "Downstream gauge",
      "This reading represents the outlet of the station. Higher streets in the zone have less available pressure at the same hydraulic grade.",
      "Compare outlet and remote readings at the same time. Allow for elevation and for friction while water is moving.",
    ],
  ],
  mains: [
    [
      "West isolation valve",
      "This valve marks one end of the damaged reach. The loop also connects the reach to a supply from the east.",
      "Trace the remaining connections on the map. One closed valve can leave the damaged pipe under pressure.",
    ],
    [
      "East isolation valve",
      "This valve marks the other end of the reach. Both paths matter when identifying which services lie inside the isolated section.",
      "Valve indicators alone cannot prove isolation. Follow the approved verification procedure before any work.",
    ],
    [
      "Hydrant",
      "A hydrant can draw a large flow from the street main. Higher flow increases friction losses along the supply route.",
      "Compare the static reading with pressure during a known flow at the same point. Record other demands occurring at the time.",
    ],
    [
      "Alternate feed",
      "The other side of the loop can supply streets beyond the damaged reach. The longer route may offer more resistance.",
      "Check pressures at distant services under demand. A connected route may still lack capacity for the required flow.",
    ],
  ],
  backflow: [
    [
      "First check",
      "The inlet check creates a pressure drop between the supply and the middle zone of this assembly.",
      "A smaller than expected pressure difference can cause relief discharge. Review the assembly test report.",
    ],
    [
      "Relief valve",
      "The valve opens if the pressure difference between the supply and the middle zone falls too low.",
      "Persistent discharge warrants qualified assessment. Keep the discharge path unobstructed.",
    ],
    [
      "Second check",
      "The outlet check limits reverse flow from the private system into the middle zone when downstream pressure rises.",
      "Compare the supply and private system pressures. A booster on the private side can produce backpressure.",
    ],
    [
      "Air gap",
      "Open space separates the relief outlet from the drain’s flood level. This prevents a backed-up drain from directly contacting the outlet.",
      "Look for evidence of flooding or an added hose bridging the gap. This gap protects the drain connection.",
    ],
  ],
  service: [
    [
      "Corporation stop",
      "This small valve sits at the tap where the individual service leaves the street main.",
      "Use the service record to distinguish the main tap from the separate shutoff near the property boundary.",
    ],
    [
      "Curb stop",
      "This accessible valve controls supply to the individual service. Its location and ownership depend on the local system.",
      "A partially closed stop can leave static pressure near normal while pressure falls sharply during use.",
    ],
    [
      "Service line",
      "This pipe carries water from the main to the building. In this layout, the buried section lies upstream of the indoor meter.",
      "Water lost before the meter can escape without increasing the meter total. Compare leak reports and the mapped meter location.",
    ],
    [
      "Water meter",
      "The meter totals the volume passing into the building. A pair of readings over a known time gives the average flow.",
      "An increasing total during a quiet period suggests a use or leak downstream. Check for scheduled equipment cycles too.",
    ],
  ],
  sources: [
    [
      "Domestic drain",
      "Water from sinks, showers and toilets enters the building drain. Household use often produces morning and evening peaks.",
      "Use comparable dry days to establish a baseline. Allow for travel time between homes and the downstream meter.",
    ],
    [
      "Industrial discharge",
      "A batch release from a business can change both flow and wastewater strength over a short period.",
      "Compare the timing of a repeat spike with production schedules, travel time and available sampling results.",
    ],
    [
      "Direct inflow",
      "This street drain carries runoff straight into a sanitary sewer during rain. In a combined system, a runoff connection can be intentional.",
      "Compare rainfall and flow timing. Confirm the connection using drainage plans and approved tracing results.",
    ],
    [
      "Groundwater infiltration",
      "When groundwater rises above a defective joint, water can seep through the opening into the sewer.",
      "Look for elevated overnight flows after surface runoff has stopped. Compare with groundwater levels and inspection footage.",
    ],
  ],
  lateral: [
    [
      "Fixture trap",
      "A bend retains water after the fixture drains. This water seal helps keep sewer gas out of the building.",
      "A long-unused fixture may lose its seal through evaporation. Treat any gas report under the applicable safety procedure.",
    ],
    [
      "Cleanout",
      "A capped access point lets qualified crews inspect or clear the building drain without dismantling the piping.",
      "Review the service drawing for access and flow direction. A backed-up drain can release sewage if opened.",
    ],
    [
      "Service lateral",
      "The sloping pipe carries discharge from this building to the main. A sag can hold water and collect solids.",
      "Check inspection footage for standing water after upstream use stops. Compare the level in the receiving main.",
    ],
    [
      "Wye connection",
      "This angled fitting directs the lateral flow into the downstream path of the public sewer.",
      "A projecting connection can catch debris in the main. Inspect the junction in the camera record when blockages recur.",
    ],
  ],
  gravity: [
    [
      "Upstream invert",
      "The invert is the lowest inside point of the pipe at a given section. Its elevation helps define the sewer slope.",
      "Subtract downstream invert elevation from upstream elevation and divide by horizontal distance. Use the same survey datum and units.",
    ],
    [
      "Gravity flow",
      "In normal operation the pipe runs partly full. Its slope, shape, roughness and water depth influence the flow it can carry.",
      "Depth alone does not tell you the flow during a backup. Compare depth with measured velocity.",
    ],
    [
      "Obstruction site",
      "An obstruction narrows the available passage. Wastewater can accumulate upstream even when the incoming flow is unchanged.",
      "Compare level trends on both sides and review inspection footage to locate a restriction before attributing it to a particular material.",
    ],
    [
      "Downstream channel",
      "The downstream channel receives flow that has passed the restriction. Less water may reach it while the upstream pipe fills.",
      "If levels rise on both sides, look farther downstream for a common cause such as a high receiving water level.",
    ],
  ],
  manhole: [
    [
      "Cover and frame",
      "The cover seats in a frame at street level. Runoff can enter through openings when water ponds above it.",
      "Compare surface flooding reports with rapid increases in sewer flow. Flag a displaced cover as a public hazard.",
    ],
    [
      "Riser sections",
      "Stacked sections connect the base to the surface. Their joints can admit groundwater if the seals deteriorate.",
      "Look for persistent seepage at joints in remote footage. A dry inspection may miss leaks that occur during high groundwater.",
    ],
    [
      "Benching",
      "The sloping surfaces beside the flow channel drain toward it as the water recedes.",
      "Look for persistent deposits on the bench in inspection images. Flat spots can retain solids after high flows.",
    ],
    [
      "Flow channel",
      "The shaped path at the base connects the incoming and outgoing inverts. A smooth transition limits turbulence and deposits.",
      "Review the channel alignment and condition at bends. Abrupt steps or protrusions can trap debris.",
    ],
  ],
  lift: [
    [
      "Inlet",
      "Gravity flow enters the wet well through this pipe. A high wet well can raise water levels in the incoming sewer.",
      "Compare the wet well level with the inlet elevation and upstream readings. Rising levels can extend beyond the station.",
    ],
    [
      "Level sensor",
      "The control system uses wet well level to call for a pump and then stop it after drawdown.",
      "If the trend stays flat while measured inflow exceeds discharge, compare it with an independent level indication.",
    ],
    [
      "Submersible pumps",
      "These pumps lift wastewater into a common force main. A second pump can increase output when inflow rises.",
      "Check actual discharge when both pumps run. Extra friction in the shared main can keep the total below twice the single-pump flow.",
    ],
    [
      "Discharge checks",
      "Each pump has a check valve to limit reverse flow from the pressurized discharge into the wet well.",
      "A sudden level rebound after a pump stops can indicate drainback. Compare with inlet flow and any recorded reverse flow.",
    ],
  ],
  force: [
    [
      "Pump discharge",
      "The pump adds head to lift wastewater and overcome friction. The discharge gauge and flow meter describe different parts of that duty.",
      "Compare paired readings for the same pump configuration. A high pressure reading alone cannot establish delivery.",
    ],
    [
      "Air valve",
      "Air and gas can accumulate near a high point. A wastewater air valve allows gas to escape and helps preserve flow capacity.",
      "Review maintenance and pressure trends. Wastewater gas can be hazardous, and the line can retain pressure after shutdown.",
    ],
    [
      "Pressure main",
      "This pipe normally runs full during pumping. Flow depends on the pump and the resistance of the entire discharge route.",
      "Review pressure traces around pump starts and stops. A sudden change in velocity can produce a short pressure surge.",
    ],
    [
      "Receiving manhole",
      "The force main empties into a gravity sewer here. Turbulence can release dissolved gases, including hydrogen sulfide.",
      "Review gas monitoring and corrosion records. Smell is unreliable for judging exposure to hydrogen sulfide.",
    ],
  ],
  overflow: [
    [
      "Combined inflow",
      "The same pipe carries sanitary wastewater and runoff from the street in this district. Rainfall can quickly increase the incoming flow.",
      "Compare this combined district with the separate sanitary catchment at the sources stop. Only the combined sewer is designed for runoff.",
    ],
    [
      "Interceptor",
      "The interceptor carries flow toward treatment. Its available capacity affects how much storm flow can continue downstream.",
      "Compare incoming flow, downstream level and interceptor flow. A downstream backup can reduce available capacity.",
    ],
    [
      "Overflow weir",
      "When water rises above this crest, excess flow spills toward storage if the basin can still receive it.",
      "Compare the water level with the crest elevation using a common datum. Check a downstream reading to confirm the flow path.",
    ],
    [
      "Storage basin",
      "The basin temporarily holds excess combined flow for later return to treatment when capacity is available.",
      "Estimate remaining storage from the level and the basin’s volume curve. A partly full basin offers less capacity for the next storm.",
    ],
  ],
};
