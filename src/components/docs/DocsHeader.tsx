import { useEffect, useState } from 'react'
import { BookOpen, Menu, Moon, Sun } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { DocsSearch } from './DocsSearch'
import type { DocsPageSummary } from '#/lib/docs/types'

export function DocsHeader({
  pages,
  onMenuClick,
}: {
  pages: DocsPageSummary[]
  onMenuClick: () => void
}) {
  const [dark, setDark] = useState(false)

  useEffect(() => {
    const savedTheme = window.localStorage.getItem('docs-theme')
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    const initialTheme = savedTheme ?? (prefersDark ? 'dark' : 'light')
    setDark(initialTheme === 'dark')
    document.documentElement.dataset.theme = initialTheme
  }, [])

  const toggleTheme = () => {
    const next = !dark
    setDark(next)
    document.documentElement.dataset.theme = next ? 'dark' : 'light'
    window.localStorage.setItem('docs-theme', next ? 'dark' : 'light')
  }

  return (
    <header className="docs-header">
      <div className="header-branding">
        <button className="mobile-menu icon-button" type="button" onClick={onMenuClick} aria-label="Open navigation">
          <Menu size={19} />
        </button>
        <Link to="/docs" className="brand-mark" aria-label="Northstar documentation home">
          <span className="brand-symbol"><BookOpen size={17} /></span>
          <span className="brand-name">northstar</span>
          <span className="brand-divider" />
          <span className="brand-section">Docs</span>
        </Link>
      </div>
      <div className="header-actions">
        <DocsSearch pages={pages} />
        <span className="header-divider" />
        <button className="icon-button theme-toggle" type="button" onClick={toggleTheme} aria-label="Toggle color theme">
          {dark ? <Sun size={17} /> : <Moon size={17} />}
        </button>
        <a className="header-api-link" href="https://status.example.com" target="_blank" rel="noreferrer">API status</a>
      </div>
    </header>
  )
}