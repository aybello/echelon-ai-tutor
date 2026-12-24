import { usJournalSlugs } from "./usJournalSlugs";
import { journalArticle } from "./journalArticle";

// These are original public reading notes. Practice prompts are illustrative,
// separate from the question banks and the private editorial review queue.
export const usJournal = [
  journalArticle({
    slug: usJournalSlugs.texas,
    title: "Which Texas wastewater exam fits the job?",
    excerpt: "Two openings say “wastewater operator.” Follow the work from a lift station to a treatment plant to find the right TCEQ study outline.",
    tags: "Exam prep, Texas, TX, TCEQ, Wastewater, Treatment, Collection, Class D, Class I",
    publishedAt: "2026-12-24",
    body: `
<p>A utility posts two trainee positions. One crew spends much of the week investigating sewer backups and checking lift stations. The other covers headworks, clarifiers and plant records. Both jobs involve pumps. A practice set about pumps could look reassuringly familiar even if you picked the wrong exam.</p>
<h2>Start with the letters and numerals</h2>
<p>The Texas Commission on Environmental Quality (TCEQ) publishes separate wastewater outlines. The treatment plant series uses D, C, B and A. The collection system series uses I, II and III. Class I and Class D point to different sets of tasks. You cannot convert one into the other by comparing their positions on a list.</p>
<p>Copy the exact license title from the posting, including the class. Look for separate lines about what you must hold on your first day and what you can earn after hire. If a posting lists alternatives, ask the utility which credential it expects for the crew you would join.</p>
<h2>Try a two-minute job description audit</h2>
<ul>
<li><strong>“Inspect manholes, respond to overflows and maintain sewer mains.”</strong> Start in the collection section of the TCEQ guide. Trace the path from a service connection to the plant and identify where a restriction could affect more than one customer.</li>
<li><strong>“Monitor settling, log plant flows and assist with effluent sampling.”</strong> Open the treatment section. Sketch what comes before and after the sampling point. Which measurements describe the incoming load and which describe the treated discharge?</li>
<li><strong>“Maintain pumps and complete daily logs.”</strong> There is too little information here. Ask where those pumps move wastewater and which facility or system the operator covers.</li>
</ul>
<h2>Check the booking before starting a mock</h2>
<p>Match your application or approval to the heading on the official outline and to the name on your test appointment. Check the testing center’s instructions separately. A center may list several wastewater exams on the same page. Its list tells you what it offers, while TCEQ determines your eligibility.</p>
<p>Save the outline for your class and write down three duties you have never performed. Use those for your first practice session. You can then <a href="/us/states/texas">explore the Texas study options</a> with the license title in hand.</p>`,
    sources: [
      ["TCEQ wastewater exam topics by license and class", "https://www.tceq.texas.gov/licensing/licenses/wastewaterntk.html"],
      ["TCEQ computer-based testing information", "https://www.tceq.texas.gov/licensing/exams/cbt_occ_lic.html"],
    ],
  }),
  journalArticle({
    slug: usJournalSlugs.flow,
    title: "California treatment math for a pump that runs 16 hours",
    excerpt: "A 500 gpm pump moves 0.72 MGD at a continuous rate. How much water actually reaches storage during a shorter run?",
    tags: "Operator math, California, CA, T1, T2, T3, T4, Water treatment, gpm, MGD",
    publishedAt: "2026-12-24",
    body: `
<p>Two people read the same pump log. One reports 720,000 gallons per day. The other reports 480,000 gallons delivered yesterday. Both figures can be correct. The phrase to underline in a calculation question is the one that tells you <strong>how long the pump ran</strong>.</p>
<p>California’s drinking water treatment outline lists flow calculations and unit conversions across grades T1 through T4. Try this original exercise with a constant flow, no other pumps and no losses.</p>
<h2>First convert the running rate</h2>
<p>The meter reads 500 US gallons per minute (gpm) while the pump is on. There are 60 minutes in an hour and 24 hours in a day. Multiply 500 by 60 and then by 24 to get 720,000 gallons per day. Divide by 1,000,000 to express the rate as <strong>0.72 million gallons per day (MGD)</strong>.</p>
<p>This is what the pump could deliver in 24 continuous hours at that rate. You have converted units without consulting the run log yet.</p>
<h2>Now calculate yesterday’s delivery</h2>
<p>The log shows eight hours on the morning shift and eight hours on the evening shift. The remaining eight hours were idle.</p>
<ul>
<li>Running time = 16 hours × 60 minutes per hour = 960 minutes.</li>
<li>Volume delivered = 500 gallons per minute × 960 minutes = <strong>480,000 gallons</strong>.</li>
<li>Average flow over the full 24-hour day = 0.48 MGD, or about 333 gpm.</li>
</ul>
<p>Check the ratio before you reach for the answer choices. Sixteen hours is two-thirds of a day. Two-thirds of 0.72 is 0.48. If you get the larger number for actual delivery, you probably counted the idle shift.</p>
<h2>Change just one detail</h2>
<p>Suppose the same pump must deliver 600,000 gallons. Divide 600,000 gallons by 500 gallons per minute. The gallons cancel, leaving 1,200 minutes, or 20 hours. That is four extra hours compared with yesterday. In a real log with varying flow, use metered totals or add up the volumes for each interval.</p>
<p>For your next <a href="/us/states/california">California study session</a>, label each answer as a rate, a volume or a time before doing the arithmetic.</p>`,
    sources: [["California State Water Resources Control Board, drinking water treatment exam knowledge by grade (PDF)", "https://www.waterboards.ca.gov/drinking_water/certlic/occupations/documents/opcert/2016/treat_range_of_know.pdf"]],
  }),
  journalArticle({
    slug: usJournalSlugs.careers,
    title: "How to read your first US operator job posting",
    excerpt: "Separate day-one requirements from licenses you can earn after hire, then turn shift language into questions for the utility.",
    tags: "Careers, Jobs, Trainee, Entry level, Water, Wastewater, License",
    publishedAt: "2026-12-24",
    body: `
<p>You find a water operator job close to home. The title says “trainee,” the duties mention sampling and pumps, and halfway down the page there is a licensing requirement. Before you close the tab, find the verb attached to that requirement.</p>
<p>The US Bureau of Labor Statistics describes an occupation where many operators learn on the job and licensing rules vary by state. The employer’s exact wording matters. A job title alone cannot tell you whether this opening accepts an unlicensed applicant.</p>
<h2>Make three columns</h2>
<p>Take this invented posting as a reading exercise. “High school diploma or equivalent required. Valid driver’s license at appointment. Obtain the required state wastewater credential within 12 months of hire. Rotating shifts, including weekends. Experience with mechanical equipment preferred.”</p>
<ul>
<li><strong>Before starting.</strong> Gather evidence for the education and driver’s license requirements. Check whether the employer asks for copies with the application or at appointment.</li>
<li><strong>After hire.</strong> Circle the 12-month deadline. Ask for the exact credential, the class and when supervised experience can begin. That deadline belongs to this example. Each employer sets its own terms within state rules.</li>
<li><strong>Preferred.</strong> Give a concrete example of working with equipment. A maintenance log, a pre-use check or a documented handoff is more informative than calling yourself mechanically inclined.</li>
</ul>
<h2>Ask what a rotation looks like</h2>
<p>A plant may run every hour of the year. “Rotating” might mean switching between days and nights, covering weekends on a cycle, or joining an on-call roster. Ask for a sample four-week schedule, the usual notice for changes and any required response time. A commute that works for a scheduled shift may be too long for a callout.</p>
<h2>Write one useful application line</h2>
<p>Instead of “familiar with recordkeeping,” try describing the work. “I recorded equipment readings at shift change, flagged differences from the previous shift and passed unresolved items to the lead.” Use your own experience and identify any work you did under supervision. Never claim a license you are still pursuing.</p>
<p><a href="/us/jobs">Browse US operator jobs</a> and check the original employer posting for the closing date, time zone and application instructions. Once you know the license title, <a href="/us/states">find your state</a> and confirm the pathway with its certification authority.</p>`,
    sources: [["US Bureau of Labor Statistics, water and wastewater treatment plant and system operators", "https://www.bls.gov/ooh/production/water-and-wastewater-treatment-plant-and-system-operators.htm"]],
  }),
  journalArticle({
    slug: usJournalSlugs.illinois,
    title: "A week of practice for Illinois Class 4 wastewater",
    excerpt: "Use Illinois EPA’s topic table to decide where to spend five short study sessions, then adjust the plan using your own mistakes.",
    tags: "Exam prep, Illinois, IL, Class 4, Wastewater, Lagoons, Municipal",
    publishedAt: "2026-12-24",
    body: `
<p>A colleague studying for Illinois Class 1 hands you a thick stack of activated sludge notes. You are preparing for Class 4. How much of this week should go to that stack?</p>
<p>Open the Illinois EPA wastewater operator certification guide and look at the table for municipal and domestic exams. Class 4 is the entry end of this particular series. The table shows about 15 lagoon questions and four activated sludge questions for Class 4. Move to Class 1 and the figures change to two and 18. The agency cautions that the exact mix can vary.</p>
<h2>Build a five-session plan</h2>
<p>Try this with 30 minutes per session. Use the guide as a map of the material. Your practice results will tell you which topics need extra time.</p>
<ul>
<li><strong>Monday.</strong> Attempt 15 mixed questions. For each guess, write down the missing fact or step, even if you got the answer right.</li>
<li><strong>Tuesday.</strong> Draw a lagoon system from inlet to outlet. Describe where solids settle, how oxygen enters and what you would expect to change between daylight and night. Check your explanation against your course material.</li>
<li><strong>Wednesday.</strong> Practice flow, volume and time calculations. The table allows roughly ten math questions at each municipal class. Cover the answer choices until you have written the units.</li>
<li><strong>Thursday.</strong> Take ten minutes for the activated sludge notes. Use the remaining time for a weaker area from Monday, such as disinfection, laboratory work or general information.</li>
<li><strong>Friday.</strong> Try a fresh mixed set. Compare the reasons for your errors with Monday’s list. Pick the most persistent one for your next session.</li>
</ul>
<h2>Let missed questions change the plan</h2>
<p>Suppose you get six of six lagoon questions right and miss three of four math questions. Review each calculation before scheduling another lagoon session. If all three misses came from mixing minutes with hours, a short conversion drill may recover more ground than another full mock.</p>
<p>Check your application before using this plan. Illinois also lists a separate collection systems exam and industrial credentials. Their study outlines differ. <a href="/us/states/illinois">Find Illinois preparation options</a> and keep the current agency guide beside your practice results.</p>`,
    sources: [["Illinois EPA, Wastewater Operator Certification Guide, municipal exam table on page 16 (PDF)", "https://epa.illinois.gov/content/dam/soi/en/web/epa/topics/water-quality/wastewater-operator-certification/documents/wastewater-operator-certification-guide-11012024.pdf"]],
  }),
  journalArticle({
    slug: usJournalSlugs.oral,
    title: "Rehearsing for California’s T5 oral exam",
    excerpt: "Practice explaining decisions to a panel in the time available. A shift handoff exercise helps you hear what your answer leaves out.",
    tags: "Exam prep, California, CA, T5, Grade 5, Water treatment, Oral exam",
    publishedAt: "2026-12-24",
    body: `
<p>When an experienced operator explains a decision to a familiar coworker, “I’d call the usual people” can sound perfectly clear. An interview panel has no way to know who those people are, what you would tell them or how you would know they had acted.</p>
<p>California’s State Water Board describes a 30-minute oral exam for drinking water treatment Grade 5. There are six questions. Two address regulations, two deal with utility management and emergencies, and two cover operations. Practice speaking from the position of the chief operator, including situations outside the plant where you normally work.</p>
<h2>Try an original handoff exercise</h2>
<p>Imagine a crew change during an unresolved instrument discrepancy. The outgoing log says “checked and reported.” The incoming lead cannot tell which reading was checked, how it was checked or who received the report. Explain how you would organize the next briefing.</p>
<p>Give your first answer aloud. Then listen for three things.</p>
<ul>
<li><strong>The uncertainty.</strong> Did you distinguish the observation from a conclusion about water quality? Name the information you would need before drawing that conclusion.</li>
<li><strong>The people.</strong> Who owns the follow-up? Who checks worker and public safety, operating coverage, applicable reporting obligations and communication with the public?</li>
<li><strong>The record.</strong> What should the incoming crew be able to read back? Include times, who was reached, outstanding actions and when the team will reassess.</li>
</ul>
<p>For example, replace “I’d document everything” with “I’d ask the incoming lead to read back the two readings, their times, the verification still pending and the person assigned to report the result.” This is a communication drill. Actual incidents require the utility’s procedures and current regulatory requirements.</p>
<h2>Run a second round with a timer</h2>
<p>Six equal turns would average five minutes each. Use that as a rehearsal pace, allowing room to listen and clarify. Ask a partner to flag any shorthand that only your crew would understand. Repeat using a different source water or a staffing constraint.</p>
<p>Use public guidance and your own invented situations. The Board treats actual exam questions as confidential. <a href="/us/states/california">Review California study options</a> and keep spoken rehearsal on your calendar.</p>`,
    sources: [["California State Water Resources Control Board, Preparing for the Water Treatment Grade 5 Exam (PDF)", "https://www.waterboards.ca.gov/drinking_water/certlic/occupations/documents/2026/t5-exam-description.pdf"]],
  }),
  journalArticle({
    slug: usJournalSlugs.wpi,
    title: "How to read a WPI water treatment exam outline",
    excerpt: "Turn a Class I topic table into a 20-question practice set and see how calculation questions fit inside the subject totals.",
    tags: "Exam prep, WPI, Water treatment, Class I, Class 1, Need to Know, ABC",
    publishedAt: "2026-12-24",
    body: `
<p>When an exam outline has one column for subject areas and another for calculations, it is tempting to add them together. Doing that can leave you planning for more questions than the outline describes.</p>
<p>First check which exam your state uses for your credential and grade. Water Professionals International (WPI) publishes several sets of Need-to-Know Criteria. Here we use the <strong>2025 Water Treatment Operator Class I</strong> document. If your state specifies another edition, a state-written exam or a different discipline, use the corresponding outline instead.</p>
<h2>Scale the table to one short practice set</h2>
<p>The Class I outline divides 100 scored items among five areas. To sample the mix in 20 questions, divide each subject count by five. Round the results while keeping your total at 20.</p>
<ul>
<li>Treatment process, 31 items. Choose six practice questions.</li>
<li>Laboratory analysis, 16 items. Choose three.</li>
<li>Equipment operation and maintenance, 26 items. Choose five.</li>
<li>Source water characteristics, 15 items. Choose three.</li>
<li>Security, safety and administrative procedures, 12 items. Choose three to bring the set to 20.</li>
</ul>
<p>This is a convenient sample. Next time, give the spare question to another area. If you are studying with a partner, each of you can select questions for the other using the same five headings.</p>
<h2>Count a calculation once</h2>
<p>The outline identifies ten calculation questions within the scored total. For a practice set of 20, work two calculations into the subjects you already picked. A flow conversion can take one of the equipment slots. You still have 20 questions when you finish.</p>
<p>WPI also describes up to ten extra, unidentified pretest questions. Their number can vary. Give every item your full attention and check the time and appointment instructions for your own exam before trying a timed mock.</p>
<h2>Read the verbs after you score</h2>
<p>Knowing what an instrument measures and interpreting an unexpected reading are different skills. When you miss an item, write down the action the question asked you to perform. Then choose a second question that asks for that same action using different numbers or equipment.</p>
<p><a href="/us/states">Choose your state</a> to start matching your practice to the right credential.</p>`,
    sources: [
      ["WPI, 2025 Need-to-Know Criteria by discipline and class", "https://gowpi.org/services/2025-need-to-know-criteria/"],
      ["WPI, Water Treatment Operator Class I outline (PDF)", "https://gowpi.org/wp-content/uploads/2026/04/Water-Treatment-Class-1_mh-fin.pdf"],
    ],
  }),
];

export function usJournalArticle(slug: string) {
  return usJournal.find(post => post.slug === slug);
}
