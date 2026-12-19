import { createFileRoute } from '@tanstack/react-router'
import { DocsLayout } from '#/components/docs/DocsLayout'
import { getDocsIndex } from '#/lib/docs/server'

export const Route = createFileRoute('/docs')({
  loader: () => getDocsIndex(),
  component: () => <DocsLayout pages={Route.useLoaderData()} />,
})