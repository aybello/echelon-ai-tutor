import type { WastewaterGuide } from "./types";

export const collectionGuides: WastewaterGuide[] = [
  {
    state: "AR",
    stream: "wastewater-collection",
    credential: "Arkansas collection operator preparation",
    status: "voluntary",
    scope: "A utility may ask for voluntary collection certification through the Arkansas Water Environment Association (AWEA). Arkansas DEQ regulates treatment plant operators separately.",
    nextStep: "Confirm the credential with the employer and current availability with AWEA. If your duties include treatment decisions, check the facility process and licensing requirements with DEQ.",
    source: {
      title: "Arkansas DEQ · Treatment operator and facility definitions, § 22-103",
      url: "https://adeq.state.ar.us/regs/files/car/8CARpt.22.pdf",
    },
    questions: [
      {
        prompt: "An Arkansas employer requests proof of a specific voluntary collection credential. Which document most directly shows whether a licensed treatment operator holds that credential?",
        choices: [
          "The treatment plant’s classification letter",
          "The operator’s treatment license renewal receipt",
          "A current collection certificate from the requested issuer showing the class earned",
          "A distribution operator training transcript",
        ],
        correct: 2,
        explanation: "The employer can compare the issuer, class and validity of the collection certificate against the job requirement. A state treatment license alone does not establish that separate award.",
      },
      {
        prompt: "A survey shows an upstream sewer invert at 412.8 ft and a downstream invert at 410.4 ft. The horizontal distance is 600 ft. What is the pipe slope as a percentage?",
        choices: ["0.04%", "0.40%", "2.40%", "4.00%"],
        correct: 1,
        explanation: "The invert is the inside bottom of the pipe. The drop is 412.8 − 410.4 = 2.4 ft. Divide by the horizontal distance and multiply by 100 to get 2.4 ÷ 600 × 100 = 0.40%.",
      },
      {
        prompt: "After cleaning, a camera shows a pool that begins and ends at the same two joints on repeated dry-weather inspections. The downstream pipe runs freely. What should the crew investigate first?",
        choices: [
          "A blockage in the downstream interceptor",
          "A single leaking service tap",
          "A submerged outlet at the treatment plant",
          "A localized sag in the sewer profile",
        ],
        correct: 3,
        explanation: "A low section can hold water between two higher points even with a clear downstream path. Check the invert profile to confirm the sag before selecting a repair.",
      },
    ],
  },
  {
    state: "DE",
    stream: "wastewater-collection",
    credential: "Delaware collection system work",
    status: "unconfirmed",
    scope: "Delaware’s Department of Natural Resources and Environmental Control (DNREC) publishes licensing requirements for wastewater treatment facilities. We could not confirm a separate statewide collection exam or grade list.",
    nextStep: "Give DNREC and your employer a description of your duties. Ask which credential, if any, applies to your position before selecting an exam.",
    source: {
      title: "DNREC wastewater operator licensing and contacts",
      url: "https://dnrec.delaware.gov/water/commercial-government/wastewater-facilities/operators/",
    },
    questions: [
      {
        prompt: "A Delaware job posting covers sewer cleaning and pump station inspections. It asks for an operator credential without specifying the exam. What information would best resolve the ambiguity?",
        choices: [
          "The certifying body and exact credential required for those duties",
          "The treatment license level of the nearest plant supervisor",
          "The operating permit number of the receiving treatment plant",
          "The collection grade used for a similar position in a neighboring state",
        ],
        correct: 0,
        explanation: "The duties and issuing authority determine which requirements to check. The DNREC treatment licensing page alone does not establish a collection grade for this role.",
      },
      {
        prompt: "During a three-hour storm, a meter records 91,000 US gal. Comparable dry-weather flow averages 220 US gal/min. About how much additional water passed the meter during the storm?",
        choices: ["13,200 US gal", "39,600 US gal", "51,400 US gal", "90,340 US gal"],
        correct: 2,
        explanation: "Three hours is 180 minutes. The expected dry-weather volume is 220 × 180 = 39,600 US gal. Subtract it from 91,000 to get 51,400 US gal of excess flow.",
      },
      {
        prompt: "In a coastal service area, nighttime sewer flow stays elevated for days after rain. Cameras show clear water seeping through joints below the water table. Which mechanism best explains the observations?",
        choices: [
          "Direct inflow from a roof leader",
          "Groundwater infiltration through defective joints",
          "Discharge from a scheduled industrial wash cycle",
          "Surface runoff through openings in a manhole cover",
        ],
        correct: 1,
        explanation: "Groundwater can enter defective joints while the water table remains high. Visible seepage and a slow return to normal flow support infiltration. Direct runoff usually responds more quickly to rainfall.",
      },
    ],
  },
  {
    state: "FL",
    stream: "wastewater-collection",
    credential: "FW&PCOA wastewater collection",
    status: "voluntary",
    scope: "Past Florida Water and Pollution Control Operators Association (FW&PCOA) notices describe voluntary collection certification. Florida DEP separately licenses domestic wastewater treatment plant operators. This guide covers lift stations and Florida storm response.",
    nextStep: "Confirm current levels and application requirements with FW&PCOA. Check Florida DEP licensing requirements if you will also operate a treatment plant.",
    source: {
      title: "Florida DEP emergency preparedness and response",
      url: "https://floridadep.gov/water/water-compliance-assurance/content/emergency-response",
    },
    questions: [
      {
        prompt: "After a hurricane, a Florida utility needs equipment from neighboring utilities to restore wastewater pumping. Which network coordinates this kind of mutual aid?",
        choices: [
          "The DEP operator certification program",
          "The State Watch Office spill hotline",
          "The DEP wastewater permit program",
          "Florida’s Water-Wastewater Agency Response Network (FlaWARN)",
        ],
        correct: 3,
        explanation: "FlaWARN coordinates mutual aid between utilities. After a storm, utilities can record operational status and request help through WATER Tracker. Spill notifications follow a separate process.",
      },
      {
        prompt: "A lift station pump draws the wet well down by 1,800 US gal in six minutes. Inflow averages 120 US gal/min during the test. What is the pump’s average discharge rate?",
        choices: ["420 US gal/min", "300 US gal/min", "180 US gal/min", "720 US gal/min"],
        correct: 0,
        explanation: "Stored volume falls at 1,800 ÷ 6 = 300 US gal/min. The pump also removes the incoming 120 US gal/min, so it discharges 300 + 120 = 420 US gal/min.",
      },
      {
        prompt: "At pump shutdown, the wet well level jumps up as the discharge flow meter briefly shows reverse flow. The inlet flow stays steady. Which component should the crew investigate first?",
        choices: ["The pump start float", "The wet well vent", "The discharge check valve", "The inlet flow sensor"],
        correct: 2,
        explanation: "A check valve should close when the pump stops. If it fails to seat, wastewater can drain back from the force main and refill the wet well, shortening the time to the next start.",
      },
    ],
  },
  {
    state: "IN",
    stream: "wastewater-collection",
    credential: "Indiana voluntary collection preparation",
    status: "voluntary",
    scope: "Indiana Water Environment Association (IWEA) materials describe voluntary certification for collection operators. Indiana’s state treatment operator certification follows a separate process.",
    nextStep: "Use Education → Certification Exams on IWEA’s website. Confirm the current class, study outline and required experience. Record the decisions you made and who can verify them.",
    source: {
      title: "IWEA · Education and certification exams",
      url: "https://indianawea.org/",
    },
    questions: [
      {
        prompt: "An Indiana applicant supervised a crew and made decisions about collection system operations. Which application entry best documents direct operating responsibility?",
        choices: [
          "The job title and number of direct reports",
          "The operating decisions made, responsibility held and dates of service",
          "The crew’s combined years of employment and safety training",
          "The pump stations served and the total length of sewer maintained",
        ],
        correct: 1,
        explanation: "A reviewer can check the decisions against dates and operating records. A job title and head count alone do not identify who directed the work.",
      },
      {
        prompt: "A utility schedules 12% of its 75 miles of sewer for inspection this year. Crews have completed 31,680 ft. How many miles remain in the annual target? Use 5,280 ft per mile.",
        choices: ["3 miles", "6 miles", "9 miles", "15 miles"],
        correct: 0,
        explanation: "The annual target is 0.12 × 75 = 9 miles. The crew has inspected 31,680 ÷ 5,280 = 6 miles. The remaining distance is 9 − 6 = 3 miles.",
      },
      {
        prompt: "A camera crew records a defect 90 ft from manhole B while traveling upstream toward A. The measured reach is 400 ft. How should it be recorded in a database that uses distance downstream from A?",
        choices: ["90 ft from A", "200 ft from A", "490 ft from A", "310 ft from A"],
        correct: 3,
        explanation: "The survey started at the opposite end from the database reference. Subtract the measured offset from the full reach length to get 400 − 90 = 310 ft downstream from A.",
      },
    ],
  },
  {
    state: "KS",
    stream: "wastewater-collection",
    credential: "KWEA Collection Systems, Classes I–IV",
    status: "voluntary",
    scope: "The Kansas Water Environment Association (KWEA) offers voluntary collection certification. Applicants need qualifying employment, a high school diploma or GED, and both the points and experience required for their class.",
    nextStep: "Use the KWEA chart to total your education, training and experience points. Check the separate minimum years of experience before applying.",
    source: {
      title: "KWEA certification requirements and points table",
      url: "https://www.kwea.net/training/certification-requirements.html",
    },
    questions: [
      {
        prompt: "A Kansas operator has 16 qualifying points and one year of qualifying experience. The employment and diploma requirements are met. KWEA lists 16 points and two years for Class III. What is still missing?",
        choices: [
          "Two more education points",
          "A second high school credential",
          "One additional year of qualifying experience",
          "Nothing, because 16 points meet both conditions",
        ],
        correct: 2,
        explanation: "KWEA checks points and experience separately. The applicant has enough points, but only one of the two required years for Class III.",
      },
      {
        prompt: "A 12-inch inside-diameter force main runs full at an average velocity of 3 ft/s. Approximately how much water passes each second? Use π = 3.14.",
        choices: ["0.79 ft³/s", "1.18 ft³/s", "9.42 ft³/s", "2.36 ft³/s"],
        correct: 3,
        explanation: "The diameter is 1 ft, so the radius is 0.5 ft. The area is 3.14 × 0.5² = 0.785 ft². Multiply by 3 ft/s to get 2.355 ft³/s, or about 2.36 ft³/s.",
      },
      {
        prompt: "One sewer reach needs repeated root cutting at nearly the same location. Which follow-up would best distinguish a structural entry point from a recurring buildup of loose debris?",
        choices: [
          "Compare the total hours on the cleaning truck",
          "Review a post-cleaning camera survey for joint gaps and cracks at that location",
          "Compare monthly treatment plant flow totals",
          "Count the service connections along the entire interceptor",
        ],
        correct: 1,
        explanation: "Removing the roots can expose a displaced joint or crack. A camera record tied to a measured location helps the utility decide whether the pipe needs a targeted repair.",
      },
    ],
  },
  {
    state: "MI",
    stream: "wastewater-collection",
    credential: "Michigan collection system classes C1–C4",
    status: "future",
    scope: "Michigan’s EGLE must classify systems first. It expects initial classifications and state exams in mid to late 2028 at the earliest. C1 is the highest class.",
    nextStep: "Check EGLE for your system’s classification and exam dates. MWEA’s separate Collection System Maintenance credential does not replace state certification.",
    source: {
      title: "Michigan EGLE collection system certification updates",
      url: "https://www.michigan.gov/egle/about/organization/water-resources/wastewater/operator-certification/municipal/collection-system-rtb-certs",
    },
    questions: [
      {
        prompt: "A Michigan supervisor is planning for the state’s new collection system rules. What should guide the choice of a state exam for an operator?",
        choices: [
          "EGLE’s system classification and published operator requirements",
          "The operator’s voluntary maintenance grade with the same number",
          "The class of the treatment plant receiving the sewage",
          "The number of pumps at the largest station alone",
        ],
        correct: 0,
        explanation: "EGLE must classify the collection system before the certification requirements apply. Check its implementation updates and the requirements for the operator’s role before choosing an exam.",
      },
      {
        prompt: "A pump station has 30,000 US gal of available storage before its high-level alarm. Inflow is 950 US gal/min and one pump discharges 650 US gal/min. At constant rates, how long until the alarm level is reached?",
        choices: ["32 minutes", "46 minutes", "100 minutes", "150 minutes"],
        correct: 2,
        explanation: "Storage fills at 950 − 650 = 300 US gal/min. The estimated time is 30,000 ÷ 300 = 100 minutes. Conditions can change, so follow the station response plan promptly.",
      },
      {
        prompt: "During a storm, an upstream level sensor indicates that the sewer is full. A second instrument at the same manhole reports a normal depth. What is the most useful first check before relying on either reading?",
        choices: [
          "Average the two reported depths",
          "Compare timestamps, reference elevations and an independent safe level reading",
          "Use the most recently installed instrument",
          "Discard the high reading because the other instrument reads normally",
        ],
        correct: 1,
        explanation: "Different reference elevations or reporting times can produce misleading comparisons. Verify both signals against a safe independent observation while following the utility’s high-level alarm procedure.",
      },
    ],
  },
];
