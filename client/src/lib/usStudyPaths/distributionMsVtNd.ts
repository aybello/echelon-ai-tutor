import type { CoursePaths } from "./types";

export default {
  "ms-water-distribution": [
    {
      id: "class-e",
      label: "Class E · Follow a purchased supply",
      scope: "Track a small system from the wholesale meter to a low-residual complaint.",
      source: {
        title: "MSDH · Rules 2.2.1, 2.3.5 and 2.4",
        url: "https://msdh.ms.gov/resources/media/3275.pdf",
      },
      steps: [
        {
          module: "Mississippi operator certification rules",
          task: "Check what happens after the master meter.",
          example: "A district buys all its water. It pumps to a tower and operates mains and meters without treating the water. Would adding chlorine change the system classification?",
          solution: "The current system fits Class E. Adding chlorine would introduce treatment and point to Class D if that were the only process. A worker assigned solely to distribution can still fit Class E. Confirm coverage before changing duties.",
        },
        {
          module: "Meters and services",
          task: "Reconcile a delivery across the district boundary.",
          example: "The wholesale meter shows 62,000 gal delivered today. The tower gained 8,000 gal and customers recorded 51,000 gal. What volume remains to investigate?",
          solution: "Subtract the storage gain before comparing meters. The district delivered 62,000 − 8,000 = 54,000 gal beyond storage. The 3,000 gal difference can include flushing, mismatched reading times, meter error and leakage.",
        },
        {
          module: "Water quality in the distribution system",
          task: "Follow up on a low reading at the edge of town.",
          example: "The master meter tap reads 1.1 mg/L free chlorine, the tower outlet reads 0.8 and a low-use branch reads 0.1. What should the operator check before proposing booster treatment?",
          solution: "Verify the samples and test method, compare readings along the branch and review turnover and valve positions. Follow the response plan for low residual. Investigate pressure events and contamination promptly. Any new feed point needs approval and appropriate operator coverage.",
        },
      ],
    },
  ],
  "vt-water-distribution": [
    {
      id: "class-d",
      label: "Class D · Restore a hillside zone",
      scope: "Review distribution coverage, a winter pressure complaint and the decision to return a repaired main to service.",
      source: {
        title: "Vermont Water Supply Rule · §12.8.5",
        url: "https://dec.vermont.gov/sites/dec/files/documents/Final%20Water%20Supply%20Rule%20Effective%201.1.2026.pdf",
      },
      steps: [
        {
          module: "Vermont operator certification rules",
          task: "Read both the population and the system description.",
          example: "A Vermont community system treats its own water and serves 720 people in two pressure zones. Can it rely solely on the treatment credential when the Class D transition applies?",
          solution: "With at least 500 people and multiple pressure zones, §12.8.5 calls for distribution coverage alongside treatment. By July 1, 2029 verify a dual-qualified operator or separate coverage, including any eligible system-specific legacy certification, with DEC.",
        },
        {
          module: "Pumping, pressure and hydraulics",
          task: "Account for elevation before diagnosing a leak.",
          example: "A lower gauge reads 62 psi. A second gauge is 69.3 ft higher. Both are in the same open zone with negligible flow. What static reading would you predict uphill?",
          solution: "Elevation consumes 69.3 ÷ 2.31 = 30 psi, leaving about 32 psi uphill. A much larger difference during flow calls for a separate check of restrictions, valve positions and friction.",
        },
        {
          module: "Main installation, repair and disinfection",
          task: "Make a return-to-service decision.",
          example: "A break leaves a main open to muddy trench water. After repairs the discharge looks clear. Is that enough to reopen the zone?",
          solution: "No. Treat the event as possible contamination. Keep the affected section controlled, escalate under the response plan and determine required notification, disinfection, flushing and sampling. Obtain clearance under the approved procedure before restoring service.",
        },
      ],
    },
  ],
  "nd-water-distribution": [
    {
      id: "grade-ia",
      label: "Grade IA · Maintain a small supply",
      scope: "Trace a winter service complaint in a town that buys its water.",
      source: {
        title: "North Dakota · NDAC 33.1-19-01",
        url: "https://ndlegis.gov/prod/acdata/pdf/33.1-19-01.pdf",
      },
      steps: [
        {
          module: "North Dakota certification rules",
          task: "Separate a small system from an entry credential.",
          example: "A town serves 420 year-round residents with a simple network. The applicant finished high school and has seven months of acceptable Class IA experience. What does that establish?",
          solution: "Class IA is the population starting point. Seven months clears the six-month Grade IA experience minimum. Check the assigned system class, examination and issued certificate before assigning direct responsible charge.",
        },
        {
          module: "Service lines and tapping",
          task: "Trace an individual service.",
          example: "Only one home has no water. A neighboring meter shows normal flow and the service drawing identifies a copper-to-plastic replacement. What records help locate the problem?",
          solution: "Use measured ties for the tap and curb stop and the tracer wire to follow the plastic service. Confirm the extent of the outage and arrange authorized checks. Complete utility locates before excavation.",
        },
        {
          module: "Fire hydrants",
          task: "Protect the next hydrant after use.",
          example: "A dry-barrel hydrant has approved plugged drains because groundwater rises seasonally. Why is the normal automatic drain check insufficient in freezing weather?",
          solution: "Plugging removes the groundwater pathway but leaves water in the barrel. Arrange pump-out after use under the approved procedure, verify the barrel is empty and record its status for the next crew.",
        },
      ],
    },
    {
      id: "grade-i",
      label: "Grade I · Trace a booster alarm",
      scope: "Read field instruments and decide whether to investigate controls or the hydraulic system.",
      source: {
        title: "North Dakota · NDAC 33.1-19-01",
        url: "https://ndlegis.gov/prod/acdata/pdf/33.1-19-01.pdf",
      },
      steps: [
        {
          module: "North Dakota certification rules",
          task: "Check the experience record.",
          example: "A Grade I applicant has a diploma and 13 months of acceptable operation, all at a Class IA system. Does that satisfy the standard Grade I route?",
          solution: "Grade I requires a year at Class I or higher under the standard route. More than a year at IA still misses the class requirement. Refer any exception request to the Department.",
        },
        {
          module: "Pumps and pumping stations",
          task: "Compare independent readings at the same tap.",
          example: "A controller shows a pressure dip before each extra pump start. A calibrated recording gauge at that point shows no dip over the same intervals. Where should the investigation begin?",
          solution: "Check sensor calibration, the signal path and timestamps before changing pump setpoints. A faulty signal can generate real starts. Keep automatic-start hazards controlled during service.",
        },
        {
          module: "Pipe, installation and hydraulics",
          task: "Predict downstream pressure during flow.",
          example: "Header pressure is 68 psi. The remote gauge is 46.2 ft higher and pipe friction costs 23.1 ft of head. Assume equal velocity and no intervening pump. What reading is expected?",
          solution: "The combined difference is 69.3 ft, or 30 psi. Expect 68 − 30 = 38 psi. Compare at the same flow and time before treating a deviation as evidence of a restriction.",
        },
      ],
    },
    {
      id: "grade-ii",
      label: "Grade II · Manage a peak-demand shift",
      scope: "Connect staffing, storage reserves and monitoring decisions before planned work.",
      source: {
        title: "North Dakota · NDAC 33.1-19-01",
        url: "https://ndlegis.gov/prod/acdata/pdf/33.1-19-01.pdf",
      },
      steps: [
        {
          module: "North Dakota certification rules",
          task: "Count responsible time within the operating total.",
          example: "A candidate has two years of postsecondary education and 26 qualifying months at Class I or higher, including nine months in direct responsible charge. Is the standard Grade II experience requirement met?",
          solution: "The total exceeds two years. The year in direct responsible charge is still three months short. Extra time in a supporting role cannot fill that requirement.",
        },
        {
          module: "Reservoirs and storage",
          task: "Protect the reserve during the outage.",
          example: "The tank holds 168,000 gal. Reserve is 96,000 gal and net draw is 300 gpm. Can the crew count on five hours at that rate?",
          solution: "Only 72,000 gal is available. At 300 gpm that is 240 minutes, or four hours, before reaching reserve. Replan the outage with a margin and check pressure at the highest service.",
        },
        {
          module: "Drinking water regulations and sampling",
          task: "Respond to a positive repeat.",
          example: "A routine total coliform-positive sample was E. coli-negative. One required repeat is E. coli-positive. Can the operator simply schedule another routine round?",
          solution: "This combination violates the E. coli MCL. Initiate the emergency response and state reporting immediately. Consult the state and issue Tier 1 public notice as soon as practical, within 24 hours of learning of the violation.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
