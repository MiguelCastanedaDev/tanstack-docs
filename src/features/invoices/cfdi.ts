export type JsonObject = Record<string, unknown>

export type FacturapiInvoiceBody = JsonObject & {
  customer: JsonObject
  type?: 'I' | 'E' | 'P' | 'T' | 'N'
  status?: 'draft' | 'pending'
  items?: Array<JsonObject & { product: JsonObject }>
  complements?: JsonObject[]
  related_documents?: JsonObject[]
}

export function isRecord(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function containsPlaceholderString(value: unknown): boolean {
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

function isUuid(value: unknown): value is string {
  return typeof value === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}

export function validateFacturapiInvoiceBody(value: unknown): FacturapiInvoiceBody {
  if (
    !isRecord(value)
    || !isRecord(value.customer)
    || containsPlaceholderString(value)
  ) {
    throw new Error('El body de la factura no contiene datos fiscales completos.')
  }

  const type = value.type
  if (!['I', 'E', 'P', 'T', 'N'].includes(typeof type === 'string' ? type : '')) {
    throw new Error('El body debe indicar un tipo CFDI válido: I, E, P, T o N.')
  }

  if (value.status !== undefined && value.status !== 'draft' && value.status !== 'pending') {
    throw new Error('El estado inicial debe ser draft o pending.')
  }

  if (type === 'P') {
    const complements = value.complements
    if (!Array.isArray(complements) || complements.length === 0) {
      throw new Error('El complemento de Pago requiere complements con data de pago.')
    }

    const pago = complements.find((item) =>
      isRecord(item) && item.type === 'pago',
    )
    if (!pago || !isRecord(pago.data)) {
      throw new Error('El comprobante P requiere un complemento de tipo pago.')
    }

    const data = pago.data
    if (
      typeof data.payment_form !== 'string'
      || (data.date !== undefined &&
        (typeof data.date !== 'string' || !data.date.trim()))
      || !Array.isArray(data.related_documents)
      || data.related_documents.length === 0
    ) {
      throw new Error('El complemento de Pago requiere forma y documentos relacionados; la fecha es opcional.')
    }

    for (const document of data.related_documents) {
      if (
        !isRecord(document)
        || !isUuid(document.uuid)
        || typeof document.amount !== 'number'
        || !Number.isFinite(document.amount)
        || typeof document.installment !== 'number'
        || typeof document.last_balance !== 'number'
        || typeof document.currency !== 'string'
      ) {
        throw new Error('Cada documento relacionado debe incluir UUID, importe, parcialidad, saldo y moneda.')
      }
    }
  } else if (type === 'N') {
    const complements = value.complements
    if (!Array.isArray(complements) || complements.length === 0) {
      throw new Error('El comprobante de Nómina requiere el complemento type: "nomina".')
    }

    const nomina = complements.find((item) =>
      isRecord(item) && item.type === 'nomina',
    )
    if (!nomina || !isRecord(nomina.data)) {
      throw new Error('El comprobante N no puede usar un complemento de Pago como nómina.')
    }

    const data = nomina.data
    if (
      typeof data.fecha_inicial_pago !== 'string'
      || typeof data.fecha_final_pago !== 'string'
      || typeof data.num_dias_pagados !== 'number'
      || !isRecord(data.receptor)
      || !isRecord(data.percepciones)
      || !Array.isArray(data.percepciones.percepcion)
    ) {
      throw new Error('La Nómina requiere periodo, receptor y percepciones completas.')
    }
  } else {
    if (
      !Array.isArray(value.items)
      || value.items.length === 0
      || !value.items.every((item) =>
        isRecord(item) && isRecord(item.product),
      )
    ) {
      throw new Error('El comprobante requiere al menos un concepto válido.')
    }
  }

  if (type === 'E') {
    const relatedDocuments = value.related_documents
    if (
      !Array.isArray(relatedDocuments)
      || relatedDocuments.length === 0
      || !relatedDocuments.every((item) => isRecord(item) && isUuid(item.uuid))
    ) {
      throw new Error('El comprobante de Egreso requiere UUID de documentos relacionados.')
    }
  }

  if (type === 'T') {
    if (value.currency !== 'XXX' || value.use !== 'S01') {
      throw new Error('El CFDI de Traslado requiere moneda XXX y uso S01.')
    }
  }

  return value as FacturapiInvoiceBody
}
