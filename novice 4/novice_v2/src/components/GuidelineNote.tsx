import { useState } from "react";
import {
  GUIDELINE_DIVERGENCES,
  GUIDELINE_SIGNOFF,
  MANUAL_CITATION,
  type Lang,
} from "../data/curriculum";

type Props = {
  lang: Lang;
  /** `compact` renders a single collapsible line; `full` renders the whole record. */
  variant?: "compact" | "full";
};

const copy = {
  en: {
    title: "Where Novice differs from the printed manual",
    sub: "Novice scores against current ILCOR/AHA guidance. Every point where that differs from the ESHS manual is listed here.",
    compactLabel: "Scoring differs from the printed manual in 4 places",
    show: "Show the record",
    hide: "Hide the record",
    parameter: "Parameter",
    manual: "ESHS manual",
    current: "Current guidance",
    scored: "Novice scores",
    documented: "Documented",
    signedOff: "Signed off",
    pending: "Countersignature pending",
    source: "Source",
  },
  rw: {
    title: "Aho Novice itandukanira n'igitabo",
    sub: "Novice ipima ishingiye ku mabwiriza ya ILCOR/AHA y'ubu. Aho bitandukanye n'igitabo cya ESHS byanditswe hano.",
    compactLabel: "Amanota atandukanye n'igitabo mu bice 4",
    show: "Erekana inyandiko",
    hide: "Hisha inyandiko",
    parameter: "Igipimo",
    manual: "Igitabo cya ESHS",
    current: "Amabwiriza y'ubu",
    scored: "Novice ipima",
    documented: "Byanditswe",
    signedOff: "Byemejwe",
    pending: "Umukono uracyategerejwe",
    source: "Inkomoko",
  },
};

export default function GuidelineNote({ lang, variant = "full" }: Props) {
  const tr = copy[lang];
  const [open, setOpen] = useState(variant === "full");

  const documentedCount = GUIDELINE_DIVERGENCES.filter((d) => d.status === "documented").length;

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: "var(--card)", borderColor: "var(--border)" }}
    >
      <div className="px-5 py-4 flex items-start gap-3">
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{ background: "var(--secondary)" }}
        >
          <BookIcon />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-display font-700 text-sm">
            {variant === "compact" ? tr.compactLabel.replace("4", String(documentedCount)) : tr.title}
          </h3>
          {variant === "full" && (
            <p className="text-xs mt-1 leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
              {tr.sub}
            </p>
          )}
        </div>
        {variant === "compact" && (
          <button
            onClick={() => setOpen((o) => !o)}
            className="text-xs font-medium px-3 py-1.5 rounded-lg flex-shrink-0 transition-opacity hover:opacity-80"
            style={{ background: "var(--secondary)", color: "var(--secondary-foreground)" }}
          >
            {open ? tr.hide : tr.show}
          </button>
        )}
      </div>

      {open && (
        <>
          <div className="overflow-x-auto border-t" style={{ borderColor: "var(--border)" }}>
            <table className="w-full text-sm">
              <thead>
                <tr style={{ background: "var(--muted)", borderBottom: "1px solid var(--border)" }}>
                  {[tr.parameter, tr.manual, tr.current, tr.scored, ""].map((h, i) => (
                    <th
                      key={i}
                      className="text-left px-4 py-2.5 text-xs font-mono uppercase tracking-wider whitespace-nowrap"
                      style={{ color: "var(--muted-foreground)" }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {GUIDELINE_DIVERGENCES.map((d, i) => (
                  <tr key={i} style={{ borderBottom: "1px solid var(--border)" }}>
                    <td className="px-4 py-3 align-top">
                      <div className="font-medium">{d.parameter[lang]}</div>
                      <div className="text-xs mt-1 leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
                        {d.rationale[lang]}
                      </div>
                    </td>
                    <td
                      className="px-4 py-3 align-top text-xs italic max-w-56"
                      style={{ color: "var(--muted-foreground)" }}
                    >
                      {d.manual}
                    </td>
                    <td className="px-4 py-3 align-top text-xs">{d.current}</td>
                    <td className="px-4 py-3 align-top text-xs font-mono" style={{ color: "var(--primary)" }}>
                      {d.scoredAgainst}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span
                        className="text-xs px-2 py-0.5 rounded-full whitespace-nowrap"
                        style={
                          d.status === "signed-off"
                            ? { background: "rgba(34,197,94,0.12)", color: "#16a34a" }
                            : { background: "var(--muted)", color: "var(--muted-foreground)" }
                        }
                      >
                        {d.status === "signed-off" ? tr.signedOff : tr.documented}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Sign-off state. The deck promises advisor countersignature; until it
              exists the product says the thresholds are an engineering reading. */}
          <div
            className="px-5 py-4 flex items-start gap-3 text-xs border-t"
            style={{
              borderColor: "var(--border)",
              background: GUIDELINE_SIGNOFF.signedOff ? "var(--card)" : "rgba(245,158,11,0.06)",
              color: "var(--muted-foreground)",
            }}
          >
            <div
              className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0"
              style={{ background: GUIDELINE_SIGNOFF.signedOff ? "#22c55e" : "#f59e0b" }}
            />
            <div className="leading-relaxed">
              <span className="font-medium" style={{ color: "var(--foreground)" }}>
                {GUIDELINE_SIGNOFF.advisor} · {GUIDELINE_SIGNOFF.role[lang]} —{" "}
                {GUIDELINE_SIGNOFF.signedOff ? tr.signedOff : tr.pending}
              </span>
              <p className="mt-1">{GUIDELINE_SIGNOFF.note[lang]}</p>
              <p className="mt-2 opacity-70">
                {tr.source}: {MANUAL_CITATION}
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function BookIcon() {
  return (
    <svg
      className="w-4 h-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="var(--primary)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 19.5A2.5 2.5 0 016.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" />
    </svg>
  );
}
