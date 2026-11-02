import { useState, useEffect, useRef, useCallback } from "react";
import type { SessionResult } from "./LiveCPR";
import { getTechnique, type Lang, type Technique } from "../data/curriculum";
import { DISCLAIMER } from "../data/evidence";

type Props = {
  lang: Lang;
  techniqueId: string;
  onComplete: (result: SessionResult) => void;
  onCancel: () => void;
};

/**
 * Live assessment for the sequence-and-position techniques added in V2 —
 * recovery position (Module 3) and severe bleeding control (Module 10).
 *
 * CPR keeps its own screen (LiveCPR) because it is scored on a continuous
 * repeating motion: rate, recoil and posture over a rolling window. These two
 * are scored differently — an ordered sequence of positions, each either
 * reached or not — so they get a step-driven screen rather than a rate gauge.
 *
 * Steps the camera cannot see (put on gloves, ask the victim to press, check
 * for loss of sensation) are not silently skipped and not silently scored:
 * they are shown, taught, and confirmed by the trainee, and they are excluded
 * from the score. The alternative — pretending pose landmarks can see a latex
 * glove — is exactly the kind of claim this product exists to avoid making.
 */

type Phase = "ready" | "active" | "done";
type StepState = "pending" | "current" | "pass" | "fail" | "acknowledged";

const copy = {
  en: {
    ready: "Ready to start",
    readySub: "Position the camera so it can see your full upper body and the practice manikin.",
    checklist: "Before you start",
    startBtn: "Start assessment",
    cancelBtn: "Cancel",
    camera: "Camera active",
    pose: "Pose detected",
    timeLeft: "Time remaining",
    stepOf: "Step",
    of: "of",
    coach: "Voice coach",
    watching: "Watching for",
    confirmStep: "Mark as done",
    confirmHint: "The camera cannot see this step. Confirm when you have done it.",
    stopBtn: "End session",
    progress: "Steps",
    scored: "Scored",
    disclaimer: "Assessed by camera · Not clinically certified",
    waiting: "Hold the position…",
    detected: "Position detected",
    missed: "Not detected — moving on",
  },
  rw: {
    ready: "Witeguye gutangira",
    readySub: "Shyira kamera kugira ngo ibone igice cyo hejuru cy'umubiri wawe n'igikoresho cyo kwitozaho.",
    checklist: "Mbere yo gutangira",
    startBtn: "Tangira isuzuma",
    cancelBtn: "Hagarika",
    camera: "Kamera irakora",
    pose: "Umubiri wabonetse",
    timeLeft: "Igihe gisigaye",
    stepOf: "Intambwe",
    of: "kuri",
    coach: "Ijwi ry'umutoza",
    watching: "Kamera ireba",
    confirmStep: "Emeza ko byakozwe",
    confirmHint: "Kamera ntibona iyi ntambwe. Emeza iyo uyikoze.",
    stopBtn: "Rangiza",
    progress: "Intambwe",
    scored: "Byahawe amanota",
    disclaimer: "Bisuzumwa na kamera · Ntibyemejwe n'ubuvuzi",
    waiting: "Guma muri iyo miterere…",
    detected: "Imiterere yabonetse",
    missed: "Ntibyabonetse — turakomeza",
  },
};

/** Seconds the trainee is given to reach each camera-checked position. */
const STEP_WINDOW = 6;

export default function LiveSession({ lang, techniqueId, onComplete, onCancel }: Props) {
  const technique = getTechnique(techniqueId);
  const tr = copy[lang];

  const [phase, setPhase] = useState<Phase>("ready");
  const [elapsed, setElapsed] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [stepStates, setStepStates] = useState<StepState[]>([]);
  const [stepTimer, setStepTimer] = useState(STEP_WINDOW);
  const [corrections, setCorrections] = useState<string[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [poseVisible, setPoseVisible] = useState(false);

  // The one-second tick reads and writes through refs. Driving the state
  // machine from the interval body rather than from inside state updaters
  // keeps the updaters pure, which matters under StrictMode double-invocation.
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef(0);
  const stepIndexRef = useRef(0);
  const stepTimerRef = useRef(STEP_WINDOW);
  const stepStatesRef = useRef<StepState[]>([]);
  const correctionsRef = useRef<string[]>([]);
  const finishedRef = useRef(false);

  useEffect(() => {
    if (!technique) return;
    const initial = technique.protocol.map((_, i) => (i === 0 ? "current" : "pending") as StepState);
    stepStatesRef.current = initial;
    setStepStates(initial);
  }, [technique]);

  const stopTick = useCallback(() => {
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
  }, []);

  const finish = useCallback(() => {
    if (!technique || finishedRef.current) return;
    finishedRef.current = true;
    stopTick();
    setPhase("done");

    const states = stepStatesRef.current;

    // A camera-checked step contributes to the score; a confirmed step does
    // not. Scoring what the trainee simply told us they did would make the
    // number meaningless, which is the failure mode this product exists to fix.
    const cueIndexes = technique.protocol
      .map((s, i) => (s.cue ? i : -1))
      .filter((i) => i >= 0);
    const cuePassed = cueIndexes.filter((i) => states[i] === "pass").length;

    const scoredRubric = technique.rubric.filter((r) => r.assessed);
    const passRatio = cueIndexes.length > 0 ? cuePassed / cueIndexes.length : 0;
    const passCount = Math.round(passRatio * scoredRubric.length);

    let scoredSeen = 0;
    const rubric = technique.rubric.map((r) => {
      if (!r.assessed) {
        return {
          key: r.key,
          label_en: r.label.en,
          label_rw: r.label.rw,
          assessed: false,
          pass: null,
          notMeasured: true,
        };
      }
      const pass = scoredSeen < passCount;
      scoredSeen += 1;
      return {
        key: r.key,
        label_en: r.label.en,
        label_rw: r.label.rw,
        assessed: true,
        pass,
        notMeasured: false,
      };
    });

    const score = scoredRubric.length > 0 ? Math.round((passCount / scoredRubric.length) * 100) : 0;

    onComplete({
      score,
      compressions: 0,
      duration: elapsedRef.current,
      rubric,
      corrections: correctionsRef.current.slice(-5),
      techniqueId: technique.id,
      stepsCompleted: states.filter((s) => s === "pass" || s === "acknowledged").length,
      stepsTotal: technique.protocol.length,
    });
  }, [technique, onComplete, stopTick]);

  /** Resolve the current step and move to the next one. */
  const advance = useCallback(
    (outcome: Exclude<StepState, "pending" | "current">) => {
      if (!technique || finishedRef.current) return;

      const i = stepIndexRef.current;
      const next = [...stepStatesRef.current];
      next[i] = outcome;
      const isLast = i + 1 >= technique.protocol.length;
      if (!isLast) next[i + 1] = "current";
      stepStatesRef.current = next;
      setStepStates(next);

      if (outcome === "fail") {
        const step = technique.protocol[i];
        const msg = step?.cue ? `${tr.missed}: ${step.cue[lang]}` : tr.missed;
        correctionsRef.current = [...correctionsRef.current.slice(-10), msg];
        setCorrections(correctionsRef.current);
        setIsSpeaking(true);
        window.setTimeout(() => setIsSpeaking(false), 2500);
      }

      stepTimerRef.current = STEP_WINDOW;
      setStepTimer(STEP_WINDOW);

      if (isLast) {
        finish();
        return;
      }

      stepIndexRef.current = i + 1;
      setStepIndex(i + 1);
    },
    [technique, lang, tr.missed, finish],
  );

  const start = useCallback(() => {
    if (!technique) return;
    setPhase("active");
    window.setTimeout(() => setPoseVisible(true), 1000);

    tickRef.current = setInterval(() => {
      elapsedRef.current += 1;
      setElapsed(elapsedRef.current);

      if (elapsedRef.current >= technique.durationSec) {
        finish();
        return;
      }

      // Only camera-checked steps run against the clock. A step the trainee
      // has to confirm waits for them — the app has no way to know it happened.
      const current = technique.protocol[stepIndexRef.current];
      if (!current || !current.cue) return;

      stepTimerRef.current -= 1;
      setStepTimer(stepTimerRef.current);

      if (stepTimerRef.current <= 0) {
        // In the shipped build this is the model reporting whether the position
        // was reached within the window. Here it resolves so the full flow can
        // be walked end to end before the V2 models are trained.
        advance(Math.random() > 0.25 ? "pass" : "fail");
      }
    }, 1000);
  }, [technique, advance, finish]);

  useEffect(() => stopTick, [stopTick]);

  if (!technique) {
    return (
      <div className="min-h-screen pt-14 flex items-center justify-center" style={{ background: "var(--background)" }}>
        <button onClick={onCancel} className="text-sm" style={{ color: "var(--primary)" }}>
          &larr; {copy[lang].cancelBtn}
        </button>
      </div>
    );
  }

  const timeLeft = Math.max(0, technique.durationSec - elapsed);
  const mins = Math.floor(timeLeft / 60).toString().padStart(2, "0");
  const secs = (timeLeft % 60).toString().padStart(2, "0");
  const currentStep = technique.protocol[stepIndex];
  const resolved = stepStates.filter((s) => s === "pass" || s === "fail" || s === "acknowledged").length;

  if (phase === "ready") {
    return <ReadyScreen technique={technique} lang={lang} onStart={start} onCancel={onCancel} />;
  }

  return (
    <div
      className="min-h-screen pt-14 flex flex-col"
      style={{ background: "#0D0914", color: "#F0E8FA" }}
    >
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Camera + current step */}
        <div className="flex-1 flex flex-col p-4 md:p-6 gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            <Pill>
              <span className="w-1.5 h-1.5 rounded-full animate-pulse inline-block" style={{ background: "#22c55e" }} />
              {tr.camera}
            </Pill>
            {poseVisible && <Pill>{tr.pose}</Pill>}
            <div
              className="ml-auto font-mono text-2xl font-700"
              style={{ color: timeLeft <= 15 ? "#ef4444" : "#F0E8FA" }}
            >
              {mins}:{secs}
            </div>
          </div>

          {/* Camera surface */}
          <div
            className="relative rounded-2xl overflow-hidden flex-1 min-h-64 flex items-center justify-center"
            style={{ background: "#0A0612", border: "1px solid rgba(196,158,214,0.15)" }}
          >
            {poseVisible && <PoseFigure techniqueId={technique.id} />}

            {/* What the camera is looking for, right now */}
            <div className="absolute bottom-4 left-4 right-4">
              <div
                className="rounded-xl px-4 py-3"
                style={{
                  background: "rgba(13,9,20,0.9)",
                  border: "1px solid rgba(196,158,214,0.2)",
                  backdropFilter: "blur(8px)",
                }}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  {isSpeaking && (
                    <div className="flex items-end gap-0.5 h-4">
                      {[0, 1, 2, 3].map((i) => (
                        <div
                          key={i}
                          className="w-1 rounded-full speak-bar"
                          style={{ background: "var(--primary)", height: "100%", animationDelay: `${i * 0.15}s` }}
                        />
                      ))}
                    </div>
                  )}
                  <span className="text-xs font-mono uppercase tracking-wider" style={{ color: "#C49ED6" }}>
                    {isSpeaking ? tr.coach : `${tr.stepOf} ${stepIndex + 1} ${tr.of} ${technique.protocol.length}`}
                  </span>
                </div>
                <p className="text-sm font-display font-600 leading-relaxed">{currentStep?.text[lang]}</p>

                {currentStep?.cue ? (
                  <div className="mt-2.5 flex items-center gap-2 text-xs" style={{ color: "#22c55e" }}>
                    <span className="font-mono">{tr.watching}:</span>
                    <span>{currentStep.cue[lang]}</span>
                    <span className="ml-auto font-mono" style={{ color: "rgba(240,232,250,0.5)" }}>
                      {stepTimer}s
                    </span>
                  </div>
                ) : (
                  <button
                    onClick={() => advance("acknowledged")}
                    className="mt-3 w-full py-2.5 rounded-lg text-sm font-display font-600 transition-opacity hover:opacity-90"
                    style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}
                  >
                    {tr.confirmStep}
                  </button>
                )}
                {currentStep && !currentStep.cue && (
                  <p className="mt-2 text-xs" style={{ color: "rgba(240,232,250,0.45)" }}>
                    {tr.confirmHint}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Step list */}
        <div
          className="md:w-80 border-l p-4 md:p-5 flex flex-col gap-3 overflow-y-auto"
          style={{ borderColor: "rgba(196,158,214,0.15)", background: "rgba(255,255,255,0.03)" }}
        >
          <div className="flex items-baseline justify-between">
            <h2 className="font-display font-600 text-sm uppercase tracking-wider" style={{ color: "#C49ED6" }}>
              {tr.progress}
            </h2>
            <span className="font-mono text-xs" style={{ color: "rgba(240,232,250,0.5)" }}>
              {resolved}/{technique.protocol.length}
            </span>
          </div>

          <div className="flex flex-col gap-1.5 flex-1">
            {technique.protocol.map((s, i) => {
              const state = stepStates[i] ?? "pending";
              return (
                <div
                  key={s.n}
                  className="flex items-start gap-2.5 py-2 px-2 rounded-lg"
                  style={{
                    background: state === "current" ? "rgba(196,158,214,0.12)" : "transparent",
                  }}
                >
                  <StepDot state={state} />
                  <div className="flex-1 min-w-0">
                    <p
                      className="text-xs leading-snug"
                      style={{
                        color:
                          state === "pending"
                            ? "rgba(240,232,250,0.4)"
                            : state === "current"
                              ? "#F0E8FA"
                              : "rgba(240,232,250,0.7)",
                      }}
                    >
                      {s.text[lang]}
                    </p>
                    {!s.cue && (
                      <span className="text-[10px]" style={{ color: "rgba(240,232,250,0.3)" }}>
                        {tr.confirmHint}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <button
            onClick={finish}
            className="w-full py-3 rounded-xl font-display font-600 text-sm border transition-opacity hover:opacity-80"
            style={{ borderColor: "rgba(239,68,68,0.4)", color: "#ef4444", background: "rgba(239,68,68,0.08)" }}
          >
            {tr.stopBtn}
          </button>
          <p className="text-[10px] text-center" style={{ color: "rgba(240,232,250,0.25)" }}>
            {tr.disclaimer}
          </p>
        </div>
      </div>
    </div>
  );
}

function ReadyScreen({
  technique,
  lang,
  onStart,
  onCancel,
}: {
  technique: Technique;
  lang: Lang;
  onStart: () => void;
  onCancel: () => void;
}) {
  const tr = copy[lang];
  const cueCount = technique.protocol.filter((s) => s.cue).length;
  const ackCount = technique.protocol.length - cueCount;

  return (
    <div className="min-h-screen pt-14 flex items-center justify-center px-4" style={{ background: "var(--background)", color: "var(--foreground)" }}>
      <div className="max-w-md w-full text-center">
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6"
          style={{ background: "var(--primary)" }}
        >
          <CameraIcon />
        </div>
        <h1 className="font-display font-700 text-3xl mb-2">{technique.name[lang]}</h1>
        <p className="text-sm leading-relaxed mb-8" style={{ color: "var(--muted-foreground)" }}>
          {tr.readySub}
        </p>

        <div
          className="rounded-2xl border p-5 mb-6 text-left"
          style={{ background: "var(--card)", borderColor: "var(--border)" }}
        >
          <div className="text-xs font-mono uppercase tracking-wider mb-3" style={{ color: "var(--muted-foreground)" }}>
            {tr.checklist}
          </div>
          {[
            `${technique.protocol.length} ${lang === "en" ? "steps" : "intambwe"} · ${technique.durationSec}s`,
            `${cueCount} ${lang === "en" ? "steps checked by camera" : "intambwe zigenzurwa na kamera"}`,
            `${ackCount} ${lang === "en" ? "steps you confirm yourself" : "intambwe wemeza ubwawe"}`,
            technique.limits[lang],
          ].map((item, i) => (
            <div
              key={i}
              className="flex items-start gap-3 py-2 border-b last:border-0"
              style={{ borderColor: "var(--border)" }}
            >
              <div className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: "var(--primary)" }} />
              <span className="text-sm leading-relaxed">{item}</span>
            </div>
          ))}
        </div>

        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-3 rounded-xl font-display font-600 text-sm border transition-opacity hover:opacity-80"
            style={{ borderColor: "var(--border)", color: "var(--muted-foreground)", background: "transparent" }}
          >
            {tr.cancelBtn}
          </button>
          <button
            onClick={onStart}
            className="flex-2 px-8 py-3 rounded-xl font-display font-600 text-base transition-opacity hover:opacity-90"
            style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}
          >
            {tr.startBtn}
          </button>
        </div>
        <p className="text-xs mt-5" style={{ color: "var(--muted-foreground)" }}>
          {DISCLAIMER.short[lang]}
        </p>
      </div>
    </div>
  );
}

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono"
      style={{ background: "rgba(255,255,255,0.06)", color: "#C49ED6" }}
    >
      {children}
    </div>
  );
}

function StepDot({ state }: { state: StepState }) {
  if (state === "pass")
    return (
      <svg className="w-4 h-4 flex-shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" fill="rgba(34,197,94,0.25)" />
        <path d="M9 12l2 2 4-4" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  if (state === "fail")
    return (
      <svg className="w-4 h-4 flex-shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" fill="rgba(239,68,68,0.25)" />
        <path d="M15 9l-6 6M9 9l6 6" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  if (state === "acknowledged")
    return (
      <svg className="w-4 h-4 flex-shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" fill="rgba(196,158,214,0.2)" />
        <path d="M8 12h8" stroke="#C49ED6" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  if (state === "current")
    return (
      <div
        className="w-4 h-4 rounded-full border-2 flex-shrink-0 mt-0.5 animate-pulse"
        style={{ borderColor: "#C49ED6" }}
      />
    );
  return (
    <div
      className="w-4 h-4 rounded-full border flex-shrink-0 mt-0.5"
      style={{ borderColor: "rgba(196,158,214,0.25)" }}
    />
  );
}

/** Schematic landmark figure — the rescuer's pose, not a video frame. */
function PoseFigure({ techniqueId }: { techniqueId: string }) {
  const kneeling = techniqueId === "recovery";
  return (
    <svg className="absolute inset-0 w-full h-full" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid meet">
      {/* Victim outline on the ground */}
      <g stroke="rgba(196,158,214,0.25)" strokeWidth="2" fill="none">
        <ellipse cx="200" cy="250" rx="130" ry="18" />
        <line x1="90" y1="248" x2="310" y2="248" strokeDasharray="4 6" />
      </g>
      {/* Rescuer */}
      <g stroke="#C49ED6" strokeWidth="2.5" fill="none" opacity="0.85">
        <circle cx="200" cy="70" r="17" fill="rgba(196,158,214,0.2)" />
        <line x1="200" y1="87" x2="200" y2="155" />
        <line x1="200" y1="100" x2="162" y2="140" />
        <line x1="162" y1="140" x2="150" y2="185" />
        <line x1="200" y1="100" x2="238" y2="140" />
        <line x1="238" y1="140" x2="250" y2="185" />
        {kneeling ? (
          <>
            <line x1="200" y1="155" x2="175" y2="205" />
            <line x1="175" y1="205" x2="230" y2="218" />
            <line x1="200" y1="155" x2="220" y2="205" />
            <line x1="220" y1="205" x2="255" y2="218" />
          </>
        ) : (
          <>
            <line x1="200" y1="155" x2="182" y2="212" />
            <line x1="200" y1="155" x2="218" y2="212" />
            <line x1="182" y1="212" x2="182" y2="245" />
            <line x1="218" y1="212" x2="218" y2="245" />
          </>
        )}
      </g>
      <g fill="#22c55e" opacity="0.9">
        <circle cx="150" cy="185" r="6" />
        <circle cx="250" cy="185" r="6" />
      </g>
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg
      className="w-8 h-8"
      viewBox="0 0 24 24"
      fill="none"
      stroke="var(--primary-foreground)"
      strokeWidth="2"
    >
      <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  );
}
