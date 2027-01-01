// Texas Journeyman Electrician formula sheet, for the Calculations part of the exam.
// Root 3 is 1.732 and copper's K value is 12.9 throughout, as in the course's questions. The exam is open book, so
// each card names the code section or table to open. Values in the examples are given, never reproduced as tables.

import { Box, Cable, Cog, Home, PlugZap, Repeat2, Ruler, Zap } from "lucide-react";
import ElectricianFormulaSheet, { type ElectricianFormulaCategory } from "@/components/ElectricianFormulaSheet";
import { usePageMeta } from "@/hooks/usePageMeta";
import { TEXAS_ELECTRICIAN } from "@shared/texasElectricianBlueprint";

const K = { sym: "K", desc: "12.9 for copper or 21.2 for aluminum" };
const CM = { sym: "CM", desc: "Circular mils of the conductor" };
const ONE_WAY = { sym: "L", desc: "One-way length (ft)" };

export const TEXAS_FORMULA_CATEGORIES: ElectricianFormulaCategory[] = [
  {
    id: "power",
    label: "Power and current",
    icon: Zap,
    color: "#1757B8",
    bg: "#EFF6FF",
    formulas: [
      {
        name: "Current of a single-phase load",
        formula: "I = VA ÷ E",
        variables: [
          { sym: "I", desc: "Current (A)" },
          { sym: "VA", desc: "Load in volt-amperes. For a heater, watts and volt-amperes are the same" },
          { sym: "E", desc: "Voltage the load is connected to (V)" },
        ],
        when: "You have a load in volt-amperes and need amperes. If the load is in watts and has a power factor, divide the watts by the power factor first.",
        example: {
          problem: "A 9,000 W electric heater is connected at 240 V, single phase. What current does it draw?",
          steps: [{ find: "I", work: "9,000 ÷ 240", result: "37.5 A" }],
          answer: "37.5 A",
        },
        mistake: "Dividing a 240 V load by 120 V. That doubles the current, to 75 A here.",
      },
      {
        name: "Power at a different voltage",
        formula: "P new = P rated × (E new ÷ E rated)²",
        variables: [
          { sym: "P rated", desc: "Nameplate power (W)" },
          { sym: "E rated", desc: "Nameplate voltage (V)" },
          { sym: "E new", desc: "Voltage it is connected to (V)" },
        ],
        when: "A heater or other resistive load is connected to a voltage that is not its rating.",
        example: {
          problem: "A heater is rated 6,000 W at 240 V. What power does it give on 208 V?",
          steps: [{ find: "P new", work: "6,000 × (208 ÷ 240)²", result: "4,507 W", rounded: true }],
          answer: "About 4,507 W",
        },
        mistake: "Forgetting the square. Power falls with the voltage twice, so a small drop in voltage costs a lot of heat.",
      },
      {
        name: "Current of a three-phase load",
        formula: "I = VA ÷ (E × 1.732)",
        variables: [
          { sym: "I", desc: "Line current (A)" },
          { sym: "VA", desc: "Total load of all three phases (VA)" },
          { sym: "E", desc: "Line-to-line voltage (V)" },
        ],
        when: "The load is three phase and balanced. Use it for feeders, services and transformers.",
        example: {
          problem: "A balanced 36 kVA load is connected to 480 V, three phase. What is the line current?",
          steps: [
            { find: "VA", work: "36 × 1,000", result: "36,000 VA" },
            { find: "I", work: "36,000 ÷ (480 × 1.732)", result: "43.3 A", rounded: true },
          ],
          answer: "About 43.3 A",
        },
        mistake: "Leaving out 1.732, which gives 75 A here. Check whether the question says single phase or three phase before you start.",
      },
      {
        name: "Three-phase power",
        formula: "P = E × I × 1.732 × PF",
        variables: [
          { sym: "P", desc: "True power (W)" },
          { sym: "E", desc: "Line-to-line voltage (V)" },
          { sym: "I", desc: "Line current (A)" },
          { sym: "PF", desc: "Power factor as a decimal" },
        ],
        when: "You have voltage and current readings and need watts. Leave out the power factor to get volt-amperes.",
        example: {
          problem: "A 208 V three-phase load draws 60 A at a power factor of 0.85. What power does it use?",
          steps: [
            { find: "P", work: "208 × 60 × 1.732 × 0.85", result: "18,373 W", rounded: true },
            { find: "kW", work: "18,373 ÷ 1,000", result: "18.4 kW", rounded: true },
          ],
          answer: "About 18.4 kW",
        },
        mistake: "Mixing up watts and volt-amperes. Without the power factor the answer is 21.6 kVA, not 21.6 kW.",
      },
    ],
  },
  {
    id: "voltage-drop",
    label: "Voltage drop",
    icon: Ruler,
    color: "#0F766E",
    bg: "#F0FDFA",
    formulas: [
      {
        name: "Voltage drop, single phase",
        formula: "VD = (2 × K × I × L) ÷ CM",
        variables: [{ sym: "VD", desc: "Voltage lost in the wire (V)" }, K, { sym: "I", desc: "Load current (A)" }, ONE_WAY, CM],
        when: "The circuit has two current-carrying wires, out and back. That is where the 2 comes from.",
        example: {
          problem: "A 16 A load on a 240 V circuit is 150 ft from the panel on 10 AWG copper, which is 10,380 circular mils. What is the voltage drop, in volts and percent?",
          steps: [
            { find: "VD", work: "(2 × 12.9 × 16 × 150) ÷ 10,380", result: "5.97 V", rounded: true },
            { find: "Percent", work: "5.97 ÷ 240 × 100", result: "2.5%", rounded: true },
          ],
          answer: "About 5.97 V, or 2.5%",
        },
        mistake: "Doubling the length as well as using the 2. Use the one-way length, because the 2 already covers the return wire.",
        lookUp: "Circular mils are in Chapter 9, Table 8.",
      },
      {
        name: "Voltage drop, three phase",
        formula: "VD = (1.732 × K × I × L) ÷ CM",
        variables: [{ sym: "VD", desc: "Voltage lost between lines (V)" }, K, { sym: "I", desc: "Line current (A)" }, ONE_WAY, CM],
        when: "The load is balanced and three phase. Only the first number changes.",
        example: {
          problem: "A 480 V three-phase feeder carries 80 A for 250 ft on 3 AWG copper, which is 52,620 circular mils. What is the voltage drop, in volts and percent?",
          steps: [
            { find: "VD", work: "(1.732 × 12.9 × 80 × 250) ÷ 52,620", result: "8.49 V", rounded: true },
            { find: "Percent", work: "8.49 ÷ 480 × 100", result: "1.8%", rounded: true },
          ],
          answer: "About 8.49 V, or 1.8%",
        },
        mistake: "Using 2 in place of 1.732. That makes the drop look about 15% larger than it is.",
        lookUp: "Circular mils are in Chapter 9, Table 8.",
      },
      {
        name: "Wire size for a voltage-drop limit",
        formula: "CM = (2 × K × I × L) ÷ VD",
        variables: [{ sym: "CM", desc: "Smallest circular mils that stays within the limit" }, K, { sym: "I", desc: "Load current (A)" }, ONE_WAY, { sym: "VD", desc: "Voltage drop allowed (V)" }],
        when: "The question gives a percent limit and asks for a wire size. Use 1.732 in place of 2 for three phase.",
        example: {
          problem: "A 12 A, 120 V load is 110 ft away. What copper size keeps the drop to 3% or less?",
          steps: [
            { find: "VD", work: "120 × 0.03", result: "3.6 V" },
            { find: "CM", work: "(2 × 12.9 × 12 × 110) ÷ 3.6", result: "9,460 circular mils" },
          ],
          answer: "9,460 circular mils, so use 10 AWG copper, which has 10,380",
        },
        mistake: "Picking the nearest size instead of the next larger one. 12 AWG has 6,530 circular mils, which is not enough.",
        lookUp: "Circular mils are in Chapter 9, Table 8.",
      },
    ],
  },
  {
    id: "dwelling-loads",
    label: "Dwelling loads",
    icon: Home,
    color: "#6D28D9",
    bg: "#F5F3FF",
    formulas: [
      {
        name: "Lighting and small-appliance demand",
        formula: "Demand = 3,000 + (total − 3,000) × 0.35",
        variables: [
          { sym: "total", desc: "2 VA per square foot, plus 1,500 VA for each small-appliance and laundry circuit" },
          { sym: "3,000", desc: "The first 3,000 VA counts at 100%" },
          { sym: "0.35", desc: "The rest, up to 120,000 VA, counts at 35%" },
        ],
        when: "You are using the standard method for a house or apartment feeder or service.",
        example: {
          problem: "A 2,100 sq ft house has two small-appliance circuits and one laundry circuit. What is the lighting, small-appliance and laundry demand?",
          steps: [
            { find: "Lighting", work: "2,100 × 2", result: "4,200 VA" },
            { find: "Total", work: "4,200 + 3 × 1,500", result: "8,700 VA" },
            { find: "Demand", work: "3,000 + (8,700 − 3,000) × 0.35", result: "4,995 VA" },
          ],
          answer: "4,995 VA",
        },
        mistake: "Using 3 VA per square foot for the service load. That was the 2023 figure. Since 2026 the 3 VA figure is only for counting lighting circuits.",
        lookUp: "120.41, 120.45, 120.51 and 120.52. These were in Article 220 before 2026.",
      },
      {
        name: "Number of lighting circuits",
        formula: "Circuits = (square feet × 3) ÷ (volts × breaker amps)",
        variables: [
          { sym: "square feet", desc: "Outside dimensions. Leave out open porches and detached garages" },
          { sym: "3", desc: "VA per square foot for counting circuits" },
        ],
        when: "The question asks how many general lighting circuits a house needs, not how large the service is.",
        example: {
          problem: "A 2,300 sq ft house will use 15 A, 120 V lighting circuits. How many does it need?",
          steps: [
            { find: "Load", work: "2,300 × 3", result: "6,900 VA" },
            { find: "Circuits", work: "6,900 ÷ (120 × 15)", result: "3.83", rounded: true },
          ],
          answer: "3.83, so four circuits",
        },
        mistake: "Rounding down. A part of a circuit is a whole circuit.",
        lookUp: "120.13 for the VA per square foot and 120.5(C) for the floor area.",
      },
      {
        name: "Four or more fixed appliances",
        formula: "Demand = total nameplate × 0.75",
        variables: [{ sym: "total nameplate", desc: "All fastened-in-place appliances added together (VA)" }],
        when: "The standard method, with at least four fastened-in-place appliances such as a water heater, dishwasher, disposer and microwave.",
        example: {
          problem: "A house has a 4,500 VA water heater, 1,200 VA dishwasher, 900 VA disposer and 1,000 VA trash compactor. What is their demand load?",
          steps: [
            { find: "Total", work: "4,500 + 1,200 + 900 + 1,000", result: "7,600 VA" },
            { find: "Demand", work: "7,600 × 0.75", result: "5,700 VA" },
          ],
          answer: "5,700 VA",
        },
        mistake: "Counting the range, dryer, heating or air conditioning as one of the four. Each of those has its own rule.",
        lookUp: "120.53",
      },
      {
        name: "Optional method for a house",
        formula: "General load = 8,000 + (total − 8,000) × 0.40",
        variables: [
          { sym: "total", desc: "2 VA per square foot, 1,500 VA per small-appliance and laundry circuit, and every appliance at nameplate" },
          { sym: "8,000", desc: "The first 8,000 VA counts at 100%" },
        ],
        when: "The question says optional method and the service is 100 A or larger. Add heating or cooling afterward.",
        example: {
          problem: "The general loads of a new house add up to 28,500 VA. What is the general load by the optional method?",
          steps: [{ find: "General load", work: "8,000 + (28,500 − 8,000) × 0.40", result: "16,200 VA" }],
          answer: "16,200 VA, before heating or cooling is added",
        },
        mistake: "Taking the first 10,000 VA at 100%. That was the 2023 figure and gives 17,400 VA here.",
        lookUp: "120.82",
      },
      {
        name: "Range over 12 kW",
        formula: "Demand = 8 × (1 + 0.05 × steps)",
        variables: [
          { sym: "Demand", desc: "Load for one household range (kW)" },
          { sym: "steps", desc: "Kilowatts above 12, where a half or more counts as a whole one" },
        ],
        when: "One household range is rated above 12 kW and up to 27 kW. A single range from 8 3/4 to 12 kW counts as 8 kW.",
        example: {
          problem: "A household range is rated 14.7 kW. What is its demand load?",
          steps: [
            { find: "kW above 12", work: "14.7 − 12", result: "2.7 kW" },
            { find: "Demand", work: "8 × (1 + 0.05 × 3)", result: "9.2 kW" },
          ],
          answer: "9.2 kW. The 2.7 kW counts as 3 steps.",
        },
        mistake: "Using the nameplate. The table already allows for the fact that not every element runs at once.",
        lookUp: "Table 120.55 and its notes",
      },
      {
        name: "Service conductors for a house",
        formula: "Smallest ampacity = service rating × 0.83",
        variables: [{ sym: "service rating", desc: "Size of the service disconnect, 100 A to 400 A" }],
        when: "The service or feeder carries the whole load of one dwelling unit and no correction or adjustment factors apply.",
        example: {
          problem: "A house has a 200 A, 120/240 V service that carries its whole load. What ampacity must the service conductors have?",
          steps: [{ find: "Ampacity", work: "200 × 0.83", result: "166 A" }],
          answer: "166 A. Then pick the size from the 75°C column.",
        },
        mistake: "Using this rule for a feeder that carries only part of the house. It is for the whole load.",
        lookUp: "310.12, then Table 310.16",
      },
    ],
  },
  {
    id: "conductors",
    label: "Conductors and breakers",
    icon: Cable,
    color: "#9A3412",
    bg: "#FFF7ED",
    formulas: [
      {
        name: "Continuous and noncontinuous load",
        formula: "Smallest rating = continuous × 1.25 + noncontinuous",
        variables: [
          { sym: "continuous", desc: "Load at full current for 3 hours or more (A)" },
          { sym: "noncontinuous", desc: "Everything else (A)" },
        ],
        when: "You are sizing a branch-circuit or feeder breaker, or the conductors before derating. EV charging counts as continuous.",
        example: {
          problem: "A feeder carries 46 A of continuous load and 30 A of noncontinuous load. What is the smallest breaker rating before you choose a standard size?",
          steps: [{ find: "Rating", work: "46 × 1.25 + 30", result: "87.5 A" }],
          answer: "87.5 A, so a 90 A breaker",
        },
        mistake: "Taking 125% of the whole load. Only the continuous part gets it. Doing it to both gives 95 A here.",
        lookUp: "210.19 and 210.20 for branch circuits, 215.4 and 215.5 for feeders, 625.41 for EV charging",
      },
      {
        name: "Ampacity with heat and bundling",
        formula: "Ampacity = table value × heat factor × bundling factor",
        variables: [
          { sym: "table value", desc: "From the column of the wire's own rating, such as 90°C for THHN in a dry place (A)" },
          { sym: "heat factor", desc: "For air hotter than 86°F" },
          { sym: "bundling factor", desc: "For more than three current-carrying conductors" },
        ],
        when: "Wires run through a hot space, or more than three current-carrying conductors share a raceway longer than 24 in.",
        example: {
          problem: "Six current-carrying 8 AWG copper THHN conductors share a dry conduit at 104°F. The table gives 55 A at 90°C and 50 A at 75°C. The factors are 0.91 for heat and 0.80 for bundling. Terminals are 75°C. What is the ampacity?",
          steps: [{ find: "Ampacity", work: "55 × 0.91 × 0.80", result: "40.0 A", rounded: true }],
          answer: "About 40.0 A. It is below the 50 A terminal limit, so it stands.",
        },
        mistake: "Starting from the 75°C column. THHN may be derated from its 90°C value, as long as the answer does not pass the terminal limit.",
        lookUp: "Table 310.16, 310.15(B)(1), 310.15(C)(1) and 110.14(C)(1)",
      },
      {
        name: "Feeder taps",
        formula: "10 ft tap: feeder device ÷ 10. 25 ft tap: feeder device ÷ 3.",
        variables: [{ sym: "feeder device", desc: "Rating of the breaker or fuse ahead of the tap (A)" }],
        when: "Smaller wires leave a feeder without a breaker at the point where they connect.",
        example: {
          problem: "A 25 ft indoor tap leaves a feeder protected at 300 A and ends in one 90 A breaker. What is the smallest ampacity for the tap?",
          steps: [{ find: "Ampacity", work: "300 ÷ 3", result: "100 A" }],
          answer: "100 A. It also covers the 90 A breaker the tap ends in.",
        },
        mistake: "Rounding up to the next breaker size. The next-size-up rule does not apply to taps.",
        lookUp: "240.21(B)",
      },
      {
        name: "Feeder neutral of a house",
        formula: "Neutral VA = 120 V loads + (range + dryer) × 0.70",
        variables: [
          { sym: "120 V loads", desc: "Lighting, small-appliance and 120 V appliances, after demand factors (VA). This assumes they are split evenly between the two lines" },
          { sym: "range + dryer", desc: "Their demand loads (VA)" },
        ],
        when: "You need the neutral load of a 120/240 V house feeder or service. Loads at 240 V only add nothing.",
        example: {
          problem: "After demand factors, a house has 7,200 VA of 120 V loads, split evenly between the two lines. It also has an 8,000 VA range and a 5,000 VA dryer, both 120/240 V. What is the neutral load at 240 V?",
          steps: [
            { find: "Neutral VA", work: "7,200 + (8,000 + 5,000) × 0.70", result: "16,300 VA" },
            { find: "I", work: "16,300 ÷ 240", result: "67.9 A", rounded: true },
          ],
          answer: "About 67.9 A",
        },
        mistake: "Adding the water heater. A 240 V load uses no neutral.",
        lookUp: "120.61. Also check the smallest size allowed in 215.4(B) or 250.24.",
      },
    ],
  },
  {
    id: "transformers",
    label: "Transformers",
    icon: Repeat2,
    color: "#0369A1",
    bg: "#F0F9FF",
    formulas: [
      {
        name: "Full-load current of a transformer",
        formula: "I = (kVA × 1,000) ÷ (E × 1.732)",
        variables: [
          { sym: "kVA", desc: "Transformer rating" },
          { sym: "E", desc: "Line voltage of the side you are working on (V)" },
        ],
        when: "You need primary or secondary current for a three-phase unit. Leave out 1.732 for a single-phase unit.",
        example: {
          problem: "A 75 kVA three-phase transformer has a 208 V secondary. What is its secondary full-load current?",
          steps: [{ find: "I", work: "(75 × 1,000) ÷ (208 × 1.732)", result: "208.2 A", rounded: true }],
          answer: "About 208.2 A",
        },
        mistake: "Using the primary voltage for the secondary current. Name the side first, then pick its voltage.",
      },
      {
        name: "Turns ratio",
        formula: "I primary = I secondary × (E secondary ÷ E primary)",
        variables: [
          { sym: "E primary, E secondary", desc: "Voltage of each winding (V)" },
          { sym: "I primary, I secondary", desc: "Current of each winding (A)" },
        ],
        when: "You know the load on one side of a single-phase transformer and need the current on the other.",
        example: {
          problem: "A single-phase 480 V to 120 V transformer supplies 80 A. What current flows in the primary?",
          steps: [{ find: "I primary", work: "80 × (120 ÷ 480)", result: "20 A" }],
          answer: "20 A",
        },
        mistake: "Turning the ratio over. The side with the higher voltage always has the lower current.",
      },
      {
        name: "Available fault current",
        formula: "Fault current = full-load current ÷ impedance",
        variables: [
          { sym: "full-load current", desc: "Secondary full-load current (A)" },
          { sym: "impedance", desc: "Nameplate percent as a decimal, so 3.5% is 0.035" },
        ],
        when: "You are choosing the interrupting rating of a breaker at a transformer, with an unlimited utility source.",
        example: {
          problem: "A 75 kVA, 208 V three-phase transformer has 3.5% impedance and a secondary full-load current of 208.2 A. What fault current is available at its terminals?",
          steps: [{ find: "Fault current", work: "208.2 ÷ 0.035", result: "5,949 A", rounded: true }],
          answer: "About 5,949 A, so a 10,000 A rating covers it",
        },
        mistake: "Dividing by 3.5 in place of 0.035. That gives 59 A, which is less than full load.",
        lookUp: "110.9 for interrupting ratings",
      },
      {
        name: "Transformer overcurrent limits",
        formula: "Primary only: I primary × 1.25. Both sides: I primary × 2.50 and I secondary × 1.25.",
        variables: [{ sym: "I primary, I secondary", desc: "Full-load currents (A)" }],
        when: "The transformer is 1,000 V or less and its current is 9 A or more. Smaller currents use other percentages.",
        example: {
          problem: "A 45 kVA three-phase transformer has a 480 V primary, protected on the primary only. What is the limit before a standard size is chosen?",
          steps: [
            { find: "I primary", work: "(45 × 1,000) ÷ (480 × 1.732)", result: "54.1 A", rounded: true },
            { find: "Limit", work: "54.1 × 1.25", result: "67.6 A", rounded: true },
          ],
          answer: "67.6 A. The next standard size up, 70 A, is allowed.",
        },
        mistake: "Rounding up after using 250%. That limit is a maximum, so go down to a standard size.",
        lookUp: "450.5(B) and its table",
      },
    ],
  },
  {
    id: "motors",
    label: "Motors",
    icon: Cog,
    color: "#1D4ED8",
    bg: "#EFF6FF",
    formulas: [
      {
        name: "Motor circuit conductors",
        formula: "Ampacity = table current × 1.25",
        variables: [{ sym: "table current", desc: "Full-load current from the code tables, not the nameplate (A)" }],
        when: "One continuous-duty motor is on the circuit.",
        example: {
          problem: "A 40 hp, 460 V three-phase motor has a code table current of 52 A and a nameplate current of 48 A. What ampacity do its conductors need?",
          steps: [{ find: "Ampacity", work: "52 × 1.25", result: "65 A" }],
          answer: "65 A",
        },
        mistake: "Using the nameplate current. Only the overload protection uses the nameplate.",
        lookUp: "430.22. Table 430.248 lists single-phase motors and Table 430.250 lists three-phase motors.",
      },
      {
        name: "Motor breaker or fuse",
        formula: "Inverse-time breaker: table current × 2.50. Dual-element fuse: table current × 1.75.",
        variables: [{ sym: "table current", desc: "Full-load current from the code tables (A)" }],
        when: "You are sizing the short-circuit and ground-fault protection of one motor.",
        example: {
          problem: "The same motor has a table current of 52 A. What is the largest inverse-time breaker for a normal start?",
          steps: [{ find: "Breaker", work: "52 × 2.50", result: "130 A" }],
          answer: "130 A, which is not a standard size, so the next one up, 150 A, is allowed",
        },
        mistake: "Expecting the breaker to protect the motor from overload. It is only for short circuits and ground faults.",
        lookUp: "430.52(C)(1) and its table",
      },
      {
        name: "Motor overload protection",
        formula: "Setting = nameplate current × 1.25 or × 1.15",
        variables: [
          { sym: "1.25", desc: "Service factor of 1.15 or more, or a temperature rise of 40°C or less" },
          { sym: "1.15", desc: "All other motors" },
        ],
        when: "You are choosing a separate overload device for a continuous-duty motor over 1 hp.",
        example: {
          problem: "The motor nameplate shows 48 A and a service factor of 1.15. What is the highest normal overload setting?",
          steps: [{ find: "Setting", work: "48 × 1.25", result: "60 A" }],
          answer: "60 A",
        },
        mistake: "Starting from the table current, which gives 65 A here and lets the motor run too hot.",
        lookUp: "430.32(A)(1)",
      },
      {
        name: "Feeder for several motors",
        formula: "Conductors = largest table current × 1.25 + the other table currents",
        variables: [{ sym: "table current", desc: "Full-load current of each motor from the code tables (A)" }],
        when: "One feeder supplies two or more motors. For the feeder breaker, add the other motors to the largest motor's breaker, then round down.",
        example: {
          problem: "A feeder supplies motors with table currents of 52 A, 21 A and 11 A. The largest motor has a 150 A breaker. Find the conductor ampacity and the feeder breaker limit.",
          steps: [
            { find: "Breaker limit", work: "150 + 21 + 11", result: "182 A" },
            { find: "Conductors", work: "52 × 1.25 + 21 + 11", result: "97 A" },
          ],
          answer: "97 A for the conductors. The breaker limit is 182 A, so use 175 A.",
        },
        mistake: "Rounding the feeder breaker up to 200 A. The total is a maximum.",
        lookUp: "430.24 for conductors and 430.62(A) for the breaker",
      },
      {
        name: "Motor speed and slip",
        formula: "Synchronous rpm = 120 × f ÷ poles   and   slip % = (synchronous − actual) ÷ synchronous × 100",
        variables: [
          { sym: "f", desc: "Supply frequency (Hz)" },
          { sym: "poles", desc: "Number of poles in the motor" },
        ],
        when: "You need the speed of an induction motor, or how far it runs below synchronous speed.",
        example: {
          problem: "A six-pole motor on 60 Hz runs at 1,164 rpm at full load. What is its slip?",
          steps: [
            { find: "Synchronous rpm", work: "120 × 60 ÷ 6", result: "1,200 rpm" },
            { find: "Slip", work: "(1,200 − 1,164) ÷ 1,200 × 100", result: "3%" },
          ],
          answer: "3%",
        },
        mistake: "Dividing by pairs of poles. This version of the formula uses 120 and the full number of poles.",
      },
    ],
  },
  {
    id: "boxes-raceways",
    label: "Boxes and raceways",
    icon: Box,
    color: "#166534",
    bg: "#F0FDF4",
    formulas: [
      {
        name: "Box fill",
        formula: "Volume = allowances × cubic inches per conductor",
        variables: [
          { sym: "allowances", desc: "1 for each insulated conductor, 2 for each device yoke, 1 for all clamps together, 1 for up to four grounds" },
          { sym: "cubic inches", desc: "2.00 for 14 AWG, 2.25 for 12 AWG" },
        ],
        when: "A box holds conductors 6 AWG or smaller. Use the largest grounding conductor and, for a device, the size connected to it.",
        example: {
          problem: "A metal box with internal clamps holds three 12/2 NM cables with ground and one receptacle. What volume does it need?",
          steps: [
            { find: "Allowances", work: "6 + 2 + 1 + 1", result: "10" },
            { find: "Volume", work: "10 × 2.25", result: "22.5 cu in." },
          ],
          answer: "22.5 cu in.",
        },
        mistake: "Counting each bare ground as one. Up to four of them together count as one.",
        lookUp: "314.16(B)",
      },
      {
        name: "Conduit fill",
        formula: "Total conductor area ≤ 40% fill area of the raceway",
        variables: [
          { sym: "conductor area", desc: "Square inches of each wire with its insulation, times the number of wires" },
          { sym: "40%", desc: "For three or more conductors. Use 31% for two, 53% for one and 60% for a nipple of 24 in. or less" },
        ],
        when: "Wires of different sizes share a raceway. When they are all the same size and type, the tables in Annex C are faster.",
        example: {
          problem: "An EMT run holds six 10 AWG THHN at 0.0211 sq in. each and three 8 AWG THHN at 0.0366 sq in. each. At 40% fill, EMT allows 0.213 sq in. for trade size 3/4 and 0.346 sq in. for trade size 1. What size is needed?",
          steps: [{ find: "Total area", work: "6 × 0.0211 + 3 × 0.0366", result: "0.2364 sq in." }],
          answer: "0.2364 sq in., so trade size 1",
        },
        mistake: "Leaving out the grounding conductor. It takes up space, so its area counts.",
        lookUp: "Chapter 9, Tables 1, 4 and 5. Bare wires are in Table 8.",
      },
      {
        name: "Pull and junction boxes",
        formula: "Straight pull: largest raceway × 8. Angle pull: largest raceway × 6 + the other raceways in that row.",
        variables: [{ sym: "raceway", desc: "Trade size (in.)" }],
        when: "The conductors are 4 AWG or larger. Measure from the wall where the raceways enter to the opposite wall.",
        example: {
          problem: "Feeder conductors make an angle pull. One wall of the box has a trade size 3 raceway and a trade size 2 raceway in one row. How far must it be to the opposite wall?",
          steps: [{ find: "Distance", work: "3 × 6 + 2", result: "20 in." }],
          answer: "20 in.",
        },
        mistake: "Adding the other raceways to a straight pull. A straight pull uses only the largest one.",
        lookUp: "314.28(A)",
      },
      {
        name: "PVC expansion",
        formula: "Change (in.) = 4 × (length ÷ 100) × (temperature change ÷ 100)",
        variables: [
          { sym: "length", desc: "Straight run between fixed points (ft)" },
          { sym: "temperature change", desc: "Hottest minus coldest (°F)" },
        ],
        when: "PVC conduit runs outdoors between two fixed points. An expansion fitting is needed when the change is 1/4 in. or more.",
        example: {
          problem: "An 80 ft PVC run on an outside wall goes from 20°F to 110°F. About how much does its length change?",
          steps: [
            { find: "Temperature change", work: "110 − 20", result: "90°F" },
            { find: "Change", work: "4 × (80 ÷ 100) × (90 ÷ 100)", result: "2.88 in." },
          ],
          answer: "About 2.88 in.",
        },
        mistake: "Using the highest temperature in place of the change in temperature.",
        lookUp: "352.44 and its table",
      },
    ],
  },
  {
    id: "special-equipment",
    label: "Heating, cooling, welders and solar",
    icon: PlugZap,
    color: "#92400E",
    bg: "#FFFBEB",
    formulas: [
      {
        name: "Fixed electric space heating",
        formula: "Circuit = (heater current + blower current) × 1.25",
        variables: [{ sym: "heater current, blower current", desc: "Both at the same voltage (A)" }],
        when: "The circuit supplies fixed electric space heating. The whole load counts as continuous.",
        example: {
          problem: "A 10 kW, 240 V single-phase heater has a blower that draws 3.5 A more. What is the smallest breaker?",
          steps: [
            { find: "Heater", work: "10,000 ÷ 240", result: "41.7 A", rounded: true },
            { find: "Circuit", work: "(41.7 + 3.5) × 1.25", result: "56.5 A" },
          ],
          answer: "56.5 A, so a 60 A breaker",
        },
        mistake: "Leaving the blower out of the 125%. Both parts run for hours.",
        lookUp: "424.5",
      },
      {
        name: "Air-conditioning compressor",
        formula: "Conductors = current × 1.25. Breaker = current × 1.75.",
        variables: [{ sym: "current", desc: "The larger of the rated-load and branch-circuit selection currents (A)" }],
        when: "A hermetic motor-compressor is alone on its circuit and has no marked minimum ampacity or maximum breaker.",
        example: {
          problem: "A compressor has a rated-load current of 22 A and no other marked current. Find the conductor ampacity and the normal breaker limit.",
          steps: [
            { find: "Conductors", work: "22 × 1.25", result: "27.5 A" },
            { find: "Breaker limit", work: "22 × 1.75", result: "38.5 A" },
          ],
          answer: "27.5 A for the conductors. The breaker limit is 38.5 A, so use 35 A.",
        },
        mistake: "Rounding the breaker up to 40 A. The 175% figure is a limit. It may go as high as 225% only if the compressor will not start.",
        lookUp: "440.32 for conductors and 440.22(A) for the breaker. If the nameplate gives the values, use those.",
      },
      {
        name: "Arc welder supply",
        formula: "Ampacity = primary current × duty-cycle multiplier",
        variables: [
          { sym: "primary current", desc: "Rated primary current from the nameplate (A)" },
          { sym: "multiplier", desc: "From the code table for the duty cycle, such as 0.78 for 60%" },
        ],
        when: "One arc welder is supplied and its nameplate gives no effective supply current.",
        example: {
          problem: "An arc welder, not a motor-generator type, has a 48 A primary current and a 60% duty cycle. The table multiplier is 0.78. What ampacity do its conductors need?",
          steps: [{ find: "Ampacity", work: "48 × 0.78", result: "37.4 A", rounded: true }],
          answer: "About 37.4 A",
        },
        mistake: "Multiplying by the duty cycle itself. The table multiplier is its square root, so it is larger.",
        lookUp: "630.11(A) and its table",
      },
      {
        name: "Solar string current",
        formula: "Ampacity = short-circuit current × 1.25 × 1.25",
        variables: [{ sym: "short-circuit current", desc: "Module Isc (A). Add parallel strings together first" }],
        when: "You are sizing the conductors of a PV source circuit. Once is for strong sun, and once is for continuous duty.",
        example: {
          problem: "A PV string uses modules with a short-circuit current of 13.2 A. What conductor ampacity is needed before derating?",
          steps: [
            { find: "Circuit current", work: "13.2 × 1.25", result: "16.5 A" },
            { find: "Ampacity", work: "16.5 × 1.25", result: "20.6 A", rounded: true },
          ],
          answer: "About 20.6 A",
        },
        mistake: "Adding the module currents of one string. Modules in series share the same current and add their voltages.",
        lookUp: "690.8(A) and (B)",
      },
      {
        name: "Solar string voltage in the cold",
        formula: "String voltage = modules × open-circuit voltage × cold factor",
        variables: [
          { sym: "open-circuit voltage", desc: "Module Voc at 25°C (V)" },
          { sym: "cold factor", desc: "For the lowest expected temperature, above 1.00" },
        ],
        when: "You need the highest voltage a string can reach, or how many modules fit under a limit.",
        example: {
          problem: "Eight modules with an open-circuit voltage of 47.5 V are in series. The cold factor is 1.12. What is the highest string voltage?",
          steps: [{ find: "String voltage", work: "8 × 47.5 × 1.12", result: "425.6 V" }],
          answer: "425.6 V, which is under the 600 V limit for a one-family house",
        },
        mistake: "Skipping the cold factor. Solar voltage goes up as the temperature drops.",
        lookUp: "690.7",
      },
    ],
  },
];

const textLink = { display: "inline-flex", alignItems: "center", minHeight: 44, fontSize: 15, color: "#1757B8", fontWeight: 600, textDecoration: "underline" };

/** What a candidate may bring, and what the exam does not supply. */
function ExamReference() {
  return (
    <section aria-labelledby="exam-reference" className="electrician-formulas-sheet" style={{
      background: "#fff", borderRadius: 12, border: "1px solid #D9E3EF", marginBottom: 28,
    }}>
      <h2 id="exam-reference" style={{ margin: "0 0 8px", fontSize: 20, fontWeight: 700, color: "#1E293B" }}>What you can use in the exam</h2>
      <ul style={{ margin: "0 0 12px", paddingLeft: 20, listStyle: "disc", fontSize: 15, lineHeight: 1.55, color: "#334155" }}>
        <li style={{ marginBottom: 8 }}>
          <strong>Your own code book.</strong> Bring a soft-bound 2026 National Electrical Code. It has the tables, and it is the only
          reference the exam bulletin lists.
        </li>
        <li style={{ marginBottom: 8 }}>
          <strong>A simple calculator.</strong> It must be silent and battery-powered, with no programming and no letter keys.
        </li>
        <li>
          <strong>No formula sheet.</strong> The bulletin does not mention one, so learn these formulas. Practice finding the values
          in your book with the section named on each card.
        </li>
      </ul>
      <a href={TEXAS_ELECTRICIAN.sourceUrl} target="_blank" rel="noopener noreferrer" style={textLink}>PSI exam bulletin for TDLR (PDF)</a>
    </section>
  );
}

export default function TexasElectricianFormulas() {
  usePageMeta({
    title: "Texas Journeyman Electrician Formula Sheet",
    description: "Free formula sheet for the Texas Journeyman Electrician Calculations exam: dwelling loads, voltage drop, motors, box fill, conduit fill and transformers.",
    path: "/us/texas-electrician-formulas",
  });
  const count = TEXAS_FORMULA_CATEGORIES.reduce((sum, category) => sum + category.formulas.length, 0);
  return <ElectricianFormulaSheet
    categories={TEXAS_FORMULA_CATEGORIES}
    path="/us/texas-electrician-formulas"
    practice={{ href: "/us/texas-electrician", label: "Practice" }}
    mock={{ href: "/us/texas-electrician-mock", label: "Mock exams" }}
    title="Texas Journeyman Electrician formula sheet"
    intro={`${count} formulas in ${TEXAS_FORMULA_CATEGORIES.length} groups, each with a worked example and the place to look in the 2026 code book.`}
    notice={<ExamReference />}
    limits="This is an independent study sheet. Echelon Institute is not affiliated with TDLR, PSI or the National Fire Protection Association. The sheet does not reproduce the code book or its tables. If your code book and this sheet ever disagree, go by the book. Exam rules checked in the December 2026 bulletin. They can change, so read the current bulletin before you test."
  />;
}
