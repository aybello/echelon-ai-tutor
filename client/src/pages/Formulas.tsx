import FormulaSourceNotes from "@/components/FormulaSourceNotes";
// ECHELON AI TUTOR — Formula Sheet
// Ontario Water & Wastewater Operator Exam Reference
// Design: Professional SaaS — Clean Dark-Accent (Sora, blue/teal brand)

import { useEffect, useState } from "react";
import { Link } from "wouter";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useT } from "@/lib/siteLanguage";
import SiteNav from "@/components/SiteNav";
import { getAllCourses } from "@shared/courseRegistry";

// ── TYPES ────────────────────────────────────────────────────────────────────
interface Formula {
  name: string;
  formula: string;
  units?: string;
  variables?: { sym: string; desc: string }[];
  example?: { problem: string; solution: string; answer: string };
  tip?: string;
  useWhen?: string;
}

interface FormulaCategory {
  id: string;
  label: string;
  icon: string;
  color: string;
  bg: string;
  formulas: Formula[];
}

// ── FORMULA DATA ─────────────────────────────────────────────────────────────
const CATEGORIES: FormulaCategory[] = [
  {
    id: "flow",
    label: "Flow & Volume",
    icon: "💧",
    color: "#1D4ED8",
    bg: "#EFF6FF",
    formulas: [
      {
        name: "Flow Rate (Q)",
        formula: "Q = A × V",
        units: "m³/s  or  L/s",
        variables: [
          { sym: "Q", desc: "Flow rate (m³/s or L/s)" },
          { sym: "A", desc: "Cross-sectional area (m²)" },
          { sym: "V", desc: "Velocity (m/s)" },
        ],
        example: {
          problem: "A pipe has a diameter of 0.3 m and water velocity of 1.5 m/s. What is the flow rate?",
          solution: "A = π × r² = π × (0.15)² = 0.0707 m²\nQ = 0.0707 × 1.5 = 0.106 m³/s = 106 L/s",
          answer: "106 L/s",
        },
        tip: "Remember: 1 m³/s = 1,000 L/s = 86,400 m³/day",
      },
      {
        name: "Hydraulic Loading Rate (HLR)",
        formula: "HLR = Q ÷ A",
        units: "m³/m²·d  or  m/d",
        variables: [
          { sym: "HLR", desc: "Hydraulic loading rate (m/d)" },
          { sym: "Q", desc: "Flow rate (m³/d)" },
          { sym: "A", desc: "Surface area (m²)" },
        ],
        example: {
          problem: "A clarifier has a surface area of 500 m² and receives 10,000 m³/d. What is the HLR?",
          solution: "HLR = 10,000 ÷ 500 = 20 m³/m²·d",
          answer: "20 m/d",
        },
        tip: "HLR is also called surface overflow rate (SOR). Typical clarifier HLR: 15–40 m/d.",
      },
      {
        name: "Volume of a Cylinder",
        formula: "V = π × r² × h",
        units: "m³  or  L",
        variables: [
          { sym: "V", desc: "Volume (m³)" },
          { sym: "r", desc: "Radius (m)" },
          { sym: "h", desc: "Height or depth (m)" },
        ],
        example: {
          problem: "A circular clarifier is 20 m in diameter and 3.5 m deep. What is its volume?",
          solution: "r = 10 m\nV = π × 10² × 3.5 = 3.14159 × 100 × 3.5 = 1,099.6 m³",
          answer: "1,099.6 m³ ≈ 1,099,600 L",
        },
        tip: "1 m³ = 1,000 L. Always convert diameter to radius before calculating.",
      },
      {
        name: "Detention Time (HRT)",
        formula: "HRT = V ÷ Q",
        units: "hours  or  days",
        variables: [
          { sym: "HRT", desc: "Hydraulic retention time (h or d)" },
          { sym: "V", desc: "Volume of basin (m³ or L)" },
          { sym: "Q", desc: "Flow rate (m³/h or L/h)" },
        ],
        example: {
          problem: "A sedimentation basin holds 2,400 m³ and receives 600 m³/h. What is the HRT?",
          solution: "HRT = 2,400 ÷ 600 = 4 hours",
          answer: "4 hours",
        },
        tip: "Units must match: if V is in m³ and Q is in m³/d, HRT is in days. Typical sedimentation HRT: 2–8 hours.",
      },
      {
        name: "Weir Overflow Rate (WOR)",
        formula: "WOR = Q ÷ L",
        units: "m³/m·d",
        variables: [
          { sym: "WOR", desc: "Weir overflow rate (m³/m·d)" },
          { sym: "Q", desc: "Flow rate (m³/d)" },
          { sym: "L", desc: "Total weir length (m)" },
        ],
        example: {
          problem: "A clarifier has a 62.8 m weir length and flow of 10,000 m³/d. What is the WOR?",
          solution: "WOR = 10,000 ÷ 62.8 = 159 m³/m·d",
          answer: "159 m³/m·d",
        },
        tip: "Typical WOR for clarifiers: 125–250 m³/m·d. Lower WOR = better solids capture.",
      },
    ],
  },
  {
    id: "disinfection",
    label: "Disinfection & CT",
    icon: "🧪",
    color: "#0F766E",
    bg: "#F0FDFA",
    formulas: [
      {
        name: "CT Value",
        formula: "CT = C × T",
        units: "mg·min/L",
        variables: [
          { sym: "CT", desc: "CT value (mg·min/L)" },
          { sym: "C", desc: "Residual disinfectant concentration (mg/L)" },
          { sym: "T", desc: "Contact time (min)" },
        ],
        example: {
          problem: "A clearwell has a chlorine residual of 0.8 mg/L and a T10 contact time of 45 minutes. What is the CT?",
          solution: "CT = 0.8 × 45 = 36 mg·min/L",
          answer: "36 mg·min/L",
        },
        tip: "CT required depends on the organism, required log inactivation, disinfectant, temperature, pH and residual range. Use the applicable Ontario procedure table and facility requirements; 6 is not a universal Giardia target. Use supported T10, not nominal detention time.",
      },
      {
        name: "Chlorine Dose",
        formula: "Dose = Demand + Residual",
        units: "mg/L",
        variables: [
          { sym: "Dose", desc: "Total chlorine applied (mg/L)" },
          { sym: "Demand", desc: "Chlorine consumed by reactions (mg/L)" },
          { sym: "Residual", desc: "Remaining free chlorine (mg/L)" },
        ],
        example: {
          problem: "Water has a chlorine demand of 1.5 mg/L and a target residual of 0.5 mg/L. What dose is needed?",
          solution: "Dose = 1.5 + 0.5 = 2.0 mg/L",
          answer: "2.0 mg/L",
        },
        tip: "For applicable chlorinated distribution systems, Ontario’s disinfection procedure specifies at least 0.05 mg/L free chlorine (or 0.25 mg/L combined chlorine for chloramination) throughout the distribution system. Facility operating targets can be higher. A distribution residual alone does not demonstrate primary disinfection.",
      },
      {
        name: "Chemical Feed Rate",
        formula: "Solution mass (kg/d) = Q × C ÷ (1000 × P)",
        units: "kg/d of solution",
        variables: [
          { sym: "Q", desc: "Flow rate (m³/d)" },
          { sym: "C", desc: "Target dose (mg/L = g/m³)" },
          { sym: "P", desc: "Available chemical mass fraction (decimal, e.g. 0.12 for 12% w/w)" },
        ],
        example: {
          problem: "A plant treats 15,000 m³/d at a 2.0 mg/L chlorine dose. Solution contains 12% available chlorine by mass and has density 1.20 kg/L. What solution mass and volume are needed?",
          solution: "Available chlorine = 15,000 × 2.0 ÷ 1000 = 30 kg/d\nSolution mass = 30 ÷ 0.12 = 250 kg/d\nSolution volume = 250 ÷ 1.20 = 208.3 L/d",
          answer: "250 kg/d of solution; approximately 208 L/d",
        },
        tip: "Divide solution mass (kg/d) by density (kg/L) to obtain L/d. Confirm whether the supplier concentration is w/w or w/v; these bases are not interchangeable. With Q in ML/d, Q × dose gives kg/d of active chemical directly.",
      },
      {
        name: "Log Inactivation",
        formula: "Log Inactivation = log₁₀(N₀ / N)",
        units: "log units",
        variables: [
          { sym: "N₀", desc: "Initial pathogen concentration" },
          { sym: "N", desc: "Final pathogen concentration after treatment" },
        ],
        example: {
          problem: "If initial Giardia cysts = 100 and after treatment = 0.01, what is the log inactivation?",
          solution: "Log = log₁₀(100 / 0.01) = log₁₀(10,000) = 4.0",
          answer: "4.0 log inactivation",
        },
        tip: "For surface water and GUDI supplies under Ontario’s disinfection procedure, the overall treatment minimum includes 2-log Cryptosporidium, 3-log Giardia and 4-log viruses. Removal and inactivation are separate credits; verify the applicable facility requirements and disinfection portion.",
      },
    ],
  },
  {
    id: "dosing",
    label: "Chemical Dosing",
    icon: "⚗️",
    color: "#7C3AED",
    bg: "#FAF5FF",
    formulas: [
      {
        name: "Alum Dose (Coagulation)",
        formula: "Alum (kg/d) = Q (m³/d) × Dose (g/m³) ÷ 1000",
        units: "kg/d",
        variables: [
          { sym: "Q", desc: "Flow rate (m³/d)" },
          { sym: "Dose", desc: "Alum dose (mg/L = g/m³)" },
        ],
        example: {
          problem: "A plant treats 20,000 m³/d with an alum dose of 30 mg/L. How much alum is needed per day?",
          solution: "Alum = 20,000 × 30 ÷ 1000 = 600 kg/d",
          answer: "600 kg/d",
        },
        tip: "Typical alum dose: 10–50 mg/L depending on raw water turbidity. Jar testing determines optimal dose.",
      },
      {
        name: "Lime Softening Dose",
        formula: "Lime (kg/d) = Q × [CO₂ + HCO₃ + Mg²⁺] × 0.74 ÷ 1000",
        units: "kg/d",
        variables: [
          { sym: "Q", desc: "Flow rate (m³/d)" },
          { sym: "0.74", desc: "Ratio of hydrated lime Ca(OH)₂ to CaCO₃ molecular weights (74/100); use 0.56 for quicklime CaO" },
        ],
        example: {
          problem: "A plant treats 10,000 m³/d. Bicarbonate alkalinity = 200 mg/L as CaCO₃. What is the lime dose?",
          solution: "Lime = 10,000 × 200 × 0.74 ÷ 1000 = 1,480 kg/d",
          answer: "1,480 kg/d",
        },
        tip: "Add excess lime (10–20%) to account for reaction inefficiencies. Recarbonation with CO₂ is needed to stabilize pH after softening.",
      },
      {
        name: "Fluoride Dose",
        formula: "Feed (L/d) = Q (m³/d) × Target (mg/L) ÷ Strength (g/L)",
        units: "L/d",
        variables: [
          { sym: "Q", desc: "Flow rate (m³/d)" },
          { sym: "Target", desc: "Target fluoride level (mg/L)" },
          { sym: "Strength", desc: "Fluoride solution concentration (g/L)" },
        ],
        example: {
          problem: "A plant treats 5,000 m³/d. Target fluoride = 0.7 mg/L. Fluorosilicic acid solution = 20 g/L. What is the feed rate?",
          solution: "Feed = 5,000 × 0.7 ÷ 20\n= 3,500 ÷ 20 = 175 L/d",
          answer: "175 L/d",
        },
        tip: "Keep the strength unit as g/L in this version of the equation. Confirm the supplier concentration basis before converting a chemical feed rate.",
        useWhen: "Use when flow, target concentration, and solution strength are given and the required liquid feed rate is requested.",
      },
      {
        name: "Polymer Dose",
        formula: "Polymer (kg/d) = Q × Dose ÷ 1000",
        units: "kg/d",
        variables: [
          { sym: "Q", desc: "Flow rate (m³/d)" },
          { sym: "Dose", desc: "Polymer dose (mg/L = g/m³)" },
        ],
        example: {
          problem: "A plant uses 0.5 mg/L polymer at a flow of 8,000 m³/d. How much polymer is used per day?",
          solution: "Polymer = 8,000 × 0.5 ÷ 1000 = 4 kg/d",
          answer: "4 kg/d",
        },
        tip: "Cationic polymers are used as primary coagulants; anionic/non-ionic polymers as filter aids. Typical dose: 0.1–2 mg/L.",
      },
    ],
  },
  {
    id: "hydraulics",
    label: "Hydraulics & Head",
    icon: "⚙️",
    color: "#B45309",
    bg: "#FFFBEB",
    formulas: [
      {
        name: "Bernoulli's Equation (Simplified)",
        formula: "P₁/ρg + V₁²/2g + z₁ = P₂/ρg + V₂²/2g + z₂",
        units: "metres of head",
        variables: [
          { sym: "P/ρg", desc: "Pressure head (m)" },
          { sym: "V²/2g", desc: "Velocity head (m)" },
          { sym: "z", desc: "Elevation head (m)" },
        ],
        tip: "Total head is conserved in ideal flow. In real systems, add head loss (hL) to the right side (or subtract from the left).",
      },
      {
        name: "Darcy-Weisbach Head Loss",
        formula: "hL = f × (L/D) × (V²/2g)",
        units: "metres of head",
        variables: [
          { sym: "hL", desc: "Head loss due to friction (m)" },
          { sym: "f", desc: "Darcy friction factor (dimensionless)" },
          { sym: "L", desc: "Pipe length (m)" },
          { sym: "D", desc: "Pipe diameter (m)" },
          { sym: "V", desc: "Flow velocity (m/s)" },
          { sym: "g", desc: "Gravitational acceleration (9.81 m/s²)" },
        ],
        example: {
          problem: "A 200 m pipe (D = 0.3 m, f = 0.02) carries water at 1.5 m/s. What is the head loss?",
          solution: "hL = 0.02 × (200/0.3) × (1.5²/(2×9.81))\n= 0.02 × 666.7 × 0.1147 = 1.53 m",
          answer: "1.53 m",
        },
        tip: "For exam purposes, the Hazen-Williams formula is more common: V = 0.8492 × C × R^0.63 × S^0.54",
      },
      {
        name: "Total Dynamic Head (TDH)",
        formula: "TDH = Static Head + Friction Losses + Minor Losses",
        units: "metres",
        variables: [
          { sym: "Static Head", desc: "Elevation difference between suction and discharge (m)" },
          { sym: "Friction Losses", desc: "Pipe friction head loss (m)" },
          { sym: "Minor Losses", desc: "Fittings, valves, bends (m)" },
        ],
        example: {
          problem: "A pump lifts water 15 m (static head), with 3 m friction loss and 0.5 m minor losses. What is TDH?",
          solution: "TDH = 15 + 3 + 0.5 = 18.5 m",
          answer: "18.5 m",
        },
        tip: "Pump must be selected to overcome TDH at the required flow rate. Always add 10–15% safety margin to TDH.",
      },
      {
        name: "Pump Power",
        formula: "P = ρ × g × Q × H ÷ η",
        units: "W (divide by 1000 for kW)",
        variables: [
          { sym: "P", desc: "Shaft power (W); divide by 1000 for kW" },
          { sym: "ρ", desc: "Density of water (1000 kg/m³)" },
          { sym: "g", desc: "9.81 m/s²" },
          { sym: "Q", desc: "Flow rate (m³/s)" },
          { sym: "H", desc: "Total dynamic head (m)" },
          { sym: "η", desc: "Pump efficiency (decimal, e.g. 0.75)" },
        ],
        example: {
          problem: "A pump delivers 0.05 m³/s against 20 m TDH at 75% pump efficiency. What shaft power is required?",
          solution: "P = 1000 × 9.81 × 0.05 × 20 ÷ 0.75\n= 9,810 ÷ 0.75 = 13,080 W = 13.1 kW",
          answer: "13.1 kW shaft power",
        },
        tip: "Water power (WHP) = ρgQH. Shaft power = WHP ÷ pump efficiency. Electrical input also depends on motor efficiency; do not label shaft power as motor power.",
        useWhen: "Use when flow, total dynamic head, and pump efficiency are given and the required shaft power is requested.",
      },
      {
        name: "Net Positive Suction Head (NPSH)",
        formula: "NPSHa = Ha + Hs − Hvp − Hf",
        units: "metres",
        variables: [
          { sym: "Ha", desc: "Atmospheric pressure head (≈10.3 m at sea level)" },
          { sym: "Hs", desc: "Suction head (positive if above pump, negative if below)" },
          { sym: "Hvp", desc: "Vapour pressure head at water temperature" },
          { sym: "Hf", desc: "Friction losses in suction line" },
        ],
        tip: "Compare NPSHa with NPSHr using the applicable equipment and design requirement. Do not treat one fixed safety margin as universal. Cavitation causes noise, vibration, and impeller damage.",
        useWhen: "Use when the question asks whether suction conditions provide enough available head to avoid cavitation.",
      },
    ],
  },
  {
    id: "wastewater",
    label: "Wastewater Treatment",
    icon: "♻️",
    color: "#059669",
    bg: "#ECFDF5",
    formulas: [
      {
        name: "Sludge Volume Index (SVI)",
        formula: "SVI = (SV₃₀ × 1000) ÷ MLSS",
        units: "mL/g",
        variables: [
          { sym: "SVI", desc: "Sludge Volume Index (mL/g)" },
          { sym: "SV₃₀", desc: "Settled sludge volume after 30 min (mL/L)" },
          { sym: "MLSS", desc: "Mixed Liquor Suspended Solids (mg/L)" },
        ],
        example: {
          problem: "SV₃₀ = 250 mL/L and MLSS = 2,500 mg/L. What is the SVI?",
          solution: "SVI = (250 × 1000) ÷ 2,500 = 100 mL/g",
          answer: "100 mL/g",
        },
        tip: "Good settling: SVI 80–150 mL/g. Bulking sludge: SVI > 200 mL/g. Poor settling: SVI < 50 mL/g (pin floc).",
      },
      {
        name: "Solids Retention Time (SRT / MCRT)",
        formula: "SRT = (V × MLSS) ÷ (Qw × WAS + Qe × TSS_e)",
        units: "days",
        variables: [
          { sym: "V", desc: "Aeration basin volume (m³)" },
          { sym: "MLSS", desc: "Mixed liquor suspended solids (mg/L)" },
          { sym: "Qw", desc: "Waste sludge flow rate (m³/d)" },
          { sym: "WAS", desc: "Waste activated sludge concentration (mg/L)" },
          { sym: "Qe", desc: "Effluent flow rate (m³/d)" },
          { sym: "TSS_e", desc: "Effluent TSS (mg/L)" },
        ],
        example: {
          problem: "V = 5,000 m³, MLSS = 3,000 mg/L, Qw = 100 m³/d, WAS = 8,000 mg/L, Qe = 10,000 m³/d, TSS_e = 20 mg/L. What is SRT?",
          solution: "Numerator = 5,000 × 3,000 = 15,000,000\nDenominator = (100 × 8,000) + (10,000 × 20) = 800,000 + 200,000 = 1,000,000\nSRT = 15,000,000 ÷ 1,000,000 = 15 days",
          answer: "15 days",
        },
        tip: "Typical SRT for nitrification: 10–20 days. Short SRT = young sludge, high F:M. Long SRT = old sludge, low F:M, better nitrification.",
      },
      {
        name: "Food-to-Microorganism Ratio (F:M)",
        formula: "F:M = BOD_in × Q ÷ (V × MLVSS)",
        units: "kg BOD / kg MLVSS · d",
        variables: [
          { sym: "BOD_in", desc: "Influent BOD (mg/L)" },
          { sym: "Q", desc: "Flow rate (m³/d)" },
          { sym: "V", desc: "Aeration basin volume (m³)" },
          { sym: "MLVSS", desc: "Mixed liquor volatile suspended solids (mg/L)" },
        ],
        example: {
          problem: "BOD_in = 200 mg/L, Q = 10,000 m³/d, V = 4,000 m³, MLVSS = 2,000 mg/L. What is F:M?",
          solution: "F:M = (200 × 10,000) ÷ (4,000 × 2,000)\n= 2,000,000 ÷ 8,000,000 = 0.25 kg BOD/kg MLVSS·d",
          answer: "0.25 kg BOD/kg MLVSS·d",
        },
        tip: "Conventional activated sludge F:M: 0.2–0.5. Extended aeration: 0.05–0.15. High F:M = dispersed growth, poor settling.",
      },
      {
        name: "BOD Removal Efficiency",
        formula: "E = (BOD_in − BOD_out) ÷ BOD_in × 100",
        units: "%",
        variables: [
          { sym: "E", desc: "Removal efficiency (%)" },
          { sym: "BOD_in", desc: "Influent BOD (mg/L)" },
          { sym: "BOD_out", desc: "Effluent BOD (mg/L)" },
        ],
        example: {
          problem: "Influent BOD = 220 mg/L, effluent BOD = 15 mg/L. What is the removal efficiency?",
          solution: "E = (220 − 15) ÷ 220 × 100 = 205 ÷ 220 × 100 = 93.2%",
          answer: "93.2%",
        },
        tip: "Ontario effluent limits are set site-specifically in each plant's ECA (federal baseline is 25 mg/L CBOD₅ and TSS). Secondary treatment typically achieves 85–95% BOD removal.",
      },
      {
        name: "Organic Loading Rate (OLR)",
        formula: "OLR = Q × BOD ÷ (V × 1000)",
        units: "kg BOD/m³·d",
        variables: [
          { sym: "Q", desc: "Flow rate (m³/d)" },
          { sym: "BOD", desc: "Influent BOD (mg/L; divide by 1000 to obtain kg/m³)" },
          { sym: "V", desc: "Reactor volume (m³)" },
        ],
        example: {
          problem: "Q = 5,000 m³/d, BOD = 250 mg/L, V = 2,500 m³. What is the OLR?",
          solution: "OLR = 5,000 × 250 ÷ (2,500 × 1000) = 1,250,000 ÷ 2,500,000 = 0.5 kg BOD/m³·d",
          answer: "0.5 kg BOD/m³·d",
        },
        tip: "The ÷1000 in this equation converts BOD from mg/L to kg/m³. Typical OLR for activated sludge: 0.3–0.8 kg BOD/m³·d. Exceeding design OLR can cause process upset.",
        useWhen: "Use when flow, influent BOD, and reactor volume are given and the organic loading on the reactor is requested.",
      },
    ],
  },
  {
    id: "math",
    label: "Math & Conversions",
    icon: "📐",
    color: "#C2410C",
    bg: "#FFF7ED",
    formulas: [
      {
        name: "Concentration (C = m/V)",
        formula: "C = m ÷ V",
        units: "mg/L  or  g/m³",
        variables: [
          { sym: "C", desc: "Concentration (mg/L)" },
          { sym: "m", desc: "Mass of solute (mg or g)" },
          { sym: "V", desc: "Volume of solution (L or m³)" },
        ],
        example: {
          problem: "5 g of alum is dissolved in 200 L of water. What is the concentration?",
          solution: "C = 5,000 mg ÷ 200 L = 25 mg/L",
          answer: "25 mg/L",
        },
        tip: "1 mg/L = 1 g/m³ = 1 ppm (in water). This is the most fundamental water chemistry relationship.",
      },
      {
        name: "Percent Solution",
        formula: "% = (mass of solute ÷ mass of solution) × 100",
        units: "%",
        variables: [
          { sym: "mass of solute", desc: "Mass of chemical (g or kg)" },
          { sym: "mass of solution", desc: "Total mass including water (g or kg)" },
        ],
        example: {
          problem: "How many kg of NaOCl are in 100 L of 12.5% sodium hypochlorite solution? (density ≈ 1.2 kg/L)",
          solution: "Mass of solution = 100 × 1.2 = 120 kg\nMass of NaOCl = 120 × 0.125 = 15 kg",
          answer: "15 kg NaOCl",
        },
        tip: "For liquid chemicals, always account for density when converting between volume and mass.",
      },
      {
        name: "Unit Conversions — Flow",
        formula: "1 m³/s = 1,000 L/s = 86,400 m³/d = 86.4 ML/d",
        tip: "1 MGD (US) ≈ 3,785 m³/d. Ontario typically uses m³/d or ML/d for plant flows.",
      },
      {
        name: "Unit Conversions — Pressure",
        formula: "1 kPa = 0.102 m H₂O  |  1 m H₂O = 9.81 kPa  |  1 bar = 100 kPa",
        tip: "Atmospheric pressure ≈ 101.3 kPa = 10.33 m H₂O. Used for NPSH and pump head calculations.",
      },
      {
        name: "Area of a Circle",
        formula: "A = π × r²  =  π × D² ÷ 4",
        units: "m²",
        variables: [
          { sym: "A", desc: "Area (m²)" },
          { sym: "r", desc: "Radius (m)" },
          { sym: "D", desc: "Diameter (m)" },
        ],
        example: {
          problem: "What is the area of a 600 mm diameter pipe?",
          solution: "D = 0.6 m\nA = π × (0.6)² ÷ 4 = 3.14159 × 0.36 ÷ 4 = 0.2827 m²",
          answer: "0.2827 m²",
        },
        tip: "π ≈ 3.14159. For exam calculations, π ≈ 3.14 is acceptable.",
      },
      {
        name: "Specific Gravity",
        formula: "SG = ρ_substance ÷ ρ_water",
        units: "dimensionless",
        variables: [
          { sym: "SG", desc: "Specific gravity (dimensionless)" },
          { sym: "ρ_substance", desc: "Density of substance (kg/m³)" },
          { sym: "ρ_water", desc: "Density of water (1000 kg/m³ at 4°C)" },
        ],
        example: {
          problem: "Ferric sulphate solution has a density of 1,450 kg/m³. What is its specific gravity?",
          solution: "SG = 1,450 ÷ 1,000 = 1.45",
          answer: "SG = 1.45",
        },
        tip: "SG > 1 = denser than water. Chemical solutions typically have SG of 1.1–1.8. Used to convert between volume and mass.",
      },
    ],
  },
  {
    id: "regulations",
    label: "Ontario Regulations",
    icon: "📋",
    color: "#6D28D9",
    bg: "#EDE9FE",
    formulas: [
      {
        name: "O. Reg. 170/03 — Drinking Water Systems",
        formula: "Apply the schedules for the system category, treatment process, sampling location and parameter.",
        tip: "O. Reg. 170/03 sets treatment, monitoring, sampling and reporting requirements for the drinking-water systems it covers. A single turbidity number is not a universal filter-performance, alarm and reporting threshold.",
      },
      {
        name: "O. Reg. 128/04 — Certification of Drinking Water System Operators",
        formula: "Classes: OIT → Class 1 → Class 2 → Class 3 → Class 4 (based on system complexity)",
        tip: "Certificate and designation requirements differ for operators, operators-in-charge and overall responsible operators. Check the applicable role, subsystem class and renewal requirements in O. Reg. 128/04.",
      },
      {
        name: "O. Reg. 129/04 — Certification of Wastewater System Operators",
        formula: "Classes: OIT → Class 1 → Class 2 → Class 3 → Class 4 (based on system complexity)",
        tip: "Parallel to O. Reg. 128/04 but for wastewater. Class is determined by population served and treatment processes present.",
      },
      {
        name: "Ontario Drinking Water Standards — Key Limits",
        formula: "Use O. Reg. 169/03 for Ontario drinking-water quality standards; use O. Reg. 170/03 and the disinfection procedure for operational and reporting requirements.",
        tip: "Maximum Allowable Concentrations (MACs) are health-based limits. Aesthetic Objectives (AOs) are for taste/odour/appearance. Know both for the exam.",
      },
      {
        name: "Adverse Water Quality Incident (AWQI) Reporting",
        formula: "Make the required immediate verbal report; follow with written notice within 24 hours of the verbal report.",
        tip: "For reportable results or problems under O. Reg. 170/03 Schedule 16, immediately notify the Spills Action Centre (1-800-268-6060) and local medical officer of health; notify the system owner where required. Do not wait 24 hours to make the initial report. Follow the applicable corrective-action and issue-resolution requirements.",
      },
    ],
  },
];

const STARRED_KEY = "echelon_formula_stars_v1";

/** Every course formula sheet, grouped by region, built from the course registry so new sheets show up here. */
const SHEET_GROUPS: { label: string; note: string; families: string[] }[] = [
  { label: "Ontario", note: "metric units", families: ["ontario"] },
  { label: "Western Canada (BC, AB, SK, MB)", note: "metric units", families: ["western"] },
  { label: "United States", note: "US customary units: gpm, lb/day, psi", families: ["us-wpi", "us-state"] },
];
function formulaSheetsFor(families: string[]) {
  const sheets = new Map<string, { label: string; tracks: Set<string> }>();
  for (const c of getAllCourses()) {
    if (!c.isActive || !c.formulaPath || !families.includes(c.examFamily)) continue;
    const entry = sheets.get(c.formulaPath) ?? { label: c.displayName, tracks: new Set<string>() };
    entry.tracks.add(c.track ?? "");
    sheets.set(c.formulaPath, entry);
  }
  // One sheet can serve several courses (for example treatment and distribution); say so in the label.
  return Array.from(sheets, ([href, { label, tracks }]) => ({
    href,
    label: label
      + (tracks.has("water-distribution") ? " + Distribution" : "")
      + (tracks.has("wastewater-collection") ? " + Collection" : ""),
  }));
}

// ── FORMULA CARD ─────────────────────────────────────────────────────────────
function FormulaCard({ formula, color, bg }: { formula: Formula; color: string; bg: string }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div style={{
      background: "#fff",
      borderRadius: 14,
      border: "1px solid #E5E7EB",
      overflow: "hidden",
      transition: "box-shadow 0.2s",
      boxShadow: expanded ? "0 4px 20px rgba(0,0,0,0.08)" : "0 1px 4px rgba(0,0,0,0.04)",
    }}>
      {/* Header */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setExpanded(!expanded); } }}
        onClick={() => setExpanded(!expanded)}
        style={{
          padding: "16px 20px",
          cursor: "pointer",
          display: "flex",
          alignItems: "flex-start",
          gap: 14,
          background: expanded ? bg : "#fff",
          transition: "background 0.2s",
        }}
      >
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: "#0F172A", marginBottom: 6 }}>
            {formula.name}
          </div>
          <div style={{
            fontFamily: "'JetBrains Mono', 'Fira Code', 'Courier New', monospace",
            fontSize: 13,
            fontWeight: 700,
            color: `color-mix(in srgb, ${color} 72%, #0F172A)`,
            background: `${color}12`,
            padding: "6px 12px",
            borderRadius: 8,
            display: "inline-block",
            letterSpacing: "0.02em",
          }}>
            {formula.formula}
          </div>
          {formula.units && (
            <div style={{ fontSize: 10, color: "#5B6B82", marginTop: 4, fontWeight: 600 }}>
              Units: {formula.units}
            </div>
          )}
        </div>
        <div style={{
          fontSize: 11,
          color: expanded ? color : "#94A3B8",
          fontWeight: 700,
          flexShrink: 0,
          marginTop: 2,
          transition: "color 0.15s",
        }}>
          {expanded ? "▲ Less" : "▼ More"}
        </div>
      </div>

      {/* Expanded content */}
      {expanded && (
        <div style={{ padding: "0 20px 20px", animation: "fadeDown 0.2s ease both" }}>
          {/* Variables */}
          {formula.variables && formula.variables.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 9, fontWeight: 700, color: "#5B6B82", letterSpacing: "0.1em", marginBottom: 8 }}>
                VARIABLES
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {formula.variables.map((v, i) => (
                  <div key={i} style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
                    <span style={{
                      fontFamily: "monospace",
                      fontSize: 12,
                      fontWeight: 800,
                      color: color,
                      minWidth: 60,
                      flexShrink: 0,
                    }}>{v.sym}</span>
                    <span style={{ fontSize: 11, color: "#374151" }}>{v.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Worked example */}
          {formula.example && (
            <div style={{
              background: "#F8FAFC",
              borderRadius: 10,
              padding: "14px 16px",
              marginBottom: 12,
              border: "1px solid #E5E7EB",
            }}>
              <div style={{ fontSize: 9, fontWeight: 700, color: "#5B6B82", letterSpacing: "0.1em", marginBottom: 8 }}>
                WORKED EXAMPLE
              </div>
              <div style={{ fontSize: 11, fontWeight: 600, color: "#0F172A", marginBottom: 10, lineHeight: 1.5 }}>
                {formula.example.problem}
              </div>
              <div style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 11,
                color: "#374151",
                background: "#fff",
                borderRadius: 8,
                padding: "10px 12px",
                marginBottom: 10,
                border: "1px solid #E5E7EB",
                whiteSpace: "pre-line",
                lineHeight: 1.7,
              }}>
                {formula.example.solution}
              </div>
              <div style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                background: `${color}15`,
                color: color,
                padding: "5px 12px",
                borderRadius: 20,
                fontSize: 11,
                fontWeight: 800,
              }}>
                ✓ Answer: {formula.example.answer}
              </div>
            </div>
          )}

          {/* Tip */}
          {formula.tip && (
            <div style={{
              background: "#EFF6FF",
              borderRadius: 8,
              padding: "10px 14px",
              borderLeft: "3px solid #3B82F6",
              fontSize: 11,
              color: "#1E3A5F",
              lineHeight: 1.6,
            }}>
              <span style={{ fontWeight: 700, color: "#1D4ED8" }}>💡 Exam Tip: </span>
              {formula.tip}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── MAIN PAGE ────────────────────────────────────────────────────────────────
export default function Formulas() {
  const t = useT();
  usePageMeta({
    title: t("Operator Exam Formula Library", "Formules pour les examens d'opérateur"),
    description: `${CATEGORIES.reduce((sum, c) => sum + c.formulas.length, 0)} core water and wastewater operator exam formulas (metric units) with worked examples and exam tips, plus links to the Ontario, western Canada and US formula sheets.`,
    path: "/formulas",
    noindex: true
  });
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandAll, setExpandAll] = useState(false);
  const [onlyStarred, setOnlyStarred] = useState(false);
  const [starred, setStarred] = useState<string[]>(() => {
    try { const raw = JSON.parse(localStorage.getItem(STARRED_KEY) ?? "[]"); return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : []; } catch { return []; }
  });
  useEffect(() => {
    try { localStorage.setItem(STARRED_KEY, JSON.stringify(starred)); } catch { /* storage unavailable: stars last for this visit only */ }
  }, [starred]);
  const toggleStar = (name: string) => setStarred(prev => prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name]);

  const filteredCategories = CATEGORIES.map(cat => ({
    ...cat,
    formulas: cat.formulas.filter(f => {
      if (onlyStarred && !starred.includes(f.name)) return false;
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return (
        f.name.toLowerCase().includes(q) ||
        f.formula.toLowerCase().includes(q) ||
        cat.label.toLowerCase().includes(q) ||
        (f.variables?.some(variable => `${variable.sym} ${variable.desc}`.toLowerCase().includes(q)) ?? false) ||
        (f.tip?.toLowerCase().includes(q) ?? false) ||
        (f.example?.problem.toLowerCase().includes(q) ?? false)
      );
    }),
  })).filter(cat => {
    if (activeCategory && cat.id !== activeCategory) return false;
    return cat.formulas.length > 0;
  });

  const totalFormulas = CATEGORIES.reduce((sum, c) => sum + c.formulas.length, 0);

  return (
    <div className="formulas-page learning-redesign legacy-formula-page" style={{ minHeight: "100vh", background: "#F1F5F9", fontFamily: "'Sora', sans-serif" }}>
      <style>{`
        @keyframes fadeUp   { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
        @keyframes fadeDown { from{opacity:0;transform:translateY(-8px)} to{opacity:1;transform:translateY(0)} }
        .cat-chip:hover { opacity: 0.85; transform: translateY(-1px); }
        .search-input:focus { outline: none; border-color: #3B82F6 !important; box-shadow: 0 0 0 3px rgba(59,130,246,0.15); }
        @media print {
          .echelon-site-header, .formulas-filter, .formula-star, .formulas-intro a { display: none !important; }
          .formulas-page { background: #fff !important; }
        }
        @media (max-width: 640px) {
          .formulas-content { padding: 16px 14px 60px !important; }
          .formulas-category-filter { padding: 10px 14px !important; }
          .formula-card-header { padding: 12px 14px !important; }
          .formula-card-body { padding: 0 14px 14px !important; }
        }
      `}</style>

      <SiteNav currentPath="/formulas" />

      {/* ── COMPACT HEADER ── */}
      <header className="formulas-intro" style={{ background: "#fff", borderBottom: "1px solid #E5E7EB", padding: "20px 24px 14px" }}>
        <div style={{ maxWidth: 960, margin: "0 auto" }}>
          <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#1757B8", letterSpacing: "0.06em", textTransform: "uppercase" }}>{t("Canada and the United States", "Canada et États-Unis")}</p>
          <h1 style={{ fontSize: "clamp(24px, 4vw, 32px)", fontWeight: 800, color: "#000", margin: "4px 0 6px" }}>{t("Formula library", "Formules")}</h1>
          <p style={{ margin: 0, fontSize: 15, color: "#000", lineHeight: 1.5 }}>
            {t("Find the formula sheet for your exam below. The core formulas on this page use metric units and come with worked examples.", "Trouvez ci-dessous la feuille de formules de votre examen. Les formules de cette page sont en unités métriques, avec des exemples résolus, et sont présentées en anglais. Les cours du Québec comprennent leurs propres questions de calcul, en français.")}
          </p>
          <details className="formula-sheet-picker" style={{ marginTop: 12 }}>
            <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: 15, color: "#1757B8", minHeight: 44, display: "flex", alignItems: "center" }}>{t("Find the formula sheet for your exam", "Trouver la feuille de formules de votre examen")}</summary>
            <div style={{ display: "grid", gap: 14, padding: "6px 0 10px" }}>
              {SHEET_GROUPS.map(group => (
                <div key={group.label}>
                  <p style={{ margin: "0 0 6px", fontSize: 14, color: "#000" }}><strong>{group.label}</strong> · {group.note}</p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {formulaSheetsFor(group.families).map(sheet => (
                      <Link key={sheet.href} href={sheet.href} style={{ display: "inline-flex", alignItems: "center", minHeight: 40, padding: "0 12px", borderRadius: 999, border: "1.5px solid #CBD5E1", background: "#fff", color: "#000", fontWeight: 600, fontSize: 14, textDecoration: "none" }}>{sheet.label}</Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </details>
          <p style={{ margin: "6px 0 0", fontSize: 15 }}>
            <Link href="/math-practice" style={{ color: "#1757B8", fontWeight: 700 }}>{t("Practise calculation questions →", "Pratiquer les questions de calcul (en anglais) →")}</Link>
          </p>
          <div style={{ marginTop: 18, padding: "16px 18px", borderRadius: 14, background: "#F8FAFC", border: "1px solid #E2E8F0" }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: "#0F172A", letterSpacing: "0.06em", textTransform: "uppercase" }}>{t("Start with the common calculations", "Commencez par les calculs courants")}</div>
            <p style={{ margin: "5px 0 12px", color: "#475569", fontSize: 13, lineHeight: 1.5 }}>{t("Search by a formula name, variable, category, or the wording of an exam question.", "Cherchez par nom de formule, variable, catégorie ou formulation d'une question d'examen (en anglais).")}</p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {["CT Value", "Flow Rate", "Detention Time", "SVI", "Pump Power"].map(term => (
                <button key={term} type="button" onClick={() => { setSearchQuery(term); setActiveCategory(null); window.scrollTo({ top: 230, behavior: "smooth" }); }} style={{ minHeight: 38, padding: "0 12px", borderRadius: 999, border: "1px solid #CBD5E1", background: "#fff", color: "#1757B8", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
                  {term}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* ── SEARCH AND CATEGORY BAR (stays in view while scrolling) ── */}
      <div className="formulas-filter" style={{
        position: "sticky", top: 0, zIndex: 20,
        background: "#fff",
        borderBottom: "1px solid #E5E7EB",
        padding: "12px 24px",
      }}>
        <div style={{ maxWidth: 960, margin: "0 auto", display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <input
              className="search-input"
              type="search"
              aria-label={t("Search formulas", "Chercher une formule")}
              placeholder={t("Search formulas, e.g. 'CT value', 'SVI', 'flow rate'", "Chercher, p. ex. « CT value », « SVI », « flow rate »")}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{ flex: "1 1 240px", minHeight: 44, padding: "8px 14px", borderRadius: 10, border: "1.5px solid #CBD5E1", background: "#fff", color: "#000", fontSize: 15, fontFamily: "inherit", boxSizing: "border-box" }}
            />
            <button type="button" aria-pressed={onlyStarred} onClick={() => setOnlyStarred(!onlyStarred)} className="formula-tool-btn"
              style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, border: "1.5px solid #1757B8", background: onlyStarred ? "#1757B8" : "#fff", color: onlyStarred ? "#fff" : "#1757B8", fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>
              ★ Starred ({starred.length})
            </button>
            <button type="button" onClick={() => setExpandAll(!expandAll)} className="formula-tool-btn"
              style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, border: "1.5px solid #CBD5E1", background: "#fff", color: "#000", fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>
              {expandAll ? "Collapse all" : "Expand all"}
            </button>
            <button type="button" onClick={() => window.print()} className="formula-tool-btn"
              style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, border: "1.5px solid #CBD5E1", background: "#fff", color: "#000", fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>
              Print
            </button>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "nowrap", overflowX: "auto", paddingBottom: 2 }} role="group" aria-label={t("Formula categories", "Catégories de formules")}>
            <button className="cat-chip" onClick={() => setActiveCategory(null)}
              style={{ minHeight: 40, padding: "0 14px", borderRadius: 20, border: `1.5px solid ${!activeCategory ? "#1757B8" : "#CBD5E1"}`, background: !activeCategory ? "#EFF6FF" : "#fff", color: !activeCategory ? "#1757B8" : "#000", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", flexShrink: 0 }}>
              All ({totalFormulas})
            </button>
            {CATEGORIES.map(cat => (
              <button key={cat.id} className="cat-chip" onClick={() => setActiveCategory(activeCategory === cat.id ? null : cat.id)}
                style={{ minHeight: 40, padding: "0 14px", borderRadius: 20, border: `1.5px solid ${activeCategory === cat.id ? cat.color : "#CBD5E1"}`, background: activeCategory === cat.id ? cat.bg : "#fff", color: activeCategory === cat.id ? cat.color : "#000", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", flexShrink: 0, display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" }}>
                <span>{cat.icon}</span><span>{cat.label}</span><span style={{ color: "#475569", fontWeight: 600 }}>{cat.formulas.length}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── FORMULA CONTENT ── */}
      <div className="formulas-content" style={{ maxWidth: 960, margin: "0 auto", padding: "28px 24px 80px" }}>
        {filteredCategories.length === 0 ? (
          <div style={{
            background: "#fff", borderRadius: 16, padding: "48px",
            textAlign: "center", border: "1px solid #E5E7EB",
          }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>🔍</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: "#0F172A", marginBottom: 8 }}>
              No formulas found
            </div>
            <div style={{ fontSize: 12, color: "#5B6B82" }}>
              {onlyStarred && starred.length === 0 ? "Tap the star on a formula to keep it here." : "Try a different search term or clear the filter"}
            </div>
            <button
              onClick={() => { setSearchQuery(""); setActiveCategory(null); setOnlyStarred(false); }}
              style={{
                marginTop: 16, padding: "8px 20px", borderRadius: 8,
                border: "1px solid #1D4ED8", background: "#EFF6FF",
                color: "#1D4ED8", fontSize: 12, fontWeight: 700,
                cursor: "pointer", fontFamily: "inherit",
              }}
            >
              Clear Search
            </button>
          </div>
        ) : (
          filteredCategories.map(cat => (
            <div key={cat.id} style={{ marginBottom: 36, animation: "fadeUp 0.3s ease both" }}>
              {cat.id === "disinfection" && <FormulaSourceNotes />}
              {/* Category header */}
              <div style={{
                display: "flex", alignItems: "center", gap: 10,
                marginBottom: 14,
              }}>
                <div style={{
                  width: 36, height: 36, borderRadius: 10,
                  background: cat.bg, border: `2px solid ${cat.color}30`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 18,
                }}>{cat.icon}</div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: "#0F172A" }}>{cat.label}</div>
                  <div style={{ fontSize: 10, color: "#5B6B82", fontWeight: 600 }}>
                    {cat.formulas.length} formula{cat.formulas.length !== 1 ? "s" : ""}
                  </div>
                </div>
                <div style={{ flex: 1, height: 1, background: "#E5E7EB", marginLeft: 8 }} />
              </div>

              {/* Formula cards */}
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {cat.formulas.map((f, i) => (
                  <FormulaCardWrapper
                    key={i}
                    formula={f}
                    color={cat.color}
                    bg={cat.bg}
                    forceExpand={expandAll}
                    starred={starred.includes(f.name)}
                    onToggleStar={() => toggleStar(f.name)}
                  />
                ))}
              </div>
            </div>
          ))
        )}

        {/* Quick reference cheat sheet */}
        {!searchQuery && !activeCategory && (
          <div style={{
            background: "linear-gradient(135deg, #0F172A, #1E3A5F)",
            borderRadius: 20, padding: "28px 28px",
            marginTop: 8,
          }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: "#fff", marginBottom: 4 }}>
              📌 Quick Reference — Most Common Exam Formulas
            </div>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.6)", marginBottom: 20 }}>
              Memorize these first — they appear on almost every Ontario operator exam
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 10 }}>
              {[
                { label: "CT Value", f: "CT = C × T", unit: "mg·min/L", color: "#0F766E" },
                { label: "Chlorine Dose", f: "Dose = Demand + Residual", unit: "mg/L", color: "#1D4ED8" },
                { label: "Flow Rate", f: "Q = A × V", unit: "m³/s", color: "#1D4ED8" },
                { label: "Detention Time", f: "HRT = V ÷ Q", unit: "hours", color: "#1D4ED8" },
                { label: "SVI", f: "SVI = (SV₃₀ × 1000) ÷ MLSS", unit: "mL/g", color: "#059669" },
                { label: "F:M Ratio", f: "F:M = BOD × Q ÷ (V × MLVSS)", unit: "kg/kg·d", color: "#059669" },
                { label: "Chemical Feed", f: "Feed = Q × Dose ÷ (1000 × Purity)", unit: "kg/d", color: "#7C3AED" },
                { label: "BOD Removal", f: "E = (BOD_in − BOD_out) ÷ BOD_in × 100", unit: "%", color: "#059669" },
                { label: "Pump Power", f: "P (kW) = ρgQH ÷ (1000η)", unit: "kW", color: "#B45309" },
                { label: "TDH", f: "TDH = Static + Friction + Minor", unit: "m", color: "#B45309" },
              ].map((item, i) => (
                <div key={i} style={{
                  background: "rgba(255,255,255,0.06)",
                  borderRadius: 10, padding: "12px 14px",
                  border: "1px solid rgba(255,255,255,0.08)",
                }}>
                  <div style={{ fontSize: 9, fontWeight: 700, color: "rgba(255,255,255,0.5)", marginBottom: 4, letterSpacing: "0.08em" }}>
                    {item.label.toUpperCase()}
                  </div>
                  <div style={{
                    fontFamily: "monospace", fontSize: 12,
                    fontWeight: 700, color: item.color, marginBottom: 3,
                  }}>
                    {item.f}
                  </div>
                  <div style={{ fontSize: 9, color: "rgba(255,255,255,0.4)" }}>Units: {item.unit}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Wrapper to support forceExpand
function FormulaCardWrapper({
  formula, color, bg, forceExpand, starred, onToggleStar,
}: {
  formula: Formula; color: string; bg: string; forceExpand: boolean; starred: boolean; onToggleStar: () => void;
}) {
  const [localExpand, setLocalExpand] = useState(false);
  const isExpanded = forceExpand || localExpand;
  const toggleExpanded = () => setLocalExpand(value => !value);
  const detailsId = `formula-details-${formula.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;
  // Section colours are tuned for borders and icons; darken them for text on their own tint.
  const readable = `color-mix(in srgb, ${color} 72%, #0F172A)`;

  return (
    <div className="learning-redesign-formula-card" style={{
      background: "#fff",
      borderRadius: 14,
      border: "1px solid #E5E7EB",
      overflow: "hidden",
      transition: "box-shadow 0.2s",
      boxShadow: isExpanded ? "0 4px 20px rgba(0,0,0,0.08)" : "0 1px 4px rgba(0,0,0,0.04)",
    }}>
      {/* Header */}
      <div
        className="learning-redesign-formula-card__header"
        onClick={toggleExpanded}
        style={{
          padding: "16px 20px",
          cursor: "pointer",
          display: "flex",
          alignItems: "flex-start",
          gap: 14,
          background: isExpanded ? bg : "#fff",
          transition: "background 0.2s",
        }}
      >
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: "#0F172A", marginBottom: 6, display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ flex: 1 }}>{formula.name}</span>
            <button
              type="button"
              className="formula-star"
              aria-pressed={starred}
              aria-label={starred ? `Remove ${formula.name} from starred formulas` : `Star ${formula.name}`}
              onClick={event => { event.stopPropagation(); onToggleStar(); }}
              style={{ minWidth: 36, minHeight: 36, border: "none", background: "transparent", cursor: "pointer", fontSize: 20, lineHeight: 1, color: starred ? "#1757B8" : "#475569" }}
            >{starred ? "★" : "☆"}</button>
          </div>
          <div style={{
            fontFamily: "'JetBrains Mono', 'Fira Code', 'Courier New', monospace",
            fontSize: 13,
            fontWeight: 700,
            color: readable,
            background: `${color}12`,
            padding: "6px 12px",
            borderRadius: 8,
            display: "inline-block",
            letterSpacing: "0.02em",
          }}>
            {formula.formula}
          </div>
          {formula.units && (
            <div style={{ fontSize: 13, color: "#475569", marginTop: 4, fontWeight: 600 }}>
              Units: {formula.units}
            </div>
          )}
          {formula.useWhen && (
            <div style={{ fontSize: 12, color: "#5B6B82", marginTop: 8, lineHeight: 1.45 }}>
              <strong style={{ color: "#334155" }}>Use when:</strong> {formula.useWhen}
            </div>
          )}
        </div>
        {/* The whole header opens on click; this button is the keyboard and screen-reader control. */}
        <button
          type="button"
          aria-expanded={isExpanded}
          aria-controls={isExpanded ? detailsId : undefined}
          aria-label={`${isExpanded ? "Less" : "More"} about ${formula.name}`}
          onClick={event => { event.stopPropagation(); toggleExpanded(); }}
          style={{
            fontSize: 13,
            fontFamily: "inherit",
            color: isExpanded ? readable : "#475569",
            fontWeight: 700,
            flexShrink: 0,
            minHeight: 36,
            padding: "0 4px",
            border: "none",
            background: "transparent",
            cursor: "pointer",
            transition: "color 0.15s",
          }}
        >
          {isExpanded ? "▲ Less" : "▼ More"}
        </button>
      </div>

      {/* Expanded content */}
      {isExpanded && (
        <div id={detailsId} style={{ padding: "0 20px 20px", animation: "fadeDown 0.2s ease both" }}>
          {/* Variables */}
          {formula.variables && formula.variables.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#475569", letterSpacing: "0.1em", marginBottom: 8 }}>
                VARIABLES
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {formula.variables.map((v, i) => (
                  <div key={i} style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
                    <span style={{
                      fontFamily: "monospace",
                      fontSize: 12,
                      fontWeight: 800,
                      color: color,
                      minWidth: 60,
                      flexShrink: 0,
                    }}>{v.sym}</span>
                    <span style={{ fontSize: 13, color: "#374151" }}>{v.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Worked example */}
          {formula.example && (
            <div style={{
              background: "#F8FAFC",
              borderRadius: 10,
              padding: "14px 16px",
              marginBottom: 12,
              border: "1px solid #E5E7EB",
            }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#475569", letterSpacing: "0.1em", marginBottom: 8 }}>
                WORKED EXAMPLE
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#0F172A", marginBottom: 10, lineHeight: 1.5 }}>
                {formula.example.problem}
              </div>
              <div style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 13,
                color: "#374151",
                background: "#fff",
                borderRadius: 8,
                padding: "10px 12px",
                marginBottom: 10,
                border: "1px solid #E5E7EB",
                whiteSpace: "pre-line",
                lineHeight: 1.7,
              }}>
                {formula.example.solution}
              </div>
              <div style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                background: `${color}15`,
                color: color,
                padding: "5px 12px",
                borderRadius: 20,
                fontSize: 13,
                fontWeight: 800,
              }}>
                ✓ Answer: {formula.example.answer}
              </div>
            </div>
          )}

          {/* Tip */}
          {formula.tip && (
            <div style={{
              background: "#EFF6FF",
              borderRadius: 8,
              padding: "10px 14px",
              borderLeft: "3px solid #3B82F6",
              fontSize: 13,
              color: "#1E3A5F",
              lineHeight: 1.6,
            }}>
              <span style={{ fontWeight: 700, color: "#1D4ED8" }}>💡 Exam Tip: </span>
              {formula.tip}
            </div>
          )}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 14 }}>
            <Link href="/math-practice" className="formula-practice-link" style={{ display: "inline-flex", alignItems: "center", minHeight: 42, padding: "0 14px", borderRadius: 10, background: color, color: "#fff", fontSize: 13, fontWeight: 800, textDecoration: "none" }}>
              Practise this formula →
            </Link>
            <button type="button" onClick={onToggleStar} aria-pressed={starred} style={{ minHeight: 42, padding: "0 14px", borderRadius: 10, border: `1.5px solid ${color}`, background: "#fff", color, fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>
              {starred ? "★ Saved for review" : "☆ Save for review"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
