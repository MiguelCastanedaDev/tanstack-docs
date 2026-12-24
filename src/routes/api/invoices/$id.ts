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

      DELETE: async ({ params, request }) => {
        const { id } = params

        const url = new URL(request.url)
        const motive = url.searchParams.get('motive')
        const substitution = url.searchParams.get('substitution')
        const validMotives = ['01', '02', '03', '04']
        const requiresSubstitution = motive === '01' || motive === '04'

        if (motive !== null && !validMotives.includes(motive)) {
          return Response.json({ error: 'Invalid cancellation motive' }, { status: 400 })
        }

        if (motive === null && substitution !== null) {
          return Response.json(
            { error: 'Substitution requires a cancellation motive' },
            { status: 400 },
          )
        }

        if (requiresSubstitution && !substitution?.trim()) {
          return Response.json(
            { error: 'A substitution invoice ID or UUID is required for this motive' },
            { status: 400 },
          )
        }

        const facturapiUrl = new URL(
          `https://www.facturapi.io/v2/invoices/${encodeURIComponent(id)}`,
        )
        if (motive) facturapiUrl.searchParams.set('motive', motive)
        if (substitution?.trim()) {
          facturapiUrl.searchParams.set('substitution', substitution.trim())
        }

        const response = await fetch(facturapiUrl, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${process.env.FACTURAPI_SECRET_KEY}`,
          },
        })

        const body = await response.text()
        const contentType = response.headers.get('content-type')

        return new Response(body || null, {
          status: response.status,
          headers: contentType
            ? { 'Content-Type': contentType }
            : undefined,
        })
      },
    },
  },
})