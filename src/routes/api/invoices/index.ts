import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/invoices/')({
  server: {
    handlers: {
      GET: async () => {
        const response = await fetch('https://www.facturapi.io/v2/invoices', {
          headers: {
            Authorization: `Bearer ${process.env.FACTURAPI_SECRET_KEY}`,
          },
        })

        if (!response.ok) {
          return new Response('Failed to fetch invoices', { status: 500 })
        }

        const data = await response.json()
        return new Response(JSON.stringify(data), {
          headers: { 'Content-Type': 'application/json' },
        })
      }
    },
  },
})