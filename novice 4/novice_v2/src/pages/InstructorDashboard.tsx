import { useState } from "react";

import { TECHNIQUES } from "../data/curriculum";
import { DISCLAIMER, RETENTION_CURVE, RETENTION_TARGET } from "../data/evidence";
import GuidelineNote from "../components/GuidelineNote";

type Props = {
  lang: "en" | "rw";
  onStartSession: (course: string) => void;
  onNav: (page: string) => void;
};

const copy = {
  en: {
    title: "Instructor View",
    subtitle: "Cohort — Kigali ESHS Site A",
    today: "Today",
    roomView: "Room view",
    listView: "List view",
    alert: "Walk to",
    needsAttn: "needs correction",
    allGood: "All techniques in progress. No active errors.",
    cohortSize: "Cohort",
    trainees: "trainees",
    competent: "Competent",
    expiring: "Expiring soon",
    expired: "Expired",
    notTaken: "Not assessed",
    course: "Course",
    score: "Score",
    lastAssessed: "Last assessed",
    status: "Status",
    name: "Name",
    monitorCPR: "Monitor live CPR",
    disclaimer: "Novice is a training tool · Not a clinical medical device",
    sessionDate: "Session date",
    errors: "Active errors",
    retention: "Retention",
    day90: "Day-90 retention",
    pending: "Pending",
    target: "target",
    startTechnique: "Start a technique",
    techniqueSub: "Three techniques are camera-assessed. Pick which one the room is running.",
  },
  rw: {
    title: "Igikuriro cy'Umwarimu",
    subtitle: "Ishyirahamwe — Kigali ESHS Ahantu A",
    today: "Uyu munsi",
    roomView: "Reba inzu",
    listView: "Urutonde",
    alert: "Genda kuri",
    needsAttn: "asabwa gutunga",
    allGood: "Ubushobozi bwose buri mu nzira. Nta makosa ashoboka.",
    cohortSize: "Ishyirahamwe",
    trainees: "abanyeshuri",
    competent: "Ubushobozi",
    expiring: "Irashira vuba",
    expired: "Yarangiye",
    notTaken: "Ntisuzmwe",
    course: "Isomo",
    score: "Amanota",
    lastAssessed: "Isuzuma rya nyuma",
    status: "Imimerere",
    name: "Amazina",
    monitorCPR: "Kureba CPR nzima",
    disclaimer: "Novice ni igikoresho cy'amahugurwa · Si igikoresho cy'ubuvuzi",
    sessionDate: "Itariki y'inama",
    errors: "Amakosa ashoboka",
    retention: "Kugumana ubushobozi",
    day90: "Kugumana ku munsi wa 90",
    pending: "Ntibirapimwa",
    target: "intego",
    startTechnique: "Tangira ubuhanga",
    techniqueSub: "Ubuhanga butatu busuzumwa na kamera. Hitamo ubu itsinda rikora.",
  },
};

type TraineeStatus = "competent" | "expiring" | "expired" | "not_taken" | "active";

const trainees = [
  { id: 1, name: "Uwimana Jean", score: 74, status: "expiring" as TraineeStatus, daysLeft: 12, course: "CPR", lastDate: "10 Aug 2026", activeError: null, seat: [0, 0] },
  { id: 2, name: "Mukamana Diane", score: 88, status: "competent" as TraineeStatus, daysLeft: 75, course: "CPR", lastDate: "5 Aug 2026", activeError: null, seat: [0, 1] },
  { id: 3, name: "Nsengiyumva Eric", score: 0, status: "active" as TraineeStatus, daysLeft: null, course: "CPR", lastDate: "—", activeError: "Arm lock", seat: [0, 2] },
  { id: 4, name: "Ingabire Alice", score: 0, status: "active" as TraineeStatus, daysLeft: null, course: "CPR", lastDate: "—", activeError: "Hand position", seat: [0, 3] },
  { id: 5, name: "Habimana Patrick", score: 62, status: "expiring" as TraineeStatus, daysLeft: 5, course: "CPR", lastDate: "15 Jul 2026", activeError: null, seat: [1, 0] },
  { id: 6, name: "Uwera Sandrine", score: 91, status: "competent" as TraineeStatus, daysLeft: 90, course: "CPR", lastDate: "6 Aug 2026", activeError: null, seat: [1, 1] },
  { id: 7, name: "Niyomugabo Florian", score: 0, status: "not_taken" as TraineeStatus, daysLeft: null, course: "CPR", lastDate: "—", activeError: null, seat: [1, 2] },
  { id: 8, name: "Mutoni Grace", score: 0, status: "active" as TraineeStatus, daysLeft: null, course: "CPR", lastDate: "—", activeError: "Rate slow", seat: [1, 3] },
  { id: 9, name: "Bizimana Claude", score: 80, status: "competent" as TraineeStatus, daysLeft: 60, course: "CPR", lastDate: "2 Aug 2026", activeError: null, seat: [2, 0] },
  { id: 10, name: "Kayitesi Mireille", score: 55, status: "expired" as TraineeStatus, daysLeft: -8, course: "CPR", lastDate: "1 Jun 2026", activeError: null, seat: [2, 1] },
  { id: 11, name: "Nkurunziza Joel", score: 0, status: "not_taken" as TraineeStatus, daysLeft: null, course: "CPR", lastDate: "—", activeError: null, seat: [2, 2] },
  { id: 12, name: "Umubyeyi Rose", score: 77, status: "competent" as TraineeStatus, daysLeft: 45, course: "CPR", lastDate: "8 Aug 2026", activeError: null, seat: [2, 3] },
];

const statusColor: Record<string, string> = {
  competent: "#22c55e",
  expiring: "#f59e0b",
  expired: "#ef4444",
  not_taken: "var(--border)",
  active: "var(--primary)",
};

const statusBg: Record<string, string> = {
  competent: "rgba(34,197,94,0.12)",
  expiring: "rgba(245,158,11,0.12)",
  expired: "rgba(239,68,68,0.12)",
  not_taken: "var(--muted)",
  active: "rgba(139,91,158,0.12)",
};

export default function InstructorDashboard({ lang, onStartSession, onNav }: Props) {
  const tr = copy[lang];
  const [view, setView] = useState<"room" | "list">("room");

  const activeErrors = trainees.filter((t) => t.activeError);
  const competentCount = trainees.filter((t) => t.status === "competent").length;
  const expiringCount = trainees.filter((t) => t.status === "expiring").length;
  const expiredCount = trainees.filter((t) => t.status === "expired").length;

  const seats: (typeof trainees[0] | null)[][] = [
    [null, null, null, null],
    [null, null, null, null],
    [null, null, null, null],
  ];
  trainees.forEach((t) => {
    if (t.seat[0] < 3 && t.seat[1] < 4) seats[t.seat[0]][t.seat[1]] = t;
  });

  return (
    <div className="min-h-screen pt-14" style={{ background: "var(--background)", color: "var(--foreground)" }}>
      <div className="max-w-5xl mx-auto px-4 md:px-8 py-8">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <h1 className="font-display font-700 text-3xl">{tr.title}</h1>
            <p style={{ color: "var(--muted-foreground)" }} className="text-sm mt-1">{tr.subtitle}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-xs font-mono px-3 py-1.5 rounded-full border" style={{ borderColor: "var(--border)", color: "var(--muted-foreground)" }}>
              {tr.sessionDate}: 8 Sep 2026
            </div>
            <button onClick={() => onNav("retention")}
              className="px-4 py-2 rounded-xl text-sm font-display font-600 border transition-all hover:opacity-80"
              style={{ borderColor: "var(--border)", color: "var(--foreground)", background: "var(--card)" }}>
              {tr.retention}
            </button>
          </div>
        </div>

        {/* Stats bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
          {[
            { label: tr.cohortSize, value: trainees.length + " " + tr.trainees, color: "var(--foreground)" },
            { label: tr.competent, value: competentCount, color: "#22c55e" },
            { label: tr.expiring, value: expiringCount, color: "#f59e0b" },
            { label: tr.expired, value: expiredCount, color: "#ef4444" },
          ].map((s, i) => (
            <div key={i} className="rounded-xl border px-4 py-3" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
              <div className="font-display font-700 text-2xl" style={{ color: s.color }}>{s.value}</div>
              <div className="text-xs mt-0.5" style={{ color: "var(--muted-foreground)" }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Technique launcher */}
        <div className="rounded-2xl border p-5 mb-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <h2 className="font-display font-700 text-base">{tr.startTechnique}</h2>
          <p className="text-xs mt-1 mb-4" style={{ color: "var(--muted-foreground)" }}>{tr.techniqueSub}</p>
          <div className="flex flex-wrap gap-3">
            {TECHNIQUES.map((t) => (
              <button key={t.id} onClick={() => onStartSession(t.id)}
                className="px-4 py-2.5 rounded-xl text-sm font-display font-600 transition-opacity hover:opacity-90"
                style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>
                {t.name[lang]}
              </button>
            ))}
          </div>
        </div>

        {/* Day-90 retention — the readout the cohort is ultimately judged on. */}
        <button onClick={() => onNav("retention")}
          className="w-full rounded-2xl border p-5 mb-6 flex items-center gap-5 text-left transition-opacity hover:opacity-90"
          style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <div>
            <div className="font-display font-800 text-2xl" style={{ color: "var(--primary)" }}>
              {RETENTION_CURVE.find((p) => p.day === 90)?.cohort ?? "—"}
              {RETENTION_CURVE.find((p) => p.day === 90)?.cohort != null ? "%" : ""}
            </div>
            <div className="text-xs mt-0.5" style={{ color: "var(--muted-foreground)" }}>{tr.day90}</div>
          </div>
          <div className="text-xs" style={{ color: "var(--muted-foreground)" }}>
            {RETENTION_CURVE.find((p) => p.day === 90)?.measured ? "" : tr.pending} · {RETENTION_TARGET}% {tr.target}
          </div>
          <span className="ml-auto" style={{ color: "var(--muted-foreground)" }}>&rarr;</span>
        </button>

        {/* Alert banner */}
        {activeErrors.length > 0 && (
          <div className="rounded-xl border p-4 mb-6 flex items-start gap-3"
            style={{ background: "rgba(239,68,68,0.06)", borderColor: "rgba(239,68,68,0.3)" }}>
            <div className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0 animate-pulse" style={{ background: "#ef4444" }} />
            <div className="flex-1">
              <p className="text-sm font-display font-600">{tr.errors}: {activeErrors.length}</p>
              <div className="flex flex-wrap gap-3 mt-2">
                {activeErrors.map((t) => (
                  <div key={t.id} className="flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg"
                    style={{ background: "rgba(239,68,68,0.1)", color: "#dc2626" }}>
                    <span className="font-medium">{tr.alert}:</span>
                    <span>{t.name}</span>
                    <span className="opacity-60">—</span>
                    <span>{t.activeError}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* View toggle */}
        <div className="flex items-center gap-2 mb-6">
          {(["room", "list"] as const).map((v) => (
            <button key={v} onClick={() => setView(v)}
              className="px-4 py-2 rounded-lg text-sm font-medium transition-all"
              style={{
                background: view === v ? "var(--primary)" : "var(--muted)",
                color: view === v ? "var(--primary-foreground)" : "var(--muted-foreground)",
              }}>
              {v === "room" ? tr.roomView : tr.listView}
            </button>
          ))}
        </div>

        {view === "room" ? (
          <div className="rounded-2xl border p-6 mb-8" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <p className="text-xs font-mono uppercase tracking-widest mb-6" style={{ color: "var(--muted-foreground)" }}>
              {lang === "en" ? "Room layout — dot colour = competence state" : "Imiterere y'inzu — ibara = ubushobozi"}
            </p>
            <div className="flex flex-col gap-4">
              {seats.map((row, ri) => (
                <div key={ri} className="flex gap-4 flex-wrap">
                  {row.map((t, ci) => (
                    <div key={ci} className="rounded-xl border p-3 w-36 flex-shrink-0 transition-all"
                      style={{
                        background: t ? statusBg[t.status] : "var(--muted)",
                        borderColor: t ? statusColor[t.status] + "50" : "var(--border)",
                      }}>
                      {t ? (
                        <>
                          <div className="flex items-center gap-1.5 mb-2">
                            <div className="w-2 h-2 rounded-full flex-shrink-0"
                              style={{ background: statusColor[t.status] }} />
                            <span className="text-xs font-medium truncate">{t.name.split(" ")[0]}</span>
                          </div>
                          {t.activeError ? (
                            <div className="text-xs px-1.5 py-0.5 rounded font-medium"
                              style={{ background: "rgba(239,68,68,0.2)", color: "#dc2626" }}>
                              {t.activeError}
                            </div>
                          ) : t.score > 0 ? (
                            <div className="font-mono text-sm font-500" style={{ color: statusColor[t.status] }}>{t.score}%</div>
                          ) : (
                            <div className="text-xs" style={{ color: "var(--muted-foreground)" }}>
                              {t.status === "not_taken" ? (lang === "en" ? "Waiting" : "Gutezeera") : (lang === "en" ? "Live" : "Nzima")}
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="h-10 flex items-center justify-center text-xs" style={{ color: "var(--border)" }}>—</div>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-4 mt-6 pt-4 border-t" style={{ borderColor: "var(--border)" }}>
              {[
                { label: tr.competent, color: "#22c55e" },
                { label: tr.expiring, color: "#f59e0b" },
                { label: tr.expired, color: "#ef4444" },
                { label: "Live", color: "var(--primary)" },
                { label: tr.notTaken, color: "var(--border)" },
              ].map((l, i) => (
                <div key={i} className="flex items-center gap-1.5 text-xs" style={{ color: "var(--muted-foreground)" }}>
                  <div className="w-2.5 h-2.5 rounded-full" style={{ background: l.color }} />
                  {l.label}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border mb-8 overflow-hidden" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border)", background: "var(--muted)" }}>
                    {[tr.name, tr.course, tr.score, tr.status, tr.lastAssessed].map((h, i) => (
                      <th key={i} className="text-left px-5 py-3 text-xs font-mono uppercase tracking-wider"
                        style={{ color: "var(--muted-foreground)" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {trainees.map((t, i) => (
                    <tr key={t.id} style={{ borderBottom: i < trainees.length - 1 ? "1px solid var(--border)" : undefined }}>
                      <td className="px-5 py-3 font-medium">
                        <div className="flex items-center gap-2">
                          {t.activeError && <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "#ef4444" }} />}
                          {t.name}
                        </div>
                      </td>
                      <td className="px-5 py-3" style={{ color: "var(--muted-foreground)" }}>{t.course}</td>
                      <td className="px-5 py-3 font-mono">
                        {t.score > 0 ? (
                          <span style={{ color: statusColor[t.status] }}>{t.score}%</span>
                        ) : (
                          <span style={{ color: "var(--muted-foreground)" }}>—</span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs"
                          style={{ background: statusBg[t.status], color: statusColor[t.status] }}>
                          <div className="w-1.5 h-1.5 rounded-full" style={{ background: statusColor[t.status] }} />
                          {tr[t.status === "not_taken" ? "notTaken" : t.status === "active" ? "roomView" : t.status as "competent" | "expiring" | "expired"]}
                        </div>
                      </td>
                      <td className="px-5 py-3 text-xs" style={{ color: "var(--muted-foreground)" }}>{t.lastDate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="mb-8">
          <GuidelineNote lang={lang} variant="compact" />
        </div>

        <p className="text-center text-xs" style={{ color: "var(--muted-foreground)" }}>{DISCLAIMER.full[lang]}</p>
      </div>
    </div>
  );
}
