// src/app/staf/settings/page.tsx
import { RbacRestrictedView } from "@/components/ui/RbacRestrictedView";

export default function StafSettingsPage() {
  return (
    <RbacRestrictedView
      role="STAF"
      blockedModule="settings"
      reason="Konfigurasi profil toko, NPWP, tarif pajak PPN, dan reset database hanya dapat diakses oleh peran Owner dan Admin."
    />
  );
}