import { useState } from "react";
import {
  CURRICULUM,
  FOUR_STEPS,
  MANUAL_CITATION,
  TECHNIQUES,
  getTechnique,
  type Lang,
  type Technique,
} from "../data/curriculum";
import { DISCLAIMER } from "../data/evidence";
import GuidelineNote from "../components/GuidelineNote";
import RwDraftBadge from "../components/RwDraftBadge";
import ModelTransparency from "../components/ModelTransparency";

type Props = {
  lang: Lang;
  onStartSession: (course: string) => void;
};

const copy = {
  en: {
    title: "Courses",
    sub: "The full ESHS Basic First Aid curriculum. Three techniques are assessed by camera; the rest are delivered as step-by-step guidance.",
    assessedTitle: "Camera-assessed techniques",
    assessedSub: "Scored against a rubric, retested at day 30, 90 and 180.",
    curriculumTitle: "Full curriculum — 21 modules",
    curriculumSub: "Every module of the manual. Assessment coverage is stated per module rather than implied.",
    fourSteps: "The four steps",
    fourStepsSub: "Every module of the manual is organised around these.",
    assessed: "Assessed",
    guidance: "Guidance",
    back: "All courses",
    module: "Module",
    protocol: "Protocol",
    rubricTitle: "What is scored",
    cameraChecks: "Camera checks",
    notScored: "Taught, not scored",
    notAssessed: "Not assessed",
    limitsTitle: "Limits of this assessment",
    start: "Start assessment",
    practise: "Practise",
    source: "Source",
    duration: "Assessment window",
    passMark: "Pass mark",
    seconds: "s",
    modeContinuous: "Continuous motion",
    modeSequence: "Ordered sequence",
    guidanceOnly: "Delivered as step-by-step guidance. Not camera-assessed in V2.",
  },
  rw: {
    title: "Amasomo",
    sub: "Integanyanyigisho yose ya ESHS. Ubuhanga butatu busuzumwa na kamera; ubundi butangwa nk'amabwiriza.",
    assessedTitle: "Ubuhanga busuzumwa na kamera",
    assessedSub: "Buhabwa amanota, bugasubirwamo ku munsi wa 30, 90 na 180.",
    curriculumTitle: "Integanyanyigisho yose — ibice 21",
    curriculumSub: "Ibice byose by'igitabo, hamwe n'uko buri kimwe gisuzumwa.",
    fourSteps: "Intambwe enye",
    fourStepsSub: "Ibice byose by'igitabo bishingiye kuri izi ntambwe.",
    assessed: "Birasuzumwa",
    guidance: "Amabwiriza",
    back: "Amasomo yose",
    module: "Igice",
    protocol: "Uburyo",
    rubricTitle: "Ibihabwa amanota",
    cameraChecks: "Kamera igenzura",
    notScored: "Byigishwa, ntibihabwa amanota",
    notAssessed: "Ntibisuzumwa",
    limitsTitle: "Aho isuzuma rigarukira",
    start: "Tangira isuzuma",
    practise: "Kwitoza",
    source: "Inkomoko",
    duration: "Igihe cy'isuzuma",
    passMark: "Amanota atsinda",
    seconds: "s",
    modeContinuous: "Igikorwa gikomeza",
    modeSequence: "Urutonde rw'intambwe",
    guidanceOnly: "Bitangwa nk'amabwiriza. Ntibisuzumwa na kamera muri V2.",
  },
};

export default function Courses({ lang, onStartSession }: Props) {
  const tr = copy[lang];
  const [openId, setOpenId] = useState<string | null>(null);
  const open = openId ? getTechnique(openId) : undefined;

  if (open) {
    return <TechniqueDetail technique={open} lang={lang} onBack={() => setOpenId(null)} onStart={onStartSession} />;
  }

  return (
    <div className="min-h-screen pt-14" style={{ background: "var(--background)", color: "var(--foreground)" }}>
      <div className="max-w-4xl mx-auto px-4 md:px-8 py-8">
        <h1 className="font-display font-700 text-3xl">{tr.title}</h1>
        <p className="text-sm mt-2 mb-8 max-w-2xl leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
          {tr.sub}
        </p>

        <RwDraftBadge lang={lang} />

        {/* Camera-assessed techniques */}
        <section className="mb-10">
          <h2 className="font-display font-700 text-lg">{tr.assessedTitle}</h2>
          <p className="text-xs mt-1 mb-4" style={{ color: "var(--muted-foreground)" }}>
            {tr.assessedSub}
          </p>

          <div className="grid md:grid-cols-3 gap-4">
            {TECHNIQUES.map((t) => {
              const scored = t.rubric.filter((r) => r.assessed).length;
              return (
                <button
                  key={t.id}
                  onClick={() => setOpenId(t.id)}
                  className="text-left rounded-2xl border p-5 transition-all hover:opacity-90"
                  style={{ background: "var(--card)", borderColor: "var(--border)" }}
                >
                  <div
                    className="text-xs font-mono uppercase tracking-wider mb-2"
                    style={{ color: "var(--primary)" }}
                  >
                    {tr.module} {t.module}
                  </div>
                  <div className="font-display font-700 text-base">{t.name[lang]}</div>
                  <p className="text-xs mt-1.5 leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
                    {t.desc[lang]}
                  </p>
                  <div className="flex items-center gap-3 mt-4 text-xs" style={{ color: "var(--muted-foreground)" }}>
                    <span className="font-mono">
                      {t.protocol.length} {tr.protocol.toLowerCase()}
                    </span>
                    <span>·</span>
                    <span className="font-mono">
                      {scored} {tr.assessed.toLowerCase()}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Guideline reconciliation */}
        <section className="mb-10">
          <GuidelineNote lang={lang} variant="full" />
        </section>

        {/* Four steps */}
        <section className="mb-10">
          <h2 className="font-display font-700 text-lg">{tr.fourSteps}</h2>
          <p className="text-xs mt-1 mb-4" style={{ color: "var(--muted-foreground)" }}>
            {tr.fourStepsSub}
          </p>
          <div className="grid md:grid-cols-2 gap-3">
            {FOUR_STEPS.map((s, i) => (
              <div
                key={i}
                className="rounded-xl border p-4"
                style={{ background: "var(--card)", borderColor: "var(--border)" }}
              >
                <div className="font-display font-700 text-sm">{s.step[lang]}</div>
                <p className="text-xs mt-1.5 leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
                  {s.body[lang]}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Full curriculum */}
        <section className="mb-10">
          <h2 className="font-display font-700 text-lg">{tr.curriculumTitle}</h2>
          <p className="text-xs mt-1 mb-4" style={{ color: "var(--muted-foreground)" }}>
            {tr.curriculumSub}
          </p>

          <div
            className="rounded-2xl border overflow-hidden"
            style={{ background: "var(--card)", borderColor: "var(--border)" }}
          >
            {CURRICULUM.map((m, i) => {
              const isAssessed = m.coverage === "assessed";
              return (
                <div
                  key={m.n}
                  className="flex items-center gap-4 px-5 py-3"
                  style={{ borderBottom: i < CURRICULUM.length - 1 ? "1px solid var(--border)" : undefined }}
                >
                  <span
                    className="text-xs font-mono w-6 flex-shrink-0 text-right"
                    style={{ color: "var(--muted-foreground)" }}
                  >
                    {m.n}
                  </span>
                  <span className="text-sm flex-1">{m.title}</span>
                  {isAssessed && m.techniqueId ? (
                    <button
                      onClick={() => setOpenId(m.techniqueId!)}
                      className="text-xs px-2.5 py-1 rounded-full font-medium flex-shrink-0 transition-opacity hover:opacity-80"
                      style={{ background: "rgba(34,197,94,0.12)", color: "#16a34a" }}
                    >
                      {tr.assessed}
                    </button>
                  ) : (
                    <span
                      className="text-xs px-2.5 py-1 rounded-full flex-shrink-0"
                      style={{ background: "var(--muted)", color: "var(--muted-foreground)" }}
                      title={tr.guidanceOnly}
                    >
                      {tr.guidance}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <p className="text-xs mt-3 leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
            {tr.source}: {MANUAL_CITATION}
          </p>
        </section>

        <p className="text-center text-xs" style={{ color: "var(--muted-foreground)" }}>
          {DISCLAIMER.full[lang]}
        </p>
      </div>
    </div>
  );
}

function TechniqueDetail({
  technique,
  lang,
  onBack,
  onStart,
}: {
  technique: Technique;
  lang: Lang;
  onBack: () => void;
  onStart: (id: string) => void;
}) {
  const tr = copy[lang];
  const scored = technique.rubric.filter((r) => r.assessed);
  const unscored = technique.rubric.filter((r) => !r.assessed);

  return (
    <div className="min-h-screen pt-14" style={{ background: "var(--background)", color: "var(--foreground)" }}>
      <div className="max-w-3xl mx-auto px-4 md:px-8 py-8">
        <button
          onClick={onBack}
          className="text-xs font-medium mb-6 flex items-center gap-1.5 transition-opacity hover:opacity-70"
          style={{ color: "var(--primary)" }}
        >
          <span>&larr;</span> {tr.back}
        </button>

        <div className="text-xs font-mono uppercase tracking-wider" style={{ color: "var(--primary)" }}>
          {tr.module} {technique.module} · {technique.moduleTitle}
        </div>
        <h1 className="font-display font-700 text-3xl mt-2">{technique.name[lang]}</h1>
        <p className="text-sm mt-2 leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
          {technique.desc[lang]}
        </p>

        <div className="flex flex-wrap gap-3 mt-5 mb-8">
          <Meta label={tr.duration} value={`${technique.durationSec}${tr.seconds}`} />
          <Meta label={tr.passMark} value={`${technique.passMark}%`} />
          <Meta
            label={tr.protocol}
            value={technique.mode === "continuous" ? tr.modeContinuous : tr.modeSequence}
          />
        </div>

        <button
          onClick={() => onStart(technique.id)}
          className="w-full md:w-auto px-8 py-3 rounded-xl font-display font-600 text-sm mb-8 transition-opacity hover:opacity-90"
          style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}
        >
          {tr.start}
        </button>

        {/* Protocol steps */}
        <section className="mb-8">
          <h2 className="font-display font-700 text-base mb-4">{tr.protocol}</h2>
          <div className="flex flex-col gap-3">
            {technique.protocol.map((s) => (
              <div
                key={s.n}
                className="rounded-xl border p-4 flex gap-4"
                style={{ background: "var(--card)", borderColor: "var(--border)" }}
              >
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-mono font-500"
                  style={{ background: "var(--secondary)", color: "var(--secondary-foreground)" }}
                >
                  {s.n}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm leading-relaxed">{s.text[lang]}</p>
                  {s.cue ? (
                    <div className="flex items-center gap-2 mt-2 text-xs" style={{ color: "#16a34a" }}>
                      <EyeIcon />
                      <span>
                        {tr.cameraChecks}: {s.cue[lang]}
                      </span>
                    </div>
                  ) : (
                    <div className="mt-2 text-xs" style={{ color: "var(--muted-foreground)" }}>
                      {tr.notScored}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Rubric */}
        <section className="mb-8">
          <h2 className="font-display font-700 text-base mb-4">{tr.rubricTitle}</h2>
          <div
            className="rounded-2xl border overflow-hidden"
            style={{ background: "var(--card)", borderColor: "var(--border)" }}
          >
            {scored.map((r) => (
              <div
                key={r.key}
                className="px-5 py-3 flex items-start gap-3 border-b"
                style={{ borderColor: "var(--border)" }}
              >
                <CheckDot />
                <div className="flex-1 min-w-0">
                  <div className="text-sm">{r.label[lang]}</div>
                  <div className="text-xs mt-0.5" style={{ color: "var(--muted-foreground)" }}>
                    {r.source}
                  </div>
                </div>
              </div>
            ))}
            {unscored.map((r, i) => (
              <div
                key={r.key}
                className="px-5 py-3 flex items-start gap-3"
                style={{
                  borderBottom: i < unscored.length - 1 ? "1px solid var(--border)" : undefined,
                  background: "var(--muted)",
                }}
              >
                <QuestionDot />
                <div className="flex-1 min-w-0">
                  <div className="text-sm flex items-center gap-2 flex-wrap">
                    <span style={{ color: "var(--muted-foreground)" }}>{r.label[lang]}</span>
                    <span
                      className="text-xs px-2 py-0.5 rounded-full"
                      style={{ background: "var(--card)", color: "var(--muted-foreground)" }}
                    >
                      {tr.notAssessed}
                    </span>
                  </div>
                  {r.notAssessedReason && (
                    <div className="text-xs mt-1 leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
                      {r.notAssessedReason[lang]}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Limits */}
        <section className="mb-8">
          <div
            className="rounded-2xl border p-5"
            style={{ background: "rgba(245,158,11,0.06)", borderColor: "rgba(245,158,11,0.3)" }}
          >
            <h2 className="font-display font-700 text-sm mb-2">{tr.limitsTitle}</h2>
            <p className="text-xs leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
              {technique.limits[lang]}
            </p>
          </div>
        </section>

        {technique.id === "cpr" && (
          <section className="mb-8">
            <ModelTransparency lang={lang} />
          </section>
        )}

        <p className="text-center text-xs" style={{ color: "var(--muted-foreground)" }}>
          {DISCLAIMER.scope[lang]}
        </p>
      </div>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div
      className="rounded-xl border px-4 py-2.5"
      style={{ background: "var(--card)", borderColor: "var(--border)" }}
    >
      <div className="text-xs" style={{ color: "var(--muted-foreground)" }}>
        {label}
      </div>
      <div className="text-sm font-display font-600 mt-0.5">{value}</div>
    </div>
  );
}

function CheckDot() {
  return (
    <svg className="w-5 h-5 flex-shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" fill="rgba(34,197,94,0.15)" />
      <path d="M9 12l2 2 4-4" stroke="#22c55e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function QuestionDot() {
  return (
    <div
      className="w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0 mt-0.5"
      style={{ borderColor: "var(--border)" }}
    >
      <span className="text-[8px]" style={{ color: "var(--muted-foreground)" }}>
        ?
      </span>
    </div>
  );
}

function EyeIcon() {
  return (
    <svg className="w-3.5 h-3.5 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
