// src/components/customers/CustomersModuleView.tsx
"use client";

import React, { useMemo, useState } from "react";
import {
  Users,
  UserPlus,
  Search,
  Phone,
  MapPin,
  Wallet,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Lock,
  Receipt,
  X,
  CreditCard,
  MessageCircle,
} from "lucide-react";
import { GlassCard, FlameButton } from "@/components/ui";
import { ROLE_METADATA, type UserRole } from "@/lib/rbac";
import {
  useBusinessStore,
  type CashPaymentMethod,
} from "@/store/BusinessStoreProvider";
import { formatRupiah } from "@/lib/format";
import {
  buildCustomerReceivableSummaryUrl,
  buildReceivableReminderUrl,
} from "@/lib/whatsapp-reminder";

type CustomerFilterTab = "ALL" | "WITH_RECEIVABLE" | "CLEAR";

export function CustomersModuleView({ routeRole }: { routeRole: UserRole }) {
  const {
    settings,
    customers,
    transactions,
    addCustomer,
    settleReceivable,
  } = useBusinessStore();

  const roleMeta = ROLE_METADATA[routeRole];

  // Hak akses RBAC
  const canViewReceivables =
    routeRole === "OWNER" || routeRole === "ADMIN" || routeRole === "MANAGER";
  const canSettleReceivables =
    routeRole === "OWNER" || routeRole === "ADMIN";

  // State pencarian, filter, dan modal
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<CustomerFilterTab>("ALL");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(
    null
  );
  const [settlementMethod, setSettlementMethod] =
    useState<CashPaymentMethod>("Transfer Bank");
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  // State form tambah pelanggan baru
  const [formCode, setFormCode] = useState("");
  const [formName, setFormName] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formAddress, setFormAddress] = useState("");

  // Ringkasan KPI Pelanggan & Piutang
  const summaryStats = useMemo(() => {
    const totalCustomers = customers.length;
    const debtors = customers.filter((c) => c.activeReceivableBalance > 0);
    const totalReceivableBalance = debtors.reduce(
      (sum, c) => sum + c.activeReceivableBalance,
      0
    );
    const unpaidInvoicesCount = transactions.filter(
      (tx) =>
        tx.type === "SALE" &&
        (tx.paymentStatus === "UNPAID" || tx.paymentStatus === "PARTIAL")
    ).length;

    return {
      totalCustomers,
      debtorsCount: debtors.length,
      totalReceivableBalance,
      unpaidInvoicesCount,
    };
  }, [customers, transactions]);

  // Filter daftar pelanggan
  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return customers.filter((c) => {
      const matchesQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q);

      if (!matchesQuery) return false;

      if (canViewReceivables && activeTab === "WITH_RECEIVABLE") {
        return c.activeReceivableBalance > 0;
      }
      if (canViewReceivables && activeTab === "CLEAR") {
        return c.activeReceivableBalance <= 0;
      }
      return true;
    });
  }, [customers, searchQuery, activeTab, canViewReceivables]);

  // Data detail pelanggan terpilih untuk modal riwayat & pelunasan
  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId]
  );

  const selectedCustomerTransactions = useMemo(() => {
    if (!selectedCustomer) return [];
    return transactions.filter(
      (tx) =>
        tx.type === "SALE" &&
        (tx.customerId === selectedCustomer.id ||
          tx.partyName.toLowerCase() === selectedCustomer.name.toLowerCase())
    );
  }, [transactions, selectedCustomer]);

  const selectedUnpaidTransactions = useMemo(
    () =>
      selectedCustomerTransactions.filter(
        (tx) => tx.paymentStatus === "UNPAID" || tx.paymentStatus === "PARTIAL"
      ),
    [selectedCustomerTransactions]
  );

  const showToast = (msg: string) => {
    setFeedbackBanner(msg);
    setTimeout(() => {
      setFeedbackBanner((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formPhone.trim() || !formAddress.trim()) return;

    addCustomer({
      code: formCode.trim() || undefined,
      name: formName.trim(),
      phone: formPhone.trim(),
      address: formAddress.trim(),
    });

    showToast(`Pelanggan "${formName.trim()}" berhasil ditambahkan ke direktori.`);
    setFormCode("");
    setFormName("");
    setFormPhone("");
    setFormAddress("");
    setIsAddModalOpen(false);
  };

  const handleSettleInvoice = (transactionId: string, refNumber: string) => {
    if (!canSettleReceivables) return;
    settleReceivable(transactionId, settlementMethod);
    showToast(
      `Faktur ${refNumber} berhasil dilunasi melalui ${settlementMethod} dan masuk ke Kas Pusat.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-sulo-navy/10 bg-white/85 px-3 py-1 text-[11px] font-bold text-sulo-navy">
            <Users className="h-3.5 w-3.5 text-sulo-flame" />
            <span>CRM & Piutang Usaha • {roleMeta.shortTitle}</span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-sulo-navy">
            {canViewReceivables
              ? "Direktori Pelanggan & Piutang (AR)"
              : "Direktori Pelanggan Kasir POS"}
          </h1>
          <p className="mt-1 text-xs text-sulo-navy/65 sm:text-sm">
            {canViewReceivables
              ? "Kelola data kontak mitra pelanggan, pantau tagihan jatuh tempo, dan proses pelunasan piutang."
              : "Kelola data kontak pelanggan untuk mempercepat transaksi di layar kasir POS."}
          </p>
        </div>

        <FlameButton
          type="button"
          variant="primary"
          size="md"
          leftIcon={<UserPlus className="h-4 w-4" />}
          onClick={() => setIsAddModalOpen(true)}
        >
          Tambah Pelanggan
        </FlameButton>
      </div>

      {/* Notifikasi Umpan Balik */}
      {feedbackBanner && (
        <div className="flex items-center justify-between rounded-2xl border border-emerald-500/30 bg-emerald-50/90 px-4 py-3 text-xs font-bold text-emerald-900 shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{feedbackBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="text-emerald-700 hover:text-emerald-950"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Kartu Ringkasan KPI */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <GlassCard variant="card" className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-sulo-navy/65">
              Total Pelanggan Terdaftar
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sulo-navy/10 text-sulo-navy">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular-currency mt-3 text-2xl font-extrabold text-sulo-navy">
            {summaryStats.totalCustomers}{" "}
            <span className="text-xs font-semibold text-sulo-navy/55">Mitra</span>
          </p>
        </GlassCard>

        {canViewReceivables ? (
          <>
            <GlassCard variant="card" aiHighlight className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-sulo-navy/65">
                  Total Piutang Aktif (AR)
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sulo-flame/15 text-sulo-flame">
                  <Wallet className="h-4 w-4" />
                </span>
              </div>
              <p className="tabular-currency mt-3 text-2xl font-extrabold text-sulo-flame">
                {formatRupiah(summaryStats.totalReceivableBalance)}
              </p>
              <p className="mt-1 text-[11px] font-semibold text-sulo-navy/60">
                Dari {summaryStats.debtorsCount} pelanggan memiliki saldo tempo
              </p>
            </GlassCard>

            <GlassCard variant="card" className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-sulo-navy/65">
                  Faktur Tempo Belum Lunas
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sulo-amber/25 text-sulo-navy">
                  <Clock className="h-4 w-4" />
                </span>
              </div>
              <p className="tabular-currency mt-3 text-2xl font-extrabold text-sulo-navy">
                {summaryStats.unpaidInvoicesCount}{" "}
                <span className="text-xs font-semibold text-sulo-navy/55">
                  Faktur
                </span>
              </p>
              <p className="mt-1 text-[11px] font-semibold text-sulo-navy/60">
                {canSettleReceivables
                  ? "Klik detail pelanggan untuk memproses pelunasan"
                  : "Pelunasan kas hanya dapat dieksekusi Owner / Admin"}
              </p>
            </GlassCard>
          </>
        ) : (
          <GlassCard variant="operational" className="p-5 sm:col-span-2">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sulo-navy/10 text-sulo-navy">
                <Lock className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-sulo-navy">
                  Mode Kasir POS Aktif ({roleMeta.shortTitle})
                </p>
                <p className="mt-1 text-xs leading-relaxed text-sulo-navy/70">
                  Informasi saldo piutang tempo dan rekonsiliasi tagihan disembunyikan sesuai kebijakan RBAC. Anda dapat mendaftarkan pelanggan baru agar langsung tersedia saat checkout POS.
                </p>
              </div>
            </div>
          </GlassCard>
        )}
      </div>

      {/* Toolbar Pencarian & Filter */}
      <GlassCard variant="card" className="p-4">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sulo-navy/45" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode pelanggan, nama, nomor telepon, atau alamat..."
              className="w-full rounded-xl border border-sulo-navy/15 bg-white py-2.5 pl-10 pr-4 text-xs font-medium text-sulo-navy placeholder:text-sulo-navy/45 focus:border-sulo-flame focus:outline-none"
            />
          </div>

          {canViewReceivables && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "ALL", label: "Semua Pelanggan" },
                  { id: "WITH_RECEIVABLE", label: "Ada Piutang Tempo" },
                  { id: "CLEAR", label: "Lunas (Rp 0)" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                    activeTab === tab.id
                      ? "bg-sulo-navy text-white shadow-xs"
                      : "border border-sulo-navy/10 bg-white/80 text-sulo-navy/75 hover:border-sulo-flame/40"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Tabel Direktori Pelanggan */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-sulo-navy/10 text-[11px] font-extrabold uppercase tracking-wider text-sulo-navy/55">
                <th className="px-3 py-3">Kode & Pelanggan</th>
                <th className="px-3 py-3">Kontak & Alamat</th>
                <th className="px-3 py-3 text-center">Transaksi</th>
                {canViewReceivables && (
                  <th className="px-3 py-3 text-right">Piutang Aktif</th>
                )}
                <th className="px-3 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sulo-navy/10">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td
                    colSpan={canViewReceivables ? 5 : 4}
                    className="px-4 py-10 text-center text-xs font-semibold text-sulo-navy/55"
                  >
                    Tidak ada data pelanggan yang sesuai dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((customer) => {
                  const customerSales = transactions.filter(
                    (tx) =>
                      tx.type === "SALE" &&
                      (tx.customerId === customer.id ||
                        tx.partyName.toLowerCase() ===
                          customer.name.toLowerCase())
                  );
                  const txCount = customerSales.length;
                  const unpaidCustomerSales = customerSales.filter(
                    (tx) =>
                      tx.paymentStatus === "UNPAID" ||
                      tx.paymentStatus === "PARTIAL"
                  );

                  const hasDebt = customer.activeReceivableBalance > 0;
                  const canSendWaReminder =
                    hasDebt || unpaidCustomerSales.length > 0;

                  return (
                    <tr
                      key={customer.id}
                      className="transition hover:bg-sulo-navy/[0.02]"
                    >
                      <td className="px-3 py-3.5">
                        <span className="rounded bg-sulo-navy/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sulo-navy">
                          {customer.code}
                        </span>
                        <p className="mt-1 font-extrabold text-sulo-navy">
                          {customer.name}
                        </p>
                      </td>

                      <td className="px-3 py-3.5 text-sulo-navy/75">
                        <div className="flex items-center gap-1.5 font-semibold">
                          <Phone className="h-3.5 w-3.5 text-sulo-flame" />
                          <span>{customer.phone}</span>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-sulo-navy/60">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-sulo-navy/45" />
                          <span>{customer.address}</span>
                        </div>
                      </td>

                      <td className="px-3 py-3.5 text-center">
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-bold text-sulo-navy">
                          <Receipt className="h-3 w-3 text-sulo-navy/60" />
                          {txCount}x
                        </span>
                      </td>

                      {canViewReceivables && (
                        <td className="tabular-currency px-3 py-3.5 text-right">
                          {hasDebt ? (
                            <span className="inline-flex items-center rounded-lg bg-sulo-flame/15 px-2.5 py-1 font-extrabold text-sulo-flame">
                              {formatRupiah(customer.activeReceivableBalance)}
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-lg bg-emerald-500/15 px-2.5 py-1 font-bold text-emerald-800">
                              Lunas (Rp 0)
                            </span>
                          )}
                        </td>
                      )}

                      <td className="px-3 py-3.5 text-right">
                        {canViewReceivables ? (
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            {canSendWaReminder && (
                              <a
                                href={buildCustomerReceivableSummaryUrl({
                                  customer,
                                  unpaidTransactions: unpaidCustomerSales,
                                  settings,
                                })}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={
                                  unpaidCustomerSales.length > 1
                                    ? `Kirim rekap ${unpaidCustomerSales.length} faktur tempo ke WhatsApp ${customer.name}`
                                    : `Kirim pengingat tagihan ke WhatsApp ${customer.name}`
                                }
                                className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                <span>
                                  Tagih WA
                                  {unpaidCustomerSales.length > 1
                                    ? ` (${unpaidCustomerSales.length})`
                                    : ""}
                                </span>
                              </a>
                            )}

                            <button
                              type="button"
                              onClick={() => setSelectedCustomerId(customer.id)}
                              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                                hasDebt && canSettleReceivables
                                  ? "bg-gradient-to-r from-sulo-flame to-sulo-tangerine text-white shadow-xs hover:opacity-95"
                                  : "border border-sulo-navy/15 bg-white text-sulo-navy hover:border-sulo-flame/40 hover:text-sulo-flame"
                              }`}
                            >
                              {hasDebt && canSettleReceivables
                                ? "Kelola & Lunasi"
                                : "Detail Piutang"}
                            </button>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Siap POS
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* Modal Tambah Pelanggan Baru */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sulo-navy/45 p-4 backdrop-blur-xs">
          <GlassCard variant="card" className="w-full max-w-md p-6">
            <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-sulo-flame to-sulo-amber text-white">
                  <UserPlus className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-sulo-navy">
                    Tambah Pelanggan Baru
                  </h2>
                  <p className="text-[11px] text-sulo-navy/60">
                    Langsung tersedia di Kasir POS & Faktur Tempo
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="rounded-lg p-1 text-sulo-navy/50 hover:bg-sulo-navy/10 hover:text-sulo-navy"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomer} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-sulo-navy">
                  Kode Pelanggan (Opsional)
                </label>
                <input
                  type="text"
                  value={formCode}
                  onChange={(e) => setFormCode(e.target.value)}
                  placeholder="Otomatis jika dikosongkan (mis. CST-105)"
                  className="mt-1 w-full rounded-xl border border-sulo-navy/15 bg-white px-3.5 py-2.5 font-mono text-xs text-sulo-navy focus:border-sulo-flame focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-sulo-navy">
                  Nama Lengkap / Perusahaan *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Contoh: Toko Sumber Rejeki / Andi Pratama"
                  className="mt-1 w-full rounded-xl border border-sulo-navy/15 bg-white px-3.5 py-2.5 text-xs text-sulo-navy focus:border-sulo-flame focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-sulo-navy">
                  Nomor Telepon / WhatsApp *
                </label>
                <input
                  type="text"
                  required
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  placeholder="Contoh: 0812-3456-7890"
                  className="mt-1 w-full rounded-xl border border-sulo-navy/15 bg-white px-3.5 py-2.5 text-xs text-sulo-navy focus:border-sulo-flame focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-sulo-navy">
                  Alamat Lengkap *
                </label>
                <textarea
                  rows={2}
                  required
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  placeholder="Masukkan alamat pengiriman atau domisili pelanggan..."
                  className="mt-1 w-full rounded-xl border border-sulo-navy/15 bg-white px-3.5 py-2 text-xs text-sulo-navy focus:border-sulo-flame focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <FlameButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setIsAddModalOpen(false)}
                >
                  Batal
                </FlameButton>
                <FlameButton type="submit" variant="primary" size="sm">
                  Simpan Pelanggan
                </FlameButton>
              </div>
            </form>
          </GlassCard>
        </div>
      )}

      {/* Modal Detail Pelanggan & Pelunasan Piutang (Owner / Admin / Manager) */}
      {selectedCustomer && canViewReceivables && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sulo-navy/45 p-4 backdrop-blur-xs">
          <GlassCard variant="card" className="w-full max-w-2xl p-6">
            <div className="flex items-start justify-between border-b border-sulo-navy/10 pb-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-sulo-navy px-2 py-0.5 font-mono text-[10px] font-bold text-sulo-amber">
                    {selectedCustomer.code}
                  </span>
                  <h2 className="text-base font-extrabold text-sulo-navy">
                    {selectedCustomer.name}
                  </h2>
                </div>
                <p className="mt-1 text-xs text-sulo-navy/65">
                  {selectedCustomer.phone} • {selectedCustomer.address}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedCustomerId(null)}
                className="rounded-lg p-1 text-sulo-navy/50 hover:bg-sulo-navy/10 hover:text-sulo-navy"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Ringkasan Saldo & Pilihan Metode Pelunasan */}
            <div className="mt-4 flex flex-col justify-between gap-3 rounded-2xl border border-sulo-navy/10 bg-white/85 p-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-sulo-navy/55">
                  Total Sisa Piutang Pelanggan
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2.5">
                  <p className="tabular-currency text-xl font-extrabold text-sulo-flame">
                    {formatRupiah(selectedCustomer.activeReceivableBalance)}
                  </p>
                  {selectedUnpaidTransactions.length > 1 && (
                    <a
                      href={buildCustomerReceivableSummaryUrl({
                        customer: selectedCustomer,
                        unpaidTransactions: selectedUnpaidTransactions,
                        settings,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 transition hover:bg-emerald-100"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>
                        Rekap Semua WA ({selectedUnpaidTransactions.length})
                      </span>
                    </a>
                  )}
                </div>
              </div>

              {canSettleReceivables ? (
                <div className="flex items-center gap-2 text-xs">
                  <CreditCard className="h-4 w-4 text-sulo-navy/60" />
                  <span className="font-bold text-sulo-navy">Metode Terima:</span>
                  <select
                    value={settlementMethod}
                    onChange={(e) =>
                      setSettlementMethod(e.target.value as CashPaymentMethod)
                    }
                    className="rounded-xl border border-sulo-navy/15 bg-white px-3 py-1.5 font-bold text-sulo-navy focus:border-sulo-flame focus:outline-none"
                  >
                    <option value="Transfer Bank">Transfer Bank</option>
                    <option value="Tunai">Tunai</option>
                    <option value="QRIS">QRIS</option>
                  </select>
                </div>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-sulo-amber/25 px-3 py-1.5 text-[11px] font-bold text-sulo-navy">
                  <Lock className="h-3.5 w-3.5" />
                  Mode Pantau ({routeRole}): Pelunasan oleh Owner / Admin
                </span>
              )}
            </div>

            {/* Daftar Faktur Penjualan Pelanggan */}
            <div className="mt-4 max-h-64 space-y-2.5 overflow-y-auto pr-1 text-xs">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-sulo-navy/55">
                Riwayat Faktur Penjualan ({selectedCustomerTransactions.length})
              </p>

              {selectedCustomerTransactions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-sulo-navy/15 p-6 text-center text-sulo-navy/55">
                  Belum ada catatan faktur penjualan untuk pelanggan ini.
                </div>
              ) : (
                selectedCustomerTransactions.map((tx) => {
                  const isUnpaid =
                    tx.paymentStatus === "UNPAID" ||
                    tx.paymentStatus === "PARTIAL";
                  return (
                    <div
                      key={tx.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-sulo-navy/10 bg-white/90 p-3.5 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-extrabold text-sulo-navy">
                            {tx.refNumber}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-extrabold ${
                              isUnpaid
                                ? "bg-sulo-flame/15 text-sulo-flame"
                                : tx.paymentStatus === "VOID"
                                ? "bg-slate-200 text-slate-600"
                                : "bg-emerald-500/15 text-emerald-800"
                            }`}
                          >
                            {tx.paymentStatus}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-sulo-navy/65">
                          {tx.title} • Jatuh Tempo: {tx.dueDate || "-"}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                        <span className="tabular-currency font-extrabold text-sulo-navy">
                          {formatRupiah(tx.grandTotal)}
                        </span>

                        {isUnpaid && (
                          <a
                            href={buildReceivableReminderUrl({
                              transaction: tx,
                              customers,
                              settings,
                            })}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`Kirim pengingat tagihan ${tx.refNumber} ke WhatsApp ${selectedCustomer.name}`}
                            className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 transition hover:bg-emerald-100"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>Tagih WA</span>
                          </a>
                        )}

                        {isUnpaid && canSettleReceivables && (
                          <FlameButton
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={() =>
                              handleSettleInvoice(tx.id, tx.refNumber)
                            }
                          >
                            Lunasi Faktur
                          </FlameButton>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
}