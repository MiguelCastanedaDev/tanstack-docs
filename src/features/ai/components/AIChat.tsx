import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ArrowUp, Bot, LoaderCircle, Plus, Sparkles, X } from 'lucide-react'
import { generateAIResponse } from '@/features/ai/server'
import {
  createFacturapiInvoice,
  createFacturapiDraft,
  sendFacturapiInvoiceEmail,
  stampFacturapiDraft,
  type FacturapiInvoiceBody,
} from '@/features/invoices/server'
import { FacturapiInvoiceResult } from '@/features/invoices/components/FacturapiInvoiceResult'

type ChatMessage = {
  role: 'user' | 'assistant'
  content: string
  invoice?: unknown
  emailResult?: {
    invoiceId: string
    recipient: string
    response: unknown
  }
}

type StoredConversation = {
  id: string
  title: string
  updatedAt: number
  messages: ChatMessage[]
}

type InvoiceContext = {
  invoiceId: string
  uuid?: string
  customerEmail?: string
  emailSentTo?: string[]
}

type InvoiceEmailAction = {
  invoice_id: string
  email: string
}

const suggestions = [
  'Necesito crear una factura de ingreso por un servicio',
  'Quiero generar una nota de crédito por una devolución',
  'Necesito preparar el complemento de pago de una factura',
  'Voy a trasladar mercancía entre dos sucursales',
  'Necesito generar un recibo de nómina',
]

const invoiceMarker = '<!-- FACTURAPI_CREATE_INVOICE -->'
const draftInvoiceMarker = '<!-- FACTURAPI_CREATE_DRAFT_INVOICE -->'
const stampDraftInvoiceMarker = '<!-- FACTURAPI_STAMP_DRAFT_INVOICE -->'
const invoiceEmailMarker = '<!-- FACTURAPI_SEND_INVOICE_EMAIL -->'
const historyStorageKey = 'northstar-ai-conversations-v1'
const invoiceUuidPattern =
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isStoredConversation(value: unknown): value is StoredConversation {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    /^conv_[A-Za-z0-9_-]{1,128}$/.test(value.id) &&
    typeof value.title === 'string' &&
    typeof value.updatedAt === 'number' &&
    Number.isFinite(value.updatedAt) &&
    Number.isFinite(new Date(value.updatedAt).getTime()) &&
    Array.isArray(value.messages) &&
    value.messages.every(
      (message) =>
        isRecord(message) &&
        (message.role === 'user' || message.role === 'assistant') &&
        typeof message.content === 'string',
    )
  )
}

function getConversationTitle(firstMessage: string) {
  const title = firstMessage.trim().replace(/\s+/g, ' ')
  return title.length > 48 ? `${title.slice(0, 48)}…` : title || 'Nueva conversación'
}

function isFacturapiInvoiceBody(value: unknown): value is FacturapiInvoiceBody {
  if (!isRecord(value) || !isRecord(value.customer)) return false
  if (value.type === 'P' || value.type === 'N') {
    return Array.isArray(value.complements) && value.complements.length > 0
  }
  return (
    Array.isArray(value.items)
    && value.items.length > 0
    && value.items.every((item) => isRecord(item) && isRecord(item.product))
  )
}

function getInvoiceContext(invoice: unknown): InvoiceContext | null {
  if (!isRecord(invoice) || typeof invoice.id !== 'string') return null
  const customer = isRecord(invoice.customer) ? invoice.customer : undefined
  const customerEmail =
    customer && typeof customer.email === 'string' ? customer.email : undefined
  const uuid = typeof invoice.uuid === 'string' ? invoice.uuid : undefined

  return {
    invoiceId: invoice.id,
    ...(uuid ? { uuid } : {}),
    ...(customerEmail ? { customerEmail } : {}),
  }
}

function extractInvoiceBody(response: string): FacturapiInvoiceBody | null {
  const directIndex = response.indexOf(invoiceMarker)
  const draftIndex = response.indexOf(draftInvoiceMarker)
  const markerIndex = directIndex === -1 ? draftIndex : draftIndex === -1 ? directIndex : Math.min(directIndex, draftIndex)
  if (markerIndex === -1) return null
  const marker = markerIndex === directIndex ? invoiceMarker : draftInvoiceMarker

  const jsonBlock = response
    .slice(markerIndex + marker.length)
    .match(/```json\s*([\s\S]*?)(?:```|$)/i)?.[1]
  if (!jsonBlock) {
    throw new Error('La IA indicó crear la factura, pero no incluyó el body JSON.')
  }

  let body: unknown
  try {
    body = JSON.parse(jsonBlock)
  } catch {
    throw new Error('La IA generó un body de factura incompleto o que no es JSON válido.')
  }

  if (!isFacturapiInvoiceBody(body)) {
    throw new Error('El body generado no contiene un cliente y conceptos válidos.')
  }

  return body
}

function extractInvoiceEmailAction(response: string): InvoiceEmailAction | null {
  const markerIndex = response.indexOf(invoiceEmailMarker)
  if (markerIndex === -1) return null

  const jsonBlock = response
    .slice(markerIndex + invoiceEmailMarker.length)
    .match(/```json\s*([\s\S]*?)```/i)?.[1]
  if (!jsonBlock) {
    throw new Error('La IA marcó el envío por correo, pero no incluyó los datos.')
  }

  let action: unknown
  try {
    action = JSON.parse(jsonBlock)
  } catch {
    throw new Error('La IA generó datos de envío que no son JSON válido.')
  }

  if (
    !isRecord(action) ||
    typeof action.invoice_id !== 'string' ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(action.invoice_id) ||
    typeof action.email !== 'string' ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(action.email)
  ) {
    throw new Error('La IA no proporcionó un ID de factura y un correo válidos.')
  }

  return {
    invoice_id: action.invoice_id,
    email: action.email,
  }
}

function extractStampDraftAction(response: string): string | null {
  const markerIndex = response.indexOf(stampDraftInvoiceMarker)
  if (markerIndex === -1) return null

  const jsonBlock = response
    .slice(markerIndex + stampDraftInvoiceMarker.length)
    .match(/```json\s*([\s\S]*?)```/i)?.[1]
  if (!jsonBlock) {
    throw new Error('La IA marcó el timbrado, pero no incluyó el ID del borrador.')
  }

  let action: unknown
  try {
    action = JSON.parse(jsonBlock)
  } catch {
    throw new Error('La IA generó un identificador de timbrado que no es JSON válido.')
  }

  if (
    !isRecord(action)
    || typeof action.invoice_id !== 'string'
    || !/^[A-Za-z0-9_-]{1,128}$/.test(action.invoice_id)
  ) {
    throw new Error('La IA no proporcionó un ID de borrador válido.')
  }

  return action.invoice_id
}

function hideInvoiceEmailAction(response: string): string {
  return response.replace(
    /<!-- FACTURAPI_SEND_INVOICE_EMAIL -->\s*```json\s*[\s\S]*?```/i,
    '',
  ).replace(invoiceEmailMarker, '')
}

function hideInvoiceActionMarkers(response: string): string {
  return response
    .replace(
      /<!-- FACTURAPI_CREATE_DRAFT_INVOICE -->\s*```json\s*[\s\S]*?```/i,
      '',
    )
    .replace(
      /<!-- FACTURAPI_CREATE_INVOICE -->\s*```json\s*[\s\S]*?```/i,
      '',
    )
    .replace(
      /<!-- FACTURAPI_STAMP_DRAFT_INVOICE -->\s*```json\s*[\s\S]*?```/i,
      '',
    )
    .replace(draftInvoiceMarker, '')
    .replace(invoiceMarker, '')
    .replace(stampDraftInvoiceMarker, '')
    .trim()
}

function getInvoiceConfirmation(result: unknown): string {
  if (isRecord(result) && typeof result.id === 'string') {
    return `**Factura de prueba creada en Facturapi.** ID: \`${result.id}\`.`
  }
  return '**Factura de prueba creada en Facturapi.**'
}

function getDraftConfirmation(result: unknown): string {
  if (isRecord(result) && typeof result.id === 'string') {
    return `**Borrador creado en Facturapi.** ID: \`${result.id}\`. Confirma expresamente el timbrado antes de continuar.`
  }
  return '**Borrador creado en Facturapi.** Confirma expresamente el timbrado antes de continuar.'
}

function getStampedConfirmation(result: unknown): string {
  if (isRecord(result) && typeof result.id === 'string') {
    return `**Timbrado solicitado y confirmado por Facturapi.** ID: \`${result.id}\`.`
  }
  return '**Timbrado confirmado por Facturapi.**'
}

export function AIChat({ embedded = false }: { embedded?: boolean }) {
  const queryClient = useQueryClient()
  const [prompt, setPrompt] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [conversations, setConversations] = useState<StoredConversation[]>([])
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)
  const [activity, setActivity] = useState<
    'idle' | 'thinking' | 'creating' | 'emailing'
  >('idle')
  const [hasError, setHasError] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [historyReady, setHistoryReady] = useState(false)
  const [historyWritable, setHistoryWritable] = useState(false)
  const [chatOpen, setChatOpen] = useState(true)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const loading = activity !== 'idle'

  useEffect(() => {
    try {
      const savedHistory = window.localStorage.getItem(historyStorageKey)
      if (savedHistory) {
        const parsedHistory: unknown = JSON.parse(savedHistory)
        if (
          !Array.isArray(parsedHistory) ||
          !parsedHistory.every(isStoredConversation)
        ) {
          throw new Error('El historial guardado tiene un formato inválido.')
        }

        const sortedHistory = [...parsedHistory]
          .sort((first, second) => second.updatedAt - first.updatedAt)
          .slice(0, 40)
        setConversations(sortedHistory)
        if (sortedHistory[0]) {
          setActiveConversationId(sortedHistory[0].id)
          setMessages(sortedHistory[0].messages)
        }
      }
      setHistoryWritable(true)
    } catch (error) {
      console.error(error)
      setHistoryError('No se pudo cargar el historial guardado en este navegador.')
    } finally {
      setHistoryReady(true)
    }
  }, [])

  useEffect(() => {
    if (!historyReady || !historyWritable) return

    try {
      window.localStorage.setItem(historyStorageKey, JSON.stringify(conversations))
      setHistoryError('')
    } catch (error) {
      console.error(error)
      setHistoryError('No se pudo guardar el historial en este navegador.')
    }
  }, [conversations, historyReady, historyWritable])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, activity])

  function saveConversation(id: string, conversationMessages: ChatMessage[]) {
    const firstUserMessage = conversationMessages.find(
      (message) => message.role === 'user',
    )?.content

    setConversations((currentConversations) => {
      const existing = currentConversations.find(
        (conversation) => conversation.id === id,
      )
      const conversation: StoredConversation = {
        id,
        title:
          existing?.title ??
          getConversationTitle(firstUserMessage ?? 'Nueva conversación'),
        updatedAt: Date.now(),
        messages: conversationMessages,
      }

      return [
        conversation,
        ...currentConversations.filter((item) => item.id !== id),
      ].slice(0, 40)
    })
  }

  function startNewConversation() {
    if (loading || !historyReady) return
    setChatOpen(true)
    setActiveConversationId(null)
    setMessages([])
    setPrompt('')
    setHasError(false)
  }

  function openConversation(conversation: StoredConversation) {
    if (loading || !historyReady) return
    setChatOpen(true)
    setActiveConversationId(conversation.id)
    setMessages(conversation.messages)
    setPrompt('')
    setHasError(false)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const submittedPrompt = prompt.trim()
    if (!submittedPrompt || loading || !historyReady) return

    const nextMessages = [
      ...messages,
      { role: 'user' as const, content: submittedPrompt },
    ]
    const invoiceContexts = nextMessages
      .filter((message) => message.invoice !== undefined)
      .map((message) => {
        const invoice = getInvoiceContext(message.invoice)
        if (!invoice) return null

        const emailSentTo = nextMessages.flatMap(({ emailResult }) =>
          emailResult && emailResult.invoiceId === invoice.invoiceId
            ? [emailResult.recipient]
            : [],
        )

        return {
          ...invoice,
          ...(emailSentTo.length > 0 ? { emailSentTo } : {}),
        }
      })
      .filter((invoice): invoice is InvoiceContext => invoice !== null)
      .slice(-10)
    const invoiceUuids = [...new Set(
      nextMessages
        .filter((message) => message.role === 'user')
        .flatMap((message) =>
          [...message.content.matchAll(invoiceUuidPattern)].map(
            (match) => match[0],
          ),
        ),
    )].slice(-10)
    const recentUserMessages = nextMessages
      .filter((message) => message.role === 'user')
      .slice(-10)
      .map((message) => message.content.slice(-2000))

    setMessages(nextMessages)
    setPrompt('')
    setHasError(false)
    setActivity('thinking')

    try {
      const data = await generateAIResponse({
        data: {
          ...(activeConversationId ? { conversationId: activeConversationId } : {}),
          message: submittedPrompt,
          invoices: invoiceContexts,
          invoiceUuids,
          recentUserMessages,
        },
      })
      setActiveConversationId(data.conversationId)

      let assistantMessage = hideInvoiceActionMarkers(
        hideInvoiceEmailAction(data.response),
      )
      let invoiceBody: FacturapiInvoiceBody | null = null
      let invoiceResult: unknown
      let invoiceCreated = false
      let emailResult: ChatMessage['emailResult']

      try {
        invoiceBody = extractInvoiceBody(data.response)
      } catch (error) {
        console.error(error)
        const detail = error instanceof Error ? error.message : 'Error desconocido.'
        assistantMessage += `\n\n**No se envió la factura:** ${detail}`
      }

      if (invoiceBody) {
        setActivity('creating')
        try {
          const isDraft = data.response.includes(draftInvoiceMarker)
          const result = isDraft
            ? await createFacturapiDraft({ data: { body: invoiceBody } })
            : await createFacturapiInvoice({ data: { body: invoiceBody } })
          await queryClient.invalidateQueries({ queryKey: ['invoices'] })
          invoiceResult = result
          invoiceCreated = true
          assistantMessage += `\n\n${isDraft
            ? getDraftConfirmation(result)
            : getInvoiceConfirmation(result)}`
        } catch (error) {
          console.error(error)
          const detail = error instanceof Error ? error.message : 'Error desconocido.'
          assistantMessage += `\n\n**No se pudo completar la operación de Facturapi:** ${detail}`
        }
      } else if (data.response.includes(stampDraftInvoiceMarker)) {
        try {
          const invoiceId = extractStampDraftAction(data.response)
          if (!invoiceId) throw new Error('No se proporcionó el ID del borrador.')
          const knownDraft = nextMessages.some((message) =>
            message.invoice &&
            isRecord(message.invoice) &&
            typeof message.invoice.id === 'string' &&
            message.invoice.id === invoiceId
          )
          if (!knownDraft) {
            throw new Error('El borrador debe haber sido creado en esta conversación.')
          }
          setActivity('creating')
          const result = await stampFacturapiDraft({ data: { invoiceId } })
          await queryClient.invalidateQueries({ queryKey: ['invoices'] })
          invoiceResult = result
          invoiceCreated = true
          assistantMessage += `\n\n${getStampedConfirmation(result)}`
        } catch (error) {
          console.error(error)
          const detail = error instanceof Error ? error.message : 'Error desconocido.'
          assistantMessage += `\n\n**No se pudo timbrar el borrador:** ${detail}`
        }
      } else if (!data.response.includes(invoiceMarker) && !data.response.includes(draftInvoiceMarker)) {
        let emailAction: InvoiceEmailAction | null = null
        try {
          emailAction = extractInvoiceEmailAction(data.response)
        } catch (error) {
          console.error(error)
          const detail = error instanceof Error ? error.message : 'Error desconocido.'
          assistantMessage += `\n\n**No se envió el correo:** ${detail}`
        }

        if (emailAction) {
          const action = emailAction
          const knownInvoice =
            invoiceContexts.some(
              (invoice) => invoice.invoiceId === action.invoice_id,
            ) ||
            nextMessages.some(
              (message) =>
                message.role === 'user' &&
                message.content.includes(action.invoice_id),
            )
          const knownRecipient =
            invoiceContexts.some(
              (invoice) =>
                invoice.customerEmail?.toLowerCase() === action.email.toLowerCase(),
            ) ||
            nextMessages.some(
              (message) =>
                message.role === 'user' &&
                message.content.toLowerCase().includes(action.email.toLowerCase()),
            )

          if (!knownInvoice || !knownRecipient) {
            assistantMessage +=
              '\n\n**No se envió el correo:** el ID de factura y el destinatario deben estar en el contexto o haber sido proporcionados por ti.'
          } else {
            setActivity('emailing')
            try {
              const result = await sendFacturapiInvoiceEmail({
                data: {
                  invoiceId: action.invoice_id,
                  email: action.email,
                },
              })
              emailResult = {
                invoiceId: action.invoice_id,
                recipient: action.email,
                response: result,
              }
              assistantMessage += `\n\n**Factura enviada a ${action.email}.**`
            } catch (error) {
              console.error(error)
              const detail = error instanceof Error ? error.message : 'Error desconocido.'
              assistantMessage += `\n\n**No se pudo enviar el correo:** ${detail}`
            }
          }
        }
      }

      const completedMessages: ChatMessage[] = [
        ...nextMessages,
        {
          role: 'assistant',
          content: assistantMessage,
          ...(invoiceCreated ? { invoice: invoiceResult } : {}),
          ...(emailResult ? { emailResult } : {}),
        },
      ]
      setMessages(completedMessages)
      saveConversation(data.conversationId, completedMessages)
    } catch (error) {
      console.error(error)
      setMessages((currentMessages) => currentMessages.slice(0, -1))
      setPrompt(submittedPrompt)
      setHasError(true)
    } finally {
      setActivity('idle')
    }
  }

  return (
    <main className={embedded ? 'ai-page ai-page-embedded' : 'ai-page'}>
      <div className={embedded ? 'ai-layout ai-layout-embedded' : 'ai-layout'}>
      {!embedded && (
      <aside className="ai-history" aria-label="Historial de conversaciones">
        <div className="ai-history-header">
          <h2>Recientes</h2>
          <button
            className="ai-new-conversation"
            type="button"
            onClick={startNewConversation}
            disabled={loading || !historyReady}
            aria-label="Nueva conversación"
            title="Nueva conversación"
          >
            <Plus size={18} />
          </button>
        </div>
        <div className="ai-history-list">
          {!historyReady ? (
            <p className="ai-history-empty">Cargando conversaciones...</p>
          ) : conversations.length === 0 ? (
            <p className="ai-history-empty">Tus conversaciones aparecerán aquí.</p>
          ) : (
            conversations.map((conversation) => (
              <button
                className={`ai-history-item${activeConversationId === conversation.id ? ' is-active' : ''}`}
                type="button"
                key={conversation.id}
                onClick={() => openConversation(conversation)}
                disabled={loading || !historyReady}
                aria-pressed={activeConversationId === conversation.id}
              >
                <span>{conversation.title}</span>
                <time dateTime={new Date(conversation.updatedAt).toISOString()}>
                  {new Date(conversation.updatedAt).toLocaleDateString('es-MX', {
                    day: 'numeric',
                    month: 'short',
                  })}
                </time>
              </button>
            ))
          )}
        </div>
        <p className="ai-history-note">Guardadas solo en este navegador.</p>
        {historyError && (
          <p className="ai-history-error" role="alert">{historyError}</p>
        )}
        {!chatOpen && (
          <button
            type="button"
            className="ai-open-chat"
            onClick={() => setChatOpen(true)}
          >
            Abrir chat
            <ArrowUp size={14} />
          </button>
        )}
      </aside>
      )}

      <div className={embedded ? 'ai-chat-panel ai-chat-panel-embedded is-open' : `ai-chat-panel ${chatOpen ? 'is-open' : ''}`}>
      <div className={embedded ? 'ai-chat ai-chat-embedded' : 'ai-chat'}>
        {!embedded && <header className="ai-intro">
          <div className="ai-intro-top">
            <div className="ai-badge"><Sparkles size={14} /> Asistente Northstar</div>
            <button
              type="button"
              className="ai-chat-close"
              onClick={() => setChatOpen(false)}
              aria-label="Cerrar chat"
            >
              <X size={17} />
            </button>
          </div>
          <h1>Preparemos tu factura</h1>
          <p>Al pedir la creación y completar los datos, enviaré la factura automáticamente a Facturapi en modo de prueba.</p>
        </header>}

        {messages.length > 0 && (
          <section className="ai-messages" aria-label="Conversación" aria-live="polite">
            {messages.map((message, index) => (
              <article className={`ai-message ai-message-${message.role}`} key={`${index}-${message.role}`}>
                {message.role === 'user' ? (
                  <p>{message.content}</p>
                ) : (
                  <div className="ai-answer">
                    <div className="ai-answer-heading"><span><Bot size={16} /></span> Northstar AI</div>
                    <div className="markdown-body ai-markdown">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
                    </div>
                    {message.invoice !== undefined && (
                      <FacturapiInvoiceResult invoice={message.invoice} />
                    )}
                    {message.emailResult && (
                      <details className="invoice-email-response">
                        <summary>Ver respuesta de Facturapi</summary>
                        <pre><code>{JSON.stringify(message.emailResult.response, null, 2)}</code></pre>
                      </details>
                    )}
                  </div>
                )}
              </article>
            ))}
            {loading && (
              <div className="ai-response-state">
                <LoaderCircle size={18} className="ai-spinner" />
                <span>
                  {activity === 'creating'
                    ? 'Creando factura en Facturapi...'
                    : activity === 'emailing'
                      ? 'Enviando factura por correo...'
                      : 'Preparando tu respuesta...'}
                </span>
              </div>
            )}
          </section>
        )}

        {!hasError && (
          <div className="ai-suggestions" aria-label="Sugerencias de comprobantes">
            <span>¿Qué comprobante necesitas?</span>
            <div>
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setPrompt(suggestion)}
                  disabled={loading || !historyReady}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        <form className="ai-composer" onSubmit={handleSubmit}>
          <label className="ai-sr-only" htmlFor={embedded ? 'ai-embedded-prompt' : 'ai-prompt'}>Escribe tu mensaje</label>
          <textarea
            id={embedded ? 'ai-embedded-prompt' : 'ai-prompt'}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="Escribe tu mensaje..."
            maxLength={10000}
            rows={4}
            disabled={loading || !historyReady}
          />
          <div className="ai-composer-footer">
            <span>Enter para una nueva línea</span>
            <button
              className="ai-submit"
              type="submit"
              disabled={loading || !historyReady || !prompt.trim()}
              aria-label={
                activity === 'creating'
                  ? 'Creando factura'
                  : activity === 'emailing'
                    ? 'Enviando factura por correo'
                    : loading
                      ? 'Generando respuesta'
                      : 'Enviar mensaje'
              }
            >
              {loading ? <LoaderCircle size={17} className="ai-spinner" /> : <ArrowUp size={18} />}
            </button>
          </div>
        </form>
        <div ref={messagesEndRef} />

        {hasError && (
          <p className="ai-error" role="alert">No se pudo enviar el mensaje. Inténtalo de nuevo.</p>
        )}

        {!embedded && <p className="ai-disclaimer">Las respuestas de IA pueden contener errores. Verifica la información importante.</p>}
      </div>
      </div>
      </div>
    </main>
  )
}
