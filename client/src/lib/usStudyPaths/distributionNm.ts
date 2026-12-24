import type { CoursePaths } from "./types";

export default {
  "nm-water-distribution-ds1": [{
    id: "ds1",
    label: "Water Distribution Level 1 (DS1)",
    scope: "Practice for the New Mexico DS1 distribution assignment. Confirm your water source, treatment and population with NMED before choosing a level. DS2 and DS3 have separate requirements.",
    source: {
      title: "NMED · Distribution certification, guidebooks and renewal",
      url: "https://www.env.nm.gov/drinking_water/certification-renewal-requirements/",
    },
    steps: [
      {
        module: "Regulations",
        task: "Find the right row and column in the distribution table.",
        example: "Two systems serve 2,800 people each. One distributes unchlorinated groundwater. The other chlorinates its groundwater. Does the table list DS1 for both?",
        solution: "Only the first. In 20.7.4.12(B) NMAC, the 501 to 5,000 column lists DS1 for unchlorinated groundwater and DS2 for chlorinated groundwater. The size alone cannot settle the choice.",
      },
      {
        module: "Cross connections",
        task: "Trace where a contaminant could travel during a pressure loss.",
        example: "A hose is submerged in a mixing tank. A nearby main break pulls the service below atmospheric pressure. What can happen even with the mixing pump off?",
        solution: "The hose creates a cross-connection. Atmospheric pressure on the tank can push liquid back toward the supply. This is backsiphonage. Verify approved protection for the hazard before use.",
      },
      {
        module: "Distribution",
        task: "Separate elevation loss from friction.",
        example: "A main reads 64 psi. Its delivery point is 23.1 ft higher. Friction costs 5 psi at the test flow. With equal velocity heads and 2.31 ft per psi, what pressure reaches the delivery point?",
        solution: "The rise uses 23.1 ÷ 2.31 = 10 psi. Friction costs another 5 psi, leaving 64 − 10 − 5 = 49 psi. At rest the friction term disappears.",
      },
      {
        module: "Mechanical systems",
        task: "Check the measured pump output against the power supplied.",
        example: "A booster moves 330 gpm against 96 ft of head. The shaft receives 10 hp. What fraction reaches the water?",
        solution: "Water horsepower is 330 × 96 ÷ 3,960 = 8 hp. The water receives 8 ÷ 10 = 80% of shaft power. The motor’s electrical losses are outside this calculation.",
      },
      {
        module: "Storage",
        task: "Use a dropping tank level to reconstruct demand.",
        example: "A tank receives 110 gpm but loses 3,600 gallons of storage in 30 minutes. Its only outlet supplies the zone. What is average zone demand?",
        solution: "Storage supplied 3,600 ÷ 30 = 120 gpm in addition to the pump. Demand was 110 + 120 = 230 gpm. A falling level means the outlet flow was greater than the inflow.",
      },
      {
        module: "Water characteristics",
        task: "Interpret an indicator result and choose the next action.",
        example: "A routine distribution sample is positive for total coliform. The water looks clear. Can the operator close the report or identify the contamination source?",
        solution: "Neither. Follow the approved sampling plan immediately for E. coli analysis and repeat sampling. Check reporting and assessment triggers. The total coliform result alone cannot identify the source.",
      },
    ],
  }],
} satisfies CoursePaths;
