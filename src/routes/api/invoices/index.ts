import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/invoices/')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL('https://www.facturapi.io/v2/invoices')
        const page = new URL(request.url).searchParams.get('page')
        url.searchParams.set('limit', '10')
        if (page) url.searchParams.set('page', page)

        const response = await fetch(url, {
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