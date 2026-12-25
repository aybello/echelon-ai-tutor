import { municipalParts } from "./municipalLessons";
import type { UnitId } from "./processLab";
// Model pins, accessible text, static sections and tutor share this order.
export const parts: Record<UnitId, [string, string, string][]> = {
  ...municipalParts,
  screens: [
    [
      "Bar screen",
      "Spaced bars intercept wipes and rags while allowing most water and sand through.",
      "Compare upstream and downstream levels at a similar flow. Increasing head loss can indicate blockage.",
    ],
    [
      "Rake and conveyor",
      "The comb lifts debris off the bars. A cross conveyor carries the screenings to a separate disposal stream.",
      "Check cycle alarms and screenings discharge. Keep clear of moving parts.",
    ],
    [
      "Vortex paddle",
      "Controlled circulation helps separate dense mineral grit from lighter organic matter.",
      "Check for grit downstream and excessive organic material in the removed grit.",
    ],
    [
      "Grit hopper",
      "Sand and gravel collect low in the chamber for removal, separately from primary sludge.",
      "Compare grit removal volume with incoming flow and the usual trend after wet weather.",
    ],
  ],
  primary: [
    [
      "Centre feedwell",
      "The feedwell slows incoming screened wastewater and spreads it across the tank.",
      "Check for uneven flow or jets that could disturb settled solids.",
    ],
    [
      "Primary sludge",
      "Dense solids settle. The rotating scraper moves them toward the central hopper for withdrawal.",
      "Track the depth of settled sludge and the solids content of the sludge drawn off.",
    ],
    [
      "Scum baffle",
      "The baffle holds back floating grease before the overflow weir. A skimmer sweeps the surface.",
      "Check for scum passing the baffle or accumulating faster than the collector can remove it.",
    ],
    [
      "Collector drive",
      "The drive turns the scraper and surface skimmer. The skimmer carries floating material to a collection point.",
      "Verify skimmer motion and scum removal from a safe observation point.",
    ],
  ],
  aeration: [
    [
      "Air blower",
      "Blowers feed air through separate headers to the diffuser grids in this example.",
      "Compare airflow, discharge pressure and blower status. A running motor alone does not confirm air delivery.",
    ],
    [
      "Fine bubble diffusers",
      "Air passes through perforated membranes. Small bubbles provide surface area for oxygen transfer.",
      "Compare bubble patterns across the grid and review air pressure for signs of fouling.",
    ],
    [
      "Mixed liquor",
      "Aeration supplies oxygen and mixing for the suspended biomass that consumes organic matter.",
      "Compare dissolved oxygen and solids measurements with the recent load and the plant’s operating targets.",
    ],
    [
      "Dissolved oxygen probe",
      "An immersed probe measures oxygen dissolved in water. Visible bubbles alone cannot tell you that concentration.",
      "Check probe condition and compare the reading with an independent measurement before responding.",
    ],
  ],
  secondary: [
    [
      "Centre feedwell",
      "Mixed liquor enters here from aeration. Slowing and distributing the flow helps flocs settle.",
      "Check for strong currents. A hydraulic surge can carry flocs toward the weir.",
    ],
    [
      "Sludge blanket",
      "Settled flocs form a blanket. Return sludge goes to aeration and excess sludge leaves for solids treatment.",
      "Track blanket depth alongside settling tests, return flow and solids loading. Flow alone cannot predict blanket depth.",
    ],
    [
      "Perimeter weir",
      "Clarified effluent spills over the weir and enters a channel leading to disinfection.",
      "Look for uneven overflow and solids escaping to the channel. Check effluent suspended solids.",
    ],
    [
      "Collector drive",
      "The drive turns the submerged arms. Blades move settled solids toward the centre for withdrawal.",
      "Compare drive torque with normal readings. Rising torque may indicate solids buildup or a mechanical obstruction.",
    ],
  ],
  uv: [
    [
      "UV lamps and sleeves",
      "Quartz sleeves keep water off the lamps while transmitting UV light. Violet marks their location here. UV itself is invisible.",
      "Check lamp status and water UV transmittance. Particles can shield microbes even when lamps are on.",
    ],
    [
      "Sleeve wiper",
      "A carriage slides cleaning rings along the quartz sleeves to remove surface deposits.",
      "Compare cleaning cycles and intensity trends. Fouling can reduce delivered UV light.",
    ],
    [
      "UV intensity sensor",
      "The sensor reads light at one location in the bank. It cannot establish the delivered dose by itself.",
      "Review sensor condition, flow, lamp status and UV transmittance against the validated operating limits.",
    ],
    [
      "Bank hoist",
      "The hoist lifts removable lamp banks for service. The banks stay submerged during normal operation.",
      "Follow approved isolation, UV protection and lifting procedures before maintenance.",
    ],
  ],
  outfall: [
    [
      "Effluent flow meter",
      "A full-pipe meter measures treated discharge. The transmitter displays flow and can totalize the volume.",
      "Check the instrument status and verify that the meter pipe remains full before relying on readings.",
    ],
    [
      "Final effluent sampler",
      "A sampling line draws treated water before dilution by the receiving stream. The permit defines the required location and method.",
      "Confirm sample timing, preservation and required test methods. A composite sample is not appropriate for every test.",
    ],
    [
      "Discharge pipe",
      "The outlet conveys disinfected effluent to the receiving water. Disinfection and solids removal happen upstream.",
      "Check for visible blockages and signs of backwater from a safe location. Clear appearance alone cannot establish compliance.",
    ],
    [
      "Rock apron",
      "Rock protects the streambed from concentrated discharge energy and helps limit erosion.",
      "Inspect for displaced rock and scour, especially after high flows. Follow site reporting procedures for unusual conditions.",
    ],
  ],
  digester: [
    [
      "Sludge feed",
      "Primary sludge and excess activated sludge enter the solids treatment process. Thickening often comes first.",
      "Review the mass of volatile solids fed each day. Equal volumes can have different organic loads.",
    ],
    [
      "Anaerobic digestion",
      "Without oxygen, microbes convert a portion of the organic solids into biogas. Stabilized solids remain.",
      "Review temperature, pH, alkalinity and volatile acid trends together when checking stability.",
    ],
    [
      "Gas collection",
      "Biogas rises to the covered headspace and leaves through the gas line. It can contain methane and hydrogen sulphide.",
      "Use approved gas monitoring and site safety procedures. The cutaway is illustrative. The vessel stays sealed in service.",
    ],
    [
      "Recirculation pump",
      "The pump draws sludge from low in the tank and returns it through a mixing jet.",
      "Compare pump status with actual flow. Mixing helps distribute heat and feed throughout the digester.",
    ],
  ],
  intake: [
    [
      "Intake screen",
      "Rows of bars hold back large debris while smaller particles pass between them.",
      "Watch the upstream water level relative to the downstream level at similar flow.",
    ],
    [
      "Mechanical rake",
      "The comb lifts debris from the upstream face toward a collection chute.",
      "Review cleaning cycles if head loss remains high after the rake runs.",
    ],
    [
      "Level sensors",
      "The difference between the two water levels indicates loss of head across the screen.",
      "Compare the sensor readings with independent level observations.",
    ],
    [
      "Raw water pump",
      "Water enters through a submerged bell. An impeller adds energy to lift it toward treatment.",
      "Check submergence, discharge flow and unexpected vibration.",
    ],
  ],
  rapid: [
    [
      "Coagulant feed",
      "The metering pump delivers coagulant from a day tank.",
      "Compare the calibrated feed with raw water flow and the target dose.",
    ],
    [
      "Injection point",
      "Coagulant enters turbulent water to destabilize suspended particles.",
      "Review raw water pH and alkalinity when jar tests show poor coagulation.",
    ],
    [
      "Rapid mixer",
      "Pitched blades circulate water through the injection zone.",
      "Check mixer status and current against normal readings.",
    ],
    [
      "Baffle plate",
      "Fixed vanes interrupt swirling so chemical disperses through the tank.",
      "Look for unusual vortexing or areas with poor circulation.",
    ],
  ],
  floc: [
    [
      "First paddle",
      "Slow mixing brings destabilized particles together into small flocs.",
      "Look for small clumps appearing after coagulation.",
    ],
    [
      "Baffle opening",
      "Alternating openings direct flow through all three cells.",
      "Look for bypass flow that could shorten mixing time.",
    ],
    [
      "Variable-speed drive",
      "The drive turns a shaft and paddles. Mixing is gentler in each successive cell.",
      "Compare actual speed with the intended setting for each cell.",
    ],
    [
      "Final floc",
      "Larger, fragile flocs move toward sedimentation.",
      "If flocs break apart, compare mixing intensity and conditions at the outlet.",
    ],
  ],
  settling: [
    [
      "Centre feedwell",
      "Water enters from flocculation. The feedwell spreads it gently to avoid breaking the flocs.",
      "Check for currents or broken flocs near the inlet.",
    ],
    [
      "Settled floc",
      "Flocs collect on the bottom. Scrapers move these residuals toward a hopper for removal.",
      "Compare sludge depth and withdrawal records. Buildup can reduce the usable settling volume.",
    ],
    [
      "Overflow channel",
      "Settled water crosses the perimeter weir and heads to the filters.",
      "Compare settled water turbidity and filter run times. More suspended particles can shorten a filter run.",
    ],
    [
      "Scraper drive",
      "The slow drive rotates the collection arms beneath the water.",
      "Check rotation and compare motor load with the normal trend.",
    ],
  ],
  filters: [
    [
      "Settled water",
      "Water above the bed can still carry fine suspended particles.",
      "Compare settled water turbidity with this filter’s outlet trend.",
    ],
    [
      "Anthracite and sand",
      "Coarser anthracite above finer sand captures particles through the depth of the bed.",
      "Review head loss and filtrate turbidity together. Either can limit a filter run.",
    ],
    [
      "Underdrain",
      "Below the supporting gravel, the underdrain collects filtrate and distributes water during backwash.",
      "Check for uneven bed expansion during a scheduled wash.",
    ],
    [
      "Head loss gauge",
      "Pressure taps above and below the bed help measure loss of hydraulic head.",
      "Compare at a similar flow rate. Check a surprising result against the instrument and tap condition.",
    ],
  ],
  contact: [
    [
      "Chlorine feed",
      "The feed pump delivers disinfectant near the inlet so it can mix and react.",
      "Compare actual feed and flow with the expected dose. Demand affects the residual.",
    ],
    [
      "Baffle turn",
      "The wall openings route water through successive lanes to limit short-circuiting.",
      "Inspect for damaged baffles or bypasses that could shorten contact.",
    ],
    [
      "Contact basin",
      "Volume divided by flow gives nominal time. Actual transit times vary within the basin.",
      "Use validated effective contact time for disinfection credit. The animation is illustrative.",
    ],
    [
      "Residual analyzer",
      "An outlet sample indicates the disinfectant remaining after contact.",
      "Verify an unexpected result with an independent residual test and review sample flow.",
    ],
  ],
  tower: [
    [
      "Common riser",
      "Water flows up during filling and down when demand exceeds incoming supply.",
      "Compare tank level changes with inlet flow and network demand.",
    ],
    [
      "Water level",
      "The elevation of the stored water helps maintain pressure below the tank.",
      "Compare level and pressure trends. Friction and elevation affect pressure at distant points.",
    ],
    [
      "Overflow",
      "The overflow provides a path for excess water if the normal fill control fails.",
      "Check for unexpected discharge and inspect the outlet protection and air gap.",
    ],
    [
      "Network gauge",
      "A pressure sensor tracks the distribution main as customer demand changes.",
      "Compare readings at multiple points to distinguish a local restriction from a system-wide drop.",
    ],
  ],
  pump: [
    [
      "Wet well",
      "Gravity flow enters from the left. The wet well buffers the difference between incoming flow and pump output.",
      "Compare the level trend with the pump run history. A rising level alone cannot tell you what failed.",
    ],
    [
      "Duty and standby pumps",
      "The running pump lifts wastewater through its discharge riser. The second pump is available as a standby.",
      "Compare run indication with measured discharge and drawdown. A running motor alone does not confirm useful flow.",
    ],
    [
      "Check valves",
      "Each pump has a check valve below the common header. The valve limits reverse flow through an idle pump.",
      "Watch for reverse flow after a stop. A check valve does not provide safe isolation for maintenance.",
    ],
    [
      "Level control",
      "A level transmitter feeds the controller. A separate high-level float provides an additional alarm signal.",
      "Compare indicated level with an independent reading from a safe location. Treat wet wells as confined spaces.",
    ],
  ],
  collection: [
    [
      "Service lateral",
      "A smaller pipe carries wastewater from the property to the public sewer. The angled junction directs it downstream.",
      "A backup at one property can point to a lateral blockage. Check for other affected properties before narrowing the search.",
    ],
    [
      "Gravity sewer",
      "The invert is the inside bottom of the pipe. Its slope provides the fall for gravity flow. Air occupies the space above the water.",
      "Compare upstream and downstream levels. A high upstream level can indicate a restriction, high flow or downstream surcharge.",
    ],
    [
      "Channel and bench",
      "The low channel guides wastewater through the manhole. The bench slopes toward it so solids are less likely to collect.",
      "Look for sediment and damage using approved remote inspection. A manhole is a confined space.",
    ],
    [
      "Manhole cover",
      "A fitted cover protects the opening. Runoff entering through openings or a damaged frame adds inflow during rain.",
      "Compare rain timing with flow records. Rapid peaks suggest direct inflow, while longer increases may reflect infiltration.",
    ],
  ],
  distribution: [
    [
      "Water main",
      "The main stays full under pressure. The moving markers show one example of flow toward customers.",
      "Compare pressure readings at similar elevations and demands. Water can move in another direction in a looped system.",
    ],
    [
      "Isolation valve",
      "The gate sits above the flow path when open. Closing selected valves can isolate a section for repairs.",
      "Verify the valve map, affected customers and isolation plan. A closed position alone cannot prove a tight seal.",
    ],
    [
      "Dry-barrel hydrant",
      "The closed valve at the base holds back water pressure. The barrel above it drains after use to reduce freezing risk.",
      "Confirm drainage under the approved inspection procedure. Trapped water can freeze and damage the barrel.",
    ],
    [
      "Service meter",
      "A smaller service pipe supplies the property. The meter records water volume passing through that connection.",
      "Check the units and elapsed time before calculating demand. Flow during a known no-use period can suggest leakage.",
    ],
  ],
  laboratory: [
    [
      "Grab sample",
      "A grab sample represents a particular place and time. Separate portions allow each test to use its own preparation.",
      "Confirm the sample point, time and approved containers. Record the collection time and follow each method’s holding requirements.",
    ],
    [
      "Turbidimeter",
      "Particles scatter the incident light. This detector observes the sample at a right angle to the light beam.",
      "Check the instrument with the prescribed standard. Bubbles, scratches and fingerprints on the vial can distort the reading.",
    ],
    [
      "pH electrode",
      "The immersed electrode responds to hydrogen ion activity. A magnetic stir bar mixes the sample below the sensing bulb.",
      "Verify calibration with suitable fresh buffers that bracket the expected pH. Check temperature and wait for a stable reading.",
    ],
    [
      "Chlorine colorimeter",
      "DPD reagent produces pink colour in the presence of chlorine. The detector measures transmitted light through the sample.",
      "Use the correct free or total chlorine method, blank the instrument and follow the specified reading time. Test promptly.",
    ],
  ],
};
