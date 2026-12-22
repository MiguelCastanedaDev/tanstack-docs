import { createFileRoute } from '@tanstack/react-router'
import { AIChat } from '#/features/ai/components/AIChat'

export const Route = createFileRoute('/ai/')({
  component: RouteComponent,
})

function RouteComponent() {
  return <AIChat />
}
