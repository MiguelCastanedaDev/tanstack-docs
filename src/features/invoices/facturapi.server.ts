import { env } from 'cloudflare:workers'

export function getFacturapiHeaders(): HeadersInit {
  const apiKey = env.FACTURAPI_SECRET_KEY
  if (!apiKey) {
    throw new Error('Falta configurar el secreto FACTURAPI_SECRET_KEY.')
  }
  if (!apiKey.startsWith('sk_test_')) {
    throw new Error(
      'Las acciones de Facturapi están limitadas a claves de prueba (sk_test_) mientras no haya autenticación.',
    )
  }

  return {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  }
}

export async function readFacturapiResponse(
  response: Response,
): Promise<unknown> {
  const responseBody = await response.text()
  if (!response.ok) {
    const details = responseBody.trim()
    throw new Error(
      `Facturapi rechazó la solicitud (HTTP ${response.status})${
        details ? `: ${details.slice(0, 1000)}` : ''
      }`,
    )
  }

  if (!responseBody.trim()) {
    return { success: true, status: response.status }
  }

  try {
    return JSON.parse(responseBody) as unknown
  } catch {
    throw new Error('Facturapi devolvió una respuesta JSON no válida.')
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function getFacturapiInvoiceByUuid(uuid: string): Promise<Record<string, unknown>> {
  const url = new URL('https://www.facturapi.io/v2/invoices')
  url.searchParams.set('uuid', uuid)
  const response = await fetch(url, { headers: getFacturapiHeaders() })
  const result = await readFacturapiResponse(response)
  const invoices = isRecord(result) && Array.isArray(result.data)
    ? result.data
    : []
  const invoice = invoices.find(
    (item): item is Record<string, unknown> =>
      isRecord(item)
      && typeof item.uuid === 'string'
      && item.uuid.toLowerCase() === uuid.toLowerCase(),
  )

  if (!invoice) {
    throw new Error(`No se encontró una factura con UUID ${uuid}.`)
  }

  return invoice
}

export async function getFacturapiPaymentSummary(
  invoiceId: string,
  amount: number,
): Promise<unknown> {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('El importe del pago debe ser un número mayor que cero.')
  }

  const url = new URL(
    `https://www.facturapi.io/v2/invoices/${encodeURIComponent(invoiceId)}/payment-summary`,
  )
  url.searchParams.set('amount', String(amount))

  const response = await fetch(url, { headers: getFacturapiHeaders() })
  return readFacturapiResponse(response)
}
