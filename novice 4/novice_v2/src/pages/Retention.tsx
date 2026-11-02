import type { Lang } from "../data/curriculum";
import {
  RETENTION_CURVE,
  RETENTION_NOTE,
  RETENTION_TARGET,
  DISCLAIMER,
  EVIDENCE_BASE,
} from "../data/evidence";
import ModelTransparency from "../components/ModelTransparency";

type Props = { lang: Lang };

const copy = {
  en: {
    title: "Retention",
    sub: "What share of a cohort is still passing at day 90 — the number no training body in the region currently holds.",
    northStar: "North star",
    northStarLabel: "Day-90 retention",
    target: "Target",
    baseline: "Classroom baseline",
    pending: "Not yet measured",
    curve: "Cohort against the published decay curve",
    curveSub: "Novice cohort in solid, published classroom retention in outline.",
    cohort: "Novice cohort",
    classroom: "Classroom",
    refreshers: "Retest completion",
    refreshersSub: "A retention number is only as good as the retests behind it.",
    completed: "Completed",
    due: "Due",
    overdue: "Overdue",
    whyTitle: "Why this metric and not pass rates",
    whyBody:
      "A pass rate on the day of the course measures the course. Retention at day 90 measures whether anyone can still do it when it matters. The published layperson figure falls from about 57% at course end to about 11% at three months — that fall is the problem Novice exists to make visible, and then to move.",
    modelTitle: "Model performance behind these scores",
    disclaimer: "Novice is a training tool · Not a clinical medical device",
  },
  rw: {
    title: "Kugumana ubushobozi",
    sub: "Ni bangahe mu itsinda bagitsinda ku munsi wa 90 — umubare nta shuri ryigisha rifite muri kano karere.",
    northStar: "Intego nkuru",
    northStarLabel: "Kugumana ku munsi wa 90",
    target: "Intego",
    baseline: "Urwego rw'ishuri risanzwe",
    pending: "Ntibirapimwa",
    curve: "Itsinda ugereranyije n'umurongo w'igabanuka",
    curveSub: "Itsinda rya Novice mu ibara ryuzuye, ishuri risanzwe mu murongo.",
    cohort: "Itsinda rya Novice",
    classroom: "Ishuri risanzwe",
    refreshers: "Kurangiza isubiramo",
    refreshersSub: "Umubare wo kugumana ushingiye ku isubiramo ryakozwe.",
    completed: "Byarangiye",
    due: "Bigeze",
    overdue: "Byarengeje igihe",
    whyTitle: "Impamvu iki gipimo aho gukoresha amanota yo ku munsi wa mbere",
    whyBody:
      "Amanota yo ku munsi w'isomo apima isomo. Kugumana ku munsi wa 90 bipima niba hari ubishoboye igihe bikenewe. Umubare wasohotse ugabanuka uva kuri 57% ukagera kuri 11% mu mezi atatu.",
    modelTitle: "Uko icyitegererezo gikora",
    disclaimer: "Novice ni igikoresho cy'amahugurwa · Si igikoresho cy'ubuvuzi",
  },
};

/** Illustrative retest completion for the pilot cohort. */
const RETESTS = [
  { label: "Day 30", completed: 34, due: 41 },
  { label: "Day 90", completed: 0, due: 41 },
  { label: "Day 180", completed: 0, due: 41 },
];

export default function Retention({ lang }: Props) {
  const tr = copy[lang];
  const day90 = RETENTION_CURVE.find((p) => p.day === 90);

  return (
    <div className="min-h-screen pt-14" style={{ background: "var(--background)", color: "var(--foreground)" }}>
      <div className="max-w-4xl mx-auto px-4 md:px-8 py-8">
        <h1 className="font-display font-700 text-3xl">{tr.title}</h1>
        <p className="text-sm mt-2 mb-8 max-w-2xl leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
          {tr.sub}
        </p>

        {/* North star */}
        <div
          className="rounded-2xl border p-6 mb-8"
          style={{ background: "var(--secondary)", borderColor: "var(--primary)", borderLeftWidth: "4px" }}
        >
          <div className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: "var(--primary)" }}>
            {tr.northStar}
          </div>
          <div className="flex flex-wrap items-end gap-8">
            <div>
              <div className="font-display font-800 text-4xl" style={{ color: "var(--secondary-foreground)" }}>
                {day90?.cohort !== null && day90?.cohort !== undefined ? `${day90.cohort}%` : "—"}
              </div>
              <div className="text-xs mt-1" style={{ color: "var(--secondary-foreground)", opacity: 0.75 }}>
                {tr.northStarLabel}
                {day90?.measured ? "" : ` · ${tr.pending}`}
              </div>
            </div>
            <div>
              <div className="font-display font-700 text-2xl" style={{ color: "#16a34a" }}>
                {RETENTION_TARGET}%
              </div>
              <div className="text-xs mt-1" style={{ color: "var(--secondary-foreground)", opacity: 0.75 }}>
                {tr.target}
              </div>
            </div>
            <div>
              <div className="font-display font-700 text-2xl" style={{ color: "#dc2626" }}>
                {day90?.classroom}%
              </div>
              <div className="text-xs mt-1" style={{ color: "var(--secondary-foreground)", opacity: 0.75 }}>
                {tr.baseline}
              </div>
            </div>
          </div>
          <p className="text-xs mt-5 leading-relaxed" style={{ color: "var(--secondary-foreground)", opacity: 0.8 }}>
            {RETENTION_NOTE[lang]}
          </p>
        </div>

        {/* Decay curve */}
        <div className="rounded-2xl border p-6 mb-8" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <h2 className="font-display font-700 text-base">{tr.curve}</h2>
          <p className="text-xs mt-1 mb-6" style={{ color: "var(--muted-foreground)" }}>
            {tr.curveSub}
          </p>

          <div className="flex items-end gap-4 md:gap-8 h-56">
            {RETENTION_CURVE.map((p) => (
              <div key={p.day} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                <div className="flex items-end gap-1.5 w-full justify-center h-full">
                  {/* Novice cohort */}
                  <div className="flex flex-col justify-end items-center h-full" style={{ width: 28 }}>
                    {p.cohort !== null ? (
                      <>
                        <span className="text-xs font-mono mb-1" style={{ color: "var(--primary)" }}>
                          {p.cohort}%
                        </span>
                        <div
                          className="w-full rounded-t"
                          style={{ height: `${p.cohort}%`, background: "var(--primary)" }}
                        />
                      </>
                    ) : (
                      <>
                        <span className="text-xs font-mono mb-1" style={{ color: "var(--muted-foreground)" }}>
                          ?
                        </span>
                        <div
                          className="w-full rounded-t"
                          style={{
                            height: `${RETENTION_TARGET}%`,
                            border: "1px dashed var(--primary)",
                            background: "transparent",
                          }}
                        />
                      </>
                    )}
                  </div>
                  {/* Classroom baseline */}
                  <div className="flex flex-col justify-end items-center h-full" style={{ width: 28 }}>
                    <span className="text-xs font-mono mb-1" style={{ color: "var(--muted-foreground)" }}>
                      {p.classroom}%
                    </span>
                    <div
                      className="w-full rounded-t"
                      style={{ height: `${p.classroom}%`, background: "var(--muted)", border: "1px solid var(--border)" }}
                    />
                  </div>
                </div>
                <div className="text-xs text-center leading-tight" style={{ color: "var(--muted-foreground)" }}>
                  {p.label[lang]}
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-5 mt-6 pt-4 border-t" style={{ borderColor: "var(--border)" }}>
            <Legend color="var(--primary)" label={tr.cohort} />
            <Legend color="var(--muted)" label={tr.classroom} outline />
            <Legend color="transparent" label={tr.pending} dashed />
          </div>
        </div>

        {/* Retest completion */}
        <div className="rounded-2xl border p-6 mb-8" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <h2 className="font-display font-700 text-base">{tr.refreshers}</h2>
          <p className="text-xs mt-1 mb-5" style={{ color: "var(--muted-foreground)" }}>
            {tr.refreshersSub}
          </p>
          <div className="flex flex-col gap-4">
            {RETESTS.map((r) => {
              const pct = r.due > 0 ? Math.round((r.completed / r.due) * 100) : 0;
              return (
                <div key={r.label}>
                  <div className="flex items-baseline justify-between mb-1.5">
                    <span className="text-sm font-medium">{r.label}</span>
                    <span className="text-xs font-mono" style={{ color: "var(--muted-foreground)" }}>
                      {r.completed}/{r.due} · {pct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--muted)" }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        background: pct >= 80 ? "#22c55e" : pct >= 40 ? "#f59e0b" : "#ef4444",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Why this metric */}
        <div className="rounded-2xl border p-6 mb-8" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <h2 className="font-display font-700 text-base mb-2">{tr.whyTitle}</h2>
          <p className="text-sm leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
            {tr.whyBody}
          </p>
          <p className="text-xs mt-4 pt-4 border-t" style={{ borderColor: "var(--border)", color: "var(--muted-foreground)" }}>
            {EVIDENCE_BASE.caveat[lang]}
          </p>
        </div>

        {/* Model performance */}
        <div className="mb-8">
          <ModelTransparency lang={lang} />
        </div>

        <p className="text-center text-xs" style={{ color: "var(--muted-foreground)" }}>
          {DISCLAIMER.full[lang]}
        </p>
      </div>
    </div>
  );
}

function Legend({ color, label, outline, dashed }: { color: string; label: string; outline?: boolean; dashed?: boolean }) {
  return (
    <div className="flex items-center gap-2 text-xs" style={{ color: "var(--muted-foreground)" }}>
      <div
        className="w-3 h-3 rounded-sm"
        style={{
          background: color,
          border: dashed ? "1px dashed var(--primary)" : outline ? "1px solid var(--border)" : undefined,
        }}
      />
      {label}
    </div>
  );
}
