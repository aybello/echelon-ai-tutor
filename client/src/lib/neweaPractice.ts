import type { NeweaGrade } from "./newea";

// June 2026 NEWEA collection systems brochure, p. 11. Keep published
// percentages (including the 99% sum) separate from sample question counts.
export const neweaBrochure = "https://www.newea.org/wp-content/uploads/2026/06/CS-BROCHURE-Rev-06_2026-1.pdf#page=11";
export const topics = [
  "Equipment",
  "Sewer operation and restoration",
  "Lift stations",
  "Monitoring and evaluation",
  "Math, safety and administration",
] as const;
export const weights = {
  I: [28, 20, 14, 19, 19],
  II: [21, 22, 15, 26, 16],
  III: [23, 18, 15, 23, 20],
  IV: [19, 21, 18, 16, 26],
} as const satisfies Record<NeweaGrade, readonly number[]>;

type Question = {
  prompt: string;
  choices: [string, string, string, string];
  correct: 0 | 1 | 2 | 3;
  explanation: string;
};

// Original practice in topic order. These are free examples, outside
// the registered course banks and the paid quiz and assessment engines.
export const practice: Record<NeweaGrade, Question[]> = {
  I: [
    {
      prompt: "Before a sewer camera survey, a crew zeros the footage counter and pays out 100 ft of cable along a measured test course. The display reads 91 ft on two trials. Which part of the camera system should the crew check first?",
      choices: [
        "The camera head's self-leveling mechanism",
        "The measuring wheel's contact with the cable",
        "The focus adjustment on the camera lens",
        "The brightness control for the camera lights"
      ],
      correct: 1,
      explanation: "The measuring wheel tracks cable travel. If it slips, the counter can record too little distance and place a defect closer to the starting point than it really is. The camera's image controls do not measure travel."
    },
    {
      prompt: "Several homes on one block report slow drains. Inspection records show a high sewage level at manhole A, a normal low level at the next manhole B downstream, and normal flow at C farther downstream. All three are on the same gravity main. Where is a blockage most likely?",
      choices: [
        "In the main immediately upstream of A",
        "In the main between B and C",
        "In the main immediately downstream of C",
        "In the main between A and B"
      ],
      correct: 3,
      explanation: "A restriction holds sewage back on its upstream side. A is backed up while B is draining normally, so the reach between A and B is the first place to investigate."
    },
    {
      prompt: "A lift station has two identical pumps. In dry weather one pump can handle all incoming flow. The control log shows Pump 1 starts on the first cycle, Pump 2 on the next, and Pump 1 on the third. Each cycle ends at the normal stop level. What is the purpose of this pattern?",
      choices: [
        "To share starts and wear between the pumps",
        "To bring both pumps on during each cycle",
        "To change the stop level after each cycle",
        "To measure the incoming flow on each cycle"
      ],
      correct: 0,
      explanation: "The controls alternate which pump starts first, spreading routine use across both units. The second pump can still be called on during a cycle if the level rises to its start point."
    },
    {
      prompt: "A sanitary sewer flow meter shows a sharp increase within minutes of each summer downpour. Flow returns close to normal soon after the rain stops. Which potential source best fits that timing?",
      choices: [
        "Groundwater seeping through submerged pipe joints",
        "A steady leak from a nearby buried water main",
        "A roof drain connected to a sanitary lateral",
        "A factory discharging on a fixed daily schedule"
      ],
      correct: 2,
      explanation: "A connected roof drain sends runoff directly into the sanitary sewer. This rapid response suggests inflow. Groundwater infiltration usually rises and falls more slowly. The flow pattern helps guide an investigation but cannot identify a specific connection by itself."
    },
    {
      prompt: "A sewer cleaning truck has 1,800 US gal of usable water in its tank. The nozzle uses 60 US gal/min at a steady rate and no water is added. How many minutes of continuous nozzle use does that supply provide?",
      choices: [
        "20 minutes",
        "30 minutes",
        "45 minutes",
        "60 minutes"
      ],
      correct: 1,
      explanation: "Divide the available volume by the rate of use. 1,800 US gal ÷ 60 US gal/min = 30 min. Time spent with the nozzle off does not count toward the 30 minutes."
    }
  ],
  II: [
    {
      prompt: "A vacuum truck's pickup rate suddenly drops while removing grit. The vacuum gauge on the debris tank shows a stronger vacuum than usual. The tank is well below full and the blower speed is unchanged. Which condition best explains both readings?",
      choices: [
        "A leak in the debris tank door seal",
        "A loose coupling admitting air into the hose",
        "A partial blockage in the pickup hose",
        "A worn blower producing less suction"
      ],
      correct: 2,
      explanation: "A restriction reduces the air and material reaching the tank. The blower can then pull a stronger vacuum in the tank even as pickup falls. An air leak or weak blower would generally reduce the available vacuum."
    },
    {
      prompt: "A gravity sewer repeatedly collects grit in the same 35 ft stretch. Video taken just after cleaning shows clear pipe at both ends of the stretch and a pool of standing water in the middle. The downstream manhole is flowing freely. What should the crew investigate before choosing a permanent repair?",
      choices: [
        "A local sag in the pipe's bottom elevation",
        "A restriction farther down the trunk sewer",
        "A root mass still occupying the cleaned reach",
        "A layer of grease reducing the pipe diameter"
      ],
      correct: 0,
      explanation: "A low section can retain water between two higher points even after the grit is removed. Solids settle there again as flow slows. A pipe elevation survey can confirm the suspected sag before repair planning."
    },
    {
      prompt: "In dry weather, a lift station's wet well rises abruptly for a few seconds each time Pump 2 stops, then resumes its normal slow rise. The jump never follows Pump 1 stopping. Both pumps discharge through separate check valves into one force main. Which fault best fits the pattern?",
      choices: [
        "Pump 1's check valve is sticking closed",
        "Pump 2's impeller is wearing down",
        "The common force main is partly restricted",
        "Pump 2's check valve is leaking backward"
      ],
      correct: 3,
      explanation: "A check valve should prevent flow from returning through a stopped pump. A brief rise tied to Pump 2 stopping points to water draining back through its branch. Impeller wear would mainly affect drawdown while the pump runs."
    },
    {
      prompt: "Two verified meters bracket a sewer reach with several side streets. During a rain event, the upstream meter follows its usual dry-weather pattern. The downstream meter records a large increase above its dry-weather pattern. The records cover the full event and account for travel time. Where should the next round of monitoring focus?",
      choices: [
        "On the trunk sewer above the upstream meter",
        "On the side streets and reach between the meters",
        "On the trunk sewer below the downstream meter",
        "On branches that bypass both metered locations"
      ],
      correct: 1,
      explanation: "The extra flow appears after the upstream meter and before the downstream meter. Monitoring the intervening reach and its tributaries can narrow the search. The two readings alone cannot distinguish a leaking joint from a direct runoff connection."
    },
    {
      prompt: "A lift station wet well holds 6,000 US gal between its stop and start levels. With both pumps off, it fills between those levels in 20 minutes. One pump then lowers it through the same range in 12 minutes. Assuming steady incoming flow throughout, what is the pump's average discharge rate?",
      choices: [
        "200 US gal/min",
        "300 US gal/min",
        "500 US gal/min",
        "800 US gal/min"
      ],
      correct: 3,
      explanation: "Incoming flow is 6,000 ÷ 20 = 300 US gal/min. The wet well loses stored water at 6,000 ÷ 12 = 500 US gal/min while the pump runs. The pump also removes the incoming flow, so its discharge is 500 + 300 = 800 US gal/min."
    }
  ],
  III: [
    {
      prompt: "After a sewer camera crew replaces the measuring wheel on the cable reel, a defect at a surveyed distance of 100 ft reads 104 ft. A second defect at 300 ft reads 312 ft. The counter reads zero at the pipe entrance on every run. What should the crew verify first?",
      choices: [
        "The offset between the camera lens and the cable attachment",
        "The starting reference used for the upstream manhole wall",
        "The distance per wheel revolution configured in the counter",
        "The time delay between the video and the distance overlay"
      ],
      correct: 2,
      explanation: "Both readings are 4% high. A change in wheel circumference can produce that proportional error. A misplaced starting point would shift both readings by the same number of feet."
    },
    {
      prompt: "A joint in a gravity sewer admits groundwater. Video and survey records show a round pipe, stable bedding, sound walls and adequate slope. The contract calls for a localized repair that seals the leak without reducing the inside diameter. Which approach best fits?",
      choices: [
        "Line the full reach with a smaller carrier pipe.",
        "Apply a structural liner along the entire reach.",
        "Replace the reach at a steeper slope.",
        "Test and pressure-grout the leaking joint."
      ],
      correct: 3,
      explanation: "Joint grouting can seal a localized groundwater path outside a structurally sound pipe. It does not restore structural strength. The survey gives no reason to change the slope or line the full reach."
    },
    {
      prompt: "A lift station starts and stops its pumps at lower water levels than expected. At verified wet well depths of 3, 5 and 7 ft, the controller reports 4.5, 6.5 and 8.5 ft. The programmed setpoints are unchanged. What best explains the early starts and stops?",
      choices: [
        "A positive offset in the level signal",
        "A proportional error in the level span",
        "A decrease in the pump discharge rate",
        "An increase in the incoming flow rate"
      ],
      correct: 0,
      explanation: "Every reading is 1.5 ft too high. Both control thresholds are reached while the actual level is still 1.5 ft below the setpoint. A span error would change the size of the discrepancy with depth."
    },
    {
      prompt: "A basin's flow barely changes during a short downpour. After several days of rain, the overnight minimum triples and stays high for a week as nearby groundwater levels slowly fall. Dry-weather customer demand is steady. Which investigation best fits that pattern?",
      choices: [
        "Trace roof leaders in the basin for direct storm connections.",
        "Inspect submerged sewer joints for leakage while groundwater is high.",
        "Survey low manhole covers for runoff entering through open pick holes.",
        "Check street catch basins for cross-connections to sanitary laterals."
      ],
      correct: 1,
      explanation: "The delayed rise and sustained overnight flow track groundwater, a sign of infiltration through defects. Direct runoff connections usually produce a faster peak during rainfall."
    },
    {
      prompt: "A rectangular wet well measures 10 ft by 8 ft inside. During a four-minute test with one pump running, the level drops 2 ft. Inflow remains steady at 85 US gal/min. Using 7.48 US gal per cubic foot, what is the pump's discharge to the nearest US gal/min?",
      choices: [
        "214 US gal/min",
        "299 US gal/min",
        "384 US gal/min",
        "469 US gal/min"
      ],
      correct: 2,
      explanation: "The stored volume falls by 10 × 8 × 2 × 7.48 = 1,196.8 US gal. The net drop is 1,196.8 ÷ 4 = 299.2 US gal/min. Add the 85 US gal/min entering during the test to get 384.2 US gal/min."
    }
  ],
  IV: [
    {
      prompt: "A supervisor is comparing the reliability of two sewer jetter models before replacing the fleet. The older model has twice as many units and works longer shifts. Both models handle comparable jobs. Which measure best compares how often the machines fail while in use?",
      choices: [
        "Unplanned breakdowns per 1,000 jetting hours for each model",
        "Total repair labor hours per machine in service for each model",
        "Average downtime per unscheduled repair for each model",
        "Unplanned work orders as a share of all work orders for each model"
      ],
      correct: 0,
      explanation: "This rate accounts for fleet size and workload. Downtime per repair measures how long recovery takes, and the work order share also depends on the preventive maintenance schedule."
    },
    {
      prompt: "A contractor has lined a gravity main. The acceptance criteria require every active lateral to be fully reopened and every abandoned lateral to remain sealed. Prelining records distinguish active from abandoned connections. Which evidence best supports final acceptance of the lateral work?",
      choices: [
        "A matching count of active laterals and reopened cuts, plus the liner cure log",
        "A passing liner sample report and a dry-weather flow comparison for the reach",
        "A list of cutter locations and a sample of video from the busiest connections",
        "A video record matching each finished opening and sealed location to the original inventory"
      ],
      correct: 3,
      explanation: "A location-by-location comparison verifies both the identity and condition of the cuts. The total count can still match if an abandoned connection was opened in place of an active one."
    },
    {
      prompt: "A lift station must convey a sustained peak of 1,500 US gal/min with its largest pump unavailable. The two remaining pumps each deliver 850 US gal/min when tested alone. A verified test with both operating through the common force main at design conditions yields 1,420 US gal/min. What should the supervisor report?",
      choices: [
        "A 200 US gal/min reserve based on adding the two individual tests",
        "An 80 US gal/min shortfall based on the combined operating test",
        "A 650 US gal/min shortfall based on retaining one more pump in reserve",
        "A 60 US gal/min reserve based on averaging the summed and combined tests"
      ],
      correct: 1,
      explanation: "The combined test measures the available capacity with the largest unit out. Higher friction losses in the shared main can limit parallel flow. The shortfall is 1,500 − 1,420 = 80 US gal/min."
    },
    {
      prompt: "Following sewer rehabilitation, a district reports 30% less total wet-weather flow. The second season was drier and a large industrial user closed. A comparable untreated basin has reliable flow and rain records for both seasons. Which analysis best isolates the effect of the work on rainfall-derived flow?",
      choices: [
        "Compare both seasons' total district flow per inch of rain, including industrial discharge.",
        "Compare peak district flow for the largest storm in each season, regardless of prior rainfall.",
        "Compare excess volume above each period's dry-weather baseline for matched storms in both basins.",
        "Compare the postproject overnight minimum in each basin, adjusted for total sewer length."
      ],
      correct: 2,
      explanation: "A separate baseline for each period accounts for changes in normal discharge. Match storms for rainfall and prior wetness, then check the untreated basin to distinguish project effects from seasonal changes."
    },
    {
      prompt: "A supervisor must budget annual cleaning for 12 miles of sewer. Three of those miles require four cleanings each year. The rest require one. A contractor charges $0.80 per foot per cleaning plus $1,500 for each of four scheduled mobilizations. Using 5,280 ft per mile, what is the annual cost before contingency?",
      choices: [
        "$94,704",
        "$88,704",
        "$107,376",
        "$56,688"
      ],
      correct: 0,
      explanation: "The work covers (3 × 4) + (12 − 3) = 21 miles of cleaning. That is 21 × 5,280 = 110,880 ft. Cleaning costs 110,880 × $0.80 = $88,704. Four mobilizations add $6,000 for a total of $94,704."
    }
  ]
};
