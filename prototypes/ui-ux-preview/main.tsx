import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getQueryKey } from "@trpc/react-query";
import { Router, useLocation } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { trpc } from "@/lib/trpc";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import ErrorBoundary from "@/components/ErrorBoundary";
import CourseFinder from "@/components/CourseFinder";
import CoursePathHero from "@/components/CoursePathHero";
import SiteNav from "@/components/SiteNav";
import QuizShell from "@/components/QuizShell";
import MockExamShell from "@/components/MockExamShell";
import QuizModeBar from "@/components/QuizModeBar";
import QuizSettingsDrawer from "@/components/QuizSettingsDrawer";
import { useQuizSession } from "@/hooks/useQuizSession";
import StudentDashboard from "@/pages/StudentDashboard";
import OrgDashboard from "@/pages/OrgDashboard";
import ContinuingEducationCourse from "@/pages/ContinuingEducationCourse";
import CeuOperatorLessonDemo from "@/pages/CeuOperatorLessonDemo";
import ContinuingEducation from "@/pages/ContinuingEducation";
import Landing from "@/pages/Landing";
import EquipmentLab from "@/pages/EquipmentLab";
import EquipmentDetail from "@/pages/EquipmentDetail";
import { findEquipment } from "@shared/equipmentRegistry";
import SeoLandingPage from "@/pages/SeoLandingPage";
import Pricing from "@/pages/Pricing";
import Admin from "@/pages/Admin";
import Account from "@/pages/Account";
import FormulasWater1 from "@/pages/FormulasWater1";
import FlashcardShell from "@/components/FlashcardShell";
import { course, practiceQuestions, resetPreviewCourse } from "./fixtures";
import { createAppTrpcLinks } from "./trpcLinksFixture";
import "@/index.css";
import "@/mobile-layout-repairs.css";
import "@/styles/WorkspaceNavigation.css";
import "./preview.css";
import "./restoration-fonts.css";
import { restorationLogo } from "./restoration-brand";

// Self-contained review branding; no external image host is required.
const localizePreviewImages = () => document.querySelectorAll<HTMLImageElement>('.echelon-brand img, .admin-sidebar-brand img').forEach(image => { if (image.src !== restorationLogo) image.src = restorationLogo; });
new MutationObserver(localizePreviewImages).observe(document.documentElement,{childList:true,subtree:true});

// Shared learning recorders use a separate transport. Keep the review artifact
// isolated even if it is served on an application origin or downloaded offline.
window.fetch = async () => new Response("Preview only. Network requests are disabled.", { status: 403 });
const queryClient = new QueryClient({defaultOptions:{ queries:{ retry:false } }});
const client = trpc.createClient({links:createAppTrpcLinks()});
const questions = practiceQuestions.map(question => ({...question, isCalc:false}));
declare global {
  interface Window {
    __echelonPreviewPracticeReady?: () => {
      initialized: boolean; questionId: number | null; questionStatus: string | null; ownershipReady: boolean;
    };
  }
}
function PracticePreview() {
  const quiz = useQuizSession({ examType:"class1-water",allQuestions:questions, freeCourse:true,freeTutorPreview:true });
  useEffect(() => { if (!quiz.initialized) quiz.initialize(); }, [quiz.initialized,quiz.initialize]);
  // Read-only review probe: do not interact with the transient question that
  // precedes the real hook's identity/access scope reset. Never bypass that reset.
  useEffect(() => {
    const probe = () => {
      const auth = queryClient.getQueryState<{ id?: number }>(getQueryKey(trpc.auth.me, undefined, "query"));
      const dashboard = queryClient.getQueryState<{ email?: string }>(getQueryKey(trpc.dashboardAuth.me, undefined, "query"));
      const access = queryClient.getQueryState<{ hasAccess?: boolean }>(getQueryKey(trpc.stripe.checkAccess,
        { examType: "class1-water", email: undefined, accessToken: undefined }, "query"));
      return {
        initialized: quiz.initialized,
        questionId: quiz.current?.id ?? null,
        questionStatus: quiz.questionStatus ?? null,
        ownershipReady: [auth, dashboard, access].every(query => query?.status === "success" && query.fetchStatus === "idle")
          && auth?.data?.id === 1 && dashboard?.data?.email === "jordan@example.test" && access?.data?.hasAccess === true,
      };
    };
    window.__echelonPreviewPracticeReady = probe;
    return () => { if (window.__echelonPreviewPracticeReady === probe) delete window.__echelonPreviewPracticeReady; };
  }, [quiz.initialized, quiz.current, quiz.questionStatus]);
  return <QuizShell currentPath="/class1-water" courseLabel="Ontario · Class 1 Water Treatment" courseTitle="Practice quiz" courseSubtitle="Illustrative sample questions for design review"
    {...quiz} onModuleChange={quiz.handleModuleChange} onCalcOnlyToggle={quiz.handleCalcOnlyToggle}
    onSelect={quiz.setSelected} onConfirm={quiz.handleConfirm} onNext={quiz.handleNext} onGoBack={quiz.goBack}
    onConfidenceChange={quiz.setConfidence} onToggleSteps={() => quiz.setShowSteps(show => !show)}
    onTutorOpen={() => quiz.setTutorOpen(true)} onTutorClose={() => quiz.setTutorOpen(false)} onResetSession={quiz.resetSession}
    modules={[{name:"Coagulation & Flocculation"},{name:"Sedimentation"}]}
    moduleOverviews={{"Coagulation & Flocculation":{title:"Coagulation and flocculation",intro:"Use representative jar tests to compare treatment conditions.",keyPoints:[{heading:"Check conditions",body:"Review pH, alkalinity and the plant's response before adjusting dosing."}],examTips:[]}}}
    renderAITutor={close => <aside role="dialog" aria-label="AI Tutor" className="preview-tutor"><h2>AI Tutor</h2><p>A jar test lets you compare treatment conditions using a representative sample. Check pH and alkalinity alongside dose, then verify the result at the plant.</p><button type="button" onClick={close}>Close Tutor</button><small>Illustrative explanation. The live AI service is not called in this preview.</small></aside>}
    headerExtra={<><QuizModeBar currentMode={quiz.quizMode} onModeChange={quiz.handleModeChange} examType="class1-water" onSettingsOpen={() => quiz.setSettingsOpen(true)} missedCount={quiz.missedCount} />{quiz.settingsOpen && <QuizSettingsDrawer totalQuestions={questions.length} onClose={() => quiz.setSettingsOpen(false)} settings={quiz.quizSettings} onApply={quiz.handleSettingsApply} />}</>}
  />;
}
const routes=[ ["/homepage","Homepage"], ["/equipment-lab","Equipment Lab"], ["/courses/oit","OIT course"], ["/pricing","Pricing"], ["/class1-water","Practice"], ["/flashcards","Flashcards"], ["/formulas-water1","Formulas"], ["/account","Account"], ["/", "Course finder"], ["/dashboard","Learner dashboard"], ["/team","Manager dashboard"], ["/admin","Admin"], ["/mock","Mock exam"], [`/continuing-education/${course.key}`,"CEU course"] ];
function scrollPreviewSection(id: string) {
  const element = document.getElementById(id);
  if(element) window.scrollTo({top:element.getBoundingClientRect().top + window.scrollY - 90,behavior:"instant"});
}
// Wouter's hash navigation inherits the previous search when the next route
// has no query. Drop the old section on return to Overview or Operators,
// preserving the prior history entry for Back and the current filter state.
function usePreviewLocation(): ReturnType<typeof useHashLocation> {
  const [path, navigate] = useHashLocation();
  return [path, (to, options) => {
    navigate(to, options);
    if (to.includes("?") || !window.location.search) return;
    const current = new URL(window.location.href);
    if (!current.searchParams.has("view")) return;
    current.searchParams.delete("view");
    window.history.replaceState(window.history.state, "", current);
  }];
}

function Preview() {
  const [path,navigate] = useLocation();
  const [ceuEpoch, setCeuEpoch] = useState(0);
  const view = path.split("?")[0];
  const equipment = view.startsWith("/equipment-lab/") ? findEquipment(view.slice("/equipment-lab/".length)) : undefined;
  useEffect(() => { window.scrollTo(0, 0); }, [view]);
  useEffect(() => { void queryClient.invalidateQueries({queryKey:[["auth", "me"]]}); }, [view]);
  useEffect(() => {
    const section = new URLSearchParams(path.split("?")[1] ?? "").get("previewSection");
    if(!section) return;
    const frame = requestAnimationFrame(() => scrollPreviewSection(section));
    return () => cancelAnimationFrame(frame);
  }, [path]);
  useEffect(() => {
    const onLink = (event: MouseEvent) => {
      const target = (event.target as Element).closest("a"); if(!target) return;
      const rawHref=target.getAttribute("href"); if(!rawHref || rawHref.startsWith("https:")) return;
      const href=rawHref.startsWith("#/") ? rawHref.slice(1) : rawHref;
      event.preventDefault();
      if(href.startsWith("/#")) {
        const section = href.slice(2);
        navigate(`/homepage?previewSection=${encodeURIComponent(section)}`);
        requestAnimationFrame(() => scrollPreviewSection(section));
        return;
      }
      if(href.startsWith("#")) {
        scrollPreviewSection(href.slice(1));
        return;
      }
      if(href.startsWith("/equipment-lab") || /^\/(?:courses|canada)\/[^/?]+(?:\?|$)/.test(href)) navigate(href);
      else if(href.includes("-exam") || href.includes("mock")) navigate("/mock");
      else if(href.startsWith("/continuing-education")) {
        const [route, params] = href.split("?");
        const suffix = params ? "?" + params : "";
        window.history.replaceState(null, "", window.location.pathname + suffix + "#" + route);
        window.location.reload();
      }
      else if(href.startsWith("/dashboard")) navigate("/dashboard");
      else if(href.startsWith("/team")) navigate("/team");
      else if(href.startsWith("/pricing")) navigate("/pricing");
      else if(href.startsWith("/admin")) navigate("/admin");
      else if(href.includes("flashcard")) navigate("/flashcards");
      else if(href.includes("formula")) navigate("/formulas-water1");
      else if(href === "/account") navigate("/account");
      else if(href.includes("?panel=notes")) { navigate("/class1-water?panel=notes"); }
      else if(href === "/") navigate("/");
      else navigate("/class1-water");
    };
    document.addEventListener("click",onLink); return () => document.removeEventListener("click",onLink);
  },[navigate]);
  return <>
    <header className="preview-review-bar"><div><strong>Echelon · Current product workspace</strong><span>Isolated sample data. No payments or customer records.</span></div><nav aria-label="Preview screens">{routes.map(([href,label]) => <button key={href} type="button" aria-pressed={view===href} onClick={() => navigate(href)}>{label}</button>)}</nav></header>
    <ErrorBoundary key={view}>{view === "/" ? <div className="marketing-workspace"><SiteNav currentPath="/" /><section className="landing-hero-section"><CoursePathHero /></section><main className="preview-course-surface"><CourseFinder /></main></div>
    :view === "/homepage" ? <div className="echelon-system-shell"><Landing /></div>
    :equipment ? <div className="echelon-system-shell"><EquipmentDetail equipment={equipment} /></div>
    :view.startsWith("/equipment-lab") ? <div className="echelon-system-shell"><EquipmentLab /></div>
    :view.startsWith("/courses/") || view.startsWith("/canada/") ? <div className="echelon-system-shell"><SeoLandingPage /></div>
    :view === "/pricing" ? <Pricing /> :view === "/dashboard" ? <StudentDashboard /> : view === "/team" ? <OrgDashboard />
    :view === "/admin" ? <Admin /> :view === "/account" ? <Account /> :view === "/formulas-water1" ? <FormulasWater1 />
    :view === "/flashcards" ? <FlashcardShell questions={questions} examName="Class 1 Water Treatment" examType="class1-water" backPath="/class1-water" modules={["Coagulation & Flocculation", "Sedimentation"]} />
    :view === "/continuing-education-demo" ? <CeuOperatorLessonDemo />
    :view === "/continuing-education" ? <ContinuingEducation />
    :view.startsWith("/continuing-education/") ? <><div className="preview-ceu-tools"><button onClick={() => { resetPreviewCourse(); setCeuEpoch(epoch => epoch + 1); }}>Preview final exam with completed sample modules</button></div><ContinuingEducationCourse key={ceuEpoch} /></>
    :view === "/mock" ? <MockExamShell title="Class 1 Water · Mock exam preview" badge="ONTARIO CLASS 1" examQuestions={10} examDuration={3600} passThreshold={.7} moduleTargets={{"Coagulation & Flocculation":10}} moduleColors={{"Coagulation & Flocculation":{bg:"#eff6ff",color:"#1d4ed8"}}} productKey="class1-water" currentPath="/class1-water-exam" practicePath="/class1-water" practiceLabel="Return to practice" freeAccess />
    :<PracticePreview />}</ErrorBoundary>
  </>;
}
createRoot(document.getElementById("root")!).render(<trpc.Provider client={client} queryClient={queryClient}><QueryClientProvider client={queryClient}><ThemeProvider defaultTheme="light"><TooltipProvider><Router hook={usePreviewLocation} hrefs={href => "#" + href}><Preview /></Router><Toaster /></TooltipProvider></ThemeProvider></QueryClientProvider></trpc.Provider>);
