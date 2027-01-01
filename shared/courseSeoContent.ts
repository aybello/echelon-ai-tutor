import { US_STATE_COURSE_EXAMPLES } from "./usStateCourseExamples";

/**
 * Original public study examples. Keep these independent of the paid question
 * banks and avoid treating the numbers in a scenario as operating limits.
 * The WPI entries serve multiple jurisdictions with the same course key.
 */
export interface CourseSeoContent {
  focus: string;
  question: string;
  explanation: string;
  faqQuestion: string;
  faqAnswer: string;
}

const examples: Readonly<Record<string, CourseSeoContent>> = {
  // Ontario entry and specialty exams
  oit: {
    focus:
      "Follow water from the intake to the clearwell. At each step, identify what the operator measures and how to record it in a shift log.",
    question:
      "A raw water totalizer reads 12,410 m³ at 08:00 and 12,650 m³ at noon. What was the average flow?",
    explanation:
      "The totalizer advanced by 12,650 − 12,410 = 240 m³. Divide by the four hours between readings to get 60 m³/h.",
    faqQuestion: "How do I tell a totalizer from a flow rate on a diagram?",
    faqAnswer:
      "Read the unit beside the number. A totalizer records accumulated volume in m³. A rate includes time, such as m³/h or L/s.",
  },
  "oit-ww": {
    focus:
      "Trace the liquid and solids paths through a wastewater plant. Start with the equipment that protects pumps before the wastewater reaches a settling tank.",
    question:
      "Water rises upstream of a bar screen while the downstream level stays steady. What could explain the difference?",
    explanation:
      "Debris can block the openings. Water needs more head to pass through the remaining space, so the upstream level rises. Compare the level difference with the usual reading at a similar flow.",
    faqQuestion: "How do I distinguish screening from grit removal?",
    faqAnswer:
      "A screen catches objects such as rags that cannot pass through its openings. A grit chamber lets dense particles such as sand settle out of the flow.",
  },
  wqa: {
    focus:
      "Learn to trace a result from the sample label to the final report. Practise reading instrument checks, comparing duplicate results and spotting unit errors.",
    question:
      "Two duplicate results are 0.48 mg/L and 0.52 mg/L. What is their relative percent difference?",
    explanation:
      "The absolute difference is 0.04 mg/L and the mean is 0.50 mg/L. Divide the difference by the mean and multiply by 100 to get 8%. Compare that result with the method’s acceptance criteria.",
    faqQuestion: "Do closely matching duplicates prove the result is accurate?",
    faqAnswer:
      "Duplicates measure precision. A biased instrument can give nearly identical readings. A check against a reference of known value helps assess accuracy.",
  },
  "limited-surface-water": {
    focus:
      "Consider how a storm can change source water at a small intake. Compare raw and filtered water readings to work out which part of the process changed.",
    question:
      "After rain, raw water turbidity rises from 2 to 8 NTU while filtered water stays at 0.2 NTU. Which reading changed, and by how much?",
    explanation:
      "The raw reading rose by 6 NTU to four times its original value. The filtered reading was unchanged at those two sampling times. Two readings alone cannot establish continuous performance.",
    faqQuestion: "Is clear-looking filtered water enough to assess the system?",
    faqAnswer:
      "Appearance alone cannot establish water quality. Review the required monitoring results, equipment status and operating records for the specific system.",
  },

  // Ontario skilled trades
  "electrician-309a": {
    focus:
      "Work through the 28 tasks on the Red Seal Construction Electrician outline, from services and grounding to wiring, motor controls and signalling. Practise reading a circuit, naming the fault that fits the meter readings and choosing line or phase values before you calculate.",
    question:
      "A balanced three-phase heater draws 25 A per line at 208 V. Its power factor is 1. How much power does it use?",
    explanation:
      "Three-phase power is line voltage × line current × 1.73 × power factor. 208 × 25 × 1.73 × 1 = 8,996 W, or about 9.0 kW. Leaving out 1.73 gives 5.2 kW, a common mistake.",
    faqQuestion: "Does this course cover the Canadian Electrical Code?",
    faqAnswer:
      "It teaches the principles behind the code. It does not reproduce or drill Canadian Electrical Code rules and tables. The real exam refers to the code book, so practise finding rules and tables in your own copy as well.",
  },

  // Texas skilled trades
  "tx-journeyman-electrician": {
    focus:
      "Work through the 10 topics on the Texas Journeyman outline, from services and grounding to motors, pools and solar. Practice spotting which rule a question is asking about, finding it in your code book and keeping the calculation in order.",
    question:
      "Lights in a store draw 14 A at 120 V and stay on for ten hours a day. What is the smallest standard breaker for them?",
    explanation:
      "A load that runs for three hours or more is continuous, so count it at 125%. 14 × 1.25 = 17.5 A, and the next standard size is 20 A. A 15 A breaker covers the 14 A but leaves out the 125%.",
    faqQuestion: "How do I get faster at finding rules in the code book?",
    faqAnswer:
      "After each question, look up the section named in the explanation before you move on. You get about two minutes a question on the NEC Knowledge part, so knowing which article to open saves the most time.",
  },

  // Ontario water treatment
  "class1-water": {
    focus:
      "Connect the filter flow meter to the size of the filter bed. Practise converting a flow rate into the amount of water passing through each square metre per hour.",
    question:
      "A filter is 4 m wide and 5 m long. It treats 120 m³/h. What is the filtration rate?",
    explanation:
      "The bed area is 4 × 5 = 20 m². Divide 120 m³/h by 20 m² to get 6 m³ per square metre per hour, or 6 m/h.",
    faqQuestion: "Does a deeper filter bed change this calculation?",
    faqAnswer:
      "Use the horizontal surface area for filtration rate. Bed depth matters when calculating the volume of media in the filter.",
  },
  "class2-water": {
    focus:
      "Compare filter runs using flow, elapsed time and head loss. A long run at reduced flow can produce less water than a shorter run at full flow.",
    question:
      "A filter treats 150 m³/h for 10 hours and 100 m³/h for 4 hours before backwash. How much water passed through it?",
    explanation:
      "Calculate each interval separately. The first produced 1,500 m³ and the second 400 m³, for a total of 1,900 m³ before any deductions for wash water.",
    faqQuestion: "How can I compare runs on filters of different sizes?",
    faqAnswer:
      "Divide the volume filtered during each run by that filter’s surface area. Compare the resulting volume per square metre alongside raw water conditions and finished water quality.",
  },
  "class3-water": {
    focus:
      "Use a flow-weighted average to predict the effect of blending two sources. Check that the answer lies between the source concentrations and closer to the larger flow.",
    question:
      "One source supplies 300 m³/h at 20 mg/L chloride and another supplies 100 m³/h at 60 mg/L. What is the mixed concentration?",
    explanation:
      "Assuming complete mixing and no chloride gain or loss, divide (300 × 20) + (100 × 60) by 400. The blend contains 30 mg/L chloride.",
    faqQuestion: "Why would a simple average give the wrong answer?",
    faqAnswer:
      "A simple average of 40 mg/L gives each source equal weight. Here the lower concentration supplies three quarters of the water.",
  },
  "class4-water": {
    focus:
      "Test a plant capacity estimate against the limits of each treatment stage. Account for equipment outages before comparing the available output with peak demand.",
    question:
      "Four filters can each treat 120 L/s. One is offline and the downstream stage can handle 330 L/s. What is the maximum flow through both stages?",
    explanation:
      "Three available filters provide 360 L/s in total. The downstream stage limits the combined process to 330 L/s under the stated conditions.",
    faqQuestion: "Would restoring the fourth filter raise output immediately?",
    faqAnswer:
      "The downstream limit still applies. The extra filter restores flexibility for maintenance and can reduce the load on each operating filter.",
  },

  // Ontario wastewater treatment
  "class1-ww": {
    focus:
      "Follow suspended solids through a primary clarifier. Use inlet and outlet concentrations to calculate how much material settled out before secondary treatment.",
    question:
      "Wastewater enters a clarifier at 240 mg/L of suspended solids and leaves at 90 mg/L. At equal flows, what percentage was removed?",
    explanation:
      "The concentration fell by 240 − 90 = 150 mg/L. Divide by the incoming 240 mg/L and multiply by 100 to get 62.5% removal.",
    faqQuestion: "Where do the solids that settle in a primary clarifier go?",
    faqAnswer:
      "The collector moves settled material to a hopper for withdrawal as primary sludge. Floating material follows a separate skimming path.",
  },
  "class2-ww": {
    focus:
      "Read flow and concentration together to estimate the solids load reaching a wastewater plant. A diluted sample during rain can still represent a heavier daily load.",
    question:
      "Dry weather brings 4,000 m³/day at 200 mg/L suspended solids. A storm brings 8,000 m³/day at 125 mg/L. How does the daily load change?",
    explanation:
      "Multiply flow in m³/day by concentration in mg/L and divide by 1,000. The load rises from 800 to 1,000 kg/day, an increase of 200 kg/day.",
    faqQuestion: "Where does the factor of 1,000 come from?",
    faqAnswer:
      "Each cubic metre contains 1,000 litres. Converting the resulting milligrams to kilograms divides by 1,000,000. Together the conversions leave a divisor of 1,000.",
  },
  "class3-ww": {
    focus:
      "Build a solids balance around a thickener. Check whether the measured feed and underflow account for the same mass of dry solids over a full day.",
    question:
      "A thickener receives 1,200 kg/day of dry solids and sends 1,080 kg/day to the underflow. At steady state, how much leaves in the overflow?",
    explanation:
      "With no other outlets or accumulation, subtract the underflow from the feed. The overflow carries 120 kg/day, or 10% of the incoming dry solids.",
    faqQuestion: "What changes if the sludge blanket is rising?",
    faqAnswer:
      "Some solids may be accumulating in the tank. Include the change in stored solids before assigning the entire difference to the overflow.",
  },
  "class4-ww": {
    focus:
      "Evaluate a dewatering upgrade using dry solids production, cake concentration and haulage costs. Keep wet tonnes and dry tonnes separate when comparing options.",
    question:
      "A plant ships 6 dry tonnes per day. Cake solids rise from 20% to 25% by mass. At $60 per wet tonne, what is the daily hauling saving?",
    explanation:
      "Wet mass falls from 6 ÷ 0.20 = 30 tonnes to 6 ÷ 0.25 = 24 tonnes. Shipping 6 fewer wet tonnes saves $360 per day at the quoted rate.",
    faqQuestion: "Does the hauling saving establish the net benefit?",
    faqAnswer:
      "Include changes in power, consumables, maintenance, labour and capital costs. Compare those costs over the same period as the hauling savings.",
  },

  // Ontario water distribution and supply
  "class1-water-dist": {
    focus:
      "Use a reservoir’s water level to estimate static pressure at a service connection. Mark the elevations on a sketch before calculating the pressure head.",
    question:
      "A reservoir surface is at elevation 145 m. A connected gauge is at 115 m and the water is at rest. What pressure should it indicate if the reservoir is open to the atmosphere?",
    explanation:
      "The water surface is 30 m above the gauge. At about 9.81 kPa per metre of water, the static gauge pressure is approximately 294 kPa.",
    faqQuestion: "Does pipe length affect the static reading?",
    faqAnswer:
      "For a connected column of water at rest, the vertical difference determines the pressure. Friction along the pipe matters when water flows.",
  },
  "class2-water-dist": {
    focus:
      "Reconcile well pump output with demand and storage. Use the difference between inflow and outflow to estimate how quickly a reservoir will refill.",
    question:
      "A pump delivers 55 L/s while customers draw 35 L/s. How long will it take to add 144 m³ to storage at these steady rates?",
    explanation:
      "The net fill rate is 20 L/s, or 72 m³/h. Divide 144 m³ by 72 m³/h to get 2 hours.",
    faqQuestion: "What if the demand rises above the pump output?",
    faqAnswer:
      "The storage level falls even while the pump runs. Find the deficit for that interval and subtract its volume from the starting inventory.",
  },
  "class3-water-dist": {
    focus:
      "Interpret a well pumping test using static level, pumping level and discharge. Calculate specific capacity to compare tests conducted under similar conditions.",
    question:
      "The depth to water increases from 7 m to 15 m while a well delivers 32 L/s. What is the specific capacity?",
    explanation:
      "The drawdown is 15 − 7 = 8 m. Divide the discharge of 32 L/s by 8 m to get 4 L/s per metre of drawdown.",
    faqQuestion: "Why compare tests at similar rates and durations?",
    faqAnswer:
      "Both pumping rate and elapsed time can affect drawdown. Different test conditions can make a well appear less productive even when the well itself has stayed the same.",
  },
  "class4-water-dist": {
    focus:
      "Evaluate pumping efficiency by comparing electrical energy per cubic metre delivered. Check that options provide the same service pressure and meet demand.",
    question:
      "Two schedules each deliver 4,000 m³ per day at the same head. One uses 1,600 kWh, the other 1,400 kWh. How much energy does the second save per cubic metre?",
    explanation:
      "Divide each energy total by 4,000 m³. Consumption falls from 0.40 to 0.35 kWh/m³, a saving of 0.05 kWh/m³.",
    faqQuestion: "Will the lower energy use always give the lower bill?",
    faqAnswer:
      "Check the timing of consumption and the peak electrical demand. Time-of-use rates and demand charges can change the ranking of the two schedules.",
  },

  // Ontario wastewater collection
  "class1-wastewater-coll": {
    focus:
      "Read a gravity sewer profile from upstream to downstream. Locate the invert at each end of a reach and use those elevations to calculate the slope.",
    question:
      "A 150 m sewer has an upstream invert of 101.20 m and a downstream invert of 100.45 m. What is the grade as a percentage?",
    explanation:
      "The fall is 0.75 m. Divide by the 150 m horizontal run and multiply by 100 to get a grade of 0.5%.",
    faqQuestion: "Why use the invert instead of the maintenance hole rim?",
    faqAnswer:
      "The invert marks the inside bottom of the pipe. Rim levels follow the ground surface, and the depth of cover can vary along the sewer.",
  },
  "class2-wastewater-coll": {
    focus:
      "Use a wet well drawdown test to estimate pump output. Track the volume removed from storage and the wastewater entering while the pump runs.",
    question:
      "A wet well with a constant 10 m² area drops 0.6 m in 5 minutes. Inflow stays at 5 L/s. What is the pump discharge?",
    explanation:
      "The well loses 6 m³, or 6,000 L, in 300 seconds. That is 20 L/s from storage. Add the 5 L/s entering the well to get 25 L/s pumped.",
    faqQuestion: "How can I estimate inflow from a level graph?",
    faqAnswer:
      "Look for a period with the pumps off and no other outlets. Divide the increase in stored volume by the elapsed time, then check whether the inflow stayed steady during drawdown.",
  },
  "class3-wastewater-coll": {
    focus:
      "Compare rainfall and sewer flow records to distinguish a rapid wet-weather response from a sustained rise in groundwater infiltration.",
    question:
      "A catchment averages 40 L/s in dry weather. Flow averages 65 L/s for two hours after rain. How much extra volume crosses the meter?",
    explanation:
      "Subtract the 40 L/s baseline to get 25 L/s of excess flow. Over 7,200 seconds the excess is 180,000 L, or 180 m³.",
    faqQuestion: "Can the extra volume identify the source of the water?",
    faqAnswer:
      "The total shows the size of the response. Compare timing, upstream meters and inspection records to narrow down possible entry points.",
  },
  "class4-wastewater-coll": {
    focus:
      "Assess lift station resilience during a pump outage. Use the station’s combined pump performance at the expected operating head and the storage available above the starting level.",
    question:
      "With one pump unavailable, the station can move 90 L/s against an inflow of 110 L/s. How long would 108 m³ of available storage last at those rates?",
    explanation:
      "The deficit is 20 L/s. Divide 108,000 L by 20 L/s to get 5,400 seconds, or 90 minutes. This estimate assumes constant flows and no other outlets.",
    faqQuestion: "Why use the combined pump curve for a shared force main?",
    faqAnswer:
      "When pumps run together, the increased flow changes friction loss and the operating point. Adding the individual free-discharge ratings can overstate available capacity.",
  },

  // WPI water treatment
  "wpi-class1-water": {
    focus:
      "Identify the purpose of each stage in a conventional treatment train. Use tank volume and flow to estimate how long water spends in a settling basin.",
    question:
      "A basin holds 900 m³ of water and treats 300 m³/h. What is its theoretical detention time?",
    explanation:
      "Divide the working volume of 900 m³ by the flow of 300 m³/h. The volume units cancel, leaving 3 hours.",
    faqQuestion: "Does every drop spend three hours in the basin?",
    faqAnswer:
      "Flow paths vary. Short-circuiting can carry some water to the outlet sooner, while other water remains in the basin longer.",
  },
  "wpi-class2-water": {
    focus:
      "Read pressure measurements across a filter to estimate head loss. Compare readings taken at the same elevation and filtration rate.",
    question:
      "At the same flow, a filter’s head loss rises from 0.8 m to 2.0 m of water. What is the percentage increase?",
    explanation:
      "The increase is 1.2 m. Divide by the initial 0.8 m and multiply by 100 to get a 150% increase. The final reading is 250% of the initial value.",
    faqQuestion:
      "What else should I check before interpreting a rising head loss?",
    faqAnswer:
      "Compare the instrument readings with the filter run history, raw water conditions and filtered water turbidity. A change in rate can also affect the pressure difference.",
  },
  "wpi-class3-water": {
    focus:
      "Compare water produced with water used inside the plant. Calculate the portion of filtered water available for delivery after internal use.",
    question:
      "A plant uses 4% of its filtered water for backwash and another 1% of the same total for other uses. What fraction reaches delivery if storage stays constant?",
    explanation:
      "Both percentages use the original filtered volume. Subtract 4% and 1% from 100% to get 95% delivered, assuming no other losses or recovery.",
    faqQuestion: "How should I handle recycled wash water in a plant balance?",
    faqAnswer:
      "Draw the boundary around the whole plant first. A stream circulating entirely inside that boundary counts as internal flow and should not be counted again as a new source.",
  },
  "wpi-class4-water": {
    focus:
      "Use annual operating costs to compare treatment plant upgrades. Keep fixed costs separate from savings that depend on the hours a unit runs.",
    question:
      "A high-efficiency pump adds $18,000 in annual fixed costs and saves $6 per hour of operation. How many operating hours per year are needed to break even?",
    explanation:
      "Divide $18,000 per year by $6 per hour. At 3,000 hours per year the savings cover the added cost. Each additional hour saves another $6 at the stated rate.",
    faqQuestion: "How would lower demand change the business case?",
    faqAnswer:
      "If the pump runs fewer hours, total energy savings fall. The annual fixed cost remains, so the project can fall short of break-even even if the hourly saving holds.",
  },

  // WPI wastewater treatment
  "wpi-class1-wastewater": {
    focus:
      "Learn to distinguish solids that settle quickly from fine material that remains suspended. Read a settling test using the units marked on the container.",
    question:
      "A 1 L sample shows 8 mL of settled solids. A second 1 L sample taken later shows 12 mL after the same settling time. How did the reading change?",
    explanation:
      "The reading rose from 8 to 12 mL/L. Divide the increase of 4 mL/L by the original 8 mL/L to get a 50% rise in settleable solids volume per litre.",
    faqQuestion: "Can I report this result as total suspended solids in mg/L?",
    faqAnswer:
      "The settling test measures volume. A suspended solids result in mg/L requires a mass measurement, and some suspended particles may remain above the settled layer.",
  },
  "wpi-class2-wastewater": {
    focus:
      "Interpret clarifier surface loading when flow shifts between parallel units. A change in available settling area can affect performance even at steady plant flow.",
    question:
      "Two identical clarifiers split the total flow evenly. If one goes offline and total flow stays the same, how does the surface loading on the other change?",
    explanation:
      "Each clarifier originally received half the flow. The remaining unit now receives all of it over the same surface area, so its surface loading doubles.",
    faqQuestion: "Why does the loading calculation use surface area?",
    faqAnswer:
      "Surface loading expresses how much flow crosses a unit of plan area per unit of time. Tank depth enters a separate calculation for detention time.",
  },
  "wpi-class3-wastewater": {
    focus:
      "Compare two wastewater streams by their share of the total solids load. A small return stream can contribute a large fraction of the mass entering a process.",
    question:
      "A return stream provides 10% of the combined flow at 900 mg/L suspended solids. The other 90% carries 100 mg/L. What is the mixed concentration?",
    explanation:
      "The return contributes 0.10 × 900 = 90 mg/L to the blend. The main flow contributes 0.90 × 100 = 90 mg/L. With complete mixing and no settling, the total is 180 mg/L.",
    faqQuestion: "How can the smaller stream carry half the solids load?",
    faqAnswer:
      "Its concentration is nine times higher and its flow is one ninth as large. Multiplying flow by concentration gives the same mass rate for each stream.",
  },
  "wpi-class4-wastewater": {
    focus:
      "Assess how an equipment outage affects a solids handling schedule. Compare the incoming production rate with the capacity available during an outage and after recovery.",
    question:
      "A dewatering train normally runs 12 hours per day at a constant rate. After a full day offline, how many days at 16 hours per day will clear the backlog if production is steady?",
    explanation:
      "The backlog equals 12 hours of work. Each recovery day provides 16 − 12 = 4 extra hours after handling new solids. Clearing 12 hours takes 3 days.",
    faqQuestion: "What could make the recovery take longer?",
    faqAnswer:
      "More dilute feed, cleaning downtime or a limit on cake hauling can reduce actual throughput. Check whether enough storage is available throughout recovery.",
  },

  // WPI water distribution
  "wpi-class1-water-dist": {
    focus:
      "Translate the dimensions of a circular water main into the volume it contains. Practise switching between millimetres for pipe diameter and metres for pipe length.",
    question:
      "How much water fills a 100 m main with an internal diameter of 200 mm?",
    explanation:
      "The diameter is 0.20 m, so the radius is 0.10 m. Multiply π × 0.10² × 100 to get approximately 3.14 m³, or 3,140 L.",
    faqQuestion: "Why specify the internal diameter?",
    faqAnswer:
      "The water occupies the bore of the pipe. A nominal size or outside diameter can include wall thickness and give a different volume.",
  },
  "wpi-class2-water-dist": {
    focus:
      "Compare static pressure and residual pressure under flow. Read both values at the same point and check how much pressure was lost during the test.",
    question:
      "At one gauge, pressure drops from 60 psi before a flow test to 48 psi during the test. What percentage of the initial pressure was lost?",
    explanation:
      "The drop is 12 psi. Divide 12 by the initial 60 and multiply by 100 to get 20%. The ratio is the same if both readings are converted to kPa.",
    faqQuestion: "Can this pressure drop locate a restriction?",
    faqAnswer:
      "One gauge shows the change at that location. Compare simultaneous readings across the zone, valve positions and flow rates to investigate where losses occur.",
  },
  "wpi-class3-water-dist": {
    focus:
      "Build a water balance for a distribution zone. Match meter periods, changes in storage and authorized uses before interpreting the difference.",
    question:
      "Of the water entering a zone, 82% is billed, 5% goes to authorized unbilled uses and 3% increases storage. What share remains unexplained?",
    explanation:
      "The recorded uses and storage change account for 82% + 5% + 3% = 90% of incoming water. The remaining 10% needs investigation.",
    faqQuestion: "Is the entire balance difference a physical leak?",
    faqAnswer:
      "Meter error, timing differences and incomplete records can also create a gap. Check those sources before estimating physical losses.",
  },
  "wpi-class4-water-dist": {
    focus:
      "Evaluate a pressure zone’s ability to meet peak demand while a supply station is unavailable. Distinguish total tank volume from storage available for normal service.",
    question:
      "Peak demand is 25% above the remaining supply rate. Usable storage equals two hours of that supply. How long will it cover the deficit at steady rates?",
    explanation:
      "For every 100 units supplied per hour, customers draw 125. The deficit is 25 units per hour and usable storage is 200 units. Dividing 200 by 25 gives 8 hours.",
    faqQuestion: "Why exclude part of the tank volume from usable storage?",
    faqAnswer:
      "Some water may sit below the level needed to maintain pressure. The system may also reserve a specified volume for emergencies or fire protection.",
  },

  // WPI wastewater collection uses the historic water-coll product keys.
  "wpi-class1-water-coll": {
    focus:
      "Trace wastewater from a service connection along a gravity sewer to a lift station. Distinguish flow toward the station from pumped flow leaving it.",
    question:
      "A level chart shows repeated gradual rises followed by short drops while a lift station pump runs. During which part of the cycle is discharge greater than inflow?",
    explanation:
      "During each drop, the wet well loses stored volume. With no other outlet, the pump must be removing wastewater faster than it enters.",
    faqQuestion:
      "What is the difference between a gravity sewer and a force main?",
    faqAnswer:
      "A gravity sewer relies on a downhill hydraulic gradient and usually flows partly full. A force main carries pressurized wastewater from a pump station.",
  },
  "wpi-class2-water-coll": {
    focus:
      "Compare pump starts and runtime records to understand wet well cycling. Look for changes in the duration of each run even when daily operating time looks normal.",
    question:
      "A pump runs for 180 minutes over 30 complete cycles. The next day it runs for 180 minutes over 45 cycles. How does the average run length change?",
    explanation:
      "The first day averages 180 ÷ 30 = 6 minutes per run. The second averages 180 ÷ 45 = 4 minutes. Each run is 2 minutes shorter on average.",
    faqQuestion: "What can help explain shorter cycles?",
    faqAnswer:
      "Compare level traces, start and stop settings, inflow patterns and evidence of flow returning after shutdown. Start counts alone cannot identify the cause.",
  },
  "wpi-class3-water-coll": {
    focus:
      "Interpret sewer inspection records alongside maintenance history. Compare recurring blockages using equal lengths and observation periods before prioritizing a reach for review.",
    question:
      "Two equal-length reaches each had six blockages. Reach A was observed for two years and reach B for three. Which had the higher annual rate?",
    explanation:
      "Reach A averaged 6 ÷ 2 = 3 blockages per year. Reach B averaged 6 ÷ 3 = 2 per year. The annual rate on A was 50% higher.",
    faqQuestion:
      "What evidence helps distinguish a structural defect from a maintenance issue?",
    faqAnswer:
      "Compare camera footage before and after cleaning at the same distance along the pipe. A persistent offset joint and a removable deposit call for different follow-up assessments.",
  },
  "wpi-class4-water-coll": {
    focus:
      "Compare sewer rehabilitation priorities using both the probability of failure and its consequences. Check how assumptions affect the ranking of two candidate projects.",
    question:
      "Reach A has a 5% annual chance of a $100,000 failure. Reach B has a 2% chance of a $400,000 failure. Which has the higher expected annual cost?",
    explanation:
      "Multiply probability by consequence. A gives 0.05 × $100,000 = $5,000 per year. B gives 0.02 × $400,000 = $8,000 per year, despite its lower probability.",
    faqQuestion: "Is expected annual cost enough to set a renewal schedule?",
    faqAnswer:
      "Consider public health, environmental consequences, critical customers and uncertainty in the condition assessment. Some consequences cannot be captured by the repair bill alone.",
  },

  // Dedicated US courses
  "us-class1-water": {
    focus:
      "Practice reading US plant flow records in gallons per minute and million gallons per day. Keep the pump runtime separate from the length of the reporting day.",
    question:
      "A raw water pump runs at 500 gallons per minute for 16 hours each day. What is its average daily output in MGD?",
    explanation:
      "The pump runs for 16 × 60 = 960 minutes per day. At 500 gallons per minute it moves 480,000 gallons per day, or 0.48 MGD.",
    faqQuestion:
      "How do I know whether Class I matches my state’s water treatment exam?",
    faqAnswer:
      "Check the state’s current treatment grade, exam provider and topic outline. State grade names vary, and a distribution credential may have a separate exam.",
  },
  "us-class1-water-dist": {
    focus:
      "Relate the elevation of a water tower to static pressure at a customer’s meter. Use feet of water and pounds per square inch in the same calculation.",
    question:
      "The water surface in an open tower is 115.5 feet above a connected meter. At 2.31 feet of water per psi, what gauge pressure would you expect with no flow?",
    explanation:
      "Divide the elevation difference by the conversion factor. At 115.5 ÷ 2.31, the static pressure is about 50 psi.",
    faqQuestion: "Why might the pressure be lower during peak demand?",
    faqAnswer:
      "As flow increases, friction in mains and fittings consumes more head. Check the tower level and compare readings taken at the same location and time.",
  },
  "us-texas-class-d-water": {
    focus:
      "Connect treatment plant production with storage and customer use. Practice reading a daily water supply log and explaining where the pumped gallons went.",
    question:
      "A system pumps 180,000 gallons into a tank in one day. Stored water rises from 60,000 to 75,000 gallons. With no other inlets or losses, how much water went to customers?",
    explanation:
      "Storage increased by 15,000 gallons. Subtract that increase from the 180,000 gallons entering the tank to get 165,000 gallons delivered.",
    faqQuestion:
      "Should I study both treatment and distribution for Texas Class D Water?",
    faqAnswer:
      "Yes. Review the current Texas Commission on Environmental Quality (TCEQ) Class D Water topics for both areas. Check the separate wastewater licensing requirements if you work on the sewer side.",
  },
};

export function getCourseSeoContent(
  courseKey: string
): CourseSeoContent | undefined {
  if (Object.hasOwn(examples, courseKey)) return examples[courseKey];
  return Object.hasOwn(US_STATE_COURSE_EXAMPLES, courseKey) ? US_STATE_COURSE_EXAMPLES[courseKey] : undefined;
}
