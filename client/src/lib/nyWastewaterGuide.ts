// NYWEA's grade-labelled resources, checked 2026-12-18. These are study
// references only. They never select a course, product, or shared WPI level.
export const treatment = "wastewater-treatment";
export const collection = "wastewater-collection";
export type NYWastewaterStream = typeof treatment | typeof collection;
export function hasNYGuide(state: string | undefined, stream: string | undefined): stream is NYWastewaterStream {
  return state === "NY" && (stream === treatment || stream === collection);
}

const safety = "Safety, security and administration";
const operations = ["Equipment upkeep", "Equipment operation", "Process control", "Lab analysis", safety];
const activated = ["Equipment operation and upkeep", "Process control", "Lab analysis", safety];
const sewers = ["Equipment", "Sewer operation and repair", "Lift stations", "System monitoring", safety];

export type Practice = {
  topic: string;
  question: string;
  unit: string;
  answer: number;
  hint: string;
  solution: string;
};

const pdf = "https://www.gowpi.org/wp-content/uploads/";
const groups = [
  {
    stream: treatment, suffix: "", label: "Other treatment processes", areas: operations,
    weights: [[25, 25, 30, 10, 10], [20, 25, 30, 15, 10], [20, 25, 30, 15, 10], [15, 20, 35, 20, 10]],
    outline: (i: number) => pdf + `2022/09/22-WPI-017_NTK_WastewaterTREATMENTOperatorClass${["I", "II", "III", "IV"][i]}_9.15.22_JC.pdf`,
    examples: [
      {
        topic: "Detention time", unit: "hours", answer: 6,
        question: "A basin holds 120,000 gallons. At a steady 20,000 gallons per hour, what is the theoretical detention time?",
        hint: "Divide the volume by the hourly flow.",
        solution: "120,000 gal ÷ 20,000 gal/h = 6 hours. The gallon units cancel.",
      },
      {
        topic: "Solids removal", unit: "%", answer: 85,
        question: "Suspended solids drop from 200 to 30 mg/L at equal flow. What percentage did the process remove?",
        hint: "Compare the drop in concentration with the inlet concentration.",
        solution: "The drop is 200 − 30 = 170 mg/L. Divide by the inlet concentration, then multiply by 100. (170 ÷ 200) × 100 = 85%.",
      },
      {
        topic: "Surface overflow rate", unit: "gal/day/ft²", answer: 800,
        question: "Two identical clarifiers share 2.4 million gallons per day equally. Each has 1,500 ft² of surface area. What is the surface overflow rate?",
        hint: "Use the total area of both clarifiers with the total flow.",
        solution: "2 × 1,500 = 3,000 ft² in service. Divide 2,400,000 gal/day by 3,000 ft² to get 800 gal/day/ft².",
      },
      {
        topic: "Capacity during maintenance", unit: "gal/min", answer: 250,
        question: "During an outage, two remaining pumps together deliver 2,000 gal/min. If peak inflow is 3.24 million gallons per day, how much additional pumping capacity is needed to match it?",
        hint: "Convert the peak inflow to gallons per minute before comparing it with the two pumps.",
        solution: "3,240,000 ÷ 1,440 = 2,250 gal/min. The shortfall is 2,250 − 2,000 = 250 gal/min.",
      },
    ],
  },
  {
    stream: treatment, suffix: "A", label: "Activated sludge", areas: activated,
    weights: [[39, 38, 10, 13], [37, 40, 10, 13], [30, 40, 15, 15], [28, 42, 15, 15]],
    outline: (i: number) => pdf + `2025/06/WastewaterTreatment-%E2%80%93-Class-${i + 1}.pdf`,
    examples: [
      {
        topic: "Aeration tank volume", unit: "ft³", answer: 18000,
        question: "A rectangular aeration tank is 60 ft long and 25 ft wide. The walls are 14 ft high and the water is 12 ft deep. What volume of liquid is in the tank?",
        hint: "Use the liquid depth when calculating the volume.",
        solution: "60 ft × 25 ft × 12 ft = 18,000 ft³. The space above the water adds no liquid volume.",
      },
      {
        topic: "Sludge volume index", unit: "mL/g", answer: 120,
        question: "After 30 minutes, a sample settles to 300 mL/L. Mixed liquor suspended solids measure 2,500 mg/L. What is the sludge volume index?",
        hint: "Convert the suspended solids from milligrams per liter to grams per liter first.",
        solution: "2,500 mg/L ÷ 1,000 = 2.5 g/L. Divide the settled volume by this concentration. 300 mL/L ÷ 2.5 g/L = 120 mL/g.",
      },
      {
        topic: "Solids inventory", unit: "lb", answer: 12510,
        question: "An aeration tank contains 0.50 million gallons of mixed liquor at 3,000 mg/L of suspended solids. How many pounds of solids are in the tank? Use 8.34 lb per million gallons per mg/L.",
        hint: "Use the tank volume in millions of gallons, with no time factor.",
        solution: "0.50 × 3,000 × 8.34 = 12,510 lb of suspended solids in the tank.",
      },
      {
        topic: "Solids retention time", unit: "days", answer: 12,
        question: "A system holds 18,000 lb of suspended solids. Each day 1,350 lb leave in waste sludge and 150 lb leave in the effluent. What is the solids retention time?",
        hint: "Count both routes by which solids leave the system.",
        solution: "1,350 + 150 = 1,500 lb/day leaving the system. Divide 18,000 lb by 1,500 lb/day to get 12 days.",
      },
    ],
  },
  {
    stream: collection, suffix: "", label: "Voluntary collection system certification", areas: sewers,
    weights: [[27, 27, 18, 14, 14], [25, 25, 18, 16, 16], [23, 24, 18, 18, 17], [23, 23, 16, 20, 18]],
    outline: (i: number) => pdf + `2025/06/Collection-%E2%80%93-Class-${i + 1}.pdf`,
    examples: [
      {
        topic: "Sewer slope", unit: "%", answer: 1,
        question: "A sewer invert drops 4 ft over a horizontal run of 400 ft. What is the slope as a percentage?",
        hint: "Divide the drop by the horizontal run, then convert to a percentage.",
        solution: "4 ft ÷ 400 ft = 0.01. Multiply by 100 to get 1%.",
      },
      {
        topic: "Wet well drawdown", unit: "gal/min", answer: 500,
        question: "A pump lowers the volume of a wet well by 1,200 gallons in 3 minutes. Inflow stays at 100 gal/min. What is the pump discharge rate?",
        hint: "The pump also removes the inflow that arrives during the test.",
        solution: "1,200 ÷ 3 = 400 gal/min of net drawdown. Add the inflow of 100 gal/min for a discharge of 500 gal/min.",
      },
      {
        topic: "Daily pumping volume", unit: "gal", answer: 216000,
        question: "One pump delivers 600 gal/min during each of 24 cycles. Each cycle runs for 15 minutes. How many gallons does it pump in the day?",
        hint: "Calculate the total run time in minutes before using the discharge rate.",
        solution: "24 × 15 = 360 minutes of run time. Multiply by 600 gal/min to get 216,000 gallons.",
      },
      {
        topic: "Budgeting for inspection", unit: "US$", answer: 29400,
        question: "A contractor charges $2.50 per foot for the first 10,000 ft of inspection and $2.20 per foot thereafter. How much should you budget for 12,000 ft before taxes?",
        hint: "Apply the lower rate only to the length above 10,000 ft.",
        solution: "10,000 × $2.50 = $25,000. The other 2,000 ft cost $4,400. The total is $29,400.",
      },
    ],
  },
];

export function nyGradeGroups(stream: NYWastewaterStream) {
  return groups.filter(group => group.stream === stream).map(group => ({
    label: group.label,
    grades: group.examples.map((practice, i) => ({
      grade: String(i + 1) + group.suffix,
      outline: group.outline(i),
      topics: group.areas.map((area, j) => ({ area, count: group.weights[i][j] })),
      practice,
    })),
  }));
}

export function nyGrade(stream: NYWastewaterStream, requested: string | null) {
  return nyGradeGroups(stream).flatMap(group => group.grades)
    .find(item => item.grade === requested?.trim().toUpperCase());
}
