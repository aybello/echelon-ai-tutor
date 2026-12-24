import type { CoursePaths } from "./types";

export default {
  "pa-class-e-water-distribution": [
    {
      id: "class-e",
      label: "Class E · Bring a pressure zone back into service",
      scope: "Prepare for Pennsylvania’s stand-alone drinking water distribution exam. Check DEP’s current eligibility requirements and any additional treatment subclassifications for your duties. Wastewater collection has a separate E4 exam.",
      source: {
        title: "Pennsylvania DEP · Operator Certification Program Handbook, Appendix A, page 54 (PDF)",
        url: "https://www.pa.gov/content/dam/copapwp-pagov/en/dep/documents/business/water/bureausafedrinkingwater/operatorcertification/operators/documents/391-2300-001.pdf",
      },
      steps: [
        {
          module: "Network components",
          task: "Check responsibility and the alternate supply before isolation.",
          example: "A Class B treatment operator is asked to make a distribution process-control decision during a main repair. A map shows an alternate supply, but its boundary valve was closed yesterday. Can the crew rely on either assumption?",
          solution: "Verify a current Class E certificate and owner designation as an available operator under 25 Pa. Code §§ 302.104 and 302.1002. Confirm valve positions and evaluate supply, pressure and water quality through the alternate route before isolation. A line on the map cannot confirm service to critical customers.",
        },
        {
          module: "Hydraulics",
          task: "Distinguish hydraulic head from nozzle pressure.",
          example: "A pressurized gauge on a non-discharging hydrant reads 64 psi before the test and 49 psi while another hydrant flows. A clinic is 30 ft higher. Allow another 4 psi of friction to reach it. What pressure is estimated at the clinic during flow?",
          solution: "Start with the 49 psi residual. The elevation rise costs 30 × 0.433 = 12.99 psi. Subtract another 4 psi for friction to get 32.01 psi. Verify actual pressure at the critical connection against the operating plan. The 15 psi test drawdown is already reflected in the residual.",
        },
        {
          module: "Storage",
          task: "Check the reserve before committing to an outage window.",
          example: "Only 54,000 gallons remain above the protected reserve. The alternate feed provides 420 gpm against 780 gpm demand. The proposed isolation will last three hours. Is there enough usable volume?",
          solution: "Storage supplies 780 − 420 = 360 gpm. The 54,000 gallons last 150 minutes. Three hours require 64,800 gallons, a shortfall of 10,800 gallons. Arrange another supply or shorten the isolation and verify pressure and contingency margins before proceeding.",
        },
        {
          module: "Water quality and monitoring",
          task: "Separate the emergency report from clearance after repairs.",
          example: "At 10:20 the supplier discovers a loss of positive pressure and suspects a high risk of contamination. At 10:45 pressure returns. What deadline still applies and what must be addressed before restoring the repaired line?",
          solution: "Activate the incident plan immediately. Report to DEP by 11:20 under § 109.701(a)(3). Restoring pressure does not restart the clock. Address public protection, the repair disinfection requirements in § 109.711(b), required monitoring and release criteria. Document the affected customers, findings and actions.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
