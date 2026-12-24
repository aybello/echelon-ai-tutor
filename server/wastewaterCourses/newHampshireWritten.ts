// Original supplemental practice. NHDES identifies response types by grade.
// https://www.des.nh.gov/wastewater-operator-faq
// The examples, quantities and self-assessment points are Echelon's.
export const nhWritten = [
  {
    grade: "I",
    pairs: [
      { term: "Bar screen", meaning: "Intercepts rags and large debris as wastewater flows between parallel bars." },
      { term: "Grit chamber", meaning: "Separates dense mineral particles that can abrade pumps." },
      { term: "Primary clarifier", meaning: "Settles raw wastewater solids and collects floating scum before biological treatment." },
      { term: "Contact tank", meaning: "Provides time for an applied disinfectant to act before discharge." },
    ],
    math: {
      prompt: "An empty rectangular tank is 32 ft long and 12 ft wide. A pump delivers 180 gallons per minute with no outflow. How many minutes will it take to reach a water depth of 7.5 ft? Use 7.48 gallons per cubic foot. Round to the nearest whole minute.",
      work: "Water volume = 32 × 12 × 7.5 = 2,880 ft³. Convert to gallons with 2,880 × 7.48 = 21,542.4 gal. Fill time = 21,542.4 ÷ 180 = 119.68 minutes, which rounds to 120 minutes.",
      answer: 120,
      unit: "minutes",
    },
    essay: null,
  },
  {
    grade: "II",
    pairs: [
      { term: "Grab sample", meaning: "Represents conditions at one location at a particular moment." },
      { term: "Flow-proportional composite", meaning: "Combines portions weighted by the volume of wastewater passing during the sampling period." },
      { term: "Field duplicate", meaning: "A second sample taken under the same conditions to assess sampling and analytical precision." },
      { term: "Equipment blank", meaning: "Clean water passed through sampling equipment to check for contamination from that equipment." },
    ],
    math: {
      prompt: "A plant treats 1.60 million gallons per day (MGD). The average suspended solids concentration is 230 mg/L entering and 18 mg/L leaving. Assume equal inlet and outlet flows. How many pounds of suspended solids are removed per day? Use lb/day = MGD × mg/L × 8.34. Round to the nearest pound per day.",
      work: "The concentration removed is 230 − 18 = 212 mg/L. Multiply by the flow and conversion factor. The mass removed is 1.60 × 212 × 8.34 = 2,828.928 lb/day, or 2,829 lb/day.",
      answer: 2829,
      unit: "lb/day",
    },
    essay: null,
  },
  {
    grade: "III",
    pairs: [
      { term: "Sludge volume index", meaning: "Volume occupied after 30 minutes of settling per gram of mixed liquor suspended solids." },
      { term: "Solids retention time", meaning: "Solids inventory divided by the daily mass of solids leaving the biological system." },
      { term: "Return activated sludge", meaning: "Settled biomass pumped from the secondary clarifier back to biological treatment." },
      { term: "Waste activated sludge", meaning: "Biomass deliberately withdrawn from the biological system to control its inventory." },
    ],
    math: {
      prompt: "An aeration basin holds 1.20 million gallons (MG) at 2,600 mg/L suspended solids. The secondary clarifier holds another 3,000 lb of solids. Waste sludge leaves at 0.045 MGD and 8,000 mg/L. Effluent leaves at 2.40 MGD and 10 mg/L. These are the only losses. Calculate solids retention time in days. Use lb = MG × mg/L × 8.34 and round only the final answer to two decimal places.",
      work: "Inventory = 1.20 × 2,600 × 8.34 + 3,000 = 29,020.8 lb. Daily losses = (0.045 × 8,000 + 2.40 × 10) × 8.34 = 3,202.56 lb/day. Divide inventory by losses to obtain 9.06 days.",
      answer: 9.06,
      unit: "days",
    },
    essay: {
      prompt: "After a rainstorm, the secondary clarifier blanket rises and effluent turns cloudy. Describe how you would distinguish hydraulic overload from poor sludge settling, choose a response and verify recovery.",
      points: [
        "Compare the time of the flow peak with blanket depth and effluent solids trends. Check whether parallel clarifiers received equal shares of flow.",
        "Compare a fresh settling test with normal results. Good settling during a flow surge points toward hydraulic loading. Slow settling also warrants checking aeration and examining the floc.",
        "For an uneven hydraulic load, restore the approved flow split. For poor settling, address the verified process cause. Track blanket depth and effluent solids through the next shift and document the response.",
      ],
    },
  },
  {
    grade: "IV",
    pairs: [
      { term: "Nitrification", meaning: "Aerobic oxidation of ammonia to nitrite and then nitrate." },
      { term: "Denitrification", meaning: "Reduction of nitrate or nitrite to nitrogen gas under anoxic conditions." },
      { term: "Alkalinity", meaning: "Capacity of the water to neutralize added acid, often expressed as calcium carbonate." },
      { term: "Internal mixed liquor recycle", meaning: "A process stream that carries nitrate-rich mixed liquor from an aerobic zone to an upstream anoxic zone." },
    ],
    math: {
      prompt: "At 3.20 MGD, a plant receives 155 mg/L of alkalinity as CaCO₃. It nitrifies 24 mg/L of ammonia nitrogen and denitrifies 14 mg/L of nitrate nitrogen. Each mg of nitrogen nitrified consumes 7.14 mg of alkalinity and each mg denitrified restores 3.57 mg. Ignore other changes. What supplemental alkalinity, in lb/day as CaCO₃, would give a residual of 70 mg/L? Use lb/day = MGD × mg/L × 8.34. Round to the nearest whole pound per day.",
      work: "Residual before supplementation = 155 − (24 × 7.14) + (14 × 3.57) = 33.62 mg/L. The shortfall is 70 − 33.62 = 36.38 mg/L. Required equivalent mass = 3.20 × 36.38 × 8.34 = 970.90944 lb/day, or 971 lb/day as CaCO₃.",
      answer: 971,
      unit: "lb/day as CaCO₃",
    },
    essay: {
      prompt: "Effluent ammonia rises over two weeks as wastewater temperatures fall. Carbon removal remains stable. Write a plan for the operations team to confirm the cause, protect treatment and report progress.",
      points: [
        "Confirm the ammonia trend with representative samples and laboratory quality checks. Compare influent ammonia loads, temperature and recent industrial discharges with the previous stable period.",
        "Review solids retention time against cold-weather performance. Check oxygen, pH and residual alkalinity across the process. Slower nitrifier growth can impair ammonia removal while carbon removal remains stable.",
        "Assign an operator to make a controlled adjustment for the confirmed limitation, such as reducing wasting if solids age is too short and clarifier capacity permits. Set a review time, track ammonia and blanket depth, and escalate permit concerns under the plant response plan.",
      ],
    },
  },
];
