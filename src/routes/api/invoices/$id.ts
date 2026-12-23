import { createFileRoute } from '@tanstack/react-router'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export const Route = createFileRoute('/api/invoices/$id')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { id } = params
        const isUuid =
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
        const url = isUuid
          ? new URL('https://www.facturapi.io/v2/invoices')
          : new URL(`https://www.facturapi.io/v2/invoices/${encodeURIComponent(id)}`)

        if (isUuid) url.searchParams.set('uuid', id)

        const response = await fetch(url, {
          headers: {
            Authorization: `Bearer ${process.env.FACTURAPI_SECRET_KEY}`,
          },
        })

        if (!response.ok) {
          return Response.json(
            { error: 'Failed to fetch invoice' },
            { status: response.status },
          )
        }

        const data: unknown = await response.json()

        if (isUuid) {
          const invoices = isRecord(data) && Array.isArray(data.data)
            ? data.data
            : []
          const relatedInvoice = invoices.find(
            (invoice): invoice is Record<string, unknown> =>
              isRecord(invoice) &&
              typeof invoice.uuid === 'string' &&
              invoice.uuid.toLowerCase() === id.toLowerCase(),
          )

          if (!relatedInvoice) {
            return Response.json(
              { error: 'Related invoice not found' },
              { status: 404 },
            )
          }

          return Response.json(relatedInvoice)
        }

        return Response.json(data)
      },
    },
  },
})