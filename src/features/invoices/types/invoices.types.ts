type FacturapiInvoice = {
    id?: string
    type: string
    customer: {
        legal_name: string
    }
    series?: string
    folio_number?: string | number
    date: string
    created_at?: string
    total: number
    status: string
    payment_method?: string
    payment_status?: string
    received_payment_ids?: string[]
    complements?: {
        data: {
            related_documents: {
                uuid?: string
                amount: number
            }[]
        }[]
    }[]
}

export type FacturapiInvoiceDetails = {
    id?: string
    type: string
    uuid?: string
    series?: string
    folio_number?: string | number
    date?: string
    created_at?: string
    total: number
    status: string
    issuer_info?: {
        legal_name?: string
        tax_id?: string
    }
    customer?: {
        legal_name?: string
        tax_id?: string
    }
    payment_form?: string
    payment_method?: string
    payment_status?: string
    received_payment_ids?: string[]
    verification_url?: string
    items?: {
        product?: {
            product_key?: string
            description?: string
            unit_name?: string
            price?: number
        }
        quantity?: number
    }[]
    complements?: {
        data?: {
            related_documents?: {
                uuid?: string
                amount: number
            }[]
        }[]
    }[]
}

export type FacturapiInvoicesResponse = {
    page: number
    total_pages: number
    total_results: number
    previous_cursor: string | null
    next_cursor: string | null
    totals_are_capped: boolean
    data: FacturapiInvoice[]
}