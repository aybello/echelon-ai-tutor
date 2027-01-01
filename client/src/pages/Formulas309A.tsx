// Electrician 309A formula sheet
// Mirrors the structure of FormulasWater1.tsx. Two things are added for this trade: every card says whether the
// formula is on the official sheet handed out in the exam, and the worked steps are stored so the test can
// recompute each one. Root 3 is 1.73 and pi is 3.14 throughout, as on the official sheet.

import { useEffect, useRef, useState } from "react";
import {
  Activity, BatteryCharging, Cable, Cog, GitFork, Repeat2, Search, SlidersHorizontal, Spline, Triangle, Zap,
  type LucideIcon,
} from "lucide-react";
import { Link } from "wouter";
import { usePageMeta } from "@/hooks/usePageMeta";
import SiteNav from "@/components/SiteNav";
import { useT } from "@/lib/siteLanguage";

// ── TYPES ────────────────────────────────────────────────────────────────────
export interface WorkedStep {
  find: string;
  /** Arithmetic only, so the test can evaluate it. */
  work: string;
  result: string;
  /** True when the result shown is rounded. */
  rounded?: boolean;
}
export interface Formula309A {
  name: string;
  formula: string;
  variables: { sym: string; desc: string }[];
  when: string;
  example: { problem: string; steps: WorkedStep[]; answer: string };
  mistake: string;
  /** Names of the matching entries on the official sheet. Empty means the learner has to remember it. */
  official: string[];
  /** Where the printed wording on the official sheet can mislead. */
  trap?: string;
}
export interface FormulaCategory309A {
  id: string;
  label: string;
  icon: LucideIcon;
  color: string;
  bg: string;
  formulas: Formula309A[];
}

// ── OFFICIAL SOURCES ─────────────────────────────────────────────────────────
const OFFICIAL_EXAM_PAGE = "https://red-seal.ca/eng/trades/constelectric/exam-information.shtml";
const OFFICIAL_FORMULA_PDF = "https://red-seal.ca/_conf/assets/custom/docms/const-elect/formulas.pdf";

// ── FORMULA DATA ─────────────────────────────────────────────────────────────
export const FORMULA_309A_CATEGORIES: FormulaCategory309A[] = [
  {
    id: "ohms-law-power",
    label: "Ohm's law and power",
    icon: Zap,
    color: "#1757B8",
    bg: "#EFF6FF",
    formulas: [
      {
        name: "Current from voltage and resistance",
        formula: "I = E ÷ R",
        variables: [
          { sym: "I", desc: "Current (A)" },
          { sym: "E", desc: "Voltage across the part (V)" },
          { sym: "R", desc: "Resistance of the part (Ω)" },
        ],
        when: "You know the voltage across a resistive part and its resistance, and need the current it should draw.",
        example: {
          problem: "A 240 V water heater element measures 19.2 Ω. What current should it draw?",
          steps: [{ find: "I", work: "240 ÷ 19.2", result: "12.5 A" }],
          answer: "12.5 A",
        },
        mistake: "Using the supply voltage for one part of a series circuit. Use the voltage across that part, which is only a share of the supply.",
        official: ["Current"],
      },
      {
        name: "Voltage from current and resistance",
        formula: "E = I × R",
        variables: [
          { sym: "E", desc: "Voltage across the resistance (V)" },
          { sym: "I", desc: "Current through the resistance (A)" },
          { sym: "R", desc: "Resistance (Ω)" },
        ],
        when: "You need the voltage lost across a conductor, splice or resistor. The official sheet prints Ohm's law only as I = E ÷ R, so practise turning it around.",
        example: {
          problem: "A run of conductor has a total resistance of 0.35 Ω and carries 22 A. What voltage is lost in it?",
          steps: [{ find: "E", work: "22 × 0.35", result: "7.7 V" }],
          answer: "7.7 V",
        },
        mistake: "Dividing because the printed version has a division sign. With current and resistance known, multiply.",
        official: [],
      },
      {
        name: "Power from voltage and current",
        formula: "P = E × I",
        variables: [
          { sym: "P", desc: "Power (W)" },
          { sym: "E", desc: "Voltage (V)" },
          { sym: "I", desc: "Current (A)" },
        ],
        when: "The load is DC, or single-phase and resistive, so the power factor is 1.",
        example: {
          problem: "A 120 V kettle draws 11.5 A. What power does it use?",
          steps: [{ find: "P", work: "120 × 11.5", result: "1,380 W" }],
          answer: "1,380 W",
        },
        mistake: "Calling the answer watts for a motor or other inductive load. Volts times amperes gives volt-amperes there. Multiply by the power factor to get watts.",
        official: ["Power (E × I)"],
      },
      {
        name: "Power lost in a resistance",
        formula: "P = I² × R",
        variables: [
          { sym: "P", desc: "Power turned into heat (W)" },
          { sym: "I", desc: "Current through the resistance (A)" },
          { sym: "R", desc: "Resistance (Ω)" },
        ],
        when: "You need the heat made in a conductor, connection or resistor and you know the current through it.",
        example: {
          problem: "A poor connection has a resistance of 0.08 Ω and carries 40 A. How much heat does it make?",
          steps: [{ find: "P", work: "40² × 0.08", result: "128 W" }],
          answer: "128 W",
        },
        mistake: "Forgetting the square. Because current is squared, doubling the current makes four times the heat.",
        official: ["Power (I² × R)"],
      },
      {
        name: "Power and resistance from voltage",
        formula: "P = E² ÷ R   and   R = E² ÷ P",
        variables: [
          { sym: "P", desc: "Power (W)" },
          { sym: "E", desc: "Voltage across the load (V)" },
          { sym: "R", desc: "Resistance of the load (Ω)" },
        ],
        when: "A heater is connected to a voltage other than its rating. Find its resistance from the nameplate, then its power at the actual voltage.",
        example: {
          problem: "A heater is rated 2,500 W at 240 V. What power does it give on 208 V, if its resistance stays the same?",
          steps: [
            { find: "R", work: "240² ÷ 2,500", result: "23.04 Ω" },
            { find: "P", work: "208² ÷ 23.04", result: "1,878 W", rounded: true },
          ],
          answer: "About 1,878 W",
        },
        mistake: "Scaling the power by 208 ÷ 240 once. Voltage is squared, so the power falls by that ratio twice.",
        official: ["Power (E² ÷ R)", "Resistance"],
      },
    ],
  },
  {
    id: "series-parallel",
    label: "Series and parallel",
    icon: GitFork,
    color: "#0F766E",
    bg: "#F0FDFA",
    formulas: [
      {
        name: "Resistances in series",
        formula: "R total = R1 + R2 + R3",
        variables: [
          { sym: "R total", desc: "Resistance seen by the supply (Ω)" },
          { sym: "R1, R2, R3", desc: "Each resistance in the single path (Ω)" },
        ],
        when: "There is one path for current. The same current flows through each part and the voltages add up to the supply.",
        example: {
          problem: "Resistors of 15 Ω, 27 Ω and 33 Ω are in series on 120 V. What current flows?",
          steps: [
            { find: "R total", work: "15 + 27 + 33", result: "75 Ω" },
            { find: "I", work: "120 ÷ 75", result: "1.6 A" },
          ],
          answer: "1.6 A through all three",
        },
        mistake: "Dividing the supply voltage equally between unequal resistors. The largest resistance takes the largest share.",
        official: [],
      },
      {
        name: "Resistances in parallel",
        formula: "1 ÷ R total = 1 ÷ R1 + 1 ÷ R2 + 1 ÷ R3",
        variables: [
          { sym: "R total", desc: "Resistance seen by the supply (Ω)" },
          { sym: "R1, R2, R3", desc: "Resistance of each branch (Ω)" },
        ],
        when: "Branches share the same two points. For two branches you can use R total = (R1 × R2) ÷ (R1 + R2).",
        example: {
          problem: "Loads of 24 Ω, 36 Ω and 72 Ω are connected in parallel. What is the total resistance?",
          steps: [{ find: "R total", work: "1 ÷ (1 ÷ 24 + 1 ÷ 36 + 1 ÷ 72)", result: "12 Ω" }],
          answer: "12 Ω",
        },
        mistake: "Stopping before the last step, which is to divide 1 by the sum. As a check, the total must be smaller than the smallest branch.",
        official: [],
      },
    ],
  },
  {
    id: "ac-power-factor",
    label: "AC and power factor",
    icon: Activity,
    color: "#6D28D9",
    bg: "#F5F3FF",
    formulas: [
      {
        name: "Power factor",
        formula: "PF = true power ÷ apparent power",
        variables: [
          { sym: "PF", desc: "Power factor, a number from 0 to 1 (no unit)" },
          { sym: "true power", desc: "Power that does work or makes heat (W or kW)" },
          { sym: "apparent power", desc: "Volts times amperes (VA or kVA)" },
        ],
        when: "You have a wattmeter reading and volt-amperes, or need to change between kW and kVA.",
        example: {
          problem: "A shop draws 18.4 kW and 23 kVA. What is its power factor?",
          steps: [{ find: "PF", work: "18.4 ÷ 23", result: "0.80" }],
          answer: "0.80, or 80%",
        },
        mistake: "Turning the fraction over. An answer above 1 means the two values are reversed.",
        official: ["Power factor"],
      },
      {
        name: "Inductive reactance",
        formula: "XL = 2 × π × f × L",
        variables: [
          { sym: "XL", desc: "Inductive reactance (Ω)" },
          { sym: "π", desc: "Use 3.14, as on the official sheet" },
          { sym: "f", desc: "Frequency (Hz)" },
          { sym: "L", desc: "Inductance (H)" },
        ],
        when: "You need the opposition a coil gives to AC. It rises with frequency.",
        example: {
          problem: "A coil has an inductance of 150 mH. What is its reactance at 60 Hz?",
          steps: [
            { find: "L", work: "150 ÷ 1,000", result: "0.15 H" },
            { find: "XL", work: "2 × 3.14 × 60 × 0.15", result: "56.5 Ω", rounded: true },
          ],
          answer: "About 56.5 Ω",
        },
        mistake: "Putting millihenries straight into the formula. Divide mH by 1,000 first.",
        official: [],
      },
      {
        name: "Capacitive reactance",
        formula: "XC = 1 ÷ (2 × π × f × C)",
        variables: [
          { sym: "XC", desc: "Capacitive reactance (Ω)" },
          { sym: "π", desc: "Use 3.14, as on the official sheet" },
          { sym: "f", desc: "Frequency (Hz)" },
          { sym: "C", desc: "Capacitance (F)" },
        ],
        when: "You need the opposition a capacitor gives to AC. It falls as frequency or capacitance rises.",
        example: {
          problem: "What is the reactance of a 45 µF capacitor at 60 Hz?",
          steps: [
            { find: "C", work: "45 ÷ 1,000,000", result: "0.000045 F" },
            { find: "XC", work: "1 ÷ (2 × 3.14 × 60 × 0.000045)", result: "59.0 Ω", rounded: true },
          ],
          answer: "About 59.0 Ω",
        },
        mistake: "Leaving the value in microfarads. Divide µF by 1,000,000 before you use it.",
        official: [],
      },
      {
        name: "Impedance of a series circuit",
        formula: "Z = √(R² + X²)",
        variables: [
          { sym: "Z", desc: "Impedance (Ω)" },
          { sym: "R", desc: "Resistance (Ω)" },
          { sym: "X", desc: "Net reactance, XL − XC (Ω)" },
        ],
        when: "Resistance and reactance are in series on AC. Once you have Z, the current is E ÷ Z.",
        example: {
          problem: "A solenoid has 20 Ω of resistance and 21 Ω of inductive reactance. What is its impedance?",
          steps: [{ find: "Z", work: "√(20² + 21²)", result: "29 Ω" }],
          answer: "29 Ω",
        },
        mistake: "Adding resistance and reactance directly, which gives 41 Ω here. They act a quarter cycle apart, so they combine like the sides of a right triangle.",
        official: [],
      },
      {
        name: "Reactive power",
        formula: "kvar = √(kVA² − kW²)",
        variables: [
          { sym: "kvar", desc: "Reactive power (kvar)" },
          { sym: "kVA", desc: "Apparent power (kVA)" },
          { sym: "kW", desc: "True power (kW)" },
        ],
        when: "You need the reactive part of a load, for example to see how much a capacitor bank would have to supply.",
        example: {
          problem: "A plant load is 48 kW and 60 kVA. What is its reactive power?",
          steps: [{ find: "kvar", work: "√(60² − 48²)", result: "36 kvar" }],
          answer: "36 kvar",
        },
        mistake: "Subtracting kW from kVA, which gives 12 here. Square both, subtract, then take the square root.",
        official: [],
      },
    ],
  },
  {
    id: "three-phase",
    label: "Three-phase",
    icon: Triangle,
    color: "#9A3412",
    bg: "#FFF7ED",
    formulas: [
      {
        name: "Line voltage in a wye system",
        formula: "E line = E phase × √3",
        variables: [
          { sym: "E line", desc: "Voltage between two lines (V)" },
          { sym: "E phase", desc: "Voltage from a line to the star point (V)" },
          { sym: "√3", desc: "Use 1.73, as on the official sheet" },
        ],
        when: "The source or load is wye-connected. In wye the line current equals the phase current.",
        example: {
          problem: "A wye system reads 347 V from line to neutral. What is the line voltage?",
          steps: [{ find: "E line", work: "347 × 1.73", result: "600 V", rounded: true }],
          answer: "About 600 V",
        },
        mistake: "Using this step on a delta winding. In delta the winding already sits between two lines, so its voltage is the line voltage.",
        official: ["Line voltage"],
      },
      {
        name: "Line current in a delta system",
        formula: "I line = I phase × √3",
        variables: [
          { sym: "I line", desc: "Current in the supply conductor (A)" },
          { sym: "I phase", desc: "Current in one winding or element (A)" },
          { sym: "√3", desc: "Use 1.73, as on the official sheet" },
        ],
        when: "The load is balanced and delta-connected. Each line feeds two windings.",
        example: {
          problem: "Each element of a balanced delta heater bank carries 26 A. What current is in each line?",
          steps: [{ find: "I line", work: "26 × 1.73", result: "45.0 A", rounded: true }],
          answer: "About 45.0 A",
        },
        mistake: "Doubling the phase current because two elements meet at each line. Their currents are out of step, so the line carries 1.73 times as much, not twice.",
        official: ["Line current (I phase × √3)"],
      },
      {
        name: "Three-phase volt-amperes",
        formula: "VA = E line × I line × √3   or   VA = E phase × I phase × 3",
        variables: [
          { sym: "VA", desc: "Apparent power of all three phases (VA)" },
          { sym: "E line, I line", desc: "Line voltage (V) and line current (A)" },
          { sym: "E phase, I phase", desc: "Phase voltage (V) and phase current (A)" },
        ],
        when: "You need the apparent power of a balanced load. Line values go with 1.73 and phase values go with 3.",
        example: {
          problem: "A balanced wye load on a 208Y/120 V panel draws 48 A per line. Find the volt-amperes both ways.",
          steps: [
            { find: "VA from phase values", work: "120 × 48 × 3", result: "17,280 VA" },
            { find: "VA from line values", work: "208 × 48 × 1.73", result: "17,272 VA", rounded: true },
          ],
          answer: "About 17,272 VA from line values. The small gap from 17,280 VA is rounding.",
        },
        mistake: "Mixing the two versions, such as line voltage times 3. Choose line values or phase values and stay with them.",
        official: ["Volt-amperes (line values)", "Volt-amperes (phase values)"],
      },
      {
        name: "Three-phase kilovolt-amperes",
        formula: "kVA = (E line × I line × √3) ÷ 1,000",
        variables: [
          { sym: "kVA", desc: "Apparent power (kVA)" },
          { sym: "E line", desc: "Line voltage (V)" },
          { sym: "I line", desc: "Line current (A)" },
        ],
        when: "You are choosing or checking a transformer, generator or UPS, which are rated in kVA.",
        example: {
          problem: "A 600 V three-phase feeder carries 72 A. What is the load in kVA?",
          steps: [
            { find: "VA", work: "600 × 72 × 1.73", result: "74,736 VA" },
            { find: "kVA", work: "74,736 ÷ 1,000", result: "74.7 kVA", rounded: true },
          ],
          answer: "About 74.7 kVA",
        },
        mistake: "Reading 74,736 as kVA. A 600 V feeder at 72 A cannot be a 74,736 kVA load.",
        official: ["Kilovolt-amperes"],
        trap: "The official sheet prints this line with no division by 1,000. Volts times amperes gives VA, so divide by 1,000 yourself to get kVA.",
      },
      {
        name: "Three-phase power from line values",
        formula: "P = E line × I line × √3 × PF",
        variables: [
          { sym: "P", desc: "Total true power (W)" },
          { sym: "E line", desc: "Line voltage (V)" },
          { sym: "I line", desc: "Line current (A)" },
          { sym: "PF", desc: "Power factor as a decimal" },
        ],
        when: "You have clamp meter and line-to-line voltage readings for a balanced load. It works for wye and delta.",
        example: {
          problem: "A 600 V three-phase motor draws 32 A at a power factor of 0.85. What power does it take in?",
          steps: [
            { find: "P", work: "600 × 32 × 1.73 × 0.85", result: "28,234 W", rounded: true },
            { find: "kW", work: "28,234 ÷ 1,000", result: "28.2 kW", rounded: true },
          ],
          answer: "About 28.2 kW",
        },
        mistake: "Leaving out the power factor. That gives kVA, which is larger than the kW the motor takes in.",
        official: ["Three-phase power", "Total power (line values)"],
      },
      {
        name: "Three-phase power from phase values",
        formula: "P = E phase × I phase × PF × 3",
        variables: [
          { sym: "P", desc: "Total true power (W)" },
          { sym: "E phase", desc: "Voltage across one phase of the load (V)" },
          { sym: "I phase", desc: "Current in one phase of the load (A)" },
          { sym: "PF", desc: "Power factor as a decimal" },
        ],
        when: "You know the voltage and current of a single winding or element and all three are the same.",
        example: {
          problem: "Each phase of a balanced wye load has 347 V across it and carries 15 A at a power factor of 0.90. What is the total power?",
          steps: [
            { find: "P", work: "347 × 15 × 0.90 × 3", result: "14,054 W", rounded: true },
            { find: "kW", work: "14,054 ÷ 1,000", result: "14.1 kW", rounded: true },
          ],
          answer: "About 14.1 kW",
        },
        mistake: "Stopping at the power of one phase, or multiplying by 1.73 as well as 3. Phase values need the 3 and nothing else.",
        official: ["Total power (phase values)"],
      },
    ],
  },
  {
    id: "transformers",
    label: "Transformers",
    icon: Repeat2,
    color: "#1757B8",
    bg: "#EFF6FF",
    formulas: [
      {
        name: "Turns ratio",
        formula: "Np ÷ Ns = Ep ÷ Es = Is ÷ Ip",
        variables: [
          { sym: "Np, Ns", desc: "Primary and secondary turns" },
          { sym: "Ep, Es", desc: "Primary and secondary winding voltage (V)" },
          { sym: "Ip, Is", desc: "Primary and secondary winding current (A)" },
        ],
        when: "You know one pair of values and need the turns, voltage or current on the other side.",
        example: {
          problem: "A 600 V to 120 V control transformer has 450 primary turns and supplies 30 A. Find the secondary turns and primary current, ignoring losses.",
          steps: [
            { find: "Ratio", work: "600 ÷ 120", result: "5" },
            { find: "Ns", work: "450 ÷ 5", result: "90 turns" },
            { find: "Ip", work: "30 ÷ 5", result: "6 A" },
          ],
          answer: "90 turns on the secondary and 6 A in the primary",
        },
        mistake: "Stepping the current the same way as the voltage. When voltage goes down, current goes up. That is why Is and Ip are reversed in the ratio.",
        official: ["Turn ratio"],
      },
      {
        name: "Full-load line current from VA",
        formula: "I line = VA ÷ (E line × √3)",
        variables: [
          { sym: "I line", desc: "Full-load line current (A)" },
          { sym: "VA", desc: "Three-phase rating (VA)" },
          { sym: "E line", desc: "Line voltage on the side you are working on (V)" },
        ],
        when: "You need the full-load current on either side of a three-phase transformer. For single-phase, leave out the √3.",
        example: {
          problem: "What is the full-load secondary line current of a 45 kVA, 600 V to 208Y/120 V three-phase transformer?",
          steps: [
            { find: "VA", work: "45 × 1,000", result: "45,000 VA" },
            { find: "I line", work: "45,000 ÷ (208 × 1.73)", result: "125 A", rounded: true },
          ],
          answer: "About 125 A",
        },
        mistake: "Using the voltage from the other winding. With 600 V you get about 43 A, which is the primary current.",
        official: ["Line current (VA ÷ E line × √3)"],
      },
      {
        name: "Available short-circuit current",
        formula: "I short circuit = I secondary ÷ %Z",
        variables: [
          { sym: "I short circuit", desc: "Estimated fault current at the secondary terminals (A)" },
          { sym: "I secondary", desc: "Full-load secondary current (A)" },
          { sym: "%Z", desc: "Nameplate percent impedance, written as a decimal" },
        ],
        when: "You need the interrupting rating that equipment near a transformer has to meet. This estimate ignores supply impedance and any current fed back by motors.",
        example: {
          problem: "A transformer has a full-load secondary current of 180 A and a nameplate impedance of 4.5%. Estimate the fault current at its terminals.",
          steps: [
            { find: "%Z as a decimal", work: "4.5 ÷ 100", result: "0.045" },
            { find: "I short circuit", work: "180 ÷ 0.045", result: "4,000 A" },
          ],
          answer: "4,000 A",
        },
        mistake: "Dividing by 4.5, which gives 40 A. A short circuit cannot be less than full-load current, so that answer should stop you.",
        official: ["Short-circuit current"],
        trap: "The official sheet shows %Z with no reminder to convert it. Change the percentage to a decimal first: 4.5% becomes 0.045.",
      },
    ],
  },
  {
    id: "motors",
    label: "Motors",
    icon: Cog,
    color: "#166534",
    bg: "#F0FDF4",
    formulas: [
      {
        name: "Frequency, poles and synchronous speed",
        formula: "f = (poles × n) ÷ 120   so   n = (120 × f) ÷ poles",
        variables: [
          { sym: "f", desc: "Frequency (Hz)" },
          { sym: "poles", desc: "Number of poles per phase" },
          { sym: "n", desc: "Synchronous speed (rpm)" },
        ],
        when: "You need a generator's frequency, or the speed of a motor's rotating field. The sheet prints the frequency version, so practise turning it around for speed.",
        example: {
          problem: "What is the synchronous speed of an 8-pole motor on 60 Hz?",
          steps: [{ find: "n", work: "(120 × 60) ÷ 8", result: "900 rpm" }],
          answer: "900 rpm",
        },
        mistake: "Counting pairs of poles. This formula uses the full number of poles, so a 4-pole motor goes in as 4.",
        official: ["Frequency"],
      },
      {
        name: "Percent slip",
        formula: "% slip = (synchronous speed − rotor speed) ÷ synchronous speed × 100",
        variables: [
          { sym: "synchronous speed", desc: "Speed of the rotating field (rpm)" },
          { sym: "rotor speed", desc: "Measured or nameplate shaft speed (rpm)" },
        ],
        when: "You compare an induction motor's shaft speed with its field speed, for example when checking its load.",
        example: {
          problem: "A 6-pole, 60 Hz motor runs at 1,152 rpm. What is its slip?",
          steps: [
            { find: "Synchronous speed", work: "(120 × 60) ÷ 6", result: "1,200 rpm" },
            { find: "% slip", work: "(1,200 − 1,152) ÷ 1,200 × 100", result: "4%" },
          ],
          answer: "4%",
        },
        mistake: "Dividing by the rotor speed. Slip is measured against synchronous speed.",
        official: [],
      },
      {
        name: "Horsepower to watts",
        formula: "W = hp × 746",
        variables: [
          { sym: "W", desc: "Mechanical output at the shaft (W)" },
          { sym: "hp", desc: "Motor nameplate horsepower" },
        ],
        when: "You need a motor's output in watts before finding its efficiency or input current.",
        example: {
          problem: "What is the rated shaft output of a 15 hp motor in watts?",
          steps: [{ find: "W", work: "15 × 746", result: "11,190 W" }],
          answer: "11,190 W, or about 11.2 kW",
        },
        mistake: "Treating this as the power drawn from the line. Horsepower is output. The input is higher because of losses.",
        official: ["Watts"],
      },
      {
        name: "Motor efficiency",
        formula: "Efficiency = output power ÷ input power",
        variables: [
          { sym: "Efficiency", desc: "Decimal, or multiply by 100 for a percentage" },
          { sym: "output power", desc: "Shaft power, hp × 746 (W)" },
          { sym: "input power", desc: "Electrical power taken from the line (W)" },
        ],
        when: "You compare shaft output with measured input. To find input power, divide output by efficiency.",
        example: {
          problem: "A motor delivers 7.5 hp while it takes 6,300 W from the line. What is its efficiency?",
          steps: [
            { find: "Output", work: "7.5 × 746", result: "5,595 W" },
            { find: "Efficiency", work: "5,595 ÷ 6,300 × 100", result: "88.8%", rounded: true },
          ],
          answer: "About 88.8%",
        },
        mistake: "Multiplying output by efficiency to get input. That makes the input smaller than the output, which cannot happen.",
        official: [],
      },
    ],
  },
  {
    id: "voltage-drop-conductors",
    label: "Voltage drop and conductors",
    icon: Cable,
    color: "#9D174D",
    bg: "#FDF2F8",
    formulas: [
      {
        name: "Voltage drop, single-phase or DC",
        formula: "VD = (2 × L × I × R) ÷ 1,000   and   % VD = VD ÷ E × 100",
        variables: [
          { sym: "VD", desc: "Voltage drop (V)" },
          { sym: "L", desc: "One-way length of the run (m)" },
          { sym: "I", desc: "Load current (A)" },
          { sym: "R", desc: "Conductor resistance (Ω per km)" },
          { sym: "E", desc: "Supply voltage (V)" },
        ],
        when: "Current goes out on one conductor and back on another. Take the resistance from the question or the table it names.",
        example: {
          problem: "A 240 V parking lot circuit is 65 m long, carries 18 A and uses conductors of 3.3 Ω per km. Find the voltage drop and its percentage.",
          steps: [
            { find: "VD", work: "(2 × 65 × 18 × 3.3) ÷ 1,000", result: "7.72 V", rounded: true },
            { find: "% VD", work: "7.72 ÷ 240 × 100", result: "3.2%", rounded: true },
          ],
          answer: "About 7.72 V, or 3.2%",
        },
        mistake: "Using the one-way length without the 2. The return conductor drops voltage too, so the answer comes out half of what it should be.",
        official: [],
      },
      {
        name: "Voltage drop, three-phase",
        formula: "VD = (√3 × L × I × R) ÷ 1,000",
        variables: [
          { sym: "VD", desc: "Line-to-line voltage drop (V)" },
          { sym: "√3", desc: "Use 1.73, as on the official sheet" },
          { sym: "L", desc: "One-way length of the run (m)" },
          { sym: "I", desc: "Line current (A)" },
          { sym: "R", desc: "Conductor resistance (Ω per km)" },
        ],
        when: "The feeder supplies a balanced three-phase load. This version counts resistance only, so it is an estimate for large conductors on AC.",
        example: {
          problem: "A 600 V three-phase feeder is 90 m long, carries 60 A and uses conductors of 0.65 Ω per km. What is the voltage drop?",
          steps: [{ find: "VD", work: "(1.73 × 90 × 60 × 0.65) ÷ 1,000", result: "6.07 V", rounded: true }],
          answer: "About 6.07 V line to line, close to 1% of 600 V",
        },
        mistake: "Keeping the 2 from the single-phase version, or multiplying by both. Three-phase uses 1.73 in place of the 2.",
        official: [],
      },
    ],
  },
  {
    id: "raceway-bending",
    label: "Raceway bending",
    icon: Spline,
    color: "#0F766E",
    bg: "#F0FDFA",
    formulas: [
      {
        name: "Distance between offset bends",
        formula: "L = D × multiplier",
        variables: [
          { sym: "L", desc: "Distance between the two bend marks (mm)" },
          { sym: "D", desc: "Depth of the offset (mm)" },
          { sym: "multiplier", desc: "1 ÷ sin of the bend angle: 2.61 for 22.5°, 2.00 for 30°, 1.41 for 45°, 1.15 for 60°" },
        ],
        when: "Both bends use the same angle and the conduit has to move sideways to clear something.",
        example: {
          problem: "An offset has to be 180 mm deep with two 22.5° bends. How far apart are the marks?",
          steps: [{ find: "L", work: "180 × 2.61", result: "469.8 mm" }],
          answer: "469.8 mm, so mark 470 mm",
        },
        mistake: "Laying out with one angle's multiplier and bending at another. The marks and the bender have to use the same angle.",
        official: [],
      },
      {
        name: "Shrink in an offset",
        formula: "Shrink = D × shrink factor",
        variables: [
          { sym: "Shrink", desc: "How much shorter the run ends up (mm)" },
          { sym: "D", desc: "Depth of the offset (mm)" },
          { sym: "shrink factor", desc: "Tan of half the bend angle: 0.20 for 22.5°, 0.27 for 30°, 0.41 for 45°" },
        ],
        when: "The end of the conduit has to land at a set point after the offset. Add the shrink to the length you lay out.",
        example: {
          problem: "An offset is 250 mm deep with two 30° bends. How much does the run shrink?",
          steps: [{ find: "Shrink", work: "250 × 0.27", result: "68 mm", rounded: true }],
          answer: "About 68 mm",
        },
        mistake: "Using the offset multiplier for shrink. The multiplier spaces the marks. The shrink factor corrects the overall length.",
        official: [],
      },
    ],
  },
  {
    id: "control-signalling",
    label: "Control and signalling",
    icon: SlidersHorizontal,
    color: "#6D28D9",
    bg: "#F5F3FF",
    formulas: [
      {
        name: "Reading a 4 to 20 mA signal",
        formula: "Value = low + (mA − 4) ÷ 16 × (high − low)",
        variables: [
          { sym: "Value", desc: "Measured value, in the units of the transmitter range" },
          { sym: "mA", desc: "Loop current (mA)" },
          { sym: "low, high", desc: "Values the transmitter sends as 4 mA and 20 mA" },
        ],
        when: "You compare a loop current with the value a controller shows, or check a transmitter at several points.",
        example: {
          problem: "A temperature transmitter is ranged −20 °C to 100 °C. Its loop current is 13.6 mA. What temperature does that mean?",
          steps: [
            { find: "Share of span", work: "(13.6 − 4) ÷ 16", result: "0.6" },
            { find: "Value", work: "−20 + 0.6 × (100 − (−20))", result: "52 °C" },
          ],
          answer: "52 °C",
        },
        mistake: "Dividing the reading by 20. The signal starts at 4 mA, so take off 4 and divide by the 16 mA of span.",
        official: [],
      },
    ],
  },
  {
    id: "generation-storage",
    label: "Generation and storage",
    icon: BatteryCharging,
    color: "#9A3412",
    bg: "#FFF7ED",
    formulas: [
      {
        name: "Cold-weather voltage of a solar string",
        formula: "V string = modules × Voc × [1 + (T − 25) × β ÷ 100]",
        variables: [
          { sym: "V string", desc: "Open-circuit voltage of the string (V)" },
          { sym: "modules", desc: "Number of modules in series" },
          { sym: "Voc", desc: "Module open-circuit voltage at 25 °C (V)" },
          { sym: "T", desc: "Lowest expected temperature (°C)" },
          { sym: "β", desc: "Voc temperature coefficient from the data sheet, a negative number (% per °C)" },
        ],
        when: "You check that a string stays within the inverter's maximum input voltage on the coldest day.",
        example: {
          problem: "A string has 12 modules of 41.5 V with a coefficient of −0.28% per °C. What is its open-circuit voltage at −25 °C?",
          steps: [
            { find: "Correction", work: "1 + (−25 − 25) × (−0.28) ÷ 100", result: "1.14" },
            { find: "Each module", work: "41.5 × 1.14", result: "47.31 V" },
            { find: "V string", work: "12 × 47.31", result: "567.7 V", rounded: true },
          ],
          answer: "About 567.7 V",
        },
        mistake: "Stopping at 12 × 41.5 = 498 V. Module voltage rises in the cold, so a string that passes at 25 °C can still be too high in January.",
        official: [],
      },
      {
        name: "Battery run time",
        formula: "Hours = (Ah × V × usable share × inverter efficiency) ÷ load",
        variables: [
          { sym: "Ah", desc: "Battery capacity (Ah)" },
          { sym: "V", desc: "Battery bank voltage (V)" },
          { sym: "usable share", desc: "Part of the capacity you may use, as a decimal" },
          { sym: "inverter efficiency", desc: "As a decimal" },
          { sym: "load", desc: "Power the load takes (W)" },
        ],
        when: "You estimate how long a battery bank carries a steady load through an inverter.",
        example: {
          problem: "A 48 V, 200 Ah bank may be discharged by 80%. Its inverter is 90% efficient and the load is 1,200 W. How long will it run?",
          steps: [
            { find: "Usable energy", work: "200 × 48 × 0.80 × 0.90", result: "6,912 Wh" },
            { find: "Hours", work: "6,912 ÷ 1,200", result: "5.76 h" },
          ],
          answer: "5.76 h, or about 5 hours 45 minutes",
        },
        mistake: "Using the full nameplate capacity. That gives 8 hours here and leaves out both the unused reserve and the inverter loss.",
        official: [],
      },
    ],
  },
];

type SheetFilter = "all" | "supplied" | "remember";

const isSupplied = (formula: Formula309A) => formula.official.length > 0;

/** Lower-case text and drop spaces so "E=I×R", "e = i x r" and "kva" all match. */
const searchable = (text: string) => text.toLowerCase().replace(/[×*]/g, "x").replace(/\s+/g, "");

export function filterFormulas309A(search: string, sheet: SheetFilter, categoryId: string | null) {
  const query = searchable(search);
  return FORMULA_309A_CATEGORIES
    .filter(category => !categoryId || category.id === categoryId)
    .map(category => ({
      ...category,
      formulas: category.formulas.filter(formula => {
        if (sheet !== "all" && isSupplied(formula) !== (sheet === "supplied")) return false;
        if (!query) return true;
        return [
          category.label, formula.name, formula.formula, formula.when, formula.mistake, formula.trap ?? "",
          ...formula.official, ...formula.variables.map(variable => `${variable.sym} ${variable.desc}`),
        ].some(text => searchable(text).includes(query));
      }),
    }))
    .filter(category => category.formulas.length > 0);
}

const stepText = (step: WorkedStep) => `${step.find} = ${step.work} ${step.rounded ? "≈" : "="} ${step.result}`;

// ── RENDER ────────────────────────────────────────────────────────────────────
export default function Formulas309A() {
  const t = useT();
  usePageMeta({
    title: "Red Seal Electrician Formula Sheet",
    description: "Free formula sheet for the Red Seal Construction Electrician exam: Ohm's law, power, three-phase, transformer, motor and voltage drop formulas.",
    path: "/electrician-309a-formulas",
  });

  const [search, setSearch] = useState("");
  const [sheet, setSheet] = useState<SheetFilter>("all");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const searchBox = useRef<HTMLInputElement>(null);

  // The page loads after the browser has looked for the anchor, so a link to a group has to be followed here.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (FORMULA_309A_CATEGORIES.some(category => category.id === id)) document.getElementById(id)?.scrollIntoView();
  }, []);

  const filtered = filterFormulas309A(search, sheet, activeCategory);
  const shown = filtered.reduce((sum, category) => sum + category.formulas.length, 0);
  const all = FORMULA_309A_CATEGORIES.flatMap(category => category.formulas);
  const suppliedCount = all.filter(isSupplied).length;
  const sheetOptions: { value: SheetFilter; label: string }[] = [
    { value: "all", label: t(`All ${all.length}`, `Toutes (${all.length})`) },
    { value: "supplied", label: t(`Given in the exam (${suppliedCount})`, `Fournies à l'examen (${suppliedCount})`) },
    { value: "remember", label: t(`Remember these (${all.length - suppliedCount})`, `À retenir (${all.length - suppliedCount})`) },
  ];
  const clearFilters = () => { setSearch(""); setSheet("all"); setActiveCategory(null); searchBox.current?.focus(); };

  const chip = (active: boolean, color = "#1757B8", bg = "#EFF6FF") => ({
    display: "inline-flex", alignItems: "center", gap: 6, minHeight: 44,
    padding: "6px 14px", borderRadius: 20, fontSize: 14, cursor: "pointer",
    border: `1.5px solid ${active ? color : "#CBD5E1"}`,
    background: active ? bg : "#fff", color: active ? color : "#475569", fontWeight: active ? 700 : 500,
  });
  const headerLink = {
    display: "inline-flex", alignItems: "center", minHeight: 44, padding: "4px 16px", borderRadius: 20,
    background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.45)", color: "#fff", fontSize: 14,
    textDecoration: "none",
  };
  const textLink = { display: "inline-flex", alignItems: "center", minHeight: 44, fontSize: 15, color: "#1757B8", fontWeight: 600, textDecoration: "underline" };

  return (
    <div className="legacy-formula-page formulas-309a" style={{ minHeight: "100vh", background: "#F8FAFC", fontFamily: "'Sora', sans-serif" }}>
      <style>{`
        .formulas-309a a:focus-visible, .formulas-309a button:focus-visible, .formulas-309a input:focus-visible {
          outline: 3px solid #1757B8; outline-offset: 2px;
        }
        .formulas-309a .formulas-309a-hero a:focus-visible { outline-color: #fff; }
        .formulas-309a-card { padding: 20px 24px; }
        .formulas-309a-sheet { padding: 20px 24px; }
        @media (max-width: 640px) {
          .formulas-309a-hero { padding: 28px 16px !important; }
          .formulas-309a-card, .formulas-309a-sheet { padding: 16px; }
        }
      `}</style>

      <SiteNav currentPath="/electrician-309a-formulas" />

      {/* Header */}
      <div className="formulas-309a-hero" style={{
        background: "linear-gradient(135deg, #1D4ED8 0%, #0369A1 60%, #1757B8 100%)",
        padding: "48px 24px 40px", color: "#fff",
      }}>
        <div style={{ maxWidth: 900, margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
            <Link href="/electrician-309a" style={headerLink}>{t("← 309A practice", "← Exercices 309A")}</Link>
            <Link href="/electrician-309a-mock" style={headerLink}>{t("Mock exam →", "Examen simulé →")}</Link>
          </div>
          <h1 style={{ fontSize: "clamp(24px, 5vw, 36px)", fontWeight: 800, margin: 0, letterSpacing: "-0.02em" }}>
            {t("Electrician 309A formula sheet", "Formules pour l'électricien 309A")}
          </h1>
          <p style={{ fontSize: 16, marginTop: 8, marginBottom: 0 }}>
            {t(
              `${all.length} formulas in ${FORMULA_309A_CATEGORIES.length} groups. ${suppliedCount} use the official sheet you get in the exam. The other ${all.length - suppliedCount} you need to remember.`,
              `${all.length} formules en ${FORMULA_309A_CATEGORIES.length} groupes. ${suppliedCount} figurent sur la feuille officielle remise à l'examen. Les ${all.length - suppliedCount} autres sont à retenir. Le contenu est en anglais.`,
            )}
          </p>
        </div>
      </div>

      <div style={{ maxWidth: 900, margin: "0 auto", padding: "32px 16px 64px" }}>

        {/* The official sheet and its two traps */}
        <section aria-labelledby="official-sheet" lang="en" className="formulas-309a-sheet" style={{
          background: "#fff", borderRadius: 12, border: "1px solid #D9E3EF", marginBottom: 28,
        }}>
          <h2 id="official-sheet" style={{ margin: "0 0 8px", fontSize: 20, fontWeight: 700, color: "#1E293B" }}>
            The sheet you get in the exam
          </h2>
          <p style={{ margin: "0 0 12px", fontSize: 15, lineHeight: 1.55, color: "#334155" }}>
            This is for the Red Seal Construction Electrician exam, called 309A in Ontario. A short formula sheet comes with it.
            It uses 1.73 for √3 and 3.14 for π, and so does this page. Open the real one before exam day so you know where
            each line is.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", columnGap: 24, marginBottom: 12 }}>
            <a href={OFFICIAL_FORMULA_PDF} target="_blank" rel="noopener noreferrer" style={textLink}>Official formula sheet (PDF, red-seal.ca)</a>
            <a href={OFFICIAL_EXAM_PAGE} target="_blank" rel="noopener noreferrer" style={textLink}>Exam information on red-seal.ca</a>
          </div>
          <h3 style={{ margin: "0 0 8px", fontSize: 16, fontWeight: 700, color: "#1E293B" }}>Two lines that catch people out</h3>
          <ul style={{ margin: 0, paddingLeft: 20, listStyle: "disc", fontSize: 15, lineHeight: 1.55, color: "#334155" }}>
            <li style={{ marginBottom: 8 }}>
              <strong>Kilovolt-amperes needs dividing by 1,000.</strong> The sheet prints line voltage × line current × √3 and calls it
              kVA. That multiplication gives VA. At 600 V and 72 A it comes to 74,736 VA, which is 74.7 kVA.
            </li>
            <li>
              <strong>Percent impedance goes in as a decimal.</strong> The short-circuit line divides by %Z. For a 4.5% transformer,
              divide by 0.045. With 180 A of full-load current that gives 4,000 A. Dividing by 4.5 gives 40 A, which is less than full load.
            </li>
          </ul>
        </section>

        {/* Search */}
        <label htmlFor="formula-309a-search" style={{ display: "block", fontSize: 14, fontWeight: 600, color: "#1E293B", marginBottom: 8 }}>
          {t("Search formulas, symbols or topics", "Chercher une formule, un symbole ou un sujet (en anglais)")}
        </label>
        <input
          id="formula-309a-search"
          ref={searchBox}
          type="search"
          value={search}
          onChange={event => setSearch(event.target.value)}
          style={{
            width: "100%", minHeight: 48, padding: "12px 16px", borderRadius: 10, border: "1.5px solid #CBD5E1",
            fontSize: 16, boxSizing: "border-box", marginBottom: 16, fontFamily: "inherit", background: "#fff",
          }}
        />

        {/* On the official sheet or not */}
        <div role="group" aria-label={t("Show by exam sheet", "Filtrer selon la feuille d'examen")} style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          {sheetOptions.map(option => (
            <button key={option.value} type="button" aria-pressed={sheet === option.value}
              onClick={() => setSheet(option.value)} style={chip(sheet === option.value)}>{option.label}</button>
          ))}
        </div>

        {/* Group filter chips */}
        <div role="group" aria-label={t("Show by topic", "Filtrer par sujet")} style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          <button type="button" aria-pressed={activeCategory === null} onClick={() => setActiveCategory(null)}
            style={chip(activeCategory === null)}>{t("All topics", "Tous les sujets")}</button>
          {FORMULA_309A_CATEGORIES.map(category => {
            const active = activeCategory === category.id;
            return (
              <button key={category.id} type="button" lang="en" aria-pressed={active}
                onClick={() => setActiveCategory(active ? null : category.id)}
                style={chip(active, category.color, category.bg)}>
                <category.icon aria-hidden="true" size={16} />{category.label}
              </button>
            );
          })}
        </div>
        <p role="status" style={{ margin: "0 0 28px", fontSize: 14, color: "#475569" }}>
          {t(`Showing ${shown} of ${all.length} formulas`, `${shown} formules affichées sur ${all.length}`)}
        </p>

        {/* Formula groups */}
        {filtered.map(category => (
          <section key={category.id} id={category.id} aria-labelledby={`${category.id}-heading`} lang="en" style={{ marginBottom: 40, scrollMarginTop: 80 }}>
            <div style={{
              display: "flex", alignItems: "center", gap: 10, marginBottom: 16,
              paddingBottom: 10, borderBottom: `2px solid ${category.color}22`,
            }}>
              <category.icon aria-hidden="true" size={22} color={category.color} style={{ flexShrink: 0 }} />
              <h2 id={`${category.id}-heading`} style={{ margin: 0, fontSize: 20, fontWeight: 700, color: category.color }}>{category.label}</h2>
              <span style={{
                marginLeft: "auto", fontSize: 13, color: category.color, background: category.bg, whiteSpace: "nowrap",
                padding: "2px 10px", borderRadius: 12, border: `1px solid ${category.color}33`,
              }}>{category.formulas.length} formula{category.formulas.length !== 1 ? "s" : ""}</span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {category.formulas.map(formula => {
                const supplied = isSupplied(formula);
                return (
                  <article key={formula.name} className="formulas-309a-card" style={{
                    background: "#fff", borderRadius: 12, border: "1px solid #E2E8F0", boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
                  }}>
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
                      <h3 style={{ margin: 0, fontWeight: 700, fontSize: 17, color: "#1E293B" }}>{formula.name}</h3>
                      <span style={{
                        fontSize: 13, fontWeight: 700, padding: "2px 10px", borderRadius: 12,
                        border: `1px ${supplied ? "solid #86EFAC" : "dashed #B45309"}`,
                        background: supplied ? "#F0FDF4" : "#FFFBEB", color: supplied ? "#166534" : "#92400E",
                      }}>{supplied ? "Given in the exam" : "Remember this one"}</span>
                    </div>
                    <div style={{
                      background: category.bg, border: `1px solid ${category.color}33`, borderRadius: 8, padding: "10px 14px",
                      marginBottom: 12, fontFamily: "'IBM Plex Mono', monospace", fontSize: 16, lineHeight: 1.5, color: category.color, fontWeight: 600,
                      overflowWrap: "anywhere",
                    }}>{formula.formula}</div>
                    {supplied && (
                      <div style={{ fontSize: 13, color: "#475569", marginBottom: 12 }}>
                        On the official sheet: {formula.official.join("; ")}
                      </div>
                    )}

                    <ul style={{ listStyle: "none", margin: "0 0 12px", padding: 0 }}>
                      {formula.variables.map(variable => (
                        <li key={variable.sym} style={{ fontSize: 14, lineHeight: 1.5, color: "#475569", marginBottom: 3 }}>
                          <span style={{ fontWeight: 600, color: "#1E293B", fontFamily: "'IBM Plex Mono', monospace" }}>{variable.sym}</span>
                          {": "}{variable.desc}
                        </li>
                      ))}
                    </ul>

                    <p style={{ fontSize: 14, lineHeight: 1.55, color: "#334155", margin: "0 0 12px" }}>
                      <strong>Use it when:</strong> {formula.when}
                    </p>

                    {formula.trap && (
                      <p style={{
                        fontSize: 14, lineHeight: 1.55, color: "#92400E", background: "#FFFBEB", margin: "0 0 12px",
                        borderRadius: 6, padding: "10px 12px", borderLeft: "3px solid #B45309",
                      }}>
                        <strong>Trap on the official sheet:</strong> {formula.trap}
                      </p>
                    )}

                    <div style={{
                      background: "#F8FAFC", borderRadius: 8, padding: "12px 14px", marginBottom: 12, border: "1px solid #E2E8F0",
                    }}>
                      <h4 style={{ margin: "0 0 6px", fontSize: 13, fontWeight: 700, color: "#475569" }}>Worked example</h4>
                      <p style={{ fontSize: 14, lineHeight: 1.55, color: "#334155", margin: "0 0 6px" }}>{formula.example.problem}</p>
                      <ol style={{ listStyle: "none", margin: "0 0 6px", padding: 0 }}>
                        {formula.example.steps.map(step => (
                          <li key={step.find} style={{
                            fontSize: 14, lineHeight: 1.55, color: "#475569", fontFamily: "'IBM Plex Mono', monospace", overflowWrap: "anywhere",
                          }}>{stepText(step)}</li>
                        ))}
                      </ol>
                      <p style={{ fontSize: 15, fontWeight: 700, color: "#166534", margin: 0 }}>Answer: {formula.example.answer}</p>
                    </div>

                    <p style={{
                      fontSize: 14, lineHeight: 1.55, color: "#0C4A6E", background: "#F0F9FF", margin: 0,
                      borderRadius: 6, padding: "10px 12px", borderLeft: "3px solid #0369A1",
                    }}>
                      <strong>Common mistake:</strong> {formula.mistake}
                    </p>
                  </article>
                );
              })}
            </div>
          </section>
        ))}

        {filtered.length === 0 && (
          <div style={{ textAlign: "center", padding: "40px 20px", color: "#475569" }}>
            <Search aria-hidden="true" size={32} style={{ margin: "0 auto 12px" }} />
            <p style={{ fontSize: 16, margin: "0 0 16px" }}>
              {t("No formulas match. Try a shorter word or clear the filters.", "Aucune formule trouvée. Essayez un mot plus court ou effacez les filtres.")}
            </p>
            <button type="button" onClick={clearFilters} style={chip(true)}>{t("Clear filters", "Effacer les filtres")}</button>
          </div>
        )}

        <p lang="en" style={{ fontSize: 14, lineHeight: 1.55, color: "#475569", margin: 0, borderTop: "1px solid #D9E3EF", paddingTop: 20 }}>
          This is an independent study sheet. Echelon Institute is not affiliated with the Red Seal Program, any apprenticeship authority or
          CSA. The sheet does not reproduce Canadian Electrical Code rules or tables, and the real exam refers to the code book. Official
          sheet checked on red-seal.ca on January 1, 2027. It can change, so look at the current one before you write.
        </p>
      </div>
    </div>
  );
}
