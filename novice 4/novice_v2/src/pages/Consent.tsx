import { useState } from "react";
import type { Lang } from "../data/curriculum";
import { DISCLAIMER, ETHICS } from "../data/evidence";

type Props = {
  lang: Lang;
  onAccept: () => void;
  onDecline: () => void;
};

const copy = {
  en: {
    title: "Before your first assessment",
    sub: "Novice records how you move so it can score your technique. Here is exactly what that means.",
    required: "Required",
    optional: "Optional",
    items: [
      {
        key: "processing",
        title: "Camera processing on this device",
        body: "Your camera feed is processed on this device to extract body landmarks — the positions of your shoulders, elbows, wrists, hips and knees. Raw video is not uploaded.",
        required: true,
      },
      {
        key: "storage",
        title: "Landmarks and scores are stored",
        body: "Landmark data, rubric outcomes, and your competence score are stored against your account so your trainer can see who is currently competent, and so you can be retested at day 30, 90 and 180.",
        required: true,
      },
      {
        key: "scope",
        title: "What this is and is not",
        body: "Novice is a training tool, not a validated clinical medical device. A score here does not certify you to treat anyone, and it is not a medical qualification.",
        required: true,
      },
      {
        key: "research",
        title: "Use my sessions for research",
        body: "Optional. Allows anonymised landmark data from your sessions to be used to train and evaluate the Rwandan technique dataset. You can decline and still be assessed normally.",
        required: false,
      },
      {
        key: "video",
        title: "Keep raw video from my sessions",
        body: "Optional and off by default. Retains the video itself for annotation by the clinical team. Declining does not affect your score in any way.",
        required: false,
      },
    ],
    withdraw:
      "You can withdraw at any time from Settings. Withdrawing removes your research consent and deletes retained video; competence records held by your employer or training body are governed by their own retention policy.",
    oversight: "Ethics oversight",
    accept: "I agree — continue",
    decline: "Not now",
    mustAccept: "The three required items must be accepted to be assessed.",
  },
  rw: {
    title: "Mbere y'isuzuma rya mbere",
    sub: "Novice yandika uko unyeganyega kugira ngo ihe amanota ubuhanga bwawe. Dore icyo bisobanura.",
    required: "Birakenewe",
    optional: "Si ngombwa",
    items: [
      {
        key: "processing",
        title: "Kamera isuzumirwa kuri iyi mudasobwa",
        body: "Amashusho ya kamera asuzumirwa kuri iyi mudasobwa kugira ngo hafatwe ibimenyetso by'umubiri — ibitugu, inkokora, ingasire, ibibuno n'amavi. Amashusho ntayoherezwa.",
        required: true,
      },
      {
        key: "storage",
        title: "Ibimenyetso n'amanota birabikwa",
        body: "Ibimenyetso, ibyavuye mu isuzuma n'amanota yawe bibikwa kuri konti yawe kugira ngo umutoza abone abafite ubushobozi, kandi usubirwemo ku munsi wa 30, 90 na 180.",
        required: true,
      },
      {
        key: "scope",
        title: "Icyo ari cyo n'icyo atari cyo",
        body: "Novice ni igikoresho cy'amahugurwa, si igikoresho cy'ubuvuzi cyemejwe. Amanota ntaguha uburenganzira bwo kuvura, kandi si impamyabushobozi y'ubuvuzi.",
        required: true,
      },
      {
        key: "research",
        title: "Koresha amasomo yanjye mu bushakashatsi",
        body: "Si ngombwa. Bituma ibimenyetso bitagaragaza umwirondoro bikoreshwa mu gutoza icyitegererezo cy'u Rwanda. Ushobora kubyanga ugakomeza gusuzumwa.",
        required: false,
      },
      {
        key: "video",
        title: "Bika amashusho y'amasomo yanjye",
        body: "Si ngombwa, kandi ntibikora ku bwabyo. Bibika amashusho kugira ngo abaganga bayasuzume. Kubyanga ntibigira ingaruka ku manota yawe.",
        required: false,
      },
    ],
    withdraw:
      "Ushobora kubihagarika igihe icyo ari cyo cyose muri Settings. Guhagarika bikuraho uruhushya rw'ubushakashatsi n'amashusho yabitswe.",
    oversight: "Ubugenzuzi bw'imyitwarire",
    accept: "Ndabyemera — komeza",
    decline: "Ntabwo ubu",
    mustAccept: "Ibintu bitatu bikenewe bigomba kwemerwa kugira ngo usuzumwe.",
  },
};

/**
 * Consent gate ahead of a trainee's first assessment.
 *
 * The V1 research build had consent, a participant gate and REC oversight; the
 * V2 product prototype had none, and the funded plan treats ethics, consent and
 * secure storage as a line item rather than an afterthought. This puts it back,
 * with the required and optional items separated so that agreeing to be scored
 * is not silently bundled with agreeing to hand over training video.
 */
export default function Consent({ lang, onAccept, onDecline }: Props) {
  const tr = copy[lang];
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const requiredKeys = tr.items.filter((i) => i.required).map((i) => i.key);
  const canContinue = requiredKeys.every((k) => checked[k]);

  function toggle(key: string) {
    setChecked((c) => ({ ...c, [key]: !c[key] }));
  }

  return (
    <div className="min-h-screen pt-14" style={{ background: "var(--background)", color: "var(--foreground)" }}>
      <div className="max-w-2xl mx-auto px-4 md:px-8 py-10">
        <h1 className="font-display font-700 text-3xl">{tr.title}</h1>
        <p className="text-sm mt-2 mb-8 leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
          {tr.sub}
        </p>

        <div className="flex flex-col gap-3 mb-6">
          {tr.items.map((item) => {
            const on = !!checked[item.key];
            return (
              <button
                key={item.key}
                onClick={() => toggle(item.key)}
                className="text-left rounded-2xl border p-5 flex gap-4 transition-all"
                style={{
                  background: "var(--card)",
                  borderColor: on ? "var(--primary)" : "var(--border)",
                }}
              >
                <div
                  className="w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 mt-0.5"
                  style={{
                    borderColor: on ? "var(--primary)" : "var(--border)",
                    background: on ? "var(--primary)" : "transparent",
                  }}
                >
                  {on && (
                    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="var(--primary-foreground)" strokeWidth="3">
                      <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display font-600 text-sm">{item.title}</span>
                    <span
                      className="text-xs px-2 py-0.5 rounded-full"
                      style={
                        item.required
                          ? { background: "var(--secondary)", color: "var(--secondary-foreground)" }
                          : { background: "var(--muted)", color: "var(--muted-foreground)" }
                      }
                    >
                      {item.required ? tr.required : tr.optional}
                    </span>
                  </div>
                  <p className="text-xs mt-1.5 leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
                    {item.body}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div
          className="rounded-xl border p-4 mb-4 text-xs leading-relaxed"
          style={{ background: "var(--muted)", borderColor: "var(--border)", color: "var(--muted-foreground)" }}
        >
          {tr.withdraw}
        </div>

        <div
          className="rounded-xl border p-4 mb-8 text-xs leading-relaxed"
          style={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--muted-foreground)" }}
        >
          <span className="font-medium" style={{ color: "var(--foreground)" }}>
            {tr.oversight}:
          </span>{" "}
          {ETHICS.committee} · {lang === "en" ? "Clinical advisor" : "Umujyanama"}: {ETHICS.advisor} ·{" "}
          {lang === "en" ? "Training partner" : "Umufatanyabikorwa"}: {ETHICS.partner}
          <p className="mt-2">{ETHICS.dataNote[lang]}</p>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onDecline}
            className="flex-1 py-3.5 rounded-xl font-display font-600 text-sm border transition-opacity hover:opacity-80"
            style={{ borderColor: "var(--border)", color: "var(--muted-foreground)", background: "transparent" }}
          >
            {tr.decline}
          </button>
          <button
            onClick={onAccept}
            disabled={!canContinue}
            className="flex-1 py-3.5 rounded-xl font-display font-600 text-sm transition-opacity"
            style={{
              background: canContinue ? "var(--primary)" : "var(--muted)",
              color: canContinue ? "var(--primary-foreground)" : "var(--muted-foreground)",
              cursor: canContinue ? "pointer" : "not-allowed",
            }}
          >
            {tr.accept}
          </button>
        </div>
        {!canContinue && (
          <p className="text-xs mt-3 text-center" style={{ color: "var(--muted-foreground)" }}>
            {tr.mustAccept}
          </p>
        )}

        <p className="text-center text-xs mt-8" style={{ color: "var(--muted-foreground)" }}>
          {DISCLAIMER.full[lang]}
        </p>
      </div>
    </div>
  );
}
