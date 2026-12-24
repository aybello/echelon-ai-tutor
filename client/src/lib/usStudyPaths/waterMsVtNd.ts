import type { CoursePaths } from "./types";

const mississippi = {
  title: "Mississippi State Department of Health · Rules 2.2.1 and 2.6.1",
  url: "https://msdh.ms.gov/resources/media/3275.pdf",
};
const vermont = {
  title: "Vermont DEC · Water Supply Rule, operator certification",
  url: "https://dec.vermont.gov/sites/dec/files/documents/Final%20Water%20Supply%20Rule%20Effective%201.1.2026.pdf",
};
const northDakota = {
  title: "North Dakota · NDAC 33.1-19-01, facility classes and operator grades",
  url: "https://ndlegis.gov/prod/acdata/pdf/33.1-19-01.pdf",
};

export default {
  "ms-water-treatment": [
    {
      id: "d",
      label: "Class D",
      source: mississippi,
      scope: "Check a well station’s treatment class, daily chemical use and low-flow shutdown.",
      steps: [
        {
          module: "Mississippi operator certification rules",
          task: "Identify the treatment at the point of delivery.",
          example: "A utility buys its entire supply. It now plans to add chlorine as its only treatment. Does the purchase-only description still fit?",
          solution: "Class E describes purchases without additional treatment. Chlorination puts this process in the Class D description. Ask the Bureau to confirm the change and arrange qualified coverage before startup.",
        },
        {
          module: "Chemical feed and process control",
          task: "Check the amount of active chemical used.",
          example: "A station delivers 0.18 million gallons in one day. The log shows 2.7 lb of available chlorine delivered. Use 8.34 lb per million gallons for each mg/L. What was the average dose?",
          solution: "Divide the active mass by volume and the conversion factor. The dose is 2.7 ÷ (0.18 × 8.34) = 1.80 mg/L. Compare this average with the feed trend. A day’s total can hide an interruption.",
        },
        {
          module: "Treatment plant operations",
          task: "Recognize a failed shutdown.",
          example: "The well has stopped, the flow meter reads zero and the chlorine feed total keeps rising. What needs attention before restart?",
          solution: "Treat the reading as possible feed into stagnant water. Follow the emergency procedure to stop feed safely, secure affected water and notify the responsible operator. Verify feed isolation, water quality and the no-flow interlock before authorized restart.",
        },
      ],
    },
    {
      id: "c",
      label: "Class C",
      source: mississippi,
      scope: "Follow iron through a closed pressure filter and decide what shortened the run.",
      steps: [
        {
          module: "Mississippi operator certification rules",
          task: "Locate the pressure break on the process drawing.",
          example: "One well removes iron by closed pressure filtration alone. Another plant breaks pressure for iron removal. Neither uses a Class A process. Which classification distinction matters?",
          solution: "Closed pressure filtration for iron removal appears in Class C. Iron removal that breaks pressure appears in Class B. Mark the open unit on the drawing and check the Bureau’s designation for the full treatment train.",
        },
        {
          module: "Pumping and hydraulics",
          task: "Convert the filter differential to head loss.",
          example: "At the same flow, equal-elevation, equal-velocity taps read 54 and 49 psi after a wash, then 54 and 43 psi later. How much additional head is lost at 2.31 ft per psi?",
          solution: "Differential pressure grows from 5 to 11 psi. The increase is 6 × 2.31 = 13.86 ft of water. Check gauge accuracy, filter effluent and the approved end-of-run criteria.",
        },
        {
          module: "Corrosion control, iron, manganese and softening",
          task: "Compare dissolved and total iron.",
          example: "The filter outlet contains 0.42 mg/L total iron and 0.35 mg/L dissolved iron. How much is particulate and which part of the process deserves a closer look?",
          solution: "The difference is 0.07 mg/L particulate iron. Most of the outlet iron remains dissolved. Confirm sample handling, incoming iron, pH and oxidation conditions before concluding the bed needs another wash.",
        },
      ],
    },
    {
      id: "b",
      label: "Class B",
      source: mississippi,
      scope: "Prepare for a second type of treatment and check whether both stages are working.",
      steps: [
        {
          module: "Mississippi operator certification rules",
          task: "Distinguish additional capacity from a new process.",
          example: "A well plant adds a second identical aerator, then a separate pH-adjustment facility. Which addition establishes two different Class C types if there are no other features?",
          solution: "The second aerator duplicates one treatment type. The pH facility adds a different type. Together these fit the Class B description. Confirm the new classification and staffing with the Bureau.",
        },
        {
          module: "Laboratory",
          task: "Check the evidence behind a pH adjustment.",
          example: "A sample reads pH 8.2. The meter passed checks at pH 4 and 7 only. Which two available buffers, 4, 7 or 10, would bracket the sample?",
          solution: "Use 7 and 10 under the approved method. They span the expected reading. Verify buffer condition, temperature and the calibration check before using the result to assess the process.",
        },
        {
          module: "Chemical feed and process control",
          task: "Check actual pump output against the target.",
          example: "A calibration column drops 180 mL in 4 minutes. The target at this operating pressure is 3.0 L/hr. What is the shortfall?",
          solution: "Delivery is 45 mL/min, or 2.70 L/hr. The shortfall is 0.30 L/hr, equal to 10% of target. Check calibration, suction conditions and actual line pressure before changing the setting.",
        },
      ],
    },
    {
      id: "a",
      label: "Class A",
      source: mississippi,
      scope: "Plan staffing and treatment checks for a reservoir plant during a storm.",
      steps: [
        {
          module: "Mississippi operator certification rules",
          task: "Check on-site coverage for an extended shift.",
          example: "A surface water plant will keep treating until 23:00. The only certified Class A operator plans to leave at 21:00 and remain available by phone. Which interval needs coverage?",
          solution: "Rule 2.2.1 requires a certified Class A operator on site whenever this surface water plant is operating. Arrange qualified on-site relief for 21:00 to 23:00 before extending operation. Telephone availability alone leaves a two-hour gap.",
        },
        {
          module: "Coagulation, flocculation and sedimentation",
          task: "Choose a jar result that represents the plant.",
          example: "The approved trial range is pH 6.3 to 6.8. Jar A settles to 1.1 NTU at pH 6.5. Jar B reaches 0.8 NTU at pH 5.7. Which result warrants a trial under the current conditions?",
          solution: "Jar A falls within the approved pH range. Jar B’s lower turbidity occurred outside it. Check raw alkalinity and repeat the comparison under representative conditions before proposing a change.",
        },
        {
          module: "Filtration",
          task: "Check capacity before taking a bed offline.",
          example: "Three beds of 250 sq ft each share 1,650 gpm. The local limit is 3.0 gpm per sq ft. Can two beds carry that flow during a wash?",
          solution: "Two beds have 500 sq ft of surface and can carry 1,500 gpm at the limit. The proposed flow is 150 gpm too high. Arrange a lower approved flow or additional capacity and check the individual filter trends.",
        },
      ],
    },
  ],
  "vt-water-treatment": [
    {
      id: "2",
      label: "Class 2",
      source: vermont,
      scope: "Review a community well, reconcile the flow record and interpret chlorine demand.",
      steps: [
        {
          module: "Vermont operator certification rules",
          task: "Read the system designation before choosing a class.",
          example: "A community well with distribution uses only chlorination. Its source determination excludes direct surface influence. Should a colleague’s Class 1B registration at a seasonal roadside stop determine this plant’s route?",
          solution: "Check the community system’s DEC classification. The stated conditions fit the Class 2 groundwater example. The other operator’s registration applies to a different system type. Confirm exam requirements using the current DEC notice.",
        },
        {
          module: "Pumping and hydraulics",
          task: "Reconcile production with pump run time.",
          example: "A well delivers 95 gpm for 5 hours 40 minutes. Its meter advances 29,800 gallons. How large is the difference?",
          solution: "Run time is 340 minutes. Expected production is 95 × 340 = 32,300 gallons, 2,500 above the meter change. Check start and stop times, meter scaling and actual flow before relying on the computed total.",
        },
        {
          module: "Disinfection and CT",
          task: "Separate a change in demand from a change in feed.",
          example: "The verified applied dose stays at 1.4 mg/L. At the same elapsed time and sample point, total residual falls from 0.8 to 0.5 mg/L. How did demand change?",
          solution: "Demand rose from 1.4 − 0.8 = 0.6 to 1.4 − 0.5 = 0.9 mg/L. Check the test and source conditions, then compare the remaining residual with operating requirements and follow the applicable response procedure.",
        },
      ],
    },
    {
      id: "3",
      label: "Class 3",
      source: vermont,
      scope: "Investigate an advanced groundwater process after a change in the well blend.",
      steps: [
        {
          module: "Vermont operator certification rules",
          task: "Find the treatment purpose in the design record.",
          example: "Two groundwater plants have limestone contactors. One is for aesthetic conditioning and the other is a required corrosion control measure after a lead action level exceedance. Why ask DEC about the second plant’s class?",
          solution: "Treatment purpose can change the classification even with similar equipment. Corrosion control is a Class 3 example. Bring the treatment approval and source determination to DEC before choosing the operator route.",
        },
        {
          module: "Source water and water quality",
          task: "Estimate alkalinity in a changing blend.",
          example: "Well A supplies 60% of flow at 30 mg/L alkalinity as CaCO₃. Well B supplies 40% at 90 mg/L. Assume no reaction. What is the blended alkalinity?",
          solution: "The weighted result is 0.60 × 30 + 0.40 × 90 = 54 mg/L as CaCO₃. Confirm the result on a representative sample. This calculation cannot be applied directly to pH values.",
        },
        {
          module: "Corrosion control, iron, manganese and softening",
          task: "Interpret a stable pH with less buffering.",
          example: "After the blend changes, alkalinity drops from 80 to 54 mg/L as CaCO₃ while pH stays at 7.6. Does the unchanged pH close the investigation?",
          solution: "Buffering capacity has fallen by 26 ÷ 80 = 32.5%. The same acid input can now cause a larger pH change. Compare the blend, pH and other control parameters with the approved corrosion plan and escalate any deviation.",
        },
      ],
    },
    {
      id: "4a",
      label: "Class 4A",
      source: vermont,
      scope: "Follow a small surface water plant through thaw, filtration and contact time checks.",
      steps: [
        {
          module: "Source water and water quality",
          task: "Distinguish a runoff signal from dissolved salts.",
          example: "After thaw, raw turbidity rises from 2 to 17 NTU while temperature-corrected conductivity barely changes. What should the operator investigate first?",
          solution: "A pulse of suspended material fits the turbidity increase. Verify the instrument and inspect intake and upstream conditions safely. Compare raw and settled water to see whether the particle load is reaching the filters.",
        },
        {
          module: "Filtration",
          task: "Calculate loading with one package unit unavailable.",
          example: "Two identical units each have 18 sq ft of bed. One is offline. At 54 gpm total flow and a site limit of 2.5 gpm per sq ft, what capacity remains?",
          solution: "The remaining bed can accept 18 × 2.5 = 45 gpm. The present 54 gpm would load it at 3.0 gpm per sq ft. Arrange at least a 9 gpm reduction under the operating procedure or restore qualified capacity.",
        },
        {
          module: "Disinfection and CT",
          task: "Use effective time at the revised flow.",
          example: "At 45 gpm a contact tank holds 4,500 gallons. Use an approved baffling factor of 0.40 and a free chlorine outlet residual of 0.9 mg/L. What CT is achieved?",
          solution: "Theoretical detention is 4,500 ÷ 45 = 100 minutes. Effective time is 40 minutes, so CT is 36 mg·min/L. Compare with the applicable requirement for the water temperature, pH and treatment target.",
        },
      ],
    },
    {
      id: "4b",
      label: "Class 4B",
      source: vermont,
      scope: "Plan a cold-water shift and decide whether a clarifier is sending extra solids to the filters.",
      steps: [
        {
          module: "Vermont operator certification rules",
          task: "Check the population basis of a Class 4 assignment.",
          example: "DEC lists a surface water system as 4B. A new subdivision adds customers, with no change in treatment equipment. Which records should accompany a classification inquiry?",
          solution: "Collect the previous DEC designation, updated population served, source and process records, and expected connection dates. Population distinguishes the Class 4 subclasses. Ask DEC to confirm the assignment and review coverage before relying on the old designation.",
        },
        {
          module: "Coagulation, flocculation and sedimentation",
          task: "Compare settling performance at two temperatures.",
          example: "At the same flow and 20 NTU inlet turbidity, settled water rises from 1.0 to 2.5 NTU as the river cools. How much did removal change?",
          solution: "Removal fell from 95% to 87.5%, a drop of 7.5 percentage points. Check mixing, floc formation, pH and settling at the actual raw water temperature. Sample the clarifier outlet separately from the filters.",
        },
        {
          module: "Laboratory",
          task: "Question a noisy turbidity result.",
          example: "Two portions of the same settled-water sample read 2.5 and 1.3 NTU. The first vial has visible bubbles. Can the operator use the average to set feed?",
          solution: "An average of 1.9 NTU conceals the disagreement. Bubbles scatter light and can bias a reading high. Follow the approved measurement and quality-control procedure, document both observations and verify the result before using it for control.",
        },
      ],
    },
    {
      id: "4c",
      label: "Class 4C",
      source: vermont,
      scope: "Review a multi-train plant at peak demand and plan the response to a poor individual filter result.",
      steps: [
        {
          module: "Filtration",
          task: "Look for a bad bed behind a low combined result.",
          example: "Three filters read 0.05, 0.06 and 0.46 NTU. The combined instrument shows 0.14 NTU. The plant’s individual action point is 0.30 NTU. Which result controls the response?",
          solution: "Filter 3 exceeds the local action point by 0.16 NTU. Follow the individual filter procedure promptly, verify the reading and check recent wash and flow changes. The combined result can conceal one poor filter.",
        },
        {
          module: "Disinfection and CT",
          task: "Check disinfection credit through two segments.",
          example: "For one target, the approved method permits addition of achieved-to-required CT ratios. The two segments give 24 of 60 and 30 of 50 mg·min/L. Is there a margin?",
          solution: "The ratios are 0.40 and 0.60. Their sum is 1.00, exactly the specified target with no margin. Verify the limiting flow, residual, temperature and pH in each segment before relying on that result.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Preserve the record of a short excursion.",
          example: "The individual alarm starts at 14:06. A verified result is back inside the local limit at 14:23. The hourly summary looks normal. What belongs in the record?",
          solution: "Preserve the raw trend and the 17-minute interval between the alarm and confirmed recovery, along with verification, affected flow, actions and notifications. Check applicable reporting triggers separately. An hourly average cannot establish what occurred between readings.",
        },
      ],
    },
  ],
  "nd-water-treatment": [
    {
      id: "ia",
      label: "Grade IA",
      source: northDakota,
      scope: "Check a small year-round well system and respond to a near miss at the feed station.",
      steps: [
        {
          module: "North Dakota operator certification rules",
          task: "Check the design population and the treatment type.",
          example: "A well supplies 210 year-round residents. Its only treatment is simple disinfection and the design population is 420. Assuming no special complexity, which facility row applies?",
          solution: "The design population is below 500 and treatment is simple. The Class IA row fits. Confirm DEQ’s designation and Grade IA or higher water treatment coverage for direct responsible charge. Small population alone does not establish an exemption.",
        },
        {
          module: "Chemical feed and process control",
          task: "Compare feed volume with production.",
          example: "A station normally uses 0.90 gallon of solution per 30,000 gallons of water. At unchanged strength and target dose, how much should it use for 22,000 gallons?",
          solution: "Scale the volume to actual production. The expected draw is 0.90 × 22,000 ÷ 30,000 = 0.66 gallon. Reconcile this estimate against measured drawdown, delivered dose and residual.",
        },
        {
          module: "Safety",
          task: "Restore emergency access before transfer.",
          example: "A delivery blocks the route to the eyewash. A driver suggests moving the container after the caustic transfer. What should happen first?",
          solution: "Hold the transfer. Have trained staff restore unobstructed access and verify the eyewash is ready before work resumes. Record the near miss and change the delivery staging location to keep the path open.",
        },
      ],
    },
    {
      id: "i",
      label: "Grade I",
      source: northDakota,
      scope: "Use the simple chemical treatment row and assess fluoride contributions from two sources.",
      steps: [
        {
          module: "North Dakota operator certification rules",
          task: "Choose between the two smallest design rows.",
          example: "A year-round plant is designed for 1,800 people. It provides simple disinfection and fluoridation with minor operational control. Which treatment grade should the supervisor check for direct responsible charge?",
          solution: "The design size and simple additions point to Class I under section 33.1-19-01-08. Verify an active water treatment certificate at Grade I or higher and the current DEQ designation before assigning responsibility.",
        },
        {
          module: "Corrosion control, fluoridation and softening",
          task: "Find the natural contribution before adding fluoride.",
          example: "One well provides 75% of flow at 0.20 mg/L fluoride and another provides 25% at 0.60 mg/L. Assume a site target of 0.70 mg/L and no losses. What is the added dose?",
          solution: "The source blend contributes 0.75 × 0.20 + 0.25 × 0.60 = 0.30 mg/L. The calculated addition is 0.40 mg/L as fluoride. Verify actual source fractions and finished results under the approved plan.",
        },
        {
          module: "Chemical feed and process control",
          task: "Translate added dose into active mass.",
          example: "The plant treats 0.24 MGD at a calculated addition of 0.40 mg/L as fluoride. How much fluoride does that represent per day using 8.34 as the conversion factor?",
          solution: "The active mass is 0.24 × 0.40 × 8.34 = 0.80 lb/day to two decimals. To obtain a solution volume, use the verified fluoride mass fraction and the product density. Check what chemical basis the label reports.",
        },
      ],
    },
    {
      id: "ii",
      label: "Grade II",
      source: northDakota,
      scope: "Check the classification and performance of a groundwater iron and manganese plant.",
      steps: [
        {
          module: "North Dakota operator certification rules",
          task: "Find the correct process row for a small plant.",
          example: "A plant serving 1,600 people uses chemical oxidation of iron followed by filtration with moderate operational control. Does the simple chemical addition row decide the plant class?",
          solution: "Use the iron or manganese oxidation and filtration row. Moderate control and fewer than 2,000 people point to Class II. Check for higher processes and DEQ adjustments before confirming Grade II treatment coverage.",
        },
        {
          module: "Iron, manganese and specialized treatment",
          task: "Estimate the daily mass removed.",
          example: "At 0.32 MGD, total iron falls from 1.60 to 0.10 mg/L. Using 8.34, what iron load is removed each day?",
          solution: "The decrease is 1.50 mg/L. Iron removed is 0.32 × 1.50 × 8.34 = 4.00 lb/day to two decimals. The mass of backwash solids also includes oxygen in precipitates and any other retained material.",
        },
        {
          module: "Filtration",
          task: "Distinguish restored hydraulics from treatment recovery.",
          example: "After a wash, clean-bed head loss is normal. Dissolved manganese remains high while total iron is low. Does the low head loss establish that treatment recovered?",
          solution: "The wash restored hydraulic capacity. Check inlet and outlet manganese, pH, oxidation conditions and media activity. Dissolved manganese can pass through a clean bed. Follow water quality limits and the approved return-to-service procedure.",
        },
      ],
    },
    {
      id: "iii",
      label: "Grade III",
      source: northDakota,
      scope: "Evaluate a clarification plant during a cold inflow and a temporary loss of basin capacity.",
      steps: [
        {
          module: "North Dakota operator certification rules",
          task: "Apply the highest-process rule across two trains.",
          example: "A high-control clarification process with coagulation, sedimentation and filtration serves 6,400 people. A second process is Class II and carries more flow. Which minimum treatment grade fits the combined plant?",
          solution: "The clarification process falls in Class III for the specified population and control level. The highest process governs even if it carries less water. Confirm at least Grade III in the treatment category for direct responsible charge.",
        },
        {
          module: "Coagulation, flocculation and sedimentation",
          task: "Assess risk during a clarifier outage.",
          example: "Two basins of 1,600 sq ft each share 2.4 MGD. One must be isolated. The site limit is 900 gpd per sq ft. How much flow must be diverted to approved capacity or reduced?",
          solution: "One basin can accept 1,600 × 900 = 1,440,000 gpd at the limit. The gap is 2.40 − 1.44 = 0.96 MGD. Arrange capacity or reduce production under the site plan before the outage.",
        },
        {
          module: "Source water and water quality",
          task: "Recognize the limits of a single intake sample.",
          example: "A reservoir’s surface is 15 °C with visible algae. A deeper sample is 7 °C with high dissolved manganese. A middle sample has less of both. How should the operator evaluate moving the intake?",
          solution: "Check repeat profiles, intake permissions and the middle layer’s turbidity and chemistry. Evaluate settling, oxidation and cold-water disinfection demand before changing depth. Continue profiling because the layers can move.",
        },
      ],
    },
    {
      id: "iv",
      label: "Grade IV",
      source: northDakota,
      scope: "Check a softening expansion, the maximum flow through disinfection and the response to a confirmed violation.",
      steps: [
        {
          module: "North Dakota operator certification rules",
          task: "Identify the classification change after expansion.",
          example: "A high-control chemical softening and filtration plant grows from serving 4,400 to 6,200 people. Which treatment row should the owner review with DEQ?",
          solution: "In the softening and filtration rows, 4,400 fits Class III and 6,200 fits Class IV. Confirm the new designation and arrange Grade IV treatment coverage for direct responsible charge. The clarification thresholds apply to a different process.",
        },
        {
          module: "Disinfection and CT",
          task: "Calculate a limiting flow before scheduling production.",
          example: "At the minimum operating level a tank holds 360,000 gallons. Assume a validated baffling factor of 0.45, a fixed outlet residual of 1.1 mg/L and a required CT of 66 mg·min/L. What is the theoretical flow ceiling?",
          solution: "The required effective time is 66 ÷ 1.1 = 60 minutes. The flow ceiling is 360,000 × 0.45 ÷ 60 = 2,700 gpm. Allow an operating margin and verify that the factor and residual apply at the actual peak flow.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Put the public notice deadline on the shift log.",
          example: "At 09:20 Tuesday the system learns of a confirmed nitrate MCL violation requiring Tier 1 notice. Can the operations lead wait for a meeting at 11:00 Wednesday?",
          solution: "No. Begin the response now. Give public notice as soon as practical and by 09:20 Wednesday at the latest. Initiate consultation with the primacy agency within the same 24 hours and follow any additional directions. Document timing and delivery.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
