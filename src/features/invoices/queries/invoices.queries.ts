import {
    useMutation,
    useQueries,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";
import type {
    FacturapiInvoiceDetails,
    FacturapiInvoicesResponse,
} from "../types/invoices.types";

export type InvoiceCancellationMotive = "01" | "02" | "03" | "04";

type CancelInvoiceInput = {
    invoiceId: string;
    motive?: InvoiceCancellationMotive;
    substitution?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function fetchInvoiceById(id: string): Promise<FacturapiInvoiceDetails> {
    const response = await fetch(`/api/invoices/${encodeURIComponent(id)}`);
    if (!response.ok) {
        throw new Error("Failed to fetch invoice");
    }
    return response.json() as Promise<FacturapiInvoiceDetails>;
}

export const useInvoicesQuery = (page: number) => {
    return useQuery({
        queryKey: ["invoices", page],
        queryFn: async () => {
            const query = new URLSearchParams();
            query.set("page", String(page));

            const queryString = query.toString();
            const response = await fetch(
                `/api/invoices${queryString ? `?${queryString}` : ""}`,
            );
            if (!response.ok) {
                throw new Error("Failed to fetch invoices");
            }
            return response.json() as Promise<FacturapiInvoicesResponse>;
        },
    });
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

export const useCancelInvoiceMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ invoiceId, motive, substitution }: CancelInvoiceInput) => {
            const query = new URLSearchParams();
            if (motive) query.set("motive", motive);
            if (substitution) query.set("substitution", substitution);

            const queryString = query.toString();
            const response = await fetch(
                `/api/invoices/${encodeURIComponent(invoiceId)}${queryString ? `?${queryString}` : ""}`,
                { method: "DELETE" },
            );
            const body = await response.text();

            if (!response.ok) {
                let message = body;
                try {
                    const errorBody: unknown = JSON.parse(body);
                    if (isRecord(errorBody)) {
                        if (typeof errorBody.error === "string") message = errorBody.error;
                        else if (typeof errorBody.message === "string") message = errorBody.message;
                    }
                } catch {
                    message = body;
                }

                throw new Error(
                    message || `No se pudo cancelar la factura (HTTP ${response.status}).`,
                );
            }
        },
        onSuccess: async (_result, { invoiceId }) => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["invoices"] }),
                queryClient.invalidateQueries({ queryKey: ["invoice", invoiceId] }),
            ]);
        },
    });
};