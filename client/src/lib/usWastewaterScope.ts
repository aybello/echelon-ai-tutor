/** Grades II and III have a separate weighted form with its own math check. */
export function californiaPracticeScoring(courseKey: string) {
  switch (courseKey) {
    case "ca-wastewater-treatment-i":
    case "ca-wastewater-treatment-iv":
    case "ca-wastewater-treatment-v":
      return "This practice score uses the overall percentage. California also requires at least half the math points on the state exam.";
  }
}

/** Clarify the local credential without converting a practice bank into an exam match. */
export const independentWastewaterScope: Readonly<Record<string, string>> = {
  "ar-wastewater-treatment": "Classes I through IV cover municipal treatment. Check the separate Basic and Advanced industrial requirements for your facility.",
  "ks-wastewater-treatment": "Small System and Class I through IV wastewater practice. Check your facility classification with KDHE.",
  "mn-wastewater-treatment": "Class D through A wastewater treatment practice. Collection certificates have a separate S designation.",
  "mn-wastewater-collection": "Class S-D through S-A collection system practice. Check the certificate required for your assignment with MPCA.",
  "ri-wastewater-treatment": "Grade 1 through 4 wastewater practice. Check your facility and role with Rhode Island’s certification board.",
  "ca-wastewater-collection-csm1": "Voluntary CWEA Collection System Maintenance Grade 1. Check whether your employer requires it.",
  "ca-wastewater-collection-csm2": "Voluntary CWEA Collection System Maintenance Grade 2, the journey level. Check whether your employer requires it.",
  "ca-wastewater-collection-csm3": "Voluntary CWEA Collection System Maintenance Grade 3, the lead level. Check whether your employer requires it.",
  "ca-wastewater-collection-csm4": "Voluntary CWEA Collection System Maintenance Grade 4, the manager level. The mock exam has 85 questions.",
  "ca-wastewater-treatment-i": "For the state's Grade I exam. The state also uses true or false questions. Our mock exam is all multiple choice.",
  "ca-wastewater-treatment-iv": "For the state's Grade IV exam. The mock exam has 64 questions in four hours, like the state's.",
  "ca-wastewater-treatment-v": "For the state's Grade V exam. The mock exam has 70 questions in four hours, like the state's.",
  "co-wastewater-treatment": "Practice for Classes D through A. Industrial and Small Wastewater System exams have separate requirements.",
  "co-wastewater-collection": "Collection Classes 1 through 4. Check the separate criteria if you operate a small wastewater system.",
  "de-wastewater-treatment": "Levels I and II wastewater practice. Our mock uses multiple choice. DNREC also lists true or false questions on the state exam.",
  "il-wastewater-collection": "Illinois has a voluntary collection certificate. Check your permit for staffing requirements.",
  "ia-wastewater-treatment": "Municipal treatment Grades I through IV. Check your facility classification before choosing a grade.",
  "ia-wastewater-collection": "Voluntary IAWEA collection certification, Grades 1 through 4. Confirm the grade your employer needs.",
  "ms-wastewater-collection": "Voluntary collection Classes I-C and II-C. The state’s WPI treatment exam guidance is separate.",
  "mo-wastewater-treatment": "Wastewater treatment Classes D through A. Check your exam notice for the applicable class.",
  "mo-wastewater-collection": "Voluntary Missouri Water Environment Association collection certification, Classes A through D.",
  "ne-wastewater-treatment": "Municipal Classes I through IV and lagoon Class L practice. Nebraska has separate industrial wastewater certificates.",
  "newea-collection-grade-1": "Voluntary NEWEA Collection Systems Grade I. The New Hampshire treatment program has separate requirements.",
  "nm-cs1-wastewater-collection": "Collection Systems Level 1 (CS1) practice. Check the separate CS2 requirements with NMED.",
  "nm-wastewater-treatment": "Shared wastewater fundamentals with selected WW1–WW4 cases. WW3 and WW4 candidates need additional study of activated sludge, nutrient removal and advanced treatment.",
  "ok-wastewater-collection": "Wastewater collection practice for Oklahoma’s combined Class T technician exam. Water distribution is a separate practice pass. The Class C operator credential has different requirements.",
  "ut-wastewater-treatment": "Grades I–IV share a treatment question bank and mock. Utah’s Small Lagoon credential has separate requirements.",
  "ut-wastewater-collection": "Grades I–IV share a collection bank and mock. Answer all 110 questions. The 10 unscored questions are mixed in.",
  "vt-wastewater-treatment": "Domestic treatment Grades I through V. Industrial wastewater credentials have separate requirements.",
  "vt-wastewater-collection": "Voluntary NEWEA collection certification. Vermont’s treatment license is separate.",
  "wv-wastewater-treatment": "Treatment practice for Class S and Classes I through IV, with a separate Class H study plan. Check your system classification with the Bureau for Public Health.",
};

/** Every scope note, including the one water exam that is not multiple choice. */
export const independentCourseScope: Readonly<Record<string, string>> = {
  ...independentWastewaterScope,
  "de-water-distribution": "Base license and distribution endorsement practice. The separate Distribution License covers oversight without treatment plant duties. Check your assignment with the Office of Drinking Water.",
  "ks-water-supply": "Water supply practice for Small System and Classes I through IV. Treatment and distribution topics share this bank.",
  "mn-water-supply": "Waterworks Classes E through A. Treatment and distribution practice share this bank. Check your assignment with the Minnesota Department of Health.",
  "de-water-treatment": "Base license and treatment endorsement practice. Match your study plan to the processes you operate. Distribution has a separate practice bank.",
  "ne-water-operator-grade-iv": "Distribution practice for Nebraska’s Grade IV public water system operator license. The treatment course covers a different set of topics in the same licensing program.",
  "ne-water-treatment": "Treatment topics for Nebraska’s public water operator program. Check your system class before choosing a study plan. Grade IV distribution practice has its own course.",
  "wv-water-treatment": "Class I through IV treatment practice. Check whether your assignment calls for a separate 1D, R or WDS credential.",
  "wv-water-distribution": "Water Distribution System (WDS) practice for qualifying systems that purchase all water from a single supplier. Verify your system classification before choosing this course.",
  "nm-water-treatment": "Water Supply practice with WS1, WS2 and WS3 study plans and a separate 120-question WS3 mock. Check the current NMED guide for your level.",
  "ok-water-distribution": "Water distribution practice for Oklahoma’s combined Class T technician exam. Wastewater collection is a separate practice pass. The Class C operator credential has different requirements.",
  "ca-water-treatment-t5": "The state's T5 exam is oral, not multiple choice. Review the knowledge here and practice your spoken answers with the prompts in the study notes.",
};
