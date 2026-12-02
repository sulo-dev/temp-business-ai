// src/app/staf/finance/page.tsx
import { RbacRestrictedView } from "@/components/ui/RbacRestrictedView";

export default function StafFinancePage() {
  return (
    <RbacRestrictedView
      role="STAF"
      blockedModule="finance"
      reason="Laporan arus kas, buku besar keuangan, dan pengelolaan piutang/utang hanya dapat diakses oleh Owner, Admin, dan Manager."
    />
  );
}