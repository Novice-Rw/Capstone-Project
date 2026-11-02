import { Link } from "react-router-dom"
import { NOVICE_CONFIG } from "../config"
import { ShieldOutline } from "../App"

/**
 * The team, on its own page.
 *
 * It used to sit in the landing scroll between Pricing and Contact, which
 * put biography in the middle of the path from "what does it cost" to "get
 * in touch". Same markup and same styles — only the location changed.
 */
export default function TeamPage() {
  return (
    <main id="top" className="standalone">
      <header className="site-header site-header--scrolled">
        <div className="nav-shell">
          <Link className="brand" to="/" aria-label="Novice home">
            <span className="brand-mark" aria-hidden="true" />
            <span className="brand-word">Novice</span>
          </Link>
          <nav className="nav-links">
            <Link to="/">Back to the site</Link>
          </nav>
          <Link className="button button--small" to="/signin">
            Sign in
          </Link>
        </div>
      </header>

      <section className="team" id="team">
        <div className="section-heading">
          <p className="eyebrow">
            <span /> The people behind Novice
          </p>
          <p className="section-index">04 — Team</p>
        </div>
        <div className="team-intro">
          <h2>
            Small team.
            <br />
            <em>Urgent mission.</em>
          </h2>
        </div>
        <div className="team-grid">
          <article className="person-card">
            <div className="person-portrait">
              <span>JG</span>
              <ShieldOutline />
            </div>
            <div>
              <h3>Jean Robert Gatwaza</h3>
              <p>Co-founder · Machine learning · Built and shipped Novice</p>
            </div>
          </article>
          <article className="person-card">
            <div className="person-portrait">
              <span>JU</span>
              <ShieldOutline />
            </div>
            <div>
              <h3>Jonathan Uwizera</h3>
              <p>
                Co-founder · Clinical · Final-year medical student · AHA ACLS
                provider
              </p>
            </div>
          </article>
        </div>
      </section>

      <footer className="standalone-foot">
        <p>
          Novice is a training and assessment aid, not a medical device.{" "}
          <a href={`mailto:${NOVICE_CONFIG.contactEmail}`}>{NOVICE_CONFIG.contactEmail}</a>
        </p>
        <Link to="/">Back to novice.africa</Link>
      </footer>
    </main>
  )
}
