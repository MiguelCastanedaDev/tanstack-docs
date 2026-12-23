import { useQueries, useQuery } from "@tanstack/react-query";
import type { FacturapiInvoiceDetails } from "../types/invoices.types";

async function fetchInvoiceById(id: string): Promise<FacturapiInvoiceDetails> {
    const response = await fetch(`/api/invoices/${encodeURIComponent(id)}`);
    if (!response.ok) {
        throw new Error("Failed to fetch invoice");
    }
    return response.json() as Promise<FacturapiInvoiceDetails>;
}

export const useInvoicesQuery = () => {
    return useQuery({
        queryKey: ["invoices"],
        queryFn: async () => {
            const response = await fetch("/api/invoices");
            if (!response.ok) {
                throw new Error("Failed to fetch invoices");
            }
            return response.json();
        },
    })
}

export const useInvoiceByIdQuery = (id: string) => {
    return useQuery({
        queryKey: ["invoice", id],
        queryFn: () => fetchInvoiceById(id),
        enabled: !!id,
    });
};

export const useRelatedInvoicesQueries = (invoiceUuids: string[]) => {
    return useQueries({
        queries: invoiceUuids.map((uuid) => ({
            queryKey: ["invoice", uuid],
            queryFn: () => fetchInvoiceById(uuid),
        })),
    });
};