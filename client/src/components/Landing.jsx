// Marketing landing page shown to logged-out visitors.
export default function Landing({ onGetStarted, onLogin, onExplore }) {
  return (
    <div className="landing">
      <header className="lp-nav">
        <div className="lp-logo">💼 JobHub</div>
        <nav className="lp-nav-actions">
          <button className="lp-link" onClick={onLogin}>Log in</button>
          <button className="lp-btn lp-btn-primary" onClick={onGetStarted}>Get started</button>
        </nav>
      </header>

      <section className="lp-hero">
        <div className="lp-hero-text">
          <span className="lp-badge">✨ All your job hunt, in one place</span>
          <h1>
            Find your next role <span className="lp-grad">without the tab chaos.</span>
          </h1>
          <p className="lp-lead">
            JobHub pulls fresh openings from multiple job boards into one clean, filterable feed —
            then helps you track every application, all synced across your devices.
          </p>
          <div className="lp-cta-row">
            <button className="lp-btn lp-btn-primary lp-btn-lg" onClick={onGetStarted}>Create free account →</button>
            <button className="lp-btn lp-btn-ghost lp-btn-lg" onClick={onExplore}>Explore without signing up</button>
          </div>
          <div className="lp-trust">No credit card · Free forever · Your data, synced & private</div>
        </div>

        <div className="lp-hero-card" aria-hidden="true">
          <div className="lp-mock-head">
            <span className="lp-dot r" /><span className="lp-dot y" /><span className="lp-dot g" />
            <span className="lp-mock-title">JobHub</span>
          </div>
          <div className="lp-mock-search">🔎 Full Stack Developer · Pune, Mumbai</div>
          {[
            ['Senior React Developer', 'Acme Corp · Pune', '₹18–26 LPA', '92%'],
            ['Node.js Backend Engineer', 'Nimbus Labs · Remote', '₹15–22 LPA', '88%'],
            ['MERN Stack Developer', 'BlueOrbit · Mumbai', '₹12–20 LPA', '85%'],
          ].map(([t, c, s, m]) => (
            <div className="lp-mock-job" key={t}>
              <div>
                <div className="lp-mock-job-t">{t}</div>
                <div className="lp-mock-job-c">{c}</div>
              </div>
              <div className="lp-mock-job-r">
                <span className="lp-mock-sal">{s}</span>
                <span className="lp-mock-match">{m} match</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="lp-features">
        {[
          ['🔎', 'One unified feed', 'Jobs from multiple boards — Google Jobs, Jooble, Adzuna, Remotive & more — merged, de-duplicated and sorted by freshness.'],
          ['🎯', 'Smart matching', 'Match scores against your skills and experience, plus filters for salary, location, remote, type and category.'],
          ['📌', 'Application tracker', 'Mark jobs Interested → Applied → Interview, with applied dates and follow-up reminders so nothing slips.'],
          ['☁️', 'Synced everywhere', 'Log in on any laptop or phone and your tracker, searches and saved jobs are right there.'],
        ].map(([icon, title, body]) => (
          <div className="lp-feature" key={title}>
            <div className="lp-feature-icon">{icon}</div>
            <h3>{title}</h3>
            <p>{body}</p>
          </div>
        ))}
      </section>

      <section className="lp-final">
        <h2>Ready to take control of your job search?</h2>
        <p>Create a free account and keep every application in one place.</p>
        <button className="lp-btn lp-btn-primary lp-btn-lg" onClick={onGetStarted}>Get started — it's free</button>
      </section>

      <footer className="lp-footer">
        <span>💼 JobHub</span>
        <span>Built with React · Node · MongoDB</span>
      </footer>
    </div>
  );
}
