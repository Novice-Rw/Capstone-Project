import type { SessionResult } from "./LiveCPR";
import { getTechnique } from "../data/curriculum";
import GuidelineNote from "../components/GuidelineNote";

type Props = {
  lang: "en" | "rw";
  result: SessionResult;
  onRetry: () => void;
  onDone: () => void;
};

const copy = {
  en: {
    title: "Assessment complete",
    score: "Technique score",
    compressions: "Compressions recorded",
    duration: "Duration",
    rubric: "Rubric breakdown",
    corrections: "Corrections given",
    notMeasured: "Not measured by camera",
    depthNote: "Compression depth in centimetres is not assessed by camera. This item is not scored.",
    retry: "Practise again",
    done: "Back to dashboard",
    disclaimer: "Novice is a training tool. It is not a validated clinical medical device.",
    assessedBy: "Assessed by camera",
    pass: "Pass",
    fail: "Needs work",
    pending: "Pending",
    nextRetest: "Next retest",
    day30: "Day 30",
    day90: "Day 90",
    day180: "Day 180",
    competenceNote: "This score will age. You will be retested at day 30, 90 and 180.",
    outcomeGood: "Competent",
    outcomeWarn: "Needs improvement",
    steps: "Steps reached",
    limits: "What this score does not tell you",
    confirmedSteps: "Steps you confirmed yourself are taught but not scored.",
  },
  rw: {
    title: "Isuzuma ryarangiye",
    score: "Amanota y'ubuhanzi",
    compressions: "Gusunikana kwanditswe",
    duration: "Igihe",
    rubric: "Ibyazaminiwe",
    corrections: "Gutunga guhawe",
    notMeasured: "Ntisuzmwe na kamera",
    depthNote: "Ubujyakuzimu bwa compression mu centimetri ntisuzmwe na kamera. Iyi bice ntiyahabwa amanota.",
    retry: "Ongera gukora",
    done: "Subira ku kibaho",
    disclaimer: "Novice ni igikoresho cy'amahugurwa. Si igikoresho cy'ubuvuzi cya kliniki cyemejwe.",
    assessedBy: "Isuzumwa na kamera",
    pass: "Yabashye",
    fail: "Yabuze",
    pending: "Gutegereza",
    nextRetest: "Ikigerekezo gikurikira",
    day30: "Umunsi 30",
    day90: "Umunsi 90",
    day180: "Umunsi 180",
    competenceNote: "Amanota azaguye. Uzasubirwa ku munsi wa 30, 90 na 180.",
    outcomeGood: "Ubushobozi",
    outcomeWarn: "Bisaba ibikorwa byo gutunga",
    steps: "Intambwe zagezweho",
    limits: "Ibyo aya manota adakubwira",
    confirmedSteps: "Intambwe wemeje ubwawe zigishwa ariko ntizihabwa amanota.",
  },
};

export default function SessionResult({ lang, result, onRetry, onDone }: Props) {
  const tr = copy[lang];
  // Results predating the multi-technique build carry no techniqueId; those are
  // CPR by definition, since CPR was the only thing that could be assessed.
  const technique = getTechnique(result.techniqueId ?? "cpr");
  const isSequence = technique?.mode === "sequence";
  const isCompetent = result.score >= (technique?.passMark ?? 70);
  const mins = Math.floor(result.duration / 60);
  const secs = result.duration % 60;

  const scoreColor = result.score >= 80 ? "#22c55e" : result.score >= 60 ? "#f59e0b" : "#ef4444";
  const circumference = 2 * Math.PI * 52;
  const dash = circumference - (result.score / 100) * circumference;

  return (
    <div className="min-h-screen pt-14" style={{ background: "var(--background)", color: "var(--foreground)" }}>
      <div className="max-w-2xl mx-auto px-4 md:px-8 py-10">

        <div className="mb-8">
          {technique && (
            <div className="text-xs font-mono uppercase tracking-wider" style={{ color: "var(--primary)" }}>
              {technique.name[lang]}
            </div>
          )}
          <h1 className="font-display font-700 text-3xl mt-1">{tr.title}</h1>
        </div>

        {/* Score card */}
        <div className="rounded-2xl border p-6 mb-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <div className="flex flex-col md:flex-row items-center gap-8">
            {/* Ring */}
            <div className="flex-shrink-0">
              <svg width="128" height="128" viewBox="0 0 128 128">
                <circle cx="64" cy="64" r="52" fill="none" stroke="var(--muted)" strokeWidth="10" />
                <circle cx="64" cy="64" r="52" fill="none" stroke={scoreColor} strokeWidth="10"
                  strokeDasharray={circumference} strokeDashoffset={dash}
                  strokeLinecap="round" transform="rotate(-90 64 64)" />
                <text x="64" y="60" textAnchor="middle" fontSize="28" fontWeight="800" fontFamily="Outfit,sans-serif" fill={scoreColor}>
                  {result.score}%
                </text>
                <text x="64" y="80" textAnchor="middle" fontSize="11" fontFamily="Inter,sans-serif" fill="var(--muted-foreground)">
                  {tr.score}
                </text>
              </svg>
            </div>

            <div className="flex-1 w-full">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-display font-600 mb-4"
                style={{
                  background: isCompetent ? "rgba(34,197,94,0.1)" : "rgba(245,158,11,0.1)",
                  color: isCompetent ? "#16a34a" : "#d97706",
                }}>
                <div className="w-2 h-2 rounded-full" style={{ background: isCompetent ? "#22c55e" : "#f59e0b" }} />
                {isCompetent ? tr.outcomeGood : tr.outcomeWarn}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="font-mono font-600 text-xl">
                    {isSequence
                      ? `${result.stepsCompleted ?? 0}/${result.stepsTotal ?? 0}`
                      : result.compressions}
                  </div>
                  <div className="text-xs" style={{ color: "var(--muted-foreground)" }}>
                    {isSequence ? tr.steps : tr.compressions}
                  </div>
                </div>
                <div>
                  <div className="font-mono font-600 text-xl">{mins}m {secs}s</div>
                  <div className="text-xs" style={{ color: "var(--muted-foreground)" }}>{tr.duration}</div>
                </div>
              </div>

              <p className="text-xs mt-4 leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
                {tr.competenceNote}
              </p>
            </div>
          </div>
        </div>

        {/* Retest schedule */}
        <div className="rounded-2xl border p-5 mb-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <h2 className="font-display font-600 text-sm mb-4" style={{ color: "var(--muted-foreground)" }}>{tr.nextRetest}</h2>
          <div className="flex gap-4 flex-wrap">
            {[{ label: tr.day30, date: "8 Oct 2026" }, { label: tr.day90, date: "6 Dec 2026" }, { label: tr.day180, date: "7 Mar 2027" }].map((r, i) => (
              <div key={i} className="flex-1 min-w-24 rounded-xl border p-3 text-center"
                style={{ borderColor: "var(--border)", background: "var(--background)" }}>
                <div className="font-display font-600 text-sm">{r.label}</div>
                <div className="text-xs mt-1" style={{ color: "var(--muted-foreground)" }}>{r.date}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Rubric */}
        <div className="rounded-2xl border p-5 mb-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <h2 className="font-display font-700 text-base mb-4">{tr.rubric}</h2>
          <div className="flex flex-col gap-1">
            {result.rubric.map((r) => (
              <div key={r.key} className="flex items-center gap-3 py-2.5 border-b last:border-0" style={{ borderColor: "var(--border)" }}>
                {r.notMeasured ? (
                  <div className="w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0"
                    style={{ borderColor: "var(--border)" }}>
                    <span className="text-[8px]" style={{ color: "var(--muted-foreground)" }}>?</span>
                  </div>
                ) : r.pass ? (
                  <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" fill="rgba(34,197,94,0.15)" />
                    <path d="M9 12l2 2 4-4" stroke="#22c55e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" fill="rgba(239,68,68,0.15)" />
                    <path d="M15 9l-6 6M9 9l6 6" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                )}
                <div className="flex-1">
                  <span className="text-sm">{lang === "en" ? r.label_en : r.label_rw}</span>
                  {r.notMeasured && (
                    <span className="ml-2 text-xs px-2 py-0.5 rounded-full" style={{ background: "var(--muted)", color: "var(--muted-foreground)" }}>
                      {tr.notMeasured}
                    </span>
                  )}
                </div>
                <div className="text-xs font-medium"
                  style={{ color: r.notMeasured ? "var(--muted-foreground)" : r.pass ? "#22c55e" : "#ef4444" }}>
                  {r.notMeasured ? "—" : r.pass ? tr.pass : tr.fail}
                </div>
              </div>
            ))}
          </div>

          {/* Depth disclaimer */}
          <div className="mt-4 flex items-start gap-2 text-xs rounded-lg p-3" style={{ background: "var(--muted)", color: "var(--muted-foreground)" }}>
            <WarnIcon className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
            {tr.depthNote}
          </div>
        </div>

        {/* Recent corrections */}
        {result.corrections.length > 0 && (
          <div className="rounded-2xl border p-5 mb-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <h2 className="font-display font-700 text-base mb-4">{tr.corrections}</h2>
            <div className="flex flex-col gap-2">
              {result.corrections.map((c, i) => (
                <div key={i} className="flex items-start gap-2 text-sm">
                  <span className="font-mono text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--primary)" }}>{String(i + 1).padStart(2, "0")}</span>
                  <span style={{ color: "var(--muted-foreground)" }}>{c}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* What the score does not cover — the technique's own stated limit. */}
        {technique && (
          <div
            className="rounded-2xl border p-5 mb-6"
            style={{ background: "rgba(245,158,11,0.06)", borderColor: "rgba(245,158,11,0.3)" }}
          >
            <h2 className="font-display font-700 text-sm mb-2">{tr.limits}</h2>
            <p className="text-xs leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
              {technique.limits[lang]}
              {isSequence ? ` ${tr.confirmedSteps}` : ""}
            </p>
          </div>
        )}

        {technique?.id === "cpr" && (
          <div className="mb-6">
            <GuidelineNote lang={lang} variant="compact" />
          </div>
        )}

        {/* CTAs */}
        <div className="flex gap-3 mb-6">
          <button onClick={onRetry}
            className="flex-1 py-3.5 rounded-xl font-display font-600 text-sm border transition-all hover:opacity-80"
            style={{ borderColor: "var(--border)", color: "var(--foreground)", background: "var(--card)" }}>
            {tr.retry}
          </button>
          <button onClick={onDone}
            className="flex-1 py-3.5 rounded-xl font-display font-600 text-sm transition-all hover:opacity-90"
            style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>
            {tr.done}
          </button>
        </div>

        <p className="text-center text-xs" style={{ color: "var(--muted-foreground)" }}>{tr.disclaimer}</p>
      </div>
    </div>
  );
}

function WarnIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}
