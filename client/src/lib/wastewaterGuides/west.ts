import type { WastewaterGuide } from "./types";

export const westGuides: WastewaterGuide[] = [
  {
    state: "HI",
    stream: "wastewater-treatment",
    credential: "Wastewater treatment plant operator, Grades I–IV",
    status: "state",
    scope: "Hawaiʻi’s Board of Certification sets education and operating experience requirements for each grade. It may issue a temporary certificate to an eligible trainee without an exam.",
    nextStep: "Check your experience and education against section 11-61-4. Ask the Board which documents to submit for your grade.",
    source: {
      title: "Hawaiʻi Department of Health · Chapter 11-61 (PDF)",
      url: "https://health.hawaii.gov/opppd/files/2015/06/11-611.pdf",
    },
    questions: [
      {
        prompt: "A Grade I applicant has a high school diploma. What operating experience does section 11-61-4(a) require for the exam?",
        choices: ["Six months", "One year", "Two years", "Three years"],
        correct: 1,
        explanation: "Grade I requires one year of operating experience. The applicant must provide proof with the application. Section 11-61-2 defines which work counts.",
      },
      {
        prompt: "A basin holds 180,000 gallons. A steady 1.2 million gallons per day passes through it. What is the theoretical detention time?",
        choices: ["0.15 hour", "1.5 hours", "6.7 hours", "3.6 hours"],
        correct: 3,
        explanation: "Divide volume by flow to get 180,000 ÷ 1,200,000 = 0.15 day. Multiply by 24 hours per day to get 3.6 hours.",
      },
      {
        prompt: "After a storm, flow through a secondary clarifier doubles. Its surface area stays the same. Which change could explain more solids in the effluent?",
        choices: [
          "Surface overflow rate doubles, making slow-settling solids more likely to escape.",
          "Detention time doubles, giving the solids longer to settle.",
          "Surface overflow rate falls by half, slowing the upward flow.",
          "The settling area doubles as more water enters the tank.",
        ],
        correct: 0,
        explanation: "Surface overflow rate is flow divided by surface area. Doubling the flow doubles that rate. Particles that settled at the lower rate may now pass over the weir.",
      },
    ],
  },
  {
    state: "HI",
    stream: "wastewater-collection",
    credential: "Collection system operator requirements",
    status: "unconfirmed",
    scope: "Hawaiʻi’s treatment board lists collection courses for education credit. We could not verify a separate statewide collection operator exam or grade system.",
    nextStep: "Ask the hiring utility which credential it requires for sewer or lift station work. Confirm the issuer and exam title before choosing an outline.",
    source: {
      title: "Hawaiʻi Department of Health · Board of Certification",
      url: "https://health.hawaii.gov/wastewater/home/boc/",
    },
    questions: [
      {
        prompt: "A utility asks for a collection credential. What can you establish from the treatment board’s listing of a collection systems correspondence course?",
        choices: [
          "The course satisfies the utility’s hiring requirement.",
          "The course qualifies you to take a Grade I collection exam.",
          "The board lists education credit for that course.",
          "The course replaces treatment plant operating experience.",
        ],
        correct: 2,
        explanation: "The listing identifies an education credit. Check the utility’s requirements separately before using the course as proof of a credential.",
      },
      {
        prompt: "A station normally receives 420 gallons per minute. During two hours of rain it averages 670 gallons per minute. How much extra wastewater arrives over those two hours?",
        choices: ["30,000 gallons", "15,000 gallons", "50,400 gallons", "80,400 gallons"],
        correct: 0,
        explanation: "Subtract the usual flow first. The increase is 670 − 420 = 250 gallons per minute. Over 120 minutes, that adds 30,000 gallons.",
      },
      {
        prompt: "A sewer flow meter shows a sharp rise within minutes of each rainstorm and a quick return to normal afterward. Which source best fits that timing?",
        choices: [
          "Groundwater seeping through submerged pipe joints for days",
          "A steady leak from a nearby water main",
          "A scheduled daily discharge from a commercial laundry",
          "A roof drain connected directly to the sanitary sewer",
        ],
        correct: 3,
        explanation: "A direct connection can deliver rainwater almost immediately. This pattern suggests inflow. Confirm the source through an authorized field investigation.",
      },
    ],
  },
  {
    state: "ID",
    stream: "wastewater-treatment",
    credential: "Wastewater Treatment Operator, Classes I–IV",
    status: "state",
    scope: "Idaho also lists Operator-in-Training, Class I Restricted and Land Application. Very Small Wastewater Systems has separate training and experience requirements.",
    nextStep: "Use section 100 to match your facility and duties to the license. For a lagoon assignment, confirm the exact license and test title with the Board before registering.",
    source: {
      title: "Idaho · Drinking Water and Wastewater Professionals, rule 24.05.01 (PDF)",
      url: "https://adminrules.idaho.gov/rules/current/24/240501.pdf",
    },
    questions: [
      {
        prompt: "Under Idaho’s Land Application rule, which active license must the operator hold and maintain?",
        choices: [
          "Wastewater Collections Operator",
          "Wastewater Laboratory Analyst",
          "Wastewater Treatment Operator",
          "Drinking Water Treatment Operator",
        ],
        correct: 2,
        explanation: "Section 100.03.i specifically requires an active Wastewater Treatment Operator license for wastewater land application.",
      },
      {
        prompt: "A plant receives 0.85 million gallons per day with a biochemical oxygen demand of 200 mg/L. Using a conversion factor of 8.34, what is the daily load to the nearest pound?",
        choices: ["170 lb/day", "1,418 lb/day", "1,668 lb/day", "1,962 lb/day"],
        correct: 1,
        explanation: "Multiply flow in million gallons per day by concentration in mg/L and 8.34. The result is 0.85 × 200 × 8.34 = 1,417.8 lb/day, which rounds to 1,418 lb/day.",
      },
      {
        prompt: "A facultative lagoon has abundant algae. On a sunny day, when would you usually expect the lowest dissolved oxygen near the surface?",
        choices: ["Just before sunrise", "At solar noon", "In late afternoon", "Just after sunset"],
        correct: 0,
        explanation: "Respiration consumes oxygen throughout the night while photosynthesis stops in darkness. Oxygen often reaches its daily low just before daylight restores photosynthesis.",
      },
    ],
  },
  {
    state: "ID",
    stream: "wastewater-collection",
    credential: "Wastewater Collections Operator, Classes I–IV",
    status: "state",
    scope: "Idaho licenses collection operators separately from treatment operators. The collection pathway also includes Operator-in-Training and Class I Restricted.",
    nextStep: "Check the class your system requires. Compare your on-site hours and training with section 100.03, including any restrictions on where you can work.",
    source: {
      title: "Idaho · Drinking Water and Wastewater Professionals, rule 24.05.01 (PDF)",
      url: "https://adminrules.idaho.gov/rules/current/24/240501.pdf",
    },
    questions: [
      {
        prompt: "A worker holds an Idaho Class I Restricted collection license. What limits its use when the worker changes employers?",
        choices: [
          "It covers only systems in the same county.",
          "It covers only systems with the same design flow.",
          "It transfers to any Class I collection system.",
          "It applies to a specific system.",
        ],
        correct: 3,
        explanation: "Section 100.03.d limits the restricted license to a specific system. Confirm the credential required at the new system before assuming responsibility.",
      },
      {
        prompt: "A gravity sewer drops 1.8 feet over a horizontal run of 600 feet. What is its slope as a percentage?",
        choices: ["0.003%", "0.03%", "0.30%", "3.00%"],
        correct: 2,
        explanation: "Divide the drop by the horizontal distance using the same units. The ratio is 1.8 ÷ 600 = 0.003. Multiply by 100 to get 0.30%.",
      },
      {
        prompt: "Surface observations show a surcharged upstream manhole and unusually low flow at the next manhole downstream. The intervening gravity reach has no branches. Where should the crew first investigate a possible obstruction?",
        choices: [
          "In the reach immediately above the surcharged manhole",
          "Between the two observed manholes",
          "Below the low-flow manhole",
          "At the treatment plant discharge",
        ],
        correct: 1,
        explanation: "An obstruction in the intervening reach can back up flow at its inlet while restricting flow at its outlet. The change in conditions helps narrow the inspection area.",
      },
    ],
  },
  {
    state: "WA",
    stream: "wastewater-treatment",
    credential: "Wastewater treatment plant operator, Groups I–IV",
    status: "state",
    scope: "Washington offers full and operator-in-training (OIT) certificates. Applicants without full certification can apply for Group I OIT. Full certificate holders can apply for OIT one group higher.",
    nextStep: "Compare your education and experience with Tables 2 and 3 in chapter 173-230 WAC. Confirm your eligibility with the Department of Ecology.",
    source: {
      title: "Washington · Chapter 173-230 WAC",
      url: "https://app.leg.wa.gov/WAC/default.aspx?cite=173-230&full=true",
    },
    questions: [
      {
        prompt: "An operator with full Group II certification meets the education and experience requirements for the next OIT level. Which OIT application can the operator submit?",
        choices: ["Group III OIT", "Group I OIT", "Group II OIT", "Group IV OIT"],
        correct: 0,
        explanation: "WAC 173-230-260(1)(a) allows a full certificate holder to apply for OIT one level above the current full certificate. For Group II, that is Group III OIT.",
      },
      {
        prompt: "A one-liter mixed liquor sample settles to 240 mL in 30 minutes. The mixed liquor suspended solids concentration is 3,000 mg/L. What is the sludge volume index?",
        choices: ["0.08 mL/g", "8 mL/g", "80 mL/g", "720 mL/g"],
        correct: 2,
        explanation: "Convert 3,000 mg/L to 3 g/L. Divide the settled volume per liter by the solids concentration. The index is 240 mL/L ÷ 3 g/L = 80 mL/g.",
      },
      {
        prompt: "Effluent ammonia rises as aeration basin dissolved oxygen falls sharply. An independent reading confirms the drop. Which process should the operator investigate first?",
        choices: [
          "Gravity thickening of primary sludge",
          "Aerobic conversion of ammonia to nitrate",
          "Screening of influent debris",
          "Settling of grit in the headworks",
        ],
        correct: 1,
        explanation: "Nitrifying organisms need oxygen to oxidize ammonia. A drop in available oxygen can slow nitrification. Check the aeration records and ammonia trend together.",
      },
    ],
  },
  {
    state: "WA",
    stream: "wastewater-collection",
    credential: "Wastewater Collection Specialist, Levels I–IV",
    status: "voluntary",
    scope: "The Washington Wastewater Collection Personnel Association (WWCPA) runs a voluntary program. Specialist in Training and Specialist I use the Specialist I exam. Specialist IV requires an oral exam.",
    nextStep: "Review sections 7.1–7.6 of the WWCPA bylaws for the education, experience and exam requirements at your level. Check which level your employer requests.",
    source: {
      title: "WWCPA · Qualifications for certification, section 7",
      url: "https://www.wastewatercpa.com/articles.html",
    },
    questions: [
      {
        prompt: "An applicant qualifies for Wastewater Collection Specialist in Training (WWC-SIT). Which examination does WWCPA require?",
        choices: [
          "A separate trainee examination",
          "The Specialist II examination",
          "The Group I treatment examination",
          "The Specialist I examination",
        ],
        correct: 3,
        explanation: "Section 7.1 requires the Specialist I examination for WWC-SIT. The trainee and Specialist I credentials have different experience requirements.",
      },
      {
        prompt: "One pump lowers the wet well volume by 600 gallons in three minutes while wastewater enters at a steady 80 gallons per minute. What is the pump discharge rate?",
        choices: ["120 gpm", "200 gpm", "280 gpm", "680 gpm"],
        correct: 2,
        explanation: "The stored volume falls by 600 ÷ 3 = 200 gallons per minute. The pump also removes the incoming 80 gallons per minute, giving 280 gpm.",
      },
      {
        prompt: "A supervisor is ranking sewer reaches for preventive maintenance. Which pair of factors best captures the risk of a service failure?",
        choices: [
          "Likelihood of failure and consequences of failure",
          "Pipe diameter and number of manholes",
          "Length of the reach and distance from the maintenance yard",
          "Installation date and inspection cost",
        ],
        correct: 0,
        explanation: "Failure likelihood reflects condition and service history. Consequences include backups, affected customers and environmental harm. Consider both when setting priorities.",
      },
    ],
  },
];
