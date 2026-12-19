import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, CornerDownLeft, Search, X } from 'lucide-react'
import { Link, useNavigate } from '@tanstack/react-router'
import { searchDocs } from '#/lib/docs/search'
import type { DocsPageSummary } from '#/lib/docs/types'

export function DocsSearch({ pages }: { pages: DocsPageSummary[] }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const results = searchDocs(pages, query).slice(0, 8)

  const highlight = (text: string) => {
    const terms = query.trim().split(/\s+/).filter(Boolean)
    if (!terms.length) return text
    const matcher = new RegExp(`(${terms.map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'ig')
    return text.split(matcher).map((part, index) =>
      terms.some((term) => term.toLocaleLowerCase() === part.toLocaleLowerCase())
        ? <mark key={`${part}-${index}`}>{part}</mark>
        : part,
    )
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen(true)
      }
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (open) inputRef.current?.focus()
    else {
      setQuery('')
      setActiveIndex(0)
    }
  }, [open])

  const moveSelection = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((index) => Math.min(index + 1, results.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index) => Math.max(index - 1, 0))
    } else if (event.key === 'Enter' && results[activeIndex]) {
      void navigate({ to: '/docs/$', params: { _splat: results[activeIndex].slug } })
      setOpen(false)
    }
  }

  return (
    <>
      <button
        className="search-trigger"
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search documentation"
      >
        <Search size={15} />
        <span>Search documentation</span>
        <kbd>Ctrl / ⌘ K</kbd>
      </button>
      {open && (
        <div className="search-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setOpen(false)
        }}>
          <section className="search-dialog" role="dialog" aria-modal="true" aria-label="Search documentation">
            <div className="search-field">
              <Search size={18} />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => { setQuery(event.target.value); setActiveIndex(0) }}
                onKeyDown={moveSelection}
                placeholder="Search pages and concepts..."
                aria-label="Search pages and concepts"
              />
              <button type="button" className="icon-button" onClick={() => setOpen(false)} aria-label="Close search">
                <X size={17} />
              </button>
            </div>
            <div className="search-results" role="listbox" aria-label="Search results">
              {!query.trim() && <p className="search-empty">Search across guides, concepts, and API reference.</p>}
              {query.trim() && results.length === 0 && <p className="search-empty">No pages found. Try a different query.</p>}
              {results.map((page, index) => (
                <Link
                  key={page.slug}
                  to="/docs/$"
                  params={{ _splat: page.slug }}
                  className={`search-result${index === activeIndex ? ' is-selected' : ''}`}
                  role="option"
                  aria-selected={index === activeIndex}
                  onClick={() => setOpen(false)}
                >
                  <span className="search-result-icon"><Search size={15} /></span>
                  <span className="search-result-copy">
                    <strong>{highlight(page.title)}</strong>
                    <small>{highlight(page.excerpt || page.category)}</small>
                  </span>
                  {index === activeIndex && <CornerDownLeft size={14} className="result-enter" />}
                </Link>
              ))}
            </div>
            <footer className="search-footer">
              <span><ArrowUp size={12} /><ArrowDown size={12} /> to navigate</span>
              <span><CornerDownLeft size={12} /> to open</span>
              <span><kbd>esc</kbd> to close</span>
            </footer>
          </section>
        </div>
      )}
    </>
  )
}