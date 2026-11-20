import { FormEvent, useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { createContactEmailLink, NOVICE_CONFIG, warmModel } from "./config"
import { useAuth } from "./lib/auth"
import {
  type ConsentState,
  denyConsent,
  getConsent,
  grantConsent,
  resetConsent,
  track,
} from "./consent"

type IconName = "arrow" | "bleeding" | "choking" | "cpr" | "globe" | "phone" | "check"

// In the order the page actually runs. Pricing used to sit above About in
// the nav while appearing below it on the page, so the menu disagreed with
// the scroll.
// "Product" is deliberately not in here. It is the way INTO the product —
// sign in, or register — not a scroll to a section describing it. Everything
// below is a section on this page; Product is a route, so it renders
// separately in each nav (see productHref).
const navItems = [
  ["Training", "training"],
  ["About", "about"],
  ["Pricing", "pricing"],
  ["Contact", "contact"],
]

const audiencePhotos = [
  {
    src: "/assets/audience/parents-caregivers.jpg",
    alt: "A mother holding her baby",
    label: "Parents & caregivers",
    credit: "Stuart Isaac Harrier",
  },
  {
    src: "/assets/audience/riders-drivers.jpg",
    alt: "A motorcycle rider on the road",
    label: "Riders & drivers",
    credit: "Obrempong Sarkodie",
  },
  {
    src: "/assets/audience/workplaces.jpg",
    alt: "Two workers wearing reflective work uniforms",
    label: "Workplaces & public service",
    credit: "Divaris Shirichena",
  },
  {
    src: "/assets/audience/teachers-students.jpg",
    alt: "A teacher standing with students",
    label: "Teachers & students",
    credit: "Emmanuel Ikwuegbu",
  },
  {
    src: "/assets/audience/markets-bystanders.jpg",
    alt: "People selling fish in a public market",
    label: "Fishers, markets & bystanders",
    credit: "Tadeu Jnr",
  },
]

const features = [
  {
    number: "01",
    icon: "cpr" as IconName,
    title: "CPR practice",
    status: "LIVE NOW",
    text: "Camera-graded browser practice, with on-screen coaching in Kinyarwanda or English and a spoken English voice.",
  },
  {
    number: "02",
    icon: "bleeding" as IconName,
    title: "Severe bleeding",
    status: "COMING NEXT",
    text: "A guided training module planned as the next skill after CPR.",
  },
  {
    number: "03",
    icon: "choking" as IconName,
    title: "Choking",
    status: "PLANNED",
    text: "An additional first-aid practice module on the product roadmap.",
  },
]

function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  const common = {
    className,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  }

  if (name === "arrow") {
    return (
      <svg {...common}>
        <path d="M5 12h14M14 7l5 5-5 5" />
      </svg>
    )
  }
  if (name === "globe") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
      </svg>
    )
  }
  if (name === "phone") {
    return (
      <svg {...common}>
        <path d="M6.6 3.7 9 7.9 6.9 10c1.2 3 3.1 4.9 6.1 6.1l2.1-2.1 4.2 2.4c.4.2.6.7.5 1.1l-.5 2.2c-.1.5-.6.8-1.1.8C10.1 20.5 3.5 13.9 3.5 5.8c0-.5.3-1 .8-1.1l2.2-.5c.4-.1.9.1 1.1.5Z" />
      </svg>
    )
  }
  if (name === "check") {
    return (
      <svg {...common}>
        <path d="m5 12 4 4L19 6" />
      </svg>
    )
  }
  if (name === "bleeding") {
    return (
      <svg {...common}>
        <path d="M12 3s5 5.6 5 10a5 5 0 0 1-10 0c0-4.4 5-10 5-10Z" />
        <path d="M9.7 14.3c.4 1.1 1.2 1.7 2.3 1.7" />
      </svg>
    )
  }
  if (name === "choking") {
    return (
      <svg {...common}>
        <circle cx="12" cy="5" r="2.2" />
        <path d="M8.5 21v-5.4L6 13l2.2-4h7.6l2.2 4-2.5 2.6V21M9.2 12h5.6M12 9v5" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <path d="M9.4 3h5.2v6.4H21v5.2h-6.4V21H9.4v-6.4H3V9.4h6.4V3Z" />
    </svg>
  )
}

export function ShieldOutline({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 420 500"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M210 20C157 52 103 66 41 76v114c0 134 65 232 169 290 104-58 169-156 169-290V76C317 66 263 52 210 20Z"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  )
}

function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <a
      className="brand"
      href="#top"
      aria-label="Novice home"
      onClick={(e) => {
        // #top is <main>, which already sits at offset 0, so the browser had
        // nothing to scroll into view and the click did nothing at all.
        e.preventDefault()
        window.scrollTo({ top: 0, behavior: "smooth" })
        history.replaceState(null, "", location.pathname)
      }}
    >
      <span
        className={inverted ? "brand-mark brand-mark--inverted" : "brand-mark"}
        aria-hidden="true"
      />
      <span>Novice</span>
    </a>
  )
}

export default function App() {
  // Only to decide where the CTAs point; the marketing page itself renders
  // identically signed in or out.
  const { user } = useAuth()

  // Where "Product" and "Try Novice" go.
  //
  // Signed out, /signin offers both signing in and registering, and sends
  // people on afterwards by role — so this is the register-or-login door and
  // the route into a session at the same time.
  //
  // Signed in, /go resolves the role before redirecting. Pointing at /hub
  // instead — which these did — dropped an owner or a platform admin onto
  // the trainee hub, a screen with nothing on it for them.
  const productHref = user ? "/go" : "/signin"
  const [menuOpen, setMenuOpen] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [sent, setSent] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [privacyOpen, setPrivacyOpen] = useState(false)
  // Read once on mount rather than at module scope: the banner must not flash
  // for someone who already decided on a previous visit.
  const [consent, setConsent] = useState<ConsentState>("unset")
  const timer = useRef<number | null>(null)

  useEffect(() => {
    document.title = "Novice: first aid training you can verify"
    const description =
      document.querySelector<HTMLMetaElement>('meta[name="description"]') ??
      document.head.appendChild(document.createElement("meta"))
    description.name = "description"
    description.content =
      "Practise CPR on any phone camera, follow coaching in Kinyarwanda or English, and keep a record of who can do it."

    setConsent(getConsent())
    // No-op unless consent is already granted; track() enforces that itself.
    track("page_view")

    const onScroll = () => setScrolled(window.scrollY > 18)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      window.removeEventListener("scroll", onScroll)
      if (timer.current) window.clearTimeout(timer.current)
    }
  }, [])

  const toggleDemo = () => {
    setPlaying((value) => !value)
    if (!playing) {
      timer.current = window.setTimeout(() => setPlaying(false), 8500)
    } else if (timer.current) {
      window.clearTimeout(timer.current)
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    const emailLink = createContactEmailLink({
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      interest: String(formData.get("interest") ?? "General enquiry"),
      message: String(formData.get("message") ?? ""),
    })
    setSent(true)
    window.location.href = emailLink
    form.reset()
  }

  return (
    <main id="top">
      <header
        className={
          scrolled ? "site-header site-header--scrolled" : "site-header"
        }
      >
        {/* Inside the fixed header, not above it: as a sibling in normal flow
            the header simply covered it. Living here it also means the notice
            adds no layout shift, and it can retire on scroll. */}
        <div className="dev-notice" role="status">
          <strong>Under active development.</strong>
          <span className="dev-notice__rest">
            {" "}CPR practice is available now. More skills and tools for
            organisations are on the way.
          </span>
        </div>
        <div className="nav-shell">
          <Logo />
          <nav className="desktop-nav" aria-label="Primary navigation">
            <Link to="/our-team" className="nav-page-link">Team</Link>
            <Link to={productHref} className="nav-page-link">Product</Link>
            {navItems.map(([label, href]) => (
              <a href={`#${href}`} key={href}>
                {label}
              </a>
            ))}
          </nav>
          <a className="button button--small desktop-cta" href="#contact">
            Talk to us <Icon name="arrow" />
          </a>
          <button
            className={menuOpen ? "menu-button is-open" : "menu-button"}
            onClick={() => setMenuOpen(!menuOpen)}
            aria-expanded={menuOpen}
            aria-label="Toggle navigation"
          >
            <span />
            <span />
          </button>
        </div>
        {menuOpen && (
          <nav className="mobile-nav" aria-label="Mobile navigation">
            <Link to="/our-team" onClick={() => setMenuOpen(false)}>
              Team
            </Link>
            <Link to={productHref} onClick={() => setMenuOpen(false)}>
              Product
            </Link>
            {navItems.map(([label, href]) => (
              <a
                href={`#${href}`}
                key={href}
                onClick={() => setMenuOpen(false)}
              >
                {label}
              </a>
            ))}
          </nav>
        )}
      </header>

      <section className="hero section-dark">
        <div className="dash-field" aria-hidden="true" />
        <ShieldOutline className="hero-shield" />
        <div className="hero-people" aria-label="People Novice is built for">
          {audiencePhotos.map((photo, index) => (
            <figure
              key={photo.label}
              className={`hero-person hero-person--${index + 1}`}
            >
              <img
                src={photo.src}
                alt={photo.alt}
                loading={index < 2 ? "eager" : "lazy"}
                decoding="async"
                title={`Photo by ${photo.credit} on Unsplash`}
              />
              <figcaption>{photo.label}</figcaption>
            </figure>
          ))}
        </div>
        <div className="hero-orbit hero-orbit--one" aria-hidden="true">
          01
        </div>
        <div className="hero-orbit hero-orbit--two" aria-hidden="true">
          03
        </div>
        <div className="hero-content">
          <p className="eyebrow eyebrow--light">
            <span /> First-aid capability institutions can verify
          </p>
          <h1>
            Know who can respond
            <br />
            when it <em>matters.</em>
          </h1>
          <p className="hero-copy">
            Trainees practise CPR when it suits them, and Novice grades each
            attempt against the technique it can actually see.
          </p>
          <div className="hero-actions">
            {/* Goes into the product, never straight into the engine.
                Linking to /app/home here was what let someone reach the CPR
                screen without an organisation, an entitlement or a verified
                email — the gate lives behind sign-in, so the door has to be
                sign-in. */}
            <Link
              className="button button--light"
              to={productHref}
              onMouseEnter={warmModel}
              onFocus={warmModel}
              onTouchStart={warmModel}
              onClick={() => track("try_novice_click")}
            >
              Try Novice <Icon name="arrow" />
            </Link>
            {/* Reviewers and curious employers: a private sample organisation,
                no sign-up, no invitation. */}
            <Link
              className="button button--outline"
              to="/try"
              onClick={() => track("try_demo_click")}
            >
              Explore the readiness dashboard
            </Link>
            <button className="text-button" onClick={toggleDemo}>
              <span className={playing ? "play-icon is-playing" : "play-icon"}>
                {playing ? "Ⅱ" : "▶"}
              </span>
              {playing ? "Coaching active" : "See how coaching works"}
            </button>
          </div>
        </div>
        <div className="hero-meta">
          <span>Rwanda / Africa</span>
          <span>Scroll to explore</span>
        </div>
        <div className="hero-audience">
          <span>Built for</span>
          <p>
            Caregivers · moto and bus teams · boat captains · fishers ·
            mechanics · coworkers · security · public servants · schools ·
            students · public bystanders
          </p>
        </div>
      </section>

      <section className="intro" id="product">
        <div className="section-heading">
          <p className="eyebrow">
            <span /> The problem in figures
          </p>
          <p className="section-index">01 — Product</p>
        </div>
        <div className="intro-grid">
          <h2>
            The help gap is
            <br />
            <em>measurable.</em>
          </h2>
          <div>
            <p className="lead">
              In Rwanda, distance and limited first-aid confidence leave the
              person nearby carrying the first response.
            </p>
            <div className="mini-stats">
              <div>
                <strong>1 hr</strong>
                <span>average ambulance journey · UGHE</span>
              </div>
              <div>
                <strong>72.1%</strong>
                <span>of Rwandans live in rural areas · NISR 2022</span>
              </div>
              <div>
                <strong>87.5%</strong>
                <span>
                  of 200 motorcyclists had poor knowledge · Minani 2024
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="how-section">
        <div className="how-copy">
          <p className="eyebrow eyebrow--light">
            <span /> How Novice works
          </p>
          <h2>
            Practise. Get coached.
            <br />
            Leave a <em>record.</em>
          </h2>
          <p>
            Open Novice in a browser. The camera follows each compression while
            voice feedback helps the learner improve.
          </p>
          <ol className="steps">
            <li>
              <span>01</span>
              <div>
                <strong>Practise</strong>
                <p>Use a phone or laptop camera to track compressions.</p>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <strong>Get coached</strong>
                <p>
                  Follow corrections in Kinyarwanda or English as you practise. Spoken coaching is English today; the Kinyarwanda voice is in development.
                </p>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <strong>Leave a record</strong>
                <p>Save a dated score for the technique the camera could see.</p>
              </div>
            </li>
          </ol>
          <p className="demo-disclaimer">
            Novice camera coaching is a training and assessment aid, not a
            medical device.
          </p>
        </div>
        <div className="phone-stage">
          <div className="phone-ring phone-ring--outer" />
          <div className="phone-ring phone-ring--inner" />
          <div className="phone-card">
            <div className="phone-top">
              <span>9:41</span>
              <span>•••</span>
            </div>
            <div className="call-mark">
              <img src="/assets/novice-mark.png" alt="" />
            </div>
            <p className="call-label">TRAINING ILLUSTRATION</p>
            <h3>CPR practice</h3>
            <div className={playing ? "wave is-active" : "wave"}>
              {[
                13, 28, 18, 42, 26, 52, 34, 19, 45, 29, 15, 38, 24, 48, 20, 32,
              ].map((height, index) => (
                <i
                  style={{ height, animationDelay: `${index * 70}ms` }}
                  key={index}
                />
              ))}
            </div>
            <p className="instruction">
              “Press faster. Keep your arms straight.”
            </p>
            <button
              className="call-button"
              onClick={toggleDemo}
              aria-label={
                playing ? "Pause coaching demo" : "Play coaching demo"
              }
            >
              {playing ? "Ⅱ" : "▶"}
            </button>
            <p className="call-time">
              {playing ? "LIVE COACHING" : "READY"} · FEEDBACK ~600 MS
            </p>
          </div>
        </div>
      </section>

      <section className="pathways">
        <div className="section-heading">
          <p className="eyebrow">
            <span /> Training modules
          </p>
          <p className="section-index">CPR live now</p>
        </div>
        <h2>
          One skill live.
          <br />
          More skills <em>next.</em>
        </h2>
        <div className="feature-grid">
          {features.map((feature) => (
            <article className="feature-card" key={feature.title}>
              <span className="feature-number">{feature.number}</span>
              <small className="feature-status">{feature.status}</small>
              <Icon name={feature.icon} className="feature-icon" />
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
              <span className="feature-line" />
            </article>
          ))}
        </div>
      </section>

      <section className="languages" id="training">
        <ShieldOutline className="language-shield" />
        <div className="language-copy">
          <p className="eyebrow eyebrow--light">
            <span /> Training that stays with you
          </p>
          <h2>
            Practice scored.
            <br />
            Progress <em>saved.</em>
          </h2>
          <p>
            Open a link on a phone or laptop. The camera watches CPR practice,
            coaches in Kinyarwanda or English on screen, speaks corrections
            aloud in English, and keeps a record of what each learner can do.
            Practice happens at the trainee&apos;s convenience. Grading
            currently needs an internet connection.
          </p>
          <div className="language-list">
            <div>
              <span>01</span>
              <strong>5-minute browser practice</strong>
              <small>NO APP</small>
            </div>
            <div>
              <span>02</span>
              <strong>Kinyarwanda or English coaching</strong>
              <small>ON SCREEN</small>
            </div>
            <div>
              <span>03</span>
              <strong>Scored, saved sessions</strong>
              <small>RECORD</small>
            </div>
            <div>
              <span>04</span>
              <strong>Kinyarwanda voice, then more languages</strong>
              <small>ROADMAP</small>
            </div>
          </div>
          <p className="safety-note">
            Training and assessment aid. Not a medical device and not for
            directing real emergency care.
          </p>
        </div>
      </section>

      <section className="proof">
        <div className="section-heading">
          <p className="eyebrow">
            <span /> Built, tested, transparent
          </p>
          <p className="section-index">Exploratory results</p>
        </div>
        <h2>
          Proof, including
          <br />
          the <em>gaps.</em>
        </h2>
        <div className="proof-grid">
          <article>
            <span>HELD-OUT LAB DATA</span>
            <strong>93.3%</strong>
            <p>Rate accuracy · depth 98.0% · recoil 89.8%</p>
          </article>
          <article>
            <span>ESHS PARTNER PILOT · KIGALI</span>
            <strong>9</strong>
            <p>
              Trainees completed a session with minimal instruction. Rate
              accuracy was 82.1% and depth 92.7%.
            </p>
          </article>
          <article className="proof-gap">
            <span>WHAT NEEDS WORK</span>
            <strong>32.9%</strong>
            <p>
              Field recoil accuracy. It did not carry over from the lab, so we
              are collecting Rwandan data to improve it.
            </p>
          </article>
        </div>
        <p className="proof-note">
          Small exploratory pilot with ESHS—not a powered efficacy trial.
        </p>
      </section>

      <section className="about" id="about">
        <div className="section-heading">
          <p className="eyebrow">
            <span /> Why Novice
          </p>
          <p className="section-index">02 — About</p>
        </div>
        <div className="about-grid">
          <div>
            <p className="display-stat">RW</p>
            <p className="stat-caption">
              Built and operated in Rwanda for emergency realities across
              Africa.
            </p>
          </div>
          <div className="about-copy">
            <h2>
              Ability, not
              <br />
              just <em>attendance.</em>
            </h2>
            <p>
              Employers and training providers need to know who can still
              perform CPR—not only who attended a class. Novice adds repeatable
              practice and an individual record between hands-on sessions.
            </p>
            <ul className="institution-benefits">
              <li>
                <span>01</span>
                <div>
                  <strong>Training around real schedules</strong>
                  <p>Staff practise from a phone or laptop when work allows.</p>
                </div>
              </li>
              <li>
                <span>02</span>
                <div>
                  <strong>Ability, person by person</strong>
                  <p>
                    Every learner is graded—not only the people an instructor
                    can watch.
                  </p>
                </div>
              </li>
              <li>
                <span>03</span>
                <div>
                  <strong>Tools for organisations</strong>
                  <p>Being built. Today Novice scores and saves each session.</p>
                </div>
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section className="pricing" id="pricing">
        <div className="pricing-heading">
          <p className="eyebrow eyebrow--light">
            <span /> One simple package
          </p>
          <h2>
            Learn today.
            <br />
            Ready <em>tomorrow.</em>
          </h2>
        </div>
        <div className="pricing-grid pricing-grid--single">
          <article className="price-card price-card--featured">
            <p className="price-label">ORGANISATION SUBSCRIPTION</p>
            <h3>${NOVICE_CONFIG.traineePriceUsd}</h3>
            <p className="price-sub">per trainee · subscription</p>
            <ul>
              <li>
                <Icon name="check" />
                Practice at each trainee&apos;s convenience
              </li>
              <li>
                <Icon name="check" />
                Individual camera-graded assessment
              </li>
              <li>
                <Icon name="check" />
                A saved, dated record of every scored session
              </li>
              <li>
                <Icon name="check" />
                Unlimited scored practice between classes
              </li>
              <li>
                <Icon name="check" />
                Kinyarwanda or English on-screen coaching
              </li>
            </ul>
            <Link className="button button--light" to="/start-organisation">
              Partner with Novice <Icon name="arrow" />
            </Link>
          </article>
        </div>
      </section>


      <section className="contact" id="contact">
        <div className="contact-copy">
          <p className="eyebrow eyebrow--light">
            <span /> Start a conversation
          </p>
          <h2>
            Build a ready
            <br />
            <em>workforce.</em>
          </h2>
          <p>
            We are calling on businesses, NGOs, government institutions,
            training providers, and programme partners to train and verify more
            people with Novice.
          </p>
          <div className="contact-detail">
            <Icon name="globe" />
            <span>
              Kigali, Rwanda
              <br />
              <small>Built in Rwanda · Serving Africa</small>
            </span>
          </div>
          <div className="contact-detail">
            <Icon name="arrow" />
            <a href={`mailto:${NOVICE_CONFIG.contactEmail}`}>
              {NOVICE_CONFIG.contactEmail}
              <br />
              <small>Partnerships, access and enquiries</small>
            </a>
          </div>
        </div>
        <form className="contact-form" onSubmit={submit}>
          <label>
            Name
            <input name="name" placeholder="Your name" required />
          </label>
          <label>
            Email
            <input
              name="email"
              type="email"
              placeholder="you@company.com"
              required
            />
          </label>
          <label>
            I'm interested in
            <select name="interest" defaultValue="">
              <option value="" disabled>
                Select one
              </option>
              <option>Platform partnership</option>
              <option>Business or employer</option>
              <option>NGO or programme partner</option>
              <option>Government institution</option>
              <option>Training provider</option>
              <option>Clinical or research collaboration</option>
              <option>Something else</option>
            </select>
          </label>
          <label>
            Message
            <textarea
              name="message"
              placeholder="Tell us a little about what you have in mind"
              rows={4}
              required
            />
          </label>
          <button className="button button--light" type="submit">
            {sent ? "Opening email" : "Send message"}{" "}
            <Icon name={sent ? "check" : "arrow"} />
          </button>
          {sent && (
            <p className="form-success" role="status">
              If your email app did not open, write to{" "}
              <a href={`mailto:${NOVICE_CONFIG.contactEmail}`}>
                {NOVICE_CONFIG.contactEmail}
              </a>
              .
            </p>
          )}
        </form>
      </section>

      <footer>
        <div className="footer-top">
          <Logo inverted />
          <p>
            First aid training
            <br />
            you can verify.
          </p>
        </div>
        <div className="footer-links">
          <span>© 2026 Novice · Rwanda, Africa</span>
          <div>
            <Link to={productHref}>Product</Link>
            {navItems
              .filter(([, href]) => href !== "contact")
              .map(([label, href]) => (
                <a href={`#${href}`} key={href}>
                  {label}
                </a>
              ))}
            <button type="button" onClick={() => setPrivacyOpen(true)}>
              Privacy
            </button>
            <button
              type="button"
              onClick={() => {
                resetConsent()
                setConsent("unset")
              }}
            >
              Cookie choices
            </button>
          </div>
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault()
              window.scrollTo({ top: 0, behavior: "smooth" })
            }}
          >
            Back to top ↑
          </a>
        </div>
      </footer>

      {consent === "unset" && (
        <div className="consent-bar" role="dialog" aria-label="Cookie choices">
          <p>
            We would like to set a cookie to count visits and see which pages
            help people reach practice. It is ours alone — no advertising, no
            third parties, and nothing is stored until you choose Accept.
          </p>
          <div className="consent-actions">
            <button
              type="button"
              className="button button--light"
              onClick={() => {
                grantConsent()
                setConsent("granted")
              }}
            >
              Accept
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                denyConsent()
                setConsent("denied")
              }}
            >
              Reject
            </button>
          </div>
        </div>
      )}
      {privacyOpen && (
        <div
          className="privacy-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target) setPrivacyOpen(false)
          }}
        >
          <section
            className="privacy-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="privacy-title"
          >
            <button
              className="privacy-close"
              type="button"
              onClick={() => setPrivacyOpen(false)}
              aria-label="Close privacy policy"
            >
              ×
            </button>
            <p className="eyebrow">
              <span /> Privacy policy
            </p>
            <h2 id="privacy-title">Your data stays yours.</h2>
            <p className="privacy-date">Effective 2 November 2026 · Rwanda</p>
            <div className="privacy-content">
              <h3>What we collect</h3>
              <p>
                We collect only information needed to provide training, respond
                to enquiries, and improve service reliability. This may include
                contact details and training performance.
              </p>
              <h3>Camera and emergency use</h3>
              <p>
                Camera input is used only for live CPR training feedback. It is
                not used to diagnose an emergency. In our pilot, no participant
                video was recorded; only body-landmark coordinates were sent for
                analysis. Grading currently requires an internet connection.
              </p>
              <h3>Sharing and retention</h3>
              <p>
                We do not sell personal data. We share it only with essential
                service providers or where required by law. Data is handled
                under Rwanda&apos;s Law No. 058/2021 and retained only as long
                as necessary. Registration with the Data Protection and Privacy
                Office is in progress.
              </p>
              <h3>Your choices</h3>
              <p>
                You may request access, correction, or deletion of your personal
                data by emailing{" "}
                <a href={`mailto:${NOVICE_CONFIG.contactEmail}`}>
                  {NOVICE_CONFIG.contactEmail}
                </a>
                .
              </p>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}
