import { createFileRoute } from '@tanstack/react-router'
import FacturapiInvoiceTable from '@/features/invoices/components/FacturapiInvoiceTable'

export const Route = createFileRoute('/invoices/')({
  component: RouteComponent,
})

function RouteComponent() {
  return (
    <>
      <FacturapiInvoiceTable />
    </>
  )
}
