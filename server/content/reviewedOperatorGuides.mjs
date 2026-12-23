// The article, listing excerpt and search summary come from the same editorial record.
// Keep these URLs stable for readers who have bookmarked the original guides.
const alberta = "https://www.alberta.ca/water-wastewater-operator-certification";
const manitoba = "https://www.gov.mb.ca/sd/waste_management/wastewater/wastewater_certification_program/index.html";
const wpi = "https://gowpi.org/services/abc-testing/";
const ontario = "https://owwco.ca/operators/";
const exams = "https://owwco.ca/preparing-for-your-exam/";
const healthCanada = "https://www.canada.ca/en/health-canada/services/publications/healthy-living/guidelines-canadian-drinking-water-quality-guideline-technical-document-enteric-protozoa-giardia-cryptosporidium/page-11-guidelines-canadian-drinking-water-quality-guideline-technical-document-enteric-protozoa-giardia-cryptosporidium.html";
const western = `<h2>Which practice questions should I use?</h2>
<p><a href="${wpi}">Water Professionals International (WPI)</a> provides examination services through ABC Testing. Confirm the stream, level and version on your exam notice before using a WPI outline. A course with the same level number can still cover the wrong stream.</p>`;

function article(slug, title, metaTitle, summary, content) {
  return {
    slug, title, metaTitle, excerpt: summary, metaDescription: summary,
    readingTimeMinutes: Math.max(1, Math.ceil(content.replace(/<[^>]+>/g, " ").trim().split(/\s+/).length / 200)),
    content: `${content.trim()}
<p><small>Sources checked December 22, 2026. Echelon Institute provides independent study material. Confirm current requirements with the certifying authority.</small></p>`,
  };
}

export const reviewedOperatorGuides = [
  article(
    "alberta-water-operator-certification-guide",
    "Water and wastewater operator certification in Alberta",
    "Alberta operator certification | Echelon Institute",
    "Choose the right Alberta operator stream and level, check mandatory training and experience, and match your study plan to the exam you will write.",
    `<h2>Which certificate do you need in Alberta?</h2>
<p>Start with the work you perform. Ask your supervisor for the facility classification and the type of certification your role requires. A water treatment operator and a water distribution operator may work for the same utility and write different exams.</p>
<p>Alberta lists Small Systems and Levels I through IV. The <a href="${alberta}">provincial certification program</a> sets the education, operating experience, training and examination requirements for each level. Check its current guidelines before paying for a course.</p>
<h2>Build your application file</h2>
<ol><li><strong>Education.</strong> Alberta lists Grade 12 as the minimum outside Small Systems. Check the province’s equivalency rules if your education was completed elsewhere.</li>
<li><strong>Training.</strong> Small Systems and Level I have mandatory training requirements. Use the approved course list in Compliance365 to confirm eligibility. Independent exam practice does not fulfil that requirement.</li>
<li><strong>Experience.</strong> Record dates, facility classification, duties and who can verify them. Separate time operating equipment from unrelated work at the same site.</li>
<li><strong>Exam.</strong> Check the application deadline and the exact exam title. Save your confirmation and current study outline together.</li></ol>
${western}
<p>For example, an operator preparing for a distribution exam might practise pressure, storage and main repairs. Someone preparing for treatment would start with process control and filtration. Compare your outline with the <a href="/canada/alberta">Alberta course options</a> or use the <a href="/blog/awwoa-level-1-exam-prep-alberta">Level I study exercise</a>.</p>`
  ),
  article(
    "awwoa-level-1-exam-prep-alberta",
    "How to study for Alberta’s Level I water operator exam",
    "Alberta Level I water exam prep | Echelon Institute",
    "Separate Alberta’s Level I training requirements from exam practice, choose treatment or distribution, and work through a flow conversion.",
    `<h2>Does a preparation course count as mandatory training?</h2>
<p>Check the exact course on Alberta’s approved list in Compliance365. A course title or provider name alone cannot answer this. The <a href="${alberta}">Government of Alberta</a> lists mandatory training for Level I. If you are considering an Alberta Water and Wastewater Operators Association (AWWOA) course, verify the course and edition before enrolling. Echelon’s independent practice does not provide that credit.</p>
<h2>Make a study plan from the exam outline</h2>
<ol><li>Write the stream and level from the booking notice at the top of your study sheet. Open the corresponding criteria linked by Alberta.</li>
<li>Mark each task you can explain without notes. For treatment, trace water from intake through the barriers in your plant. For distribution, trace the route from storage to a customer and identify where pressure can change.</li>
<li>For each weak topic, solve one problem, explain the units, then try a different problem the next day.</li></ol>
<h2>Worked example</h2>
<p>A meter records 18 litres per second for 25 minutes. What volume passed through it?</p>
<p>Convert time first. 25 minutes × 60 seconds per minute gives 1,500 seconds. Multiply by 18 L/s to get 27,000 L, or <strong>27 m³</strong>. The common mistake is multiplying litres per second by minutes without converting.</p>
<p>Now change the flow to 12 L/s and the time to 15 minutes. Your check is 10.8 m³.</p>
${western}
<p><a href="/canada/alberta">Compare Alberta practice streams</a> or <a href="/blog/alberta-water-operator-certification-guide">check the certification steps</a>.</p>`
  ),
  article(
    "manitoba-water-operator-certification-guide",
    "Manitoba operator exams and certification applications",
    "Manitoba water operator exams | Echelon Institute",
    "Follow Manitoba’s exam registration steps, confirm the correct WPI outline and see what to submit after passing your operator exam.",
    `<h2>Does passing the exam give me a Manitoba certificate?</h2>
<p>You still need to apply for certification. The <a href="${manitoba}">Manitoba Water and Wastewater Facility Operator Certification Program</a> publishes separate information for exam registration and operator certification. Use the current form for the step you are taking.</p>
<h2>Before you book</h2>
<ul><li>Confirm the facility type, level and duties with your employer. Treatment and distribution have separate study outlines, as do wastewater treatment and collection.</li>
<li>Read the current exam schedule and registration guidance. Check the deadline, the centre and how to pay the proctor. Manitoba directs applicants to contact the proctor separately about payment.</li>
<li>Keep your confirmation email and verify the date and location before travelling.</li></ul>
<h2>How long is the question set?</h2>
<p>Manitoba describes its updated standardized exams as having 110 questions and a passing requirement of 70. Confirm that your booking uses that version before planning your pace. A shorter study quiz is useful for learning a topic but gives you little information about endurance.</p>
${western}
<h2>After the exam</h2>
<p>Save the result, check the experience requirements for your certificate and submit the applicable provincial application. If you need another attempt, check the current waiting period before choosing a new date.</p>
<p><a href="/canada/manitoba">Review Manitoba practice options</a> and compare them with your exam notice.</p>`
  ),
  article(
    "saskatchewan-water-operator-certification-guide",
    "Saskatchewan operator exams and the OCB application",
    "Saskatchewan operator exams | Echelon Institute",
    "Learn where to book a Saskatchewan water or wastewater exam and what the Operator Certification Board needs for a new certificate or upgrade.",
    `<h2>Who books the exam and who issues the certificate?</h2>
<p>The Saskatchewan Operator Certification Board (OCB) handles certification. Its <a href="https://saskocb.ca/certification-exams/">exam instructions</a> direct candidates to Saskatchewan Polytechnic test centres and suggest checking availability with local colleges. Contact the test centre to arrange a sitting.</p>
<h2>Before exam day</h2>
<ol><li>Confirm the stream and level required for your duties. A wastewater collection operator studying lift stations needs a different outline from a treatment operator studying clarification.</li>
<li>Ask the test centre to confirm the exam title, appointment, identification and permitted materials. Use that title to choose your study material.</li>
<li>Keep your confirmation and ask how you will receive the official result.</li></ol>
<h2>What happens after I pass?</h2>
<p>The OCB says it does not automatically receive your marks or issue a certificate. Submit your application and a copy of your results. The <a href="https://saskocb.ca/certification-procedure/">certification procedure</a> also lists education records, a signed application, details of employment and duties signed by a supervisor, and the current fee.</p>
<p>For an upgrade, assemble a timeline by month and year. If your job spans two facilities, identify the duties at each one so your supervisor can verify the relevant experience.</p>
${western}
<p><a href="/canada/saskatchewan">Explore Saskatchewan practice options</a> once you have confirmed your exam.</p>`
  ),
  article(
    "ontario-class-1-vs-class-2-water-operator-differences",
    "Ontario Class 1 and Class 2 drinking water certificates compared",
    "Ontario Class 1 vs Class 2 water | Echelon Institute",
    "Compare experience, training and exam requirements for Ontario Class 1 and Class 2 drinking water certificates and choose the correct study stream.",
    `<h2>What changes between Class 1 and Class 2?</h2>
<p>For drinking water, OWWCO lists one year of operating experience for Class 1 and three years for Class 2. A facility’s classification describes its operational complexity. Your own certificate identifies the work and class for which you are qualified.</p>
<h2>What can count towards the experience requirement?</h2>
<ul><li><strong>Class 1.</strong> OWWCO lists the Entry-Level Drinking Water Operator Course and one year of operating experience. It allows no experience substitution at this level.</li>
<li><strong>Class 2.</strong> OWWCO lists three years of operating experience and allows eligible continuing education units to substitute for up to half of that requirement. Ask how your records will be assessed before relying on a substitution.</li></ul>
<p>These are experience requirements, not a promise of eligibility. Check the <a href="${ontario}#upgrading">official upgrade requirements</a> for the lower certificate, education, exam and experience documentation you need. An exam result alone does not upgrade a certificate.</p>
<h2>Choose the right stream</h2>
<p>Water Treatment covers processes such as coagulation, clarification and filtration. Water Distribution and Supply includes topics such as storage, mains and pressure. A Class 1 Water Treatment certificate and a Class 1 Water Distribution and Supply certificate refer to different work.</p>
<p><a href="${exams}">OWWCO’s exam guidance</a> identifies Water Professionals International (WPI) standardized exams for these Class 1 to 4 streams. Compare the two current outlines for your stream. Mark each new task and practise explaining what you would check first, what evidence would change your decision and which procedure applies.</p>
<p>For treatment, compare <a href="/courses/class1-water">Class 1</a> with <a href="/courses/class2-water">Class 2</a>. For distribution and supply, compare <a href="/courses/class1-water-dist">Class 1</a> with <a href="/courses/class2-water-dist">Class 2</a>.</p>`
  ),
  article(
    "owwco-wastewater-operator-certification-ontario-guide",
    "How to apply for an Ontario wastewater operator licence",
    "Ontario wastewater licences | Echelon Institute",
    "Choose wastewater treatment or collection, understand the Ontario OIT modules and check the experience and exam requirements for a licence upgrade.",
    `<h2>Do I need wastewater treatment or collection?</h2>
<p>Ontario issues separate wastewater licences for treatment and collection. Confirm which duties your employer needs you to perform. Work with aeration tanks and secondary clarifiers generally points towards treatment. Sewers, maintenance holes and lift stations point towards collection. If you work in both, ask about both licences.</p>
<h2>Applying as an Operator-in-Training</h2>
<p>The <a href="${ontario}#gettingcertificate">Ontario Water Wastewater Certification Office (OWWCO)</a> describes the Grade 12 or equivalent documentation, registration form and fees. Select the modules on the application. The official exam includes 40 general questions plus one to four modules and lasts three hours regardless of the number selected.</p>
<p>For example, someone selecting only Wastewater Treatment writes the general questions and that module. Passing that combination does not establish eligibility for Wastewater Collection. OWWCO reports one combined mark for the exam.</p>
<p><a href="/oit">Compare Echelon’s two practice formats</a> and check your booking before using a mock to plan your time.</p>
<h2>Moving to Class 1 and beyond</h2>
<p>Keep a log of dates, duties, licence status and the facilities where you gained experience. Ask your supervisor to review it before you apply. Check <a href="${ontario}#upgrading">OWWCO’s upgrade requirements</a> for the lower licence, operating experience, education and examination evidence required at your next class.</p>
<p>Ontario uses its own exam content for OIT. For Class 1 to 4 in wastewater treatment and collection, <a href="${exams}">OWWCO identifies standardized exams from Water Professionals International (WPI)</a>. Use the outline for the correct class and stream.</p>
<p>Compare <a href="/courses/class1-ww">Class 1 Wastewater Treatment</a> and <a href="/courses/class1-wastewater-coll">Class 1 Wastewater Collection</a>.</p>`
  ),
  article(
    "water-treatment-chlorination-guide-ontario-operators",
    "Chlorination calculations for Ontario water operator exams",
    "Ontario chlorination practice | Echelon Institute",
    "Practise distinguishing dose, demand and residual in a worked chlorine calculation, then check the units and interpret contact time for an exam.",
    `<h2>What is the difference between dose, demand and residual?</h2>
<p><strong>Dose</strong> is the amount added per unit volume. <strong>Residual</strong> is the amount remaining at a specified time and sampling point. In a simplified exam problem, <strong>demand</strong> is the difference between them. Check whether the problem specifies free or total chlorine and use measurements on the same basis.</p>
<h2>Worked example with units</h2>
<p>A practice question gives a chlorine demand of 1.8 mg/L and a residual of 0.5 mg/L at the stated contact time. The flow is 5,000 m³/day. Find the mass of available chlorine represented by the dose.</p>
<ol><li>Add demand and residual to get 2.3 mg/L.</li><li>Convert the concentration. One cubic metre contains 1,000 litres, so 2.3 mg/L equals 2.3 g/m³.</li><li>Multiply 2.3 g/m³ by 5,000 m³/day. The result is 11,500 g/day, or <strong>11.5 kg/day</strong>.</li></ol>
<p>That is a mass of available chlorine. A product volume would also require information about the chemical strength and units. These values are fictional study inputs. Use your site’s approved procedures and applicable Ontario requirements for operating decisions.</p>
<h2>Why does contact time matter?</h2>
<p>In a CT calculation, C is the specified disinfectant residual and T is the effective contact time. Multiplying mg/L by minutes gives mg·min/L. Check which contact time the question supplies. A nominal tank volume divided by flow may differ from the effective time.</p>
<p><a href="${healthCanada}">Health Canada’s technical tables</a> illustrate how conditions such as temperature and pH affect interpretation. A single CT value cannot stand in for all conditions. Consult <a href="${exams}">OWWCO’s exam resources</a> for the applicable references.</p>
<h2>Check yourself</h2>
<p>If the flow in the example is halved while the concentration stays the same, the mass per day also halves to 5.75 kg/day. For more examples, try the <a href="/blog/ontario-water-operator-exam-math-formulas-cheat-sheet">Ontario operator math guide</a>.</p>`
  ),
];

export function reviewedGuide(slug) {
  const guide = reviewedOperatorGuides.find(article => article.slug === slug);
  if (!guide) throw new Error(`Unknown guide: ${slug}`);
  return guide;
}
