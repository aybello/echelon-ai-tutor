/** Clarify the local credential without converting a practice bank into an exam match. */
export const independentWastewaterScope: Readonly<Record<string, string>> = {
  "ca-wastewater-collection-csm1": "Voluntary CWEA Collection System Maintenance Grade 1. Check whether your employer requires it.",
  "ca-wastewater-collection-csm2": "Voluntary CWEA Collection System Maintenance Grade 2, the journey level. Check whether your employer requires it.",
  "ca-wastewater-collection-csm3": "Voluntary CWEA Collection System Maintenance Grade 3, the lead level. Check whether your employer requires it.",
  "ca-wastewater-collection-csm4": "Voluntary CWEA Collection System Maintenance Grade 4, the manager level. The mock exam has 85 questions.",
  "ca-wastewater-treatment-i": "For the state's Grade I exam. The state also uses true or false questions. Our mock exam is all multiple choice.",
  "ca-wastewater-treatment-iv": "For the state's Grade IV exam. The mock exam has 64 questions in four hours, like the state's.",
  "ca-wastewater-treatment-v": "For the state's Grade V exam. The mock exam has 70 questions in four hours, like the state's.",
  "co-wastewater-treatment": "Practice for Classes D through A. Industrial and Small Wastewater System exams have separate requirements.",
  "co-wastewater-collection": "Collection Classes 1 through 4. Check the separate criteria if you operate a small wastewater system.",
  "il-wastewater-collection": "Illinois has a voluntary collection certificate. Check your permit for staffing requirements.",
  "ia-wastewater-treatment": "Municipal treatment Grades I through IV. Check your facility classification before choosing a grade.",
  "ia-wastewater-collection": "Voluntary IAWEA collection certification, Grades 1 through 4. Confirm the grade your employer needs.",
  "ms-wastewater-collection": "Voluntary collection Classes I-C and II-C. The state’s WPI treatment exam guidance is separate.",
  "mo-wastewater-treatment": "Wastewater treatment Classes D through A. Check your exam notice for the applicable class.",
  "mo-wastewater-collection": "Voluntary Missouri Water Environment Association collection certification, Classes A through D.",
  "newea-collection-grade-1": "Voluntary NEWEA Collection Systems Grade I. The New Hampshire treatment program has separate requirements.",
  "nm-cs1-wastewater-collection": "Collection Systems Level 1 (CS1) practice. Check the separate CS2 requirements with NMED.",
  "nm-wastewater-treatment": "Shared wastewater fundamentals with selected WW1–WW4 cases. WW3 and WW4 candidates need additional study of activated sludge, nutrient removal and advanced treatment.",
  "ok-wastewater-collection": "Wastewater collection practice for Oklahoma’s combined Class T technician exam. Water distribution is a separate practice pass. The Class C operator credential has different requirements.",
  "ut-wastewater-treatment": "Grades I–IV share a treatment question bank and mock. Utah’s Small Lagoon credential has separate requirements.",
  "ut-wastewater-collection": "Grades I–IV share a collection bank and mock. Answer all 110 questions. The 10 unscored questions are mixed in.",
  "vt-wastewater-treatment": "Domestic treatment Grades I through V. Industrial wastewater credentials have separate requirements.",
  "vt-wastewater-collection": "Voluntary NEWEA collection certification. Vermont’s treatment license is separate.",
  "wv-wastewater-treatment": "For Class S and Classes I through IV, check certification requirements with the Bureau for Public Health. Class H has separate provisions.",
};

/** Every scope note, including the one water exam that is not multiple choice. */
export const independentCourseScope: Readonly<Record<string, string>> = {
  ...independentWastewaterScope,
  "nm-water-treatment": "Water Supply practice with WS1, WS2 and WS3 study plans and a separate 120-question WS3 mock. Check the current NMED guide for your level.",
  "ok-water-distribution": "Water distribution practice for Oklahoma’s combined Class T technician exam. Wastewater collection is a separate practice pass. The Class C operator credential has different requirements.",
  "ca-water-treatment-t5": "The state's T5 exam is oral, not multiple choice. Review the knowledge here and practice your spoken answers with the prompts in the study notes.",
};
