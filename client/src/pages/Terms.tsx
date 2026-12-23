// Terms of Use Page — Echelon Institute
// Phase 9: Trust, Credibility, and Enterprise Polish
import SiteNav from "@/components/SiteNav";
import { INDIVIDUAL_REFUND_SUMMARY, REFUND_CONTACT_EMAIL, TEAM_REFUND_SUMMARY } from "@shared/refundPolicy";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useSiteLanguage } from "@/lib/siteLanguage";
import TermsFr from "./legal/TermsFr";
import { LegalSection, LEGAL_LOGO_URL as LOGO_URL } from "./legal/LegalSection";

export default function Terms() {
  const { language } = useSiteLanguage();
  const fr = language === "fr";
  usePageMeta({
    title: fr ? "Conditions d'utilisation | Echelon Institute" : "Terms of Use | Echelon Institute",
    description: fr ? "Conditions d'utilisation de la plateforme de préparation aux examens Echelon Institute." : "Terms and conditions for using the Echelon Institute exam preparation platform.",
    keywords: fr ? "conditions d'utilisation, Echelon Institute" : "terms of use, terms and conditions, Echelon Institute",
  });

  return (
    <div className="public-redesign public-redesign-legal" style={{ fontFamily: "'Sora', sans-serif", background: "#F1F5F9", minHeight: "100vh" }}>
      <SiteNav currentPath="/terms" />
      <div className="public-legal-content" style={{ maxWidth: 720, margin: "0 auto", padding: "48px 24px 120px" }}>
        {fr ? <TermsFr /> : <>

        {/* Header */}
        <div className="public-legal-header" style={{ textAlign: "center", marginBottom: 48 }}>
          <img src={LOGO_URL} alt="Echelon Institute" style={{ height: 48, width: "auto", marginBottom: 20 }} />
          <h1 style={{ fontSize: 30, fontWeight: 900, color: "#0F172A", margin: "0 0 10px", letterSpacing: "-0.02em" }}>
            Terms of Use
          </h1>
          <p style={{ fontSize: 14, color: "#5B6B82", margin: 0 }}>Last updated: August 28, 2026</p>
        </div>

        <LegalSection title="1. Acceptance of Terms">
          <p>By accessing or using Echelon Institute ("Echelon", "we", "us"), you agree to be bound by these Terms of Use. If you do not agree, do not use the platform.</p>
        </LegalSection>

        <LegalSection title="2. Description of Service">
          <p>Echelon Institute is an independent exam preparation platform for water and wastewater operators in Canada and the United States. We provide practice questions, mock exams, AI-assisted tutoring, flashcards, and study resources.</p>
          <p><strong>Echelon is not affiliated with or endorsed by MOECP, OWWCO, WPI, EOCP, Quebec's Ministère de l'Emploi et de la Solidarité sociale, or a US state certifying authority.</strong> Ontario certification is administered through the Ontario operator-certification framework; EOCP serves British Columbia and Yukon; Quebec certificates of qualification are issued by the Ministère de l'Emploi et de la Solidarité sociale. Candidates are responsible for confirming current requirements with their own authority.</p>
        </LegalSection>

        <LegalSection title="3. Accounts and Access">
          <ul>
            <li>Access is tied to the email address used at checkout. You are responsible for keeping your email address accurate.</li>
            <li>You may restore access on any device by entering your purchase email on the Account page.</li>
            <li>You may not share, sell, or transfer your access to another person.</li>
            <li>Access lasts for the term shown at checkout. New Teams Flex Course Passes provide six months of access from activation. Existing passes retain their original terms.</li>
          </ul>
        </LegalSection>

        <LegalSection title="4. Acceptable Use">
          <p>You agree not to:</p>
          <ul>
            <li>Reproduce, distribute, or resell any content from Echelon without written permission.</li>
            <li>Use automated tools to scrape, extract, or bulk-download questions or content.</li>
            <li>Attempt to reverse-engineer, bypass, or circumvent access controls.</li>
            <li>Use the AI Tutor to generate content for commercial purposes outside of your own exam preparation.</li>
            <li>Impersonate another user or misrepresent your identity.</li>
          </ul>
        </LegalSection>

        <LegalSection title="5. Intellectual Property">
          <p>All content on Echelon, including questions, explanations, flashcards, study notes, and AI-generated responses, is the property of Echelon Institute or its licensors. You may use the content solely for personal exam preparation. No content may be reproduced or distributed without written permission.</p>
        </LegalSection>

        <LegalSection title="6. Payments and Refunds">
          <p>All payments are processed by Stripe. The checkout page identifies the currency before payment. Taxes may be added where required.</p>
          <p><strong>Individual Exam Pass refunds:</strong> {INDIVIDUAL_REFUND_SUMMARY}</p>
          <p><strong>Teams refunds:</strong> {TEAM_REFUND_SUMMARY}</p>
          <p>To request a refund, email <a href={`mailto:${REFUND_CONTACT_EMAIL}`} style={{ color: "#3B82F6" }}>{REFUND_CONTACT_EMAIL}</a> with your purchase email and Stripe receipt.</p>
          <p>Teams 6-Month subscriptions renew every six months. Annual subscriptions renew yearly. Cancel before the next renewal through team billing in your manager dashboard or your Account page, as applicable. Teams Flex passes are one-time purchases.</p>
        </LegalSection>

        <LegalSection title="7. Disclaimer of Warranties">
          <p>Echelon is provided "as is" without warranties of any kind. We do not guarantee that use of Echelon will result in passing any certification exam. Exam content and formats may change; we strive to keep our question bank current but cannot guarantee it reflects the most recent exam syllabus at all times.</p>
          <p>Training-hours reports show platform-recorded study time. They do not by themselves establish eligibility for on-the-job training or continuing-education credit. The employer, manager/ORO, and applicable regulator remain responsible for deciding whether a signed record meets their requirements.</p>
        </LegalSection>

        <LegalSection title="8. Limitation of Liability">
          <p>To the maximum extent permitted by law, Echelon Institute shall not be liable for any indirect, incidental, special, or consequential damages arising from your use of the platform. Our total liability to you shall not exceed the amount you paid for your current subscription or pass in the 12 months preceding the claim.</p>
        </LegalSection>

        <LegalSection title="9. Governing Law">
          <p>These Terms are governed by the laws of the Province of Ontario, Canada. Any disputes shall be resolved in the courts of Ontario.</p>
        </LegalSection>

        <LegalSection title="10. Changes to These Terms">
          <p>We may update these Terms from time to time. Material changes will be communicated by email to active subscribers. Continued use of Echelon after changes constitutes acceptance of the updated Terms.</p>
        </LegalSection>

        <LegalSection title="11. Contact">
          <p>Questions about these Terms? Email <a href="mailto:abello@echeloninstitute.ca" style={{ color: "#3B82F6" }}>abello@echeloninstitute.ca</a>.</p>
        </LegalSection>
        </>}
      </div>
    </div>
  );
}
