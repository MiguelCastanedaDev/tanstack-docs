import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/invoices/$id')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { id } = params

        const response = await fetch(
          `https://www.facturapi.io/v2/invoices/${id}`,
          {
            headers: {
              Authorization: `Bearer ${process.env.FACTURAPI_SECRET_KEY}`,
            },
          },
        )

        if (!response.ok) {
          return Response.json(
            { error: 'Failed to fetch invoice' },
            { status: response.status },
          )
        }

        const data = await response.json()

        return Response.json(data)
      },
    },
  },
})