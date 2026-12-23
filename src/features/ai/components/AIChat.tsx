import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ArrowUp, Bot, LoaderCircle, Plus, Sparkles, X } from 'lucide-react'
import { generateAIResponse } from '@/features/ai/server'
import {
  createFacturapiInvoice,
  sendFacturapiInvoiceEmail,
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
  customerEmail?: string
  emailSentTo?: string[]
}

type InvoiceEmailAction = {
  invoice_id: string
  email: string
}

const suggestions = [
  'Quiero crear una factura por un servicio',
  '¿Qué datos necesito de mi cliente?',
  'Ayúdame a preparar el body para Facturapi',
]

const invoiceMarker = '<!-- FACTURAPI_CREATE_INVOICE -->'
const invoiceEmailMarker = '<!-- FACTURAPI_SEND_INVOICE_EMAIL -->'
const historyStorageKey = 'northstar-ai-conversations-v1'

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
  return (
    isRecord(value) &&
    isRecord(value.customer) &&
    Array.isArray(value.items) &&
    value.items.length > 0 &&
    value.items.every((item) => isRecord(item) && isRecord(item.product))
  )
}

function getInvoiceContext(invoice: unknown): InvoiceContext | null {
  if (!isRecord(invoice) || typeof invoice.id !== 'string') return null
  const customer = isRecord(invoice.customer) ? invoice.customer : undefined
  const customerEmail =
    customer && typeof customer.email === 'string' ? customer.email : undefined

  return {
    invoiceId: invoice.id,
    ...(customerEmail ? { customerEmail } : {}),
  }
}

function extractInvoiceBody(response: string): FacturapiInvoiceBody | null {
  const markerIndex = response.indexOf(invoiceMarker)
  if (markerIndex === -1) return null

  const jsonBlock = response
    .slice(markerIndex + invoiceMarker.length)
    .match(/```json\s*([\s\S]*?)```/i)?.[1]
  if (!jsonBlock) {
    throw new Error('La IA marcó la factura para envío, pero no incluyó el body JSON.')
  }

  let body: unknown
  try {
    body = JSON.parse(jsonBlock)
  } catch {
    throw new Error('La IA generó un body de factura que no es JSON válido.')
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

function hideInvoiceEmailAction(response: string): string {
  return response.replace(
    /<!-- FACTURAPI_SEND_INVOICE_EMAIL -->\s*```json\s*[\s\S]*?```/i,
    '',
  ).replace(invoiceEmailMarker, '')
}

function getInvoiceConfirmation(result: unknown): string {
  if (isRecord(result) && typeof result.id === 'string') {
    return `**Factura de prueba creada en Facturapi.** ID: \`${result.id}\`.`
  }
  return '**Factura de prueba creada en Facturapi.**'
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
        },
      })
      setActiveConversationId(data.conversationId)

      let assistantMessage = hideInvoiceEmailAction(data.response)
        .replace(invoiceMarker, '')
        .trim()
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
          const result = await createFacturapiInvoice({
            data: { body: invoiceBody },
          })
          await queryClient.invalidateQueries({ queryKey: ['invoices'] })
          invoiceResult = result
          invoiceCreated = true
          assistantMessage += `\n\n${getInvoiceConfirmation(result)}`
        } catch (error) {
          console.error(error)
          const detail = error instanceof Error ? error.message : 'Error desconocido.'
          assistantMessage += `\n\n**No se pudo crear la factura:** ${detail}`
        }
      } else if (!data.response.includes(invoiceMarker)) {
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

        {messages.length === 0 && !hasError && (
          <div className="ai-suggestions">
            <span>Prueba con una pregunta</span>
            <div>
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setPrompt(suggestion)}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {!embedded && <p className="ai-disclaimer">Las respuestas de IA pueden contener errores. Verifica la información importante.</p>}
      </div>
      </div>
      </div>
    </main>
  )
}
