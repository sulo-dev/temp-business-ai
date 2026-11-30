// src/app/owner/customers/page.tsx
import { CustomersModuleView } from "@/components/customers/CustomersModuleView";

export default function OwnerCustomersPage() {
  return <CustomersModuleView routeRole="OWNER" />;
}