/**
 * Original study notes based on the owner's POWER-ENGINEERING-EXAM-MAP,
 * including its corrections. checkedOn is the map's research date. Its
 * regulator links are references, not independent checks by this module.
 * A link for an unresolved item is a place to ask, not proof of a rule.
 */
export const provinceResearch = {
  checkedOn: "2027-01-01",
  source: "POWER-ENGINEERING-EXAM-MAP",
  en: "The Echelon exam map records the rules checked on January 1, 2027. Confirm current fees, eligibility and permitted references with your regulator before booking. All fees are in Canadian dollars.",
  fr: "La fiche de recherche d’Echelon présente les règles vérifiées le 1er janvier 2027. Avant de vous inscrire, confirmez les frais, les conditions d’admission et les ouvrages permis auprès du Ministère. Les montants sont en dollars canadiens.",
} as const;

export type ProvinceCode =
  | "AB"
  | "ON"
  | "BC"
  | "SK"
  | "MB"
  | "NB"
  | "NS"
  | "PE"
  | "NL"
  | "NT"
  | "NU"
  | "YT"
  | "QC";
type Level = 1 | 2 | 3 | 4 | 5;
type References = readonly [string, ...string[]];

export interface ProvinceRule {
  readonly text: string;
  readonly checkedOn: string;
  readonly sources: References;
  /** "confirm" flags incomplete, conflicting, dated or indirect evidence. */
  readonly status: "mapped" | "confirm" | "practice";
}

type RuleName =
  | "authority"
  | "eligibility"
  | "booking"
  | "fees"
  | "rewrite"
  | "validity"
  | "examDay"
  | "law";
type ExtraRule =
  "experience" | "editions" | "format" | "study" | "transfer" | "language";

export interface ProvinceGuide {
  readonly name: string;
  readonly language: "en" | "fr";
  readonly examSystem: "SOPEEC" | "MMF" | "confirm";
  /** Classes described in the source. A listing does not promise a sitting. */
  readonly classes: readonly Level[];
  readonly notice: string;
  readonly attribution?: string;
  readonly rules: Readonly<
    Record<RuleName, ProvinceRule> & Partial<Record<ExtraRule, ProvinceRule>>
  >;
  readonly byClass?: Readonly<Partial<Record<Level, ProvinceRule>>>;
}

function rule(text: string, ...sources: References): ProvinceRule {
  return {
    text,
    checkedOn: provinceResearch.checkedOn,
    sources,
    status: "mapped",
  };
}

function confirmWithRegulator(
  text: string,
  ...sources: References
): ProvinceRule {
  return { ...rule(text, ...sources), status: "confirm" };
}

const fiveClasses = [1, 2, 3, 4, 5] as const;
const fourClasses = [1, 2, 3, 4] as const;
const notice =
  "Echelon provides exam practice. It cannot replace a required course, supervised experience or regulator approval.";
const firstClassSources = [
  "https://www.sopeec.org/media/fk3ixpa4/sopeec-update-2027-1b3.pdf",
  "https://www.sopeec.org/media/hsvjtvxl/sopeec-updates-2026-01-21-d1598967xac51f.pdf",
  "https://www.sopeec.org/exam-information/revised-first-class/",
  "https://www.tsask.ca/examination/1st-class-power-engineer/",
] as const;
const firstClassTiming =
  "Practise 1B3 and 1B4 as 100 multiple-choice items in 3 hours each, with 65% required per paper. Saskatchewan confirms both times. SOPEEC gives no time in its 1B3 notice, so check your booking.";

export const nationalStudyNotes = {
  papers: rule(
    "SOPEEC maintains the national papers. Each paper needs 65% on its own. Check the local rules before assuming your jurisdiction offers a particular paper.",
    "https://www.sopeec.org/about-sopeec/",
    "https://www.sopeec.org/sopeec-members/",
    "https://www.sopeec.org/exam-information/"
  ),
  syllabus: rule(
    "Keep the syllabus version for your first paper. All papers toward one standardized certificate must use the same approved version. The seven-year phase-out for a retired syllabus is separate from local result expiry.",
    "https://www.acilive.ca/media/1167/aci-59th-minutes-september-2022-winnipeg.doc"
  ),
  code: rule(
    "Practise reading both SI and Imperial data on Fourth Class papers 4A and 4B. SOPEEC identifies the 2007 ASME extract and the 2007 or later ASME Code for this work. State which edition you use and check the local list before packing.",
    "https://www.sopeec.org/exam-information/fourth-class/",
    "https://www.sopeec.org/media/boqbseml/using-the-2004-and-2007-edition-of-asme-extracts.pdf"
  ),
  written: rule(
    "The six written First Class papers are 1A1 through 1A4, 1B1 and 1B2. Allow 3½ hours for five of seven tasks worth 20 marks each. The examiner marks the first five attempts. Check for compulsory tasks before starting.",
    "https://www.sopeec.org/exam-information/revised-first-class/",
    "https://www.tssa.org/downloads/1st-class-operating-engineer-1"
  ),
  changes: rule(
    "1B4 switched to multiple choice on January 1, 2026 and 1B3 followed on January 1, 2027. A previous written pass for 1B3 still counts. " +
      firstClassTiming,
    ...firstClassSources
  ),
  day: rule(
    "Bring photo ID and leave your phone outside the exam room. Use the local list to decide which references to pack. A code edition in force at your plant may differ from the extract permitted in the room.",
    "https://www.sopeec.org/exam-information/general-exam-information/",
    "https://www.sopeec.org/exam-information/revised-first-class/",
    "https://www.tssa.org/sites/default/files/2026-03/CE-TSSA%20Certification%20Exam%20Preparation%20Guide-Apr12026-Guide_0.pdf"
  ),
  transfer: rule(
    "Request a transfer of your results when moving. The receiving regulator decides which papers count and requires a local certificate application.",
    "https://www.sopeec.org/faqs/"
  ),
} as const;

const abFaq =
  "https://www.absa.ca/examination-and-certification/power-engineers/general-info-faqs/";
const abClasses = {
  5: rule(
    "Write after an accepted course, an accepted mechanical engineering degree, or six months each on power and heating boilers. Certification requires six months operating a power or heating plant.",
    "https://www.absa.ca/examination-and-certification/power-engineers/1st-class-5th-class-pe/fifth-class/"
  ),
  4: rule(
    "Finish Part A or Part B of an accepted Fourth Class course to write the matching paper. Other routes include the first term of a two-year program or an accepted mechanical engineering degree. One experience route is six months in a power plant above 250 kW.",
    "https://www.absa.ca/examination-and-certification/power-engineers/1st-class-5th-class-pe/fourth-class/"
  ),
  3: rule(
    "Hold a Fourth Class certificate first. One route needs 12 months in qualifying roles. An accepted course or degree may credit six months, or a two-year program nine months.",
    "https://www.absa.ca/examination-and-certification/power-engineers/1st-class-5th-class-pe/third-class/"
  ),
  2: rule(
    "Hold a Third Class certificate first. Experience depends on the role, usually 24 or 36 months. An accepted course or degree may credit nine months. An accepted two-year power engineering program may credit half the required experience.",
    "https://www.absa.ca/examination-and-certification/power-engineers/1st-class-5th-class-pe/second-class/"
  ),
  1: rule(
    "Hold a Second Class certificate first. Allow 30 months as chief or shift engineer, or 45 as assistant shift engineer in a plant over 10,000 kW. An accepted course or degree may credit 12 months.",
    "https://www.absa.ca/examination-and-certification/power-engineers/1st-class-5th-class-pe/first-class/"
  ),
};

const alberta: ProvinceGuide = {
  name: "Alberta",
  language: "en",
  examSystem: "SOPEEC",
  classes: fiveClasses,
  notice,
  rules: {
    authority: rule(
      "ABSA, Alberta’s pressure equipment safety authority, administers all five Power Engineer classes.",
      "https://www.absa.ca/examination-and-certification/power-engineers/"
    ),
    eligibility: rule(
      "Fourth and Fifth Class require a qualifying course or accepted alternative. For Third through First, obtain the next lower certificate before applying.",
      "https://www.absa.ca/examination-and-certification/power-engineers/1st-class-5th-class-pe/fourth-class/",
      "https://www.absa.ca/examination-and-certification/power-engineers/1st-class-5th-class-pe/fifth-class/",
      "https://www.absa.ca/examination-and-certification/power-engineers/"
    ),
    booking: rule(
      "Use your CPECS account to choose an in-person sitting. Registration closes five business days before the exam.",
      "https://www.absa.ca/examination-and-certification/power-engineers/power-engineers-examination-schedule/"
    ),
    fees: rule(
      "From November 1, 2026, the application and sitting cost $117.40 together. Annual certificate registration costs $39.20.",
      "https://www.absa.ca/fee-schedule/"
    ),
    rewrite: confirmWithRegulator(
      "Ask ABSA about the wait after a single failure. Three consecutive failures trigger a six-month suspension from that exam. Further failures in the run add six months, with a possible suspension of up to 12 months. Failures over two years old are excluded. Results earned elsewhere during a ban cannot be used.",
      abFaq,
      "https://www.tsask.ca/examinations/boilers-pressure-vessels/power-engineer/examination-rewrite-remark-and-time-limitation-policies/"
    ),
    validity: rule(
      "Count seven years from the date you wrote each passed paper. Operating experience also has a seven-year window. Request any exception in writing.",
      "https://www.absa.ca/media/2450/ib23-017R1.pdf"
    ),
    examDay: rule(
      "Match the calculator model to ABSA’s list. Permitted references include provincial law, CSA B51 and B52, the 2007 ASME academic extract and supplement, B31.1, B31.3 and ASME sections other than VI and VII. Tabs and highlighting are allowed. Formula, steam and refrigeration references are usually supplied.",
      "https://www.absa.ca/media/1134/approved-calculator-list.pdf",
      abFaq
    ),
    law: rule(
      "Read the Safety Codes Act with the Power Engineers Regulation (AR 85/2003) and Pressure Equipment Safety Regulation (AR 49/2006). Distinguish equipment exemptions under AR 56/2006 from pressure welder qualifications under AR 169/2002.",
      "https://www.absa.ca/about-absa/absa-information/acts-regulations-and-codes/"
    ),
    editions: rule(
      "The October 2026 adoption bulletin lists CSA B51:19 and B52:23.",
      "https://www.absa.ca/media/2648/ib24-002r13.pdf"
    ),
    format: confirmWithRegulator(
      "Older First Class descriptions still group all eight papers together. " +
        firstClassTiming,
      "https://www.absa.ca/examination-and-certification/power-engineers/1st-class-5th-class-pe/first-class/",
      ...firstClassSources
    ),
    transfer: rule(
      "Transferring a certificate into Alberta includes a separate online, open-book assessment of Alberta legislation and ABSA policy. Use syllabus AB-269.",
      "https://www.absa.ca/examination-and-certification/power-engineers/out-of-province-transfers/"
    ),
  },
  byClass: abClasses,
};

const tssa = "https://www.tssa.org/certification-operating-engineer";
const tssaBooking = "https://www.tssa.org/register-exam";
const tssaGuide =
  "https://www.tssa.org/sites/default/files/2026-03/CE-TSSA%20Certification%20Exam%20Preparation%20Guide-Apr12026-Guide_0.pdf";
const tssaFaq = "https://www.tssa.org/faqs-examinations-and-certification";
const ontario: ProvinceGuide = {
  name: "Ontario",
  language: "en",
  examSystem: "SOPEEC",
  classes: fourClasses,
  notice,
  rules: {
    authority: rule(
      "The Technical Standards and Safety Authority (TSSA) certifies Operating Engineers in First through Fourth Class. Ontario has no Fifth Class.",
      tssa
    ),
    eligibility: rule(
      "You can challenge the papers without a course and continue accumulating experience. A Fourth Class holder who has passed Third Class papers and is earning Third Class time can begin Second Class papers.",
      "https://www.tssa.org/sites/default/files/2026-12/BPV-OE%20-%20Phase%203%20-%20Alternate%20Rules%20Certification%20Guideline%20v4.01%20%E2%80%93%20November%206%2C%202026.pdf"
    ),
    booking: rule(
      "Apply to TSSA first. Approval lasts 12 months. Book an in-person computer exam with Prometric. Allow at least 22 days to cancel or make the one permitted date change without losing the fee.",
      tssaBooking,
      tssaFaq,
      "https://www.ontario.ca/laws/regulation/010219"
    ),
    fees: rule(
      "From May 1, 2026, each sitting or rewrite costs $89 plus HST. The initial certificate fee is $136 and annual renewal is $88.",
      "https://www.tssa.org/downloads/operating-engineers-fee-schedule"
    ),
    rewrite: rule(
      "Wait 60 days to rewrite a failed regular paper. The separate reinstatement exam for a certificate expired over 12 months has no rewrite. Use the module breakdown on a failed multiple-choice report to plan review. TSSA offers neither multiple-choice re-marking nor essay reviews.",
      tssa,
      "https://www.ontario.ca/laws/regulation/010219",
      tssaGuide,
      tssaFaq
    ),
    validity: rule(
      "Apply for your certificate within five years of passing each paper. Expired results require a rewrite.",
      tssa
    ),
    examDay: rule(
      "Use the on-screen basic or scientific calculator. Personal calculators are prohibited. Bring your own copy of the Act, regulations, orders, formula handbook, steam tables, CSA extracts and 2007 or 2018 ASME extract. The academic supplement may be version 1.0 or 2.0. Use tabs and highlighting, leave pages free of writing and keep exam content confidential.",
      tssaBooking,
      tssaGuide
    ),
    law: rule(
      "Use the Technical Standards and Safety Act, 2000. Separate operator responsibilities in O. Reg. 219/01 from boiler and pressure vessel rules in O. Reg. 220/01. Check Director’s Orders and the Minister’s Alternate Rules for experience credit. Unofficial study notes. Ontario legislation © King’s Printer for Ontario, 2027.",
      "https://www.tssa.org/operating-engineers-oe-dashboard",
      "https://www.ontario.ca/laws/regulation/010219",
      "https://www.ontario.ca/page/copyright-information"
    ),
    editions: confirmWithRegulator(
      "The Echelon map identifies CSA B51-24 and B52-23 Update 1. Confirm the exam extract edition with TSSA because the B51 entry in its preparation guide appears mislabelled.",
      "https://www.tssa.org/operating-engineers-oe-dashboard",
      tssaGuide
    ),
    format: confirmWithRegulator(
      "The older TSSA First Class guide predates the national changes. " +
        firstClassTiming +
        " Look for compulsory tasks on written papers. Practise typing and sketching separately. Confirm how the centre collects sketches.",
      "https://www.tssa.org/downloads/1st-class-operating-engineer-1",
      tssa,
      tssaFaq,
      ...firstClassSources
    ),
    study: rule(
      "For Third Class, also review inclined-plane friction, hemispherical heads, resistance versus temperature and free-piston compressors. The Ontario 2A1 guide also names plain circular and Adamson-ring furnaces and strength of compensation.",
      "https://www.tssa.org/downloads/3rd-class-power-operating-engineer-certification-and-examination-guide-2",
      "https://www.tssa.org/downloads/2nd-class-power-operating-engineer-certification-and-examination-guide-1"
    ),
  },
  byClass: {
    4: rule(
      "Fourth Class requires 1,920 hours of experience, or 480 after an approved full-time course.",
      "https://www.tssa.org/downloads/4th-class-operating-engineer-1-1"
    ),
    3: rule(
      "Third Class requires 1,920 hours of experience, or 160 after an approved full-time course.",
      "https://www.tssa.org/downloads/3rd-class-power-operating-engineer-certification-and-examination-guide-2"
    ),
    2: rule(
      "Second Class requires 2,880 hours of experience, or 2,080 after an approved full-time course.",
      "https://www.tssa.org/downloads/2nd-class-power-operating-engineer-certification-and-examination-guide-1"
    ),
    1: rule(
      "First Class requires 4,800 hours of experience, or 3,360 after an approved full-time course.",
      "https://www.tssa.org/downloads/1st-class-operating-engineer-1"
    ),
  },
};

const bcCertification =
  "https://www.technicalsafetybc.ca/technologies/boilers-pressure-vessels/power-engineer-certification";
const bcExam =
  "https://www.technicalsafetybc.ca/apply-for/certification/exam-information";
const bcThird =
  "https://www.technicalsafetybc.ca/technologies/boilers-pressure-vessels/power-engineer-certification/third-class";
const bc: ProvinceGuide = {
  name: "British Columbia",
  attribution:
    "These materials contain information that has been derived from information originally made available by the Province of British Columbia at: http://www.bclaws.gov.bc.ca and this information is being used in accordance with the King's Printer Licence – British Columbia available at: https://www.bclaws.gov.bc.ca/standards/Licence.html. They have not, however, been produced in affiliation with, or with the endorsement of, the Province of British Columbia and THESE MATERIALS ARE NOT AN OFFICIAL VERSION.",
  language: "en",
  examSystem: "SOPEEC",
  classes: fiveClasses,
  notice,
  rules: {
    authority: rule(
      "Technical Safety BC issues Power Engineer Certificates of Qualification for all five classes. Renew every three years.",
      bcCertification
    ),
    eligibility: rule(
      "For Fourth or Fifth Class, complete an approved course or have Technical Safety BC accept another qualification before you write. Check the class-specific experience path before planning your application.",
      "https://www.technicalsafetybc.ca/technologies/boilers-pressure-vessels/power-engineer-certification/fourth-class",
      "https://www.technicalsafetybc.ca/technologies/boilers-pressure-vessels/power-engineer-certification/fifth-class",
      bcCertification
    ),
    booking: confirmWithRegulator(
      "Plan for an in-person sitting at a Technical Safety BC office. The exam page excludes remote SOPEEC exams despite a remote rate in the fee schedule. Change a booking at least five days ahead.",
      bcExam,
      "https://files.technicalsafetybc.ca/v3/assets/bltdec2ded849740f4d/blt861aaa849865aa11/6ab172ada70e8fbe73f28572/Fee_Schedule_-_Boiler_Pressure_Vessels_-_2027.pdf"
    ),
    fees: rule(
      "From January 1, 2027, add GST to these amounts. Evaluation costs $137. Each paper or rewrite costs $226 for a First Class paper exam or $203 for an in-person digital exam in Second through Fifth. Granting fees are $580 for First, $484 for Second, $339 for Third and $244 for Fourth or Fifth.",
      "https://files.technicalsafetybc.ca/v3/assets/bltdec2ded849740f4d/blt861aaa849865aa11/6ab172ada70e8fbe73f28572/Fee_Schedule_-_Boiler_Pressure_Vessels_-_2027.pdf"
    ),
    rewrite: confirmWithRegulator(
      "Confirm the wait before booking. The September 27, 2022 text of B.C. Reg. 105/2004, s. 3, sets 30 days after the first failure. After a second or later failure, the provincial safety manager may set conditions on the wait. The Technical Safety BC class guidance separately calls for permission for a fourth or later attempt.",
      "https://www.bclaws.gov.bc.ca/civix/document/id/complete/statreg/18_105_2004",
      bcThird
    ),
    validity: rule(
      "For all five classes, the seven years run from creation of the certificate application. Finish the application before the file closes or lose progress and fees.",
      bcThird,
      bcCertification
    ),
    examDay: rule(
      "Bring a non-programmable calculator and the permitted hard copies for your class. Digital exams link to provincial law. Check your class list for CSA and ASME extracts and the academic supplement for formulas and tables. The current power engineer list omits the ASME Extract Supplement. Confirm with Technical Safety BC, especially for Third Class and above. Highlighting and dividers are permitted. Leave out personal dictionaries, underlining, sticky notes, inserted pages and homemade indexes. Keep exam content confidential.",
      "https://www.technicalsafetybc.ca/apply-for/certification/exam-information/in-person-exams",
      "https://www.technicalsafetybc.ca/apply-for/certification/exam-information/reference-materials",
      "https://assets.contentstack.io/v3/assets/bltdec2ded849740f4d/blt5c63f76206dc5a4f/63153da3ff41d90f53a57b5a/Technical_Safety_BC_-_In_Person_Exams.pdf"
    ),
    law: rule(
      "Read the Safety Standards Act and Safety Standards General Regulation alongside the Power Engineers, Boiler, Pressure Vessel and Refrigeration Safety Regulation (B.C. Reg. 104/2004, current to December 22, 2026). In sections 20, 24 and 44, match the plant to the role. At a Fourth Class power plant, a Fifth Class engineer can take a shift, but the chief needs Fourth Class or higher. Distinguish the power engineer’s shift inspection in section 11(1) from preparing equipment for a safety officer in section 64. BC legislation © Province of British Columbia.",
      "https://www.bclaws.gov.bc.ca/civix/document/id/complete/statreg/17_104_2004",
      "https://www.bclaws.gov.bc.ca/civix/document/id/complete/statreg/18_105_2004",
      "https://www.bclaws.gov.bc.ca/standards/Licence.html"
    ),
    editions: confirmWithRegulator(
      "Section 4 and Schedule item 5 of B.C. Reg. 104/2004 adopt CSA B51:24 and B52:23 in the December 22, 2026 text. Check the current class reference list separately for the extracts permitted in the exam.",
      "https://www.bclaws.gov.bc.ca/civix/document/id/complete/statreg/17_104_2004",
      "https://www.technicalsafetybc.ca/apply-for/certification/exam-information/reference-materials"
    ),
    format: confirmWithRegulator(
      "Practise the six written papers in a booklet. The provincial page still shows 3½ hours for every First Class paper. " +
        firstClassTiming,
      "https://www.technicalsafetybc.ca/technologies/boilers-pressure-vessels/power-engineer-certification/first-class",
      "https://files.technicalsafetybc.ca/v3/assets/bltdec2ded849740f4d/blt861aaa849865aa11/6ab172ada70e8fbe73f28572/Fee_Schedule_-_Boiler_Pressure_Vessels_-_2027.pdf",
      ...firstClassSources
    ),
  },
  byClass: {
    5: rule(
      "A qualifying course, marine motor certificate or accepted equivalent can establish eligibility. Experience options include four months as a trainee or six months of related work.",
      "https://www.technicalsafetybc.ca/technologies/boilers-pressure-vessels/power-engineer-certification/fifth-class"
    ),
    4: rule(
      "Routes include an approved course, accredited mechanical engineering degree or Transport Canada Third Class motor engineer certificate. Experience options include six months as a trainee, 18 months of related work or 200 approved power lab hours.",
      "https://www.technicalsafetybc.ca/technologies/boilers-pressure-vessels/power-engineer-certification/fourth-class"
    ),
    3: confirmWithRegulator(
      "For Third Class certification, section 17 of B.C. Reg. 104/2004 lists a Fourth Class or equivalent Canadian credential route with 12, 24 or 36 months of experience while holding it. The role and plant type determine the period. Separate routes and credits apply. Confirm the route and when you may write with Technical Safety BC before booking.",
      bcThird,
      "https://www.bclaws.gov.bc.ca/civix/document/id/complete/statreg/17_104_2004"
    ),
    2: rule(
      "Hold a Third Class certificate or accepted equivalent. The usual 24 months of qualifying experience may be reduced by nine months for an approved course or 12 for a mechanical engineering degree.",
      "https://www.technicalsafetybc.ca/technologies/boilers-pressure-vessels/power-engineer-certification/second-class"
    ),
    1: rule(
      "Hold a Second Class certificate first. Qualifying roles require 30 to 45 months. An approved course may credit 12 months.",
      "https://www.technicalsafetybc.ca/technologies/boilers-pressure-vessels/power-engineer-certification/first-class"
    ),
  },
};

const tsask =
  "https://www.tsask.ca/examinations/boilers-pressure-vessels/power-engineer/";
const skWaits =
  "https://www.tsask.ca/examinations/boilers-pressure-vessels/power-engineer/examination-rewrite-remark-and-time-limitation-policies/";
const skDates =
  "https://www.tsask.ca/examinations/boilers-pressure-vessels/power-engineer/exam-dates/";
const skFirst = "https://www.tsask.ca/examination/1st-class-power-engineer/";
const saskatchewan: ProvinceGuide = {
  name: "Saskatchewan",
  language: "en",
  examSystem: "SOPEEC",
  classes: fiveClasses,
  notice,
  rules: {
    authority: rule(
      "The Technical Safety Authority of Saskatchewan (TSASK) administers national exams for all five Power Engineer classes.",
      tsask
    ),
    eligibility: rule(
      "You must live in Saskatchewan. Fourth and Fifth Class have no prior course or hours requirement to write. For Third through First, wait until your certificate for the next lower class is issued.",
      skDates,
      "https://www.tsask.ca/examination/4th-class-power-engineer/",
      "https://www.tsask.ca/examination/5th-class-power-engineer/",
      skWaits
    ),
    booking: rule(
      "Apply at least 14 days before the sitting. Check the current city list. Exam bookings cannot be transferred or refunded.",
      skDates
    ),
    fees: confirmWithRegulator(
      "The undated schedule lists $95 per multiple-choice paper and $195 per written paper. A licence costs $60 for one year or $220 for five. Confirm current amounts and applicable GST with TSASK.",
      "https://www.tsask.ca/publication/power-engineering-examination-certification-and-licensing-fee-schedule/"
    ),
    rewrite: rule(
      "Wait 30 days after a failure. In a 12-month period, three consecutive failures or three failures on one exam bar you from all exams for six months. TSASK honours suspensions from other jurisdictions.",
      "https://www.tsask.ca/examination/4th-class-power-engineer/",
      skWaits
    ),
    validity: rule(
      "Complete certification before the seven-year limits on passed papers, approved courses and operating experience. Keep the dates for each separately.",
      skWaits
    ),
    examDay: rule(
      "Use hard copies with no writing, a non-programmable calculator and a pencil for multiple choice. For all five classes, plan around the permitted PanGlobal extract and academic supplement. Do not rely on bringing full ASME volumes.",
      tsask
    ),
    law: rule(
      "Use The Boiler and Pressure Vessel Act, 1999 and The Boiler and Pressure Vessel Regulations, 2017. Review plant staffing by class and distinguish the owner’s obligations from the operator’s duties.",
      "https://www.tsask.ca/publication/power-engineering-examination-requirements/",
      "https://api.tsask.ca/wp-content/uploads/2024/07/Oilfield_Boiler_Operator_Syllabus.pdf"
    ),
    study: rule(
      "Keep legislation in the national 3A-2 study plan. TSASK also lists it for 3A-1, so add local law as optional review before that paper.",
      "https://www.tsask.ca/examination/3rd-class-power-engineer/",
      "https://www.sopeec.org/media/tqynym0n/syllabusthirdclass.pdf"
    ),
    format: rule(
      "TSASK lists 1B3 and 1B4 as 100 multiple-choice items each, with three hours per paper. The other six First Class papers are written.",
      skFirst
    ),
  },
  byClass: {
    5: rule(
      "Experience can range from 12 to 36 months. Some routes credit six months for an approved course. An approved full-time program with operating experience may qualify on its own.",
      "https://www.tsask.ca/certification/5th-class-power-engineer/"
    ),
    4: rule(
      "Allow 12 to 24 months of experience, with six months of possible course credit. An approved full-time program with operating experience may qualify on its own.",
      "https://www.tsask.ca/certification/4th-class-power-engineer/"
    ),
    3: rule(
      "Allow 12 to 24 months depending on role and plant. An approved course may credit six months and an approved two-year program nine.",
      "https://www.tsask.ca/certification/3rd-class-power-engineer/"
    ),
    2: rule(
      "Allow 24 to 36 months depending on role. An approved course may credit nine months.",
      "https://www.tsask.ca/certification/2nd-class-power-engineer/"
    ),
    1: rule(
      "Allow 30 to 42 months depending on role. An approved course may credit 12 months.",
      "https://www.tsask.ca/certification/1st-class-power-engineer/"
    ),
  },
};

const mbEligibility =
  "https://www.gov.mb.ca/asset_library/en/labour/docs/its/its_21_038_trades_examinations_certifications_and_licensing_eligibility.pdf";
const mbRegulation =
  "https://web2.gov.mb.ca/laws/regs/current/040-92.php?lang=en";
const manitoba: ProvinceGuide = {
  name: "Manitoba",
  language: "en",
  examSystem: "SOPEEC",
  classes: fiveClasses,
  notice,
  rules: {
    authority: rule(
      "Manitoba Inspection and Technical Services (ITS) administers the national papers for Power Engineer Classes 1 to 5.",
      "https://www.gov.mb.ca/labour/its/peps/power-engineer-certificates.html",
      "https://www.gov.mb.ca/asset_library/en/labour/docs/its/its_cs_form_03_application_for_power_enigneer_examination.pdf"
    ),
    eligibility: rule(
      "Fourth and Fifth Class require no prior certificate or hours to write. For Third through First, hold the next lower certificate.",
      mbEligibility
    ),
    booking: rule(
      "Apply at least 20 working days ahead. Allow 10 working days to move a sitting because the guide and form give different notice periods.",
      mbEligibility,
      "https://www.gov.mb.ca/asset_library/en/labour/docs/its/its_cs_form_03_application_for_power_enigneer_examination.pdf"
    ),
    fees: rule(
      "Each paper costs $60. Certification costs $40 per year, up to $160 for four years.",
      mbRegulation,
      mbEligibility
    ),
    rewrite: rule(
      "Allow 90 days before a rewrite. Bring evidence of additional study or experience for attempts four and seven.",
      mbRegulation,
      mbEligibility
    ),
    validity: confirmWithRegulator(
      "Ask ITS how long each paper stays valid. The ten-year lookback applies to operating experience before the certificate application.",
      mbRegulation,
      "https://www.gov.mb.ca/labour/its/peps/power-engineer-certificates.html"
    ),
    experience: rule(
      "Count 150 hours per month. Fourth Class normally requires 12 months in a high-pressure plant and Fifth requires six months. Check course credits before counting hours.",
      mbRegulation
    ),
    examDay: rule(
      "For First through Fourth, the list includes local law, CSA B51 and B52, the formula handbook and tables, ASME extracts, B31.1, B31.3 and ASME sections except VI and VII. The Fifth Class list omits ASME references. Highlighting is allowed. Leave out handwritten notes.",
      mbEligibility
    ),
    law: rule(
      "Use The Power Engineers Act and Regulation M.R. 40/92 for qualifications. Review The Steam and Pressure Plants Act and The Technical Safety Act for the wider plant framework.",
      "https://www.gov.mb.ca/labour/its/leg_reg.html",
      mbRegulation
    ),
    editions: rule(
      "Manitoba adopted CSA B51:24 on January 1, 2025.",
      "https://www.gov.mb.ca/asset_library/en/labour/docs/its/its-25-002-adoption-of-csa-b51-2024-edition.pdf"
    ),
  },
};

const nbBoard =
  "https://www.gnb.ca/en/topic/laws-safety/licensing-inspections/technical-inspections/power-engineer-licences.html";
const nbRules = "https://laws.gnb.ca/en/document/cr/84-175";
const nbExam =
  "https://tisconnect.gnb.ca/en/tis/exam/powerengineer/individual/new";
const newBrunswick: ProvinceGuide = {
  name: "New Brunswick",
  language: "en",
  examSystem: "confirm",
  classes: fourClasses,
  notice,
  rules: {
    authority: rule(
      "Technical Inspection Services and the Board of Examiners for Power Engineers oversee First through Fourth Class licensing.",
      nbBoard
    ),
    eligibility: confirmWithRegulator(
      "Confirm entry to the exam with the Board. The licence routes below do not establish permission to sit a particular paper.",
      nbBoard,
      nbRules
    ),
    experience: rule(
      "Fourth Class calls for six months of supervised work or an approved course. For Third, allow one year holding Fourth and two years of experience. For Second, allow two years holding Third and four years of experience. For First, allow two years holding Second and six years of experience. Ask about course or degree credit.",
      nbRules
    ),
    booking: confirmWithRegulator(
      "Preliminary guidance suggests applying ten business days ahead. Confirm dates, location and the paper format with Technical Inspection Services.",
      nbExam,
      nbBoard
    ),
    fees: rule(
      "An exam or rewrite costs $40. Licence renewal costs $50.",
      nbBoard
    ),
    rewrite: confirmWithRegulator(
      "Preliminary guidance puts the pass mark at 65% and suggests a result of 39% or below may block all exams for 90 days. Confirm the threshold, pass mark and any other waiting period with the Board.",
      nbExam,
      "https://laws.gnb.ca/en/document/cs/B-7.1"
    ),
    validity: confirmWithRegulator(
      "Ask the Board to confirm the expiry date of each passed paper before scheduling the remaining exams.",
      nbBoard
    ),
    examDay: confirmWithRegulator(
      "Confirm the permitted list before packing. Indirect guidance mentions a scientific calculator, local law, formula and steam references, CSA B51 and B52 and selected ASME sections.",
      nbExam
    ),
    law: rule(
      "Study the Boiler and Pressure Vessel Act with Regulation 84-175 on heating and power plants. Read the plant rating in therm-hours before applying a classification rule. A kW figure cannot be substituted directly.",
      "https://laws.gnb.ca/en/document/cs/B-7.1",
      nbRules
    ),
  },
};

const nsOffice = "https://novascotia.ca/lae/equipmentsafety/engineer.asp";
const nsRules = "https://novascotia.ca/just/regulations/regs/tspower.htm";
const nsExperience =
  "https://novascotia.ca/lae/equipmentsafety/docs/Safety_Directive_Power_Engineers_Practical_Experience_Requirement-EN.pdf";
const novaScotia: ProvinceGuide = {
  name: "Nova Scotia",
  language: "en",
  examSystem: "SOPEEC",
  classes: fourClasses,
  notice,
  rules: {
    authority: rule(
      "The Technical Safety Division oversees interprovincial Power Engineer Classes 1 to 4. Keep both a certificate of qualification and a current annual licence.",
      nsOffice,
      nsRules
    ),
    eligibility: rule(
      "Have Grade 12 or an accepted course and, above entry level, the next lower certificate. Fourth Class candidates can complete all papers before experience. In Classes 1 to 3, experience normally precedes the last paper. Students in approved Third Class programs and First and Second Class apprentices are exempt from that hold.",
      nsRules,
      nsExperience
    ),
    experience: rule(
      "One month equals 166 hours. Fourth and Third normally need 12 months each, reduced to six with accepted training. Second requires 24 months and First 30 to 42.",
      nsRules
    ),
    booking: rule(
      "Mail the application at least five weeks ahead. Use the Technical Safety schedule to select a campus and check the paper time.",
      "https://www.nsapprenticeship.ca/sites/default/files/files/Exam_Schedule_Technical_Safety.pdf"
    ),
    fees: rule(
      "A sitting or rewrite costs $39.80. The first certificate and licence cost $132.70 together. Annual renewal costs $66.35.",
      nsOffice
    ),
    rewrite: rule(
      "Wait 60 days. After three or more consecutive failures, allow six months and provide evidence of further training.",
      nsRules
    ),
    validity: confirmWithRegulator(
      "Ask the Division about expiry of passed papers. The certificate of qualification has no expiry and the operating licence needs annual renewal.",
      nsOffice
    ),
    examDay: confirmWithRegulator(
      "Confirm which calculator and references the campus permits and which tables it supplies. Check 1B3 timing directly because the August 2026 schedule predates the change.",
      "https://www.nsapprenticeship.ca/sites/default/files/files/Exam_Schedule_Technical_Safety.pdf",
      nsOffice,
      "https://www.sopeec.org/media/fk3ixpa4/sopeec-update-2027-1b3.pdf"
    ),
    law: rule(
      "Study the Technical Safety Act, Power Engineers Regulations and Technical Safety Standards Regulations. Use the certificate and licence rules together when checking who may take a shift.",
      nsRules,
      "https://novascotia.ca/lae/healthandsafety/docs/safety-bulletin-0000022-en.pdf"
    ),
    editions: rule(
      "The February 2023 adoption lists CSA B51-14 Part 1 only and B52-18, plus the 2021 editions of ASME VI, VII and CSD-1. These are local law references.",
      "https://novascotia.ca/lae/healthandsafety/docs/safety-bulletin-0000022-en.pdf"
    ),
  },
};

const peExam =
  "https://www.princeedwardisland.ca/en/service/register-for-power-engineer-examination";
const peRules =
  "https://www.princeedwardisland.ca/sites/default/files/legislation/P&15G-Power%20Engineers%20Act%20Regulations.pdf";
const princeEdwardIsland: ProvinceGuide = {
  name: "Prince Edward Island",
  language: "en",
  examSystem: "SOPEEC",
  classes: fourClasses,
  notice,
  rules: {
    authority: rule(
      "Boiler and Pressure Vessel Inspection Services and the Board of Examiners oversee Power Engineer Classes 1 to 4.",
      "https://www.princeedwardisland.ca/en/service/renew-your-power-engineer-licence",
      peRules
    ),
    eligibility: rule(
      "Fourth Class requires 12 months of related experience and an upgrading course, or a full-time course. For Third, hold a valid Fourth Class licence, complete the Third Class course and have one to three years in qualifying roles. For Second and First, allow 24 months after the previous class.",
      peRules
    ),
    booking: rule(
      "Book one exam at a time and apply at least 15 days ahead. Confirm the sitting date directly before arranging travel.",
      peExam
    ),
    fees: rule("Budget $40 per paper. The exam fee is non-refundable.", peExam),
    rewrite: rule(
      "The usual wait is 90 days. The chief inspector may shorten it for a result above 49% and below 65%.",
      peRules
    ),
    validity: confirmWithRegulator(
      "Confirm the life of a passed paper with the Board before planning multiple sittings.",
      peExam,
      peRules
    ),
    examDay: confirmWithRegulator(
      "Choose a silent, non-programmable calculator without an alphabet keyboard. The registration page gives no reference list. Check books and tables with the Board.",
      peExam
    ),
    law: rule(
      "Use the Power Engineers Act and Regulations to compare licence requirements by class. Study the Boilers and Pressure Vessels Act Regulations alongside them for equipment requirements.",
      "https://www.princeedwardisland.ca/sites/default/files/legislation/p-15-power_engineers_act.pdf",
      peRules
    ),
  },
};

const nlOffice =
  "https://www.gov.nl.ca/atcd/cert-powengblaster/power-engineer/";
const nlConditions =
  "https://www.gov.nl.ca/atcd/files/Power-Engineering-General-Examination-conditions-Feb-2022.1.pdf";
const nlApplication =
  "https://www.gov.nl.ca/atcd/files/Power-Engineering-Exam_2026.pdf";
const newfoundland: ProvinceGuide = {
  name: "Newfoundland and Labrador",
  language: "en",
  examSystem: "SOPEEC",
  classes: fourClasses,
  notice,
  rules: {
    authority: rule(
      "The Apprenticeship and Trades Certification Division and Power Engineering Examination Committee oversee First through Fourth Class.",
      nlOffice
    ),
    eligibility: rule(
      "You must live or work in the province. Fourth Class requires an approved program. Higher classes require the next lower certificate and suitable employment. Check the instruction alternative for Third. Have your experience accepted before the final paper.",
      nlApplication,
      nlConditions
    ),
    experience: rule(
      "Allow 2,000 to 4,000 hours for Third, 4,000 to 6,000 for Second and 5,000 to 7,000 for First. Training credit can reach 1,000, 1,500 and 2,000 hours respectively.",
      nlConditions
    ),
    booking: rule(
      "Submit the first application 30 days ahead. Approval covers the remaining papers for that class. Register separately by each location’s deadline, often about two weeks before the sitting.",
      nlApplication,
      "https://www.gov.nl.ca/forms/eecd/power-engineering-exam-registration-form/"
    ),
    fees: confirmWithRegulator(
      "The province removed the $50 exam, rewrite and renewal fees on April 1, 2025. Confirm any current charge with the Division if the payment screen still shows a fee.",
      "https://www.gov.nl.ca/releases/2025/ipgs/0422n02/",
      nlOffice
    ),
    rewrite: confirmWithRegulator(
      "Three failures below 45% on one paper mean a three-month wait. Ask the Division about any wait after an ordinary failure.",
      nlConditions
    ),
    validity: confirmWithRegulator(
      "Check the expiry of each passed paper with the Division. The five-year renewal cycle applies to the certificate.",
      nlOffice
    ),
    examDay: confirmWithRegulator(
      "Check the allowed calculator, reference list and supplied tables with the Division for your sitting.",
      nlOffice,
      nlApplication
    ),
    law: rule(
      "Read the Public Safety Act and the Boiler, Pressure Vessel and Compressed Gas Regulations, NLR 119/96. Find the plant category before matching the work to a certificate.",
      "https://www.assembly.nl.ca/legislation/sr/regulations/rc969119.htm"
    ),
  },
};

const ntRegulation =
  "https://gnwt.ca/sites/default/files/documents/Boilers%20and%20Pressure%20Vessels%20Regulations.pdf";
const northwestTerritories: ProvinceGuide = {
  name: "Northwest Territories",
  language: "en",
  examSystem: "confirm",
  classes: fiveClasses,
  notice,
  rules: {
    authority: rule(
      "The chief inspector issues Operating Engineer Certificates of Qualification in Classes 1 to 5. Confirm whether your sitting leads to a standardized certificate.",
      ntRegulation
    ),
    eligibility: rule(
      "For Classes 1 to 3, hold the lower certificate for Part A. Pass Part A and complete the required experience before Part B. Fourth Class Part A requires current boiler plant work. Fifth requires 12 months of experience with up to six months of course credit.",
      ntRegulation
    ),
    booking: confirmWithRegulator(
      "Apply 21 days in advance. The chief inspector sets the time and place. Confirm upcoming sittings, particularly for Fifth Class.",
      ntRegulation
    ),
    fees: rule(
      "From June 15, 2026, individual papers cost $35. All papers in one sitting cost $279 for First, $209 for Second, $140 for Third or $69 for Fourth. Fifth costs $47.",
      ntRegulation
    ),
    rewrite: rule(
      "Show at least 30 days of additional experience after one or two failures. After more than two, allow three months of additional experience.",
      ntRegulation
    ),
    validity: confirmWithRegulator(
      "Confirm paper expiry with the chief inspector. The three-year term applies to the certificate.",
      ntRegulation
    ),
    examDay: confirmWithRegulator(
      "Ask the chief inspector for the calculator and reference list and confirm which tables will be supplied.",
      ntRegulation
    ),
    law: rule(
      "Use the Boilers and Pressure Vessels Act and Regulations, R-006-93. Trace the distinction between standardized and non-standardized certificates before planning a transfer.",
      ntRegulation
    ),
  },
};

const nuOffice =
  "https://www.nunavutlegislation.ca/en/consolidated-law/boilers-and-pressure-vessels-regulations-consolidation";
const nuRules =
  "https://www.nunavutlegislation.ca/en/file-download/download/public/4656";
const nunavut: ProvinceGuide = {
  name: "Nunavut",
  language: "en",
  examSystem: "confirm",
  classes: fiveClasses,
  notice,
  rules: {
    authority: confirmWithRegulator(
      "Contact the chief inspector in Community and Government Services. The published consolidation is out of date. It describes five Operating Engineer classes and treats Fifth as non-standardized.",
      nuOffice,
      nuRules
    ),
    eligibility: confirmWithRegulator(
      "Ask the chief inspector to confirm your prior certificate, course and experience requirements for the specific class.",
      nuOffice
    ),
    booking: confirmWithRegulator(
      "Confirm availability, location, deadlines and whether your paper leads to a standardized certificate before planning travel.",
      nuOffice
    ),
    fees: confirmWithRegulator(
      "The older text lists $30 per paper or $240, $180, $120 and $60 for Classes 1 to 4 respectively in one sitting. It lists $40 for Fifth. Confirm current fees before paying.",
      nuRules
    ),
    rewrite: confirmWithRegulator(
      "The older text calls for 30 days of further experience after one or two failures and three months after more. Confirm the rule currently in force.",
      nuRules
    ),
    validity: confirmWithRegulator(
      "Ask the chief inspector when each paper expires and whether it can count toward a standardized certificate.",
      nuOffice
    ),
    examDay: confirmWithRegulator(
      "Get a current list of allowed calculators, printed references and supplied tables directly from the chief inspector.",
      nuOffice
    ),
    law: confirmWithRegulator(
      "Check the status of the Boilers and Pressure Vessels Act and Regulations, R-006-93, and any replacement before relying on a provision. The repeal date remains unclear.",
      nuOffice,
      "https://www.nunavutlegislation.ca/en/file-download/download/public/8124"
    ),
    editions: confirmWithRegulator(
      "The September 2025 amendment names CSA B51:24 and the 2023 ASME Boiler and Pressure Vessel Code. Check the legislation in force for your sitting.",
      "https://www.nunavutlegislation.ca/en/regulation/r-042-2025-boilers-and-pressure-vessels-regulations-amendment",
      "https://www.nunavutlegislation.ca/en/file-download/download/public/8124"
    ),
    format: confirmWithRegulator(
      "The older rules list 70% for Classes 1 and 2, or a 70% average with at least 60% per paper. For Classes 3 and 4 they list 60%, or a 60% average with at least 50% per paper. Fifth lists 60%. Confirm the current mark and SOPEEC policy with the chief inspector.",
      nuRules,
      "https://www.sopeec.org/exam-information/"
    ),
    study: {
      ...rule(
        "Echelon practice targets are 70% for First and Second and 65% for Third through Fifth. Use the confirmed local rules for the actual exam.",
        nuRules,
        "https://www.sopeec.org/exam-information/"
      ),
      status: "practice",
    },
  },
};

const yukonContact = "https://www.sopeec.org/sopeec-members/yukon/";
const yukon: ProvinceGuide = {
  name: "Yukon",
  language: "en",
  examSystem: "confirm",
  classes: [],
  notice,
  rules: {
    authority: rule(
      "SOPEEC lists the Chief Mechanical Inspector, Building Safety and Standards Branch, Community Services, as the Yukon contact.",
      yukonContact
    ),
    eligibility: confirmWithRegulator(
      "Confirm the available class and entry requirements. Older references mention Classes 1 to 5. Current sittings and course credits remain unconfirmed.",
      yukonContact,
      "https://laws.yukon.ca/cms/images/LEGISLATION/SUBORDINATE/1980/1980-0303/1980-0303_1.pdf"
    ),
    booking: confirmWithRegulator(
      "Request current dates, locations and the registration deadline from the Chief Mechanical Inspector.",
      yukonContact
    ),
    fees: confirmWithRegulator(
      "Request the current fee for each sitting or rewrite. Historical figures may have changed.",
      yukonContact
    ),
    rewrite: confirmWithRegulator(
      "Confirm the minimum wait and any limit on repeat attempts.",
      yukonContact
    ),
    validity: confirmWithRegulator(
      "Check expiry dates for each paper and any conditions for carrying forward results.",
      yukonContact
    ),
    examDay: confirmWithRegulator(
      "Request the calculator and reference list for the exact class and sitting.",
      yukonContact
    ),
    law: confirmWithRegulator(
      "Ask for the current boiler and pressure vessel legislation. Older references point to O.I.C. 1980/303. Check amendments before studying local duties.",
      "https://laws.yukon.ca/cms/images/LEGISLATION/PRINCIPAL/2002/2002-0016/2002-0016.pdf",
      "https://laws.yukon.ca/cms/images/LEGISLATION/SUBORDINATE/1980/1980-0303/1980-0303_1.pdf",
      yukonContact
    ),
  },
};

const qcQualifications =
  "https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/certifications-mecanique-machines-fixes";
const qcProcedure =
  "https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/demarche-obtenir-certificat-qualification-obligatoire";
const qc4 =
  "https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/mecanique-machines-fixes-classe-4";
const qc3 =
  "https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/mecanique-machines-fixes-classe-3";
const qc2 =
  "https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/mecanique-machines-fixes-classe-2";
const qc1 =
  "https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/mecanique-machines-fixes-classe-1";
const quebec: ProvinceGuide = {
  name: "Québec",
  language: "fr",
  examSystem: "MMF",
  classes: fourClasses,
  notice:
    "Echelon propose une préparation à l’examen. Les cours obligatoires, l’apprentissage en milieu de travail et l’autorisation du Ministère demeurent nécessaires.",
  rules: {
    authority: rule(
      "Le ministère de l’Emploi et de la Solidarité sociale encadre la qualification en mécanique de machines fixes. La production d’énergie comprend les classes 4 à 1.",
      qcQualifications
    ),
    eligibility: rule(
      "Il faut s’inscrire à l’apprentissage, détenir une carte valide, faire attester ses compétences et satisfaire aux exigences de formation et d’expérience. Il n’y a pas d’accès libre à l’examen. La reconnaissance des acquis peut réduire ou supprimer certaines étapes.",
      qcProcedure,
      qc3
    ),
    experience: rule(
      "Les heures sont cumulatives. Avec un certificat de classe 4 reconnu pour 1 000 heures, il reste 1 500 heures à effectuer pour atteindre le total de 2 500 heures de la classe 3.",
      qc3
    ),
    booking: rule(
      "Une fois votre admissibilité confirmée, suivez les consignes du Ministère pour passer l’examen dans un centre d’examen.",
      qcProcedure
    ),
    fees: confirmWithRegulator(
      "Le tarif du 1er janvier 2026 prévoit 136 $ pour l’inscription à l’apprentissage, puis 136 $ par examen ou reprise. Confirmez les tarifs en vigueur auprès du Ministère.",
      "https://cdn-contenu.quebec.ca/cdn-contenu/emploi/Qualification_professionnelle/PROAPP_tarification.pdf"
    ),
    rewrite: confirmWithRegulator(
      "Confirmez le délai avant une reprise et le nombre de tentatives permis auprès du Ministère.",
      qcProcedure
    ),
    validity: confirmWithRegulator(
      "Demandez combien de temps un résultat demeure valide. Le certificat est valable quatre ans. S’il est expiré depuis plus de six ans, il faut repasser l’examen.",
      qc4,
      qc3
    ),
    examDay: rule(
      "Le centre fournit la calculatrice et les références permises, dont les tables de propriétés thermodynamiques et le règlement sur les mécaniciens de machines fixes. Laissez vos appareils électroniques à l’extérieur.",
      qc4,
      qc2
    ),
    language: rule(
      "L’examen se déroule en français. On peut demander une version anglaise lorsqu’une exception prévue par la Charte de la langue française s’applique.",
      qc4,
      qc2
    ),
    law: rule(
      "Distinguez la qualification professionnelle (F-5 et F-5, r. 2), les règles applicables aux mécaniciens de machines fixes (M-6, r. 1) et celles des installations sous pression (B-1.1, r. 6.1). Consultez les textes en vigueur pour votre classe.",
      qc4
    ),
    format: rule(
      "Chaque classe comporte un examen québécois à choix multiples. Le seuil de réussite est de 60 %. L’accès à des épreuves de la SOPEEC au Québec reste à confirmer.",
      qc4,
      qc3,
      qc2,
      qc1,
      "https://www.acilive.ca/media/1165/594-meeting-minutes-aci-58th-august-2021-virtual.pdf"
    ),
  },
};

export const provinceGuides: Readonly<Record<ProvinceCode, ProvinceGuide>> = {
  AB: alberta,
  ON: ontario,
  BC: bc,
  SK: saskatchewan,
  MB: manitoba,
  NB: newBrunswick,
  NS: novaScotia,
  PE: princeEdwardIsland,
  NL: newfoundland,
  NT: northwestTerritories,
  NU: nunavut,
  YT: yukon,
  QC: quebec,
};

// Programme distinct à l’état de projet. Les pistes de révision sont des
// suggestions pédagogiques. Seules les pondérations proviennent du Ministère.
const coursDeBase = [
  "Lois, règlements et codes",
  "Conduite des chaudières à vapeur et à eau chaude",
  "Thermodynamique",
] as const;
const cinqCours = [
  ...coursDeBase,
  "Combustion",
  "Analyse de problèmes et prise de décision",
];
const domaines = [
  "Santé, sécurité et environnement",
  "Mise en service",
  "Suivi et réglage des paramètres",
  "Mise hors service",
  "Entretien et réparation",
] as const;
const domainesGestion = [
  ...domaines.slice(0, 4),
  "Gestion de l’entretien",
  "Gestion de l’énergie",
  "Gestion du personnel",
] as const;
const horsExamen =
  "La gestion de l’entretien, de l’énergie et du personnel est facultative dans le guide et exclue de cet examen.";

function repartition(
  labels: readonly string[],
  pourcentages: readonly number[]
) {
  return labels.map((domaine, i) => ({
    domaine,
    pourcentage: pourcentages[i],
  }));
}

export const quebecPlan = {
  titre: "Mécanique de machines fixes en production d’énergie",
  langue: "fr",
  statut: "Projet de formation à valider",
  format: "Un examen à choix multiples par classe",
  seuilPourCent: 60,
  note: "Le Ministère indique des pondérations approximatives. Les heures représentent le total avant reconnaissance des acquis. Les pistes de révision sont proposées par Echelon.",
  classes: {
    "MMF-C4": {
      checkedOn: provinceResearch.checkedOn,
      sources: [
        qc4,
        "https://cdn-contenu.quebec.ca/cdn-contenu/emploi/Qualification_professionnelle/GUIAPP_machines_fixes_classe4.pdf",
      ],
      heures: 1000,
      nombre: [50, 75],
      dureeMinutes: 180,
      dureeApproximative: false,
      parties: 1,
      cours: coursDeBase,
      repartition: repartition(domaines, [15, 33, 25, 7, 20]),
      revision: [
        "Repérer sur un schéma le retour des condensats, le réservoir, la pompe alimentaire et la chaudière. Suivre le parcours de l’eau à la mise en service.",
        "Relier les variations de pression, de niveau et de température aux changements de charge du réseau. Comparer les unités métriques et impériales.",
        "Distinguer les risques liés au refroidissement, à l’énergie résiduelle et aux travaux en espace clos lors de la préparation d’un entretien.",
      ],
    },
    "MMF-C3": {
      checkedOn: provinceResearch.checkedOn,
      sources: [
        qc3,
        "https://cdn-contenu.quebec.ca/cdn-contenu/emploi/Qualification_professionnelle/GUIAPP_machines_fixes_classe3.pdf",
      ],
      heures: 2500,
      nombre: [50, 90],
      dureeMinutes: 180,
      dureeApproximative: false,
      parties: 1,
      cours: cinqCours,
      horsExamen,
      repartition: repartition(domaines, [15, 19, 33, 9, 24]),
      revision: [
        "Lire ensemble les tendances du débit, de la pression et du niveau. Distinguer une variation de charge d’une dérive de mesure.",
        "Suivre le trajet de l’air et du combustible jusqu’au brûleur. Relier les indices de combustion aux observations du quart.",
        "Classer les observations du registre selon les risques, les paramètres à surveiller et les travaux d’entretien à prévoir.",
      ],
    },
    "MMF-C2": {
      checkedOn: provinceResearch.checkedOn,
      sources: [
        qc2,
        "https://cdn-contenu.quebec.ca/cdn-contenu/emploi/Qualification_professionnelle/GUIAPP_machines_fixes_classe2.pdf",
      ],
      heures: 4500,
      nombre: [80, 100],
      dureeMinutes: 210,
      dureeApproximative: false,
      parties: 1,
      cours: cinqCours,
      horsExamen,
      repartition: repartition(domaines, [7, 32, 29, 8, 24]),
      revision: [
        "Cartographier les liens entre le traitement de l’eau, le dégazage, les auxiliaires et la distribution de vapeur pendant une montée en charge.",
        "Comparer le rôle du traitement externe, du traitement interne et des purges à partir de relevés de qualité de l’eau.",
        "Repérer les énergies résiduelles et les risques propres aux travaux sur une chaudière, ses accessoires et le réseau de condensats.",
      ],
    },
    "MMF-C1": {
      checkedOn: provinceResearch.checkedOn,
      sources: [
        qc1,
        "https://cdn-contenu.quebec.ca/cdn-contenu/emploi/Qualification_professionnelle/GUIAPP_machines_fixes_classe1.pdf",
      ],
      heures: 7500,
      nombre: [150, 200],
      dureeMinutes: 420,
      dureeApproximative: true,
      parties: 2,
      cours: null,
      aConfirmer:
        "Consulter la fiche de classe 1 pour confirmer les exigences de formation.",
      repartition: repartition(domainesGestion, [10, 18, 25, 3, 25, 13, 6]),
      revision: [
        "Relier les écarts de rendement et de disponibilité au calendrier d’entretien et aux besoins des utilisateurs.",
        "Comparer la consommation d’énergie de deux périodes à charge comparable et préciser les limites de cette comparaison.",
        "Préparer une relève de quart en distinguant les responsabilités, les compétences requises et les renseignements à transmettre.",
      ],
    },
  },
} as const;
