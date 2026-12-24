import type { CoursePaths } from "./types";

export default {
  "de-water-distribution": [
    {
      id: "endorsement",
      label: "Base license and distribution endorsement",
      scope: "Use rule 4463 to separate treatment duties from distribution assignments. Check the system rating with Delaware’s Office of Drinking Water before applying. These lessons use a shared distribution bank.",
      source: {
        title: "16 Del. Admin. Code 4463 §4 · Distribution and combined systems",
        url: "https://www.law.cornell.edu/regulations/delaware/16-Del-Admin-Code-SS-4463-4.0",
      },
      steps: [
        {
          module: "Delaware licensing and distribution endorsement",
          task: "Read the pressure attached to a capacity figure.",
          example: "A town’s old application lists a flow at 25 psi. The only current figure is 500 gpm at 20 psi. Can you conclude that a base license covers the distribution job?",
          solution: "Ask the Office of Drinking Water. Section 2 describes base coverage below 500 gpm at 20 psi, and §§4.3–4.4 use greater than 500 at 20 psi. Neither comparison resolves equality. A flow at 25 psi cannot simply be substituted.",
        },
        {
          module: "Pumps and pressure",
          task: "Predict pressure at the end of a temporary feed.",
          example: "The inlet reads 63 psi. The end of the line is 46.2 ft higher, and friction costs another 9 psi. Velocity head is unchanged. What pressure should the far gauge show at this flow?",
          solution: "The rise consumes 46.2 ÷ 2.31 = 20 psi. The estimated residual pressure is 63 − 20 − 9 = 34 psi. Compare with a field reading at that flow and the applicable service requirements.",
        },
        {
          module: "Valves and hydrants",
          task: "Locate an unexpected restriction.",
          example: "At a test flow the hydrant tee holds 54 psi, but the barrel gauge falls to 32 psi. Usually the difference is 3 psi at this flow. What would you check before requesting more plant pressure?",
          solution: "The current drop is 22 psi, or 19 psi above normal. Verify the gauges, elevation and velocity effects. Check the branch valve and hydrant for a restriction using the approved inspection procedure.",
        },
        {
          module: "Disinfection and water quality in distribution",
          task: "Interpret a low residual without guessing the cause.",
          example: "An inlet tap reads 0.80 mg/L free chlorine. A distal sample reads 0.25 mg/L after a long trip to the office. Does the difference measure loss in the main?",
          solution: "The bottle could have lost chlorine on the trip. Repeat promptly in the field, confirm the instrument and compare matched water and demand conditions. Follow up on a verified low result under the utility’s response plan.",
        },
        {
          module: "Distribution math",
          task: "Compare the volumes of two proposed routes.",
          example: "A temporary line has half the inside diameter and twice the length of the main it replaces. At the same flow, how will its theoretical travel time compare?",
          solution: "Halving the diameter reduces area to one quarter. Doubling the length brings volume to half the original. Travel time equals volume divided by flow, so the ideal travel time halves. Check friction separately.",
        },
      ],
    },
    {
      id: "oversight",
      label: "Distribution oversight without plant duties",
      scope: "Section 6.2.4 describes a separate Distribution License. Confirm the credential needed for your actual assignment with the state. These exercises do not establish eligibility or reproduce a state exam.",
      source: {
        title: "16 Del. Admin. Code 4463 §6 · Distribution License qualifications",
        url: "https://www.law.cornell.edu/regulations/delaware/16-Del-Admin-Code-SS-4463-6.0",
      },
      steps: [
        {
          module: "Delaware licensing and distribution endorsement",
          task: "Compare the planned and actual responsibilities.",
          example: "A candidate with a diploma and 18 months of acceptable experience will oversee a distribution network. The manager adds one treatment plant shift per week. Does §6.2.4 cover both roles?",
          solution: "No. The separate Distribution License requires no treatment plant operating responsibilities. The diploma and experience may meet one entry route, but the written exam and other requirements still apply. Recheck the assignment under §4 with the state.",
        },
        {
          module: "Mains, pipe and installation",
          task: "Find every feed to an isolated main.",
          example: "Two end valves are closed. The work area still has pressure, and the record drawing shows a tee leading to another pressure zone. What must the crew establish?",
          solution: "Check the current valve lineup and every possible supply, including the tee. Pressure could also be trapped. Follow the isolation procedure and verify the section is safe before beginning work.",
        },
        {
          module: "Storage",
          task: "Check the margin for a repair.",
          example: "There are 36,000 gallons above the minimum operating level. Customers draw 420 gpm and a temporary source provides 260 gpm. Is that enough for four hours?",
          solution: "Net demand is 160 gpm. Storage lasts 36,000 ÷ 160 = 225 minutes, or 15 minutes short. Provide at least 2,400 additional gallons at these rates and check required pressure, reserves and contingencies.",
        },
        {
          module: "Cross-connection control",
          task: "Identify the direction of flow at a temporary connection.",
          example: "The delivery line to a nonpotable tank is submerged. Its pump can raise tank-side pressure above the public supply. Would a vacuum breaker alone address this?",
          solution: "No. The pump can cause backpressure. A vacuum breaker addresses backsiphonage only. Keep the supply protected and have the required separation or assembly approved for the actual hazard and installation.",
        },
        {
          module: "Sampling, corrosion and regulations",
          task: "Set a repeat-sampling deadline.",
          example: "On Tuesday at 2 p.m. a routine distribution sample is reported total-coliform positive. No extension has been granted. Can the team wait for Thursday’s regular route?",
          solution: "No. Under 40 CFR 141.858 collect at least three repeats by Wednesday at 2 p.m. using the siting plan. Ensure E. coli follow-up on the positive culture and promptly check all reporting obligations.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
