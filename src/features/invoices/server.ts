import { createServerFn } from '@tanstack/react-start'
import {
  isRecord,
  validateFacturapiInvoiceBody,
  type FacturapiInvoiceBody,
} from './cfdi'
import {
  getFacturapiHeaders,
  readFacturapiResponse,
} from './facturapi.server'

export type { FacturapiInvoiceBody } from './cfdi'

export const createFacturapiInvoice = createServerFn({
  method: 'POST',
})
  .validator((data: { body: FacturapiInvoiceBody }) => {
    if (!data) throw new Error('Faltan datos para crear la factura.')
    const body = validateFacturapiInvoiceBody(data.body)
    const serializedBody = JSON.stringify(body)
    if (!serializedBody || serializedBody.length > 100_000) {
      throw new Error('El body de la factura no tiene un formato válido.')
    }
    if (!body.idempotency_key) {
      body.idempotency_key =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : Date.now().toString(36)
    }
    return { body: { ...body, status: 'pending' as const } }
  })
  .handler(async ({ data }) => {
    const response = await fetch('https://www.facturapi.io/v2/invoices', {
      method: 'POST',
      headers: getFacturapiHeaders(),
      body: JSON.stringify(data.body),
    })

    return readFacturapiResponse(response)
  })

export const createFacturapiDraft = createServerFn({
  method: 'POST',
})
  .validator((data: { body: FacturapiInvoiceBody }) => {
    if (!data) throw new Error('Faltan datos para crear el borrador.')
    const body = validateFacturapiInvoiceBody(data.body)
    const serializedBody = JSON.stringify(body)
    if (!serializedBody || serializedBody.length > 100_000) {
      throw new Error('El body del borrador no tiene un formato válido.')
    }
    if (!body.idempotency_key) {
      const idempotencyKey =
        `${typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : Date.now().toString(36)}`
      body.idempotency_key = idempotencyKey
    }
    return { body: { ...body, status: 'draft' as const } }
  })
  .handler(async ({ data }) => {
    const response = await fetch('https://www.facturapi.io/v2/invoices', {
      method: 'POST',
      headers: getFacturapiHeaders(),
      body: JSON.stringify(data.body),
    })

    return readFacturapiResponse(response)
  })

export const stampFacturapiDraft = createServerFn({
  method: 'POST',
})
  .validator((data: { invoiceId: string }) => {
    if (
      !data ||
      typeof data.invoiceId !== 'string' ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(data.invoiceId.trim())
    ) {
      throw new Error('El ID del borrador no es válido.')
    }
    return { invoiceId: data.invoiceId.trim() }
  })
  .handler(async ({ data }) => {
    const invoiceResponse = await fetch(
      `https://www.facturapi.io/v2/invoices/${encodeURIComponent(data.invoiceId)}`,
      { headers: getFacturapiHeaders() },
    )
    const invoice = await readFacturapiResponse(invoiceResponse)

    if (!isRecord(invoice)) {
      throw new Error('Facturapi no devolvió los datos del documento.')
    }

    if (invoice.status !== 'draft') {
      throw new Error(
        `Solo se puede timbrar un borrador. Estado actual: ${
          typeof invoice.status === 'string' ? invoice.status : 'desconocido'
        }.`,
      )
    }

    // Facturapi is authoritative about stamp readiness; its endpoint returns
    // the specific validation error when the draft is incomplete.
    const stampResponse = await fetch(
      `https://www.facturapi.io/v2/invoices/${encodeURIComponent(data.invoiceId)}/stamp?async=false`,
      {
        method: 'POST',
        headers: getFacturapiHeaders(),
      },
    )
    return readFacturapiResponse(stampResponse)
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
