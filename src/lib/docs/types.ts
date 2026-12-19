export interface DocsPageSummary {
  slug: string
  title: string
  description: string
  category: string
  order: number
  content: string
}

export interface DocsHeading {
  depth: 2 | 3
  id: string
  title: string
}

export interface DocsPage extends DocsPageSummary {
  html: string
  headings: DocsHeading[]
}