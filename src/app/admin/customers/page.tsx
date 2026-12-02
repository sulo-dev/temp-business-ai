// src/app/manager/customers/page.tsx
import { CustomersModuleView } from "@/components/customers/CustomersModuleView";

export default function AdminCustomersPage() {
  return <CustomersModuleView routeRole="ADMIN" />;
}