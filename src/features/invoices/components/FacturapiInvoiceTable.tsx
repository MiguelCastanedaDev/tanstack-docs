import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
    useCancelInvoiceMutation,
    useInvoiceByIdQuery,
    useInvoicesQuery,
    useRelatedInvoicesQueries,
} from "../queries/invoices.queries";
import type { InvoiceCancellationMotive } from "../queries/invoices.queries";
import type { FacturapiInvoiceDetails } from "../types/invoices.types";
import {
    Building2,
    Ban,
    CalendarDays,
    Check,
    ChevronLeft,
    ChevronRight,
    Copy,
    CreditCard,
    ExternalLink,
    FileText,
    Hash,
    LoaderCircle,
    Mail,
    Package,
    Sparkles,
    Trash2,
    X,
} from "lucide-react"
import { AIChat } from "@/features/ai/components/AIChat";
import {
    sendFacturapiInvoiceEmail,
    stampFacturapiDraft,
} from "@/features/invoices/server";
import { getInvoiceDateDisplay } from "@/features/invoices/dates";

function convertStatusToLocal(status: string): string {
    switch (status) {
        case 'pending':
            return 'Pendiente';
        case 'valid':
            return 'Válida';
        case 'canceled':
            return 'Cancelada';
        case 'draft':
            return 'Borrador';
        default:
            return status;
    }
}

function convertTotalToLocal(total: number): string {
    return new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: 'MXN',
    }).format(total);
}

function getInvoiceTotal(invoice: FacturapiInvoiceDetails): number {
    const paymentAmounts = invoice.complements
        ?.flatMap((complement: any) => complement.data ?? [])
        .flatMap((payment: any) => payment.related_documents ?? [])
        .reduce((total: number, document: any) => total + document.amount, 0);

    return paymentAmounts && paymentAmounts > 0
        ? paymentAmounts
        : invoice.total;
}

function getRelatedInvoiceUuids(invoice: FacturapiInvoiceDetails): string[] {
    const uuids: string[] = [];

    for (const complement of invoice.complements ?? []) {
        for (const payment of complement.data ?? []) {
            for (const document of payment.related_documents ?? []) {
                if (typeof document.uuid === 'string' && document.uuid.trim()) {
                    uuids.push(document.uuid);
                }
            }
        }
    }

    return [...new Set(uuids)];
}

function getInvoiceType(invoiceType: string): string {
    switch (invoiceType) {
        case 'I':
            return 'Factura';
        case 'E':
            return 'Nota de crédito';
        case 'P':
            return 'Complemento de Pago';
        default:
            return invoiceType;
    }
}

function getPpdBadgeStatus(
    invoice: Pick<FacturapiInvoiceDetails, 'payment_status' | 'received_payment_ids'>,
) {
    const hasReceivedPayments =
        Array.isArray(invoice.received_payment_ids) &&
        invoice.received_payment_ids.length > 0;
    const paymentStatus = invoice.payment_status?.toLowerCase();

    if (!hasReceivedPayments) {
        return {
            className: 'is-no-payments',
            label: 'PPD sin complementos de pago recibidos',
        };
    }

    if (paymentStatus === 'unpaid') {
        return {
            className: 'is-unpaid',
            label: 'PPD con pago pendiente',
        };
    }

    if (paymentStatus === 'paid') {
        return {
            className: 'is-paid',
            label: 'PPD pagada',
        };
    }

    return {
        className: 'is-no-payments',
        label: `PPD, estatus de pago: ${invoice.payment_status ?? 'desconocido'}`,
    };
}

function parseCancellationMotive(value: string): InvoiceCancellationMotive | "" {
    switch (value) {
        case "01":
        case "02":
        case "03":
        case "04":
            return value;
        default:
            return "";
    }
}

function getPaymentForm(paymentForm?: string): string {
    const forms: Record<string, string> = {
        '99': 'Por definir',
        '03': 'Transferencia electrónica',
        '01': 'Efectivo',
        '04': 'Tarjeta de crédito',
        '28': 'Tarjeta de débito',
    };
    return paymentForm ? (forms[paymentForm] ?? paymentForm) : '-';
}


export default function FacturapiInvoicesTable() {
    const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>("");
    const [copied, setCopied] = useState(false);
    const [aiOpen, setAiOpen] = useState(true);
    const [sendingInvoiceId, setSendingInvoiceId] = useState<string | null>(null);
    const [cancelFormOpen, setCancelFormOpen] = useState(false);
    const [cancelMotive, setCancelMotive] = useState<InvoiceCancellationMotive | "">("");
    const [substitutionId, setSubstitutionId] = useState("");
    const [cancelError, setCancelError] = useState<string | null>(null);
    const [invoiceActionFeedback, setInvoiceActionFeedback] = useState<string | null>(null);
    const [stampingDraft, setStampingDraft] = useState(false);
    const [stampFeedback, setStampFeedback] = useState<{
        kind: "success" | "error";
        message: string;
    } | null>(null);
    const [invoicePage, setInvoicePage] = useState(1);
    const queryClient = useQueryClient();
    const cancelInvoiceMutation = useCancelInvoiceMutation();
    const [emailFeedback, setEmailFeedback] = useState<{
        invoiceId: string;
        kind: "success" | "error";
        message: string;
    } | null>(null);

    const {
        data: invoicesResponse,
        isLoading,
        isError,
    } = useInvoicesQuery(invoicePage);

    const {
        data: selectedInvoice,
        isLoading: isLoadingInvoice,
        isError: isInvoiceError,
    } = useInvoiceByIdQuery(selectedInvoiceId);
    const relatedInvoiceUuids = selectedInvoice?.type === 'P'
        ? getRelatedInvoiceUuids(selectedInvoice)
        : [];
    const relatedInvoiceQueries = useRelatedInvoicesQueries(relatedInvoiceUuids);
    const selectedInvoiceDate = selectedInvoice
        ? getInvoiceDateDisplay(
              selectedInvoice.date,
              selectedInvoice.created_at,
              selectedInvoice.status,
          )
        : undefined;
    const substitutionInvoices = (invoicesResponse?.data ?? []).filter(
        (invoice) => Boolean(invoice.id) && invoice.id !== selectedInvoice?.id,
    );
    const substitutionRequired = cancelMotive === "01" || cancelMotive === "04";

    function handleViewInvoice(invoiceId: string) {
        setSelectedInvoiceId(invoiceId);
        setCopied(false);
        setCancelFormOpen(false);
        setCancelMotive("");
        setSubstitutionId("");
        setCancelError(null);
        setInvoiceActionFeedback(null);
        setStampFeedback(null);
    }

    function closeInvoice() {
        setSelectedInvoiceId("");
        setCopied(false);
        setCancelFormOpen(false);
        setCancelMotive("");
        setSubstitutionId("");
        setCancelError(null);
    }

    async function handleCancelInvoice(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!selectedInvoice?.id || cancelInvoiceMutation.isPending) return;

        const isDraft = selectedInvoice.status.toLowerCase() === "draft";
        const needsSubstitution = cancelMotive === "01" || cancelMotive === "04";
        setCancelError(null);

        try {
            if (isDraft) {
                await cancelInvoiceMutation.mutateAsync({
                    invoiceId: selectedInvoice.id,
                });
            } else {
                if (!cancelMotive) {
                    setCancelError("Selecciona el motivo de cancelación.");
                    return;
                }
                if (needsSubstitution && !substitutionId.trim()) {
                    setCancelError("Ingresa el ID o UUID de la factura sustituta.");
                    return;
                }

                await cancelInvoiceMutation.mutateAsync({
                    invoiceId: selectedInvoice.id,
                    motive: cancelMotive,
                    ...(needsSubstitution
                        ? { substitution: substitutionId.trim() }
                        : {}),
                });
            }

            setInvoiceActionFeedback(
                isDraft ? "Borrador eliminado correctamente." : "Factura cancelada correctamente.",
            );
            closeInvoice();
        } catch (error) {
            console.error(error);
            setCancelError(
                error instanceof Error ? error.message : "No se pudo cancelar la factura.",
            );
        }
    }

    async function copyValue(value?: string) {
        if (!value) return;
        await navigator.clipboard.writeText(value);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1600);
    }

    async function handleStampDraft() {
        if (
            !selectedInvoice?.id ||
            selectedInvoice.status.toLowerCase() !== "draft" ||
            stampingDraft
        ) {
            return;
        }

        setStampingDraft(true);
        setStampFeedback(null);
        try {
            await stampFacturapiDraft({
                data: { invoiceId: selectedInvoice.id },
            });
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["invoices"] }),
                queryClient.invalidateQueries({
                    queryKey: ["invoice", selectedInvoice.id],
                }),
            ]);
            setStampFeedback({
                kind: "success",
                message: "Facturapi confirmó el timbrado.",
            });
        } catch (error) {
            console.error(error);
            setStampFeedback({
                kind: "error",
                message: error instanceof Error
                    ? error.message
                    : "No se pudo timbrar el borrador.",
            });
        } finally {
            setStampingDraft(false);
        }
    }

    async function sendInvoiceEmail(invoiceId: string) {
        if (!invoiceId || sendingInvoiceId) return;

        setSendingInvoiceId(invoiceId);
        setEmailFeedback(null);
        try {
            await sendFacturapiInvoiceEmail({
                data: { invoiceId },
            });
            setEmailFeedback({
                invoiceId,
                kind: "success",
                message: "Factura enviada al correo registrado del cliente.",
            });
        } catch (error) {
            console.error(error);
            setEmailFeedback({
                invoiceId,
                kind: "error",
                message: error instanceof Error ? error.message : "No se pudo enviar la factura.",
            });
        } finally {
            setSendingInvoiceId(null);
        }
    }

    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") closeInvoice();
        }
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, []);


    if (isError) {
        return (
            <main className="invoice-table-page">
                <div className="invoice-table-state is-error">Error al obtener las facturas</div>
            </main>
        )
    }

    if (isLoading || !invoicesResponse) {
        return (
            <main className="invoice-table-page">
                <div className="invoice-table-state">Cargando facturas...</div>
            </main>
        )
    }

    return (
        <main className="invoice-table-page">
            <div className="invoice-layout">
            <section className="invoice-table-card" aria-label="Facturas">
                <header className="invoice-table-header">
                    <div>
                        <p>Facturación</p>
                        <h1>Facturas</h1>
                    </div>
                    <div className="invoice-table-header-actions">
                        <button
                            type="button"
                            className={`invoice-ai-toggle ${aiOpen ? "is-open" : ""}`}
                            onClick={() => setAiOpen((open) => !open)}
                            aria-expanded={aiOpen}
                            aria-label={aiOpen ? "Cerrar asistente" : "Abrir asistente"}
                        >
                            <Sparkles size={15} />
                            {aiOpen ? "Cerrar IA" : "Abrir IA"}
                        </button>
                        <span
                            className="invoice-table-count"
                            title={invoicesResponse.totals_are_capped
                                ? "El total de resultados está limitado por la API."
                                : `${invoicesResponse.total_results} facturas`}
                        >
                            {invoicesResponse.total_results}{invoicesResponse.totals_are_capped ? "+" : ""}
                        </span>
                    </div>
                </header>

                {invoiceActionFeedback && (
                    <p className="invoice-action-feedback" role="status">
                        {invoiceActionFeedback}
                    </p>
                )}

                {invoicesResponse.data.length === 0 ? (
                    <div className="invoice-table-state">No hay facturas disponibles</div>
                ) : (
                    <div className="invoice-table-scroll">
                        <table className="invoice-table">
                            <thead>
                                <tr>
                                    <th scope="col">Tipo</th>
                                    <th scope="col">Receptor</th>
                                    <th scope="col">Serie/Folio</th>
                                    <th scope="col">Fecha de emisión</th>
                                    <th scope="col">Importe</th>
                                    <th scope="col">Estatus</th>
                                    <th scope="col">Ver</th>
                                    <th scope="col">Enviar</th>
                                </tr>
                            </thead>
                            <tbody>
                                {invoicesResponse.data.map((invoice, index) => {
                                    const rowEmailFeedback = emailFeedback?.invoiceId === invoice.id ? emailFeedback : null;
                                    const ppdStatus = ['I', 'E'].includes(invoice.type) && invoice.payment_method?.toUpperCase() === 'PPD'
                                        ? getPpdBadgeStatus(invoice)
                                        : null;
                                    return (
                                        <tr
                                            key={invoice.id || `invoice-${index}`}
                                            className={selectedInvoiceId === invoice.id ? "is-selected" : ""}
                                        >

                                            <td className="invoice-type">
                                                <span className="invoice-type-badge">{invoice.type}</span>
                                                {ppdStatus && (
                                                    <span
                                                        className={`invoice-ppd-badge ${ppdStatus.className}`}
                                                        aria-label={ppdStatus.label}
                                                        title={ppdStatus.label}
                                                    >
                                                        PPD
                                                    </span>
                                                )}
                                            </td>
                                            <td className="invoice-customer">{invoice.customer.legal_name}</td>
                                            <td className="invoice-folio">{getInvoiceType(invoice.type)} {invoice.series}{invoice.folio_number}</td>
                                            <td className="invoice-date">
                                                {getInvoiceDateDisplay(invoice.date, invoice.created_at, invoice.status)?.value ?? '-'}
                                            </td>
                                            <td className="invoice-total">
                                                {convertTotalToLocal(getInvoiceTotal(invoice))}
                                            </td>
                                            <td className="invoice-status">
                                                <span className={`invoice-status is-${invoice.status.toLowerCase()}`}>
                                                    {convertStatusToLocal(invoice.status)}
                                                </span>
                                            </td>

                                            <td className="invoice-view">
                                                <button
                                                    type="button"
                                                    onClick={() => handleViewInvoice(invoice.id || '')}
                                                    aria-label={`Ver factura ${invoice.series ?? ''}${invoice.folio_number ?? ''}`}
                                                >
                                                    <ChevronRight size={20} />
                                                </button>
                                            </td>
                                            <td className="invoice-send-cell">
                                                <button
                                                    type="button"
                                                    className="invoice-send-button"
                                                    onClick={() => invoice.id && void sendInvoiceEmail(invoice.id)}
                                                    disabled={!invoice.id || sendingInvoiceId !== null}
                                                >
                                                    {sendingInvoiceId === invoice.id
                                                        ? <LoaderCircle size={14} className="ai-spinner" />
                                                        : <Mail size={14} />}
                                                    Enviar
                                                </button>
                                                {rowEmailFeedback && (
                                                    <p
                                                        className={`invoice-send-feedback is-${rowEmailFeedback.kind}`}
                                                        role={rowEmailFeedback.kind === "error" ? "alert" : "status"}
                                                    >
                                                        {rowEmailFeedback.kind === "success" && <Check size={12} />}
                                                        {rowEmailFeedback.message}
                                                    </p>
                                                )}
                                            </td>

                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
                {invoicesResponse.total_pages > 1 && (
                    <nav className="invoice-pagination" aria-label="Paginación de facturas">
                        <button
                            type="button"
                            onClick={() => setInvoicePage(invoicesResponse.page - 1)}
                            disabled={invoicesResponse.page <= 1}
                        >
                            <ChevronLeft size={15} />
                            Anterior
                        </button>
                        <span aria-live="polite">
                            Página {invoicesResponse.page} de {invoicesResponse.total_pages}
                        </span>
                        <button
                            type="button"
                            onClick={() => setInvoicePage(invoicesResponse.page + 1)}
                            disabled={invoicesResponse.page >= invoicesResponse.total_pages}
                        >
                            Siguiente
                            <ChevronRight size={15} />
                        </button>
                    </nav>
                )}
            </section>

            <div
                className={`invoice-drawer-backdrop ${selectedInvoiceId ? "is-open" : ""}`}
                aria-hidden={!selectedInvoiceId}
            >
                <aside
                    className="invoice-drawer"
                    role="dialog"
                    aria-label="Detalle de factura"
                >
                    <header className="invoice-drawer-header">
                        <div className="invoice-drawer-heading">
                            <span className="invoice-drawer-icon"><FileText size={19} /></span>
                            <div>
                                <p>Detalle de factura</p>
                                <h2>{selectedInvoice?.series ?? ''}{selectedInvoice?.folio_number ? `-${selectedInvoice.folio_number}` : ''}</h2>
                            </div>
                        </div>
                        <button type="button" className="invoice-drawer-close" onClick={closeInvoice} aria-label="Cerrar panel">
                            <X size={19} />
                        </button>
                    </header>

                    <div className="invoice-drawer-scroll">
                        {isLoadingInvoice && (
                            <div className="invoice-drawer-loading">
                                <span />
                                Cargando factura...
                            </div>
                        )}
                        {isInvoiceError && (
                            <div className="invoice-drawer-error">No se pudo cargar la información de la factura.</div>
                        )}
                        {selectedInvoice != null && (
                            <div className="invoice-drawer-content">
                                <section className="invoice-drawer-summary">
                                    <div>
                                        <span>Total</span>
                                        <strong>
                                            {convertTotalToLocal(
                                                selectedInvoice.type === 'P'
                                                    ? getInvoiceTotal(selectedInvoice)
                                                    : selectedInvoice.total,
                                            )}
                                        </strong>
                                    </div>
                                    <span className={`invoice-status is-${selectedInvoice.status?.toLowerCase()}`}>
                                        {convertStatusToLocal(selectedInvoice.status)}
                                    </span>
                                </section>

                                {selectedInvoice.id &&
                                    selectedInvoice.status.toLowerCase() === "draft" && (
                                        <section className="invoice-stamp-section">
                                            <button
                                                type="button"
                                                className="invoice-stamp-trigger"
                                                onClick={() => void handleStampDraft()}
                                                disabled={stampingDraft}
                                            >
                                                {stampingDraft
                                                    ? <LoaderCircle size={15} className="ai-spinner" />
                                                    : <FileText size={15} />}
                                                {stampingDraft ? "Timbrando..." : "Confirmar y timbrar borrador"}
                                            </button>
                                            {stampFeedback && (
                                                <p
                                                    className={`invoice-stamp-feedback is-${stampFeedback.kind}`}
                                                    role={stampFeedback.kind === "error" ? "alert" : "status"}
                                                >
                                                    {stampFeedback.message}
                                                </p>
                                            )}
                                        </section>
                                    )}

                                {selectedInvoice.id && !['canceled', 'cancelled'].includes(selectedInvoice.status.toLowerCase()) && (
                                    <section className="invoice-cancel-section">
                                        {!cancelFormOpen ? (
                                            <button
                                                type="button"
                                                className="invoice-cancel-trigger"
                                                onClick={() => {
                                                    setCancelMotive("");
                                                    setSubstitutionId("");
                                                    setCancelError(null);
                                                    setCancelFormOpen(true);
                                                }}
                                            >
                                                {selectedInvoice.status.toLowerCase() === "draft"
                                                    ? <Trash2 size={15} />
                                                    : <Ban size={15} />}
                                                {selectedInvoice.status.toLowerCase() === "draft"
                                                    ? "Eliminar borrador"
                                                    : "Cancelar factura"}
                                            </button>
                                        ) : (
                                            <form className="invoice-cancel-form" onSubmit={handleCancelInvoice}>
                                                <h3>
                                                    {selectedInvoice.status.toLowerCase() === "draft"
                                                        ? "Eliminar borrador"
                                                        : "Cancelar factura"}
                                                </h3>
                                                <p>
                                                    {selectedInvoice.status.toLowerCase() === "draft"
                                                        ? "Esta acción eliminará el borrador y no requiere motivo."
                                                        : "Selecciona el motivo de cancelación. Esta acción no se puede deshacer."}
                                                </p>

                                                {selectedInvoice.status.toLowerCase() !== "draft" && (
                                                    <>
                                                        <label htmlFor="invoice-cancel-motive">Motivo</label>
                                                        <select
                                                            id="invoice-cancel-motive"
                                                            required
                                                            value={cancelMotive}
                                                            onChange={(event) => {
                                                                setCancelMotive(parseCancellationMotive(event.target.value));
                                                                setCancelError(null);
                                                            }}
                                                        >
                                                            <option value="">Selecciona un motivo</option>
                                                            <option value="01">01 · Comprobante emitido con errores con relación</option>
                                                            <option value="02">02 · Comprobante emitido con errores sin relación</option>
                                                            <option value="03">03 · No se llevó a cabo la operación</option>
                                                            <option value="04">04 · Operación nominativa relacionada en factura global</option>
                                                        </select>

                                                        {(cancelMotive === "01" || cancelMotive === "04") && (
                                                            <>
                                                                <label htmlFor="invoice-cancel-substitution">
                                                                    Factura sustituta
                                                                </label>
                                                                <select
                                                                    id="invoice-cancel-substitution"
                                                                    required
                                                                    value={substitutionId}
                                                                    onChange={(event) => {
                                                                        setSubstitutionId(event.target.value);
                                                                        setCancelError(null);
                                                                    }}
                                                                    disabled={substitutionInvoices.length === 0}
                                                                >
                                                                    <option value="">Selecciona una factura</option>
                                                                    {substitutionInvoices.map((invoice) => (
                                                                        <option key={invoice.id} value={invoice.id}>
                                                                            {getInvoiceType(invoice.type)} {invoice.series ?? ""}
                                                                            {invoice.folio_number ? `-${invoice.folio_number}` : ""}
                                                                            {" · "}{invoice.customer.legal_name}
                                                                        </option>
                                                                    ))}
                                                                </select>
                                                                {substitutionInvoices.length === 0 && (
                                                                    <p className="invoice-cancel-error">
                                                                        No hay otras facturas disponibles para seleccionar.
                                                                    </p>
                                                                )}
                                                            </>
                                                        )}
                                                    </>
                                                )}

                                                {cancelError && (
                                                    <p className="invoice-cancel-error" role="alert">
                                                        {cancelError}
                                                    </p>
                                                )}

                                                <div className="invoice-cancel-actions">
                                                    <button
                                                        type="button"
                                                        className="invoice-cancel-secondary"
                                                        onClick={() => {
                                                            setCancelFormOpen(false);
                                                            setCancelError(null);
                                                        }}
                                                        disabled={cancelInvoiceMutation.isPending}
                                                    >
                                                        Volver
                                                    </button>
                                                    <button
                                                        type="submit"
                                                        className="invoice-cancel-confirm"
                                                        disabled={
                                                            cancelInvoiceMutation.isPending ||
                                                            (substitutionRequired && substitutionInvoices.length === 0)
                                                        }
                                                    >
                                                        {cancelInvoiceMutation.isPending && (
                                                            <LoaderCircle size={14} className="ai-spinner" />
                                                        )}
                                                        {cancelInvoiceMutation.isPending
                                                            ? "Procesando..."
                                                            : selectedInvoice.status.toLowerCase() === "draft"
                                                                ? "Confirmar eliminación"
                                                                : "Confirmar cancelación"}
                                                    </button>
                                                </div>
                                            </form>
                                        )}
                                    </section>
                                )}

                                <section className="invoice-drawer-section">
                                    <h3>Información general</h3>
                                    <dl className="invoice-drawer-grid">
                                        <div>
                                            <dt><Hash /> Folio fiscal</dt>
                                            <dd className="invoice-copy-row">
                                                <span>{selectedInvoice.uuid ?? '-'}</span>
                                                <button type="button" onClick={() => copyValue(selectedInvoice.uuid)} aria-label="Copiar folio fiscal">
                                                    {copied ? <span className="invoice-copy-label">Copiado</span> : <Copy size={14} />}
                                                </button>
                                            </dd>
                                        </div>
                                        <div>
                                            <dt><CalendarDays /> Fecha</dt>
                                            <dd>
                                                {selectedInvoiceDate
                                                    ? `${selectedInvoiceDate.label}: ${selectedInvoiceDate.value}`
                                                    : '-'}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt><Building2 /> Emisor</dt>
                                            <dd>
                                                {selectedInvoice.issuer_info?.legal_name ?? '-'}
                                                {selectedInvoice.issuer_info?.tax_id && <small>{selectedInvoice.issuer_info.tax_id}</small>}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt><Building2 /> Receptor</dt>
                                            <dd>
                                                {selectedInvoice.customer?.legal_name ?? '-'}
                                                {selectedInvoice.customer?.tax_id && <small>{selectedInvoice.customer.tax_id}</small>}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt><CreditCard /> Forma de pago</dt>
                                            <dd>{getPaymentForm(selectedInvoice.payment_form)}</dd>
                                        </div>
                                        <div>
                                            <dt><CreditCard /> Método de pago</dt>
                                            <dd>{selectedInvoice.payment_method ?? '-'}</dd>
                                        </div>
                                    </dl>
                                </section>

                                {selectedInvoice.type === 'P' && (
                                    <section className="invoice-drawer-section">
                                        <h3>Facturas relacionadas</h3>
                                        {relatedInvoiceUuids.length === 0 ? (
                                            <p>No se encontraron facturas relacionadas.</p>
                                        ) : relatedInvoiceUuids.map((uuid, index) => {
                                            const relatedInvoiceQuery = relatedInvoiceQueries[index];
                                            const relatedInvoice = relatedInvoiceQuery.data;
                                            const relatedInvoiceDate = relatedInvoice
                                                ? getInvoiceDateDisplay(
                                                      relatedInvoice.date,
                                                      relatedInvoice.created_at,
                                                      relatedInvoice.status,
                                                  )
                                                : undefined;
                                            return (
                                                <dl className="invoice-drawer-grid" key={uuid}>
                                                    <div>
                                                        <dt>UUID de factura</dt>
                                                        <dd>{uuid}</dd>
                                                    </div>
                                                    {relatedInvoiceQuery.isLoading && (
                                                        <div><dt>Detalle</dt><dd>Cargando factura relacionada...</dd></div>
                                                    )}
                                                    {relatedInvoiceQuery.isError && (
                                                        <div><dt>Detalle</dt><dd>No se pudo cargar la factura relacionada.</dd></div>
                                                    )}
                                                    {relatedInvoice && (
                                                        <>
                                                            <div>
                                                                <dt>Serie/Folio</dt>
                                                                <dd>{relatedInvoice.series ?? ''}{relatedInvoice.folio_number ? `-${relatedInvoice.folio_number}` : '-'}</dd>
                                                            </div>
                                                            <div>
                                                                <dt>Fecha</dt>
                                                                <dd>
                                                                    {relatedInvoiceDate
                                                                        ? `${relatedInvoiceDate.label}: ${relatedInvoiceDate.value}`
                                                                        : '-'}
                                                                </dd>
                                                            </div>
                                                            <div>
                                                                <dt>Cliente</dt>
                                                                <dd>{relatedInvoice.customer?.legal_name ?? '-'}</dd>
                                                            </div>
                                                            <div>
                                                                <dt>Total</dt>
                                                                <dd>{convertTotalToLocal(relatedInvoice.total)}</dd>
                                                            </div>
                                                            <div>
                                                                <dt>Estatus</dt>
                                                                <dd>{convertStatusToLocal(relatedInvoice.status)}</dd>
                                                            </div>
                                                        </>
                                                    )}
                                                </dl>
                                            );
                                        })}
                                    </section>
                                )}

                                {Array.isArray(selectedInvoice.items) && selectedInvoice.items.length > 0 && (
                                    <section className="invoice-drawer-section">
                                        <h3>Conceptos</h3>
                                        <div className="invoice-drawer-items">
                                            {selectedInvoice.items.map((item: any, index: number) => (
                                                <article className="invoice-drawer-item" key={`${item.product?.product_key ?? 'item'}-${index}`}>
                                                    <span className="invoice-item-icon"><Package size={16} /></span>
                                                    <div>
                                                        <strong>{item.product?.description ?? `Concepto ${index + 1}`}</strong>
                                                        <small>
                                                            {item.quantity ?? 1} × {item.product?.unit_name ?? 'Unidad'}
                                                            {item.product?.product_key ? ` · ${item.product.product_key}` : ''}
                                                        </small>
                                                    </div>
                                                    <b>{convertTotalToLocal(item.product?.price ?? 0)}</b>
                                                </article>
                                            ))}
                                        </div>
                                    </section>
                                )}

                                {selectedInvoice.verification_url && (
                                    <a
                                        className="invoice-drawer-link"
                                        href={selectedInvoice.verification_url}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        Verificar CFDI en el SAT
                                        <ExternalLink size={15} />
                                    </a>
                                )}

                            </div>
                        )}
                    </div>
                </aside>
            </div>
            <aside className={`invoice-ai-panel ${aiOpen ? "is-open" : ""}`} aria-label="Asistente IA">
                <header className="invoice-ai-panel-header">
                    <div>
                        <span><Sparkles size={15} /></span>
                        <div>
                            <p>Asistente</p>
                            <h2>Northstar AI</h2>
                        </div>
                    </div>
                    <button type="button" onClick={() => setAiOpen(false)} aria-label="Cerrar asistente">
                        <X size={17} />
                    </button>
                </header>
                <div className="invoice-ai-panel-scroll">
                    <AIChat embedded />
                </div>
            </aside>
            </div>
        </main>
    )
}