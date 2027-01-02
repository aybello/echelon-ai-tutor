// Privacy & Security Page — Echelon Institute
// Phase 9: Trust, Credibility, and Enterprise Polish
import SiteNav from "@/components/SiteNav";
import { usePageMeta } from "@/hooks/usePageMeta";
import { PrivacyAdsControls } from "@/components/GoogleAdsNotice";
import { useSiteLanguage } from "@/lib/siteLanguage";
import PrivacyFr from "./legal/PrivacyFr";
import { LegalSection, LEGAL_LOGO_URL as LOGO_URL } from "./legal/LegalSection";

export default function Privacy() {
  const { language } = useSiteLanguage();
  const fr = language === "fr";
  usePageMeta({
    title: fr ? "Confidentialité et sécurité | Echelon Institute" : "Privacy & Security | Echelon Institute",
    description: fr ? "Comment Echelon Institute recueille, utilise et protège vos renseignements personnels." : "How Echelon Institute collects, uses, and protects your personal information.",
    keywords: fr ? "politique de confidentialité, sécurité des données, Echelon Institute" : "privacy policy, data security, Echelon Institute",
  });

  return (
    <div className="public-redesign public-redesign-legal" style={{ fontFamily: "'Sora', sans-serif", background: "#F1F5F9", minHeight: "100vh" }}>
      <SiteNav currentPath="/privacy" />
      <div className="public-legal-content" style={{ maxWidth: 720, margin: "0 auto", padding: "48px 24px 120px" }}>
        {fr ? <PrivacyFr /> : <>

        {/* Header */}
        <div className="public-legal-header" style={{ textAlign: "center", marginBottom: 48 }}>
          <img src={LOGO_URL} alt="Echelon Institute" style={{ height: 48, width: "auto", marginBottom: 20 }} />
          <h1 style={{ fontSize: 30, fontWeight: 900, color: "#0F172A", margin: "0 0 10px", letterSpacing: "-0.02em" }}>
            Privacy & Security
          </h1>
          <p style={{ fontSize: 14, color: "#5B6B82", margin: 0 }}>Last updated December 28, 2026</p>
        </div>

        <LegalSection title="1. Who We Are">
          <p>Echelon Institute is an independent exam preparation platform serving water and wastewater operators in Canada and the United States. We are not a certifying authority.</p>
          <p>Privacy contact: <a href="mailto:abello@echeloninstitute.ca?subject=Privacy%20Request" style={{ color: "#3B82F6" }}>abello@echeloninstitute.ca</a>. We respond to access, correction, and complaint requests within a reasonable period.</p>
        </LegalSection>

        <LegalSection title="2. Information We Collect">
          <p>We collect the following information when you use Echelon:</p>
          <ul>
            <li><strong>Email address:</strong> used to identify your account, restore access, and send purchase receipts and study reminders.</li>
            <li><strong>Phone number and callback requests:</strong> collected for purchase-related support, or optionally when you ask us to call about a municipal quote or pilot request. For a requested callback, we retain the number, preferred time, permission notice version and server acceptance time with the inquiry. A phone number does not subscribe you to promotional calls or texts.</li>
            <li><strong>Payment information:</strong> processed entirely by Stripe. Echelon never stores your credit card number, CVV, or full payment details.</li>
            <li><strong>Practice and training activity:</strong> questions answered, accuracy, confidence ratings, bookmarks, activity type, platform-recorded study duration, and session dates. Used to power your study plan, readiness score, and training-hours record.</li>
            <li><strong>Exam date:</strong> if you choose to enter it, used to calculate your countdown and pace recommendations, send study reminders before the exam, and send one or two emails afterwards asking for your result and optional feedback.</li>
            <li><strong>Device, browser, IP, and security-event information:</strong> used to secure accounts, prevent abuse, and diagnose service problems.</li>
          </ul>
        </LegalSection>

        <LegalSection title="3. How We Use Your Information">
          <ul>
            <li>To provide access to the courses you purchased.</li>
            <li>To personalize your study plan, readiness score, and AI tutor responses.</li>
            <li>To send purchase receipts, access restoration links, and study reminders.</li>
            <li>To respond to your inquiry and, only if requested, call about that inquiry.</li>
            <li>To help team managers track operator progress (Teams plan only).</li>
            <li>To detect and prevent fraud and abuse.</li>
          </ul>
          <p>We do not sell your personal information to third parties.</p>
        </LegalSection>

        <LegalSection title="4. Data Storage and Security">
          <ul>
            <li>Information may be processed or stored in Canada, the United States, or another country where a service provider operates. It may therefore be subject to the laws of that jurisdiction.</li>
            <li>Passwords are never stored. We use magic links and OTP codes for authentication.</li>
            <li>All connections are encrypted via HTTPS/TLS.</li>
            <li>Payment processing is handled by Stripe, which is PCI DSS Level 1 certified.</li>
            <li>Access tokens are short-lived and signed with a server-side secret.</li>
          </ul>
        </LegalSection>

        <LegalSection title="5. AI Tutor and Data">
          <p>When you use the AI Tutor, your questions and the AI's responses are stored to provide conversation memory within your session. Session summaries are stored to improve future tutor responses for your account. Your conversations are not used to train public AI models.</p>
        </LegalSection>

        <LegalSection title="6. Teams and Organizational Data">
          <p>If an employer or utility provides your access, authorized managers can see course activation, practice activity, platform-recorded study time, session dates and durations, readiness indicators, weak-topic summaries, exam dates you enter, and exam outcomes recorded in the platform. A manager or ORO may sign an immutable training-record snapshot, which remains available to the operator. Managers do not receive the text of private AI Tutor conversations or individual answer content. Some records may need to be retained for contractual, training-record, security, legal, or aggregate reporting purposes after a deletion request.</p>
        </LegalSection>

        <LegalSection title="6a. Optional community features">
          <div id="community-privacy" style={{ scrollMarginTop: 96 }}>
            <p><strong>Work profile.</strong> You can save your employment status, employer, region, interest in Teams and ambassador choice. We use a code derived from your verified email to link these choices to your account. For training planning, we compare workplace names with active Teams subscriptions and count current individual buyers. The internal employer report hides groups and counts below three. Saving a profile does not contact your employer or give them access to your records. You can skip the question or <a href="/community#employer" style={{ color: "#3B82F6" }}>edit or remove your profile</a>.</p>
            <p><strong>Study crews.</strong> We record coded membership, invitation status, join times and weekly participation. We check your answers to confirm completion. Other members see group size, progress and streaks without names, answers or scores. In small groups, others may infer who participated. Share invitations only with people you trust. You can leave a crew in Community.</p>
            <p><strong>Referral offers.</strong> Where available, we use your verified email, codes, verification attempts, purchase references and payment status to check eligibility, prevent duplicate claims and apply or reverse rewards. Referrers see reward totals without buyer names or email addresses.</p>
            <p><strong>Sharing.</strong> You decide whether to share an invitation, an exam success message or a request for reimbursement or team training. Review the text and any receipt before sharing. Your chosen app and recipients receive the information you send.</p>
          </div>
        </LegalSection>

        <LegalSection title="7. Your Rights">
          <ul>
            <li><strong>Access:</strong> Request a copy of the data we hold about you.</li>
            <li><strong>Correction:</strong> Request correction of inaccurate data.</li>
            <li><strong>Deletion:</strong> Request deletion of your account and associated data.</li>
            <li><strong>Portability:</strong> Download or request an export of your practice and training-hours history.</li>
          </ul>
          <p>To exercise a right or make a privacy complaint, email <a href="mailto:abello@echeloninstitute.ca?subject=Privacy%20Request" style={{ color: "#3B82F6" }}>abello@echeloninstitute.ca</a>. We may need to verify your identity. If you are not satisfied with our response, you may contact the Office of the Privacy Commissioner of Canada or the applicable provincial/state regulator, such as Quebec's Commission d'accès à l'information.</p>
        </LegalSection>

        <LegalSection title="8. Cookies and Analytics Storage">
          <p>Authorized Echelon administrators can review recorded learning activity and successful sign-in dates and methods to support learners and operate the service. New internal sign-in reporting stores a server-derived account ID or one-way verified-email hash, method and timestamp, not passwords, codes, tokens, IP addresses, browsing history or tutor conversation text. It respects existing measurement refusals, Do Not Track and Global Privacy Control. Historical sign-ins may be incomplete; recorded study time is not total time online. This reporting is not sent to advertising or public analytics services.</p>
          <p>When you allow activity measurement, we can match verified course access checks and your first accepted answer to a paid order. This helps our administrators spot access problems. The record contains the order number, course, a one-way email hash, status and time. It does not include the answer itself. Do Not Track and Global Privacy Control disable this measurement.</p>
          <p>We may keep a crew invitation or referral code in your browser tab’s session storage to carry it through sign-in or checkout. If you verify your email for a referral offer, a signed cookie containing your email and the offer code can confirm that verification for up to 30 minutes.</p>
          <p>Echelon uses cookies to maintain your session after signing in. First-party product reporting also stores a persistent pseudonymous browser identifier in local storage; the server hashes this identifier before storing events. Acquisition categories are stored for the browser session. You can clear cookies and local storage from your browser settings; the <a href="/account" style={{ color: "#3B82F6" }}>Account page</a> also provides sign-out controls.</p>
          <p>When activity measurement is allowed, we keep a short code for a recognized Canadian or US Meta ad in your browser tab for the session. A new tagged link replaces the previous attribution. Echelon administrators can compare visits, practice starts, new study plan requests and paid course orders by campaign. We use a one-way email hash for new requests. We include the ad code with individual Stripe checkouts and save it with the paid order. This reporting sends no events to Meta. Do Not Track, Global Privacy Control and measurement refusals disable this attribution.</p>
          <p>Our existing public analytics receives only allowlisted page paths and categories, with dynamic values replaced by route templates. It does not receive query strings, fragments, referrers, personal page titles or arbitrary event fields. Authentication, invitation, claim, activation, purchase-confirmation and private learner pages are excluded from page reporting.</p>
          <p>Google Ads measurement starts automatically on approved public pages and for verified purchases, without an on-page permission prompt. It measures which ads lead to visits and purchases. Our Google consent defaults permit advertising cookies and ad-click attribution in Canada except Quebec, and in the United States. All other regions, including the EEA, UK and Switzerland, and Quebec retain denied advertising-storage and advertising-user-data defaults. Google may send limited cookieless signals in those regions; no cookie permission is inferred from browsing or from this page's measurement switch.</p>
          <p>Google may receive browser, device and network information, including your IP address, and process data outside Canada. Public landing URLs include only approved paths and bounded Google ad-click identifiers. General URL queries, fragments, emails, phones, access tokens and private learner activity are not sent in our measurement payloads. Confirmed-purchase measurement contains the actual amount, payment currency and a one-way order identifier for duplicate prevention, not your Stripe session ID or contact details. We do not enable enhanced conversions, personalized advertising or remarketing audiences.</p>
          <p>You can turn Google measurement off below without affecting study access. Existing refusals and browser Global Privacy Control and Do Not Track opt-out signals are respected; for these browsers our Google tag does not load or send cookieless signals. Turning it off clears its first-party attribution cookies and refreshes the page. Your preference and non-personal duplicate-prevention markers are saved in this browser's local storage. If that privacy preference cannot be read, Google measurement stays off. Google's <a href="https://policies.google.com/privacy" style={{ color: "#3B82F6" }}>Privacy Policy</a> explains its processing.</p>
          <PrivacyAdsControls />
        </LegalSection>

        <LegalSection title="9. Service Providers, Retention, and Transfers">
          <p>We use service providers for payment processing, hosting and database infrastructure, email delivery, analytics, error monitoring, and AI functionality. They may process only the information needed to provide their service under their own contractual and legal obligations.</p>
          <p>Account, purchase, and learning records are retained while an account or institutional relationship is active and afterward only as reasonably needed for access restoration, contractual reporting, security, tax, dispute, and legal obligations. Authentication codes are short-lived. We periodically review records that no longer have a business or legal purpose for deletion or de-identification.</p>
        </LegalSection>

        <LegalSection title="10. Marketing Communications">
          <p>Transactional messages such as receipts, access links, security notices, and service communications are necessary to provide the platform. Promotional messages are sent only where permitted by law and include an unsubscribe method. You can opt out of promotional or study-reminder emails without losing course access.</p>
        </LegalSection>

        <LegalSection title="11. Changes to This Policy">
          <p>We may update this policy from time to time. Material changes will be communicated by email to active subscribers. The "last updated" date at the top of this page reflects the most recent revision.</p>
        </LegalSection>

        <div className="public-legal-contact" style={{ marginTop: 48, padding: "20px 24px", background: "#fff", borderRadius: 12, border: "1px solid #E2E8F0", textAlign: "center" }}>
          <p style={{ color: "#5B6B82", fontSize: 13, margin: "0 0 8px" }}>Questions about privacy or data handling?</p>
          <a href="mailto:abello@echeloninstitute.ca?subject=Privacy%20Question" style={{ color: "#3B82F6", fontWeight: 700, fontSize: 13 }}>Email abello@echeloninstitute.ca →</a>
        </div>
        </>}
      </div>
    </div>
  );
}
