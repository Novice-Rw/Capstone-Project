import { MODEL_PERFORMANCE, EVIDENCE_BASE } from "../data/evidence";
import type { Lang } from "../data/curriculum";

type Props = {
  lang: Lang;
  /** Restrict to one class, e.g. on a technique page. */
  only?: string[];
};

const copy = {
  en: {
    title: "How well the model actually performs",
    sub: "Held-out lab benchmark against field deployment. Where the two diverge, the field number is the one that matters.",
    lab: "Lab",
    field: "Field",
    flagged: "Known limitation",
    basis: (t: number, s: number, p: string) => `${t} trainees · ${s} sessions · field pilot with ${p}`,
  },
  rw: {
    title: "Uko icyitegererezo gikora koko",
    sub: "Ibipimo bya laboratwari ugereranyije n'ibyo mu kazi. Iyo bitandukanye, umubare wo mu kazi ni wo ufite agaciro.",
    lab: "Laboratwari",
    field: "Mu kazi",
    flagged: "Ikibazo kizwi",
    basis: (t: number, s: number, p: string) => `Abantu ${t} · amasomo ${s} · igerageza rya ${p}`,
  },
};

export default function ModelTransparency({ lang, only }: Props) {
  const tr = copy[lang];
  const rows = only ? MODEL_PERFORMANCE.filter((m) => only.includes(m.key)) : MODEL_PERFORMANCE;
  if (rows.length === 0) return null;

  return (
    <div className="rounded-2xl border p-5" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      <h3 className="font-display font-700 text-sm">{tr.title}</h3>
      <p className="text-xs mt-1 mb-5 leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
        {tr.sub}
      </p>

      <div className="flex flex-col gap-4">
        {rows.map((m) => (
          <div key={m.key}>
            <div className="flex items-baseline justify-between mb-2">
              <span className="text-sm font-medium">{m.label[lang]}</span>
              {m.flagged && (
                <span
                  className="text-xs px-2 py-0.5 rounded-full"
                  style={{ background: "rgba(239,68,68,0.12)", color: "#dc2626" }}
                >
                  {tr.flagged}
                </span>
              )}
            </div>

            <Bar label={tr.lab} value={m.lab} color="var(--primary)" />
            <Bar label={tr.field} value={m.field} color={m.flagged ? "#ef4444" : "#9E88B4"} />
          </div>
        ))}
      </div>

      <p className="text-xs mt-5 pt-4 border-t leading-relaxed" style={{ borderColor: "var(--border)", color: "var(--muted-foreground)" }}>
        {tr.basis(EVIDENCE_BASE.trainees, EVIDENCE_BASE.sessions, EVIDENCE_BASE.partner)} ·{" "}
        {EVIDENCE_BASE.caveat[lang]}
      </p>
    </div>
  );
}

function Bar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-3 mb-1.5">
      <span className="text-xs w-16 flex-shrink-0" style={{ color: "var(--muted-foreground)" }}>
        {label}
      </span>
      <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "var(--muted)" }}>
        <div className="h-full rounded-full" style={{ width: `${value}%`, background: color }} />
      </div>
      <span className="text-xs font-mono w-12 text-right flex-shrink-0" style={{ color }}>
        {value.toFixed(1)}%
      </span>
    </div>
  );
}
