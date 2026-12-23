import { useSearch } from "wouter";
import { getFormulaStudyLinks } from "@/lib/courseNavigation";
import { usePageMeta } from "@/hooks/usePageMeta";
import { getCourseByKey } from "@shared/courseRegistry";
import type { UsFormulaCategory } from "@shared/usFormulaSheets";
import { UsFormulaReference } from "./UsFormulaSheet";

type Formula = {
  name: string;
  formula: string;
  units: string;
  use: string;
  example: string;
  working: string;
  answer: string;
};

type Category = { id: string; label: string; icon: string; color: string; bg: string; formulas: Formula[] };

const categories: Category[] = [
  {
    id: "geometry",
    label: "Tank geometry",
    icon: "🛢️",
    color: "#1D4ED8",
    bg: "#EFF6FF",
    formulas: [
      {
        name: "Circular floor area",
        formula: "Area (ft²) = 0.785 × [diameter (ft)]²",
        units: "square feet",
        use: "Use the inside diameter. The 0.785 factor is π ÷ 4.",
        example: "A circular tank has an inside diameter of 40 ft. Find its floor area.",
        working: "Area = 0.785 × 40²\nArea = 0.785 × 1,600\nArea = 1,256 ft²",
        answer: "1,256 ft²",
      },
      {
        name: "Rectangular tank volume",
        formula: "Volume (ft³) = length (ft) × width (ft) × water depth (ft)\nGallons = ft³ × 7.48",
        units: "cubic feet, then US gallons",
        use: "Use actual water depth, not the full wall height.",
        example: "A clearwell is 50 ft by 20 ft with 10 ft of water. Find the volume in gallons.",
        working: "Volume = 50 × 20 × 10 = 10,000 ft³\nGallons = 10,000 × 7.48 = 74,800",
        answer: "74,800 US gallons",
      },
      {
        name: "Cylindrical tank volume",
        formula: "Volume (ft³) = 0.785 × [diameter (ft)]² × water depth (ft)\nGallons = ft³ × 7.48",
        units: "cubic feet, then US gallons",
        use: "Convert inches to feet before squaring a pipe or tank diameter.",
        example: "A cylindrical tank has a 20 ft inside diameter and 12 ft water depth. Find its volume.",
        working: "Area = 0.785 × 20² = 314 ft²\nVolume = 314 × 12 = 3,768 ft³\nGallons = 3,768 × 7.48 = 28,185 (rounded)",
        answer: "28,185 US gallons",
      },
    ],
  },
  {
    id: "flow",
    label: "Flow conversion",
    icon: "💧",
    color: "#0E7490",
    bg: "#ECFEFF",
    formulas: [
      {
        name: "Gallons per minute to gallons per day",
        formula: "gpd = gpm × 1,440",
        units: "gallons per day",
        use: "There are 1,440 minutes in one day.",
        example: "A well pump delivers 350 gpm for a full day. How many gallons are pumped?",
        working: "gpd = 350 × 1,440\ngpd = 504,000",
        answer: "504,000 gallons per day",
      },
      {
        name: "Gallons per minute to million gallons per day",
        formula: "MGD = (gpm × 1,440) ÷ 1,000,000",
        units: "million gallons per day",
        use: "Convert the full-day gallons to millions of gallons.",
        example: "A well pump delivers 1,250 gpm continuously. Express the flow in MGD.",
        working: "gpd = 1,250 × 1,440 = 1,800,000\nMGD = 1,800,000 ÷ 1,000,000 = 1.8",
        answer: "1.8 MGD",
      },
    ],
  },
  {
    id: "chemical",
    label: "Chemical dosage",
    icon: "🧪",
    color: "#15803D",
    bg: "#F0FDF4",
    formulas: [
      {
        name: "Pounds formula",
        formula: "lb/day = dose (mg/L) × flow (MGD) × 8.34",
        units: "pounds of active chemical per day",
        use: "8.34 converts the dose and MGD into pounds of active chemical.",
        example: "A system treats 0.5 MGD and applies 2.0 mg/L chlorine. Find the active chlorine feed rate.",
        working: "lb/day = 2.0 × 0.5 × 8.34\nlb/day = 8.34",
        answer: "8.34 lb/day of active chlorine",
      },
      {
        name: "Product amount from available strength",
        formula: "product lb/day = active lb/day ÷ decimal available strength",
        units: "pounds of product per day",
        use: "Write the product strength as a decimal. For example, 65 percent becomes 0.65.",
        example: "The preceding example needs 8.34 lb of active chlorine. Calcium hypochlorite is 65 percent available. Find the product amount.",
        working: "product = 8.34 lb/day ÷ 0.65\nproduct = 12.83 lb/day (rounded)",
        answer: "12.83 lb/day of product",
      },
    ],
  },
];

const PATH = "/formulas-us-texas-class-d-water";
const sheet: UsFormulaCategory[] = categories.map(category => ({
  ...category,
  formulas: category.formulas.map(item => ({
    name: item.name,
    formula: item.formula,
    units: item.units,
    tip: item.use,
    example: { problem: item.example, solution: item.working, answer: item.answer },
  })),
}));

/** Class D has its own formulas. The page is the one every other US course uses. */
export default function FormulasUsTexasClassD() {
  const study = getFormulaStudyLinks(PATH, useSearch());
  usePageMeta({
    title: "Texas Class D Water Formula Sheet | Echelon Institute",
    description: "Texas Class D water study formulas for tank volume, flow conversion and the pounds formula. Echelon is an independent preparation provider.",
    noindex: true,
  });
  return <UsFormulaReference course={getCourseByKey("us-texas-class-d-water")!} study={study} path={PATH} stateName="Texas"
    categories={sheet} note="Examples use 0.785 for π ÷ 4 and round final gallons to the nearest whole gallon." />;
}
