import "@/components/academy/examHistoryGuard";
import { hostnameFromAuthority, siteForHostname } from "@shared/sitePolicy";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch, Redirect, useLocation, useSearch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import RouteLandmark from "./components/RouteLandmark";
import SkipLink from "./components/SkipLink";
import { ThemeProvider } from "./contexts/ThemeContext";
import { SiteLanguageProvider, tr } from "@/lib/siteLanguage";
import { PhoneGate } from "./components/PhoneCollectionModal";
import MarketingPageViewTracker from "./components/MarketingPageViewTracker";
import GoogleAdsMeasurement from "./components/GoogleAdsNotice";
import { lazy, Suspense, useLayoutEffect } from "react";
import { isNovaScotiaCourseSurface, isNovaScotiaPathSupported } from "@shared/novaScotiaPreparation";
import { studyRouteJurisdiction } from "@/lib/checkoutJurisdiction";
import { ReferralOffer } from "@/components/adoption/ReferralOffer";
import { useProvince } from "@/hooks/useProvince";
import Landing from "./pages/Landing";
import { practiceCourseAt, QuestionOutline } from "./components/QuestionOutline";

// ── Lazy-loaded pages (code splitting) ───────────────────────────────────────
// Secondary pages load only when visited. The landing page stays eager so a
// first-time visitor does not wait through a second route-level loading state.

// Secondary core pages remain lazy-loaded to keep the first route focused.
const Home = lazy(() => import("./pages/Home"));
const Guides = lazy(() => import("./pages/Guides"));

// Tool pages
const ProcessLab = lazy(() => import("./pages/ProcessLab"));
const Process = lazy(() => import("./pages/Process"));
const Wastewater = lazy(() => import("./pages/Wastewater"));
const PlantTourWatch = lazy(() => import("./pages/PlantTourWatch"));
const PlantTours = lazy(() => import("./pages/PlantTours"));
const CareerMap = lazy(() => import("./pages/CareerMap"));
const PumpingSystems = lazy(() => import("./pages/PumpingSystems"));
const ProcessControl = lazy(() => import("./pages/ProcessControl"));
const ChemCalc = lazy(() => import("./pages/ChemCalc"));
const MathPractice = lazy(() => import("./pages/MathPractice"));
const Lab = lazy(() => import("./pages/Lab"));
const EquipmentLab = lazy(() => import("./pages/EquipmentLab"));
const EquipmentDetailRoute = lazy(() => import("./pages/EquipmentDetailRoute"));
const IncidentCommand = lazy(() => import("./pages/IncidentCommand"));
const Formulas = lazy(() => import("./pages/Formulas"));
const About = lazy(() => import("./pages/About"));
const Changelog = lazy(() => import("./pages/Changelog"));
const Partnerships = lazy(() => import("./pages/Partnerships"));
const MunicipalSolutions = lazy(() => import("./pages/MunicipalSolutions"));
const NotFound = lazy(() => import("./pages/NotFound"));
const PreviewMode = lazy(() => import("./pages/PreviewMode"));
const WaterDistributionGuide = lazy(() => import("./pages/WaterDistribution"));
const WastewaterCollectionGuide = lazy(() => import("./pages/WastewaterCollection"));

// Admin / account
const Admin = lazy(() => import("./pages/Admin"));
const OperatorCommunity = lazy(() => import("./pages/OperatorCommunity"));
const CrewChallenge = lazy(() => import("./pages/CrewChallenge"));
const Account = lazy(() => import("./pages/Account"));
const Login = lazy(() => import("./pages/Login"));
const StudentDashboard = lazy(() => import("./pages/StudentDashboard"));
const Pricing = lazy(() => import("./pages/Pricing"));
const PurchaseSuccess = lazy(() => import("./pages/PurchaseSuccess"));
const SubscriptionSuccess = lazy(() => import("./pages/SubscriptionSuccess"));
const WpiLanding = lazy(() => import("./pages/WpiLanding"));
const OitHub = lazy(() => import("./pages/OitHub"));
const InteractiveLearning = lazy(() => import("./pages/InteractiveLearning"));
const CourseInteractiveLearning = lazy(() => import("./pages/CourseInteractiveLearning"));
const Quick10 = lazy(() => import("./pages/Quick10"));
const MagicLinkConsume = lazy(() => import("./pages/MagicLinkConsume"));
const OtpLogin = lazy(() => import("./pages/OtpLogin"));
const Teams = lazy(() => import("./pages/Teams"));
const OrgDashboard = lazy(() => import("./pages/OrgDashboard"));
const RecruitmentAssessment = lazy(() => import("./pages/RecruitmentAssessment"));
const TrainingHours = lazy(() => import("./pages/TrainingHours"));
const TeamTrainingHours = lazy(() => import("./pages/TeamTrainingHours"));
const AttestedTrainingRecord = lazy(() => import("./pages/AttestedTrainingRecord"));
const CoursePassClaim = lazy(() => import("./pages/CoursePassClaim"));
const LearnerActivation = lazy(() => import("./pages/LearnerActivation"));
const Blog = lazy(() => import("./pages/Blog"));
const BlogPost = lazy(() => import("./pages/BlogPost"));
const Careers = lazy(() => import("./pages/Careers"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));
const Refund = lazy(() => import("./pages/Refund"));
const FAQ = lazy(() => import("./pages/FAQ"));
const SeoLandingPage = lazy(() => import("./pages/SeoLandingPage"));

// US Expansion pages
const USBlog = lazy(() => import("./pages/USBlog"));
const USBlogPost = lazy(() => import("./pages/USBlogPost"));
const USJobs = lazy(() => import("./pages/USJobs"));
const USResources = lazy(() => import("./pages/USResources"));
const USTeams = lazy(() => import("./pages/USTeams"));
const USLanding = lazy(() => import("./pages/USLanding"));
const USStates = lazy(() => import("./pages/USStates"));
const USStatePage = lazy(() => import("./pages/USStatePage"));
const USCourses = lazy(() => import("./pages/USCourses"));

// Skilled-trades expansion — Red Seal electrician course, 309A in Ontario
const WastewaterCourse = lazy(() => import("./pages/WastewaterCourse"));
const USWastewaterStudy = lazy(() => import("./pages/USWastewaterStudy"));
const Machinist429AReview = lazy(() => import("./pages/Machinist429AReview"));
const Machinist429ACourse = lazy(() => import("./pages/Machinist429ACourse"));
const Electrician309APractice = lazy(() => import("./pages/Electrician309APractice"));
const Electrician309AMockExam = lazy(() => import("./pages/Electrician309AMockExam"));
const Electrician309AFlashcards = lazy(() => import("./pages/Electrician309AFlashcards"));
const Electrician309AGames = lazy(() => import("./pages/Electrician309AGames"));
const Formulas309A = lazy(() => import("./pages/Formulas309A"));
// US trades: Texas Journeyman Electrician
const TexasElectricianPractice = lazy(() => import("./pages/TexasElectricianPractice"));
const TexasElectricianMockExam = lazy(() => import("./pages/TexasElectricianMockExam"));
const TexasElectricianFlashcards = lazy(() => import("./pages/TexasElectricianFlashcards"));
const TexasElectricianGames = lazy(() => import("./pages/TexasElectricianGames"));
const TexasElectricianFormulas = lazy(() => import("./pages/TexasElectricianFormulas"));

// Ontario Class mock exams
const Class1MockExam = lazy(() => import("./pages/Class1MockExam"));

// OIT
const WQAQuiz = lazy(() => import("./pages/WQAQuiz"));
const WQAMockExam = lazy(() => import("./pages/WQAMockExam"));
const OITMockExam = lazy(() => import("./pages/OITMockExam"));
const OITWastewaterQuiz = lazy(() => import("./pages/OITWastewaterQuiz"));
const OITWastewaterMockExam = lazy(() => import("./pages/OITWastewaterMockExam"));

// Ontario Class 1
const Class1WaterQuiz = lazy(() => import("./pages/Class1WaterQuiz"));
const Class1WaterMockExam = lazy(() => import("./pages/Class1WaterMockExam"));
const Class1WastewaterQuiz = lazy(() => import("./pages/Class1WastewaterQuiz"));
const Class1WastewaterMockExam = lazy(() => import("./pages/Class1WastewaterMockExam"));

// Ontario Class 2
const Class2WaterQuiz = lazy(() => import("./pages/Class2WaterQuiz"));
const Class2WaterMockExam = lazy(() => import("./pages/Class2WaterMockExam"));
const Class2WastewaterQuiz = lazy(() => import("./pages/Class2WastewaterQuiz"));
const Class2WastewaterMockExam = lazy(() => import("./pages/Class2WastewaterMockExam"));

// Ontario Class 3
const Class3WaterQuiz = lazy(() => import("./pages/Class3WaterQuiz"));
const Class3WaterMockExam = lazy(() => import("./pages/Class3WaterMockExam"));
const Class3WastewaterQuiz = lazy(() => import("./pages/Class3WastewaterQuiz"));
const Class3WastewaterMockExam = lazy(() => import("./pages/Class3WastewaterMockExam"));

// Ontario Class 4
const Class4WaterQuiz = lazy(() => import("./pages/Class4WaterQuiz"));
const Class4WaterMockExam = lazy(() => import("./pages/Class4WaterMockExam"));
const Class4WastewaterQuiz = lazy(() => import("./pages/Class4WastewaterQuiz"));
const Class4WastewaterMockExam = lazy(() => import("./pages/Class4WastewaterMockExam"));

// Formula sheets — Ontario
const FormulasWater1 = lazy(() => import("./pages/FormulasWater1"));
const FormulasWater2 = lazy(() => import("./pages/FormulasWater2"));
const FormulasWater3 = lazy(() => import("./pages/FormulasWater3"));
const FormulasWater4 = lazy(() => import("./pages/FormulasWater4"));
const FormulasWW1 = lazy(() => import("./pages/FormulasWW1"));
const FormulasWW2 = lazy(() => import("./pages/FormulasWW2"));
const FormulasWW3 = lazy(() => import("./pages/FormulasWW3"));
const FormulasWW4 = lazy(() => import("./pages/FormulasWW4"));
const FormulasWQA = lazy(() => import("./pages/FormulasWQA"));
const ContinuingEducation = lazy(() => import("./pages/ContinuingEducation"));
const ContinuingEducationCourse = lazy(() => import("./pages/ContinuingEducationCourse"));
const CeuOperatorLessonDemo = lazy(() => import("./pages/CeuOperatorLessonDemo"));
// WPI Class 1
const WpiClass1WaterQuiz = lazy(() => import("./pages/WpiClass1WaterQuiz"));
const WpiClass1WaterMockExam = lazy(() => import("./pages/WpiClass1WaterMockExam"));
const WpiClass1WastewaterQuiz = lazy(() => import("./pages/WpiClass1WastewaterQuiz"));
const WpiClass1WastewaterMockExam = lazy(() => import("./pages/WpiClass1WastewaterMockExam"));
const WpiClass1WaterDistQuiz = lazy(() => import("./pages/WpiClass1WaterDistQuiz"));
const WpiClass1WaterDistMockExam = lazy(() => import("./pages/WpiClass1WaterDistMockExam"));
const WpiClass1WaterCollQuiz = lazy(() => import("./pages/WpiClass1WaterCollQuiz"));
const WpiClass1WaterCollMockExam = lazy(() => import("./pages/WpiClass1WaterCollMockExam"));
const FormulasWpiClass1 = lazy(() => import("./pages/FormulasWpiClass1"));
const FormulasUsClass1 = lazy(() => import("./pages/FormulasUsClass1"));
const FormulasWpiClass1Ww = lazy(() => import("./pages/FormulasWpiClass1Ww"));

// US Class I (dedicated US-authored banks, separate from the Canadian WPI courses)
const UsBankStudyRoute = lazy(() => import("./pages/UsBankStudyRoute"));
const UsBankPracticeRoute = lazy(() => import("./pages/UsBankPracticeRoute"));
const QuebecLanding = lazy(() => import("./pages/QuebecLanding"));
const QcBankStudyRoute = lazy(() => import("./pages/QcBankStudyRoute"));
const UsFormulaSheet = lazy(() => import("./pages/UsFormulaSheet"));
const UsClass1WaterQuiz = lazy(() => import("./pages/UsClass1WaterQuiz"));
const UsClass1WaterMockExam = lazy(() => import("./pages/UsClass1WaterMockExam"));
const UsClass1WaterFlashcards = lazy(() => import("./pages/UsClass1WaterFlashcards"));
const UsClass1WaterDistQuiz = lazy(() => import("./pages/UsClass1WaterDistQuiz"));
const UsClass1WaterDistMockExam = lazy(() => import("./pages/UsClass1WaterDistMockExam"));
const UsClass1WaterDistFlashcards = lazy(() => import("./pages/UsClass1WaterDistFlashcards"));
const UsTexasClassDQuiz = lazy(() => import("./pages/UsTexasClassDQuiz"));
const UsTexasClassDMockExam = lazy(() => import("./pages/UsTexasClassDMockExam"));
const UsTexasClassDFlashcards = lazy(() => import("./pages/UsTexasClassDFlashcards"));
const FormulasUsTexasClassD = lazy(() => import("./pages/FormulasUsTexasClassD"));

// WPI Class 2
const WpiClass2WaterQuiz = lazy(() => import("./pages/WpiClass2WaterQuiz"));
const WpiClass2WaterMockExam = lazy(() => import("./pages/WpiClass2WaterMockExam"));
const WpiClass2WastewaterQuiz = lazy(() => import("./pages/WpiClass2WastewaterQuiz"));
const WpiClass2WastewaterMockExam = lazy(() => import("./pages/WpiClass2WastewaterMockExam"));
const WpiClass2WaterDistQuiz = lazy(() => import("./pages/WpiClass2WaterDistQuiz"));
const WpiClass2WaterDistMockExam = lazy(() => import("./pages/WpiClass2WaterDistMockExam"));
const WpiClass2WaterCollQuiz = lazy(() => import("./pages/WpiClass2WaterCollQuiz"));
const WpiClass2WaterCollMockExam = lazy(() => import("./pages/WpiClass2WaterCollMockExam"));
const FormulasWpiClass2 = lazy(() => import("./pages/FormulasWpiClass2"));
const FormulasWpiClass2Ww = lazy(() => import("./pages/FormulasWpiClass2Ww"));

// WPI Class 3
const WpiClass3WaterQuiz = lazy(() => import("./pages/WpiClass3WaterQuiz"));
const WpiClass3WaterMockExam = lazy(() => import("./pages/WpiClass3WaterMockExam"));
const WpiClass3WastewaterQuiz = lazy(() => import("./pages/WpiClass3WastewaterQuiz"));
const WpiClass3WastewaterMockExam = lazy(() => import("./pages/WpiClass3WastewaterMockExam"));
const WpiClass3WaterDistQuiz = lazy(() => import("./pages/WpiClass3WaterDistQuiz"));
const WpiClass3WaterDistMockExam = lazy(() => import("./pages/WpiClass3WaterDistMockExam"));
const WpiClass3WaterCollQuiz = lazy(() => import("./pages/WpiClass3WaterCollQuiz"));
const WpiClass3WaterCollMockExam = lazy(() => import("./pages/WpiClass3WaterCollMockExam"));
const FormulasWpiClass3 = lazy(() => import("./pages/FormulasWpiClass3"));
const FormulasWpiClass3Ww = lazy(() => import("./pages/FormulasWpiClass3Ww"));

// WPI Class 4
const WpiClass4WaterQuiz = lazy(() => import("./pages/WpiClass4WaterQuiz"));
const WpiClass4WaterMockExam = lazy(() => import("./pages/WpiClass4WaterMockExam"));
const WpiClass4WastewaterQuiz = lazy(() => import("./pages/WpiClass4WastewaterQuiz"));
const WpiClass4WastewaterMockExam = lazy(() => import("./pages/WpiClass4WastewaterMockExam"));
const WpiClass4WaterDistQuiz = lazy(() => import("./pages/WpiClass4WaterDistQuiz"));
const WpiClass4WaterDistMockExam = lazy(() => import("./pages/WpiClass4WaterDistMockExam"));
const WpiClass4WaterCollQuiz = lazy(() => import("./pages/WpiClass4WaterCollQuiz"));
const WpiClass4WaterCollMockExam = lazy(() => import("./pages/WpiClass4WaterCollMockExam"));
const FormulasWpiClass4 = lazy(() => import("./pages/FormulasWpiClass4"));
const FormulasWpiClass4Ww = lazy(() => import("./pages/FormulasWpiClass4Ww"));

// Flashcards
const OITWaterFlashcards = lazy(() => import("./pages/OITWaterFlashcards"));
const OITWastewaterFlashcards = lazy(() => import("./pages/OITWastewaterFlashcards"));
const Class1WaterFlashcards = lazy(() => import("./pages/Class1WaterFlashcards"));
const Class1WastewaterFlashcards = lazy(() => import("./pages/Class1WastewaterFlashcards"));
const Class2WaterFlashcards = lazy(() => import("./pages/Class2WaterFlashcards"));
const Class2WastewaterFlashcards = lazy(() => import("./pages/Class2WastewaterFlashcards"));
const Class3WaterFlashcards = lazy(() => import("./pages/Class3WaterFlashcards"));
const Class3WastewaterFlashcards = lazy(() => import("./pages/Class3WastewaterFlashcards"));
const Class4WaterFlashcards = lazy(() => import("./pages/Class4WaterFlashcards"));
const Class4WastewaterFlashcards = lazy(() => import("./pages/Class4WastewaterFlashcards"));
const WQAFlashcards = lazy(() => import("./pages/WQAFlashcards"));
const WpiClass1WaterFlashcards = lazy(() => import("./pages/WpiClass1WaterFlashcards"));
const WpiClass1WastewaterFlashcards = lazy(() => import("./pages/WpiClass1WastewaterFlashcards"));
const WpiClass2WaterFlashcards = lazy(() => import("./pages/WpiClass2WaterFlashcards"));
const WpiClass2WastewaterFlashcards = lazy(() => import("./pages/WpiClass2WastewaterFlashcards"));
const WpiClass3WaterFlashcards = lazy(() => import("./pages/WpiClass3WaterFlashcards"));
const WpiClass3WastewaterFlashcards = lazy(() => import("./pages/WpiClass3WastewaterFlashcards"));
const WpiClass4WaterFlashcards = lazy(() => import("./pages/WpiClass4WaterFlashcards"));
const WpiClass4WastewaterFlashcards = lazy(() => import("./pages/WpiClass4WastewaterFlashcards"));
const WpiClass1WaterDistFlashcards = lazy(() => import("./pages/WpiClass1WaterDistFlashcards"));
const WpiClass2WaterDistFlashcards = lazy(() => import("./pages/WpiClass2WaterDistFlashcards"));
const WpiClass3WaterDistFlashcards = lazy(() => import("./pages/WpiClass3WaterDistFlashcards"));
const WpiClass4WaterDistFlashcards = lazy(() => import("./pages/WpiClass4WaterDistFlashcards"));
const WpiClass1WaterCollFlashcards = lazy(() => import("./pages/WpiClass1WaterCollFlashcards"));
const WpiClass2WaterCollFlashcards = lazy(() => import("./pages/WpiClass2WaterCollFlashcards"));
const WpiClass3WaterCollFlashcards = lazy(() => import("./pages/WpiClass3WaterCollFlashcards"));
const WpiClass4WaterCollFlashcards = lazy(() => import("./pages/WpiClass4WaterCollFlashcards"));

// Ontario Distribution sub-courses
const Class1WaterDistQuiz = lazy(() => import("./pages/Class1WaterDistQuiz"));
const Class1WaterDistMockExam = lazy(() => import("./pages/Class1WaterDistMockExam"));
const Class1WaterDistFlashcards = lazy(() => import("./pages/Class1WaterDistFlashcards"));
const LimitedSurfaceWaterQuiz = lazy(() => import("./pages/LimitedSurfaceWaterQuiz"));
const LimitedSurfaceWaterMockExam = lazy(() => import("./pages/LimitedSurfaceWaterMockExam"));
const LimitedSurfaceWaterFlashcards = lazy(() => import("./pages/LimitedSurfaceWaterFlashcards"));
const LimitedSurfaceWaterGames = lazy(() => import("./pages/LimitedSurfaceWaterGames"));
const Class2WaterDistQuiz = lazy(() => import("./pages/Class2WaterDistQuiz"));
const Class2WaterDistMockExam = lazy(() => import("./pages/Class2WaterDistMockExam"));
const Class2WaterDistFlashcards = lazy(() => import("./pages/Class2WaterDistFlashcards"));
const Class3WaterDistQuiz = lazy(() => import("./pages/Class3WaterDistQuiz"));
const Class3WaterDistMockExam = lazy(() => import("./pages/Class3WaterDistMockExam"));
const Class3WaterDistFlashcards = lazy(() => import("./pages/Class3WaterDistFlashcards"));
const Class4WaterDistQuiz = lazy(() => import("./pages/Class4WaterDistQuiz"));
const Class4WaterDistMockExam = lazy(() => import("./pages/Class4WaterDistMockExam"));
const Class4WaterDistFlashcards = lazy(() => import("./pages/Class4WaterDistFlashcards"));
// Ontario Collection sub-courses
const Class1WastewaterCollQuiz = lazy(() => import("./pages/Class1WastewaterCollQuiz"));
const Class1WastewaterCollMockExam = lazy(() => import("./pages/Class1WastewaterCollMockExam"));
const Class1WastewaterCollFlashcards = lazy(() => import("./pages/Class1WastewaterCollFlashcards"));
const Class2WastewaterCollQuiz = lazy(() => import("./pages/Class2WastewaterCollQuiz"));
const Class2WastewaterCollMockExam = lazy(() => import("./pages/Class2WastewaterCollMockExam"));
const Class2WastewaterCollFlashcards = lazy(() => import("./pages/Class2WastewaterCollFlashcards"));
const Class3WastewaterCollQuiz = lazy(() => import("./pages/Class3WastewaterCollQuiz"));
const Class3WastewaterCollMockExam = lazy(() => import("./pages/Class3WastewaterCollMockExam"));
const Class3WastewaterCollFlashcards = lazy(() => import("./pages/Class3WastewaterCollFlashcards"));
const Class4WastewaterCollQuiz = lazy(() => import("./pages/Class4WastewaterCollQuiz"));
const Class4WastewaterCollMockExam = lazy(() => import("./pages/Class4WastewaterCollMockExam"));
const Class4WastewaterCollFlashcards = lazy(() => import("./pages/Class4WastewaterCollFlashcards"));

// ── Page loading fallback ─────────────────────────────────────────────────────
// The same quiet frame the server sends before the app starts: the brand bar
// where the site header will sit and, on a practice page, the outline of a
// question. It stays in place until the page itself is ready.
function PageLoader() {
  const path = typeof window === "undefined" ? "" : window.location.pathname;
  const practice = practiceCourseAt(path);
  // Study screens follow the course's language, not the site's: a Québec course is always French.
  const french = /^\/quebec\/(?:pratique|examen|cartes)\//.test(path) || (!practice && tr("en", "fr") === "fr");
  return (
    <main className={practice ? "app-shell--study" : undefined} lang={french ? "fr-CA" : undefined}>
      <div className="app-shell-bar" aria-hidden="true">Echelon Institute</div>
      <div className="app-loading" role="status" aria-label={french ? "Chargement de la page" : "Loading page"}>
        <span className="app-loading-spinner" aria-hidden="true" />
        {practice && <p>{french ? `Chargement des questions : ${practice.displayName}…` : `Loading ${practice.displayName} questions…`}</p>}
      </div>
      {practice && <QuestionOutline />}
    </main>
  );
}

/** Legacy stream URLs keep their exact course origin on the shared formula sheet. */
function LegacyFormulaRedirect({ to, courseKey }: { to: string; courseKey: string }) {
  const search = useSearch();
  const params = new URLSearchParams(search);
  params.set("course", courseKey);
  const hash = typeof window === "undefined" ? "" : window.location.hash;
  return <Redirect to={`${to}?${params}${hash}`} />;
}

function Router() {
  // make sure to consider if you need authentication for certain routes
  return (
    <Suspense fallback={<PageLoader />}>
      <MarketingPageViewTracker />
      <Switch>
        <Route path={"/"} component={siteForHostname(hostnameFromAuthority(window.location.host))?.region === "US" ? USLanding : Landing} />
        <Route path={"/quiz"} component={Home} />
        <Route path={"/oit"} component={OitHub} />
        <Route path={"/interactive-learning"} component={InteractiveLearning} />
        <Route path={"/guides"} component={Guides} />
        <Route path={"/process-lab"} component={ProcessLab} />
        <Route path={"/process"} component={Process} />
        <Route path={"/wastewater"} component={Wastewater} />
        <Route path={"/plant-tours"} component={PlantTours} />
        <Route path={"/plant-tours/:slug"} component={PlantTourWatch} />
        <Route path={"/career"} component={CareerMap} />
        <Route path={"/pumping"} component={PumpingSystems} />
        <Route path={"/instrumentation"} component={ProcessControl} />
        <Route path={"/mock-exam"}>{() => { window.location.replace("/oit-mock"); return null; }}</Route>
        <Route path={"/chem-calc"} component={ChemCalc} />
        <Route path={"/math-practice"} component={MathPractice} />
        <Route path={"/lab"} component={Lab} />
        <Route path={"/equipment-lab"} component={EquipmentLab} />
        <Route path={"/equipment-lab/:slug"} component={EquipmentDetailRoute} />
        <Route path={"/command"} component={IncidentCommand} />
        <Route path={"/formulas"} component={Formulas} />
        <Route path={"/about"} component={About} />
        <Route path={"/changelog"} component={Changelog} />
        <Route path={"/partnerships"} component={siteForHostname(hostnameFromAuthority(window.location.host))?.region === "US" ? USTeams : Partnerships} />
        <Route path={"/municipal-solutions"} component={siteForHostname(hostnameFromAuthority(window.location.host))?.region === "US" ? USTeams : MunicipalSolutions} />
        <Route path={"/class1"}>{() => <Redirect to="/class1-water" />}</Route>
        <Route path={"/class1-mock"} component={Class1MockExam} />
        <Route path={"/wqa"} component={WQAQuiz} />
        <Route path={"/wqa-mock"} component={WQAMockExam} />
        <Route path={"/oit-mock"} component={OITMockExam} />
        <Route path={"/oit-ww"} component={OITWastewaterQuiz} />
        <Route path={"/oit-ww-mock"} component={OITWastewaterMockExam} />
        <Route path={"/class1-water"} component={Class1WaterQuiz} />
        <Route path={"/class1-water-mock"} component={Class1WaterMockExam} />
        <Route path={"/class2-water"} component={Class2WaterQuiz} />
        <Route path={"/class2-water-mock"} component={Class2WaterMockExam} />
        <Route path={"/class1-ww"} component={Class1WastewaterQuiz} />
        <Route path={"/class1-ww-mock"} component={Class1WastewaterMockExam} />
        <Route path={"/class2-ww"} component={Class2WastewaterQuiz} />
        <Route path={"/class2-ww-mock"} component={Class2WastewaterMockExam} />
        <Route path={"/formulas-water1"} component={FormulasWater1} />
        <Route path={"/formulas-water2"} component={FormulasWater2} />
        <Route path={"/formulas-ww1"} component={FormulasWW1} />
        <Route path={"/formulas-ww2"} component={FormulasWW2} />
        <Route path={"/class3-water"} component={Class3WaterQuiz} />
        <Route path={"/class3-water-mock"} component={Class3WaterMockExam} />
        <Route path={"/formulas-water3"} component={FormulasWater3} />
        <Route path={"/class4-water"} component={Class4WaterQuiz} />
        <Route path={"/class4-water-mock"} component={Class4WaterMockExam} />
        <Route path={"/formulas-water4"} component={FormulasWater4} />
        <Route path={"/class3-ww"} component={Class3WastewaterQuiz} />
        <Route path={"/class3-ww-mock"} component={Class3WastewaterMockExam} />
        <Route path={"/formulas-ww3"} component={FormulasWW3} />
        <Route path={"/class4-ww"} component={Class4WastewaterQuiz} />
        <Route path={"/class4-ww-mock"} component={Class4WastewaterMockExam} />
        <Route path={"/formulas-ww4"} component={FormulasWW4} />
        <Route path={"/wpi-class1-water"} component={WpiClass1WaterQuiz} />
        <Route path={"/wpi-class1-water-mock"} component={WpiClass1WaterMockExam} />
        <Route path={"/us/wastewater/treatment"} component={USWastewaterStudy} />
        <Route path={"/us/wastewater/collection"} component={USWastewaterStudy} />
        <Route path={"/us/practice/:courseKey"}>{() => <UsBankPracticeRoute />}</Route>
        <Route path={"/us/mock/:courseKey"}>{() => <UsBankStudyRoute tool="mock" />}</Route>
        <Route path={"/us/flashcards/:courseKey"}>{() => <UsBankStudyRoute tool="flashcards" />}</Route>
        <Route path={"/us/games/:courseKey"}>{() => <UsBankStudyRoute tool="games" />}</Route>
        <Route path={"/us/formula/:courseKey"} component={UsFormulaSheet} />
        <Route path={"/quebec"} component={QuebecLanding} />
        <Route path={"/quebec/pratique/:courseKey"}>{() => <QcBankStudyRoute tool="practice" />}</Route>
        <Route path={"/quebec/examen/:courseKey"}>{() => <QcBankStudyRoute tool="mock" />}</Route>
        <Route path={"/quebec/cartes/:courseKey"}>{() => <QcBankStudyRoute tool="flashcards" />}</Route>
        <Route path={"/us-class1-water"} component={UsClass1WaterQuiz} />
        <Route path={"/us-class1-water-mock"} component={UsClass1WaterMockExam} />
        <Route path={"/us-class1-water-flashcards"} component={UsClass1WaterFlashcards} />
        <Route path={"/us-class1-water-dist"} component={UsClass1WaterDistQuiz} />
        <Route path={"/us-class1-water-dist-mock"} component={UsClass1WaterDistMockExam} />
        <Route path={"/us-class1-water-dist-flashcards"} component={UsClass1WaterDistFlashcards} />
        <Route path={"/us-texas-class-d-water"} component={UsTexasClassDQuiz} />
        <Route path={"/us-texas-class-d-water-mock"} component={UsTexasClassDMockExam} />
        <Route path={"/us-texas-class-d-water-flashcards"} component={UsTexasClassDFlashcards} />
        <Route path={"/formulas-us-texas-class-d-water"} component={FormulasUsTexasClassD} />
        <Route path={"/formulas-wpi-class1"} component={FormulasWpiClass1} />
        <Route path={"/formulas-us-class1"} component={FormulasUsClass1} />
        <Route path={"/wpi-class2-water"} component={WpiClass2WaterQuiz} />
        <Route path={"/wpi-class2-water-mock"} component={WpiClass2WaterMockExam} />
        <Route path={"/wpi"} component={siteForHostname(hostnameFromAuthority(window.location.host))?.region === "US" ? USCourses : WpiLanding} />
        <Route path={"/formulas-wpi-class2"} component={FormulasWpiClass2} />
        <Route path={"/wpi-class3-water"} component={WpiClass3WaterQuiz} />
        <Route path={"/wpi-class3-water-mock"} component={WpiClass3WaterMockExam} />
        <Route path={"/formulas-wpi-class3"} component={FormulasWpiClass3} />
        <Route path={"/wpi-class4-water"} component={WpiClass4WaterQuiz} />
        <Route path={"/wpi-class4-water-mock"} component={WpiClass4WaterMockExam} />
        <Route path={"/formulas-wpi-class4"} component={FormulasWpiClass4} />
        <Route path={"/wpi-class1-wastewater"} component={WpiClass1WastewaterQuiz} />
        <Route path={"/wpi-class1-wastewater-mock"} component={WpiClass1WastewaterMockExam} />
        <Route path={"/formulas-wpi-class1-ww"} component={FormulasWpiClass1Ww} />
        <Route path={"/wpi-class2-wastewater"} component={WpiClass2WastewaterQuiz} />
        <Route path={"/wpi-class2-wastewater-mock"} component={WpiClass2WastewaterMockExam} />
        <Route path={"/formulas-wpi-class2-ww"} component={FormulasWpiClass2Ww} />
        <Route path={"/wpi-class3-wastewater"} component={WpiClass3WastewaterQuiz} />
        <Route path={"/wpi-class3-wastewater-mock"} component={WpiClass3WastewaterMockExam} />
        <Route path={"/formulas-wpi-class3-ww"} component={FormulasWpiClass3Ww} />
        <Route path={"/wpi-class4-wastewater"} component={WpiClass4WastewaterQuiz} />
        <Route path={"/wpi-class4-wastewater-mock"} component={WpiClass4WastewaterMockExam} />
        <Route path={"/formulas-wpi-class4-ww"} component={FormulasWpiClass4Ww} />
        <Route path={"/formulas-wqa"} component={FormulasWQA} />
        {/* WPI dist/coll formula redirects */}
        <Route path={"/formulas-wpi-class1-dist"}>{() => <LegacyFormulaRedirect to="/formulas-wpi-class1" courseKey="wpi-class1-water-dist" />}</Route>
        <Route path={"/formulas-wpi-class2-dist"}>{() => <LegacyFormulaRedirect to="/formulas-wpi-class2" courseKey="wpi-class2-water-dist" />}</Route>
        <Route path={"/formulas-wpi-class3-dist"}>{() => <LegacyFormulaRedirect to="/formulas-wpi-class3" courseKey="wpi-class3-water-dist" />}</Route>
        <Route path={"/formulas-wpi-class4-dist"}>{() => <LegacyFormulaRedirect to="/formulas-wpi-class4" courseKey="wpi-class4-water-dist" />}</Route>
        <Route path={"/formulas-wpi-class1-coll"}>{() => <LegacyFormulaRedirect to="/formulas-wpi-class1-ww" courseKey="wpi-class1-water-coll" />}</Route>
        <Route path={"/formulas-wpi-class2-coll"}>{() => <LegacyFormulaRedirect to="/formulas-wpi-class2-ww" courseKey="wpi-class2-water-coll" />}</Route>
        <Route path={"/formulas-wpi-class3-coll"}>{() => <LegacyFormulaRedirect to="/formulas-wpi-class3-ww" courseKey="wpi-class3-water-coll" />}</Route>
        <Route path={"/formulas-wpi-class4-coll"}>{() => <LegacyFormulaRedirect to="/formulas-wpi-class4-ww" courseKey="wpi-class4-water-coll" />}</Route>
        {/* Flashcard routes */}
        <Route path={"/oit-water-flashcards"} component={OITWaterFlashcards} />
        <Route path={"/oit-ww-flashcards"} component={OITWastewaterFlashcards} />
        <Route path={"/class1-water-flashcards"} component={Class1WaterFlashcards} />
        <Route path={"/class1-ww-flashcards"} component={Class1WastewaterFlashcards} />
        <Route path={"/class2-water-flashcards"} component={Class2WaterFlashcards} />
        <Route path={"/class2-ww-flashcards"} component={Class2WastewaterFlashcards} />
        <Route path={"/class3-water-flashcards"} component={Class3WaterFlashcards} />
        <Route path={"/class3-ww-flashcards"} component={Class3WastewaterFlashcards} />
        <Route path={"/class4-water-flashcards"} component={Class4WaterFlashcards} />
        <Route path={"/class4-ww-flashcards"} component={Class4WastewaterFlashcards} />
        <Route path={"/wqa-flashcards"} component={WQAFlashcards} />
        <Route path={"/wpi-class1-water-flashcards"} component={WpiClass1WaterFlashcards} />
        <Route path={"/wpi-class1-wastewater-flashcards"} component={WpiClass1WastewaterFlashcards} />
        <Route path={"/wpi-class2-water-flashcards"} component={WpiClass2WaterFlashcards} />
        <Route path={"/wpi-class2-wastewater-flashcards"} component={WpiClass2WastewaterFlashcards} />
        <Route path={"/wpi-class3-water-flashcards"} component={WpiClass3WaterFlashcards} />
        <Route path={"/wpi-class3-wastewater-flashcards"} component={WpiClass3WastewaterFlashcards} />
        <Route path={"/wpi-class4-water-flashcards"} component={WpiClass4WaterFlashcards} />
        <Route path={"/wpi-class4-wastewater-flashcards"} component={WpiClass4WastewaterFlashcards} />
        {/* WPI Water Distribution routes */}
        <Route path={"/wpi-class1-water-dist"} component={WpiClass1WaterDistQuiz} />
        <Route path={"/wpi-class1-water-dist-flashcards"} component={WpiClass1WaterDistFlashcards} />
        <Route path={"/wpi-class1-water-dist-mock"} component={WpiClass1WaterDistMockExam} />
        <Route path={"/wpi-class2-water-dist"} component={WpiClass2WaterDistQuiz} />
        <Route path={"/wpi-class2-water-dist-flashcards"} component={WpiClass2WaterDistFlashcards} />
        <Route path={"/wpi-class2-water-dist-mock"} component={WpiClass2WaterDistMockExam} />
        <Route path={"/wpi-class3-water-dist"} component={WpiClass3WaterDistQuiz} />
        <Route path={"/wpi-class3-water-dist-flashcards"} component={WpiClass3WaterDistFlashcards} />
        <Route path={"/wpi-class3-water-dist-mock"} component={WpiClass3WaterDistMockExam} />
        <Route path={"/wpi-class4-water-dist"} component={WpiClass4WaterDistQuiz} />
        <Route path={"/wpi-class4-water-dist-flashcards"} component={WpiClass4WaterDistFlashcards} />
        <Route path={"/wpi-class4-water-dist-mock"} component={WpiClass4WaterDistMockExam} />
        <Route path={"/wpi-class1-water-coll"} component={WpiClass1WaterCollQuiz} />
        <Route path={"/wpi-class1-water-coll-flashcards"} component={WpiClass1WaterCollFlashcards} />
        <Route path={"/wpi-class1-water-coll-mock"} component={WpiClass1WaterCollMockExam} />
        <Route path={"/wpi-class2-water-coll"} component={WpiClass2WaterCollQuiz} />
        <Route path={"/wpi-class2-water-coll-flashcards"} component={WpiClass2WaterCollFlashcards} />
        <Route path={"/wpi-class2-water-coll-mock"} component={WpiClass2WaterCollMockExam} />
        <Route path={"/wpi-class3-water-coll"} component={WpiClass3WaterCollQuiz} />
        <Route path={"/wpi-class3-water-coll-flashcards"} component={WpiClass3WaterCollFlashcards} />
        <Route path={"/wpi-class3-water-coll-mock"} component={WpiClass3WaterCollMockExam} />
        <Route path={"/wpi-class4-water-coll"} component={WpiClass4WaterCollQuiz} />
        <Route path={"/wpi-class4-water-coll-flashcards"} component={WpiClass4WaterCollFlashcards} />
        <Route path={"/wpi-class4-water-coll-mock"} component={WpiClass4WaterCollMockExam} />
        {/* Ontario Water Distribution sub-courses */}
        <Route path={"/class1-water-dist"} component={Class1WaterDistQuiz} />
        <Route path={"/limited-surface-water"} component={LimitedSurfaceWaterQuiz} />
        <Route path={"/limited-surface-water-mock"} component={LimitedSurfaceWaterMockExam} />
        <Route path={"/limited-surface-water-flashcards"} component={LimitedSurfaceWaterFlashcards} />
        <Route path={"/limited-surface-water-games"} component={LimitedSurfaceWaterGames} />
        <Route path={"/class1-water-dist-mock"} component={Class1WaterDistMockExam} />
        <Route path={"/class1-water-dist-flashcards"} component={Class1WaterDistFlashcards} />
        <Route path={"/class2-water-dist"} component={Class2WaterDistQuiz} />
        <Route path={"/class2-water-dist-mock"} component={Class2WaterDistMockExam} />
        <Route path={"/class2-water-dist-flashcards"} component={Class2WaterDistFlashcards} />
        <Route path={"/class3-water-dist"} component={Class3WaterDistQuiz} />
        <Route path={"/class3-water-dist-mock"} component={Class3WaterDistMockExam} />
        <Route path={"/class3-water-dist-flashcards"} component={Class3WaterDistFlashcards} />
        <Route path={"/class4-water-dist"} component={Class4WaterDistQuiz} />
        <Route path={"/class4-water-dist-mock"} component={Class4WaterDistMockExam} />
        <Route path={"/class4-water-dist-flashcards"} component={Class4WaterDistFlashcards} />
        {/* Ontario Wastewater Collection sub-courses */}
        <Route path={"/class1-wastewater-coll"} component={Class1WastewaterCollQuiz} />
        <Route path={"/class1-wastewater-coll-mock"} component={Class1WastewaterCollMockExam} />
        <Route path={"/class1-wastewater-coll-flashcards"} component={Class1WastewaterCollFlashcards} />
        <Route path={"/class2-wastewater-coll"} component={Class2WastewaterCollQuiz} />
        <Route path={"/class2-wastewater-coll-mock"} component={Class2WastewaterCollMockExam} />
        <Route path={"/class2-wastewater-coll-flashcards"} component={Class2WastewaterCollFlashcards} />
        <Route path={"/class3-wastewater-coll"} component={Class3WastewaterCollQuiz} />
        <Route path={"/class3-wastewater-coll-mock"} component={Class3WastewaterCollMockExam} />
        <Route path={"/class3-wastewater-coll-flashcards"} component={Class3WastewaterCollFlashcards} />
        <Route path={"/class4-wastewater-coll"} component={Class4WastewaterCollQuiz} />
        <Route path={"/class4-wastewater-coll-mock"} component={Class4WastewaterCollMockExam} />
        <Route path={"/class4-wastewater-coll-flashcards"} component={Class4WastewaterCollFlashcards} />
        <Route path={"/distribution-guide"} component={WaterDistributionGuide} />
        <Route path={"/collection-guide"} component={WastewaterCollectionGuide} />
        <Route path={"/preview"} component={PreviewMode} />
        <Route path={"/machinist-429a"} component={Machinist429ACourse} />
        <Route path={"/admin/course-review/wastewater"} component={WastewaterCourse} />
        <Route path={"/admin/course-review/wastewater/:course"} component={WastewaterCourse} />
        <Route path={"/admin/course-review/machinist-429a"} component={Machinist429AReview} />
        <Route path={"/electrician-309a"} component={Electrician309APractice} />
        <Route path={"/electrician-309a-mock"} component={Electrician309AMockExam} />
        <Route path={"/electrician-309a-flashcards"} component={Electrician309AFlashcards} />
        <Route path={"/electrician-309a-games"} component={Electrician309AGames} />
        <Route path={"/electrician-309a-formulas"} component={Formulas309A} />
        <Route path={"/us/texas-electrician"} component={TexasElectricianPractice} />
        <Route path={"/us/texas-electrician-mock"} component={TexasElectricianMockExam} />
        <Route path={"/us/texas-electrician-flashcards"} component={TexasElectricianFlashcards} />
        <Route path={"/us/texas-electrician-games"} component={TexasElectricianGames} />
        <Route path={"/us/texas-electrician-formulas"} component={TexasElectricianFormulas} />
        <Route path={"/admin"} component={Admin} />
        <Route path={"/pricing"} component={Pricing} />
        <Route path={"/continuing-education-demo"} component={CeuOperatorLessonDemo} />
        <Route path={"/continuing-education/:courseKey"} component={ContinuingEducationCourse} />
        <Route path={"/continuing-education"} component={ContinuingEducation} />
        <Route path={"/purchase-success"} component={PurchaseSuccess} />
        <Route path={"/subscription-success"} component={SubscriptionSuccess} />
        <Route path={"/community"} component={OperatorCommunity} />
        <Route path={"/crew-challenge"} component={CrewChallenge} />
        <Route path={"/account"} component={Account} />
        <Route path={"/login"}>{() => { window.location.replace("/account"); return null; }}</Route>
        <Route path={"/auth/magic"} component={MagicLinkConsume} />
        <Route path={"/login/otp"} component={OtpLogin} />
        <Route path={"/dashboard"} component={StudentDashboard} />
        <Route path={"/quick-10"} component={Quick10} />
        <Route path={"/training-hours"} component={TrainingHours} />
        <Route path={"/training-hours/records/:reportId"} component={AttestedTrainingRecord} />
        <Route path={"/teams"} component={siteForHostname(hostnameFromAuthority(window.location.host))?.region === "US" ? USTeams : Teams} />
        <Route path={"/team/login"}>{() => { window.location.replace("/account?next=/team"); return null; }}</Route>
        <Route path={"/team"} component={OrgDashboard} />
        <Route path={"/team/training-hours"} component={TeamTrainingHours} />
        <Route path={"/recruitment/:assignmentId"} component={RecruitmentAssessment} />
        <Route path={"/course-pass/claim"} component={CoursePassClaim} />
        <Route path={"/activate/:courseKey"} component={LearnerActivation} />
        <Route path={"/blog/eocp-wastewater-operator-certification-ontario-guide"}>{() => { window.location.replace("/blog/owwco-wastewater-operator-certification-ontario-guide"); return null; }}</Route>
        <Route path={"/blog/:slug"} component={BlogPost} />
        <Route path={"/blog"} component={siteForHostname(hostnameFromAuthority(window.location.host))?.region === "US" ? USBlog : Blog} />
        <Route path={"/jobs"} component={siteForHostname(hostnameFromAuthority(window.location.host))?.region === "US" ? USJobs : Careers} />
        <Route path={"/privacy"} component={Privacy} />
        <Route path={"/terms"} component={Terms} />
        <Route path={"/refund"} component={Refund} />
        <Route path={"/faq"} component={FAQ} />
        <Route path={"/courses/:courseKey/interactive"} component={CourseInteractiveLearning} />
        <Route path={"/courses/:courseKey"} component={SeoLandingPage} />
        <Route path={"/canada/:regionSlug"} component={SeoLandingPage} />
        {/* US Expansion routes */}
        <Route path={"/us/blog/:slug"} component={USBlogPost} />
        <Route path={"/us/blog"} component={USBlog} />
        <Route path={"/us/jobs"} component={USJobs} />
        <Route path={"/us/formulas"} component={Formulas} />
        <Route path={"/us/resources"} component={USResources} />
        <Route path={"/us/teams"} component={USTeams} />
        <Route path={"/us"} component={USLanding} />
        <Route path={"/us/states"} component={USStates} />
        <Route path={"/us/states/:slug"} component={USStatePage} />
        <Route path={"/us/courses"} component={USCourses} />
        <Route path={"/404"} component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

/** Keeps a Nova Scotia course context inside the published 2017 ABC exam scope. */
function NovaScotiaCourseGuard() {
  const [location, navigate] = useLocation();
  const search = useSearch();
  const { province: savedProvince } = useProvince();

  useLayoutEffect(() => {
    const activeProvince = studyRouteJurisdiction(location, search, savedProvince, window.location.host);
    if (activeProvince !== "NS") return;
    if (!isNovaScotiaCourseSurface(location)) return;
    if (!isNovaScotiaPathSupported(location)) {
      navigate("/?province=NS#find-course", { replace: true });
      return;
    }
    if (new URLSearchParams(search).get("province") !== "NS") {
      const nextSearch = new URLSearchParams(search);
      nextSearch.set("province", "NS");
      navigate(`${location}?${nextSearch.toString()}`, { replace: true });
    }
  }, [location, navigate, savedProvince, search]);

  return <Router />;
}

function App() {
  useLayoutEffect(() => {
    window.dispatchEvent(new Event("echelon:app-ready"));
  }, []);

  return (
    <ErrorBoundary recoverModuleErrors>
      <ThemeProvider defaultTheme="light">
        <SiteLanguageProvider>
        <TooltipProvider>
          <SkipLink />
          {/* Top of the screen. At the bottom, messages covered the Next question button. */}
          <Toaster position="top-center" />
          <GoogleAdsMeasurement />
          <div className="echelon-system-shell page-enter">
            <RouteLandmark>
              <ReferralOffer><NovaScotiaCourseGuard /></ReferralOffer>
            </RouteLandmark>
          </div>
          <PhoneGate />
        </TooltipProvider>
        </SiteLanguageProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
