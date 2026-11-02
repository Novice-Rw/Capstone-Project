import { DISCLAIMER, RETENTION_CURVE, RETENTION_TARGET } from "../data/evidence";
import GuidelineNote from "../components/GuidelineNote";

type Props = {
  lang: "en" | "rw";
  onNav: (page: string) => void;
};

const copy = {
  en: {
    title: "Compliance Overview",
    subtitle: "Rwanda Construction Ltd · Safety Officer view",
    question: "How many of my staff can perform first aid today?",
    asOf: "As of",
    exportBtn: "Export for inspector",
    disclaimer: "Novice is a training tool · Not a clinical medical device",
    sites: "Sites",
    shifts: "Shifts",
    technique: "Technique",
    competentToday: "Competent today",
    expiringIn30: "Expiring in 30 days",
    expired: "Expired / lapsed",
    notTaken: "Never assessed",
    total: "Total staff",
    siteCol: "Site",
    shiftCol: "Shift",
    cprCol: "CPR",
    bleedingCol: "Bleeding",
    recoveryCol: "Recovery",
    statusCol: "Compliant",
    yes: "Yes",
    no: "No",
    partial: "Partial",
    lastActivity: "Last activity",
    exportNote: "Exported records include competence scores, assessment dates and retest schedules. Records do not constitute medical certification.",
    retention: "Retention",
    retentionSub: "What share of your staff is still passing at day 90",
    pending: "Not yet measured",
    target: "target",
  },
  rw: {
    title: "Isuzuma ry'Imikoreshereze",
    subtitle: "Rwanda Construction Ltd · Umuyobozi w'Umutekano",
    question: "Bangahe mu bakozi banjye bashobora gukora ubuvuzi bw'ibanze uyu munsi?",
    asOf: "Kuwa",
    exportBtn: "Kohereza ku mugenzuzi",
    disclaimer: "Novice ni igikoresho cy'amahugurwa · Si igikoresho cy'ubuvuzi",
    sites: "Aho bakorera",
    shifts: "Inzego",
    technique: "Ubuhanzi",
    competentToday: "Ubushobozi uyu munsi",
    expiringIn30: "Gushira mu minsi 30",
    expired: "Yarangiye",
    notTaken: "Ntisuzmwe na rimwe",
    total: "Abakozi bose",
    siteCol: "Aho bakorera",
    shiftCol: "Inzego",
    cprCol: "CPR",
    bleedingCol: "Amaraso",
    recoveryCol: "Imiterere",
    statusCol: "Kubahiriza",
    yes: "Yego",
    no: "Oya",
    partial: "Bimwe",
    lastActivity: "Igikorwa cya nyuma",
    exportNote: "Inyandiko zoherejwe zirimo amanota, itariki z'isuzuma, na gahunda y'isubiramo. Inyandiko ntizitanga uruhushya rw'ubuvuzi.",
    retention: "Kugumana ubushobozi",
    retentionSub: "Ni bangahe mu bakozi bawe bagitsinda ku munsi wa 90",
    pending: "Ntibirapimwa",
    target: "intego",
  },
};

const sites = [
  {
    site: "Kigali HQ", shifts: [
      { shift: "Morning 06:00–14:00", cpr: 18, bleeding: 12, recovery: 8, total: 22, compliant: "partial", last: "8 Sep 2026" },
      { shift: "Afternoon 14:00–22:00", cpr: 20, bleeding: 15, recovery: 10, total: 22, compliant: "yes", last: "7 Sep 2026" },
      { shift: "Night 22:00–06:00", cpr: 6, bleeding: 4, recovery: 2, total: 10, compliant: "partial", last: "5 Sep 2026" },
    ],
  },
  {
    site: "Musanze Site", shifts: [
      { shift: "Morning 06:00–14:00", cpr: 14, bleeding: 9, recovery: 5, total: 18, compliant: "partial", last: "6 Sep 2026" },
      { shift: "Afternoon 14:00–22:00", cpr: 16, bleeding: 11, recovery: 7, total: 18, compliant: "yes", last: "6 Sep 2026" },
    ],
  },
  {
    site: "Rubavu Factory", shifts: [
      { shift: "Day shift", cpr: 4, bleeding: 2, recovery: 1, total: 30, compliant: "no", last: "2 Aug 2026" },
    ],
  },
];

const totalStaff = sites.reduce((a, s) => a + s.shifts.reduce((b, sh) => b + sh.total, 0), 0);
const totalCPR = sites.reduce((a, s) => a + s.shifts.reduce((b, sh) => b + sh.cpr, 0), 0);
const totalBleeding = sites.reduce((a, s) => a + s.shifts.reduce((b, sh) => b + sh.bleeding, 0), 0);
const totalRecovery = sites.reduce((a, s) => a + s.shifts.reduce((b, sh) => b + sh.recovery, 0), 0);

const compliantColors: Record<string, { bg: string; text: string; label_en: string; label_rw: string }> = {
  yes: { bg: "rgba(34,197,94,0.1)", text: "#16a34a", label_en: "Yes", label_rw: "Yego" },
  partial: { bg: "rgba(245,158,11,0.1)", text: "#d97706", label_en: "Partial", label_rw: "Bimwe" },
  no: { bg: "rgba(239,68,68,0.1)", text: "#dc2626", label_en: "No", label_rw: "Oya" },
};

export default function OrgDashboard({ lang, onNav }: Props) {
  const tr = copy[lang];

  return (
    <div className="min-h-screen pt-14" style={{ background: "var(--background)", color: "var(--foreground)" }}>
      <div className="max-w-5xl mx-auto px-4 md:px-8 py-8">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-2">
          <div>
            <h1 className="font-display font-700 text-3xl">{tr.title}</h1>
            <p className="text-sm mt-1" style={{ color: "var(--muted-foreground)" }}>{tr.subtitle}</p>
          </div>
          <button className="self-start md:self-auto px-5 py-2.5 rounded-xl text-sm font-display font-600 border transition-all hover:opacity-80 flex items-center gap-2"
            style={{ borderColor: "var(--border)", color: "var(--foreground)", background: "var(--card)" }}>
            <DownloadIcon />
            {tr.exportBtn}
          </button>
        </div>

        {/* Key question */}
        <div className="rounded-2xl border p-5 mb-8 mt-6"
          style={{ background: "var(--secondary)", borderColor: "var(--primary)", borderLeftWidth: "4px" }}>
          <p className="text-xs font-mono uppercase tracking-widest mb-2" style={{ color: "var(--primary)" }}>
            {tr.asOf} 8 Sep 2026
          </p>
          <p className="font-display font-600 text-lg">{tr.question}</p>
        </div>

        {/* Summary tiles */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: tr.total, value: totalStaff, sub: lang === "en" ? "across 3 sites" : "mu ngo 3", color: "var(--foreground)" },
            { label: "CPR " + tr.competentToday, value: totalCPR, sub: `${Math.round(totalCPR / totalStaff * 100)}%`, color: "#22c55e" },
            { label: tr.bleedingCol + " " + tr.competentToday, value: totalBleeding, sub: `${Math.round(totalBleeding / totalStaff * 100)}%`, color: "#f59e0b" },
            { label: tr.recoveryCol + " " + tr.competentToday, value: totalRecovery, sub: `${Math.round(totalRecovery / totalStaff * 100)}%`, color: "#8B5B9E" },
          ].map((t, i) => (
            <div key={i} className="rounded-2xl border p-5" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
              <div className="font-display font-800 text-3xl" style={{ color: t.color }}>{t.value}</div>
              <div className="text-xs mt-1 font-medium" style={{ color: t.color, opacity: 0.8 }}>{t.sub}</div>
              <div className="text-xs mt-2" style={{ color: "var(--muted-foreground)" }}>{t.label}</div>
            </div>
          ))}
        </div>

        {/* Per-site, per-shift table */}
        <div className="rounded-2xl border overflow-hidden mb-8" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <div className="px-6 py-4 border-b flex items-center justify-between" style={{ borderColor: "var(--border)" }}>
            <h2 className="font-display font-700 text-base">{tr.sites} × {tr.shifts}</h2>
            <span className="text-xs font-mono" style={{ color: "var(--muted-foreground)" }}>{tr.technique}: CPR · {lang === "en" ? "Bleeding" : "Amaraso"} · {lang === "en" ? "Recovery" : "Imiterere"}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border)", background: "var(--muted)" }}>
                  {[tr.siteCol, tr.shiftCol, tr.cprCol, tr.bleedingCol, tr.recoveryCol, tr.total, tr.statusCol, tr.lastActivity].map((h, i) => (
                    <th key={i} className="text-left px-4 py-3 text-xs font-mono uppercase tracking-wider whitespace-nowrap"
                      style={{ color: "var(--muted-foreground)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sites.map((site, si) =>
                  site.shifts.map((shift, shi) => (
                    <tr key={`${si}-${shi}`} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td className="px-4 py-3 font-medium whitespace-nowrap">
                        {shi === 0 ? site.site : ""}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap" style={{ color: "var(--muted-foreground)" }}>
                        {shift.shift}
                      </td>
                      <td className="px-4 py-3 font-mono">
                        <span style={{ color: shift.cpr / shift.total >= 0.8 ? "#22c55e" : shift.cpr / shift.total >= 0.5 ? "#f59e0b" : "#ef4444" }}>
                          {shift.cpr}
                        </span>
                        <span style={{ color: "var(--muted-foreground)" }}>/{shift.total}</span>
                      </td>
                      <td className="px-4 py-3 font-mono">
                        <span style={{ color: shift.bleeding / shift.total >= 0.8 ? "#22c55e" : shift.bleeding / shift.total >= 0.5 ? "#f59e0b" : "#ef4444" }}>
                          {shift.bleeding}
                        </span>
                        <span style={{ color: "var(--muted-foreground)" }}>/{shift.total}</span>
                      </td>
                      <td className="px-4 py-3 font-mono">
                        <span style={{ color: shift.recovery / shift.total >= 0.8 ? "#22c55e" : shift.recovery / shift.total >= 0.5 ? "#f59e0b" : "#ef4444" }}>
                          {shift.recovery}
                        </span>
                        <span style={{ color: "var(--muted-foreground)" }}>/{shift.total}</span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--muted-foreground)" }}>{shift.total}</td>
                      <td className="px-4 py-3">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium"
                          style={{
                            background: compliantColors[shift.compliant].bg,
                            color: compliantColors[shift.compliant].text,
                          }}>
                          {lang === "en" ? compliantColors[shift.compliant].label_en : compliantColors[shift.compliant].label_rw}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap" style={{ color: "var(--muted-foreground)" }}>{shift.last}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Retention — the compliance question one step further out: not who was
            trained, but who is still able to perform three months later. */}
        <button onClick={() => onNav("retention")}
          className="w-full rounded-2xl border p-5 mb-8 flex items-center gap-5 text-left transition-opacity hover:opacity-90"
          style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <div>
            <div className="font-display font-800 text-3xl" style={{ color: "var(--primary)" }}>
              {RETENTION_CURVE.find((p) => p.day === 90)?.cohort ?? "—"}
              {RETENTION_CURVE.find((p) => p.day === 90)?.cohort != null ? "%" : ""}
            </div>
            <div className="text-xs mt-1" style={{ color: "var(--muted-foreground)" }}>
              {RETENTION_CURVE.find((p) => p.day === 90)?.measured ? "" : tr.pending} · {RETENTION_TARGET}% {tr.target}
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-display font-700 text-base">{tr.retention}</div>
            <div className="text-xs mt-0.5" style={{ color: "var(--muted-foreground)" }}>{tr.retentionSub}</div>
          </div>
          <span style={{ color: "var(--muted-foreground)" }}>&rarr;</span>
        </button>

        <div className="mb-8">
          <GuidelineNote lang={lang} variant="compact" />
        </div>

        {/* Export note */}
        <div className="rounded-xl border p-4 mb-6 flex items-start gap-3 text-xs" style={{ background: "var(--muted)", borderColor: "var(--border)", color: "var(--muted-foreground)" }}>
          <InfoIcon className="w-4 h-4 mt-0.5 flex-shrink-0" />
          {tr.exportNote}
        </div>

        <p className="text-center text-xs" style={{ color: "var(--muted-foreground)" }}>{DISCLAIMER.full[lang]}</p>
      </div>
    </div>
  );
}

function DownloadIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

function InfoIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}
