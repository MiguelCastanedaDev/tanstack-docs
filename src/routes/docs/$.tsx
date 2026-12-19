import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { DocsTableOfContents } from '#/components/docs/DocsTableOfContents'
import { MarkdownRenderer } from '#/components/docs/MarkdownRenderer'
import { getDocsPage } from '#/lib/docs/server'
import { Route as DocsLayoutRoute } from '../docs'

export const Route = createFileRoute('/docs/$')({
  loader: async ({ params }) => {
    const page = await getDocsPage({ data: params._splat })
    if (!page) throw notFound()
    return page
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.title ?? 'Documentation'} | Northstar` },
      { name: 'description', content: loaderData?.description ?? '' },
    ],
  }),
  component: DocsArticle,
  notFoundComponent: () => <div className="not-found"><h1>Page not found</h1><p>This documentation page does not exist.</p><Link to="/docs">Return to documentation</Link></div>,
})

function DocsArticle() {
  const page = Route.useLoaderData()
  const pages = DocsLayoutRoute.useLoaderData()
  const currentIndex = pages.findIndex((item) => item.slug === page.slug)
  const previous = pages[currentIndex - 1]
  const next = pages[currentIndex + 1]

  return (
    <div className="article-layout">
      <article className="article-content">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link to="/docs">Docs</Link><span>/</span><span>{page.category}</span><span>/</span><span>{page.title}</span>
        </nav>
        {page.description && <p className="article-description">{page.description}</p>}
        <MarkdownRenderer html={page.html} />
        <nav className="page-pagination" aria-label="Documentation pagination">
          {previous ? (
            <Link to="/docs/$" params={{ _splat: previous.slug }} className="pagination-link pagination-previous">
              <span><ArrowLeft size={14} /> Previous</span><strong>{previous.title}</strong>
            </Link>
          ) : <span />}
          {next && (
            <Link to="/docs/$" params={{ _splat: next.slug }} className="pagination-link pagination-next">
              <span>Next <ArrowRight size={14} /></span><strong>{next.title}</strong>
            </Link>
          )}
        </nav>
      </article>
      <DocsTableOfContents headings={page.headings} />
    </div>
  )
}