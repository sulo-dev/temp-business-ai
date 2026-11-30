// src/app/admin/users/page.tsx
import { UsersModuleView } from "@/components/users/UsersModuleView";

export default function AdminUsersPage() {
  return <UsersModuleView routeRole="ADMIN" />;
}