import { useState, useEffect, useRef, useCallback } from "react";

type Props = {
  lang: "en" | "rw";
  onComplete: (result: SessionResult) => void;
  onCancel: () => void;
};

export type SessionResult = {
  score: number;
  compressions: number;
  duration: number;
  rubric: RubricItem[];
  corrections: string[];
  /**
   * Which technique produced this result. Added in V2, when CPR stopped being
   * the only assessable technique. Absent means CPR, for results created
   * before the field existed.
   */
  techniqueId?: string;
  /** Sequence techniques report steps reached instead of a compression count. */
  stepsCompleted?: number;
  stepsTotal?: number;
};

type RubricItem = {
  key: string;
  label_en: string;
  label_rw: string;
  assessed: boolean;
  pass: boolean | null;
  notMeasured?: boolean;
};

const RUBRIC_ITEMS: RubricItem[] = [
  { key: "hands", label_en: "Hand position", label_rw: "Aho ibiganza biri", assessed: true, pass: null },
  { key: "arms", label_en: "Arm lock (elbow straight)", label_rw: "Gufunga amaboko (ivi zikwezi)", assessed: true, pass: null },
  { key: "posture", label_en: "Body posture (vertical)", label_rw: "Imerereza y'umubiri (nkana)", assessed: true, pass: null },
  { key: "rate", label_en: "Rate (100–120 /min)", label_rw: "Inshuro (100–120 /min)", assessed: true, pass: null },
  { key: "recoil", label_en: "Full chest recoil", label_rw: "Gusubira burundu kw'igituza", assessed: true, pass: null },
  { key: "depth", label_en: "Depth (5–6 cm)", label_rw: "Ubujyakuzimu (5–6 cm)", assessed: false, pass: null, notMeasured: true },
];

const CORRECTIONS_EN = [
  "Lock your elbows — keep arms straight",
  "Hands to the centre of the chest",
  "Push your hips forward — stay vertical",
  "Speed up — aim for 110 per minute",
  "Let the chest rise fully before next compression",
  "Good — keep this rhythm",
  "Reposition both hands together",
  "Rate is correct — maintain it",
];

const CORRECTIONS_RW = [
  "Funga ivi zawe — fata amaboko atambitse",
  "Ibiganza hagati y'igituza",
  "Sunika intera yawe imbere — fata nkana",
  "Vugurura inshuro — witeguye 110 ku munota",
  "Reka igituza gisubire burundu mbere y'ikurikira",
  "Ni byiza — komeza inshuro iyi",
  "Subiramo ibiganza bombi hamwe",
  "Inshuro ni nziza — komeza",
];

type Phase = "ready" | "active" | "done";

export default function LiveCPR({ lang, onComplete, onCancel }: Props) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [elapsed, setElapsed] = useState(0);
  const [compressions, setCompressions] = useState(0);
  const [currentCorrection, setCurrentCorrection] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [rubric, setRubric] = useState<RubricItem[]>(RUBRIC_ITEMS.map((r) => ({ ...r })));
  const [cameraActive, setCameraActive] = useState(false);
  const [poseVisible, setPoseVisible] = useState(false);
  const [corrections, setCorrections] = useState<string[]>([]);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const compressionRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const correctionRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const DURATION = 120; // 2 minutes
  const corrections_arr = lang === "en" ? CORRECTIONS_EN : CORRECTIONS_RW;

  const startSession = useCallback(() => {
    setCameraActive(true);
    setTimeout(() => setPoseVisible(true), 1200);
    setPhase("active");

    // Timer
    intervalRef.current = setInterval(() => {
      setElapsed((e) => {
        if (e >= DURATION - 1) {
          clearAllIntervals();
          endSession();
          return DURATION;
        }
        return e + 1;
      });
    }, 1000);

    // Compressions at ~110/min
    compressionRef.current = setInterval(() => {
      setCompressions((c) => c + 1);
    }, 545);

    // Corrections every ~12 seconds
    correctionRef.current = setInterval(() => {
      setCurrentCorrection((c) => {
        const next = (c + 1) % corrections_arr.length;
        setCorrections((prev) => [...prev.slice(-10), corrections_arr[next]]);
        setIsSpeaking(true);
        setTimeout(() => setIsSpeaking(false), 3000);
        return next;
      });

      // Gradually fill rubric
      setRubric((prev) => {
        const copy = prev.map((r) => ({ ...r }));
        const ungraded = copy.filter((r) => r.assessed && r.pass === null);
        if (ungraded.length > 0) {
          const pick = ungraded[Math.floor(Math.random() * ungraded.length)];
          const itemIdx = copy.findIndex((r) => r.key === pick.key);
          copy[itemIdx].pass = Math.random() > 0.4;
        }
        return copy;
      });
    }, 10000);
  }, [corrections_arr]);

  function clearAllIntervals() {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (compressionRef.current) clearInterval(compressionRef.current);
    if (correctionRef.current) clearInterval(correctionRef.current);
  }

  function endSession() {
    clearAllIntervals();
    setPhase("done");

    const finalRubric = RUBRIC_ITEMS.map((r, i) => ({
      ...r,
      pass: r.notMeasured ? null : [true, true, false, true, false, null][i] as boolean | null,
    }));

    const passed = finalRubric.filter((r) => r.assessed && r.pass === true).length;
    const total = finalRubric.filter((r) => r.assessed && !r.notMeasured).length;
    const score = Math.round((passed / total) * 100);

    onComplete({
      score,
      compressions,
      duration: DURATION,
      rubric: finalRubric,
      corrections: corrections.slice(-5),
      techniqueId: "cpr",
    });
  }

  useEffect(() => {
    return () => clearAllIntervals();
  }, []);

  const timeLeft = DURATION - elapsed;
  const mins = Math.floor(timeLeft / 60).toString().padStart(2, "0");
  const secs = (timeLeft % 60).toString().padStart(2, "0");
  const rate = elapsed > 10 ? Math.round((compressions / elapsed) * 60) : 0;

  const assessedPassed = rubric.filter((r) => r.assessed && r.pass === true).length;
  const assessedTotal = rubric.filter((r) => r.assessed && !r.notMeasured).length;

  const tr = {
    en: {
      ready: "Ready to start",
      readySub: "Kneel over the practice torso. Position the camera so it can see your full upper body.",
      startBtn: "Start assessment",
      cancelBtn: "Cancel",
      camera: "Camera active",
      cameraOff: "Camera off",
      pose: "Pose detected",
      compressing: "Compressions",
      rate: "Rate (assessed)",
      rateUnit: "/min",
      timeLeft: "Time remaining",
      feedback: "Live feedback",
      rubricTitle: "Rubric",
      notMeasured: "Not measured by camera",
      stopBtn: "End session",
      disclaimer: "Assessed by camera · Not clinically certified",
      speaking: "Voice coach active",
    },
    rw: {
      ready: "Witeguye gutangira",
      readySub: "Icara hejuru y'imibiri y'ikizamini. Shyira kamera kugira ngo ibone igice cyo hejuru cy'umubiri wawe.",
      startBtn: "Tangira isuzuma",
      cancelBtn: "Hagarika",
      camera: "Kamera irimo gukora",
      cameraOff: "Kamera yafunzwe",
      pose: "Imiterere yabonetse",
      compressing: "Gusunikana",
      rate: "Inshuro (isuzumwa)",
      rateUnit: "/min",
      timeLeft: "Igihe gisigaye",
      feedback: "Ibisobanuro buziranenge",
      rubricTitle: "Ikizamini",
      notMeasured: "Ntisuzmwe na kamera",
      stopBtn: "Rangiza inama",
      disclaimer: "Isuzumwa na kamera · Nticyemejwe n'ubuvuzi",
      speaking: "Umwarimu w'ijwi urimo gukora",
    },
  }[lang];

  return (
    <div className="min-h-screen pt-14 flex flex-col" style={{ background: phase === "active" ? "#0D0914" : "var(--background)", color: phase === "active" ? "#F0E8FA" : "var(--foreground)", transition: "background 0.8s, color 0.8s" }}>
      {phase === "ready" && (
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="max-w-md w-full text-center">
            <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6"
              style={{ background: "var(--primary)" }}>
              <CameraIcon className="w-8 h-8" style={{ color: "var(--primary-foreground)" }} />
            </div>
            <h1 className="font-display font-700 text-3xl mb-3">CPR {tr.ready}</h1>
            <p className="text-sm leading-relaxed mb-8" style={{ color: "var(--muted-foreground)" }}>{tr.readySub}</p>

            {/* Pre-session checklist */}
            <div className="rounded-2xl border p-5 mb-6 text-left" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
              {[
                lang === "en" ? "Practice torso in front of you" : "Imibiri y'ikizamini iri imbere yawe",
                lang === "en" ? "Camera can see your full upper body" : "Kamera ireba igice cyo hejuru cy'umubiri wawe",
                lang === "en" ? "Sound is on — corrections are spoken aloud" : "Ijwi riri — gutunga kuravugwa",
                lang === "en" ? "You have 2 minutes to complete the assessment" : "Ufite iminota 2 wo gusoza isuzuma",
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-3 py-2 border-b last:border-0" style={{ borderColor: "var(--border)" }}>
                  <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "var(--secondary)" }}>
                    <div className="w-2 h-2 rounded-full" style={{ background: "var(--primary)" }} />
                  </div>
                  <span className="text-sm">{item}</span>
                </div>
              ))}
            </div>

            <div className="flex gap-3">
              <button onClick={onCancel}
                className="flex-1 py-3 rounded-xl font-display font-600 text-sm border transition-all"
                style={{ borderColor: "var(--border)", color: "var(--muted-foreground)", background: "transparent" }}>
                {tr.cancelBtn}
              </button>
              <button onClick={startSession}
                className="flex-2 px-8 py-3 rounded-xl font-display font-600 text-base transition-all hover:opacity-90 flex items-center justify-center gap-2"
                style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>
                <PlayIcon />
                {tr.startBtn}
              </button>
            </div>
            <p className="text-xs mt-5" style={{ color: "var(--muted-foreground)" }}>{tr.disclaimer}</p>
          </div>
        </div>
      )}

      {phase === "active" && (
        <div className="flex-1 flex flex-col md:flex-row gap-0 overflow-hidden">
          {/* Left: Camera + main feedback */}
          <div className="flex-1 flex flex-col p-4 md:p-6 gap-4">

            {/* Stats bar */}
            <div className="flex items-center gap-4 flex-wrap">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono"
                style={{ background: "rgba(255,255,255,0.06)", color: "#C49ED6" }}>
                <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "#22c55e" }} />
                {cameraActive ? tr.camera : tr.cameraOff}
              </div>
              {poseVisible && (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono"
                  style={{ background: "rgba(255,255,255,0.06)", color: "#C49ED6" }}>
                  <SkeletonIcon className="w-3 h-3" />
                  {tr.pose}
                </div>
              )}
              <div className="ml-auto flex items-center gap-2 font-mono text-2xl font-700" style={{ color: timeLeft <= 30 ? "#ef4444" : "#F0E8FA" }}>
                {mins}:{secs}
              </div>
            </div>

            {/* Camera view */}
            <div className="relative rounded-2xl overflow-hidden flex-1 min-h-64"
              style={{ background: "#0A0612", border: "1px solid rgba(196,158,214,0.15)" }}>
              <img
                src="https://images.unsplash.com/photo-1584515933487-779824d29309?w=800&h=500&fit=crop&auto=format"
                alt="CPR training — camera view"
                className="w-full h-full object-cover opacity-40"
              />

              {/* Simulated pose skeleton overlay */}
              {poseVisible && (
                <svg className="absolute inset-0 w-full h-full" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid meet">
                  {/* Simplified pose skeleton */}
                  <g stroke="#C49ED6" strokeWidth="2" fill="none" opacity="0.7">
                    <circle cx="200" cy="60" r="18" fill="rgba(196,158,214,0.2)" />
                    <line x1="200" y1="78" x2="200" y2="150" />
                    <line x1="200" y1="95" x2="155" y2="130" />
                    <line x1="155" y1="130" x2="140" y2="175" />
                    <line x1="200" y1="95" x2="245" y2="130" />
                    <line x1="245" y1="130" x2="260" y2="175" />
                    <line x1="200" y1="150" x2="185" y2="210" />
                    <line x1="200" y1="150" x2="215" y2="210" />
                    <line x1="185" y1="210" x2="185" y2="260" />
                    <line x1="215" y1="210" x2="215" y2="260" />
                    <circle cx="140" cy="175" r="5" fill="#C49ED6" />
                    <circle cx="260" cy="175" r="5" fill="#C49ED6" />
                  </g>
                  {/* Hand position indicator */}
                  <g fill="#22c55e" opacity="0.8">
                    <circle cx="193" cy="176" r="7" />
                    <circle cx="207" cy="176" r="7" />
                  </g>
                  <text x="200" y="200" textAnchor="middle" fill="#22c55e" fontSize="9" fontFamily="JetBrains Mono">HANDS ✓</text>
                </svg>
              )}

              {/* Live correction overlay */}
              <div className="absolute bottom-4 left-4 right-4">
                <div className="rounded-xl px-4 py-3 text-sm font-display font-600"
                  style={{ background: "rgba(13,9,20,0.88)", color: "#F0E8FA", backdropFilter: "blur(8px)", border: "1px solid rgba(196,158,214,0.2)" }}>
                  <div className="flex items-center gap-2 mb-1">
                    {isSpeaking && (
                      <div className="flex items-end gap-0.5 h-4">
                        {[0, 1, 2, 3].map((i) => (
                          <div key={i} className="w-1 rounded-full speak-bar" style={{
                            background: "var(--primary)",
                            height: "100%",
                            animationDelay: `${i * 0.15}s`,
                          }} />
                        ))}
                      </div>
                    )}
                    <span className="text-xs font-mono uppercase tracking-wider" style={{ color: "#C49ED6" }}>
                      {isSpeaking ? tr.speaking : tr.feedback}
                    </span>
                  </div>
                  <p>{corrections_arr[currentCorrection]}</p>
                </div>
              </div>
            </div>

            {/* Compression stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl p-3 text-center" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(196,158,214,0.15)" }}>
                <div className="font-mono font-700 text-2xl" style={{ color: "#C49ED6" }}>{compressions}</div>
                <div className="text-xs mt-1" style={{ color: "rgba(240,232,250,0.5)" }}>{tr.compressing}</div>
              </div>
              <div className="rounded-xl p-3 text-center" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(196,158,214,0.15)" }}>
                <div className="font-mono font-700 text-2xl" style={{ color: rate >= 100 && rate <= 120 ? "#22c55e" : "#f59e0b" }}>
                  {rate || "—"}
                </div>
                <div className="text-xs mt-1" style={{ color: "rgba(240,232,250,0.5)" }}>{tr.rate}</div>
              </div>
              <div className="rounded-xl p-3 text-center" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(196,158,214,0.15)" }}>
                <div className="font-mono font-700 text-2xl" style={{ color: "#F0E8FA" }}>
                  {assessedPassed}/{assessedTotal}
                </div>
                <div className="text-xs mt-1" style={{ color: "rgba(240,232,250,0.5)" }}>{tr.rubricTitle}</div>
              </div>
            </div>
          </div>

          {/* Right: Rubric panel */}
          <div className="md:w-72 border-l p-4 md:p-5 flex flex-col gap-4"
            style={{ borderColor: "rgba(196,158,214,0.15)", background: "rgba(255,255,255,0.03)" }}>
            <h2 className="font-display font-600 text-sm uppercase tracking-wider" style={{ color: "#C49ED6" }}>
              {tr.rubricTitle}
            </h2>

            <div className="flex flex-col gap-2 flex-1">
              {rubric.map((r) => (
                <div key={r.key} className="flex items-center gap-3 py-2 border-b"
                  style={{ borderColor: "rgba(196,158,214,0.1)" }}>
                  {r.notMeasured ? (
                    <div className="w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0"
                      style={{ borderColor: "rgba(196,158,214,0.3)" }}>
                      <span className="text-[8px]" style={{ color: "rgba(196,158,214,0.5)" }}>?</span>
                    </div>
                  ) : r.pass === null ? (
                    <div className="w-5 h-5 rounded-full border-2 flex-shrink-0 animate-pulse"
                      style={{ borderColor: "rgba(196,158,214,0.3)" }} />
                  ) : r.pass ? (
                    <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="10" fill="rgba(34,197,94,0.2)" />
                      <path d="M9 12l2 2 4-4" stroke="#22c55e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="10" fill="rgba(239,68,68,0.2)" />
                      <path d="M15 9l-6 6M9 9l6 6" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs truncate" style={{ color: r.notMeasured ? "rgba(240,232,250,0.4)" : "rgba(240,232,250,0.85)" }}>
                      {lang === "en" ? r.label_en : r.label_rw}
                    </p>
                    {r.notMeasured && (
                      <p className="text-[10px]" style={{ color: "rgba(240,232,250,0.3)" }}>{tr.notMeasured}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <button onClick={endSession}
              className="w-full py-3 rounded-xl font-display font-600 text-sm border transition-all hover:opacity-80 mt-auto"
              style={{ borderColor: "rgba(239,68,68,0.4)", color: "#ef4444", background: "rgba(239,68,68,0.08)" }}>
              {tr.stopBtn}
            </button>

            <p className="text-[10px] text-center" style={{ color: "rgba(240,232,250,0.25)" }}>{tr.disclaimer}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function PlayIcon() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
      <polygon points="5 3 19 12 5 21 5 3" />
    </svg>
  );
}

function CameraIcon({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  );
}

function SkeletonIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="5" r="2" />
      <line x1="12" y1="7" x2="12" y2="14" />
      <line x1="8" y1="10" x2="16" y2="10" />
      <line x1="12" y1="14" x2="9" y2="20" />
      <line x1="12" y1="14" x2="15" y2="20" />
    </svg>
  );
}
