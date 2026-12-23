import { reviewedGuide } from "../content/reviewedOperatorGuides.mjs";
import { ontarioMathGuide } from "../content/ontarioMathGuide.mjs";
/**
 * Blog seed script — inserts 5 SEO-targeted posts for Ontario water/wastewater
 * operator certification.
 *
 * Run: node server/scripts/seedBlog.mjs
 */

import "dotenv/config";
import mysql from "mysql2/promise";

const DB_URL = process.env.DATABASE_URL;
if (!DB_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const conn = await mysql.createConnection(DB_URL);

const posts = [
  {
    slug: "how-to-pass-ontario-oit-water-exam",
    title: "How to Pass the Ontario OIT Water Exam: A Complete Study Guide",
    excerpt:
      "A source-grounded guide to Ontario's modular Operator-in-Training exam, including official study resources, water-treatment topics, calculations, and a practical preparation plan.",
    author: "Echelon Institute",
    tags: "OIT,Ontario,water treatment,exam prep,certification",
    metaTitle: "How to Pass the Ontario OIT Water Exam | Echelon Institute",
    metaDescription:
      "Prepare for Ontario's modular OIT exam with official OWWCO resources, water-treatment topics, calculation practice, and free sample questions.",
    readingTimeMinutes: 8,
    content: `
<h2>What Is the Ontario OIT Water Exam?</h2>
<p>The Operator-in-Training (OIT) exam is the entry point for people pursuing Ontario drinking-water and wastewater operator certification. The Ontario Water Wastewater Certification Office (OWWCO) describes it as a modular exam. A candidate may request one area or any combination of up to four areas: water treatment, water distribution and supply, wastewater treatment, and wastewater collection.</p>
<p>All Ontario operator exams require a mark of 70% to pass. Confirm the modules, registration requirements, current exam format, and permitted reference material for your own sitting directly with <a href="https://owwco.ca/preparing-for-your-exam/">OWWCO</a>; those details can change.</p>

<h2>How to Scope Your Preparation</h2>
<p>Study the area or areas you selected rather than relying on an unofficial percentage split. For the water-treatment area, build competence across treatment processes, disinfection, basic hydraulics, water quality, safety, regulations, and the calculations that connect those subjects. OWWCO recommends its OIT Examination Study Guide and Mathematics for Water and Wastewater Operators guide for this exam.</p>

<h2>Disinfection and CT Calculations</h2>
<p>Disinfection study should include CT calculations (disinfectant residual multiplied by effective contact time), primary versus secondary disinfection, monitoring, and the operational factors that change pathogen inactivation.</p>
<blockquote>
  <p><strong>Key formula:</strong> CT = C (mg/L) × T (minutes). A required CT is not one universal number: it depends on the disinfectant, organism, target log inactivation, temperature, pH, and residual. Use the CT table supplied by the applicable authority instead of memorizing a single value.</p>
</blockquote>
<p>For context, <a href="https://www.canada.ca/en/health-canada/services/publications/healthy-living/guidelines-canadian-drinking-water-quality-guideline-technical-document-enteric-protozoa-giardia-cryptosporidium/page-11-guidelines-canadian-drinking-water-quality-guideline-technical-document-enteric-protozoa-giardia-cryptosporidium.html">Health Canada's free-chlorine table</a> for 3-log Giardia inactivation at 5°C shows values from 97 to 389 mg·min/L across the listed residual and pH conditions. That range demonstrates why a fixed claim such as 0.2 mg·min/L is unsafe. Practise reading the row and column conditions before comparing achieved CT with required CT.</p>

<h2>Math and Calculations: Do Not Skip These</h2>
<p>Calculation practice should include chlorine dosage, flow rates, tank volumes, detention time, and chemical feed rates. OWWCO currently directs candidates to WPI's formula/conversion tables and sample questions. Check the instructions for your specific exam sitting, then practise choosing the right equation, keeping units consistent, and checking whether the result is reasonable.</p>
<p>The most commonly tested formulas include:</p>
<ul>
  <li>Flow rate: Q = A × V (flow = area × velocity)</li>
  <li>Chlorine dosage: Dose (mg/L) = Demand + Residual</li>
  <li>Volume of a cylinder: V = π × r² × h</li>
  <li>Chemical feed rate: Feed (kg/day) = Flow (ML/day) × Dose (mg/L)</li>
  <li>Percent solution: % = (mass of solute / mass of solution) × 100</li>
</ul>

<h2>Regulations: Use Current Official Material</h2>
<p>Know the purpose of Ontario's Safe Drinking Water Act and the operational, sampling, testing, reporting, and corrective-action duties that apply to drinking-water systems. Do not rely on an old study article for a regulatory threshold or deadline. Read the current official material linked by OWWCO and pay attention to the exact system type, sampling location, disinfectant, and circumstance in each question.</p>

<h2>A Realistic Study Plan</h2>
<p>Build a schedule around your exam date and your diagnostic results. Start with the official study guide, practise calculations by hand, and use question explanations to repair weak topics. Take a timed mock only after you have covered the material, then return to the areas where the result shows gaps.</p>
<p>Echelon provides separate Ontario OIT Water and OIT Wastewater preparation experiences with practice questions, explanations, flashcards, process guides, and mock exams. The free preview lets you evaluate the question experience before purchasing. Echelon is an independent exam-preparation provider and is not affiliated with or endorsed by OWWCO or MECP.</p>

<h2>On Exam Day</h2>
<p>Follow the confirmation and candidate instructions issued for your exam date. Verify identification, arrival, calculator, reference-table, timing, and rescheduling rules with the official administrator rather than assuming that an older candidate's experience still applies.</p>
<p>During the exam, read units and qualifiers carefully. If the exam interface permits review, mark a difficult item, continue, and return after completing the questions you can answer confidently.</p>

<h2>After You Pass</h2>
<p>Passing an exam is only one part of certification. OWWCO and MECP determine the current education, experience, training, and application requirements for each certificate or licence. Keep records of your operating experience and training, and confirm the requirements for your next application directly with OWWCO.</p>
    `.trim(),
  },
  {
    ...reviewedGuide("ontario-class-1-vs-class-2-water-operator-differences"),
    author: "Echelon Institute",
    tags: "Class 1,Class 2,Ontario,water operator,certification,career",
  },
  {
    ...reviewedGuide("water-treatment-chlorination-guide-ontario-operators"),
    author: "Echelon Institute",
    tags: "chlorination,disinfection,water treatment,Ontario,OIT,Class 1,Class 2",
  },
  {
    ...reviewedGuide("owwco-wastewater-operator-certification-ontario-guide"),
    author: "Echelon Institute",
    tags: "OWWCO,MECP,wastewater,Ontario,OIT wastewater,Class 1 wastewater,certification",
  },
  ontarioMathGuide,
  {
    slug: "water-operator-salary-canada-by-province-2025",
    title: "Water Operator Salary in Canada by Province (2025)",
    excerpt: "How much do water and wastewater operators earn across Canada? This guide breaks down salary ranges by province and certification level, from OIT to Class 4, using Government of Canada Job Bank data and Water Movement's 2024 municipal salary survey.",
    author: "Echelon Institute",
    tags: "salary,water operator,wastewater operator,Canada,Alberta,Ontario,BC,Saskatchewan,Manitoba,certification,career",
    metaTitle: "Water Operator Salary in Canada by Province (2025) | Echelon Institute",
    metaDescription: "How much do Canadian water operators earn? Compare salaries by province and certification level (OIT to Class 4) using 2025 Job Bank data. Alberta leads on median wages; Ontario tops Class 4 pay.",
    readingTimeMinutes: 12,
    content: `
<h2>Why Water Operator Salaries Vary So Much Across Canada</h2>
<p>Water and wastewater operators are among the most essential workers in any Canadian municipality, yet their compensation varies significantly depending on where they work, what they are certified to operate, and whether they work for a large urban utility or a small rural system. A Class 1 operator in rural Saskatchewan earns a very different wage than a Class 4 operator running a major treatment plant in Toronto or Calgary.</p>
<p>Three factors drive most of the variation: certification level, municipality size, and regional cost of living. Higher certification levels require more experience, more exam passes, and more responsibility, so they command substantially higher pay. Large urban utilities in Ontario, Alberta, and British Columbia tend to pay the most, both because of the complexity of their systems and because they compete with the private sector for skilled operators.</p>
<p>This guide pulls together data from the Government of Canada Job Bank (updated November 2025) and Water Movement's 2024 municipal salary survey to give you the most accurate picture available of what Canadian water operators earn today.</p>

<h2>National Overview: What the Average Canadian Water Operator Earns</h2>
<p>Across all provinces and certification levels, water and wastewater operators in Canada earn between $25.00 and $48.00 per hour, with a national median of $36.06 per hour, according to the Government of Canada Job Bank. That translates to approximately $52,000 to $99,840 annually for full-time positions, with a median annual salary of roughly $75,000.</p>
<p>These figures cover the full range from Operator-in-Training (OIT) positions at smaller systems to senior Class 4 operators at major treatment facilities. The spread is wide because the certification ladder spans five distinct levels, each with its own exam requirements, experience thresholds, and pay bands.</p>

<table>
  <thead>
    <tr><th>Province / Territory</th><th>Low ($/hr)</th><th>Median ($/hr)</th><th>High ($/hr)</th></tr>
  </thead>
  <tbody>
    <tr><td>Alberta</td><td>$28.00</td><td>$41.00</td><td>$49.45</td></tr>
    <tr><td>Ontario</td><td>$27.00</td><td>$38.11</td><td>$52.00</td></tr>
    <tr><td>British Columbia</td><td>$28.80</td><td>$36.80</td><td>$45.07</td></tr>
    <tr><td>Manitoba</td><td>$24.10</td><td>$27.88</td><td>$40.00</td></tr>
    <tr><td>Saskatchewan</td><td>$23.00</td><td>$31.23</td><td>$45.00</td></tr>
    <tr><td>Quebec</td><td>$22.00</td><td>$31.00</td><td>$48.30</td></tr>
    <tr><td>Nova Scotia</td><td>$23.39</td><td>$30.85</td><td>$37.77</td></tr>
    <tr><td>New Brunswick</td><td>$23.39</td><td>$30.29</td><td>$37.43</td></tr>
    <tr><td>Newfoundland &amp; Labrador</td><td>$25.40</td><td>$32.78</td><td>$41.08</td></tr>
    <tr><td>Prince Edward Island</td><td>$23.39</td><td>$30.29</td><td>$37.43</td></tr>
    <tr><td>Northwest Territories</td><td>$23.07</td><td>$34.05</td><td>$49.08</td></tr>
    <tr><td>Nunavut</td><td>$19.75</td><td>$34.80</td><td>$54.00</td></tr>
    <tr><td>Yukon</td><td>$22.83</td><td>$34.17</td><td>$54.89</td></tr>
  </tbody>
</table>
<p><em>Source: Government of Canada Job Bank, November 2025 update.</em></p>

<h2>Salary by Certification Level: The Biggest Driver of Pay</h2>
<p>Your certification class matters more than almost any other factor when it comes to your earning potential. The difference between an Operator-in-Training and a Class 4 operator can be $40,000 to $70,000 per year in the same province. The table below shows typical annual salary ranges by certification level across Canada's major provinces, based on Water Movement's 2024 municipal salary survey.</p>

<table>
  <thead>
    <tr><th>Certification Level</th><th>Alberta</th><th>BC</th><th>Ontario</th><th>Saskatchewan</th><th>Manitoba</th></tr>
  </thead>
  <tbody>
    <tr><td>Operator-in-Training</td><td>$45,000&#8211;$52,000</td><td>$42,000&#8211;$50,000</td><td>$46,500&#8211;$50,000</td><td>$41,000&#8211;$44,000</td><td>$43,500&#8211;$47,000</td></tr>
    <tr><td>Class I</td><td>$55,000&#8211;$65,000</td><td>$52,000&#8211;$60,000</td><td>$53,000&#8211;$63,000</td><td>$46,000&#8211;$53,000</td><td>$50,000&#8211;$58,000</td></tr>
    <tr><td>Class II</td><td>$65,000&#8211;$75,000</td><td>$62,000&#8211;$72,000</td><td>$63,000&#8211;$73,000</td><td>$53,000&#8211;$62,000</td><td>$60,000&#8211;$68,000</td></tr>
    <tr><td>Class III</td><td>$75,000&#8211;$85,000</td><td>$72,000&#8211;$82,000</td><td>$73,000&#8211;$83,000</td><td>$62,000&#8211;$70,000</td><td>$70,000&#8211;$78,000</td></tr>
    <tr><td>Class IV</td><td>$90,000&#8211;$110,000</td><td>$85,000&#8211;$100,000</td><td>$99,000&#8211;$105,000</td><td>$75,000&#8211;$85,000</td><td>$87,000&#8211;$95,000</td></tr>
  </tbody>
</table>
<p><em>Source: Water Movement 2024 Municipal Salary Survey.</em></p>

<h2>Ontario: The Highest Class 4 Pay in the Country</h2>
<p>Ontario stands out for having the highest Class 4 salary ceiling in Canada, with senior operators at large municipal systems earning $99,000 to $105,000 annually. The province's large urban centres, including Toronto, Ottawa, Hamilton, and Mississauga, operate some of the most complex water treatment and distribution systems in the country, and they pay accordingly.</p>
<p>Entry-level operators in Ontario start in the $46,500 to $50,000 range as Operators-in-Training. The path to higher pay runs through the provincial certification ladder: OIT, then Class 1 through Class 4 for both water treatment and water distribution. Wastewater operators follow a parallel ladder under the OWWCO (Ontario Water Wastewater Certification Office) framework.</p>
<p>Ontario operators also benefit from strong union representation in many municipalities, which tends to compress the range at the low end and push median wages above what non-unionized operators in other provinces earn. Overtime is common, particularly at smaller systems where operators cover multiple shifts, and can add $5,000 to $15,000 to annual take-home pay.</p>
<p>If you are working toward your Ontario OIT or Class 1 certification, Echelon Institute's <a href="/blog/how-to-pass-ontario-oit-water-exam">OIT exam prep guide</a> and <a href="/blog/ontario-class-1-vs-class-2-water-operator-differences">Class 1 vs Class 2 breakdown</a> are good places to start.</p>

<h2>Alberta: The Highest Median Wages in Canada</h2>
<p>Alberta consistently leads the country in median hourly wages for water operators, with a Job Bank median of $41.00 per hour, compared to the national median of $36.06. The province's strong oil and gas economy, relatively high cost of living in Calgary and Edmonton, and persistent demand for skilled trades workers all contribute to above-average compensation across the board.</p>
<p>Alberta's certification system is administered by the Alberta Water and Wastewater Operators Association (AWWOA). The province uses a Class I through Class IV system for both water treatment and wastewater treatment, with separate tracks for distribution and collection. Class IV operators at large Alberta utilities regularly earn $90,000 to $110,000 per year, and senior positions at industrial water treatment facilities can exceed that range.</p>
<p>One important note for Alberta operators: the province has a well-documented shortage of certified operators, particularly at Class III and Class IV levels. That shortage gives experienced operators real leverage when negotiating compensation, and it is one reason Alberta wages have outpaced inflation more consistently than in other provinces over the past decade.</p>

<h2>British Columbia: Strong Pay, High Cost of Living</h2>
<p>British Columbia's median wage of $36.80 per hour puts it close to the national average, but the province's high cost of living, particularly in Metro Vancouver and Victoria, means that real purchasing power can be lower than the raw numbers suggest. Class 4 operators in BC earn $85,000 to $100,000 annually, which is competitive in absolute terms but less advantageous relative to housing costs than equivalent salaries in Alberta or Ontario.</p>
<p>BC's certification system is administered by the Environmental Operators Certification Program (EOCP). The province uses a Class I through Class IV system for water treatment, wastewater treatment, water distribution, and wastewater collection. WorkBC's 2025 labour market data shows approximately 1,650 water and waste treatment plant operators employed in the province, with strong projected demand driven by aging infrastructure and population growth in the Lower Mainland.</p>

<h2>Saskatchewan and Manitoba: Solid Pay, Lower Cost of Living</h2>
<p>Saskatchewan and Manitoba offer lower absolute salaries than Alberta, BC, or Ontario, but the lower cost of living in cities like Saskatoon, Regina, Winnipeg, and Brandon means that purchasing power is often comparable. A Class III operator earning $62,000 to $70,000 in Saskatchewan faces very different housing and living costs than a counterpart earning $73,000 to $83,000 in the Greater Toronto Area.</p>
<p>Saskatchewan's median hourly wage of $31.23 reflects a smaller municipal sector and fewer large treatment facilities than the western provinces. Manitoba's median of $27.88 per hour is the lowest among the western provinces, though Winnipeg's large water utility does offer competitive wages for senior operators. Both provinces have active operator associations that publish salary guidance and advocate for competitive compensation.</p>

<h2>Atlantic Canada: Moderate Wages, Strong Job Security</h2>
<p>Nova Scotia, New Brunswick, Prince Edward Island, and Newfoundland and Labrador all fall in the $30 to $33 per hour median range, reflecting smaller municipal systems and a lower overall cost of living than central or western Canada. Class IV operators in Atlantic Canada earn $84,000 to $95,000 annually, which is competitive given regional living costs.</p>
<p>Job security in Atlantic Canada's municipal water sector is generally strong. Turnover is lower than in Alberta or BC, and many operators spend their entire careers with a single municipality. The trade-off is fewer opportunities for rapid advancement and less leverage when negotiating salary increases outside of collective bargaining cycles.</p>

<h2>The Territories: Highest Pay, Hardest Conditions</h2>
<p>Nunavut, the Northwest Territories, and Yukon offer the highest ceiling wages in the country, with Class IV operators earning $95,000 to $120,000 annually. These wages reflect the genuine difficulty of working in remote northern communities, where operators often manage multiple small systems, work in extreme weather conditions, and have limited access to technical support.</p>
<p>The Job Bank data shows Nunavut's high end at $54.00 per hour and Yukon at $54.89 per hour, the highest in Canada. However, these positions are not for everyone. The isolation, climate, and operational challenges mean that territorial postings suit operators who are experienced, self-sufficient, and comfortable with remote work.</p>

<h2>What Else Affects Your Salary as a Water Operator?</h2>
<p>Certification level and province are the two biggest variables, but several other factors can meaningfully affect your take-home pay.</p>
<p><strong>Municipality size:</strong> Large utilities operating Class IV systems pay significantly more than small rural systems operating Class I or Class II facilities. A Class II operator at a major urban utility may earn more than a Class III operator at a small rural system.</p>
<p><strong>Union membership:</strong> Many municipal water operators in Canada are unionized, typically through CUPE (Canadian Union of Public Employees) or OPSEU in Ontario. Unionized positions tend to have higher base wages, defined benefit pensions, and better benefits packages than non-unionized roles.</p>
<p><strong>Overtime and shift premiums:</strong> Water treatment is a 24/7 operation. Shift differentials for evenings, nights, and weekends, combined with overtime pay, can add $5,000 to $20,000 to annual earnings depending on the system and collective agreement.</p>
<p><strong>Dual certification:</strong> Operators who hold certifications in both water treatment and wastewater treatment, or in both treatment and distribution, are more valuable to smaller municipalities that need staff to cover multiple systems. Dual-certified operators typically earn 5% to 15% more than single-certified counterparts at the same class level.</p>
<p><strong>Experience:</strong> Within each certification class, wages typically increase with years of experience. Most collective agreements include annual step increases that reward tenure, and senior operators with 10 or more years of experience often earn at the top of their class band.</p>

<h2>The Operator Shortage: What It Means for Your Earning Power</h2>
<p>Canada is facing a well-documented shortage of certified water and wastewater operators, driven by a wave of retirements among operators who entered the field in the 1980s and 1990s. The shortage is most acute at Class III and Class IV levels, where the combination of experience requirements and exam difficulty limits the pipeline of new candidates.</p>
<p>For operators currently working through the certification ladder, this shortage is genuinely good news. Municipalities that cannot find qualified Class III or Class IV operators are increasingly willing to offer signing bonuses, accelerated step increases, and relocation packages to attract experienced candidates. The leverage is real, and it is likely to persist for at least the next decade as the retirement wave continues.</p>
<p>If you are an OIT or Class I operator, the best thing you can do for your long-term earning potential is to move up the certification ladder as quickly as your experience requirements allow. Each class upgrade typically translates to a $5,000 to $15,000 annual pay increase, and the cumulative effect over a career is substantial.</p>

<h2>How to Increase Your Salary as a Water Operator</h2>
<p>The most direct path to higher pay is moving up the certification ladder. Every class upgrade requires passing a provincial exam, accumulating supervised operating experience, and in some provinces completing approved training hours. The exam is the gating factor for most operators, and thorough preparation is the most reliable way to pass on the first attempt.</p>
<p>Echelon Institute offers practice question banks for every major Canadian water and wastewater certification, including Ontario OIT, Class 1 through Class 4 water and wastewater, EOCP (BC), AWWOA (Alberta), and Saskatchewan SLWA exams. The first 15 questions on every course are free with no account required. Operators who practice consistently, focusing on their weak modules, pass at significantly higher rates than those who rely on course notes alone.</p>
<p>Beyond certification, consider whether your current employer offers tuition reimbursement or study leave for certification preparation. Many municipalities do, and taking advantage of those programs reduces the personal cost of advancing your credentials.</p>

<h2>Summary: Where to Earn the Most as a Canadian Water Operator</h2>
<p>If maximizing salary is your primary goal, Alberta offers the highest median wages in the country, while Ontario offers the highest Class 4 ceiling. The territories offer the highest absolute pay but come with significant lifestyle trade-offs. British Columbia pays well but the cost of living in major centres offsets much of the advantage.</p>
<p>Regardless of province, the single most impactful thing you can do for your earning potential is to advance your certification. The gap between an OIT and a Class IV operator is $40,000 to $70,000 per year in most provinces. That gap compounds over a career into a difference of hundreds of thousands of dollars in lifetime earnings.</p>
<p>Ready to move up the certification ladder? <a href="/quiz">Try Echelon Institute's free practice questions</a> for your province and certification level, and see exactly where you stand before your next exam.</p>
    `.trim(),
  },
];

// Insert posts
let inserted = 0;
for (const post of posts) {
  try {
    await conn.execute(
      `INSERT INTO blog_posts (slug, title, excerpt, content, author, tags, metaTitle, metaDescription, readingTimeMinutes, published, publishedAt, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW(), NOW(), NOW())
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         excerpt = VALUES(excerpt),
         content = VALUES(content),
         author = VALUES(author),
         tags = VALUES(tags),
         metaTitle = VALUES(metaTitle),
         metaDescription = VALUES(metaDescription),
         readingTimeMinutes = VALUES(readingTimeMinutes),
         updatedAt = NOW()`,
      [
        post.slug,
        post.title,
        post.excerpt,
        post.content,
        post.author,
        post.tags,
        post.metaTitle,
        post.metaDescription,
        post.readingTimeMinutes,
      ]
    );
    console.log(`✓ ${post.slug}`);
    inserted++;
  } catch (err) {
    console.error(`✗ ${post.slug}:`, err.message);
  }
}

console.log(`\nDone. ${inserted}/${posts.length} posts seeded.`);
await conn.end();
