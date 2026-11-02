import { useState, useEffect } from "react";
import Nav from "./components/Nav";
import Landing from "./pages/Landing";
import Auth from "./pages/Auth";
import TraineeDashboard from "./pages/TraineeDashboard";
import InstructorDashboard from "./pages/InstructorDashboard";
import OrgDashboard from "./pages/OrgDashboard";
import LiveCPR, { type SessionResult } from "./pages/LiveCPR";
import LiveSession from "./pages/LiveSession";
import SessionResultPage from "./pages/SessionResult";
import Courses from "./pages/Courses";
import Consent from "./pages/Consent";
import Retention from "./pages/Retention";
import { getTechnique } from "./data/curriculum";

type Role = "trainee" | "instructor" | "org";
type Lang = "en" | "rw";
type Page =
  | "landing"
  | "auth"
  | "trainee-dashboard"
  | "instructor-dashboard"
  | "org-dashboard"
  | "live-cpr"
  | "live-session"
  | "session-result"
  | "courses"
  | "consent"
  | "retention";

export default function App() {
  const [page, setPage] = useState<Page>("landing");
  const [role, setRole] = useState<Role | null>(null);
  const [lang, setLang] = useState<Lang>("en");
  const [dark, setDark] = useState(false);
  const [sessionResult, setSessionResult] = useState<SessionResult | null>(null);
  const [activeCourse, setActiveCourse] = useState("cpr");
  // Consent is asked once, before the first assessment of the session — not at
  // sign-up, where it would be buried under everything else being asked at once.
  const [consented, setConsented] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (dark) root.classList.add("dark");
    else root.classList.remove("dark");
  }, [dark]);

  function dashboardFor(r: Role | null): Page {
    if (r === "trainee") return "trainee-dashboard";
    if (r === "instructor") return "instructor-dashboard";
    return "org-dashboard";
  }

  function handleAuth(r: Role) {
    setRole(r);
    setPage(dashboardFor(r));
  }

  function handleSignOut() {
    setRole(null);
    setConsented(false);
    setPage("landing");
  }

  /** CPR is scored on continuous motion; the V2 techniques on an ordered sequence. */
  function sessionPageFor(course: string): Page {
    const technique = getTechnique(course);
    return technique?.mode === "sequence" ? "live-session" : "live-cpr";
  }

  function handleStartSession(course: string) {
    setActiveCourse(course);
    if (!consented) {
      setPage("consent");
      return;
    }
    setPage(sessionPageFor(course));
  }

  function handleConsentAccept() {
    setConsented(true);
    setPage(sessionPageFor(activeCourse));
  }

  function handleSessionComplete(result: SessionResult) {
    setSessionResult(result);
    setPage("session-result");
  }

  function handleRetry() {
    setPage(sessionPageFor(activeCourse));
  }

  function handleDone() {
    setPage(dashboardFor(role));
  }

  function handleNav(p: string) {
    setPage(p as Page);
  }

  function backToDashboard() {
    setPage(dashboardFor(role));
  }

  const inLiveSession = page === "live-cpr" || page === "live-session";
  const showNav = !inLiveSession;

  return (
    <div className="min-h-full" style={{ background: "var(--background)" }}>
      {showNav && (
        <Nav
          page={page}
          role={role}
          lang={lang}
          dark={dark}
          onNav={handleNav}
          onLang={() => setLang((l) => (l === "en" ? "rw" : "en"))}
          onDark={() => setDark((d) => !d)}
          onSignOut={handleSignOut}
        />
      )}

      {page === "landing" && (
        <Landing lang={lang} onGetStarted={() => setPage("auth")} />
      )}

      {page === "auth" && (
        <Auth lang={lang} onAuth={handleAuth} />
      )}

      {page === "trainee-dashboard" && (
        <TraineeDashboard lang={lang} onStartSession={handleStartSession} onNav={handleNav} />
      )}

      {page === "instructor-dashboard" && (
        <InstructorDashboard lang={lang} onStartSession={handleStartSession} onNav={handleNav} />
      )}

      {page === "org-dashboard" && (
        <OrgDashboard lang={lang} onNav={handleNav} />
      )}

      {page === "courses" && (
        <Courses lang={lang} onStartSession={handleStartSession} />
      )}

      {page === "retention" && <Retention lang={lang} />}

      {page === "consent" && (
        <Consent lang={lang} onAccept={handleConsentAccept} onDecline={backToDashboard} />
      )}

      {inLiveSession && (
        <div>
          {/* Minimal nav for live session */}
          <div className="fixed top-0 left-0 right-0 z-50 h-14 flex items-center px-4 gap-3"
            style={{ background: "#0D0914", borderBottom: "1px solid rgba(196,158,214,0.12)" }}>
            <button onClick={backToDashboard} className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: "var(--primary)" }}>
                <svg className="w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
                </svg>
              </div>
              <span className="font-display font-700 text-sm tracking-wider text-white">NOVICE</span>
            </button>
            <div className="ml-2 text-xs font-mono px-2.5 py-1 rounded-full uppercase tracking-wider"
              style={{ background: "rgba(239,68,68,0.2)", color: "#ef4444" }}>
              ● {lang === "en" ? "Live session" : "Inama nzima"}
            </div>
            <div className="ml-auto flex items-center gap-2">
              <button onClick={() => setLang((l) => l === "en" ? "rw" : "en")}
                className="text-xs font-mono px-2 py-1 rounded border"
                style={{ borderColor: "rgba(196,158,214,0.2)", color: "rgba(240,232,250,0.6)", background: "rgba(255,255,255,0.04)" }}>
                {lang === "en" ? "RW" : "EN"}
              </button>
            </div>
          </div>

          {page === "live-cpr" ? (
            <LiveCPR
              lang={lang}
              onComplete={handleSessionComplete}
              onCancel={backToDashboard}
            />
          ) : (
            <LiveSession
              lang={lang}
              techniqueId={activeCourse}
              onComplete={handleSessionComplete}
              onCancel={backToDashboard}
            />
          )}
        </div>
      )}

      {page === "session-result" && sessionResult && (
        <SessionResultPage
          lang={lang}
          result={sessionResult}
          onRetry={handleRetry}
          onDone={handleDone}
        />
      )}

    </div>
  );
}
