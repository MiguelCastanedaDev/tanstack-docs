type InvoiceDateDisplay = {
  label: 'Fecha' | 'Creado'
  value: string
}

function parseInvoiceDate(value: unknown): Date | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined

  const date = new Date(value)
  if (Number.isNaN(date.getTime()) || date.getUTCFullYear() < 2000) {
    return undefined
  }

  return date
}

export function getInvoiceDateDisplay(
  date: unknown,
  createdAt: unknown,
  status?: string,
): InvoiceDateDisplay | undefined {
  const invoiceDate = parseInvoiceDate(date)
  const createdDate = parseInvoiceDate(createdAt)
  const isDraft = status?.toLowerCase() === 'draft'
  const displayDate = invoiceDate ?? (isDraft ? createdDate : undefined)

  if (!displayDate) return undefined

  return {
    label: invoiceDate ? 'Fecha' : 'Creado',
    value: new Intl.DateTimeFormat('es-MX', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(displayDate),
  }
}
