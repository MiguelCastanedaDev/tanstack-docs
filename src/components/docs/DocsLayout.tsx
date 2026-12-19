import { useState } from 'react'
import { Outlet } from '@tanstack/react-router'
import { DocsHeader } from './DocsHeader'
import { DocsSidebar } from './DocsSidebar'
import type { DocsPageSummary } from '#/lib/docs/types'

export function DocsLayout({ pages }: { pages: DocsPageSummary[] }) {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="docs-app">
      <DocsHeader pages={pages} onMenuClick={() => setMobileOpen(true)} />
      <div className="docs-frame">
        <aside className={`docs-sidebar${mobileOpen ? ' is-open' : ''}`}>
          <DocsSidebar pages={pages} onNavigate={() => setMobileOpen(false)} />
        </aside>
        {mobileOpen && (
          <button className="sidebar-scrim" type="button" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />
        )}
        <main className="docs-main"><Outlet /></main>
      </div>
    </div>
  )
}