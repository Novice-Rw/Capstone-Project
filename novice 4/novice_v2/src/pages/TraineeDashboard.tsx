import { getTechnique } from "../data/curriculum";
import { DISCLAIMER } from "../data/evidence";
import GuidelineNote from "../components/GuidelineNote";
import RwDraftBadge from "../components/RwDraftBadge";

type Props = {
  lang: "en" | "rw";
  onStartSession: (course: string) => void;
  onNav: (page: string) => void;
};

const copy = {
  en: {
    greeting: "Good morning,",
    name: "Uwimana Jean",
    competenceTitle: "Your competence",
    expiryNote: "Competence scores age. Retested at day 30, 90 and 180.",
    courses: "Your courses",
    startPractice: "Start practice",
    retest: "Retest due",
    history: "Recent attempts",
    retestSched: "Retest schedule",
    notMeasured: "Not assessed by camera: compression depth in centimetres.",
    disclaimer: "Novice is a training tool · Not a clinical medical device",
    status: { competent: "Competent", expiring: "Expiring soon", expired: "Expired", not_taken: "Not yet assessed" },
    days: "days remaining",
    daysOverdue: "days overdue",
    score: "Score",
    rubric: "Rubric items",
    assessed: "Assessed by camera",
    notMeasuredItems: ["Compression depth (cm) — not measured by camera"],
    technique: "Technique",
    attempt: "Attempt",
    result: "Result",
    browseCourses: "Browse all 21 modules",
    allCourses: "Courses",
  },
  rw: {
    greeting: "Mwaramutse,",
    name: "Uwimana Jean",
    competenceTitle: "Ubushobozi bwawe",
    expiryNote: "Amanota y'ubushobozi araguye. Isuzuma ku munsi wa 30, 90 na 180.",
    courses: "Amasomo yawe",
    startPractice: "Tangira gukora",
    retest: "Isuzuma ry'ubu",
    history: "Ibyageragejwe vuba",
    retestSched: "Gahunda y'ikigerekezo",
    notMeasured: "Ntisuzmwe na kamera: ubujyakuzimu bwa compression mu centimetri.",
    disclaimer: "Novice ni igikoresho cy'amahugurwa · Si igikoresho cy'ubuvuzi",
    status: { competent: "Ubushobozi", expiring: "Irashira vuba", expired: "Yarangiye", not_taken: "Ntirashyirwaho" },
    days: "iminsi isigaye",
    daysOverdue: "iminsi yarangiye",
    score: "Amanota",
    rubric: "Ibizamini",
    assessed: "Isuzumwa na kamera",
    notMeasuredItems: ["Ubujyakuzimu bwa compression (cm) — ntisuzmwe na kamera"],
    technique: "Ubuhanga",
    attempt: "Ugerageza",
    result: "Ibyavuye mu isuzuma",
    browseCourses: "Reba ibice byose 21",
    allCourses: "Amasomo",
  },
};

type CompetenceStatus = "competent" | "expiring" | "expired" | "not_taken";

const courses = [
  {
    id: "cpr",
    nameEn: "CPR",
    nameRw: "CPR",
    descEn: "Cardiopulmonary Resuscitation",
    descRw: "Gukomeza Pumpu y'Umutima",
    status: "expiring" as CompetenceStatus,
    score: 74,
    daysLeft: 12,
    lastDate: "10 Aug 2026",
    retests: [
      { label: "Day 30", date: "20 Aug 2026", done: true, score: 74 },
      { label: "Day 90", date: "19 Oct 2026", done: false, score: null },
      { label: "Day 180", date: "6 Jan 2027", done: false, score: null },
    ],
    rubric: [
      { item: "Hand position", assessed: true, pass: true },
      { item: "Arm lock (elbow straight)", assessed: true, pass: true },
      { item: "Body posture (vertical)", assessed: true, pass: false },
      { item: "Rate (100–120/min)", assessed: true, pass: true },
      { item: "Recoil (full chest rise)", assessed: true, pass: false },
      { item: "Depth (5–6 cm)", assessed: false, pass: null },
    ],
  },
  {
    id: "bleeding",
    nameEn: "Severe Bleeding Control",
    nameRw: "Kugenzura Amaraso",
    descEn: "Direct pressure, wound packing",
    descRw: "Ingufu zikurikirana, gusunika inzitiro",
    status: "not_taken" as CompetenceStatus,
    score: null,
    daysLeft: null,
    lastDate: null,
    retests: [],
    rubric: [],
  },
  {
    id: "recovery",
    nameEn: "Recovery Position",
    nameRw: "Imiterere y'Kurikirira",
    descEn: "Safe airway positioning",
    descRw: "Imerereza nziza y'inzira y'umwuka",
    status: "not_taken" as CompetenceStatus,
    score: null,
    daysLeft: null,
    lastDate: null,
    retests: [],
    rubric: [],
  },
];

const history = [
  { course: "CPR", date: "10 Aug 2026", score: 74, duration: "2m 14s" },
  { course: "CPR", date: "11 Jul 2026", score: 68, duration: "2m 02s" },
  { course: "CPR", date: "12 Jul 2026", score: 71, duration: "2m 10s" },
];

const statusColors: Record<CompetenceStatus, { bg: string; text: string; dot: string }> = {
  competent: { bg: "rgba(34,197,94,0.1)", text: "#16a34a", dot: "#22c55e" },
  expiring: { bg: "rgba(245,158,11,0.1)", text: "#d97706", dot: "#f59e0b" },
  expired: { bg: "rgba(239,68,68,0.1)", text: "#dc2626", dot: "#ef4444" },
  not_taken: { bg: "var(--muted)", text: "var(--muted-foreground)", dot: "var(--border)" },
};

export default function TraineeDashboard({ lang, onStartSession, onNav }: Props) {
  const tr = copy[lang];

  function statusLabel(s: CompetenceStatus) {
    return tr.status[s];
  }

  return (
    <div className="min-h-screen pt-14" style={{ background: "var(--background)", color: "var(--foreground)" }}>
      <div className="max-w-4xl mx-auto px-4 md:px-8 py-8">

        {/* Greeting */}
        <div className="mb-8">
          <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>{tr.greeting}</p>
          <h1 className="font-display font-700 text-3xl">{tr.name}</h1>
        </div>

        <RwDraftBadge lang={lang} />

        {/* Competence overview */}
        <div className="rounded-2xl border p-6 mb-8" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display font-700 text-lg">{tr.competenceTitle}</h2>
            <p className="text-xs max-w-xs text-right" style={{ color: "var(--muted-foreground)" }}>{tr.expiryNote}</p>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            {courses.map((c) => {
              const sc = statusColors[c.status];
              return (
                <div key={c.id} className="rounded-xl border p-4 flex flex-col gap-3"
                  style={{ borderColor: "var(--border)", background: "var(--background)" }}>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-display font-700 text-base">
                        {getTechnique(c.id)?.name[lang] ?? (lang === "en" ? c.nameEn : c.nameRw)}
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: "var(--muted-foreground)" }}>
                        {getTechnique(c.id)?.desc[lang] ?? (lang === "en" ? c.descEn : c.descRw)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium"
                      style={{ background: sc.bg, color: sc.text }}>
                      <div className="w-1.5 h-1.5 rounded-full" style={{ background: sc.dot }} />
                      {statusLabel(c.status)}
                    </div>
                  </div>

                  {c.score !== null ? (
                    <>
                      <CompetenceRing score={c.score} />
                      {c.status === "expiring" && c.daysLeft !== null && (
                        <div className="text-xs text-center font-mono" style={{ color: sc.text }}>
                          {c.daysLeft} {tr.days}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex-1 flex items-center justify-center py-4">
                      <div className="text-xs text-center" style={{ color: "var(--muted-foreground)" }}>
                        {lang === "en" ? "No assessment yet" : "Nta isuzuma rirabaho"}
                      </div>
                    </div>
                  )}

                  <button onClick={() => onStartSession(c.id)}
                    className="w-full py-2.5 rounded-lg text-sm font-display font-600 transition-all hover:opacity-90"
                    style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>
                    {c.status === "not_taken" ? (lang === "en" ? "Start assessment" : "Tangira isuzuma") : tr.startPractice}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Route into the full curriculum. Only three modules are assessed;
            the other eighteen are still the trainee's course. */}
        <button
          onClick={() => onNav("courses")}
          className="w-full rounded-2xl border p-5 mb-8 flex items-center gap-4 text-left transition-opacity hover:opacity-90"
          style={{ background: "var(--card)", borderColor: "var(--border)" }}
        >
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: "var(--secondary)" }}
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 19.5A2.5 2.5 0 016.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" />
            </svg>
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-display font-700 text-sm">{tr.allCourses}</div>
            <div className="text-xs mt-0.5" style={{ color: "var(--muted-foreground)" }}>{tr.browseCourses}</div>
          </div>
          <span style={{ color: "var(--muted-foreground)" }}>&rarr;</span>
        </button>

        {/* CPR rubric detail */}
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          <div className="rounded-2xl border p-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <h2 className="font-display font-700 text-base mb-4">{tr.rubric} — CPR</h2>
            <div className="flex flex-col gap-2">
              {courses[0].rubric.map((r, i) => (
                <div key={i} className="flex items-center gap-3 py-2 border-b last:border-0"
                  style={{ borderColor: "var(--border)" }}>
                  {!r.assessed ? (
                    <div className="w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0"
                      style={{ borderColor: "var(--border)" }}>
                      <span className="text-[8px]" style={{ color: "var(--muted-foreground)" }}>?</span>
                    </div>
                  ) : r.pass ? (
                    <CheckCircle className="w-5 h-5 flex-shrink-0" color="#22c55e" />
                  ) : (
                    <XCircle className="w-5 h-5 flex-shrink-0" color="#ef4444" />
                  )}
                  <span className="text-sm flex-1" style={{ color: r.assessed ? "var(--foreground)" : "var(--muted-foreground)" }}>
                    {r.item}
                  </span>
                  {!r.assessed && (
                    <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "var(--muted)", color: "var(--muted-foreground)" }}>
                      {lang === "en" ? "Not measured" : "Ntisuzmwe"}
                    </span>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-start gap-2 text-xs rounded-lg p-3" style={{ background: "var(--muted)", color: "var(--muted-foreground)" }}>
              <WarnSmall />
              {tr.notMeasured}
            </div>
          </div>

          {/* Retest schedule */}
          <div className="rounded-2xl border p-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <h2 className="font-display font-700 text-base mb-4">{tr.retestSched} — CPR</h2>
            <div className="flex flex-col gap-4">
              {courses[0].retests.map((r, i) => (
                <div key={i} className="flex items-center gap-4">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-mono font-500"
                    style={{
                      background: r.done ? "var(--primary)" : "var(--muted)",
                      color: r.done ? "var(--primary-foreground)" : "var(--muted-foreground)",
                    }}>
                    {i + 1}
                  </div>
                  <div className="flex-1">
                    <div className="text-sm font-medium">{r.label}</div>
                    <div className="text-xs" style={{ color: "var(--muted-foreground)" }}>{r.date}</div>
                  </div>
                  {r.done && r.score !== null ? (
                    <div className="font-mono font-500 text-sm" style={{ color: "var(--primary)" }}>{r.score}%</div>
                  ) : (
                    <div className="text-xs px-2.5 py-1 rounded-full" style={{ background: "var(--muted)", color: "var(--muted-foreground)" }}>
                      {lang === "en" ? "Upcoming" : "Gutegereza"}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* History */}
        <div className="rounded-2xl border p-6 mb-8" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <h2 className="font-display font-700 text-base mb-4">{tr.history}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  {[tr.technique, tr.attempt, tr.score, ""].map((h, i) => (
                    <th key={i} className="text-left pb-3 pr-4 text-xs font-mono uppercase tracking-wider"
                      style={{ color: "var(--muted-foreground)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.map((h, i) => (
                  <tr key={i} style={{ borderBottom: i < history.length - 1 ? "1px solid var(--border)" : undefined }}>
                    <td className="py-3 pr-4 font-medium">{h.course}</td>
                    <td className="py-3 pr-4" style={{ color: "var(--muted-foreground)" }}>{h.date}</td>
                    <td className="py-3 pr-4">
                      <span className="font-mono font-500" style={{ color: h.score >= 70 ? "#22c55e" : "#f59e0b" }}>{h.score}%</span>
                    </td>
                    <td className="py-3 text-xs" style={{ color: "var(--muted-foreground)" }}>{h.duration}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mb-8">
          <GuidelineNote lang={lang} variant="compact" />
        </div>

        <p className="text-center text-xs" style={{ color: "var(--muted-foreground)" }}>{DISCLAIMER.full[lang]}</p>
      </div>
    </div>
  );
}

function CompetenceRing({ score }: { score: number }) {
  const r = 40;
  const circ = 2 * Math.PI * r;
  const dash = circ - (score / 100) * circ;
  const color = score >= 80 ? "#22c55e" : score >= 60 ? "#f59e0b" : "#ef4444";

  return (
    <div className="flex flex-col items-center py-2">
      <svg width="96" height="96" viewBox="0 0 96 96">
        <circle cx="48" cy="48" r={r} fill="none" stroke="var(--muted)" strokeWidth="8" />
        <circle cx="48" cy="48" r={r} fill="none" stroke={color} strokeWidth="8"
          strokeDasharray={circ} strokeDashoffset={dash}
          strokeLinecap="round" transform="rotate(-90 48 48)" />
        <text x="48" y="52" textAnchor="middle" fontSize="18" fontWeight="700" fontFamily="Outfit,sans-serif" fill={color}>
          {score}%
        </text>
      </svg>
    </div>
  );
}

function CheckCircle({ className, color }: { className?: string; color: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" fill={color} opacity="0.15" />
      <path d="M9 12l2 2 4-4" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function XCircle({ className, color }: { className?: string; color: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" fill={color} opacity="0.15" />
      <path d="M15 9l-6 6M9 9l6 6" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function WarnSmall() {
  return (
    <svg className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}
