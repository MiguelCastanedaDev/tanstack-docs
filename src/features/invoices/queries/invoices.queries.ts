import { useQuery } from "@tanstack/react-query";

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
        queryFn: async () => {
            const response = await fetch(`/api/invoices/${id}`);

            if (!response.ok) {
                throw new Error("Failed to fetch invoice");
            }

            return response.json();
        },
        enabled: !!id,
    });
};