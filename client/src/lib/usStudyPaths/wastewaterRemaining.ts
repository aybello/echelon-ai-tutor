import type { CoursePaths } from "./types";

const arkansas = {
  title: "Arkansas DEQ · 8 CAR Part 22, wastewater operator licensing",
  url: "https://adeq.state.ar.us/regs/files/car/8CARpt.22.pdf",
};
const kansas = {
  title: "KDHE · Kansas operator certification regulations",
  url: "https://www.kdhe.ks.gov/DocumentCenter/View/5199/Operator-Certification-Amended-Regulations---Effective-8-31-01-PDF",
};
const minnesota = {
  title: "Minnesota Revisor · Chapter 9400, operator certification",
  url: "https://www.revisor.mn.gov/rules/9400/full",
};
const rhodeIsland = {
  title: "Rhode Island · 250-RICR-150-10-5, wastewater treatment facility operators",
  url: "https://rules.sos.ri.gov/regulations/Part/250-150-10-5",
};

export default {
  "ar-wastewater-treatment": [
    {
      id: "i",
      label: "Municipal Class I",
      scope: "Start on a municipal shift. Trace screenings through the headworks and verify a laboratory result. Apprentice and technical licenses have different conditions.",
      source: arkansas,
      steps: [
        {
          module: "Arkansas operator certification rules",
          task: "Check the entry route before accepting an assignment.",
          example: "A new hire has a GED, 32 approved training hours and no substitutions. A Class I operator proposes covering the remaining training with an extra shift. Would that work?",
          solution: "The ordinary Class I requirement is 40 hours, leaving eight. Shift time alone cannot supply approved training. Check approval and exam requirements. A one-time apprentice license for up to six months has separate eligibility rules.",
        },
        {
          module: "Preliminary and primary treatment",
          task: "Compare channel and opening velocities.",
          example: "A channel carries 6 ft³/s through a submerged screen face 4 ft wide and 2 ft deep. Bars and debris occupy 40% of the face. How fast is flow through the open portion?",
          solution: "The full area is 8 ft². Open area is 8 × 0.60 = 4.8 ft². Velocity through openings is 6 ÷ 4.8 = 1.25 ft/s, versus 0.75 ft/s approaching the screen. Check head loss from a safe position.",
        },
        {
          module: "Laboratory",
          task: "Read the TSS bench sheet.",
          example: "A dry filter goes from 105.2 to 112.7 mg after filtering 125 mL of primary effluent and redrying. A trainee reports 7.5 mg/L. What correction is needed?",
          solution: "The filter gained 7.5 mg in 0.125 L. Divide to get 60 mg/L. Confirm mixing, drying to constant weight and blank acceptance before releasing the result.",
        },
      ],
    },
    {
      id: "ii",
      label: "Municipal Class II",
      scope: "Work a wet-weather shift at a municipal plant and distinguish hydraulic overload from a biological upset.",
      source: arkansas,
      steps: [
        {
          module: "Arkansas operator certification rules",
          task: "Compare the decision maker with the plant rating.",
          example: "A plant has 26 assigned points. A Class I operator is available, but the Class II operator cannot be reached. Is the available license enough for plant operating decisions?",
          solution: "Class II begins at 26 points. Under § 22-501 the plant needs an available operator at its class or higher. Escalate the coverage gap and arrange qualified coverage. Check the actual license separately from the plant rating.",
        },
        {
          module: "Activated sludge",
          task: "Interpret a short pulse of solids loss.",
          example: "Influent doubles for 90 minutes. Effluent TSS rises, while 30-minute settled volume stays at 330 mL/L and MLSS at 3,000 mg/L. Does the evidence support sudden bulking?",
          solution: "SVI stays at 330 ÷ 3 = 110 mL/g. That is unchanged while surface overflow roughly doubles at fixed clarifier area. Check flow splitting, blanket and return capacity before making a biological adjustment.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Check the loss of chlorine exposure.",
          example: "At normal flow a contact basin holds water for 36 minutes by volume. Flow doubles, with the baffling factor steady at 0.7 and outlet residual at 1.1 mg/L. Estimate effective contact and CT.",
          solution: "Nominal time falls to 18 minutes. Effective time is 12.6 minutes, giving 13.86 mg·min/L. Compare with validated operating conditions and actual indicator data. Residual alone cannot establish disinfection performance.",
        },
      ],
    },
    {
      id: "iii",
      label: "Municipal Class III",
      scope: "Evaluate a change in primary treatment that affects nitrogen conversion, clarifier loading and reporting.",
      source: arkansas,
      steps: [
        {
          module: "Arkansas operator certification rules",
          task: "Review a Class III experience record.",
          example: "A Class II license holder has 120 approved hours, 28 months in a related field and eight separate months in plant operations. Is the ordinary Class III experience requirement complete?",
          solution: "Total time is 36 months. Only eight months count here as plant operation. Section 22-302(d) requires at least one year in that work, leaving four months. Also verify Class II performance and the exam.",
        },
        {
          module: "Nutrient removal",
          task: "Find the effect of primary carbon removal.",
          example: "After stronger primary treatment, ammonia remains low. Anoxic inlet and outlet nitrate-N change from 10 and 2 mg/L to 10 and 7 mg/L, at equal flow. What changed?",
          solution: "The nitrate decrease fell from 8 to 3 mg/L. Assess biodegradable carbon reaching the anoxic stage and oxygen in the recycle. Stable ammonia conversion points away from a primary loss of nitrification.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Compare pollutant load with concentration.",
          example: "A 2.0 MGD discharge at 15 mg/L TSS changes to 3.0 MGD at 11 mg/L. What would a concentration-only handoff miss?",
          solution: "Using 8.34, daily loads are 250.2 and 275.22 lb. Mass rose 10% as concentration fell. Record both measurements and evaluate each permit limit on its prescribed basis.",
        },
      ],
    },
    {
      id: "iv",
      label: "Municipal Class IV",
      scope: "Work through responsible charge at a larger plant. Treat the operating targets below as scenario assumptions.",
      source: arkansas,
      steps: [
        {
          module: "Arkansas operator certification rules",
          task: "Audit qualifying responsibilities.",
          example: "A candidate has held Class III for three years, has six years of treatment experience and 200 approved hours, but only 19 months in direct charge of a major component. What is missing from experience?",
          solution: "Two of the six years must be in direct charge of a plant or major component. Twenty-four minus 19 leaves five months. Verify prior performance and exam eligibility, including the separate Class IV application schedule.",
        },
        {
          module: "Activated sludge",
          task: "Set a wasting estimate with a solids loss allowance.",
          example: "A process holds 52,000 lb of suspended solids. Target solids age is 13 days. Effluent loses 400 lb/day. Waste sludge measures 9,000 mg/L. Estimate gallons wasted daily using 8.34.",
          solution: "Total losses at target are 4,000 lb/day, leaving 3,600 to waste. Divide by 9,000 × 8.34 and convert MG to gallons for about 47,962 gal/day. Verify inventories, concentration and actual delivery before adjustment.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Check the downstream solids load.",
          example: "A thickener captures 96% of 10,000 dry lb/day. During a trial the feed rises to 12,000 dry lb/day while capture drops to 90%. Compare underflow and liquid return loads.",
          solution: "Underflow rises from 9,600 to 10,800 dry lb/day. Losses rise from 400 to 1,200 lb/day. Check digester capacity and the extra 800 lb/day returning in liquid before continuing the trial.",
        },
      ],
    },
    {
      id: "basic",
      label: "Basic industrial · Selected topics",
      scope: "Practice licensing, physical separation and chemical safety from the shared bank. Use DEQ’s industrial materials for complete process coverage.",
      source: arkansas,
      steps: [
        {
          module: "Arkansas operator certification rules",
          task: "Classify a private wash-water plant.",
          example: "A privately owned carwash treats no domestic flow. Its equipment provides settling and oil separation. Can the municipal license holder on site assume this assignment automatically?",
          solution: "These processes indicate basic industrial treatment under § 22-503. Verify the approved classification and industrial license. The ordinary basic route includes high school equivalency, 12 approved hours or accepted equivalent and the basic exam.",
        },
        {
          module: "Preliminary and primary treatment",
          task: "Evaluate a new wash schedule.",
          example: "A separator receives 9,000 gallons over six hours. The owner wants the same volume handled in three hours. What happens to nominal detention in a 750-gallon unit?",
          solution: "The rate rises from 25 to 50 gpm, cutting nominal detention from 30 to 15 minutes. Check actual separation, emulsified oil and equipment capacity before changing the schedule.",
        },
        {
          module: "Safety",
          task: "Prevent incompatible spill mixing.",
          example: "Acid for pH adjustment and hypochlorite are on separate shelves that drain into a common sump. Does the arrangement contain the hazard?",
          solution: "Leaks can still meet in the sump and release toxic chlorine. Require compatible separate containment, confirm safety data sheets and follow the site segregation procedure. If mixing is suspected, withdraw and activate the emergency plan.",
        },
      ],
    },
    {
      id: "advanced",
      label: "Advanced industrial · Selected topics",
      scope: "Use the shared treatment bank for industrial classification, biological inhibition and solids loading. Additional industrial process and pretreatment study is needed.",
      source: arkansas,
      steps: [
        {
          module: "Arkansas operator certification rules",
          task: "Assess a change in industrial treatment.",
          example: "A private industrial plant adds activated sludge to a basic process. Its only operator holds a basic industrial license. What needs review before startup?",
          solution: "Activated sludge is listed as advanced industrial treatment. Confirm classification and coverage with DEQ. The advanced route requires a basic industrial license, 24 approved hours or accepted equivalent and the advanced exam.",
        },
        {
          module: "Activated sludge",
          task: "Check whether oxygen demand has collapsed.",
          example: "Two matched mixed liquor tests begin at 7.0 mg/L DO. Over six minutes a control drops to 4.0 and a sample exposed to incoming industrial wastewater drops to 6.4. Estimate uptake rates.",
          solution: "With no air exchange the rates are 30 and 6 mg/L per hour. The exposed sample shows an 80% drop. Verify sampling and test conditions, escalate suspected inhibition and follow the process upset plan.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Estimate solids removed with flotation.",
          example: "Flotation receives 0.18 MGD at 650 mg/L TSS and discharges the same approximate flow at 90 mg/L. Ignoring chemical solids, what daily dry solids mass must handling equipment accommodate?",
          solution: "The concentration falls 560 mg/L. Multiply 0.18 × 560 × 8.34 for about 841 lb/day. Add actual chemical solids and check float concentration before sizing storage or estimating wet hauling.",
        },
      ],
    },
  ],
  "ri-wastewater-treatment": [
    {
      id: "1",
      label: "Grade 1",
      scope: "Start with a regular operator position at a covered Rhode Island facility. Check the Grade 1 route with the Board before counting a training course.",
      source: rhodeIsland,
      steps: [
        {
          module: "Rhode Island operator certification rules",
          task: "Check the ordinary Grade 1 file.",
          example: "An operator has a GED, ten months of employment in good standing at an approved plant and a passing Grade 1 exam. Has the operator satisfied the full experience requirement?",
          solution: "The ordinary full credential calls for one year of employment in good standing. Ten months leaves two. Confirm Board issuance and the one-year hiring deadline. Any training alternative needs specific Board acceptance.",
        },
        {
          module: "Preliminary and primary treatment",
          task: "Use head readings to locate a restriction.",
          example: "A clean mechanical screen normally has 2 inches of head loss. Today the upstream level rises 7 inches and downstream rises 2 inches at the same flow. What is the new loss?",
          solution: "Head loss increases by 7 − 2 = 5 inches, reaching 7 inches total. Verify the instruments and inspect the rake from a protected location. Follow the approved isolation procedure before any clearing.",
        },
        {
          module: "Safety",
          task: "Identify the role of the Stop button.",
          example: "A sludge pump is stopped at the panel but can receive a remote start. The mechanic plans to open the casing while another pump feeds the same header. What must happen first?",
          solution: "Keep the casing closed. Authorized staff must isolate all hazardous energy, including electrical supply and header pressure, apply the site lockout procedure, relieve stored energy and verify isolation. A panel stop alone cannot achieve this.",
        },
      ],
    },
    {
      id: "2",
      label: "Grade 2",
      scope: "Connect the shift supervisor role with clarifier performance and final indicator sampling.",
      source: rhodeIsland,
      steps: [
        {
          module: "Rhode Island operator certification rules",
          task: "Evaluate an applicant without Grade 1.",
          example: "An applicant employed at an approved Rhode Island plant has a diploma and one documented year in operations. Can the applicant seek Grade 2 without first earning Grade 1?",
          solution: "Yes. Under § 5.6 the applicant need not hold full Grade 1 or Grade 1 OIT to apply. The Board reviews eligibility and the Grade 2 exam is required. Shift supervisor requires Grade 2.",
        },
        {
          module: "Activated sludge",
          task: "Distinguish flotation from slow settling.",
          example: "At 30 minutes settled sludge volume is 240 mL/L and MLSS is 3,000 mg/L. At 60 minutes clumps rise with small bubbles. The clarifier feed has nitrate. What would you check?",
          solution: "SVI at 30 minutes is 240 ÷ 3 = 80 mL/g. Initial compaction followed by flotation suggests nitrogen gas in an oxygen-depleted blanket. Review blanket residence, actual return flow and nitrate before diagnosing bulking.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Interpret the two chlorine sampling points.",
          example: "Total chlorine is 1.25 mg/L leaving the contact tank and 0.06 mg/L at the permitted discharge point after dechlorination. A scenario permit sets a 0.05 mg/L final maximum. What should be reported?",
          solution: "Use the validated final result of 0.06 mg/L, which exceeds the scenario maximum by 0.01 mg/L. Follow reporting and notice requirements. The upstream value helps evaluate dechlorination and cannot replace the discharge result.",
        },
      ],
    },
    {
      id: "3",
      label: "Grade 3",
      scope: "Practice operations supervision, return nitrogen loading and diagnostic solids monitoring. Review the special Grade 3 examination and OIT provisions separately.",
      source: rhodeIsland,
      steps: [
        {
          module: "Rhode Island operator certification rules",
          task: "Verify the experience-only route.",
          example: "A full Grade 2 operator has five years in good standing, including 30 months in direct responsible charge at a Grade 2 plant. How does this compare with the usual experience-only Grade 3 route?",
          solution: "The five years meet the total. Three years in direct responsible charge at Grade 2 or higher are required on this route, leaving six months. Ask the Board about § 5.10(F) before assuming when the exam may be taken.",
        },
        {
          module: "Nutrient removal",
          task: "Test the return loading hypothesis.",
          example: "A 0.04 MGD return at 350 mg/L ammonia-N joins 1.0 MGD of sewage at 28 mg/L. What fraction of the combined ammonia-N mass comes from the return?",
          solution: "The return contributes 14 flow-concentration units and sewage contributes 28. The conversion factor cancels. The return supplies 14 ÷ 42 = 33.3% of the load despite less than 4% of combined flow. Review the return schedule and capacity.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Reconcile total and dissolved phosphorus.",
          example: "During a solids upset, total phosphorus rises from 0.9 to 1.5 mg/L as P. Paired filtered total phosphorus remains 0.4 mg/L. What should the shift investigate?",
          solution: "Estimated particulate P rose from 0.5 to 1.1 mg/L. Compare TSS, weir carryover and sludge blanket records. Confirm the filtered test measured total dissolved phosphorus before using subtraction.",
        },
      ],
    },
    {
      id: "4",
      label: "Grade 4",
      scope: "Assess senior staffing, effective disinfection capacity and a solids handling decision at a Grade 4 facility.",
      source: rhodeIsland,
      steps: [
        {
          module: "Rhode Island operator certification rules",
          task: "Build a minimum-grade schedule.",
          example: "At a Grade 4 facility, the superintendent and assistant hold Grade 4. A Grade 2 shift supervisor is proposed as the operations supervisor. Does the ordinary table permit that assignment?",
          solution: "Section 5.6(E) sets the operations supervisor minimum at one below the facility or Grade 2, whichever is higher. That gives Grade 3. The shift supervisor minimum is Grade 2. Arrange qualified coverage before reassigning responsibilities.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Compare hydraulic and chemical evidence.",
          example: "A 90,000-gallon contact basin treats 3,000 gpm. A tracer study shows effective time is 55% of nominal. Outlet residual is 0.8 mg/L, mostly combined chlorine. Estimate CT and assess its limits.",
          solution: "Nominal time is 30 minutes and effective time 16.5 minutes. CT is 13.2 mg·min/L using total residual. Combined chlorine generally acts more slowly than free chlorine. Check indicator results, temperature, pH and the permit before drawing a compliance conclusion.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Audit destruction across a blend change.",
          example: "The digester receives 12,000 dry lb/day at 70% volatile solids and discharges 8,000 dry lb/day at 55% volatile solids. Inventory is steady. Does subtracting the percentages give destruction?",
          solution: "Incoming volatile solids are 8,400 lb/day and outgoing are 4,400. Destruction is 4,000 ÷ 8,400 = 47.6%. Fixed solids are 3,600 lb/day on each side, supporting the balance. The 15-point fraction drop uses different denominators.",
        },
      ],
    },
  ],
  "ks-wastewater-treatment": [
    {
      id: "small",
      label: "Small Systems",
      scope: "Work with a nonoverflowing municipal pond. Check storage and permit duties independently from operator qualifications.",
      source: kansas,
      steps: [
        {
          module: "Kansas operator certification rules",
          task: "Confirm the certificate for a pond assignment.",
          example: "The town serves 1,400 people with nonoverflowing municipal wastewater ponds. An applicant has a diploma and six months operating experience. What do the KDHE tables indicate?",
          solution: "The pond type places it in Small Systems regardless of population. The diploma supplies 12 points and half a year supplies 0.5, meeting the 12.5-point and six-month minima. Confirm qualifying duties, application and examination with KDHE.",
        },
        {
          module: "Lagoons and ponds",
          task: "Project pond level through a wet week.",
          example: "A five-acre pond receives 300,000 gal with no discharge or seepage. Rain is 1.4 inches and evaporation is 0.6 inch. Use 43,560 ft² per acre and 7.48 gal/ft³. How far does the surface rise?",
          solution: "At constant area, inflow adds 300,000 ÷ (5 × 43,560 × 7.48) × 12 = 2.21 inches. Net weather adds 0.8 inch. Compare the 3.01-inch rise with required freeboard and activate the contingency plan if storage is at risk.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Separate zero discharge from missing measurements.",
          example: "The pond released no wastewater this month. Its level log is complete, but the reporting form has blank outfall concentrations. Should the operator enter zeros?",
          solution: "Verify the absence of discharge, keep the supporting records and follow applicable no-discharge reporting instructions. Zero would imply a measured concentration. Continue other required monitoring even during a no-discharge month.",
        },
      ],
    },
    {
      id: "1",
      label: "Class I",
      scope: "Use a small overflowing pond system to practice classification, algal carryover and bacterial monitoring.",
      source: kansas,
      steps: [
        {
          module: "Kansas operator certification rules",
          task: "Identify the effect of an approved pond conversion.",
          example: "A town converts nonoverflowing ponds to permitted overflowing wastewater ponds. Population is unchanged. May the owner rely on Small Systems coverage?",
          solution: "Under K.A.R. 28-16-36, overflowing wastewater ponds are Class I. Confirm the revised classification and qualified responsible charge with KDHE. Verify discharge authorization separately.",
        },
        {
          module: "Lagoons and ponds",
          task: "Compare oxygen at two times of day.",
          example: "A pond reads 1.2 mg/L DO just before sunrise and 8.0 mg/L at 4 p.m. Green solids appear in the discharge. Does the afternoon reading rule out overnight oxygen stress?",
          solution: "The 6.8 mg/L swing suggests strong daytime production and nighttime demand. Check representative depths near dawn, organic loading and weather. Examine the suspended solids for algae before concluding that sludge washed out.",
        },
        {
          module: "Laboratory",
          task: "Preserve the required indicator sample.",
          example: "A chlorinated effluent requires a bacterial grab. A courier brings an ordinary sterile bottle with no neutralizer. Can the operator collect now and neutralize at the lab?",
          solution: "Residual disinfectant may continue killing organisms during transport. Obtain the correct sterile container with the prescribed neutralizer before collection. Follow the method for storage, transport and timing and escalate any missed sampling window.",
        },
      ],
    },
    {
      id: "2",
      label: "Class II",
      scope: "Study a secondary plant with a trickling filter and final clarifier. Follow the recycle through both units.",
      source: kansas,
      steps: [
        {
          module: "Kansas operator certification rules",
          task: "Choose the correct secondary treatment band.",
          example: "A conventional secondary plant serving 3,600 people adds UV disinfection. No advanced or specialized process is added. Which class fits?",
          solution: "The secondary band of 1,001–5,000 is Class II. Disinfection alone is excluded from the advanced or specialized category. Check KDHE’s assigned class before scheduling coverage.",
        },
        {
          module: "Fixed-film: trickling filters and RBCs",
          task: "Calculate media wetting at low flow.",
          example: "A filter has 5,000 ft² of plan area. Overnight forward flow is 0.30 MGD. A trial seeks 100 gpd/ft² including final effluent recycle. What recycle flow is needed?",
          solution: "The trial requires 500,000 gpd through the distributor. Subtract 300,000 gpd forward flow for 200,000 gpd recycle. Check distributor operation and downstream clarification capacity before the trial.",
        },
        {
          module: "Preliminary and primary treatment",
          task: "Check the settling capacity used by the trial.",
          example: "Two identical settling tanks each have 800 ft² of surface. Both forward flow of 0.30 MGD and recycle of 0.20 MGD pass through them. What changes if one tank is offline?",
          solution: "Loading with both is 500,000 ÷ 1,600 = 312.5 gpd/ft². With one it doubles to 625. Use the actual hydraulic path, verify the split and check limits and effluent quality before removing capacity.",
        },
      ],
    },
    {
      id: "3",
      label: "Class III",
      scope: "Assess a larger secondary facility under variable organic and solids loading.",
      source: kansas,
      steps: [
        {
          module: "Kansas operator certification rules",
          task: "Check operator points independently from plant class.",
          example: "A secondary plant serves 18,000 people. An applicant has a high school diploma, three qualifying operating years and 30 accepted college credits representing one full year. Do the Class III figures work?",
          solution: "This secondary facility fits Class III. Under K.A.R. 28-16-31 the applicant has 12 + 3 + 1 = 16 points and exceeds the two-year experience minimum. Verify current employment, duties and application requirements separately.",
        },
        {
          module: "Activated sludge",
          task: "Trace a temporary load cut.",
          example: "A food processor shuts down. Applied BOD decreases from 6,000 to 4,200 lb/day while biomass remains 30,000 lb MLVSS. Compare F/M before and after.",
          solution: "The ratio drops from 0.20 to 0.14 lb BOD per lb MLVSS per day, a 30% decrease. Review the outage duration, oxygen demand, solids age and settleability before changing wasting.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Compare two dewatering runs.",
          example: "A press handles 8 dry tons per day. Capture falls from 95% to 90% while cake solids increase from 20% to 24%. How much wet cake leaves in each case?",
          solution: "Before the change, 8 × 0.95 ÷ 0.20 = 38 wet tons. Afterward, 8 × 0.90 ÷ 0.24 = 30 wet tons. Liquid losses increase by 0.4 dry ton/day. Include that return load in the decision.",
        },
      ],
    },
    {
      id: "4",
      label: "Class IV",
      scope: "Investigate an advanced facility with sidestream nitrogen returns and unequal UV loading. Use plant limits when evaluating the examples.",
      source: kansas,
      steps: [
        {
          module: "Kansas operator certification rules",
          task: "Classify a specialized facility.",
          example: "KDHE confirms an advanced treatment process at a plant serving 6,250 people. Does the secondary treatment threshold of over 25,000 govern the Class IV decision?",
          solution: "The advanced treatment category places the facility in Class IV above 5,000. The 25,000 threshold belongs to the secondary row. Confirm a qualified operator in responsible charge and review the separate 18-point and two-year eligibility minima.",
        },
        {
          module: "Nutrient removal",
          task: "Quantify the ammonia peak.",
          example: "A dewatering return carries 60,000 gal/day at 500 mg/L ammonia-N. Compare a six-hour batch with a uniform 24-hour return using 8.34.",
          solution: "Daily load is 0.06 × 500 × 8.34 = 250.2 lb N. A six-hour return delivers 41.7 lb/hour versus 10.425 lb/hour evenly. Check available storage, nitrification capacity and oxygen demand during the return window.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Identify an individual UV overload.",
          example: "Two validated UV channels each allow 2.5 MGD under current conditions. Total flow is 4.4 MGD at a 65/35 split. What does the combined reading conceal?",
          solution: "Flows are 2.86 and 1.54 MGD. The first exceeds its scenario limit by 0.36 MGD. Verify flow instruments and the splitter, follow the alarm procedure and confirm validated operation and required indicator sampling.",
        },
      ],
    },
  ],
  "mn-wastewater-treatment": [
    {
      id: "d",
      label: "Class D",
      scope: "Prepare for a Minnesota stabilization pond shift. Check the treatment class, winter conditions and safe access.",
      source: minnesota,
      steps: [
        {
          module: "Minnesota wastewater operator certification rules",
          task: "Test the Class D point range.",
          example: "A pond system has 28 assigned points and none of the processes listed in rule 9400.0500 subpart 3(B). A trainee has a diploma and ten months of qualifying operation, without an approved program. What remains?",
          solution: "The point range supports Class D. On the standard experience route the trainee needs one year, leaving two months. The rule also permits a qualifying approved postsecondary program. Confirm actual eligibility with MPCA.",
        },
        {
          module: "Stabilization ponds and lagoons",
          task: "Estimate capacity under winter conditions.",
          example: "A cell has 8.2 MG below its operating level, of which sludge occupies 1.0 MG. Influent averages 0.12 MGD. What is nominal detention before accounting for ice or short-circuiting?",
          solution: "Liquid volume is 7.2 MG and detention is 60 days. This is a hydraulic estimate. Snow limits photosynthesis and ice limits surface reaeration. Trend DO at representative points using the approved winter monitoring plan.",
        },
        {
          module: "Safety",
          task: "Respond to an inaccessible ice-bound baffle.",
          example: "A shore observation suggests an anchor is loose. The baffle is beyond reach and the inlet is running under the ice. How should the inspection continue?",
          solution: "Stay at a designated safe observation point. Record the location, flow and visible damage, restrict unsafe access and request qualified inspection. Flow can undermine ice even after prolonged freezing. Do not cross on foot.",
        },
      ],
    },
    {
      id: "c",
      label: "Class C",
      scope: "Work through the minimum treatment classification for biological processes and correct an overloaded contact stage.",
      source: minnesota,
      steps: [
        {
          module: "Minnesota wastewater operator certification rules",
          task: "Apply the process exception.",
          example: "A small facility is credited with a trickling filter and totals 27 points. Does the ordinary Class D range settle the decision?",
          solution: "No. A trickling filter credited under subpart 2(D)(9) triggers the Class C minimum in 9400.0500 subpart 3(B). Confirm the official classification and schedule qualified coverage.",
        },
        {
          module: "Fixed-film: trickling filters and RBCs",
          task: "Compute applied load including recycle.",
          example: "A filter receives 0.30 MGD at 140 mg/L BOD plus 0.20 MGD recycle at 15 mg/L. The bed contains 15,000 ft³ of media. What is the total applied BOD per 1,000 ft³?",
          solution: "Forward and return flow-concentration products sum to 42 + 3 = 45. Multiply by 8.34 and divide by 15 for 25.02 lb BOD/day per 1,000 ft³. Exclude internal return when calculating new plant loading.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Check a change in the contact path.",
          example: "A 12,000-gallon basin takes 600 gpm. A displaced baffle reduces the measured effective fraction from 0.8 to 0.5. What is the change in effective time?",
          solution: "Nominal time remains 20 minutes. Effective time drops from 16 to 10 minutes. A steady outlet residual can mask the six-minute loss. Check actual indicator results and arrange an approved repair and response.",
        },
      ],
    },
    {
      id: "b",
      label: "Class B",
      scope: "Use operating records to distinguish a solids inventory problem from an oxygen or sampling problem.",
      source: minnesota,
      steps: [
        {
          module: "Minnesota wastewater operator certification rules",
          task: "Prepare a renewal record.",
          example: "A Class B operator lists 24 approved contact hours in three years. Ten are wastewater-related and 14 are other approved courses. Is that enough?",
          solution: "The total meets 24 hours but at least half must be approved wastewater hours. The minimum is 12, leaving a two-hour subject shortfall. Verify eligible additions and renewal filing with MPCA.",
        },
        {
          module: "Activated sludge",
          task: "Evaluate the winter solids balance.",
          example: "Basin inventory is 24,000 lb. Wasting removes 1,400 lb/day and effluent loses 200 lb/day. If effluent losses double, what happens at unchanged inventory?",
          solution: "The initial solids age is 24,000 ÷ 1,600 = 15 days. It falls to 24,000 ÷ 1,800 = 13.3 days. Inspect secondary losses and temperature before increasing the biomass target. Colder growth can require extra retention.",
        },
        {
          module: "Laboratory",
          task: "Check an apparent BOD improvement.",
          example: "A compliance bottle starts at 8.2 mg/L DO and ends at 7.1. The specified diluted-bottle checks require at least 2 mg/L depletion and 1 mg/L remaining. Can this dilution be used?",
          solution: "Only 1.1 mg/L was depleted. Residual passes but depletion fails. Review the remaining dilutions and quality controls. If no bottle qualifies, follow the approved method, holding limits and reporting procedures.",
        },
      ],
    },
    {
      id: "a",
      label: "Class A",
      scope: "Review reclassification, nitrogen conversion and a multi-day discharge record at a complex facility.",
      source: minnesota,
      steps: [
        {
          module: "Minnesota wastewater operator certification rules",
          task: "Assess an upgrade at permit reissuance.",
          example: "An upgraded plant moves from 75 to 76 assigned points. The manager holds Class B and expected the previous designation to continue through permit reissuance. What must be checked?",
          solution: "The revised total reaches Class A. Rule 9400.0600 addresses reclassification at permit issuance or reissuance. Confirm the decision and qualified coverage with MPCA. A conditional certificate requires separate review.",
        },
        {
          module: "Nutrient removal",
          task: "Estimate the net buffer change.",
          example: "On the same flow basis, 22 mg/L ammonia-N is nitrified and 14 mg/L nitrate-N is denitrified. Initial alkalinity is 200 mg/L as CaCO₃. Use factors of 7.14 consumed and 3.57 recovered per mg N.",
          solution: "Estimated remaining alkalinity is 200 − 22 × 7.14 + 14 × 3.57 = 92.90 mg/L as CaCO₃. Compare measured residual and pH with the estimate and check other acid or alkali inputs.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Review discharge-day averaging.",
          example: "A permit requests the arithmetic mean of three daily concentrations. The values are 12, 15 and 27 mg/L at daily volumes of 2, 2 and 6 MG. Which result belongs in that field?",
          solution: "The arithmetic mean is 54 ÷ 3 = 18 mg/L. Volume weighting would give 21.6 mg/L for a different question. Keep both calculations distinct and check each daily limit separately.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
