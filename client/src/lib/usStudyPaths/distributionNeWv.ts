import type { CoursePaths } from "./types";

export default {
  "ne-water-operator-grade-iv": [
    {
      id: "grade-iv",
      label: "Grade IV · Keep a well-fed town supplied during a repair",
      scope: "Distribution practice for Nebraska’s public water system operator license. Grade IV is a whole-system grade. Confirm system class, qualifications and training with the state.",
      source: {
        title: "Nebraska DWEE · Title 179, Chapter 10",
        url: "https://dwee.nebraska.gov/sites/default/files/titles/Title%20179%20Effective%2003-18-2025.pdf",
      },
      steps: [
        {
          module: "Nebraska licensing rules",
          task: "Check who can cover both systems.",
          example: "A town of 1,360 uses unfiltered wells and buys no water. The town next door serves 950 with filtration and wants to share an operator. Is a Grade IV license sufficient for responsible charge of both?",
          solution: "The first system is Class IV. Filtration makes the second Class III. A shared operator needs Grade III or higher. Each town must plan local coordination and allow enough time for travel and duties. Obtain Department approval and arrange shift coverage.",
        },
        {
          module: "Pipe and installation",
          task: "Check a replacement before isolating the main.",
          example: "A contractor brings an 8-inch PVC section to replace an 8-inch iron main. The existing and new pipes have different outside diameters. Can the crew select a coupling by the 8-inch label?",
          solution: "Check the actual outside diameter and condition at each sealing surface against the coupling’s approved ranges. Confirm material compatibility, pressure rating and required restraint before scheduling the outage. The inside diameter matters for water volume.",
        },
        {
          module: "Storage",
          task: "Set a deadline for an alternate supply.",
          example: "With one well offline, the other supplies 145 gpm. The district uses 235 gpm. Only 10,800 gallons remain above the protected reserve. How long can this balance continue? The planned repair takes 150 minutes.",
          solution: "Storage supplies 235 − 145 = 90 gpm. The available volume lasts 10,800 ÷ 90 = 120 minutes. The last 30 minutes would need 2,700 more gallons at that rate. Arrange contingency supply before shutdown and monitor pressure as well as volume.",
        },
        {
          module: "Hydraulics and pressure",
          task: "Estimate pressure at a high service during the isolation.",
          example: "The vented tank surface is 1,285 ft above datum and the service is at 1,204 ft. The alternate route loses 11.7 ft of head. Neglect velocity head. What pressure should the operator expect using 2.31 ft per psi?",
          solution: "The elevation difference gives 81 ft of head. Subtract 11.7 ft to leave 69.3 ft, or 30 psi. Compare that estimate with the actual reading and the system’s minimum operating requirements as the tank level falls.",
        },
        {
          module: "Water quality and sampling",
          task: "Make a release decision after the repair.",
          example: "The isolation held, the repair passed its pressure test and the terminal hydrant runs clear. The required bacteriological bottle reached the laboratory after its holding time. Can the result support release?",
          solution: "A rejected sample leaves a gap in the release evidence. Keep the affected reach under the applicable restrictions, alert the responsible operator, document the rejection and arrange valid resampling. Verify all sanitary release criteria and any reporting duties.",
        },
      ],
    },
  ],
  "wv-water-distribution": [
    {
      id: "wds",
      label: "WDS · Investigate a pressure loss on a purchased-water system",
      scope: "West Virginia Water Distribution System operator practice. The standard route starts with Operator-in-Training certification. Verify the approved course, experience and exam requirements in 64 CSR 4, Table 64-4A.",
      source: {
        title: "West Virginia Secretary of State · Public Water Systems Operators, 64 CSR 4",
        url: "https://apps.sos.wv.gov/adlaw/csr/ruleview.aspx?document=17826",
      },
      steps: [
        {
          module: "West Virginia operator certification rules",
          task: "Match field coverage to the district.",
          example: "A district buys all of its water from a neighboring public system that neither owns nor operates the district. It adds supplemental chlorine. An OIT has logged 1,040 hours since hire, including 80 before the OIT issue date. Can the trainee cover water quality decisions alone?",
          solution: "The district fits WDS. At most 960 hours count so far, leaving at least 40 of the standard 1,000. Even reaching the hours does not issue a credential. Arrange a WDS, Class I or higher operator at least daily and whenever water quality decisions are made.",
        },
        {
          module: "Distribution system components and hydraulics",
          task: "Determine which side of the connection is losing pressure.",
          example: "During a morning draw, a calibrated gauge ahead of the master meter reads 66 psi. A second reads 49 psi immediately after the meter and strainer. The taps have the same elevation and diameter. At this flow the usual drop is 4 psi. What needs investigation?",
          solution: "The observed drop is 17 psi, or 13 psi above baseline. Confirm flow and instrument condition, then investigate the strainer, meter and intervening valves for extra resistance. Compare the supplier’s upstream pressure with its own trend separately.",
        },
        {
          module: "Valves and hydrants",
          task: "Verify a proposed isolation before opening the line.",
          example: "A mapped reach contains about 900 gallons. After the crew closes its boundary valves, a controlled test outlet passes 1,500 gallons and the pressure remains steady. There is no connected storage. Can the crew open the strainer?",
          solution: "No. The outlet has passed 600 gallons more than the reach holds and pressure is sustained. Treat the line as live. Trace possible alternate feeds and passing valves, then verify safe isolation and depressurization at the work area under the energy-control procedure.",
        },
        {
          module: "Backflow and cross-connection control",
          task: "Recognize a hazard even with positive pressure.",
          example: "A customer’s unprotected process connection is at 38 psi while the service pressure dips to 28 psi. A supervisor says there was no vacuum, so flow could not reverse. What does the pressure difference show?",
          solution: "The process side has a 10 psi advantage. Backpressure can push fluid toward the supply through the connection even with positive service pressure. Activate the incident plan, secure the hazard and identify potentially affected customers. Confirm whether any contamination entered through the connection.",
        },
        {
          module: "Sampling, corrosion and regulations",
          task: "Resolve a sample identity discrepancy.",
          example: "Two incident samples were collected in different streets. The laboratory report and field sheet disagree on one bottle’s site number. Can the district use the result to clear either street?",
          solution: "Keep both original records and resolve the identifier with the collector and laboratory using labels, times and custody records. Notify the responsible operator and arrange replacement sampling if necessary. A result of uncertain origin cannot establish conditions on a particular street.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
