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