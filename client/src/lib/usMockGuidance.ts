/** Point out differences where a learner is choosing a practice exam.
 * The route supplies the actual timer, size and score. No licensing rules
 * or provider mappings are inferred from the available course. */
export function bankMockGuidance(key: string, state?: string) {
  switch (key) {
    case "abc-water-distribution":
      if (state === "VA") return "Virginia lists Waterworks Classes 1–6. This is general distribution practice. Confirm your Waterworks classification with DPOR.";
      break;
    case "ar-wastewater-treatment":
      return "Use this for municipal treatment. Check your Class IV exam notice or the separate industrial requirements with DEQ.";
    case "mo-wastewater-collection":
      return "Check the format for your voluntary MWEA sitting. Missouri’s January 2027 treatment change applies separately.";
    case "mo-water-treatment":
    case "mo-water-distribution":
    case "mo-wastewater-treatment":
      return "This is general practice. From January 1, 2027, choose your Missouri grade in the mock finder for 100 scored questions and 10 unscored questions.";
    case "ny-water-treatment":
      return "This mock combines grades. New York may also assess oral or practical skills. Check your grade’s exam instructions. Your training course average and exam score are separate.";
    case "ny-water-distribution":
      return "This mock combines grades. Check whether your Grade C or D exam includes oral or practical skills. The required course hours describe training time only.";
    case "nc-wastewater-treatment":
      return "This is biological treatment practice for WW1–WW4. The 50-question Physical-Chemical I and Surface Irrigation outlines cover different exams.";
    case "nc-wastewater-collection":
      return "Use your CS1–CS4 instructions for timing and the formula sheet supplied by DEQ for the exam.";
    case "nd-wastewater-treatment":
    case "nd-wastewater-collection":
      return "A four-hour North Dakota testing session can include other activities. Check the time allowed for your grade.";
    case "ok-wastewater-treatment":
      return "The DEQ guide lists 100 multiple-choice questions. Confirm the time limit for your class.";
    case "tx-wastewater-d":
    case "tx-wastewater-treatment-c":
    case "tx-wastewater-b":
    case "tx-wastewater-a":
    case "tx-wastewater-collection-i":
    case "tx-wastewater-collection-ii":
    case "tx-wastewater-collection-iii":
      return "Choose one answer per practice question. During TCEQ testing, follow any prompts to select multiple answers.";
    case "vt-water-treatment":
      return "General practice for Vermont Classes 2, 3, 4A, 4B and 4C. Classes 1A and 1B require registration only.";
    case "vt-wastewater-treatment":
      return "This practice combines Domestic Grades I–V. Check your OPR grade. Industrial exams are separate. PSI allows three hours. Choose one answer (A–D). The tutorial does not count toward exam time or score. Echelon sets the practice question count and target.";
    case "wv-water-treatment":
      return "Use this for Classes I–IV. West Virginia has a separate Water Distribution System exam.";
    case "wv-water-distribution":
      return "Use this for the Water Distribution System (WDS) exam. Class I has separate requirements.";
    case "wv-wastewater-treatment":
      return "Confirm your class on form EW-102. Classes H and S have separate requirements from domestic Classes I–IV.";
  }
}

export function editionMockGuidance(code: string, stream: "collection" | "treatment") {
  if (stream === "collection") {
    switch (code) {
      case "AR": return "Check voluntary certification with AWEA. The treatment license passing rule does not establish the score for collection.";
      case "FL": return "Check voluntary collection requirements with FW&PCOA and your utility. DEP distribution classes cover drinking water.";
      case "MD": return "Confirm your class with the Board. The exam minimum is 69.5%. With 100 equally weighted practice questions you need 70 correct.";
      case "NJ": return "Use this to review public collection topics for C-1 through C-4. State rules also allow oral questions.";
      case "VA": return "Virginia lists Wastewater Works Classes 1–4. Ask DPOR what your assignment requires. This is general collection practice.";
      case "WV": return "Use this for Class C collection practice. Confirm the exam time on your notice.";
    }
  } else {
    switch (code) {
      case "NJ": return "Use this for public treatment (S) topics. Industrial treatment (N) has separate requirements. State rules also allow oral questions.";
      case "WA": return "Match the group and full or in-training credential on your Ecology approval. Choose one answer (A–D) and score at least 70% to pass. The PSI tutorial does not count toward exam time or score. Echelon sets the practice question count and timer.";
    }
  }
}
