import type { DocsPageSummary } from './types'

export function searchDocs(pages: DocsPageSummary[], query: string) {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
  if (!terms.length) return []

  return pages
    .map((page) => {
      const content = page.content.toLocaleLowerCase()
      const score = terms.reduce(
        (total, term) => total + (page.title.toLocaleLowerCase().includes(term) ? 5 : 0)
          + (page.description.toLocaleLowerCase().includes(term) ? 2 : 0)
          + (content.includes(term) ? 1 : 0),
        0,
      )
      const matchIndex = terms
        .map((term) => content.indexOf(term))
        .filter((index) => index >= 0)
        .sort((left, right) => left - right)[0]
      const excerpt = matchIndex === undefined
        ? page.description
        : `${matchIndex > 48 ? '...' : ''}${page.content.slice(Math.max(0, matchIndex - 48), matchIndex + 112)}${matchIndex + 112 < page.content.length ? '...' : ''}`
      return { page, score, excerpt }
    })
    .filter((result) => result.score > 0)
    .sort((left, right) => right.score - left.score)
    .map(({ page, excerpt }) => ({ ...page, excerpt }))
}