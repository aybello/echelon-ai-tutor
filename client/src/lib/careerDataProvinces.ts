// Echelon Career Map — Multi-Province Operator Career Path
// Provinces: Ontario, BC, Alberta, Saskatchewan, Manitoba

export interface CertLevel {
  id: string;
  label: string;
  short: string;
  // Base experience before substitutions. Some entry paths allow training instead.
  experience: [english: string, french: string];
  tracks: string[];
  requirements: string[];
  canOperate: string;
  certBody: string;
  regulation: string;
  nextStep: string;
  insight: string;
}

export interface Track {
  id: string;
  label: string;
}

export interface Employer {
  name: string;
  type: string;
  note: string;
}

export interface ProvinceData {
  id: string;
  name: string;
  abbr: string;
  certificationUrl: string;
  certBody: string;
  regulation: string;
  levels: CertLevel[];
  employers: Employer[];
}

export const TRACKS: Track[] = [
  {
    id: "water",
    label: "Water Treatment & Distribution",
  },
  {
    id: "wastewater",
    label: "Wastewater Treatment & Collection",
  },
  {
    id: "wqa",
    label: "Water Quality Analyst",
  },
];

// ─────────────────────────────────────────────────────────────
// ONTARIO
// ─────────────────────────────────────────────────────────────
const ONTARIO_LEVELS: CertLevel[] = [
  {
    id: "oit",
    label: "Operator-in-Training",
    short: "OIT",
    experience: ["None required", "Aucune"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Provide proof of Grade 12 or equivalent",
      "Register for the OIT exam in your chosen system or facility type",
      "Pass the relevant exam modules with at least 70%",
      "Apply for your OIT certificate or licence and pay the applicable fees",
    ],
    canOperate: "Gain supervised experience in the type of system covered by your certificate or licence.",
    certBody: "Ontario Ministry of the Environment, Conservation and Parks (program administrator: OWWCO)",
    regulation: "O. Reg. 128/04 (water) / O. Reg. 129/04 (wastewater)",
    nextStep: "Log one year of qualifying experience in your stream for Class 1.",
    insight: "Choose the exam modules that match the work you plan to do. You can request your OIT certificate or licence when you register for the exam or after you pass.",
  },
  {
    id: "class1",
    label: "Class 1 Operator",
    short: "Class 1",
    experience: ["1 year", "1 an"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Hold the relevant OIT certificate or licence",
      "Document one year of operating experience in that stream",
      "For drinking water, complete the Entry Level Drinking Water Operator Course",
      "Pass the corresponding Class 1 exam with at least 70%",
      "Submit the upgrade application and fee",
    ],
    canOperate: "Work in your certified stream at a Class 1 system or facility.",
    certBody: "Ontario Ministry of the Environment, Conservation and Parks (program administrator: OWWCO)",
    regulation: "O. Reg. 128/04 / O. Reg. 129/04",
    nextStep: "Build toward three years of qualifying operating experience for Class 2.",
    insight: "Keep a record of your operating duties and hours for each stream. OWWCO does not allow substitutions for the Class 1 experience requirement.",
  },
  {
    id: "class2",
    label: "Class 2 Operator",
    short: "Class 2",
    experience: ["3 years", "3 ans"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Hold the relevant Class 1 certificate or licence",
      "Document three years of operating experience or an approved substitution",
      "Pass the corresponding Class 2 exam with at least 70%",
      "Submit the upgrade application and fee",
    ],
    canOperate: "Work on more complex systems in the stream covered by your Class 2 credential.",
    certBody: "Ontario Ministry of the Environment, Conservation and Parks (program administrator: OWWCO)",
    regulation: "O. Reg. 128/04 / O. Reg. 129/04",
    nextStep: "Plan your operator-in-charge experience and education for Class 3.",
    insight: "Ask your manager to verify your operating experience. Continuing education units may count toward part of the experience requirement if approved.",
  },
  {
    id: "class3",
    label: "Class 3 Operator",
    short: "Class 3",
    experience: ["4 years", "4 ans"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Hold the relevant Class 2 certificate or licence",
      "Document four years of operating experience",
      "Document two years as operator-in-charge in a Class 2 or higher system",
      "Show two years of relevant post-secondary education (90 CEUs)",
      "Pass the corresponding Class 3 exam with at least 70%",
      "Submit the upgrade application and fee",
    ],
    canOperate: "Operate Class 3 systems in your certified stream.",
    certBody: "Ontario Ministry of the Environment, Conservation and Parks (program administrator: OWWCO)",
    regulation: "O. Reg. 128/04 / O. Reg. 129/04",
    nextStep: "Document operator-in-charge duties at Class 3 or higher and review Class 4 education requirements.",
    insight: "Record the system class, dates and duties for each operator-in-charge assignment. Ask OWWCO which substitutions for experience or continuing education units (CEUs) may apply to you.",
  },
  {
    id: "class4",
    label: "Class 4 Operator",
    short: "Class 4",
    experience: ["4 years", "4 ans"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Hold the relevant Class 3 certificate or licence",
      "Document four years of operating experience",
      "Document two years as operator-in-charge in a Class 3 or higher system",
      "Show four years of relevant post-secondary education (180 CEUs)",
      "Pass the corresponding Class 4 exam with at least 70%",
      "Submit the upgrade application and fee",
    ],
    canOperate: "Operate Class 4 systems in your certified stream.",
    certBody: "Ontario Ministry of the Environment, Conservation and Parks (program administrator: OWWCO)",
    regulation: "O. Reg. 128/04 / O. Reg. 129/04",
    nextStep: "Explore supervisory roles and the Overall Responsible Operator designation.",
    insight: "Record the system class, dates and duties for each operator-in-charge assignment. Ask OWWCO which substitutions for experience or continuing education units (CEUs) may apply to you.",
  },
  {
    id: "wqa",
    label: "Water Quality Analyst",
    short: "WQA",
    experience: ["Course or testing", "Cours ou analyses"],
    tracks: ["wqa"],
    requirements: [
      "Provide proof of Grade 12 or equivalent",
      "Confirm with OWWCO whether to take approved training or document one year of testing experience",
      "Pass the Water Quality Analyst exam with at least 70%",
      "Apply for the WQA certificate and pay the applicable fee",
    ],
    canOperate: "Test specific drinking water parameters such as chlorine residual, turbidity and pH.",
    certBody: "OWWCO",
    regulation: "O. Reg. 128/04 and O. Reg. 248/03",
    nextStep: "Check which tests the certificate covers before accepting testing duties.",
    insight: "The WQA certificate covers specified operational tests. Laboratory licensing and plant operator credentials have separate requirements.",
  },
];

// ─────────────────────────────────────────────────────────────
// BRITISH COLUMBIA (EOCP)
// ─────────────────────────────────────────────────────────────
const BC_LEVELS: CertLevel[] = [
  {
    id: "oit",
    label: "Operator-in-Training",
    short: "OIT",
    experience: ["3 months or training", "3 mois ou formation"],
    tracks: ["water", "wastewater"],
    requirements: [
      "High school diploma or equivalent",
      "Three months (at least 500 hours) at a Class I or higher facility or 90 hours (9 CEUs) of approved basic training",
      "Pass the EOCP OIT exam",
      "Employment or an offer of employment in BC or Yukon",
    ],
    canOperate: "Entry-level tasks at any class of facility — under supervision only",
    certBody: "EOCP (Environmental Operators Certification Program)",
    regulation: "Drinking Water Protection Act / Environmental Management Act",
    nextStep: "12 months (1,800 hours) experience → Level I exam",
    insight: "Compare the basic training and facility experience options for OIT. EOCP also allows qualified applicants to start at Level I.",
  },
  {
    id: "level1",
    label: "Level I Operator",
    short: "Level I",
    experience: ["1 year", "1 an"],
    tracks: ["water", "wastewater"],
    requirements: [
      "High school diploma or equivalent",
      "12 months (1,800 hours) at a Class I or higher facility",
      "Pass the EOCP Level I exam",
      "Must be employed or have an offer in BC or Yukon",
    ],
    canOperate: "Class I systems in your certified stream",
    certBody: "EOCP",
    regulation: "Drinking Water Protection Act / Environmental Management Act",
    nextStep: "3 years (5,400 hours) experience → Level II exam",
    insight: "Keep a signed log of hours at each facility and separate your duties by discipline.",
  },
  {
    id: "level2",
    label: "Level II Operator",
    short: "Level II",
    experience: ["3 years", "3 ans"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Hold a Level I certificate",
      "3 years (5,400 hours) at a Class I or higher facility",
      "Pass the EOCP Level II exam",
      "Employment or an offer of employment in BC or Yukon",
    ],
    canOperate: "Class II systems in your certified stream",
    certBody: "EOCP",
    regulation: "Drinking Water Protection Act / Environmental Management Act",
    nextStep: "4 years at Class II facility + 2 yr post-secondary + DRC → Level III exam",
    insight: "Check the class of your facility before planning your Level III experience.",
  },
  {
    id: "level3",
    label: "Level III Operator",
    short: "Level III",
    experience: ["4 years", "4 ans"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Hold a Level II certificate",
      "4 years (7,200 hours) at a Class II or higher facility",
      "2 years of post-secondary education or 90 CEUs",
      "2 years (3,000 hours) Direct Responsible Charge at a Class II or higher facility",
      "Pass the EOCP Level III exam",
      "Employment or an offer of employment in BC or Yukon",
    ],
    canOperate: "Class III systems in your certified stream",
    certBody: "EOCP",
    regulation: "Drinking Water Protection Act / Environmental Management Act",
    nextStep: "4 years at Class III facility + 4 yr post-secondary + DRC → Level IV exam",
    insight: "Ask EOCP which operating decisions qualify as Direct Responsible Charge. Record the dates, duties and class of the facility.",
  },
  {
    id: "level4",
    label: "Level IV Operator",
    short: "Level IV",
    experience: ["4 years", "4 ans"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Hold a Level III certificate",
      "4 years (7,200 hours) at a Class III or higher facility",
      "4 years of post-secondary education or 180 CEUs",
      "2 years (3,000 hours) Direct Responsible Charge at a Class III or higher facility",
      "Pass the EOCP Level IV exam",
      "Employment or an offer of employment in BC or Yukon",
    ],
    canOperate: "Class IV systems in your certified stream",
    certBody: "EOCP",
    regulation: "Drinking Water Protection Act / Environmental Management Act",
    nextStep: "Explore supervisory and management roles.",
    insight: "Keep separate records of total operating hours and Direct Responsible Charge hours. EOCP reviews both.",
  },
];

// ─────────────────────────────────────────────────────────────
// ALBERTA (EPA)
// ─────────────────────────────────────────────────────────────
const ALBERTA_LEVELS: CertLevel[] = [
  {
    id: "ss",
    label: "Small Systems Operator",
    short: "Small Sys.",
    experience: ["6 months", "6 mois"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Confirm the facility qualifies for Small Systems certification",
      "Complete 0.6 CEUs of approved Small Systems training",
      "Document six months at an approved or registered small system",
      "Pass the Small Systems certification exam",
    ],
    canOperate: "Small Systems is an optional credential for eligible facilities. You can apply directly for Level I if you qualify.",
    certBody: "Alberta Environment and Protected Areas (EPA)",
    regulation: "Environmental Protection and Enhancement Act (EPEA)",
    nextStep: "For a Level I role, check the training and experience required for your discipline.",
    insight: "Alberta also offers an optional operator-in-training certificate. Check the provincial guidelines to see which starting point fits your facility.",
  },
  {
    id: "level1",
    label: "Level I Operator",
    short: "Level I",
    experience: ["1 year", "1 an"],
    tracks: ["water", "wastewater"],
    requirements: [
      "High school diploma or equivalent",
      "One year at an approved or registered Class I or higher facility",
      "Complete 1.2 CEUs of approved entry-level training or Level I preparation",
      "Pass the Alberta Level I certification exam",
    ],
    canOperate: "Level I classified water and wastewater facilities",
    certBody: "Alberta Environment and Protected Areas (EPA)",
    regulation: "Environmental Protection and Enhancement Act (EPEA)",
    nextStep: "Build toward three years at a Class I or higher facility for Level II.",
    insight: "Check that the provincial program accepts your entry training before you enrol.",
  },
  {
    id: "level2",
    label: "Level II Operator",
    short: "Level II",
    experience: ["3 years", "3 ans"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Hold a Level I certificate",
      "High school diploma or equivalent",
      "Three years at an approved or registered Class I or higher facility",
      "Pass the Alberta Level II certification exam",
    ],
    canOperate: "Level II classified water and wastewater facilities",
    certBody: "Alberta Environment and Protected Areas (EPA)",
    regulation: "Environmental Protection and Enhancement Act (EPEA)",
    nextStep: "Post-secondary education + experience → Level III exam",
    insight: "Alberta lists no additional mandatory training for Level II. Check the restrictions on lagoon-only wastewater treatment experience.",
  },
  {
    id: "level3",
    label: "Level III Operator",
    short: "Level III",
    experience: ["4 years", "4 ans"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Hold a Level II certificate",
      "Grade 12 or equivalent and two years (90 CEUs) of approved post-secondary education",
      "Four years of experience, including two at a Class II or higher facility",
      "Include two years in Direct Responsible Charge (DRC)",
      "Pass the Alberta Level III certification exam",
    ],
    canOperate: "Level III classified water and wastewater facilities",
    certBody: "Alberta Environment and Protected Areas (EPA)",
    regulation: "Environmental Protection and Enhancement Act (EPEA)",
    nextStep: "4-year post-secondary degree or equivalent + experience → Level IV exam",
    insight: "Ask the provincial program to assess your education and any allowable substitutions before applying.",
  },
  {
    id: "level4",
    label: "Level IV Operator",
    short: "Level IV",
    experience: ["5 years", "5 ans"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Hold a Level III certificate",
      "Grade 12 or equivalent and four years (180 CEUs) of approved post-secondary education",
      "Five years of experience, including three at a Class III or higher facility",
      "Include three years in Direct Responsible Charge (DRC), with two at Class II or III and one at Class III or IV",
      "Pass the Alberta Level IV certification exam",
    ],
    canOperate: "Class IV facilities in your certified stream",
    certBody: "Alberta Environment and Protected Areas (EPA)",
    regulation: "Environmental Protection and Enhancement Act (EPEA)",
    nextStep: "Explore management, consulting or regulatory roles.",
    insight: "Confirm which facilities qualify for each part of your Direct Responsible Charge experience. Keep a record of your decisions and responsibilities.",
  },
];

// ─────────────────────────────────────────────────────────────
// SASKATCHEWAN (OCB)
// ─────────────────────────────────────────────────────────────
const SASK_LEVELS: CertLevel[] = [
  {
    id: "oit",
    label: "Operator-in-Training",
    short: "OIT",
    experience: ["Supervised entry", "Sous supervision"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Identify the type of facility where you plan to work",
      "Confirm supervised duties with your employer",
      "Record operating hours and duties for your Class 1 application",
    ],
    canOperate: "Supervised experience toward Class 1 certification.",
    certBody: "Saskatchewan Operator Certification Board (OCB)",
    regulation: "The Waterworks and Sewage Works Regulations",
    nextStep: "Accumulate required hours → Class I exam",
    insight: "The Operator Certification Board starts the progressive exam sequence at Class 1. Small systems have separate exams.",
  },
  {
    id: "class1",
    label: "Class I Operator",
    short: "Class I",
    experience: ["1 year", "1 an"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Grade 12 education",
      "One year of operating experience",
      "Pass the Class 1 exam in your stream",
    ],
    canOperate: "Class I water and wastewater facilities",
    certBody: "Saskatchewan Operator Certification Board (OCB)",
    regulation: "The Waterworks and Sewage Works Regulations",
    nextStep: "Additional experience → Class II exam",
    insight: "The exams are progressive. You can apply for a higher class without holding each lower certificate if you meet the requirements. Check allowable substitutions with the Operator Certification Board.",
  },
  {
    id: "class2",
    label: "Class II Operator",
    short: "Class II",
    experience: ["3 years", "3 ans"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Grade 12 education",
      "Three years of operating experience",
      "Pass the exams in sequence from Class 1 through Class 2",
    ],
    canOperate: "Class II water and wastewater facilities",
    certBody: "Saskatchewan Operator Certification Board (OCB)",
    regulation: "The Waterworks and Sewage Works Regulations",
    nextStep: "Experience + training → Class III exam",
    insight: "The exams are progressive. You can apply for a higher class without holding each lower certificate if you meet the requirements. Check allowable substitutions with the Operator Certification Board.",
  },
  {
    id: "class3",
    label: "Class III Operator",
    short: "Class III",
    experience: ["4 years", "4 ans"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Grade 12 and two years of post-secondary education",
      "Four years of operating experience",
      "For treatment, include two years in Direct Responsible Charge (DRC) or four years in a Class 4 facility",
      "Pass the exams in sequence from Class 1 through Class 3",
    ],
    canOperate: "Class III water and wastewater facilities",
    certBody: "Saskatchewan Operator Certification Board (OCB)",
    regulation: "The Waterworks and Sewage Works Regulations",
    nextStep: "Experience + post-secondary education → Class IV exam",
    insight: "The exams are progressive. You can apply for a higher class without holding each lower certificate if you meet the requirements. Check allowable substitutions with the Operator Certification Board.",
  },
  {
    id: "class4",
    label: "Class IV Operator",
    short: "Class IV",
    experience: ["4 years", "4 ans"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Grade 12 and four years of post-secondary education",
      "Four years of operating experience",
      "For treatment, include two years in Direct Responsible Charge (DRC)",
      "Pass the exams in sequence from Class 1 through Class 4",
    ],
    canOperate: "Class IV water and wastewater facilities",
    certBody: "Saskatchewan Operator Certification Board (OCB)",
    regulation: "The Waterworks and Sewage Works Regulations",
    nextStep: "Explore management, consulting or regulatory roles.",
    insight: "The exams are progressive. You can apply for a higher class without holding each lower certificate if you meet the requirements. Check allowable substitutions with the Operator Certification Board.",
  },
];

// ─────────────────────────────────────────────────────────────
// MANITOBA (Environment and Climate Change)
// ─────────────────────────────────────────────────────────────
const MANITOBA_LEVELS: CertLevel[] = [
  {
    id: "oit",
    label: "Operator-in-Training",
    short: "OIT",
    experience: ["Job or course", "Emploi ou cours"],
    tracks: ["water", "wastewater"],
    requirements: [
      "For the Class 1–4 path, provide proof of Grade 12 or equivalent",
      "Work in a relevant facility or complete an approved water or wastewater operations course",
      "Apply for an operator-in-training certificate in your category",
    ],
    canOperate: "Entry-level tasks at any class of facility — under supervision only",
    certBody: "Manitoba Environment and Climate Change",
    regulation: "Water and Wastewater Facility Operators Regulation (M.R. 77/2003), Schedule B",
    nextStep: "Document one year of qualifying experience for Class 1.",
    insight: "The operator-in-training certificate can be issued before the exam. The small system path has separate education requirements.",
  },
  {
    id: "class1",
    label: "Class 1 Operator",
    short: "Class 1",
    experience: ["1 year", "1 an"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Grade 12 or equivalent",
      "One year of operating experience",
      "Pass the Manitoba Class 1 exam in your category",
      "Apply for your certificate within three years of the exam",
    ],
    canOperate: "Class 1 water and wastewater facilities (small communities)",
    certBody: "Manitoba Environment and Climate Change",
    regulation: "Water and Wastewater Facility Operators Regulation (M.R. 77/2003), Schedule B",
    nextStep: "Build toward three years of qualifying experience for Class 2.",
    insight: "Record your duties separately for each category of certification you plan to pursue.",
  },
  {
    id: "class2",
    label: "Class 2 Operator",
    short: "Class 2",
    experience: ["3 years", "3 ans"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Hold a Class 1 certificate",
      "Three years of operating experience",
      "Pass the Manitoba Class 2 exam in your category",
      "Apply for your certificate within three years of the exam",
    ],
    canOperate: "Class 2 water and wastewater facilities",
    certBody: "Manitoba Environment and Climate Change",
    regulation: "Water and Wastewater Facility Operators Regulation (M.R. 77/2003), Schedule B",
    nextStep: "Plan your Direct Responsible Charge (DRC) duties and post-secondary education for Class 3.",
    insight: "Check the provincial renewal rules for your combination of certificates before choosing continuing education courses.",
  },
  {
    id: "class3",
    label: "Class 3 Operator",
    short: "Class 3",
    experience: ["4 years", "4 ans"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Hold a Class 2 certificate",
      "Four years of experience in a Class 2 or higher facility",
      "Include two years in Direct Responsible Charge (DRC) while holding a Class 2 certificate",
      "Two years of applicable post-secondary education",
      "Pass the Manitoba Class 3 certification exam",
      "Apply for your certificate within three years of the exam",
    ],
    canOperate: "Class 3 water and wastewater facilities",
    certBody: "Manitoba Environment and Climate Change",
    regulation: "Water and Wastewater Facility Operators Regulation (M.R. 77/2003), Schedule B",
    nextStep: "Review Class 4 education and DRC experience requirements.",
    insight: "Review Schedule B of Manitoba’s Water and Wastewater Facility Operators Regulation for permitted education and experience substitutions.",
  },
  {
    id: "class4",
    label: "Class 4 Operator",
    short: "Class 4",
    experience: ["4 years", "4 ans"],
    tracks: ["water", "wastewater"],
    requirements: [
      "Hold a Class 3 certificate",
      "Four years of experience in a Class 3 or higher facility",
      "Include two years in Direct Responsible Charge (DRC) while holding a Class 3 certificate",
      "Two additional years of applicable post-secondary education (four total)",
      "Pass the Manitoba Class 4 certification exam",
      "Apply for your certificate within three years of the exam",
    ],
    canOperate: "Class 4 water and wastewater facilities",
    certBody: "Manitoba Environment and Climate Change",
    regulation: "Water and Wastewater Facility Operators Regulation (M.R. 77/2003), Schedule B",
    nextStep: "Explore roles in management, consulting or regulation.",
    insight: "Review Schedule B of Manitoba’s Water and Wastewater Facility Operators Regulation for permitted education and experience substitutions.",
  },
];

// ─────────────────────────────────────────────────────────────
// PROVINCE REGISTRY
// ─────────────────────────────────────────────────────────────
export const PROVINCES: ProvinceData[] = [
  {
    id: "on",
    certificationUrl: "https://owwco.ca/operators/",
    name: "Ontario",
    abbr: "ON",
    certBody: "Ontario Ministry of the Environment, Conservation and Parks (program administrator: OWWCO)",
    regulation: "O. Reg. 128/04 / O. Reg. 129/04",
    levels: ONTARIO_LEVELS,
    employers: [
      { name: "Ontario Clean Water Agency (OCWA)", type: "Crown", note: "Water and wastewater operations across Ontario" },
      { name: "City of Toronto", type: "Municipal", note: "R.C. Harris & F.J. Horgan plants" },
      { name: "Region of Peel", type: "Regional", note: "Serves Mississauga, Brampton, Caledon" },
      { name: "Veolia Water", type: "Private", note: "Private operation of municipal systems" },
      { name: "Municipalities", type: "Municipal", note: "Hamilton, Ottawa, London, Kitchener, Windsor" },
      { name: "Conservation Authorities", type: "Government", note: "Grand River, Credit Valley, TRCA etc." },
    ],
  },
  {
    id: "bc",
    certificationUrl: "https://eocp.ca/certified-operators/drc-requirements/",
    name: "British Columbia",
    abbr: "BC",
    certBody: "EOCP (Environmental Operators Certification Program)",
    regulation: "Drinking Water Protection Act / Environmental Management Act",
    levels: BC_LEVELS,
    employers: [
      { name: "Metro Vancouver", type: "Regional", note: "Seymour-Capilano filtration" },
      { name: "Capital Regional District (CRD)", type: "Regional", note: "Victoria region water and wastewater" },
      { name: "City of Kelowna", type: "Municipal", note: "Okanagan's largest city" },
      { name: "City of Kamloops", type: "Municipal", note: "Thompson-Nicola region hub" },
      { name: "BC Municipalities", type: "Municipal", note: "Prince George, Nanaimo, Abbotsford, Chilliwack" },
      { name: "First Nations Communities", type: "Indigenous", note: "Community water and wastewater systems" },
    ],
  },
  {
    id: "ab",
    certificationUrl: "https://www.alberta.ca/water-wastewater-operator-certification",
    name: "Alberta",
    abbr: "AB",
    certBody: "Alberta Environment and Protected Areas (EPA)",
    regulation: "Environmental Protection and Enhancement Act (EPEA)",
    levels: ALBERTA_LEVELS,
    employers: [
      { name: "EPCOR Utilities", type: "Utility", note: "Edmonton's water and wastewater utility" },
      { name: "City of Calgary", type: "Municipal", note: "Bearspaw and Glenmore treatment plants" },
      { name: "City of Red Deer", type: "Municipal", note: "Central Alberta's largest city" },
      { name: "City of Lethbridge", type: "Municipal", note: "Southern Alberta hub" },
      { name: "Alberta Municipalities", type: "Municipal", note: "Grande Prairie, Medicine Hat, Fort McMurray" },
      { name: "ATCO / Utilities", type: "Private", note: "Private utility operations across rural Alberta" },
    ],
  },
  {
    id: "sk",
    certificationUrl: "https://saskocb.ca/certification/",
    name: "Saskatchewan",
    abbr: "SK",
    certBody: "Saskatchewan Operator Certification Board (OCB)",
    regulation: "The Waterworks and Sewage Works Regulations",
    levels: SASK_LEVELS,
    employers: [
      { name: "City of Saskatoon", type: "Municipal", note: "Saskatoon Water" },
      { name: "City of Regina", type: "Municipal", note: "Buffalo Pound Water Treatment Plant" },
      { name: "City of Prince Albert", type: "Municipal", note: "Northern Saskatchewan hub" },
      { name: "City of Moose Jaw", type: "Municipal", note: "South-central Saskatchewan" },
      { name: "Saskatchewan Municipalities", type: "Municipal", note: "Swift Current, Yorkton, North Battleford" },
      { name: "SaskWater", type: "Crown", note: "Provincial Crown corporation serving rural communities" },
    ],
  },
  {
    id: "mb",
    certificationUrl: "https://www.gov.mb.ca/sd/waste_management/wastewater/wastewater_certification_program/index.html",
    name: "Manitoba",
    abbr: "MB",
    certBody: "Manitoba Environment and Climate Change",
    regulation: "Water and Wastewater Facility Operators Regulation (M.R. 77/2003), Schedule B",
    levels: MANITOBA_LEVELS,
    employers: [
      { name: "City of Winnipeg", type: "Municipal", note: "Water and Waste Department" },
      { name: "City of Brandon", type: "Municipal", note: "Western Manitoba's largest city" },
      { name: "City of Thompson", type: "Municipal", note: "Northern Manitoba hub" },
      { name: "Manitoba Municipalities", type: "Municipal", note: "Portage la Prairie, Steinbach, Selkirk" },
      { name: "Manitoba Hydro", type: "Crown", note: "Water treatment for hydroelectric operations" },
      { name: "First Nations Communities", type: "Indigenous", note: "Community water and wastewater systems" },
    ],
  },
];
