// src/components/finance/WhatsAppReminderButton.tsx
"use client";

import React from "react";
import { MessageCircle } from "lucide-react";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import { buildReceivableReminderUrl } from "@/lib/whatsapp-reminder";
import type { ExtendedTransaction } from "@/store/types";

interface WhatsAppReminderButtonProps {
  transaction: ExtendedTransaction;
  label?: string;
}

export function WhatsAppReminderButton({
  transaction,
  label = "Tagih WA",
}: WhatsAppReminderButtonProps) {
  const { customers, settings } = useBusinessStore();

  if (
    transaction.type !== "SALE" ||
    (transaction.paymentStatus !== "UNPAID" &&
      transaction.paymentStatus !== "PARTIAL")
  ) {
    return null;
  }

  const href = buildReceivableReminderUrl({
    transaction,
    customers,
    settings,
  });

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={`Kirim pengingat tagihan ${transaction.refNumber} ke WhatsApp ${transaction.partyName}`}
      className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 transition hover:bg-emerald-100"
    >
      <MessageCircle className="h-3 w-3" />
      <span>{label}</span>
    </a>
  );
}