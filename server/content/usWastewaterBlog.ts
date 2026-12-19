/** Independent editorial content. Importing this file never connects to a database. */
function article(input: {
  state: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  sources: [string, string][];
}) {
  const { state, slug, title, excerpt, body, sources } = input;
  const content = `${body}
<aside class="content-governance" data-content-governance>
  <h2>Sources and scope</h2>
  <p>Source check for ${state} on December 19, 2026. Technical review is pending. Echelon provides independent practice. Only the certifying authority can confirm eligibility, exam content and training credit.</p>
  <ul>${sources.map(([label, href]) => `<li><a href="${href}" rel="noopener noreferrer">${label}</a></li>`).join("")}</ul>
</aside>`;
  return {
    slug, title, excerpt, content,
    tags: `Operator Guides,United States,${state},Wastewater,Exam Prep`,
    metaTitle: title,
    metaDescription: excerpt,
    readingTimeMinutes: Math.max(1, Math.ceil(content.replace(/<[^>]+>/g, " ").trim().split(/\s+/).length / 200)),
  };
}

export const usWastewaterArticles = [
  article({
    state: "Nevada",
    slug: "nevada-wastewater-treatment-or-collection",
    title: "Which Nevada wastewater exam fits your work?",
    excerpt: "Compare treatment and collection credentials, check your grade and turn a pump log into a practice problem.",
    body: `
<p>You operate a lift station, clear sewer blockages and sometimes help at the treatment plant. Your supervisor asks you to prepare for Grade 2. Before ordering a manual, ask for the exact credential name. Nevada has two programs that use very similar grade numbers.</p>
<h2>Start with the work on your shift</h2>
<p>The Nevada Division of Environmental Protection distinguishes mandatory wastewater treatment certification from voluntary collection certification. The Nevada Water Environment Association (NWEA) administers the programs. A utility can require a voluntary collection credential for a particular job.</p>
<ul>
  <li><strong>Collection.</strong> If your regular duties involve manholes, gravity sewers, lift stations and force mains, ask whether the job calls for a collection grade. Have your supervisor describe the duties and time spent on each.</li>
  <li><strong>Treatment.</strong> If you run aeration basins, monitor settling and adjust treatment processes, ask for the facility classification and the treatment grade associated with your role. Restricted and full certificates carry different responsibilities.</li>
</ul>
<p>If you rotate between assignments, keep the dates and hours separate. Ask NWEA which experience it will accept before counting the same shift toward two applications.</p>
<h2>Read the first page before studying the third</h2>
<p>Check the program and class printed on the cover. NWEA’s published list includes Treatment II through IV and Collection 1 through 4. Treatment Grade I exists, but the list we checked had no separate Grade I treatment guide. Ask NWEA for that outline if you are starting there.</p>
<p>The linked guides were reprinted in April 2023. Water Professionals International (WPI) also publishes a 2025 series. Confirm which edition applies to your appointment. For example, page 3 of the linked Treatment II guide assigns 30 of 100 scored questions to process monitoring, evaluation and adjustment. Its 12 calculation questions already count toward the 100. Include calculations in your topic sessions.</p>
<h2>Work through a lift station log</h2>
<p>A pump transferred 18,000 US gallons during 45 minutes of operation. What average pumping rate does the log imply?</p>
<p><strong>18,000 gallons ÷ 45 minutes = 400 gallons per minute.</strong> Here the meter measured the volume pumped. If all you knew was how far the wet well level fell, you would also need the well dimensions and the inflow during that interval. Otherwise a running inflow could make the pump seem weaker than it is.</p>
<p>Try recording the given values, the missing information and the unit you expect before doing the arithmetic. Then <a href="/us/states/nevada">compare Nevada study options</a> with the credential named in your application.</p>`,
    sources: [
      ["Nevada Division of Environmental Protection wastewater certification", "https://ndep.nv.gov/water/operator-certification/wastewater"],
      ["NWEA exam guides by program and grade", "https://www.nvwea.org/needtoknow"],
      ["NWEA Treatment II guide, page 3 (PDF)", "https://www.nvwea.org/_files/ugd/317995_2ca89eedc61d417d9f56fc9098c67f44.pdf#page=3"],
      ["NWEA exam application questions", "https://www.nvwea.org/faq-applications"],
    ],
  }),
  article({
    state: "South Carolina",
    slug: "south-carolina-biological-wastewater-exam-study-plan",
    title: "How to pace a South Carolina biological wastewater exam",
    excerpt: "Match your license level to the right outline, then build a timed practice session for biological D or A.",
    body: `
<p>Two operators leave the same plant to take biological wastewater exams. One has three hours and the other has four. Which clock should you use for a practice session? Start with the license level in your approval letter.</p>
<h2>Match the subject before the letter</h2>
<p>South Carolina’s Environmental Certification Board lists Biological Wastewater D with the Class I wastewater treatment guide and Biological Wastewater A with Class IV. The Board scheduled new Water Professionals International (WPI) exams for levels D through A starting August 1, 2025. The general exam page still points readers toward earlier materials, so verify the edition for your appointment.</p>
<p>If your letter says C or B, request the exact class reference from the Board. The two endpoints alone cannot establish which class to use in between. Physical/Chemical Wastewater is a separate track. Voluntary collection certification also follows a different program. Check its current rules with the Water Environment Association of South Carolina.</p>
<h2>Plan a first pass and a review</h2>
<p>The Board lists three hours for D and four for A. Check the time on your appointment confirmation. Echelon’s three-hour practice clock is shorter than the listed A exam.</p>
<p>For a planning exercise, assume 100 scored questions and ten additional unscored items, the maximum extra items shown in the WPI guide. Treat every item as scored because you cannot pick out the trial questions.</p>
<ul>
  <li><strong>Level D.</strong> Reserve 15 minutes for review. That leaves 165 minutes for 110 items, or 90 seconds per item on average.</li>
  <li><strong>Level A.</strong> Reserve 20 minutes for review. That leaves 220 minutes for 110 items, or two minutes per item on average.</li>
</ul>
<p>These are practice budgets. Follow the testing provider’s rules on revisiting questions. When you practice, aim to finish a 22-question block in 33 minutes for D or 44 minutes for A. Give a multistep calculation more time by finishing simpler questions promptly.</p>
<h2>Choose what goes into the block</h2>
<p>The 2025 Class I treatment outline gives 39 of 100 scored items to equipment and 38 to treatment processes. A useful D session could include nine equipment problems, eight process decisions, two laboratory questions and three on safety or administration. Work a calculation into two of those questions. For A, consult the Class IV outline before setting your mix.</p>
<p>After the session, mark every miss as a knowledge gap, misread unit or time problem. Redo one of each without the clock. Then <a href="/us/states/south-carolina?stream=wastewater-treatment">compare the biological treatment study options</a> for your level.</p>`,
    sources: [
      ["Environmental Certification Board examinations and times", "https://llr.sc.gov/env/examinfo.aspx"],
      ["July 2025 Board minutes, page 3 (PDF)", "https://llr.sc.gov/env/Minutes/20260105113047750_Minutes%20-%20July%2024%202025.pdf#page=3"],
      ["WPI 2025 exam criteria", "https://gowpi.org/services/2025-need-to-know-criteria/"],
      ["WPI treatment Class I outline, page 4 (PDF)", "https://gowpi.org/wp-content/uploads/2026/04/WastewaterTreatment-%E2%80%93-Class-1_mh-fin.pdf#page=4"],
    ],
  }),
  article({
    state: "Georgia",
    slug: "georgia-wastewater-operator-exam-classes",
    title: "Why Georgia Class II operators study a Class III guide",
    excerpt: "Decode the numbers on Georgia’s biological wastewater guides and choose the right flow for a daily loading calculation.",
    body: `
<p>You open the Georgia Board’s study link for Biological Wastewater Class II and the PDF says Class III. Did you follow the wrong link? The state’s certificate number and the exam provider’s class number are two different pieces of information. Keep both on the cover of your study notes.</p>
<h2>Match your application to the Board’s link</h2>
<p>For municipal biological treatment, the Georgia Board’s published exam links lead to these guides.</p>
<ul>
  <li><strong>Georgia Biological III</strong> leads to the wastewater treatment Class I guide.</li>
  <li><strong>Georgia Biological II</strong> leads to the wastewater treatment Class III guide.</li>
  <li><strong>Georgia Biological I</strong> leads to the wastewater treatment Class IV guide.</li>
</ul>
<p>Georgia Biological IV has a separate small wastewater system guide. The industrial credential uses its own physical and chemical treatment material. For the Wastewater Collection System Operator credential, the Board links to Collection Class I. The numeral is part of the study guide title.</p>
<p>The three biological treatment PDFs above are April 2023 reprints. Ask the Board which exam edition applies on your date. For example, the linked Class III treatment guide includes 15 calculation questions within 100 scored items. That makes unit selection a useful habit to practice while you confirm the edition.</p>
<h2>Choose the flow that answers the question</h2>
<p>A plant has a permitted flow of 1.0 million gallons per day (MGD). Yesterday it actually treated 0.60 million gallons. A representative flow-weighted composite measured 150 milligrams per liter of influent biochemical oxygen demand. Estimate yesterday’s incoming load in pounds.</p>
<p>Use the measured volume for the day. The US conversion factor 8.34 turns MGD multiplied by milligrams per liter into pounds per day.</p>
<p><strong>0.60 × 150 × 8.34 = 750.6 pounds per day.</strong> Substituting the permit figure gives 1,251 pounds per day. That answers a different question about loading at the permitted flow. Circle the time period and the words “actual” or “permitted” before starting your calculation.</p>
<h2>Separate exam practice from certification</h2>
<p>Check the Board’s training and experience rules for your application. If you plan to test early for Class III or collection, ask which documents the Board needs before admission and which it needs before issuing the credential. Keep your training records and your supervisor’s verification together.</p>
<p>Use the local name on your application when you <a href="/us/states/georgia">choose a Georgia study path</a>. Compare the linked guide with the cover of the one you saved before beginning a timed session.</p>`,
    sources: [
      ["Georgia Board exam guides and frequently asked questions", "https://sos.ga.gov/page/georgia-board-examiners-certification-water-wastewater-treatment-plant-operators-and"],
      ["Georgia certification rules, Chapter 750-3", "https://rules.sos.ga.gov/gac/750-3"],
      ["Georgia application rules, Chapter 750-4", "https://rules.sos.ga.gov/gac/750-4"],
      ["Board-linked treatment Class III guide, page 3 (PDF)", "https://www.gowpi.org/download/1153/?tmstv=1683650140#page=3"],
    ],
  }),
];
