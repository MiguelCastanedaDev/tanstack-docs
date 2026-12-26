import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Download, ExternalLink, FileText, LoaderCircle, Mail } from 'lucide-react'
import {
  sendFacturapiInvoiceEmail,
  stampFacturapiDraft,
} from '@/features/invoices/server'
import { getInvoiceDateDisplay } from '@/features/invoices/dates'

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function getText(record: JsonRecord, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) return value
  }
  return undefined
}

function getDisplayText(record: JsonRecord, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) return value
    if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  }
  return undefined
}

function getSafeUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined

  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.toString() : undefined
  } catch {
    return undefined
  }
}

function formatAmount(value: unknown, currency: string): string | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined
  return `${value.toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${currency}`
}

function InvoiceLink({
  href,
  children,
}: {
  href: string | undefined
  children: ReactNode
}) {
  if (!href) return null
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
      <ExternalLink size={14} />
    </a>
  )
}

export function FacturapiInvoiceResult({ invoice }: { invoice: unknown }) {
  const data = isRecord(invoice) ? invoice : {}
  const customer = isRecord(data.customer) ? data.customer : undefined
  const currency = getText(data, 'currency') ?? 'MXN'
  const id = getText(data, 'id')
  const customerEmail = customer ? getText(customer, 'email') : undefined
  const uuid = getText(data, 'uuid')
  const status = getText(data, 'status')
  const folio = [getText(data, 'series'), getDisplayText(data, 'folio_number', 'number')]
    .filter(Boolean)
    .join(' ')
  const invoiceDate = getInvoiceDateDisplay(
    data.date,
    data.created_at,
    status,
  )
  const items = Array.isArray(data.items)
    ? data.items.filter(isRecord)
    : []
  const pdfUrl = getSafeUrl(data.pdf_url)
  const xmlUrl = getSafeUrl(data.xml_url)
  const invoiceUrl = getSafeUrl(data.invoice_url)
  const verificationUrl = getSafeUrl(data.verification_url)
  const emailInputId = useId()
  const [email, setEmail] = useState(customerEmail ?? '')
  const [sendingEmail, setSendingEmail] = useState(false)
  const [emailFeedback, setEmailFeedback] = useState<{
    kind: 'success' | 'error'
    message: string
  } | null>(null)
  const [emailResponse, setEmailResponse] = useState<unknown>()
  const [hasEmailResponse, setHasEmailResponse] = useState(false)
  const [stamping, setStamping] = useState(false)
  const [stampFeedback, setStampFeedback] = useState<{
    kind: 'success' | 'error'
    message: string
  } | null>(null)

  async function handleEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!id || !email.trim() || sendingEmail) return

    setSendingEmail(true)
    setEmailFeedback(null)
    setHasEmailResponse(false)

    try {
      const result = await sendFacturapiInvoiceEmail({
        data: { invoiceId: id, email: email.trim() },
      })
      setEmailResponse(result)
      setHasEmailResponse(true)
      setEmailFeedback({
        kind: 'success',
        message: `Factura enviada a ${email.trim()}.`,
      })
    } catch (error) {
      console.error(error)
      setEmailFeedback({
        kind: 'error',
        message: error instanceof Error
          ? error.message
          : 'No se pudo enviar el correo.',
      })
    } finally {
      setSendingEmail(false)
    }
  }

  async function handleStampDraft() {
    if (!id || status !== 'draft' || stamping) return

    setStamping(true)
    setStampFeedback(null)
    try {
      await stampFacturapiDraft({ data: { invoiceId: id } })
      setStampFeedback({
        kind: 'success',
        message: 'Facturapi confirmó el timbrado del borrador.',
      })
    } catch (error) {
      setStampFeedback({
        kind: 'error',
        message: error instanceof Error
          ? error.message
          : 'No se pudo timbrar el borrador.',
      })
    } finally {
      setStamping(false)
    }
  }

  return (
    <section className="invoice-result" aria-label="Factura generada">
      <header className="invoice-result-header">
        <span className="invoice-result-icon"><FileText size={17} /></span>
        <div>
          <h3>Factura generada</h3>
          {status && <span className="invoice-result-status">{status}</span>}
        </div>
      </header>

      <dl className="invoice-result-meta">
        {id && <div><dt>ID</dt><dd>{id}</dd></div>}
        {uuid && <div><dt>UUID</dt><dd>{uuid}</dd></div>}
        {folio && <div><dt>Folio</dt><dd>{folio}</dd></div>}
        {invoiceDate && <div><dt>{invoiceDate.label}</dt><dd>{invoiceDate.value}</dd></div>}
        {getText(data, 'payment_method') && (
          <div><dt>Método de pago</dt><dd>{getText(data, 'payment_method')}</dd></div>
        )}
        {getText(data, 'payment_form') && (
          <div><dt>Forma de pago</dt><dd>{getText(data, 'payment_form')}</dd></div>
        )}
        {customer && getText(customer, 'legal_name') && (
          <div>
            <dt>Cliente</dt>
            <dd>
              {getText(customer, 'legal_name')}
              {getText(customer, 'tax_id') && ` · ${getText(customer, 'tax_id')}`}
            </dd>
          </div>
        )}
      </dl>

      {items.length > 0 && (
        <div className="invoice-result-items">
          <h4>Conceptos</h4>
          {items.map((item, index) => {
            const product = isRecord(item.product) ? item.product : {}
            const description = getText(item, 'description') ?? getText(product, 'description')
            const quantity = typeof item.quantity === 'number' ? item.quantity : undefined
            const amount = formatAmount(item.total ?? item.unit_price ?? product.price, currency)
            return (
              <div className="invoice-result-item" key={`${description ?? 'item'}-${index}`}>
                <span>
                  {description ?? `Concepto ${index + 1}`}
                  {quantity !== undefined && <small>Cantidad: {quantity}</small>}
                </span>
                {amount && <strong>{amount}</strong>}
              </div>
            )
          })}
        </div>
      )}

      {formatAmount(data.total, currency) && (
        <div className="invoice-result-total">
          <span>Total</span>
          <strong>{formatAmount(data.total, currency)}</strong>
        </div>
      )}

      <div className="invoice-result-links">
        <InvoiceLink href={pdfUrl}><Download size={14} /> Descargar PDF</InvoiceLink>
        <InvoiceLink href={xmlUrl}><Download size={14} /> Descargar XML</InvoiceLink>
        <InvoiceLink href={invoiceUrl}>Abrir factura</InvoiceLink>
        <InvoiceLink href={verificationUrl}>Verificar CFDI</InvoiceLink>
      </div>

      {id && status === 'draft' && (
        <div className="invoice-draft-actions">
          <button
            type="button"
            onClick={() => void handleStampDraft()}
            disabled={stamping}
          >
            {stamping
              ? <LoaderCircle size={15} className="ai-spinner" />
              : <FileText size={15} />}
            {stamping ? 'Timbrando...' : 'Confirmar y timbrar borrador'}
          </button>
          {stampFeedback && (
            <p
              className={`invoice-draft-feedback is-${stampFeedback.kind}`}
              role={stampFeedback.kind === 'error' ? 'alert' : 'status'}
            >
              {stampFeedback.message}
            </p>
          )}
        </div>
      )}

      {id && (
        <form className="invoice-email-form" onSubmit={handleEmailSubmit}>
          <label htmlFor={emailInputId}>Enviar factura por correo</label>
          <div className="invoice-email-controls">
            <input
              id={emailInputId}
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setEmailFeedback(null)
                setHasEmailResponse(false)
              }}
              placeholder="cliente@ejemplo.com"
            />
            <button type="submit" disabled={sendingEmail || !email.trim()}>
              {sendingEmail
                ? <LoaderCircle size={15} className="ai-spinner" />
                : <Mail size={15} />}
              {sendingEmail ? 'Enviando...' : emailFeedback?.kind === 'success' ? 'Enviar de nuevo' : 'Enviar'}
            </button>
          </div>
          {emailFeedback && (
            <p
              className={`invoice-email-feedback is-${emailFeedback.kind}`}
              role={emailFeedback.kind === 'error' ? 'alert' : 'status'}
            >
              {emailFeedback.message}
            </p>
          )}
          {hasEmailResponse && (
            <details className="invoice-email-response">
              <summary>Ver respuesta del envío</summary>
              <pre><code>{JSON.stringify(emailResponse, null, 2)}</code></pre>
            </details>
          )}
        </form>
      )}

      <details className="invoice-result-raw">
        <summary>Ver respuesta completa de Facturapi</summary>
        <pre><code>{JSON.stringify(invoice, null, 2)}</code></pre>
      </details>
    </section>
  )
}
