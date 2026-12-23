import { useInvoicesQuery } from "../queries/invoices.queries";
import type { FacturapiInvoicesResponse } from "../types/invoices.types";
import { ChevronRight } from "lucide-react"

function convertDateToLocal(dateString: string): string {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return '-';

    return new Intl.DateTimeFormat('es-MX', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).format(date);
}

function convertStatusToLocal(status: string): string {
    switch (status) {
        case 'pending':
            return 'Pendiente';
        case 'valid':
            return 'Válida';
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

function getInvoiceTotal(invoice: any): number {
    const paymentAmounts = invoice.complements
        ?.flatMap((complement: any) => complement.data ?? [])
        .flatMap((payment: any) => payment.related_documents ?? [])
        .reduce((total: number, document: any) => total + document.amount, 0);

    return paymentAmounts && paymentAmounts > 0
        ? paymentAmounts
        : invoice.total;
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

export default function FacturapiInvoicesTable() {
    const { data: invoices, isLoading, isError } = useInvoicesQuery()
    const invoicesResponse = invoices as FacturapiInvoicesResponse

    if (isLoading) {
        return (
            <main className="invoice-table-page">
                <div className="invoice-table-state">Cargando facturas...</div>
            </main>
        )
    }

    if (isError) {
        return (
            <main className="invoice-table-page">
                <div className="invoice-table-state is-error">Error al obtener las facturas</div>
            </main>
        )
    }

    return (
        <main className="invoice-table-page">
            <section className="invoice-table-card" aria-label="Facturas">
                <header className="invoice-table-header">
                    <div>
                        <p>Facturación</p>
                        <h1>Facturas</h1>
                    </div>
                    <span className="invoice-table-count">{invoicesResponse.data.length}</span>
                </header>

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
                                </tr>
                            </thead>
                            <tbody>
                                {invoicesResponse.data.map((invoice, index) => {
                                    return (
                                        <tr key={invoice.id || `invoice-${index}`}>

                                            <td className="invoice-type">{invoice.type}</td>
                                            <td className="invoice-customer">{invoice.customer.legal_name}</td>
                                            <td className="invoice-folio">{getInvoiceType(invoice.type)} {invoice.series}{invoice.folio_number}</td>
                                            <td className="invoice-date">{convertDateToLocal(invoice.date)}</td>
                                            <td className="invoice-total">
                                                {convertTotalToLocal(getInvoiceTotal(invoice))}
                                            </td>                                            <td className="invoice-status">
                                                <span className={`invoice-status is-${invoice.status.toLowerCase()}`}>
                                                    {convertStatusToLocal(invoice.status)}
                                                </span>
                                            </td>

                                            <td className="invoice-view">
                                                <ChevronRight size={20} />
                                            </td>

                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </main>
    )
}