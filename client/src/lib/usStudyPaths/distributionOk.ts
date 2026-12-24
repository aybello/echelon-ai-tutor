import type { CoursePaths } from "./types";

export default {
  "ok-water-distribution": [
    {
      id: "technician",
      label: "Class T · Investigate a neighborhood pressure complaint",
      scope: "Water distribution practice for Oklahoma’s combined Distribution and Collection Technician credential. Also review wastewater collection. Confirm approved training and eligibility with DEQ.",
      source: {
        title: "Oklahoma DEQ · Chapter 710, operator and technician certification",
        url: "https://oklahoma.gov/content/dam/ok/en/deq/documents/rules/710.pdf",
      },
      steps: [
        {
          module: "Oklahoma operator certification rules",
          task: "Check who can lead the response.",
          example: "The district has a Class T technician and a registered non-certified helper available. Can the technician take responsible charge while the operator is away and supervise the helper by phone?",
          solution: "No. Class T work requires general supervision by an appropriately certified operator. The helper needs a certified operator present for direct supervision. Arrange appropriate coverage before dispatching the pair. See OAC 252:710-1-4, 5-55 and 5-59.",
        },
        {
          module: "Distribution system components and hydraulics",
          task: "Separate a pressure loss from an elevation difference.",
          example: "Two taps on a uniform feeder are 23.1 ft apart in elevation. During a steady test the lower upstream tap reads 62 psi and the upper tap reads 39 psi. Velocity is equal and no pump or pressure control lies between them. How much of the drop needs another explanation?",
          solution: "The measured drop is 23 psi. The rise accounts for 23.1 ÷ 2.31 = 10 psi. That leaves 13 psi of loss along the path. Compare with past tests at the same flow before concluding that a new restriction has developed.",
        },
        {
          module: "Valves and hydrants",
          task: "Localize excess loss without disturbing the network.",
          example: "During the same test two equal-elevation gauges immediately across a valve on uniform pipe show a 9 psi drop. The baseline at this flow is 1 psi. The control screen shows fully open. What deserves a field check?",
          solution: "The valve accounts for 8 psi more loss than usual. Verify the gauges, valve identity and actual travel under the utility procedure. An open signal may disagree with the position of the closure member. Do not change the lineup on the strength of that signal alone.",
        },
        {
          module: "Storage facilities",
          task: "Estimate how long routine storage can cover the shortfall.",
          example: "A second feed supplies 420 gpm while district use is 600 gpm. Storage above the protected reserve is 16,200 gallons. How long until the reserve is reached if rates hold?",
          solution: "The deficit is 600 − 420 = 180 gpm. At that rate 16,200 ÷ 180 = 90 minutes remain above the reserve. Alert the operator now and track actual levels and pressures. Conditions can deteriorate sooner if demand rises.",
        },
        {
          module: "Disinfection and water quality in distribution",
          task: "Assess a brief pressure reversal.",
          example: "A logger on a branch records negative gauge pressure during the incident. The branch contains a leaking joint in a wet trench. After recovery, one tap runs clear and shows chlorine residual. Is that enough to rule out intrusion?",
          solution: "No. The joint provided a pathway while the pressure gradient could draw external water inward. Preserve the time and location data, notify the responsible operator and follow the incident plan for affected services, sampling and communication. A later tap reading cannot reconstruct the event.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
