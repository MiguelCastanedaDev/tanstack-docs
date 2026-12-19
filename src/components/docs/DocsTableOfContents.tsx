import { useEffect, useState } from 'react'
import { ExternalLink, Radio, Play } from 'lucide-react'
import type { DocsHeading } from '#/lib/docs/types'

export function DocsTableOfContents({ headings }: { headings: DocsHeading[] }) {
  const [activeId, setActiveId] = useState(headings[0]?.id ?? '')

  useEffect(() => {
    const elements = headings
      .map(({ id }) => document.getElementById(id))
      .filter((element): element is HTMLElement => element instanceof HTMLElement)
    if (!elements.length) return

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((left, right) => left.boundingClientRect.top - right.boundingClientRect.top)
        if (visible[0]?.target instanceof HTMLElement) setActiveId(visible[0].target.id)
      },
      { rootMargin: '-12% 0px -72% 0px' },
    )
    elements.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [headings])

  if (!headings.length) return null

  return (
    <aside className="toc" aria-label="On this page">
      <p className="toc-title">On this page</p>
      <nav>
        {headings.map((heading) => (
          <a
            key={heading.id}
            href={`#${heading.id}`}
            className={`${heading.depth === 3 ? 'toc-nested ' : ''}${activeId === heading.id ? 'is-active' : ''}`}
            aria-current={activeId === heading.id ? 'location' : undefined}
          >
            {heading.title}
          </a>
        ))}
      </nav>
      <div className="toc-banners" aria-label="Recommended channels">
        <a
          className="toc-banner toc-banner-twitch"
          href="https://www.twitch.tv/"
          target="_blank"
          rel="noreferrer"
        >
          <span className="toc-banner-icon"><Radio size={15} /></span>
          <span className="toc-banner-copy">
            <small>Watch live</small>
            <strong>Twitch channel</strong>
          </span>
          <ExternalLink className="toc-banner-arrow" size={12} />
        </a>
        <a
          className="toc-banner toc-banner-youtube"
          href="https://www.youtube.com/"
          target="_blank"
          rel="noreferrer"
        >
          <span className="toc-banner-icon"><Play size={15} /></span>
          <span className="toc-banner-copy">
            <small>Learn with videos</small>
            <strong>YouTube channel</strong>
          </span>
          <ExternalLink className="toc-banner-arrow" size={12} />
        </a>
      </div>
    </aside>
  )
}