import { ArrowRight, BookOpen, Braces, ShieldCheck, Sparkles } from 'lucide-react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { Route as DocsLayoutRoute } from '../docs'

export const Route = createFileRoute('/docs/')({ component: DocsHome })

function DocsHome() {
  const pages = DocsLayoutRoute.useLoaderData()
  const featured = pages.filter((page) => page.category === 'Getting started').slice(0, 3)

  return (
    <div className="docs-home">
      <div className="home-eyebrow"><span className="eyebrow-line" /> DEVELOPER DOCUMENTATION</div>
      <h1>Build with <span>Northstar.</span></h1>
      <p className="home-intro">Everything you need to integrate, configure, and ship with the Northstar API.</p>
      <div className="home-search-hint"><Sparkles size={16} /><span>Start with the guide that fits your workflow.</span></div>
      <div className="home-section-heading">
        <div><h2>Start here</h2><p>Get from first request to production.</p></div>
      </div>
      <div className="start-grid">
        {featured.map((page, index) => {
          const Icon = [BookOpen, Braces, ShieldCheck][index] ?? BookOpen
          return (
            <Link key={page.slug} to="/docs/$" params={{ _splat: page.slug }} className="start-card">
              <span className="start-card-icon"><Icon size={18} /></span>
              <span className="start-card-content">
                <strong>{page.title}</strong>
                <small>{page.description}</small>
              </span>
              <ArrowRight size={16} className="start-card-arrow" />
            </Link>
          )
        })}
      </div>
      <div className="home-bottom-row">
        <div>
          <span className="section-kicker">NEED SOMETHING SPECIFIC?</span>
          <h2>Explore the docs</h2>
          <p>Browse the complete guides and API reference.</p>
        </div>
        <div className="home-links">
          {pages.map((page) => (
            <Link key={page.slug} to="/docs/$" params={{ _splat: page.slug }}>
              <span>{page.title}</span><ArrowRight size={14} />
            </Link>
          ))}
        </div>
      </div>
      <footer className="docs-footer"><span>Northstar API</span><span>Made for builders.</span></footer>
    </div>
  )
}