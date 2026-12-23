import { createServerFn } from '@tanstack/react-start'
import { env } from 'cloudflare:workers'

type JsonObject = Record<string, unknown>

export type FacturapiInvoiceBody = JsonObject & {
  customer: JsonObject
  items: Array<JsonObject & { product: JsonObject }>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function containsPlaceholderString(value: unknown): boolean {
  if (typeof value === 'string') {
    return value.trim().toLowerCase() === 'string'
  }
  if (Array.isArray(value)) {
    return value.some(containsPlaceholderString)
  }
  if (isRecord(value)) {
    return Object.values(value).some(containsPlaceholderString)
  }
  return false
}

function getFacturapiHeaders(): HeadersInit {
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

async function readFacturapiResponse(response: Response): Promise<unknown> {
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

export const createFacturapiInvoice = createServerFn({
  method: 'POST',
})
  .validator((data: { body: FacturapiInvoiceBody }) => {
    const serializedBody = JSON.stringify(data?.body)

    if (
      !data ||
      !isRecord(data.body) ||
      !isRecord(data.body.customer) ||
      !Array.isArray(data.body.items) ||
      data.body.items.length === 0 ||
      !data.body.items.every(
        (item) => isRecord(item) && isRecord(item.product),
      ) ||
      containsPlaceholderString(data.body) ||
      !serializedBody ||
      serializedBody.length > 100_000
    ) {
      throw new Error('El body de la factura no tiene un formato válido.')
    }

    return data
  })
  .handler(async ({ data }) => {
    const response = await fetch('https://www.facturapi.io/v2/invoices', {
      method: 'POST',
      headers: getFacturapiHeaders(),
      body: JSON.stringify(data.body),
    })

    return readFacturapiResponse(response)
  })

export const sendFacturapiInvoiceEmail = createServerFn({
  method: 'POST',
})
  .validator((data: { invoiceId: string; email?: string }) => {
    if (
      !data ||
      typeof data.invoiceId !== 'string' ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(data.invoiceId.trim()) ||
      (data.email !== undefined &&
        (typeof data.email !== 'string' ||
          data.email.trim().length > 254 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())))
    ) {
      throw new Error('El ID de factura o el correo electrónico no son válidos.')
    }

    return {
      invoiceId: data.invoiceId.trim(),
      ...(data.email !== undefined ? { email: data.email.trim() } : {}),
    }
  })
  .handler(async ({ data }) => {
    const response = await fetch(
      `https://www.facturapi.io/v2/invoices/${encodeURIComponent(data.invoiceId)}/email`,
      {
        method: 'POST',
        headers: getFacturapiHeaders(),
        ...(data.email ? { body: JSON.stringify({ email: data.email }) } : {}),
      },
    )

    return readFacturapiResponse(response)
  })
