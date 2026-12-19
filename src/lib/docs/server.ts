import matter from 'gray-matter'
import { createServerFn } from '@tanstack/react-start'
import { toString } from 'mdast-util-to-string'
import { unified } from 'unified'
import remarkDirective from 'remark-directive'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import rehypeAutolinkHeadings from 'rehype-autolink-headings'
import rehypePrettyCode from 'rehype-pretty-code'
import rehypeSlug from 'rehype-slug'
import rehypeStringify from 'rehype-stringify'
import GithubSlugger from 'github-slugger'
import { createHighlighter, createJavaScriptRegexEngine } from 'shiki'
import { visit } from 'unist-util-visit'
import { remarkDocsComponents } from './markdown'
import type { DocsHeading, DocsPage, DocsPageSummary } from './types'

const markdownFiles = import.meta.glob<string>('/content/docs/**/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
})

const parser = unified().use(remarkParse).use(remarkGfm).use(remarkDirective)

const htmlProcessor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkDirective)
  .use(remarkDocsComponents)
  .use(remarkRehype)
  .use(rehypeSlug)
  .use(rehypeAutolinkHeadings, { behavior: 'wrap' })
  .use(rehypePrettyCode, {
    theme: { light: 'github-light', dark: 'github-dark' },
    getHighlighter: (options) => createHighlighter({
      ...options,
      engine: createJavaScriptRegexEngine(),
    }),
  })
  .use(rehypeStringify)

function readPages(): DocsPageSummary[] {
  return Object.entries(markdownFiles).map(([filePath, source]) => {
    const slug = filePath
      .replace(/^\/content\/docs\//, '')
      .replace(/\.md$/, '')
    const parsed = matter(source)
    const fallbackTitle = slug.split('/').at(-1)?.replace(/[-_]/g, ' ') ?? slug
    const title = String(parsed.data.title ?? fallbackTitle)
    const category = String(
      parsed.data.category ?? slug.split('/')[0]?.replace(/[-_]/g, ' ') ?? 'Docs',
    )
    const tree = parser.parse(parsed.content)

    return {
      slug,
      title,
      description: String(parsed.data.description ?? ''),
      category,
      order: Number(parsed.data.order ?? 999),
      content: toString(tree),
    }
  }).sort((left, right) => {
    const categoryOrder = left.category.localeCompare(right.category)
    return categoryOrder || left.order - right.order || left.title.localeCompare(right.title)
  })
}

const docsIndex = readPages()
const renderedPages = new Map<string, DocsPage>()

export const getDocsIndex = createServerFn({ method: 'GET' }).handler(async () =>
  docsIndex,
)

export const getDocsPage = createServerFn({ method: 'GET' })
  .validator((slug: string) => slug)
  .handler(async ({ data }): Promise<DocsPage | null> => {
    const cachedPage = renderedPages.get(data)
    if (cachedPage) return cachedPage

    const summary = docsIndex.find((page) => page.slug === data)
    if (!summary) return null

    const file = Object.entries(markdownFiles).find(([filePath]) =>
      filePath.replace(/^\/content\/docs\//, '').replace(/\.md$/, '') === data,
    )
    if (!file) return null

    const [, source] = file
    const parsed = matter(source)

    const headings: DocsHeading[] = []
    const tree = parser.parse(parsed.content)
    const slugger = new GithubSlugger()
    visit(tree, 'heading', (node: any) => {
      if (node.depth !== 2 && node.depth !== 3) return
      const title = toString(node)
      headings.push({ depth: node.depth, title, id: slugger.slug(title) })
    })

    const html = String(await htmlProcessor.process(parsed.content))
    const page = { ...summary, html, headings }
    renderedPages.set(data, page)
    return page
  })