import { ArrowDownRight, ArrowRight, BarChart3, Check, Fingerprint, Layers3, Menu, Sparkles, WalletCards } from 'lucide-react'
import { Link, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({ component: LandingPage })

function LandingPage() {
  return (
    <main className="landing-page">
      <header className="landing-header">
        <Link to="/" className="landing-brand" aria-label="Northstar home">
          <span className="landing-brand-mark"><Sparkles size={16} /></span>
          <span>northstar</span>
        </Link>
        <nav className="landing-nav" aria-label="Main navigation">
          <Link className="landing-nav-active" to="/">Home</Link>
          <a href="#features">Platform</a>
          <a href="#why-northstar">About</a>
          <Link to="/docs">Docs</Link>
        </nav>
        <Link className="landing-header-cta" to="/docs">
          Get started <ArrowRight size={14} />
        </Link>
        <Link className="landing-mobile-menu" to="/docs" aria-label="Open documentation">
          <Menu size={20} />
        </Link>
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <span className="landing-eyebrow"><span /> FINANCIAL DATA, IN FOCUS</span>
          <h1>Build a clearer picture of <span>every dollar.</span></h1>
          <p>Bring accounts, activity, and workflows together with one dependable API—so your customers can make their next move with confidence.</p>
          <div className="landing-hero-actions">
            <Link className="landing-button landing-button-primary" to="/docs">
              Explore the API <ArrowRight size={16} />
            </Link>
            <a className="landing-text-link" href="#features">Discover Northstar <ArrowDownRight size={15} /></a>
          </div>
          <div className="landing-proof">
            <div className="landing-avatar-stack" aria-hidden="true">
              <span>J</span><span>M</span><span>A</span><span>+</span>
            </div>
            <p><strong>Made for teams that move money forward.</strong><br />One integration. A more connected experience.</p>
          </div>
        </div>

        <div className="landing-hero-art" aria-label="Illustration of the Northstar financial dashboard">
          <div className="landing-art-glow" />
          <div className="landing-float-card landing-float-card-top">
            <span className="landing-float-icon"><Check size={14} /></span>
            <span><strong>Account connected</strong><small>Updated just now</small></span>
            <span className="landing-live-dot" />
          </div>
          <div className="landing-dashboard">
            <div className="landing-dashboard-top">
              <div><span className="landing-dashboard-greeting">YOUR FINANCIAL OVERVIEW</span><strong>Good morning, James</strong></div>
              <div className="landing-dashboard-avatar">JL</div>
            </div>
            <div className="landing-balance-label">Total balance <span>•••</span></div>
            <div className="landing-balance">$24,680<span>.50</span></div>
            <div className="landing-balance-change"><span>↗ 8.2%</span> this month</div>
            <div className="landing-chart">
              <div className="landing-chart-grid"><span>$30k</span><span>$20k</span><span>$10k</span></div>
              <div className="landing-chart-bars" aria-hidden="true">
                {[34, 48, 41, 58, 49, 72, 63, 84, 70, 91, 77, 100].map((height, index) => (
                  <span key={index} style={{ height: `${height}%` }} />
                ))}
              </div>
            </div>
            <div className="landing-chart-months"><span>JAN</span><span>MAR</span><span>MAY</span><span>JUL</span><span>SEP</span><span>NOV</span></div>
            <div className="landing-dashboard-divider" />
            <div className="landing-account-row">
              <span className="landing-account-icon"><WalletCards size={16} /></span>
              <span><strong>Everyday account</strong><small>•••• 2849 · Checking</small></span>
              <b>$8,420</b>
            </div>
          </div>
          <div className="landing-float-card landing-float-card-bottom">
            <span className="landing-mini-chart"><BarChart3 size={17} /></span>
            <span><small>Monthly insight</small><strong>Your customers, in sync.</strong></span>
          </div>
          <div className="landing-art-orbit landing-art-orbit-one" />
          <div className="landing-art-orbit landing-art-orbit-two" />
        </div>
      </section>

      <section className="landing-ribbon" aria-label="Northstar benefits">
        <div className="landing-ribbon-content">
          <span className="landing-ribbon-label">THE NORTHSTAR ADVANTAGE</span>
          <h2>Financial experiences,<br />without the friction.</h2>
          <p>Give every part of your product a more complete view of the customer.</p>
          <div className="landing-ribbon-checks">
            <span><Check size={14} /> Consistent, predictable APIs</span>
            <span><Check size={14} /> Clear, actionable data</span>
            <span><Check size={14} /> Built to grow with you</span>
          </div>
        </div>
        <div className="landing-ribbon-mark" aria-hidden="true">NORTHSTAR&nbsp; · &nbsp;NORTHSTAR&nbsp; · &nbsp;NORTHSTAR</div>
        <div className="landing-ribbon-orb" aria-hidden="true"><Sparkles size={42} /></div>
      </section>

      <section className="landing-features" id="features">
        <div className="landing-section-heading">
          <span className="landing-eyebrow"><span /> A STRONGER FOUNDATION</span>
          <h2>Everything connected.<br /><span>Nothing complicated.</span></h2>
          <p>Start with the building blocks your team needs to deliver smarter financial products.</p>
        </div>
        <div className="landing-feature-grid">
          <article className="landing-feature-card">
            <span className="landing-feature-icon"><Layers3 size={20} /></span>
            <span className="landing-feature-number">01 / CONNECT</span>
            <h3>Bring data together</h3>
            <p>Work with account and activity data through a consistent, developer-friendly interface.</p>
            <Link to="/docs" aria-label="Read the Northstar API docs"><ArrowRight size={17} /></Link>
          </article>
          <article className="landing-feature-card">
            <span className="landing-feature-icon"><BarChart3 size={20} /></span>
            <span className="landing-feature-number">02 / UNDERSTAND</span>
            <h3>Make it meaningful</h3>
            <p>Build clearer workflows with structured resources, useful events, and predictable responses.</p>
            <Link to="/docs" aria-label="Explore Northstar guides"><ArrowRight size={17} /></Link>
          </article>
          <article className="landing-feature-card">
            <span className="landing-feature-icon"><Fingerprint size={20} /></span>
            <span className="landing-feature-number">03 / BUILD</span>
            <h3>Ship with confidence</h3>
            <p>Go from your first request to production with straightforward guides and reliable patterns.</p>
            <Link to="/docs" aria-label="Get started with Northstar"><ArrowRight size={17} /></Link>
          </article>
        </div>
      </section>

      <section className="landing-bottom" id="why-northstar">
        <div><span className="landing-eyebrow"><span /> YOUR NEXT MOVE STARTS HERE</span><h2>Make room for what’s next.</h2></div>
        <Link className="landing-button landing-button-light" to="/docs">Start building <ArrowRight size={16} /></Link>
      </section>
      <footer className="landing-footer">
        <Link to="/" className="landing-brand"><span className="landing-brand-mark"><Sparkles size={14} /></span><span>northstar</span></Link>
        <span>Financial infrastructure for what’s next.</span>
        <Link to="/docs">Developer documentation <ArrowRight size={13} /></Link>
      </footer>
    </main>
  )
}
