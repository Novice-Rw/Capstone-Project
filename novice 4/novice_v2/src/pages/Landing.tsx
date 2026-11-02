type Props = {
  lang: "en" | "rw";
  onGetStarted: () => void;
};

const copy = {
  en: {
    badge: "Rwanda · First-Aid Assessment",
    headline: "Your gateway to maintaining competence and life saving skillsets.",
    sub: "Camera-based technique assessment. Real-time correction. Competence that visibly ages.",
    cta: "Get started",
    ctaSub: "For institutions & trainees",
    stats: [
      { n: "91.3%", label: "of Africa has no emergency medical service" },
      { n: "5.1M", label: "deaths/year reachable by timely emergency care" },
      { n: "1 : 6", label: "instructor ratio where feedback breaks down" },
      { n: "57%→11%", label: "layperson pass rate — 3 months after training" },
    ],
    howTitle: "How Novice works",
    steps: [
      { icon: "📷", title: "Camera watches", body: "Your device camera tracks body landmarks as you perform the technique on a practice torso." },
      { icon: "🔊", title: "Speaks corrections", body: "A pose model classifies hand position, arm posture and cycle timing — then speaks the correction while you are still moving." },
      { icon: "📊", title: "Scores & retests", body: "Your attempt is scored against a rubric. You are retested at day 30, 90 and 180 because skill decays within three months." },
    ],
    forTitle: "Built for three audiences",
    roles: [
      { label: "Trainee", icon: "🧑‍🏭", who: "Moto-taxi rider, factory worker, hotel or construction staff", gets: "Step-by-step guidance. Live feedback. Competence countdown." },
      { label: "Instructor", icon: "🧑‍🏫", who: "Running a cohort of 20–40 trainees", gets: "Whole-room view. Know exactly where to walk. Past a 1:6 ratio, you still catch every error." },
      { label: "Organisation", icon: "🏢", who: "Safety officer or HR lead at a regulated employer", gets: "Per-site, per-shift compliance. One answer to a labour inspector: how many of my staff can perform this, today." },
    ],
    courses: ["CPR (Cardiopulmonary Resuscitation)", "Severe Bleeding Control", "Recovery Position"],
    coursesTitle: "Courses available",
    disclaimer: "Novice is a training tool. It is not a validated clinical medical device.",
    footerTagline: "Assessed by camera · Not medically certified",
  },
  rw: {
    badge: "Rwanda · Isuzuma ry'Ubuvuzi bw'Ibanze",
    headline: "Inzira yawe yo kubungabunga ubushobozi no gukiza ubuzima.",
    sub: "Isuzuma ry'ubuhanzi bwa kamera. Gutunga burundu. Ubushobozi buragaragara.",
    cta: "Tangira",
    ctaSub: "Ku miryango n'abahugurwa",
    stats: [
      { n: "91.3%", label: "ya Afurika nta serivisi y'ubutabazi bw'ihutirwa" },
      { n: "5.1M", label: "impfu ku mwaka zishobora gukizwa" },
      { n: "1 : 6", label: "igipimo cy'umwarimu aho ibisobanuro bihagaze" },
      { n: "57%→11%", label: "amanota y'umuturage — amezi 3 nyuma y'amahugurwa" },
    ],
    howTitle: "Novice ikora gute",
    steps: [
      { icon: "📷", title: "Kamera ireba", body: "Kamera yawe ikurikiranira ibice by'umubiri mu gihe ukora ubuhanzi ku mibiri y'ikizamini." },
      { icon: "🔊", title: "Ivuga gutunga", body: "Indorerezi isuzuma aho ibiganza biri, imiterere y'ingingo n'igihe cy'akanyamuneza — igavuga gutunga mu gihe ugitera imbere." },
      { icon: "📊", title: "Amanota n'ikigerekezo", body: "Ugerageza guhabwa amanota. Uzasubirwa ku munsi wa 30, 90 na 180 kuko ubushobozi bumanuka nyuma y'amezi atatu." },
    ],
    forTitle: "Yakozwe ku baturage batatu",
    roles: [
      { label: "Umunyeshuri", icon: "🧑‍🏭", who: "Umuforisi, umukozi w'ikariso, umunyahoteri cyangwa umukozi w'ubwubatsi", gets: "Amabwiriza y'intambwe ku ntambwe. Ibisobanuro buziranenge. Uburemere bw'ubushobozi." },
      { label: "Umwarimu", icon: "🧑‍🏫", who: "Akora na 20–40 by'abanyeshuri", gets: "Kureba inzu yose. Menya aho ugenda. Nyuma ya 1:6, uracyakora ikosa ryose." },
      { label: "Umuryango", icon: "🏢", who: "Umuyobozi w'umutekano cyangwa umukozi w'inzego", gets: "Kubahiriza ku rubuga, ku rutonde. Igisubizo kimwe k'umugenzuzi w'akazi." },
    ],
    courses: ["CPR (Gukomeza Pumpu y'Umutima)", "Kugenzura Amaraso Menshi", "Imiterere y'Kurikirira"],
    coursesTitle: "Amasomo aboneka",
    disclaimer: "Novice ni igikoresho cy'amahugurwa. Si igikoresho cy'ubuvuzi cya kliniki cyemejwe.",
    footerTagline: "Isuzumwa na kamera · Nticyemejwe n'ubuvuzi",
  },
};

export default function Landing({ lang, onGetStarted }: Props) {
  const tr = copy[lang];

  return (
    <div style={{ background: "var(--background)", color: "var(--foreground)" }} className="min-h-screen">
      {/* Hero */}
      <section className="relative min-h-screen flex flex-col justify-center pt-14 overflow-hidden">
        {/* BG image */}
        <div className="absolute inset-0">
          <img
            src="https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=1600&h=900&fit=crop&auto=format"
            alt="First-aid training session"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0" style={{ background: "linear-gradient(135deg, var(--mauve-950) 0%, var(--mauve-900) 40%, rgba(45,24,64,0.85) 70%, rgba(45,24,64,0.6) 100%)" }} />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto px-6 md:px-12 py-24 grid md:grid-cols-2 gap-16 items-center">
          <div className="animate-fade-up">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest mb-6 px-3 py-1.5 rounded-full border"
              style={{ borderColor: "var(--mauve-400)", color: "var(--mauve-300)", background: "rgba(196,158,214,0.12)" }}>
              <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "var(--mauve-400)" }} />
              {tr.badge}
            </div>

            <h1 className="font-display text-5xl md:text-6xl font-800 leading-[1.05] text-white mb-6">
              {tr.headline}
            </h1>

            <p className="text-lg leading-relaxed mb-10" style={{ color: "rgba(240,232,250,0.75)" }}>
              {tr.sub}
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              <button onClick={onGetStarted}
                className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl font-display font-600 text-base transition-all hover:opacity-90 active:scale-[0.98]"
                style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>
                {tr.cta}
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="self-center text-sm" style={{ color: "rgba(240,232,250,0.5)" }}>{tr.ctaSub}</span>
            </div>

            <div className="mt-8 flex items-start gap-2 text-xs" style={{ color: "rgba(240,232,250,0.45)" }}>
              <WarningIcon className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
              <span>{tr.disclaimer}</span>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-4">
            {tr.stats.map((s, i) => (
              <div key={i} className="rounded-2xl p-5 border backdrop-blur-sm"
                style={{ background: "rgba(255,255,255,0.06)", borderColor: "rgba(196,158,214,0.2)" }}>
                <div className="font-display font-800 text-3xl text-white mb-1">{s.n}</div>
                <div className="text-xs leading-snug" style={{ color: "rgba(240,232,250,0.6)" }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-xs"
          style={{ color: "rgba(240,232,250,0.4)" }}>
          <span className="font-mono uppercase tracking-widest text-[10px]">scroll</span>
          <div className="w-px h-8 rounded-full" style={{ background: "rgba(196,158,214,0.3)" }} />
        </div>
      </section>

      {/* How it works */}
      <section className="py-24 px-6 md:px-12 max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <p className="font-mono text-xs uppercase tracking-widest mb-3" style={{ color: "var(--primary)" }}>
            {lang === "en" ? "How it works" : "Uko bikora"}
          </p>
          <h2 className="font-display text-4xl font-700">{tr.howTitle}</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {tr.steps.map((s, i) => (
            <div key={i} className="rounded-2xl p-8 border relative overflow-hidden"
              style={{ background: "var(--card)", borderColor: "var(--border)" }}>
              <div className="absolute top-4 right-4 font-mono text-6xl font-800 leading-none select-none"
                style={{ color: "var(--muted)", opacity: 0.4 }}>{String(i + 1).padStart(2, "0")}</div>
              <div className="text-4xl mb-5">{s.icon}</div>
              <h3 className="font-display font-700 text-xl mb-3">{s.title}</h3>
              <p className="text-sm leading-relaxed" style={{ color: "var(--muted-foreground)" }}>{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Courses */}
      <section className="py-16 px-6 md:px-12" style={{ background: "var(--secondary)" }}>
        <div className="max-w-6xl mx-auto">
          <p className="font-mono text-xs uppercase tracking-widest mb-6" style={{ color: "var(--primary)" }}>{tr.coursesTitle}</p>
          <div className="flex flex-wrap gap-3">
            {tr.courses.map((c, i) => (
              <div key={i} className="flex items-center gap-3 px-5 py-3 rounded-full border text-sm font-medium"
                style={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--foreground)" }}>
                <div className="w-2 h-2 rounded-full" style={{ background: "var(--primary)" }} />
                {c}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Roles */}
      <section className="py-24 px-6 md:px-12 max-w-6xl mx-auto">
        <div className="mb-16">
          <p className="font-mono text-xs uppercase tracking-widest mb-3" style={{ color: "var(--primary)" }}>
            {lang === "en" ? "Built for" : "Yakozwe ku"}
          </p>
          <h2 className="font-display text-4xl font-700">{tr.forTitle}</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {tr.roles.map((r, i) => (
            <div key={i} className="rounded-2xl border overflow-hidden"
              style={{ background: "var(--card)", borderColor: "var(--border)" }}>
              <div className="px-8 pt-8 pb-5 border-b" style={{ borderColor: "var(--border)" }}>
                <span className="text-4xl">{r.icon}</span>
                <h3 className="font-display font-700 text-2xl mt-4">{r.label}</h3>
                <p className="text-sm mt-1" style={{ color: "var(--muted-foreground)" }}>{r.who}</p>
              </div>
              <div className="px-8 py-5">
                <p className="text-sm leading-relaxed" style={{ color: "var(--foreground)" }}>{r.gets}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12 text-center">
          <button onClick={onGetStarted}
            className="inline-flex items-center gap-2 px-8 py-4 rounded-xl font-display font-600 text-base transition-all hover:opacity-90"
            style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>
            {tr.cta}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-8 px-6 md:px-12" style={{ borderColor: "var(--border)" }}>
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-full flex items-center justify-center" style={{ background: "var(--primary)" }}>
              <HeartSmall />
            </div>
            <span className="font-display font-700 text-sm tracking-wider">NOVICE</span>
          </div>
          <p className="text-xs text-center" style={{ color: "var(--muted-foreground)" }}>{tr.footerTagline}</p>
          <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>© 2026 Novice</p>
        </div>
      </footer>
    </div>
  );
}

function ArrowRight({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </svg>
  );
}

function WarningIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

function HeartSmall() {
  return (
    <svg className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="currentColor">
      <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
    </svg>
  );
}
