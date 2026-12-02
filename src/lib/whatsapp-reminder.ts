// src/lib/whatsapp-reminder.ts
import { formatRupiah, formatShortDate } from "@/lib/format";
import type { ExtendedTransaction } from "@/store/types";
import type { BusinessSettings, MockCustomer } from "@/data/initial-mock-data";

/**
 * Mengubah format nomor telepon lokal Indonesia (mis. 0812-3456-7890 atau +62 812...)
 * menjadi format internasional digit-saja untuk tautan wa.me (mis. 6281234567890).
 */
export function normalizeWhatsAppNumber(phone?: string): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";

  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("8")) {
    return `62${digits}`;
  }
  return digits;
}

/**
 * Membangun tautan WhatsApp pengingat tagihan untuk satu faktur piutang.
 */
export function buildReceivableReminderUrl(params: {
  transaction: ExtendedTransaction;
  customers: MockCustomer[];
  settings: BusinessSettings;
}): string {
  const { transaction, customers, settings } = params;

  const matchedCustomer = customers.find(
    (c) =>
      (transaction.customerId && c.id === transaction.customerId) ||
      c.name.toLowerCase() === transaction.partyName.toLowerCase()
  );

  const phone = normalizeWhatsAppNumber(matchedCustomer?.phone);
  const dueDateLabel = transaction.dueDate
    ? formatShortDate(transaction.dueDate)
    : "-";

  const message = [
    `Halo *${transaction.partyName}*,`,
    `Kami dari *${settings.businessName}* ingin mengingatkan rincian tagihan tempo berikut:`,
    ``,
    `• No. Faktur: *${transaction.refNumber}*`,
    `• Jatuh Tempo: *${dueDateLabel}*`,
    `• Total Tagihan: *${formatRupiah(transaction.grandTotal)}*`,
    ``,
    `Mohon konfirmasi apabila pembayaran telah diproses. Terima kasih.`,
    `— ${settings.businessName}${settings.phone ? ` (${settings.phone})` : ""}`,
  ].join("\n");

  const encoded = encodeURIComponent(message);
  return phone
    ? `https://wa.me/${phone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

/**
 * Membangun tautan WhatsApp rekap seluruh faktur belum lunas milik satu pelanggan.
 * Jika hanya ada 1 faktur aktif, otomatis menggunakan format pesan faktur tunggal.
 */
export function buildCustomerReceivableSummaryUrl(params: {
  customer: MockCustomer;
  unpaidTransactions: ExtendedTransaction[];
  settings: BusinessSettings;
}): string {
  const { customer, unpaidTransactions, settings } = params;

  const activeInvoices = unpaidTransactions.filter(
    (tx) =>
      tx.type === "SALE" &&
      (tx.paymentStatus === "UNPAID" || tx.paymentStatus === "PARTIAL")
  );

  if (activeInvoices.length === 1) {
    return buildReceivableReminderUrl({
      transaction: activeInvoices[0],
      customers: [customer],
      settings,
    });
  }

  const phone = normalizeWhatsAppNumber(customer.phone);
  const totalDue =
    activeInvoices.length > 0
      ? activeInvoices.reduce((sum, tx) => sum + tx.grandTotal, 0)
      : customer.activeReceivableBalance;

  const invoiceLines =
    activeInvoices.length > 0
      ? activeInvoices.map((tx) => {
          const dueLabel = tx.dueDate ? formatShortDate(tx.dueDate) : "-";
          return `• *${tx.refNumber}* (Jatuh Tempo: ${dueLabel}) — ${formatRupiah(tx.grandTotal)}`;
        })
      : [`• Total Saldo Piutang Aktif — ${formatRupiah(totalDue)}`];

  const message = [
    `Halo *${customer.name}*,`,
    `Kami dari *${settings.businessName}* mengirimkan rekap tagihan tempo yang masih aktif (${activeInvoices.length} faktur):`,
    ``,
    ...invoiceLines,
    ``,
    `Total Seluruh Tagihan: *${formatRupiah(totalDue)}*`,
    ``,
    `Mohon konfirmasi apabila pembayaran telah diproses. Terima kasih.`,
    `— ${settings.businessName}${settings.phone ? ` (${settings.phone})` : ""}`,
  ].join("\n");

  const encoded = encodeURIComponent(message);
  return phone
    ? `https://wa.me/${phone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}