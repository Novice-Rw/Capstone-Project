// Novice V2 — evidence and honesty data layer
//
// Everything the product claims about its own accuracy lives here, so a claim
// can only appear in the UI if it appears in this file with its caveat attached.
//
// The positioning depends on stating limits plainly: the deck puts the field
// recoil number on a slide rather than in a footnote, and the product does the
// same. A trainer deciding whether to trust a recoil pass needs to know that
// class degrades in the field.

import type { Text } from "./curriculum";

export type ClassPerformance = {
  key: string;
  label: Text;
  /** Weighted F1 on the held-out test set. */
  labF1: number;
  /** Accuracy on the held-out lab test set. */
  lab: number;
  /** Accuracy observed in field deployment. */
  field: number;
  /** True when the lab-to-field drop is large enough to warn about in-product. */
  flagged: boolean;
};

/** Held-out lab benchmark vs field deployment, V1 model. */
export const MODEL_PERFORMANCE: ClassPerformance[] = [
  {
    key: "rate",
    label: { en: "Rate", rw: "Umuvuduko" },
    labF1: 93.3,
    lab: 92.8,
    field: 82.1,
    flagged: false,
  },
  {
    key: "depth",
    label: { en: "Depth", rw: "Ubujyakuzimu" },
    labF1: 98.0,
    lab: 98.0,
    field: 92.7,
    flagged: false,
  },
  {
    key: "recoil",
    label: { en: "Recoil", rw: "Kurekura" },
    labF1: 89.8,
    lab: 89.7,
    field: 32.9,
    flagged: true,
  },
];

export const EVIDENCE_BASE = {
  trainees: 9,
  sessions: 59,
  partner: "ESHS",
  trainingSet: "CPR-Coach (Wang et al., 2023)",
  caveat: {
    en: "Field figures come from 9 trainees across 59 sessions. The confidence intervals are wide and we do not claim otherwise.",
    rw: "Imibare y'aho bakorera ivuye ku bantu 9 mu masomo 59. Ntabwo dushobora kuyishingiraho cyane.",
  },
};

/** Pre-registered engineering targets. Shown as targets, never as achievements. */
export const ENGINEERING_TARGETS: { label: Text; target: string }[] = [
  { label: { en: "Inference latency", rw: "Igihe cyo gusuzuma" }, target: "< 100 ms per window" },
  { label: { en: "Landmark throughput", rw: "Umuvuduko w'ibimenyetso" }, target: "≥ 25 FPS on a 2 GB-RAM device" },
  { label: { en: "Classifier F1", rw: "F1 y'icyitegererezo" }, target: "macro ≥ 80%, per-class ≥ 70%" },
  { label: { en: "Rate accuracy", rw: "Ukuri kw'umuvuduko" }, target: "within ± 5 bpm" },
  { label: { en: "Model / app size", rw: "Ingano y'icyitegererezo" }, target: "< 5 MB / < 50 MB" },
  { label: { en: "Usability (SUS)", rw: "Uburyo bworoshye" }, target: "≥ 68, pre-registered" },
];

// ─── Retention ─────────────────────────────────────────────────────────────
// The north-star metric: what share of a cohort is still passing at day 90.
// The classroom baseline it has to beat is ~11%.

export type RetentionPoint = {
  day: 0 | 30 | 90 | 180;
  label: Text;
  /** Percentage of the cohort passing at this checkpoint, or null if not yet reached. */
  cohort: number | null;
  /** Published classroom baseline for comparison. */
  classroom: number;
  measured: boolean;
};

export const RETENTION_CURVE: RetentionPoint[] = [
  { day: 0, label: { en: "Day 0 — course end", rw: "Umunsi 0 — iherezo ry'isomo" }, cohort: 78, classroom: 57, measured: true },
  { day: 30, label: { en: "Day 30", rw: "Umunsi 30" }, cohort: 71, classroom: 34, measured: true },
  { day: 90, label: { en: "Day 90", rw: "Umunsi 90" }, cohort: null, classroom: 11, measured: false },
  { day: 180, label: { en: "Day 180", rw: "Umunsi 180" }, cohort: null, classroom: 8, measured: false },
];

export const RETENTION_TARGET = 60;

export const RETENTION_NOTE = {
  en: "Day 90 is the readout no training body in the region currently holds. Until it is measured, this panel shows it as pending — not as a projection.",
  rw: "Umunsi wa 90 ni umubare nta shuri ryigisha rifite muri kano karere. Kugeza upimwe, ntitwawuteganya.",
};

// ─── Standing disclaimers ──────────────────────────────────────────────────
// One definition, used everywhere, so the wording cannot drift between screens.

export const DISCLAIMER = {
  short: {
    en: "Training tool · Not a clinical medical device",
    rw: "Igikoresho cy'amahugurwa · Si igikoresho cy'ubuvuzi",
  },
  full: {
    en: "Novice is a training tool. It is not a validated clinical medical device.",
    rw: "Novice ni igikoresho cy'amahugurwa. Si igikoresho cy'ubuvuzi cyemejwe.",
  },
  scope: {
    en: "Novice assesses technique form from camera pose landmarks. It does not measure compression depth in centimetres, applied force, or any physiological signal.",
    rw: "Novice isuzuma imiterere y'ubuhanga ikoresheje kamera. Ntipima ubujyakuzimu, imbaraga cyangwa ikimenyetso cy'umubiri.",
  },
  competence: {
    en: "A competence score ages. It expires and is retested at day 30, 90 and 180 — it is not a certificate with an issue date.",
    rw: "Amanota y'ubushobozi arasaza. Arangira, ugasubirwamo ku munsi wa 30, 90 na 180.",
  },
};

/**
 * Kinyarwanda copy across V2 has not yet been through native-speaker and
 * clinical SME review. The product says so rather than presenting draft
 * translations as finished ones.
 */
export const RW_REVIEW_STATUS = {
  reviewed: false,
  note: {
    en: "Kinyarwanda copy is draft, pending native-speaker and clinical review.",
    rw: "Ikinyarwanda ni umushinga, kigitegereje isuzuma ry'abanyarwanda n'abaganga.",
  },
};

/** Ethics and consent posture, carried over from the V1 research build. */
export const ETHICS = {
  committee: "ALU Senate Research Ethics Committee",
  advisor: "Belyse Mukayiranga",
  supervisor: "Marvin Ogore",
  partner: "ESHS",
  dataNote: {
    en: "Session video is processed on the device to extract pose landmarks. Landmarks and scores are stored; raw video is not retained unless you separately consent to recording for research.",
    rw: "Amashusho asuzumwa kuri iyi mudasobwa. Ibimenyetso n'amanota bibikwa; amashusho ntabikwa keretse ubyemeye.",
  },
};
