import { RbacRestrictedView } from "@/components/ui/RbacRestrictedView";

export default function StafSuppliersPage() {
  return <RbacRestrictedView role="STAF" blockedModule="suppliers" />;
}