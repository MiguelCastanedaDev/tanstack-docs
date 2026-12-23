type FacturapiInvoice = {
    id?: string
    type: string
    customer: {
        legal_name: string
    }
    series?: string
    folio_number?: string | number
    date: string
    total: number
    status: string
    complements?: {
        data: {
            related_documents: {
                amount: number
            }[]
        }
    }[]
}

export type FacturapiInvoicesResponse = {
    data: FacturapiInvoice[]
}