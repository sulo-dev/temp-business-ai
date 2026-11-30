// src/app/owner/users/page.tsx
import { UsersModuleView } from "@/components/users/UsersModuleView";

export default function OwnerUsersPage() {
  return <UsersModuleView routeRole="OWNER" />;
}