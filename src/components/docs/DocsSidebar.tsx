import { ChevronDown, Compass } from 'lucide-react'
import { Link, useRouterState } from '@tanstack/react-router'
import type { DocsPageSummary } from '#/lib/docs/types'

export function DocsSidebar({
  pages,
  onNavigate,
}: {
  pages: DocsPageSummary[]
  onNavigate?: () => void
}) {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const groups = pages.reduce<Record<string, DocsPageSummary[]>>((result, page) => {
    ;(result[page.category] ??= []).push(page)
    return result
  }, {})

  return (
    <div className="sidebar-inner">
      <Link to="/docs" className="sidebar-overview" onClick={onNavigate}>
        <Compass size={15} strokeWidth={1.8} />
        <span>Documentation home</span>
      </Link>
      {Object.entries(groups).map(([category, items]) => (
        <details className="sidebar-group" key={category} open>
          <summary>
            <span>{category}</span>
            <ChevronDown size={14} />
          </summary>
          <nav aria-label={category}>
            {items.map((page) => {
              const href = `/docs/${page.slug}`
              return (
                <Link
                  key={page.slug}
                  to="/docs/$"
                  params={{ _splat: page.slug }}
                  className={`sidebar-link${pathname === href ? ' is-active' : ''}`}
                  onClick={onNavigate}
                  aria-current={pathname === href ? 'page' : undefined}
                >
                  {page.title}
                </Link>
              )
            })}
          </nav>
        </details>
      ))}
      <div className="sidebar-bottom">
        <span className="status-dot" /> API status: operational
      </div>
    </div>
  )
}