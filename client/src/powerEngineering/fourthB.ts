/**
 * Fourth Class, Part B. Topic scope follows the November 2022 SOPEEC syllabus
 * https://www.sopeec.org/media/b34fhmra/syllabusfourthclass.pdf
 * Refrigeration safety is included for study without a claim about exam coverage.
 * Refrigeration examples use illustrative state values, not a property database.
 * Calculations include supporting practice. They establish no operating limits.
 */
type Topic = `B${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12}`;

interface TopicNote {
  code: Topic;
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

export const fourthBNotes: readonly TopicNote[] = [
  {
    code: "B1",
    title: "Lubrication and bearings",
    goal: "Relate bearing load and speed to the lubricant film, then interpret changes in friction, temperature and wear.",
    facts: [
      "Lubricant reduces wear, carries away heat and can protect metal from corrosion. Oil flows and carries heat readily. Grease holds oil in a thickener and can stay near a bearing where circulating oil would be difficult to retain.",
      "Viscosity describes resistance to flow. Oil generally thins as it warms. A higher viscosity index indicates less change in viscosity with temperature. Water, dirt and incompatible additives can undermine an otherwise suitable lubricant.",
      "In a full fluid film, pressure in the lubricant separates the surfaces. In boundary lubrication, surface films protect points where microscopic peaks can touch. Many plain bearings pass through this condition at low speed.",
      "A rotating journal can draw oil into a converging gap in a sleeve bearing. A ring can lift oil from a sump. A forced system uses a pump, often with a cooler and filter, to supply the bearings.",
      "Ball and roller bearings carry load through rolling contacts. Radial load acts across the shaft and thrust acts along it. A bearing’s geometry determines which loads it can carry.",
      "Contamination can pit a raceway. Poor alignment can concentrate a load at one edge. Excess grease can churn and generate heat. Maintenance records should tie the product, quantity and inspection findings to the correct bearing.",
    ],
    example:
      "A fan’s bearing temperature rises after lubrication while speed and load stay steady. Churning from excess grease is plausible. Comparing the recorded quantity, lubricant grade and earlier vibration trend helps separate a lubrication issue from developing mechanical damage.",
    mistake:
      "A warm bearing can result from either too little lubricant or excessive drag. Temperature on its own cannot distinguish them.",
  },
  {
    code: "B2",
    title: "Pumps and compressors",
    goal: "Trace the path from suction to discharge and explain how machine design affects flow, pressure and maintenance.",
    facts: [
      "A centrifugal pump impeller adds energy to liquid. The casing converts part of its velocity into pressure. At a fixed speed the operating flow depends on the intersection of the pump and system head curves.",
      "A conventional centrifugal pump needs liquid in its casing to develop head. Gas can interrupt priming. Cavitation occurs when local pressure drops below vapour pressure and the resulting bubbles collapse as pressure recovers.",
      "Reciprocating, gear, screw and diaphragm pumps move trapped volumes. Internal leakage reduces delivery. A blocked discharge can cause a rapid pressure rise, which makes effective overpressure protection essential.",
      "A coupling transmits torque between motor and pump. Angular and parallel misalignment can increase vibration and seal wear. Packing restricts flow around a shaft, while a mechanical seal uses closely fitted faces with a thin fluid film.",
      "Piston and rotary screw compressors reduce the volume occupied by gas. Centrifugal compressors increase gas velocity and recover pressure in a diffuser. Intercooling reduces the work needed by the next stage.",
      "A receiver buffers demand. A separator removes entrained liquid. Capacity control may use unloading, inlet control or speed change. Comparable load, temperature, pressure and vibration records help reveal a deteriorating valve, cooler or bearing.",
    ],
    example:
      "A water pump develops 25 m of head. A denser liquid at twice the water density would require twice the pressure rise for that same head. At unchanged flow the ideal hydraulic power would also double, even if the head reading stayed at 25 m.",
    mistake:
      "Head measures energy per unit weight. Treating metres of head as a fixed pressure regardless of fluid density can lead to a serious power estimate error.",
  },
  {
    code: "B3",
    title: "Boiler safety devices",
    goal: "Distinguish normal control, protective shutdown and pressure relief on a boiler drawing or sequence chart.",
    facts: [
      "An operating control adjusts firing to meet steam pressure or hot water temperature demand. An independent limit can interrupt firing when a protected condition is reached. A relief device provides a separate path for excessive pressure.",
      "A spring-loaded safety valve opens when fluid force overcomes the closing force. A rupture disc opens by bursting. Combined temperature and pressure relief devices respond to either condition in their intended service.",
      "Set pressure describes when a valve begins its specified opening action. Rated capacity describes how much it can discharge under stated conditions. Equipment classification and the applicable code govern selection, testing and repairs.",
      "A gauge glass shows a communicating water level. A float follows the surface. A conductivity probe senses contact with conductive water. A low-water fuel cutoff protects against overheating exposed heating surfaces, separately from routine feedwater regulation.",
      "Burner management checks permissives and supervises flame. A sequence chart shows when each condition is expected. A request to fire and proven flame are separate signals. Flame rods detect an electrical effect in the flame, while optical sensors respond to radiation.",
      "A steam pressure gauge, a hot water temperature indicator and safety devices serve different purposes. Instrument readings, alarm histories and authorized functional checks provide distinct evidence about their condition.",
    ],
    example:
      "A sequence chart shows a firing request throughout a shaded interval. The flame proof trace drops out midway, followed by loss of the fuel valve command. The request records demand. The other two traces show the safeguard responding to lost proof.",
    mistake:
      "A normal pressure reading cannot establish that a relief device has adequate capacity or that a low-water cutoff works. Safety devices require their own prescribed checks.",
  },
  {
    code: "B4",
    title: "Boiler plant operation and shift duties",
    goal: "Use operating records to recognize abnormal trends and explain the hazards associated with changing a plant’s operating state.",
    facts: [
      "A major outage can change the condition of controls, guards, piping and utilities. Work completion records, inspection results, isolation status and the availability of feedwater, circulation, air and fuel systems form part of the readiness review.",
      "Heavy shells and thinner tubes change temperature at different rates. Uneven warming or cooling creates differential expansion. In hot water service poor circulation can produce local hot spots even when the average supply temperature appears reasonable.",
      "Connecting a steam boiler to a common header changes the pressure boundary. Pressure differences can cause sudden flow. Condensate in connecting lines adds a water hammer hazard. Non-return devices limit reverse flow.",
      "A routine log is most useful when it places water level, pressure, firing rate, feedwater flow and flue gas temperature beside the load and time. Separate instrument readings from conclusions and identify outstanding defects at handover.",
      "Shutdown removes heat input, but residual heat, pressure, chemical hazards and stored mechanical energy can remain. An extended lay-up also needs corrosion protection. The appropriate method depends on outage length, freezing risk and monitoring arrangements.",
      "Loss of water indication, a fuel leak or a suspected pressure boundary failure requires the site emergency response. Equipment-specific procedures govern operating changes, emergency actions and authorization to return to service.",
    ],
    example:
      "At the same steam production and similar excess air, stack temperature has risen from 185 °C to 218 °C over a month. The 33 °C rise suggests less heat reaching the water. Deposit history and instrument checks help distinguish fouling from measurement error.",
    mistake:
      "Comparing a full-load reading with a low-load reading can hide or exaggerate a developing problem. Match operating conditions and preserve the time sequence.",
  },
  {
    code: "B5",
    title: "Maintenance, rigging and inspection",
    goal: "Interpret dimensions, recognize what controls a lifting component’s rating and connect boiler inspection findings to repair records.",
    facts: [
      "A steel rule locates broad dimensions. Vernier and micrometer scales resolve smaller changes. Zero error shifts every reading. A thread gauge identifies pitch, while diameter and thread form also matter when matching a fastener.",
      "A file removes small amounts of material, a tap forms an internal thread and a die forms an external thread. Grinding and drilling create rotating and flying-particle hazards. Guards, work support and tool ratings are part of the task assessment.",
      "A scaffold, ladder and lifting attachment each have a defined use and rating. A sling’s working load limit depends on the marked configuration. Angles, unequal load sharing, sharp edges, damage and the centre of gravity can change the forces considerably.",
      "In a firetube boiler, staining at a tube end may reflect a tube-to-tubesheet joint leak. Tube wall thinning can occur elsewhere. In cast iron units, section joints are additional potential leakage paths.",
      "Mechanical cleaning can expose a surface hidden by deposits. Chemical treatment must suit the deposit and base material. Internal inspection requires controlled isolation and entry conditions. Pressure boundary repairs require qualified personnel and traceable records.",
      "Dry lay-up excludes moisture. Wet lay-up limits corrosion with controlled water chemistry and exclusion of oxygen. Freezing exposure and the ability to monitor conditions affect the choice.",
    ],
    example:
      "A micrometer closes with a positive reading of 0.03 mm on a zero reference. It then reads 12.48 mm on a shaft. Subtracting the positive offset gives 12.45 mm. That corrected size can be compared with the drawing tolerance.",
    mistake:
      "The breaking strength of a rope is different from the working load limit of a complete lifting assembly. A classroom force calculation cannot authorize a lift.",
  },
  {
    code: "B6",
    title: "Water treatment and condensate quality",
    goal: "Identify which impurity each treatment removes and interpret changes in boiler, condensate and cooling water tests.",
    facts: [
      "Filters retain suspended solids. A sodium-cycle softener exchanges calcium and magnesium ions for sodium, reducing hardness while leaving dissolved ions in solution. A deaerator heats and distributes water to release dissolved gases.",
      "Scale adds thermal resistance and can raise tube metal temperature. Oxygen promotes localized pitting. Treatment programmes use chemical feed, blowdown and tests such as pH, alkalinity, conductivity, hardness and treatment residuals to manage different risks.",
      "Carbon dioxide can dissolve in condensate and lower its pH. A process leak can contaminate a return. Changes in conductivity, pH and corrosion products help identify which part of the system needs investigation.",
      "Cooling tower evaporation leaves most dissolved salts behind. Makeup replaces losses and blowdown limits concentration. Deposits, corrosion and biological growth can all reduce condenser performance.",
      "A closed heating or chilled water loop may gain oxygen and minerals through repeated makeup. Glycol concentration affects freeze protection. Inhibitor condition and pH give separate information about corrosion protection.",
      "A sacrificial anode corrodes preferentially to protect connected metal. A corrosion coupon records material loss over a known area and time. A representative, safely conditioned sample is essential for interpreting any water test.",
    ],
    example:
      "A softener outlet test shows almost no hardness, yet its conductivity remains near the incoming reading. Sodium ions have replaced most of the calcium and magnesium. The low hardness result and the remaining conductivity are consistent.",
    mistake:
      "Conductivity responds to many dissolved ions. It cannot on its own establish hardness, oxygen concentration or the correct chemical dose.",
  },
  {
    code: "B7",
    title: "Prime movers, turbines and engines",
    goal: "Follow energy through a turbine or piston engine, account for cooling losses and relate maintenance trends to useful output.",
    facts: [
      "A prime mover delivers mechanical work. A heat engine does so by converting part of a thermal energy supply. Expanding steam can move a piston through a stroke or turn a turbine continuously.",
      "In an impulse stage, stationary nozzles turn a pressure drop into jet velocity. A reaction stage also expands steam in the moving passages. A governor regulates speed or load. Shaft seals limit leakage and bearings depend on reliable lubrication.",
      "A surface condenser transfers exhaust heat to circulating water. Condensation maintains low exhaust pressure when non-condensable gases are removed. A cooling tower rejects heat mainly through evaporation. Airflow, wet-bulb temperature and icing affect its performance.",
      "In a gas turbine the compressor raises air pressure, combustion adds energy and expansion turns the turbine. Much of the turbine work drives the compressor. A regenerator heats compressed air with exhaust energy. A combined cycle uses exhaust heat to raise steam.",
      "Gas turbine maintenance tracks inlet filter pressure drop, compressor fouling, oil condition, vibration and exhaust temperature spread. Hot-section inspection looks for cracking, erosion and thermal damage. Service intervals depend on the manufacturer’s limits, operating hours and starts.",
      "A four-stroke piston engine completes intake, compression, power and exhaust in two crankshaft revolutions. A two-stroke design completes its cycle in one revolution. Spark ignition uses a spark, while a diesel relies on the heat of compression to ignite injected fuel.",
    ],
    example:
      "A gas turbine develops 18 MW internally. The air compressor absorbs 11 MW and auxiliaries take 0.4 MW. Net output is 6.6 MW. If compressor demand rises to 11.5 MW with other terms unchanged, output falls to 6.1 MW.",
    mistake:
      "The turbine section’s gross output includes the work that drives its own air compressor. Using the gross figure as exported power overstates plant performance.",
  },
  {
    code: "B8",
    title: "Lighting, water supply and drainage",
    goal: "Trace energy and water through a building and distinguish the devices that protect occupants and drinking water.",
    facts: [
      "Lumens measure light output. Watts measure electrical input. A more efficient light source can provide the same light with less electrical demand and less heat for the cooling system to remove.",
      "Occupancy and daylight controls reduce unnecessary operating hours. Emergency lighting has a separate life-safety purpose and a supply arrangement intended to maintain illumination when normal power fails.",
      "A water heater transfers energy to the domestic supply. A circulation return reduces waiting time at distant fixtures but adds pipe heat loss. A mixing device regulates delivery temperature. A relief device protects against abnormal conditions.",
      "Backsiphonage can occur when supply pressure falls. Backpressure can occur when a connected system rises above supply pressure. An air gap breaks the physical connection. Mechanical backflow protection depends on the hazard and applicable plumbing rules.",
      "A fixture trap retains a water seal against drainage gases. Venting limits pressure changes that could disturb the seal. Storm drains carry runoff, which can transport oil or debris to receiving waters.",
    ],
    example:
      "An equipment room replaces 20 fixtures drawing 75 W each with 30 W fixtures of similar light output. The reduction is 20 × 45 = 900 W. During ten hours of use, the fixtures use 9 kWh less electricity, with less heat entering the room.",
    mistake:
      "A fixture trap protects against drainage gases. Drinking-water protection at a cross-connection requires a suitable backflow control.",
  },
  {
    code: "B9",
    title: "Refrigeration and refrigerant safety",
    goal: "Locate the heat transfers in a refrigeration cycle, read the correct property table and recognize the safeguards used around refrigerants.",
    facts: [
      "The evaporator absorbs heat as refrigerant vaporizes. The compressor raises vapour pressure. The condenser rejects heat to another medium. The expansion device lowers liquid pressure and a portion of the liquid flashes.",
      "A direct system cools the load at the evaporator. An indirect system chills a secondary fluid, such as a glycol solution. A thermostatic expansion valve regulates feed in response to evaporator outlet superheat. Capacity controls match compressor delivery to load.",
      "Use a pressure–temperature table for the identified refrigerant with the stated pressure reference. At a given pressure, blends with temperature glide use the dew temperature for vapour superheat and the bubble temperature for liquid subcooling.",
      "Condenser fouling or non-condensable gas can increase discharge pressure. Pressure cutouts, oil protection and flow interlocks address different hazards. Trends in temperature, pressure and compressor input help distinguish a load change from deteriorating performance.",
      "An absorption system uses an absorber, solution pump and heated generator to circulate refrigerant. In lithium bromide equipment water is the refrigerant and concentrated solution can crystallize. In an ammonia–water system ammonia is the refrigerant.",
      "Refrigerants differ in toxicity, flammability, oil compatibility and environmental impact. Ammonia (R-717) is toxic and can burn under some conditions. Older CFCs and HCFCs can damage the ozone layer. Odour is unreliable as a measure of exposure.",
      "CSA B52 and local rules govern machinery-room safeguards. Detection, ventilation, alarms and emergency plans serve distinct purposes. Leak response and servicing belong to trained personnel following the site plan. A space with a suspected release is unsafe to enter without proper authorization and protection.",
    ],
    example:
      "An illustrative evaporator receives refrigerant at 180 kJ/kg and releases it at 335 kJ/kg. Each kilogram absorbs 155 kJ. At 0.40 kg/s the evaporator removes 62 kW. A 16 kW compressor raises idealized condenser rejection to 78 kW.",
    mistake:
      "Using condenser heat rejection as cooling capacity includes compressor energy. Capacity is the heat removed at the evaporator.",
  },
  {
    code: "B10",
    title: "Air handling, ventilation and humidity",
    goal: "Use an air state and a fan curve to explain changes in comfort, airflow and coil behaviour.",
    facts: [
      "Dry-bulb temperature describes sensible temperature. Evaporation cools a wetted sensor toward the wet-bulb temperature. Dew point is the temperature at which cooling air at unchanged moisture content first produces saturation.",
      "Relative humidity compares vapour pressure with the saturation value at the same temperature. Heating unsaturated air without adding moisture reduces relative humidity. A steam humidifier adds vapour. An evaporative humidifier can also lower dry-bulb temperature.",
      "Wind and buoyancy drive natural ventilation. Fans drive mechanical ventilation. A filter captures particles according to its design. Outdoor air dilutes indoor contaminants when its quality is suitable. Local exhaust captures pollutants near a source.",
      "A fan’s available pressure and the resistance of the duct system determine operating flow. A loaded filter raises resistance. Fan speed, inlet conditions and damper position affect the comparison with an earlier reading.",
      "Dampers divide or regulate flow. Louvres protect openings. Diffusers spread supply air and entrain room air. Duct leakage can reduce air reaching distant spaces even when a central flow indication looks normal.",
      "Steam coils depend on condensate drainage and suitable venting. A low differential across a trap can leave water in the coil. Air stratification, poor circulation and cold outside air can create a freeze risk even when average leaving air temperature seems adequate.",
    ],
    example:
      "An air stream has a dew point of 12 °C. A dry coil surface at 16 °C can cool it without condensation. A surface at 8 °C lies below the dew point, so moisture can condense and the coil must also carry a latent load.",
    mistake:
      "A lower relative humidity after heating does not establish that water vapour left the air. Use humidity ratio or dew point to assess moisture removal at the same pressure.",
  },
  {
    code: "B11",
    title: "Heating and cooling systems",
    goal: "Compare steam, hydronic and air distribution, then separate building heat loss from ventilation load and recoverable heat.",
    facts: [
      "A steam radiator releases latent heat as steam condenses. A one-pipe system can carry steam and condensate in the same line. A two-pipe system provides a separate return. Vents remove air, while traps pass condensate and restrict live steam.",
      "A hydronic loop moves heat by circulating liquid. Direct return can give unequal circuit lengths. Reverse return tends to even out the lengths. Valve and coil resistance still affect how flow divides.",
      "The expansion tank accommodates volume change. Its connection is the point of nearly unchanged pressure as the circulator starts. With the pump drawing from that point, the pump pressure rise appears on the discharge side of the loop.",
      "A warm air furnace heats a moving air stream. Infrared heaters transfer a larger share directly to exposed surfaces. Electric resistance units convert electrical input to local heat. A central cooling plant distributes chilled water or air to multiple zones.",
      "Transmission depends on area, thermal conductance and temperature difference. Outdoor air adds sensible load and may also add latent load. Heat recovery plates, wheels and run-around coils can transfer energy between exhaust and incoming air streams.",
      "A room thermostat senses zone temperature. Humidity control responds to moisture. A variable-air-volume system can adjust fan speed to maintain duct static pressure as terminal dampers change the airflow demand.",
    ],
    example:
      "Two equal rooms have equal exterior walls but different outdoor airflow. At a 20 K indoor–outdoor difference, the second room takes an extra 0.10 m³/s of air. At 1.2 kg/m³ and 1.0 kJ/(kg·K), its extra sensible heating load is 2.4 kW.",
    mistake:
      "Wall heat loss alone omits outdoor air. Count the outdoor portion of supply flow separately from air already conditioned and recirculated.",
  },
  {
    code: "B12",
    title: "Steam in industrial plants",
    goal: "Identify the process that consumes heat and trace what happens to steam, condensate and product in different industries.",
    facts: [
      "Steam can heat a product through a metal wall or contact it directly. Indirect heating usually keeps the process stream separate. Direct injection adds condensed water to the process and can change product concentration.",
      "Refineries use heat for separation and steam for stripping volatile components. A heat transfer fluid loop carries energy from a heater to process users. Separators remove liquid from a gas stream before equipment that requires vapour service.",
      "Steam-assisted gravity drainage uses an injection well and a lower production well. Heating reduces bitumen viscosity so it can drain. Cyclic steam stimulation alternates injection, soaking and production through the same well.",
      "A sawmill can burn biomass residues to supply steam for a drying kiln. Heat reaches the circulating kiln air through coils. Water removed from the wood leaves with moist air, while condensate from the coils may be recovered separately.",
      "Food plants use heat to cook, concentrate or preserve products. A jacketed vessel keeps utility steam apart from food. Direct contact requires steam suitable for the process. In metal production, hot furnace gases can transfer energy to a waste heat boiler.",
    ],
    example:
      "A dryer receives 600 kg/h of steam in an indirect coil and returns 570 kg/h of condensate to the plant. The 30 kg/h difference could include flash vapour, losses or inventory change. It cannot be counted as the water removed from the product.",
    mistake:
      "Process moisture and utility condensate belong to separate material balances in an intact indirect exchanger. Trace the boundary before reconciling the flowmeters.",
  },
];

export const fourthBFormulas: readonly Formula[] = [
  {
    code: "B2",
    title: "Pump total head",
    formula: "H = Δp/(ρg) + Δz + (v₂² − v₁²)/(2g)",
    units:
      "Head H and elevation rise Δz in m, outlet minus inlet pressure Δp in Pa, density ρ in kg/m³, g in m/s² and velocities in m/s.",
    example:
      "Across equal-bore water pump connections, velocity heads cancel. With a 196,200 Pa rise, 1,000 kg/m³ water and 1 m elevation rise, H = 196,200 ÷ (1,000 × 9.81) + 1 = 21 m.",
    mistake:
      "Use a consistent reference for both pressures. Adding pipe losses again to a measured pump head can count them twice.",
  },
  {
    code: "B2",
    title: "System head between open tanks",
    formula: "H = Δz + hf",
    units:
      "Required head H, free-surface elevation difference Δz and friction and fitting losses hf in m of the pumped liquid.",
    example:
      "Two large vented tanks have a 9 m level difference. At a selected flow, pipe and fitting losses total 6 m. Required head at that flow is 15 m.",
    mistake:
      "Friction loss depends on flow. A single loss value cannot describe the entire system curve.",
  },
  {
    code: "B2",
    title: "Hydraulic power and pump efficiency",
    formula: "Ph = ρgqH / 1,000   ·   η = 100 × Ph / Pshaft",
    units:
      "Density ρ in kg/m³, g in m/s², flow q in m³/s, head H in m, powers in kW and efficiency η in %.",
    example:
      "Water at 1,000 kg/m³ flows at 0.020 m³/s through 30 m of head. Hydraulic power is 1,000 × 9.81 × 0.020 × 30 ÷ 1,000 = 5.886 kW. With 8 kW at the shaft, efficiency is 73.6%.",
    mistake:
      "Electrical power at the motor includes motor losses. Use shaft input for pump efficiency alone.",
  },
  {
    code: "B2",
    title: "Centrifugal speed relationships",
    formula: "r = N₂/N₁   ·   q₂/q₁ ≈ r   ·   H₂/H₁ ≈ r²   ·   P₂/P₁ ≈ r³",
    units:
      "Use matching speed, flow, head and shaft power units within each ratio. Assume the same impeller, liquid and similar efficiency at corresponding points.",
    example:
      "A speed ratio of 0.80 gives about 80% of the original flow, 64% of the head and 51.2% of the shaft power at corresponding points.",
    mistake:
      "A real system with substantial static head may move to a different point. Use the system curve to predict actual flow.",
  },
  {
    code: "B2",
    title: "Compressor pressure ratio",
    formula: "r = p(discharge, absolute) / p(suction, absolute)",
    units: "Both pressures in the same absolute units. The ratio is unitless.",
    example:
      "With 100 kPa atmospheric pressure, 50 kPa gauge suction and 500 kPa gauge discharge become 150 and 600 kPa absolute. The ratio is 600 ÷ 150 = 4.",
    mistake:
      "Dividing the two gauge readings gives 10, a misleading value because the zero reference has shifted.",
  },
  {
    code: "B3",
    title: "Reading a timing diagram",
    formula: "Δt = (end mark − start mark) × time per division",
    units:
      "Use the chart scale in seconds per division. Elapsed time Δt is in seconds.",
    example:
      "On an illustrative chart an indicator bar spans marks 3 through 8. At 2 s per division it covers (8 − 3) × 2 = 10 s. This illustrates the scale only.",
    mistake:
      "Count intervals between marks. A display example provides no timing requirement for a burner.",
  },
  {
    code: "B5",
    title: "Mass and weight from volume",
    formula: "m = ρV   ·   W = mg",
    units:
      "Volume V in m³, density ρ in kg/m³, mass m in kg, g in m/s² and weight W in N.",
    example:
      "A solid part occupies 0.015 m³ and has density 7,800 kg/m³. Its mass is 117 kg and its weight is 117 × 9.81 ≈ 1,148 N.",
    mistake:
      "The outer envelope of a hollow part overstates the material volume. Contents and attached items can add mass.",
  },
  {
    code: "B5",
    title: "Ideal two-leg sling forces",
    formula: "T = W / (2 sin θ)",
    units:
      "Tension T per leg and total weight W in kN. Angle θ is measured from horizontal. Assume a centred static load with identical legs.",
    example:
      "For a 6 kN weight and two legs at 30° above horizontal, each vertical component carries 3 kN. Each leg tension is 3 ÷ sin 30° = 6 kN.",
    mistake:
      "Using an angle measured from vertical in this sine formula changes the result. Actual lifting limits require the rated configuration, attachments and lift plan.",
  },
  {
    code: "B5",
    title: "Comparing tension with a marked limit",
    formula: "Utilization (%) = 100 × T / WLL",
    units:
      "Estimated leg tension T and applicable working load limit WLL in the same force units for the stated configuration.",
    example:
      "A study diagram gives 3 kN leg tension and a 5 kN limit for that leg in its stated hitch. The ratio is 100 × 3 ÷ 5 = 60%.",
    mistake:
      "A single component ratio leaves out the rest of the assembly, dynamic effects and actual load sharing. It cannot establish lift safety.",
  },
  {
    code: "B6",
    title: "Cooling water concentration cycles",
    formula: "C = c(circulating) / c(makeup)",
    units:
      "Concentrations of the same conserved dissolved constituent in matching units such as mg/L. Cycles C are unitless.",
    example:
      "Makeup contains 32 mg/L of a conservative tracer and circulating water contains 144 mg/L. The concentration ratio is 144 ÷ 32 = 4.5 cycles.",
    mistake:
      "A substance that reacts, deposits or enters with treatment chemicals can distort the ratio.",
  },
  {
    code: "B6",
    title: "Cooling tower blowdown balance",
    formula: "B = E / (C − 1)   ·   M = E + B",
    units:
      "Blowdown B, evaporation E and makeup M in m³/h. Assume steady state, negligible drift or leakage, and concentration cycles C above 1.",
    example:
      "With 9 m³/h evaporating at 4 cycles, blowdown is 9 ÷ (4 − 1) = 3 m³/h. Makeup is 12 m³/h. Blowdown is 3 ÷ 12 = 25% of makeup.",
    mistake:
      "The fraction changes if the denominator is evaporation. Drift and leaks also remove dissolved solids and alter this simplified balance.",
  },
  {
    code: "B6",
    title: "Softener service volume",
    formula: "V = 1,000 × C / ΔH   ·   t = V / q",
    units:
      "Available capacity C in kg as CaCO₃, hardness removed ΔH in mg/L as CaCO₃, volume V in m³, flow q in m³/h and time t in h.",
    example:
      "An available exchange capacity of 24 kg removes 160 mg/L of hardness. Estimated volume is 1,000 × 24 ÷ 160 = 150 m³. At 10 m³/h that represents 15 h.",
    mistake:
      "Capacity and hardness must use the same chemical basis. Actual breakthrough also depends on flow and resin condition.",
  },
  {
    code: "B7",
    title: "Cooling tower range and approach",
    formula: "Range = Thot − Tcold   ·   Approach = Tcold − Twb",
    units:
      "Hot inlet, cold outlet and entering air wet-bulb temperatures in °C. Differences in K or °C.",
    example:
      "With water entering at 35 °C and leaving at 27 °C, range is 8 K. At a 22 °C entering wet-bulb temperature, approach is 27 − 22 = 5 K.",
    mistake:
      "Subtracting the dry-bulb temperature gives the wrong reference for an evaporative cooling tower.",
  },
  {
    code: "B9",
    title: "Refrigerating effect and capacity",
    formula: "qe = hout − hin   ·   Qe = ṁ × qe",
    units:
      "Evaporator inlet and outlet enthalpies and refrigerating effect qe in kJ/kg, mass flow ṁ in kg/s and cooling capacity Qe in kW.",
    example:
      "With illustrative enthalpies of 190 and 350 kJ/kg the effect is 160 kJ/kg. At 0.30 kg/s, capacity is 0.30 × 160 = 48 kW.",
    mistake:
      "Use enthalpies across the evaporator. Compressor discharge enthalpy includes energy added after evaporation.",
  },
  {
    code: "B9",
    title: "Refrigerant flow and refrigeration tons",
    formula: "ṁ = Qe / qe   ·   TR = Qe / 3.517",
    units:
      "Cooling capacity Qe in kW, refrigerating effect qe in kJ/kg and mass flow ṁ in kg/s. One refrigeration ton (TR) is about 3.517 kW.",
    example:
      "A 70.34 kW load equals about 20 TR. With an illustrative effect of 140 kJ/kg, flow is 70.34 ÷ 140 ≈ 0.502 kg/s.",
    mistake:
      "A refrigeration ton is a rate of heat removal. It cannot be used as a mass of refrigerant.",
  },
  {
    code: "B9",
    title: "Coefficient of performance and heat rejection",
    formula: "COP = Qe / P   ·   Qc = Qe + P",
    units:
      "Cooling rate Qe, compressor power added P and condenser rejection Qc in kW. Assume a steady cycle with negligible other heat transfers. COP is unitless.",
    example:
      "A cycle removes 72 kW with 18 kW of compressor input. Cooling COP is 72 ÷ 18 = 4. Condenser rejection is 72 + 18 = 90 kW.",
    mistake:
      "A COP above one is possible because the system moves heat. Adding pump or fan input changes the boundary of the performance calculation.",
  },
  {
    code: "B9",
    title: "Superheat and subcooling",
    formula: "Superheat = Tvapour − Tdew   ·   Subcooling = Tbubble − Tliquid",
    units:
      "Use temperatures in °C from the correct refrigerant table at each local pressure. Differences are in K.",
    example:
      "At a vapour line the table gives 3 °C dew temperature and the line reads 10 °C, so superheat is 7 K. At the liquid line, 35 °C bubble temperature and a 30 °C reading give 5 K subcooling.",
    mistake:
      "The two lines can be at very different pressures. Match each measured temperature to the saturation condition at its own location.",
  },
  {
    code: "B10",
    title: "Air volume flow",
    formula: "q = Av",
    units:
      "Volume flow q in m³/s, free area A in m² and average velocity v normal to the area in m/s.",
    example:
      "A 0.60 m by 0.40 m duct has 0.24 m² area. At a mean speed of 5 m/s, the flow is 1.20 m³/s, or 1,200 L/s.",
    mistake:
      "The fastest point in a duct can differ from the average across the section.",
  },
  {
    code: "B10",
    title: "Static, velocity and total pressure",
    formula: "pv = ρv²/2   ·   pt = ps + pv",
    units:
      "At low air speeds, density ρ in kg/m³ and velocity v in m/s give pressure in Pa. Use the same reference for static ps and total pt.",
    example:
      "Air at 1.2 kg/m³ and 10 m/s has 60 Pa velocity pressure. With static pressure of −95 Pa relative to the room, total pressure is −95 + 60 = −35 Pa.",
    mistake:
      "Keep the sign on static pressure. Velocity pressure stays positive even on the fan inlet side.",
  },
  {
    code: "B10",
    title: "Duct pressure conversions",
    formula: "1 mm water column ≈ 9.807 Pa   ·   1 in water column ≈ 249.1 Pa",
    units:
      "Pressure difference in Pa or equivalent conventional water column in millimetres or inches.",
    example:
      "A 125 Pa drop is about 125 ÷ 9.807 = 12.75 mm of water or 125 ÷ 249.1 = 0.502 in of water.",
    mistake:
      "A water-column reading represents pressure difference. Use the water-column conversion even though air is flowing in the duct.",
  },
  {
    code: "B10",
    title: "Fan and system operating point",
    formula: "Δpfan(q) = Δpsystem(q)",
    units:
      "Compare matching pressure definitions in Pa at the same volume flow q in m³/s, speed and density.",
    example:
      "At 2 m³/s an illustrative fan delivers 500 Pa against a system demand of 300 Pa. At 3 m³/s both curves read 420 Pa. The operating point is 3 m³/s at 420 Pa.",
    mistake:
      "The maximum free-air flow and maximum pressure occur at different points. They cannot be claimed together.",
  },
  {
    code: "B10",
    title: "Relative humidity",
    formula: "RH = 100 × pv / psat(Tdry)",
    units:
      "Water vapour partial pressure pv and saturation pressure at the dry-bulb temperature in matching units. Relative humidity RH in %.",
    example:
      "At 20 °C the saturation pressure is about 2.34 kPa. A vapour partial pressure of 1.17 kPa gives 100 × 1.17 ÷ 2.34 = 50% relative humidity.",
    mistake:
      "A psychrometric chart needs the correct barometric pressure. The ratio of wet-bulb to dry-bulb temperature does not give relative humidity.",
  },
  {
    code: "B11",
    title: "Transmission through a wall",
    formula: "Q = UAΔT",
    units:
      "Heat transfer rate Q in W, overall heat transfer coefficient U in W/(m²·K), area A in m² and temperature difference ΔT in K.",
    example:
      "A 90 m² wall has U = 0.45 W/(m²·K). At 21 °C indoors and −9 °C outdoors, the loss is 0.45 × 90 × 30 = 1,215 W.",
    mistake:
      "If windows are calculated separately, subtract their area from the gross wall area.",
  },
  {
    code: "B11",
    title: "Sensible outdoor air load",
    formula: "Q = ρqcpΔT",
    units:
      "Air density ρ in kg/m³, outdoor airflow q in m³/s, specific heat cp in kJ/(kg·K) and temperature difference in K give kW.",
    example:
      "With 1.2 kg/m³ air, 0.50 m³/s outdoors, cp = 1.0 kJ/(kg·K) and a 25 K rise, heating demand is 1.2 × 0.50 × 1.0 × 25 = 15 kW.",
    mistake:
      "Infiltration adds outdoor airflow if it has not already been counted. Moisture addition or removal needs a separate latent term.",
  },
  {
    code: "B11",
    title: "Sensible heat recovery",
    formula: "ε = 100 × (Tsupply − Toutdoor) / (Texhaust − Toutdoor)",
    units:
      "Supply air leaving the recovery unit and both entering air temperatures in °C. For balanced heat capacity rates, sensible effectiveness ε is in %.",
    example:
      "Outdoor air enters at −5 °C and leaves at 13 °C. Exhaust enters at 20 °C. The supply gained 18 K of a possible 25 K, so effectiveness is 72%.",
    mistake:
      "Use the temperature leaving the recovery section before additional heating. A downstream coil would inflate the apparent recovery.",
  },
];
