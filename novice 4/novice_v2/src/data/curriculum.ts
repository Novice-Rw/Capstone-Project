// Novice V2 — curriculum data layer
//
// Source of truth for what Novice teaches and what it assesses.
//
// Every protocol step and rubric item below is traceable to the ESHS "First Aid
// Training Manual — Basic First Aid" (Emergency, Safety and Health Services,
// Rwanda, produced with support from the Belgian Red Cross, Flanders). Module
// numbers refer to that manual. Where Novice scores against a threshold that
// differs from the printed manual, the divergence is recorded in
// GUIDELINE_DIVERGENCES below rather than silently applied — see
// components/GuidelineNote.tsx.
//
// Scope discipline (carried from the pitch deck, and enforced in the UI):
// Novice assesses technique FORM from pose landmarks. It does not measure
// compression depth in centimetres, applied pressure, or any physiological
// signal. Items the camera cannot judge are declared, not hidden.

export type Lang = "en" | "rw";

/** A string pair. `rw` copy for V2 techniques is pending native-speaker and SME review. */
export type Text = { en: string; rw: string };

export type TechniqueId = "cpr" | "recovery" | "bleeding";

/**
 * How a technique is scored.
 * - `continuous`: a repeating motion judged on rate/quality over a window (CPR).
 * - `sequence`:   an ordered set of positions judged step by step
 *                 (recovery position, bleeding control). These are the
 *                 "sequence-and-position skills" the landmark pipeline already
 *                 handles, per the V2 roadmap.
 * - `guidance`:   delivered as step-by-step instruction, not camera-assessed.
 */
export type AssessmentMode = "continuous" | "sequence" | "guidance";

export type RubricItem = {
  key: string;
  label: Text;
  /** Whether the pose model assesses this item at all. */
  assessed: boolean;
  /** Required when `assessed` is false. Shown verbatim to the trainee. */
  notAssessedReason?: Text;
  /** Where in the ESHS manual this item comes from. */
  source: string;
};

export type ProtocolStep = {
  n: number;
  text: Text;
  /**
   * What the camera can actually check for this step, or null when the step is
   * verbal, tactile or clinical and therefore outside what pose landmarks can
   * see. A null cue still appears in the protocol — it is taught, just not scored.
   */
  cue: Text | null;
};

export type Technique = {
  id: TechniqueId;
  /** ESHS manual module this technique is drawn from. */
  module: number;
  moduleTitle: string;
  name: Text;
  desc: Text;
  mode: Exclude<AssessmentMode, "guidance">;
  /** Assessment window in seconds. */
  durationSec: number;
  /** Percentage of assessed rubric items required to be marked competent. */
  passMark: number;
  /** True once Kinyarwanda copy has been through native-speaker + SME review. */
  rwReviewed: boolean;
  protocol: ProtocolStep[];
  rubric: RubricItem[];
  /** Stated plainly on the technique card — the honest limit of this module. */
  limits: Text;
};

// ─── The three camera-assessed techniques ──────────────────────────────────
// CPR is the clinical anchor and the only one with a purpose-built labelled
// dataset (CPR-Coach, Wang et al., 2023). Recovery position and severe bleeding
// are sequence-and-position skills added in V2.

export const TECHNIQUES: Technique[] = [
  {
    id: "cpr",
    module: 5,
    moduleTitle: "Respiratory arrest and cardio respiratory resuscitation",
    name: { en: "CPR", rw: "CPR" },
    desc: {
      en: "Chest compressions — cardiopulmonary resuscitation",
      rw: "Gukanda igituza — gukomeza umutima n'ubuhumekero",
    },
    mode: "continuous",
    durationSec: 120,
    passMark: 70,
    rwReviewed: false,
    protocol: [
      {
        n: 1,
        text: {
          en: "Kneel at the side of the victim, at the level of the chest.",
          rw: "Pfukama ku ruhande rw'uwahohotewe, ku rwego rw'igituza.",
        },
        cue: {
          en: "Both knees down, shoulders level with the chest",
          rw: "Amavi yombi hasi, ibitugu bingana n'igituza",
        },
      },
      {
        n: 2,
        text: {
          en: "Place the heel of one hand in the centre of the chest, the second hand on top, and interlock your fingers.",
          rw: "Shyira agatsinsino k'ukuboko kumwe hagati y'igituza, ukundi hejuru, uhuze intoki.",
        },
        cue: {
          en: "Hands together, centred on the sternum",
          rw: "Ibiganza hamwe, hagati y'igituza",
        },
      },
      {
        n: 3,
        text: {
          en: "Keep your shoulders directly above your hands with your arms straight.",
          rw: "Ibitugu bibe hejuru y'ibiganza, amaboko agororotse.",
        },
        cue: {
          en: "Elbows locked, shoulders vertically over the hands",
          rw: "Inkokora zifunze, ibitugu hejuru y'ibiganza",
        },
      },
      {
        n: 4,
        text: {
          en: "Compress at 100–120 per minute, allowing the chest to come fully back up between compressions.",
          rw: "Kanda inshuro 100–120 ku munota, ureke igituza gisubire hejuru burundu.",
        },
        cue: {
          en: "Rate held in band; full release between compressions",
          rw: "Umuvuduko uri mu rwego; kurekura burundu hagati y'ugukanda",
        },
      },
      {
        n: 5,
        text: {
          en: "Do not press on the ribs, the upper belly or the tip of the sternum. Compression and release should take equal time.",
          rw: "Ntugakande ku mbavu, ku nda cyangwa ku mpera y'igituza. Gukanda no kurekura bingane mu gihe.",
        },
        cue: null,
      },
      {
        n: 6,
        text: {
          en: "Give 2 rescue breaths after every 30 compressions, or compress continuously if you cannot or do not want to give breaths.",
          rw: "Tanga umwuka inshuro 2 nyuma ya buri gukanda 30, cyangwa ukomeze gukanda gusa niba udashobora gutanga umwuka.",
        },
        cue: null,
      },
    ],
    rubric: [
      {
        key: "hands",
        label: { en: "Hand position (centre of chest)", rw: "Aho ibiganza bishyizwe (hagati y'igituza)" },
        assessed: true,
        source: "Module 5 — Techniques: chest compressions",
      },
      {
        key: "arms",
        label: { en: "Arm lock (elbows straight)", rw: "Amaboko agororotse (inkokora zifunze)" },
        assessed: true,
        source: "Module 5 — “with your extended upper limbs”",
      },
      {
        key: "posture",
        label: { en: "Body posture (shoulders over hands)", rw: "Imiterere y'umubiri (ibitugu hejuru y'ibiganza)" },
        assessed: true,
        source: "Module 5 — “shoulders at the right angle with the victim’s body”",
      },
      {
        key: "rate",
        label: { en: "Rate (100–120 / min)", rw: "Umuvuduko (100–120 ku munota)" },
        assessed: true,
        source: "ILCOR/AHA current guidance — see guideline record",
      },
      {
        key: "recoil",
        label: { en: "Full chest recoil", rw: "Igituza gisubira hejuru burundu" },
        assessed: true,
        source: "Module 5 — “let the chest expand again on the initial position”",
      },
      {
        key: "depth",
        label: { en: "Depth (5–6 cm)", rw: "Ubujyakuzimu (5–6 cm)" },
        assessed: false,
        notAssessedReason: {
          en: "Depth in centimetres is not measured. A camera sees form, not force — a pose-derived depth estimate is not a clinical measurement.",
          rw: "Ubujyakuzimu mu santimetero ntibupimwa. Kamera ibona imiterere, ntibona imbaraga.",
        },
        source: "Scope limit — stated in every session",
      },
    ],
    limits: {
      en: "Recoil is the weakest class in the field: 89.7% in lab, 32.9% in field deployment. Treat a recoil pass as provisional until the Rwandan dataset lands.",
      rw: "Kurekura ni cyo kibazo gikomeye mu kazi: 89.7% muri laboratwari, 32.9% mu bikorwa.",
    },
  },

  {
    id: "recovery",
    module: 3,
    moduleTitle: "Initial assessment — lateral position for security",
    name: { en: "Recovery position", rw: "Kuryamisha ku ruhande" },
    desc: {
      en: "Lateral safety position for an unconscious victim who is breathing",
      rw: "Kuryamisha ku ruhande uwataye ubwenge ariko agihumeka",
    },
    mode: "sequence",
    durationSec: 90,
    passMark: 70,
    rwReviewed: false,
    protocol: [
      {
        n: 1,
        text: {
          en: "Confirm the victim is unconscious but breathing normally. Remove their glasses if worn.",
          rw: "Emeza ko uwahohotewe yataye ubwenge ariko agihumeka neza. Kuramo indorerwamo niba azambaye.",
        },
        cue: null,
      },
      {
        n: 2,
        text: {
          en: "Straighten the legs so they lie together along the axis of the body.",
          rw: "Gorora amaguru abe hamwe ku murongo w'umubiri.",
        },
        cue: {
          en: "Both legs extended and parallel",
          rw: "Amaguru yombi agororotse kandi angana",
        },
      },
      {
        n: 3,
        text: {
          en: "Kneel beside the victim, at the level of the chest.",
          rw: "Pfukama iruhande rw'uwahohotewe, ku rwego rw'igituza.",
        },
        cue: {
          en: "Kneeling beside the torso, not at the head or feet",
          rw: "Upfukamye iruhande rw'igituza",
        },
      },
      {
        n: 4,
        text: {
          en: "Place the near arm at a right angle to the body, elbow bent, palm facing up.",
          rw: "Shyira ukuboko kwegereye ku mfuruka y'iburyo, inkokora yunamye, ikiganza kireba hejuru.",
        },
        cue: {
          en: "Near arm at ~90° at shoulder and elbow",
          rw: "Ukuboko kwegereye kuri ~90° ku rutugu no ku nkokora",
        },
      },
      {
        n: 5,
        text: {
          en: "Bring the far hand across and hold the back of it against the cheek on your side, under the ear.",
          rw: "Zana ikiganza cya kure ukigumishe ku itama ry'uruhande rwawe, munsi y'ugutwi.",
        },
        cue: {
          en: "Far hand held at the cheek, back of hand to skin",
          rw: "Ikiganza cya kure kiri ku itama",
        },
      },
      {
        n: 6,
        text: {
          en: "With your free hand, grasp the far leg above the knee and keep the foot on the ground.",
          rw: "N'ikiganza cyawe kidafite icyo gikora, fata ukuguru kwa kure hejuru y'ivi, ikirenge kigume hasi.",
        },
        cue: {
          en: "Far knee raised, foot flat on the ground",
          rw: "Ivi rya kure ryazamuwe, ikirenge kiri hasi",
        },
      },
      {
        n: 7,
        text: {
          en: "Pull the raised leg towards you to roll the victim onto their side, until the knee touches the ground.",
          rw: "Kurura ukuguru kwazamuwe uze iwawe kugeza ivi rikoze hasi.",
        },
        cue: {
          en: "Roll completed onto the side; knee in contact with the ground",
          rw: "Yahindukiye ku ruhande; ivi rikoze hasi",
        },
      },
      {
        n: 8,
        text: {
          en: "Position the upper leg at a right angle to the hip.",
          rw: "Shyira ukuguru kwo hejuru ku mfuruka y'iburyo n'ikibuno.",
        },
        cue: {
          en: "Upper hip and knee both near 90°",
          rw: "Ikibuno n'ivi byo hejuru hafi ya 90°",
        },
      },
      {
        n: 9,
        text: {
          en: "Tilt the head back and make sure the mouth is open and directed towards the ground so fluids can drain.",
          rw: "Unamisha umutwe inyuma, umunwa ufunguke werekeje hasi kugira ngo amazi asohoke.",
        },
        cue: {
          en: "Head tilted back, face angled downward",
          rw: "Umutwe wunamye inyuma, mu maso hareba hasi",
        },
      },
      {
        n: 10,
        text: {
          en: "Check regularly that breathing is still normal.",
          rw: "Genzura buri gihe ko agihumeka neza.",
        },
        cue: null,
      },
    ],
    rubric: [
      {
        key: "kneel",
        label: { en: "Kneeling position beside chest", rw: "Gupfukama iruhande rw'igituza" },
        assessed: true,
        source: "Module 3 — “knee besides the victim, at the level of his chest”",
      },
      {
        key: "near-arm",
        label: { en: "Near arm at right angle, palm up", rw: "Ukuboko kwegereye ku mfuruka, ikiganza hejuru" },
        assessed: true,
        source: "Module 3 — lateral position technique",
      },
      {
        key: "far-hand",
        label: { en: "Far hand held to the cheek", rw: "Ikiganza cya kure ku itama" },
        assessed: true,
        source: "Module 3 — “back of the victim’s hand under his/her ear”",
      },
      {
        key: "leg-grip",
        label: { en: "Far leg raised, foot on the ground", rw: "Ukuguru kwa kure kwazamuwe, ikirenge hasi" },
        assessed: true,
        source: "Module 3 — lateral position technique",
      },
      {
        key: "roll",
        label: { en: "Roll completed onto the side", rw: "Guhindukirira ku ruhande byarangiye" },
        assessed: true,
        source: "Module 3 — “turn the victim, pull the leg until the knee touches the ground”",
      },
      {
        key: "upper-leg",
        label: { en: "Upper leg at right angle to hip", rw: "Ukuguru kwo hejuru ku mfuruka n'ikibuno" },
        assessed: true,
        source: "Module 3 — lateral position technique",
      },
      {
        key: "head-tilt",
        label: { en: "Head tilted, mouth directed to the ground", rw: "Umutwe wunamye, umunwa ureba hasi" },
        assessed: true,
        source: "Module 3 — “mouth must be directed towards the ground”",
      },
      {
        key: "airway-patent",
        label: { en: "Airway actually clear", rw: "Inzira y'umwuka ifunguye koko" },
        assessed: false,
        notAssessedReason: {
          en: "Whether the airway is truly clear is a clinical judgement. The camera confirms the position that protects it, not the airway itself.",
          rw: "Kumenya niba inzira y'umwuka ifunguye ni icyemezo cy'ubuvuzi. Kamera yemeza imiterere gusa.",
        },
        source: "Scope limit",
      },
      {
        key: "breathing-check",
        label: { en: "Breathing re-checked", rw: "Guhumeka byongeye kugenzurwa" },
        assessed: false,
        notAssessedReason: {
          en: "Breathing is checked by look, listen and feel. Novice does not measure respiration.",
          rw: "Guhumeka bigenzurwa n'amaso, amatwi n'ukuboko. Novice ntibipima.",
        },
        source: "Scope limit",
      },
    ],
    limits: {
      en: "Sequence and joint angles only. Novice does not confirm consciousness, breathing or a patent airway — a trainee can score full marks on a manikin that is not a person in danger.",
      rw: "Urutonde n'imfuruka z'ingingo gusa. Novice ntiyemeza ubwenge, guhumeka cyangwa inzira y'umwuka.",
    },
  },

  {
    id: "bleeding",
    module: 10,
    moduleTitle: "Bleeding or hemorrhage",
    name: { en: "Severe bleeding control", rw: "Guhagarika amaraso menshi" },
    desc: {
      en: "Direct compression and compressive dressing for severe external bleeding",
      rw: "Gukanda no gupfuka igikomere cy'amaraso menshi",
    },
    mode: "sequence",
    durationSec: 90,
    passMark: 70,
    rwReviewed: false,
    protocol: [
      {
        n: 1,
        text: {
          en: "Protect yourself: put on latex gloves, and remove or secure any sharp object that caused the injury.",
          rw: "Irinde: ambara uturindantoki, ukureho ibintu bikaze byatera igikomere.",
        },
        cue: null,
      },
      {
        n: 2,
        text: {
          en: "Apply direct compression to the wound straight away. Severe external bleeding is stopped before you alert.",
          rw: "Kanda ku gikomere ako kanya. Amaraso menshi ahagarikwa mbere yo guhamagara ubutabazi.",
        },
        cue: {
          en: "Both hands on the wound site, arms loaded",
          rw: "Ibiganza byombi ku gikomere, amaboko akanda",
        },
      },
      {
        n: 3,
        text: {
          en: "If the victim is conscious, ask them to press with their own hand while you prepare the dressing.",
          rw: "Niba uwahohotewe azi ubwenge, musabe akande n'ikiganza cye mu gihe utegura ipfuko.",
        },
        cue: null,
      },
      {
        n: 4,
        text: {
          en: "Hold the pressure without lifting off. Releasing to look at the wound restarts the bleeding.",
          rw: "Komeza gukanda utarekuye. Kurekura kugira ngo urebe igikomere bituma amaraso yongera gusohoka.",
        },
        cue: {
          en: "Hands stay in contact — no lift-off during the hold",
          rw: "Ibiganza bikomeza gukora ku gikomere",
        },
      },
      {
        n: 5,
        text: {
          en: "Apply a compressive dressing: bandage firmly enough to stop the bleeding but not so tight that blood supply is cut off.",
          rw: "Shyiraho ipfuko rikanda: ripfuke bihagije guhagarika amaraso ariko ntirihagarike amaraso yose.",
        },
        cue: {
          en: "Wrapping motion around the limb, pressure maintained",
          rw: "Gupfuka ukuzenguruka, gukanda gukomeje",
        },
      },
      {
        n: 6,
        text: {
          en: "If the dressing soaks through, do not remove it — add another dressing on top.",
          rw: "Niba ipfuko ryuzuye amaraso, ntirikureho — ongeraho irindi hejuru.",
        },
        cue: null,
      },
      {
        n: 7,
        text: {
          en: "If the victim feels faint or may go into shock, lay them down.",
          rw: "Niba uwahohotewe yumva ataye imbaraga, mutambike hasi.",
        },
        cue: {
          en: "Victim moved to a lying position",
          rw: "Uwahohotewe yatambitswe hasi",
        },
      },
      {
        n: 8,
        text: {
          en: "Check the limb below the dressing for colour change, swelling or loss of sensation. Loosen slightly if present — never remove.",
          rw: "Genzura munsi y'ipfuko: guhinduka ibara, kubyimba cyangwa kutumva. Legeza gato, ariko ntukureho.",
        },
        cue: null,
      },
      {
        n: 9,
        text: {
          en: "A tourniquet is for extreme cases only — amputation or bleeding that direct compression cannot stop. Record the time it was applied.",
          rw: "Umuzingi ukoreshwa mu bihe bikomeye gusa. Andika isaha washyizeho.",
        },
        cue: null,
      },
    ],
    rubric: [
      {
        key: "compression-placement",
        label: { en: "Direct compression on the wound", rw: "Gukanda ku gikomere ubwacyo" },
        assessed: true,
        source: "Module 10 — Action: external bleeding",
      },
      {
        key: "compression-speed",
        label: { en: "Compression applied without delay", rw: "Gukanda byakozwe nta gutinda" },
        assessed: true,
        source: "Module 10 — “stop the hemorrhage as soon as possible”",
      },
      {
        key: "pressure-hold",
        label: { en: "Pressure held without lifting off", rw: "Gukanda gukomeje nta kurekura" },
        assessed: true,
        source: "Module 10 — direct compression",
      },
      {
        key: "arm-position",
        label: { en: "Arms straight, weight over the wound", rw: "Amaboko agororotse, uremerera ku gikomere" },
        assessed: true,
        source: "Module 10 — compressive dressing technique",
      },
      {
        key: "dressing",
        label: { en: "Compressive dressing applied over the site", rw: "Ipfuko rikanda ryashyizweho" },
        assessed: true,
        source: "Module 10 — Technique: compressive dressing",
      },
      {
        key: "victim-position",
        label: { en: "Victim laid down if faint risk", rw: "Uwahohotewe yatambitswe" },
        assessed: true,
        source: "Module 10 — “put the victim in a lying position”",
      },
      {
        key: "pressure-force",
        label: { en: "Pressure actually sufficient to stop bleeding", rw: "Imbaraga zihagije guhagarika amaraso" },
        assessed: false,
        notAssessedReason: {
          en: "Applied force is not measured. The camera sees where your hands are and that they stay there, not how hard you press.",
          rw: "Imbaraga zikoreshwa ntizipimwa. Kamera ibona aho ibiganza biri, ntibona uko ukanda cyane.",
        },
        source: "Scope limit",
      },
      {
        key: "distal-circulation",
        label: { en: "Blood supply below the dressing preserved", rw: "Amaraso munsi y'ipfuko akomeza kugenda" },
        assessed: false,
        notAssessedReason: {
          en: "Colour change, swelling and loss of sensation are checked by hand and by asking the victim. Novice cannot see them.",
          rw: "Guhinduka ibara, kubyimba no kutumva bigenzurwa n'ikiganza no kubaza uwahohotewe.",
        },
        source: "Scope limit",
      },
    ],
    limits: {
      en: "Placement and continuity of compression only. Novice does not measure applied force, blood loss, or whether the bleeding actually stopped.",
      rw: "Aho ukanda n'uko ukomeza gusa. Novice ntipima imbaraga cyangwa amaraso yatakaye.",
    },
  },
];

export function getTechnique(id: string): Technique | undefined {
  return TECHNIQUES.find((t) => t.id === id);
}

// ─── The full ESHS curriculum ──────────────────────────────────────────────
// All 21 modules of the manual. Three are camera-assessed in V2; the rest are
// delivered as step-by-step guidance. Showing the whole curriculum — and being
// explicit about which parts are measured — is the point: it is what separates
// "we scored you" from "we handed you a certificate".

export type CurriculumModule = {
  n: number;
  title: string;
  coverage: "assessed" | "guidance";
  techniqueId?: TechniqueId;
};

export const CURRICULUM: CurriculumModule[] = [
  { n: 1, title: "Principles of first aid", coverage: "guidance" },
  { n: 2, title: "Emergency evacuation techniques", coverage: "guidance" },
  { n: 3, title: "Initial assessment", coverage: "assessed", techniqueId: "recovery" },
  { n: 4, title: "Unconsciousness", coverage: "guidance" },
  { n: 5, title: "Respiratory arrest and cardio respiratory resuscitation", coverage: "assessed", techniqueId: "cpr" },
  { n: 6, title: "Respiratory problems", coverage: "guidance" },
  { n: 7, title: "Cardiac problems", coverage: "guidance" },
  { n: 8, title: "Shock", coverage: "guidance" },
  { n: 9, title: "Stroke", coverage: "guidance" },
  { n: 10, title: "Bleeding or hemorrhage", coverage: "assessed", techniqueId: "bleeding" },
  { n: 11, title: "Epistaxis or bleeding from nose", coverage: "guidance" },
  { n: 12, title: "Electrocution", coverage: "guidance" },
  { n: 13, title: "Wounds", coverage: "guidance" },
  { n: 14, title: "Burns", coverage: "guidance" },
  { n: 15, title: "Trauma of bones and joints", coverage: "guidance" },
  { n: 16, title: "Injuries of the head, neck and back", coverage: "guidance" },
  { n: 17, title: "Animal bites and stings", coverage: "guidance" },
  { n: 18, title: "Poisoning", coverage: "guidance" },
  { n: 19, title: "Fever", coverage: "guidance" },
  { n: 20, title: "Seizures", coverage: "guidance" },
  { n: 21, title: "Fainting", coverage: "guidance" },
];

/** The four steps every module of the manual is organised around. */
export const FOUR_STEPS: { step: Text; body: Text }[] = [
  {
    step: { en: "1. Security", rw: "1. Umutekano" },
    body: {
      en: "A victim and a first aider alive are more valuable than two victims. Secure the scene before you approach.",
      rw: "Uwahohotewe n'utabara bombi bakiriho baruta abahohotewe babiri. Banza urebe umutekano.",
    },
  },
  {
    step: { en: "2. Findings", rw: "2. Gusuzuma" },
    body: {
      en: "Initial assessment of the vital functions first, then the secondary assessment. Large wounds do not come first.",
      rw: "Banza usuzume ibikorwa by'ingenzi by'ubuzima, hanyuma usuzume ibindi.",
    },
  },
  {
    step: { en: "3. Alert", rw: "3. Guhamagara" },
    body: {
      en: "Alert the ambulance and emergency medical services, or get the victim to the nearest facility.",
      rw: "Hamagara imbangukiragutabara cyangwa ujyane uwahohotewe ku bitaro bya hafi.",
    },
  },
  {
    step: { en: "4. Action", rw: "4. Igikorwa" },
    body: {
      en: "Act within what you have been trained to do — and keep doing it until help arrives.",
      rw: "Kora ibyo wahuguriwe, ukomeze kugeza ubutabazi buhageze.",
    },
  },
];

// ─── Guideline reconciliation ──────────────────────────────────────────────
// The pitch deck commits to scoring against current ILCOR/AHA guidance rather
// than the figures printed in the national manual, with every divergence
// documented and countersigned by the clinical advisor. This is that record.
// It is rendered in the product (components/GuidelineNote.tsx), not kept in a
// slide — a trainer who is teaching from the manual is entitled to know exactly
// where the app disagrees with the book in their hand, and why.

export type DivergenceStatus = "documented" | "signed-off";

export type GuidelineDivergence = {
  parameter: Text;
  /** Quoted from the ESHS manual. */
  manual: string;
  /** Current international guidance. */
  current: string;
  /** What Novice actually scores against. */
  scoredAgainst: string;
  rationale: Text;
  status: DivergenceStatus;
};

export const GUIDELINE_DIVERGENCES: GuidelineDivergence[] = [
  {
    parameter: { en: "Compression depth", rw: "Ubujyakuzimu bwo gukanda" },
    manual: "“press and have at least 4-5 cm of depth”",
    current: "5–6 cm for an adult",
    scoredAgainst: "5–6 cm",
    rationale: {
      en: "The 4–5 cm figure predates the current guideline revision. Novice teaches and scores the current range.",
      rw: "Umubare wa 4–5 cm ni uwa kera. Novice yigisha kandi igapima urwego rw'ubu.",
    },
    status: "documented",
  },
  {
    parameter: { en: "Compression rate", rw: "Umuvuduko wo gukanda" },
    manual: "“100 compressions per minute”",
    current: "100–120 per minute",
    scoredAgainst: "100–120 / min",
    rationale: {
      en: "The manual gives a single target rather than a band. Novice scores the band, so a trainee at 115/min is not marked down.",
      rw: "Igitabo gitanga umubare umwe, Novice ipima urwego rwose.",
    },
    status: "documented",
  },
  {
    parameter: { en: "Internal inconsistency in the manual", rw: "Ukutumvikana muri icyo gitabo" },
    manual: "“100 compressions per minute. This is equivalent to 2 compressions per second.”",
    current: "100/min is 1.7 per second; 2 per second is 120/min",
    scoredAgainst: "100–120 / min",
    rationale: {
      en: "The two figures in the same sentence do not agree. Scoring the 100–120 band covers both readings, and the discrepancy is flagged for the manual’s next revision.",
      rw: "Imibare yombi ntihuza. Urwego rwa 100–120 rukubiyemo byombi.",
    },
    status: "documented",
  },
  {
    parameter: { en: "Hand landmark wording", rw: "Amagambo ku kiganza" },
    manual: "“place the elbow of one hand in the center of the chest”",
    current: "Heel of the hand on the lower half of the sternum",
    scoredAgainst: "Heel of the hand, centred on the sternum",
    rationale: {
      en: "“Elbow” here is a translation artefact for the heel of the hand; taken literally the instruction is not performable. Novice teaches the heel of the hand and flags the wording for correction.",
      rw: "Ijambo “inkokora” ni ikosa ryo guhindura; ni agatsinsino k'ikiganza.",
    },
    status: "documented",
  },
  {
    parameter: { en: "Compression–ventilation ratio", rw: "Igipimo cyo gukanda no guhumeka" },
    manual: "30 compressions to 2 mouth-to-mouth",
    current: "30:2 for a single lay rescuer",
    scoredAgainst: "30:2 — no divergence",
    rationale: {
      en: "Manual and current guidance agree. Recorded so the absence of a divergence is explicit rather than assumed.",
      rw: "Igitabo n'amabwiriza y'ubu birahuza.",
    },
    status: "signed-off",
  },
];

/**
 * Sign-off state for the guideline record as a whole. The pitch deck commits to
 * divergences being "documented and countersigned by our clinical advisor" —
 * until that countersignature exists, the product says so.
 */
export const GUIDELINE_SIGNOFF = {
  advisor: "Belyse Mukayiranga",
  role: { en: "Clinical Advisor", rw: "Umujyanama mu by'ubuvuzi" },
  signedOff: false,
  note: {
    en: "Awaiting clinical advisor countersignature on the divergence record. Until then these thresholds are the engineering team’s reading of current guidance, not a clinical ruling.",
    rw: "Turategereje umukono w'umujyanama mu by'ubuvuzi kuri iyi nyandiko.",
  },
};

export const MANUAL_CITATION =
  "ESHS, First Aid Training Manual — Basic First Aid (Emergency, Safety and Health Services, Rwanda; with the support of the Belgian Red Cross, Flanders)";
