import type { StudyQuestion } from "@/lib/wastewaterGuides/types";

// The first ten stand alone in the quick quiz. Any numerical limits are
// supplied with the exercise, as actual equipment and site methods differ.
export const probesQuestions: StudyQuestion[] = [
  {
    prompt:
      "A clearwell sample is expected to be near pH 8.2. Which two fresh buffers bracket the expected result for a two-point calibration?",
    choices: [
      "pH 4.00 and 7.00",
      "pH 9.18 and 10.00",
      "pH 7.00 and 10.00",
      "pH 4.00 and 6.86",
    ],
    correct: 2,
    explanation:
      "One calibration point should fall below 8.2 and the other above it. The 7.00 and 10.00 pair places the expected reading inside the calibrated interval.",
  },
  {
    prompt:
      "The pH electrode reads +3 mV in pH 7.00 buffer and −171 mV in pH 10.00 buffer. What is the magnitude of the average response per pH unit?",
    choices: ["58 mV/pH", "56 mV/pH", "171 mV/pH", "174 mV/pH"],
    correct: 0,
    explanation:
      "The response changes by |−171 − 3| = 174 mV over three pH units. Dividing 174 by 3 gives 58 mV per pH unit. The question asks for the magnitude.",
  },
  {
    prompt:
      "A meter’s automatic temperature compensation is active in pH mode. What does this usually correct during a sample measurement?",
    choices: [
      "The water’s equilibrium pH to its value at 25 °C",
      "The difference between the sample and process alkalinity",
      "Changes in sample chemistry during transport",
      "The electrode response per pH unit at the measured temperature",
    ],
    correct: 3,
    explanation:
      "The electrode’s electrical response depends on temperature. Compensation uses the measured temperature to account for that effect. The water can also change chemically with temperature.",
  },
  {
    prompt:
      "A conductivity reading is 0.835 mS/cm at 25 °C. Which result uses the same reference temperature and expresses the equivalent value in µS/cm?",
    choices: ["83.5 µS/cm", "835 µS/cm", "8,350 µS/cm", "0.000835 µS/cm"],
    correct: 1,
    explanation:
      "A millisiemens contains 1,000 microsiemens. The length unit stays in centimetres, so multiply 0.835 by 1,000 to obtain 835 µS/cm.",
  },
  {
    prompt:
      "Conductivity measures 990 µS/cm at 30 °C. Assume the linear factor 1 + 0.02 × (T − 25) relates measured conductivity to its value at 25 °C. What is the reference value?",
    choices: ["891 µS/cm", "900 µS/cm", "990 µS/cm", "1,089 µS/cm"],
    correct: 1,
    explanation:
      "The warm sample has a factor of 1 + 0.02 × 5 = 1.10. Divide 990 by 1.10 to obtain 900 µS/cm at 25 °C. Subtracting 10% of the observed reading would use the wrong base.",
  },
  {
    prompt:
      "After setting the cell response, a technician measures a separate 1,000 µS/cm standard at 25 °C. The reading is 976 µS/cm. The exercise tolerance is ±2%. What should happen next?",
    choices: [
      "Round the check to two significant figures and accept",
      "Average the check with the calibration point",
      "Hold sample reporting and investigate the check",
      "Apply a fixed 24 µS/cm correction to every result",
    ],
    correct: 2,
    explanation:
      "A ±2% window around 1,000 is 980–1,020 µS/cm. The result is 2.4% low. Retain the failed check and resolve it under the applicable procedure before relying on samples.",
  },
  {
    prompt:
      "The field pH probe passes verification but disagrees with the online sensor. Which investigation best distinguishes a sampling mismatch from an instrument problem?",
    choices: [
      "Match point, travel time and temperature, then check the online probe",
      "Divide the disagreement equally between the two instruments",
      "Calibrate the online probe to one grab and compare the corrected values",
      "Use yesterday’s average as the reference for both probes",
    ],
    correct: 0,
    explanation:
      "Check that the two records represent the same water under comparable conditions. Then verify the online instrument independently. A single grab can reveal a discrepancy without identifying its cause.",
  },
  {
    prompt:
      "A technician measures a check solution, keeps all meter settings untouched and compares the reading against a stated acceptance interval. Which task is this?",
    choices: [
      "Adjusting the electrode offset",
      "Setting the conductivity cell constant",
      "Changing the reference temperature",
      "Verifying the meter response",
    ],
    correct: 3,
    explanation:
      "Verification tests performance without changing calibration. An independent solution provides evidence about response beyond the standards used to set the instrument.",
  },
  {
    prompt:
      "A pH electrode passes its zero-point test. Across three pH units the response changes by 144 mV. At 25 °C use 59.16 mV/pH as ideal and accept 95–105% of ideal. What does the slope show?",
    choices: [
      "81.1%, below range",
      "95.3%, within range",
      "103.0%, within range",
      "123.3%, above range",
    ],
    correct: 0,
    explanation:
      "The response magnitude is 144 ÷ 3 = 48 mV/pH. The percentage is 48 ÷ 59.16 × 100 = 81.1%. A good zero point alone cannot establish the response across the range.",
  },
  {
    prompt:
      "A conductivity reading is low and unstable. Air is visible between the cell electrodes. Which observation would most directly test the suspected interference?",
    choices: [
      "A pH reading from the same sample",
      "A stable repeat with no trapped air under the same conditions",
      "A reading from a warmer sample using another cell",
      "A comparison with the previous shift’s average conductivity",
    ],
    correct: 1,
    explanation:
      "Air can interrupt the current path between electrodes. A comparable repeat with the visible interference resolved helps isolate that cause. Keep the initial observation with the repeat.",
  },
  {
    prompt:
      "A log shows 640 µS/cm at 25 °C from a meter that already reports specific conductance at that reference. The sample was 18 °C. What should the operator do before comparing with a 25 °C benchmark?",
    choices: [
      "Divide 640 by the temperature factor for 18 °C",
      "Multiply 640 by the temperature factor for 18 °C",
      "Subtract the temperature difference from 640",
      "Use 640 µS/cm on the stated reference basis",
    ],
    correct: 3,
    explanation:
      "The meter has already normalized its output. A second correction for the seven-degree difference would introduce error. Record the original temperature and reporting basis.",
  },
  {
    prompt:
      "A certified pH buffer label lists 10.00 at 25 °C and 10.12 at 15 °C. The buffer is at 15 °C. Which value should a manual-entry calibration use under this table?",
    choices: [
      "10.00 because it appears on the front label",
      "10.06 as the average of both listed values",
      "10.12 for the actual buffer temperature",
      "9.88 by reversing the difference on the table",
    ],
    correct: 2,
    explanation:
      "Use the assigned value at the measured buffer temperature with the correct buffer table. Meter compensation for electrode response alone does not determine the buffer’s chemical pH.",
  },
  {
    prompt:
      "An electrode takes several minutes longer than usual to stabilize in every fresh pH buffer. The temperature sensor appears accurate. Which part should the operator examine next?",
    choices: [
      "The outlet flow transmitter and totalizer",
      "The glass bulb and reference junction",
      "The sample pump’s discharge pressure",
      "The conductivity cell’s programmed constant",
    ],
    correct: 1,
    explanation:
      "Coatings or a restricted reference junction can cause slow pH response. Check sensor condition and maintenance history against the instrument guidance before trusting the result.",
  },
  {
    prompt:
      "The lab reads pH 7.5 on two waters, yet one needs more acid to reach the same endpoint. Which additional measurement best explains the difference?",
    choices: [
      "Alkalinity",
      "Turbidity",
      "Water temperature alone",
      "Dissolved oxygen",
    ],
    correct: 0,
    explanation:
      "pH describes the current hydrogen ion activity. Alkalinity measures acid-neutralizing capacity, which can differ greatly between samples that start at the same pH.",
  },
  {
    prompt:
      "A conductivity cell measures 0.60 mS of conductance. Its cell constant is 1.50 cm⁻¹. Using conductivity = conductance × cell constant, what is the conductivity?",
    choices: ["0.40 mS/cm", "0.60 mS/cm", "0.90 mS/cm", "2.50 mS/cm"],
    correct: 2,
    explanation:
      "The geometry factor converts the measured conductance to conductivity. Multiply 0.60 mS by 1.50 cm⁻¹ to obtain 0.90 mS/cm, equivalent to 900 µS/cm.",
  },
  {
    prompt:
      "An operator compares two wells with the same specific conductance. Which conclusion is justified by that reading alone?",
    choices: [
      "Both wells have identical salt concentrations",
      "Both wells contain the same dominant ions",
      "Both wells meet all drinking water limits",
      "Their ability to conduct current is similar at the reference temperature",
    ],
    correct: 3,
    explanation:
      "Different combinations of dissolved ions can give similar conductance. Identifying individual ions or assessing potability requires additional evidence.",
  },
  {
    prompt:
      "A shift log records a conductivity of 0.47 with no units and no reference temperature. What is the strongest response before adding this point to a trend?",
    choices: [
      "Recover the meter’s units and reporting basis",
      "Assume mS/cm because the number is below one",
      "Infer the unit from the last point on the trend",
      "Use the sample temperature as the reference",
    ],
    correct: 0,
    explanation:
      "The same number can represent very different conductivities depending on the unit and compensation settings. Check the original record and document any unresolved uncertainty.",
  },
  {
    prompt:
      "A new pH electrode is installed after a failed calibration. Which record best supports the next shift’s review of the replacement?",
    choices: [
      "The latest passing check and the sample only",
      "The installation time with no calibration details",
      "The failure, service, new calibration and independent check",
      "The original calibration with a note that the sensor changed",
    ],
    correct: 2,
    explanation:
      "Preserving both runs ties the failed response to the old electrode and the successful verification to the replacement. It also supports review of any results affected by the earlier fault.",
  },
  {
    prompt:
      "The utility changes its usual water blend. A fixed factor formerly converted conductivity to estimated total dissolved solids. What matters before continuing that estimate?",
    choices: [
      "Whether the flow meter still has its old range",
      "Whether the same pH buffers remain available",
      "Whether the conductivity screen has enough decimal places",
      "Whether the conversion fits the new ionic composition",
    ],
    correct: 3,
    explanation:
      "Conductivity reflects ion charge and mobility as well as concentration. A change in the blend can change the empirical relation between conductivity and dissolved solids.",
  },
  {
    prompt:
      "A handheld pH meter is set to a fixed temperature of 25 °C while the sample is at 8 °C. Which concern should be resolved before comparing its pH with another instrument?",
    choices: [
      "The reading will always be exactly 0.17 units low",
      "The meter may use an incorrect electrode slope",
      "The pH will equal the value this water has at 25 °C",
      "The meter will convert pH directly to conductivity",
    ],
    correct: 1,
    explanation:
      "Electrode sensitivity depends on temperature. A fixed value that differs from the actual temperature can introduce a slope error whose size depends on the reading and instrument.",
  },
];
