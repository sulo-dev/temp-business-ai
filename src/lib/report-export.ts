// src/lib/report-export.ts
import { formatRupiah, formatShortDate } from "@/lib/format";
import type {
  BusinessSettings,
  MockCustomer,
  MockProduct,
  MockSupplier,
  MockUser,
} from "@/data/initial-mock-data";
import type { ExtendedTransaction, KpiSummary } from "@/store/types";

export type ExportReportType =
  | "PROFIT_LOSS"
  | "CASHFLOW_LEDGER"
  | "INVENTORY_VALUATION"
  | "AR_AP_AGING";

export interface ReportExportPayload {
  reportType: ExportReportType;
  settings: BusinessSettings;
  activeUser: MockUser;
  kpiSummary: KpiSummary;
  transactions: ExtendedTransaction[];
  products: MockProduct[];
  customers: MockCustomer[];
  suppliers: MockSupplier[];
  startDate?: string;
  endDate?: string;
}

export const REPORT_TYPE_METADATA: Record<
  ExportReportType,
  { title: string; subtitle: string; filePrefix: string }
> = {
  PROFIT_LOSS: {
    title: "Laporan Laba Rugi (Basis Akrual)",
    subtitle:
      "Ikhtisar pendapatan bersih, Harga Pokok Penjualan (WAC), laba kotor, rincian beban operasional, dan laba bersih.",
    filePrefix: "Laporan-Laba-Rugi",
  },
  CASHFLOW_LEDGER: {
    title: "Buku Besar Arus Kas & Mutasi Transaksi",
    subtitle:
      "Catatan kronologis seluruh transaksi penjualan, pembelian stok, kas masuk, dan pengeluaran operasional.",
    filePrefix: "Buku-Besar-Keuangan",
  },
  INVENTORY_VALUATION: {
    title: "Laporan Stok & Valuasi Persediaan (WAC)",
    subtitle:
      "Posisi stok fisik aktif, status batas minimum, HPP rata-rata tertimbang (WAC), dan nilai aset persediaan.",
    filePrefix: "Laporan-Valuasi-Stok",
  },
  AR_AP_AGING: {
    title: "Laporan Piutang Usaha (AR) & Utang Pemasok (AP)",
    subtitle:
      "Rekapitulasi saldo tagihan tempo pelanggan yang belum lunas serta kewajiban pembayaran ke pemasok.",
    filePrefix: "Laporan-Piutang-Utang",
  },
};

function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r;]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

function escapeHtml(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function filterTransactionsByPeriod(
  transactions: ExtendedTransaction[],
  startDate?: string,
  endDate?: string
): ExtendedTransaction[] {
  return transactions.filter((tx) => {
    if (startDate && tx.date < startDate) return false;
    if (endDate && tx.date > endDate) return false;
    return true;
  });
}

function buildPeriodLabel(startDate?: string, endDate?: string): string {
  if (startDate && endDate) {
    return `${formatShortDate(startDate)} s.d. ${formatShortDate(endDate)}`;
  }
  if (startDate) {
    return `Mulai ${formatShortDate(startDate)}`;
  }
  if (endDate) {
    return `Sampai dengan ${formatShortDate(endDate)}`;
  }
  return "Semua Periode Berjalan";
}

function getTodayStamp(): string {
  return new Date().toISOString().split("T")[0];
}

/**
 * Mengekspor laporan terpilih ke file Excel (.csv) dengan UTF-8 BOM
 * agar angka dan karakter Indonesia terbuka sempurna di Microsoft Excel.
 */
export function exportReportToCsv(payload: ReportExportPayload): {
  filename: string;
} {
  const {
    reportType,
    settings,
    activeUser,
    kpiSummary,
    transactions,
    products,
    customers,
    suppliers,
    startDate,
    endDate,
  } = payload;

  const meta = REPORT_TYPE_METADATA[reportType];
  const periodLabel = buildPeriodLabel(startDate, endDate);
  const filteredTx = filterTransactionsByPeriod(
    transactions,
    startDate,
    endDate
  );

  const rows: (string | number)[][] = [
    [settings.businessName.toUpperCase()],
    [meta.title],
    [`Periode: ${periodLabel} | Dicetak: ${getTodayStamp()} oleh ${activeUser.fullName}`],
    [],
  ];

  if (reportType === "PROFIT_LOSS") {
    const grossProfit = kpiSummary.totalRevenue - kpiSummary.totalCogs;
    const grossMarginPct =
      kpiSummary.totalRevenue > 0
        ? ((grossProfit / kpiSummary.totalRevenue) * 100).toFixed(2)
        : "0.00";
    const netMarginPct =
      kpiSummary.totalRevenue > 0
        ? ((kpiSummary.netProfit / kpiSummary.totalRevenue) * 100).toFixed(2)
        : "0.00";

    // Kelompokkan beban operasional per kategori dari transaksi aktif
    const expenseByCategory = new Map<string, number>();
    for (const tx of filteredTx) {
      if (tx.paymentStatus === "VOID" || tx.type !== "EXPENSE") continue;
      expenseByCategory.set(
        tx.category,
        (expenseByCategory.get(tx.category) ?? 0) + tx.netAmount
      );
    }

    rows.push(["Komponen Laporan Laba Rugi", "Keterangan", "Nominal (Rp)"]);
    rows.push([
      "Pendapatan Penjualan Bersih",
      "Akumulasi penjualan sebelum pajak",
      kpiSummary.totalRevenue,
    ]);
    rows.push([
      "Harga Pokok Penjualan (HPP WAC)",
      "Beban pokok barang terjual",
      -kpiSummary.totalCogs,
    ]);
    rows.push([
      "LABA KOTOR (GROSS PROFIT)",
      `Margin Kotor ${grossMarginPct}%`,
      grossProfit,
    ]);
    rows.push([]);
    rows.push(["Rincian Beban Operasional (OPEX)", "Kategori Akun", "Nominal (Rp)"]);

    if (expenseByCategory.size === 0) {
      rows.push([
        "Beban Operasional Periode Berjalan",
        "Operasional Umum",
        -kpiSummary.operatingExpenses,
      ]);
    } else {
      for (const [cat, val] of expenseByCategory.entries()) {
        rows.push([`Beban ${cat}`, cat, -val]);
      }
      rows.push([
        "Total Beban Operasional Akumulatif",
        "Termasuk baseline periode",
        -kpiSummary.operatingExpenses,
      ]);
    }

    rows.push([]);
    rows.push([
      "LABA BERSIH AKRUAL (NET PROFIT)",
      `Margin Bersih ${netMarginPct}%`,
      kpiSummary.netProfit,
    ]);
  } else if (reportType === "CASHFLOW_LEDGER") {
    rows.push([
      "No. Referensi",
      "Tanggal",
      "Jenis",
      "Kategori",
      "Keterangan",
      "Pihak Terkait",
      "Status Pembayaran",
      "Metode",
      "Arus Masuk (Rp)",
      "Arus Keluar (Rp)",
    ]);

    let totalInflow = 0;
    let totalOutflow = 0;

    for (const tx of filteredTx) {
      const isVoid = tx.paymentStatus === "VOID";
      const isInflow = tx.type === "SALE" || tx.type === "INCOME";
      const inflowVal = !isVoid && isInflow ? tx.grandTotal : 0;
      const outflowVal = !isVoid && !isInflow ? tx.grandTotal : 0;

      totalInflow += inflowVal;
      totalOutflow += outflowVal;

      rows.push([
        tx.refNumber,
        tx.date,
        tx.type,
        tx.category,
        tx.title,
        tx.partyName,
        tx.paymentStatus,
        tx.paymentMethod,
        inflowVal,
        outflowVal,
      ]);
    }

    rows.push([]);
    rows.push([
      "TOTAL MUTASI AKTIF",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      totalInflow,
      totalOutflow,
    ]);
    rows.push([
      "SALDO KAS TERPUSAT AKTUAL",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      kpiSummary.centralCashBalance,
      "",
    ]);
  } else if (reportType === "INVENTORY_VALUATION") {
    rows.push([
      "SKU",
      "Nama Produk",
      "Kategori",
      "Satuan",
      "Stok Fisik",
      "Stok Minimum",
      "Status Stok",
      "Harga Jual (Rp)",
      "HPP WAC Aktif (Rp)",
      "Total Nilai Aset WAC (Rp)",
    ]);

    let totalUnits = 0;
    let totalAssetValue = 0;

    const activeProducts = products.filter((p) => p.status === "ACTIVE");
    for (const p of activeProducts) {
      const stockStatus =
        p.currentStock <= 0
          ? "HABIS"
          : p.currentStock <= p.minStock
          ? "MENIPIS"
          : "AMAN";
      const assetValue = p.currentStock * p.activeWacHpp;
      totalUnits += p.currentStock;
      totalAssetValue += assetValue;

      rows.push([
        p.sku,
        p.name,
        p.category,
        p.unit,
        p.currentStock,
        p.minStock,
        stockStatus,
        p.sellingPrice,
        p.activeWacHpp,
        assetValue,
      ]);
    }

    rows.push([]);
    rows.push([
      "TOTAL VALUASI PERSEDIAAN",
      `${activeProducts.length} SKU Aktif`,
      "",
      "",
      totalUnits,
      "",
      "",
      "",
      "",
      totalAssetValue,
    ]);
  } else if (reportType === "AR_AP_AGING") {
    rows.push(["BAGIAN A: PIUTANG PELANGGAN TEMPO (ACCOUNTS RECEIVABLE)"]);
    rows.push([
      "No. Faktur",
      "Tanggal Transaksi",
      "Jatuh Tempo",
      "Nama Pelanggan",
      "Status",
      "Sisa Tagihan (Rp)",
    ]);

    const unpaidSales = filteredTx.filter(
      (tx) =>
        tx.type === "SALE" &&
        (tx.paymentStatus === "UNPAID" || tx.paymentStatus === "PARTIAL")
    );

    let totalAr = 0;
    for (const tx of unpaidSales) {
      totalAr += tx.grandTotal;
      rows.push([
        tx.refNumber,
        tx.date,
        tx.dueDate || "-",
        tx.partyName,
        tx.paymentStatus,
        tx.grandTotal,
      ]);
    }
    const customerBalanceSum = customers.reduce(
      (sum, c) => sum + c.activeReceivableBalance,
      0
    );
    rows.push([
      "Total Faktur Piutang Aktif",
      "",
      "",
      "",
      "",
      totalAr || customerBalanceSum,
    ]);

    rows.push([]);
    rows.push(["BAGIAN B: UTANG PEMBELIAN PEMASOK (ACCOUNTS PAYABLE)"]);
    rows.push([
      "No. PO / Referensi",
      "Tanggal Transaksi",
      "Jatuh Tempo",
      "Nama Pemasok",
      "Status",
      "Sisa Kewajiban (Rp)",
    ]);

    const unpaidPurchases = filteredTx.filter(
      (tx) =>
        tx.type === "PURCHASE" &&
        (tx.paymentStatus === "UNPAID" || tx.paymentStatus === "PARTIAL")
    );

    let totalAp = 0;
    for (const tx of unpaidPurchases) {
      totalAp += tx.grandTotal;
      rows.push([
        tx.refNumber,
        tx.date,
        tx.dueDate || "-",
        tx.partyName,
        tx.paymentStatus,
        tx.grandTotal,
      ]);
    }
    const supplierBalanceSum = suppliers.reduce(
      (sum, s) => sum + s.activePayableBalance,
      0
    );
    rows.push([
      "Total Utang Pemasok Aktif",
      "",
      "",
      "",
      "",
      totalAp || supplierBalanceSum,
    ]);
  }

  const csvContent =
    "\uFEFF" +
    rows.map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");

  const filename = `${meta.filePrefix}-${getTodayStamp()}.csv`;
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return { filename };
}

/**
 * Membangun dokumen HTML A4 formal siap cetak / Save as PDF.
 */
function buildPrintableHtmlDocument(payload: ReportExportPayload): string {
  const {
    reportType,
    settings,
    activeUser,
    kpiSummary,
    transactions,
    products,
    customers,
    suppliers,
    startDate,
    endDate,
  } = payload;

  const meta = REPORT_TYPE_METADATA[reportType];
  const periodLabel = buildPeriodLabel(startDate, endDate);
  const filteredTx = filterTransactionsByPeriod(
    transactions,
    startDate,
    endDate
  );

  let bodySectionHtml = "";

  if (reportType === "PROFIT_LOSS") {
    const grossProfit = kpiSummary.totalRevenue - kpiSummary.totalCogs;
    const grossMargin =
      kpiSummary.totalRevenue > 0
        ? ((grossProfit / kpiSummary.totalRevenue) * 100).toFixed(1)
        : "0.0";
    const netMargin =
      kpiSummary.totalRevenue > 0
        ? ((kpiSummary.netProfit / kpiSummary.totalRevenue) * 100).toFixed(1)
        : "0.0";

    const expenseByCategory = new Map<string, number>();
    for (const tx of filteredTx) {
      if (tx.paymentStatus === "VOID" || tx.type !== "EXPENSE") continue;
      expenseByCategory.set(
        tx.category,
        (expenseByCategory.get(tx.category) ?? 0) + tx.netAmount
      );
    }

    const opexDetailRows =
      expenseByCategory.size > 0
        ? Array.from(expenseByCategory.entries())
            .map(
              ([cat, val]) => `
            <tr>
              <td style="padding-left: 24px;">Beban ${escapeHtml(cat)}</td>
              <td>${escapeHtml(cat)}</td>
              <td class="num neg">-${escapeHtml(formatRupiah(val))}</td>
            </tr>`
            )
            .join("")
        : "";

    bodySectionHtml = `
      <div class="kpi-grid">
        <div class="kpi-box">
          <div class="kpi-label">Pendapatan Bersih</div>
          <div class="kpi-val">${escapeHtml(formatRupiah(kpiSummary.totalRevenue))}</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">Laba Kotor (${grossMargin}%)</div>
          <div class="kpi-val">${escapeHtml(formatRupiah(grossProfit))}</div>
        </div>
        <div class="kpi-box highlight">
          <div class="kpi-label">Laba Bersih Akrual (${netMargin}%)</div>
          <div class="kpi-val">${escapeHtml(formatRupiah(kpiSummary.netProfit))}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Komponen Laba Rugi</th>
            <th>Keterangan Akun</th>
            <th class="num">Nominal (IDR)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Pendapatan Penjualan Bersih</strong></td>
            <td>Penjualan non-void sebelum pajak</td>
            <td class="num pos">${escapeHtml(formatRupiah(kpiSummary.totalRevenue))}</td>
          </tr>
          <tr>
            <td><strong>Harga Pokok Penjualan (HPP WAC)</strong></td>
            <td>Nilai pokok persediaan terjual</td>
            <td class="num neg">-${escapeHtml(formatRupiah(kpiSummary.totalCogs))}</td>
          </tr>
          <tr class="subtotal-row">
            <td>Laba Kotor (Gross Profit)</td>
            <td>Margin Kotor ${grossMargin}%</td>
            <td class="num">${escapeHtml(formatRupiah(grossProfit))}</td>
          </tr>
          ${opexDetailRows}
          <tr>
            <td><strong>Total Beban Operasional (OPEX)</strong></td>
            <td>Akumulasi biaya operasional periode berjalan</td>
            <td class="num neg">-${escapeHtml(formatRupiah(kpiSummary.operatingExpenses))}</td>
          </tr>
          <tr class="grand-total-row">
            <td>LABA BERSIH AKRUAL (NET PROFIT)</td>
            <td>Margin Bersih ${netMargin}%</td>
            <td class="num">${escapeHtml(formatRupiah(kpiSummary.netProfit))}</td>
          </tr>
        </tbody>
      </table>
    `;
  } else if (reportType === "CASHFLOW_LEDGER") {
    let totalInflow = 0;
    let totalOutflow = 0;

    const txRows = filteredTx
      .map((tx) => {
        const isVoid = tx.paymentStatus === "VOID";
        const isInflow = tx.type === "SALE" || tx.type === "INCOME";
        if (!isVoid) {
          if (isInflow) totalInflow += tx.grandTotal;
          else totalOutflow += tx.grandTotal;
        }

        return `
          <tr class="${isVoid ? "muted-row" : ""}">
            <td class="mono">${escapeHtml(tx.refNumber)}</td>
            <td>${escapeHtml(formatShortDate(tx.date))}</td>
            <td><strong>${escapeHtml(tx.category)}</strong><br/><span class="sub">${escapeHtml(tx.title)}</span></td>
            <td>${escapeHtml(tx.partyName)}</td>
            <td>${escapeHtml(isVoid ? "VOID" : `${tx.paymentStatus} (${tx.paymentMethod})`)}</td>
            <td class="num ${isInflow ? "pos" : "neg"}">
              ${isInflow ? "+" : "-"}${escapeHtml(formatRupiah(tx.grandTotal))}
            </td>
          </tr>
        `;
      })
      .join("");

    bodySectionHtml = `
      <div class="kpi-grid">
        <div class="kpi-box">
          <div class="kpi-label">Total Arus Masuk Aktif</div>
          <div class="kpi-val pos">+${escapeHtml(formatRupiah(totalInflow))}</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">Total Arus Keluar Aktif</div>
          <div class="kpi-val neg">-${escapeHtml(formatRupiah(totalOutflow))}</div>
        </div>
        <div class="kpi-box highlight">
          <div class="kpi-label">Saldo Kas Terpusat</div>
          <div class="kpi-val">${escapeHtml(formatRupiah(kpiSummary.centralCashBalance))}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>No. Ref</th>
            <th>Tanggal</th>
            <th>Kategori & Keterangan</th>
            <th>Pihak</th>
            <th>Status</th>
            <th class="num">Nominal</th>
          </tr>
        </thead>
        <tbody>
          ${
            txRows ||
            `<tr><td colspan="6" style="text-align:center;padding:20px;">Tidak ada transaksi pada periode ini.</td></tr>`
          }
        </tbody>
      </table>
    `;
  } else if (reportType === "INVENTORY_VALUATION") {
    const activeProducts = products.filter((p) => p.status === "ACTIVE");
    const totalUnits = activeProducts.reduce((s, p) => s + p.currentStock, 0);
    const totalAsset = activeProducts.reduce(
      (s, p) => s + p.currentStock * p.activeWacHpp,
      0
    );
    const lowStockCount = activeProducts.filter(
      (p) => p.currentStock <= p.minStock
    ).length;

    const prodRows = activeProducts
      .map((p) => {
        const assetVal = p.currentStock * p.activeWacHpp;
        const statusLabel =
          p.currentStock <= 0
            ? "HABIS"
            : p.currentStock <= p.minStock
            ? "MENIPIS"
            : "AMAN";
        return `
          <tr>
            <td class="mono">${escapeHtml(p.sku)}</td>
            <td><strong>${escapeHtml(p.name)}</strong><br/><span class="sub">${escapeHtml(p.category)}</span></td>
            <td class="num">${p.currentStock} ${escapeHtml(p.unit)}</td>
            <td class="num">${p.minStock} ${escapeHtml(p.unit)}</td>
            <td>${statusLabel}</td>
            <td class="num">${escapeHtml(formatRupiah(p.activeWacHpp))}</td>
            <td class="num"><strong>${escapeHtml(formatRupiah(assetVal))}</strong></td>
          </tr>
        `;
      })
      .join("");

    bodySectionHtml = `
      <div class="kpi-grid">
        <div class="kpi-box">
          <div class="kpi-label">Total SKU Aktif</div>
          <div class="kpi-val">${activeProducts.length} Item (${totalUnits} Unit)</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">Perlu Restock</div>
          <div class="kpi-val neg">${lowStockCount} SKU Menipis</div>
        </div>
        <div class="kpi-box highlight">
          <div class="kpi-label">Total Valuasi Aset (WAC)</div>
          <div class="kpi-val">${escapeHtml(formatRupiah(totalAsset))}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>SKU</th>
            <th>Nama Produk & Kategori</th>
            <th class="num">Stok Fisik</th>
            <th class="num">Min. Stok</th>
            <th>Status</th>
            <th class="num">HPP WAC</th>
            <th class="num">Nilai Aset</th>
          </tr>
        </thead>
        <tbody>
          ${prodRows}
          <tr class="grand-total-row">
            <td colspan="2">TOTAL NILAI PERSEDIAAN GUDANG</td>
            <td class="num">${totalUnits} Unit</td>
            <td colspan="3"></td>
            <td class="num">${escapeHtml(formatRupiah(totalAsset))}</td>
          </tr>
        </tbody>
      </table>
    `;
  } else if (reportType === "AR_AP_AGING") {
    const unpaidSales = filteredTx.filter(
      (tx) =>
        tx.type === "SALE" &&
        (tx.paymentStatus === "UNPAID" || tx.paymentStatus === "PARTIAL")
    );
    const unpaidPurchases = filteredTx.filter(
      (tx) =>
        tx.type === "PURCHASE" &&
        (tx.paymentStatus === "UNPAID" || tx.paymentStatus === "PARTIAL")
    );

    const totalAr =
      unpaidSales.reduce((s, tx) => s + tx.grandTotal, 0) ||
      customers.reduce((s, c) => s + c.activeReceivableBalance, 0);
    const totalAp =
      unpaidPurchases.reduce((s, tx) => s + tx.grandTotal, 0) ||
      suppliers.reduce((s, sup) => s + sup.activePayableBalance, 0);

    const arRows = unpaidSales
      .map(
        (tx) => `
        <tr>
          <td class="mono">${escapeHtml(tx.refNumber)}</td>
          <td>${escapeHtml(tx.partyName)}</td>
          <td>${escapeHtml(formatShortDate(tx.date))}</td>
          <td>${tx.dueDate ? escapeHtml(formatShortDate(tx.dueDate)) : "-"}</td>
          <td class="num neg"><strong>${escapeHtml(formatRupiah(tx.grandTotal))}</strong></td>
        </tr>
      `
      )
      .join("");

    const apRows = unpaidPurchases
      .map(
        (tx) => `
        <tr>
          <td class="mono">${escapeHtml(tx.refNumber)}</td>
          <td>${escapeHtml(tx.partyName)}</td>
          <td>${escapeHtml(formatShortDate(tx.date))}</td>
          <td>${tx.dueDate ? escapeHtml(formatShortDate(tx.dueDate)) : "-"}</td>
          <td class="num"><strong>${escapeHtml(formatRupiah(tx.grandTotal))}</strong></td>
        </tr>
      `
      )
      .join("");

    bodySectionHtml = `
      <div class="kpi-grid">
        <div class="kpi-box">
          <div class="kpi-label">Total Piutang Usaha (AR)</div>
          <div class="kpi-val neg">${escapeHtml(formatRupiah(totalAr))}</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">Total Utang Pemasok (AP)</div>
          <div class="kpi-val">${escapeHtml(formatRupiah(totalAp))}</div>
        </div>
        <div class="kpi-box highlight">
          <div class="kpi-label">Selisih Bersih AR - AP</div>
          <div class="kpi-val">${escapeHtml(formatRupiah(totalAr - totalAp))}</div>
        </div>
      </div>

      <h3 class="section-heading">1. Daftar Piutang Pelanggan Tempo (AR)</h3>
      <table>
        <thead>
          <tr>
            <th>No. Faktur</th>
            <th>Pelanggan</th>
            <th>Tgl Faktur</th>
            <th>Jatuh Tempo</th>
            <th class="num">Sisa Piutang</th>
          </tr>
        </thead>
        <tbody>
          ${
            arRows ||
            `<tr><td colspan="5" style="text-align:center;padding:14px;">Tidak ada faktur piutang aktif.</td></tr>`
          }
        </tbody>
      </table>

      <h3 class="section-heading" style="margin-top:20px;">2. Daftar Utang Pembelian Pemasok (AP)</h3>
      <table>
        <thead>
          <tr>
            <th>No. Referensi PO</th>
            <th>Pemasok</th>
            <th>Tgl PO</th>
            <th>Jatuh Tempo</th>
            <th class="num">Sisa Utang</th>
          </tr>
        </thead>
        <tbody>
          ${
            apRows ||
            `<tr><td colspan="5" style="text-align:center;padding:14px;">Tidak ada tagihan utang pemasok aktif.</td></tr>`
          }
        </tbody>
      </table>
    `;
  }

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(meta.title)} - ${escapeHtml(settings.businessName)}</title>
  <style>
    @page { size: A4 portrait; margin: 16mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #011D58;
      margin: 0;
      padding: 24px;
      background: #ffffff;
      font-size: 11px;
      line-height: 1.45;
    }
    .print-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #011D58;
      color: #ffffff;
      padding: 12px 18px;
      border-radius: 10px;
      margin-bottom: 20px;
    }
    .print-toolbar button {
      background: #FA4D09;
      color: #ffffff;
      border: none;
      padding: 8px 16px;
      border-radius: 8px;
      font-weight: 700;
      font-size: 12px;
      cursor: pointer;
    }
    @media print {
      body { padding: 0; }
      .print-toolbar { display: none !important; }
    }
    .letterhead {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 3px solid #011D58;
      padding-bottom: 14px;
      margin-bottom: 16px;
    }
    .brand-name {
      font-size: 18px;
      font-weight: 800;
      letter-spacing: -0.02em;
      color: #011D58;
    }
    .brand-sub {
      font-size: 10px;
      color: #475569;
      margin-top: 3px;
    }
    .doc-badge {
      text-align: right;
    }
    .doc-badge .tag {
      display: inline-block;
      background: #FA4D09;
      color: #fff;
      font-size: 9px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      padding: 3px 8px;
      border-radius: 4px;
    }
    .doc-title {
      font-size: 15px;
      font-weight: 800;
      margin-top: 6px;
    }
    .meta-strip {
      display: flex;
      justify-content: space-between;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 8px 12px;
      margin-bottom: 16px;
      font-size: 10px;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-bottom: 16px;
    }
    .kpi-box {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 10px 12px;
    }
    .kpi-box.highlight {
      background: #011D58;
      color: #ffffff;
      border-color: #011D58;
    }
    .kpi-label {
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      opacity: 0.75;
      font-weight: 700;
    }
    .kpi-val {
      font-size: 14px;
      font-weight: 800;
      margin-top: 4px;
      font-variant-numeric: tabular-nums;
    }
    .kpi-box.highlight .kpi-val { color: #FF9F03; }
    .section-heading {
      font-size: 12px;
      font-weight: 800;
      margin: 0 0 8px 0;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th {
      background: #f1f5f9;
      color: #011D58;
      font-size: 9.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      text-align: left;
      padding: 8px 10px;
      border-top: 1.5px solid #011D58;
      border-bottom: 1.5px solid #011D58;
    }
    td {
      padding: 7px 10px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: top;
    }
    .num {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-weight: 700; }
    .sub { font-size: 9.5px; color: #64748b; }
    .pos { color: #047857; font-weight: 700; }
    .neg { color: #dc2626; font-weight: 700; }
    .muted-row { opacity: 0.55; }
    .subtotal-row td {
      background: #f8fafc;
      font-weight: 800;
      border-top: 1px solid #94a3b8;
      border-bottom: 1px solid #94a3b8;
    }
    .grand-total-row td {
      background: #011D58;
      color: #ffffff;
      font-weight: 800;
      font-size: 11.5px;
    }
    .signatures {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 40px;
      margin-top: 32px;
      page-break-inside: avoid;
    }
    .sig-box {
      text-align: center;
      font-size: 10px;
    }
    .sig-line {
      margin-top: 52px;
      border-top: 1px solid #011D58;
      padding-top: 4px;
      font-weight: 700;
    }
  </style>
</head>
<body>
  <div class="print-toolbar">
    <span>Pratinjau Dokumen Siap Cetak A4 • Pilih <strong>Save as PDF</strong> pada dialog printer</span>
    <button type="button" onclick="window.print()">Cetak / Simpan PDF</button>
  </div>

  <header class="letterhead">
    <div>
      <div class="brand-name">${escapeHtml(settings.businessName)}</div>
      <div class="brand-sub">${escapeHtml(settings.address)}</div>
      <div class="brand-sub">Telp: ${escapeHtml(settings.phone)} • NPWP: ${escapeHtml(settings.npwp || "-")}</div>
    </div>
    <div class="doc-badge">
      <span class="tag">Dokumen Resmi ERP</span>
      <div class="doc-title">${escapeHtml(meta.title)}</div>
    </div>
  </header>

  <div class="meta-strip">
    <span><strong>Periode Laporan:</strong> ${escapeHtml(periodLabel)}</span>
    <span><strong>Tanggal Cetak:</strong> ${escapeHtml(formatShortDate(getTodayStamp()))}</span>
    <span><strong>Dicetak Oleh:</strong> ${escapeHtml(activeUser.fullName)} (${escapeHtml(activeUser.role)})</span>
  </div>

  ${bodySectionHtml}

  <footer class="signatures">
    <div class="sig-box">
      <div>Disiapkan Oleh,</div>
      <div class="sig-line">${escapeHtml(activeUser.fullName)} (${escapeHtml(activeUser.role)})</div>
    </div>
    <div class="sig-box">
      <div>Disetujui / Diketahui Oleh,</div>
      <div class="sig-line">Pimpinan / Owner ${escapeHtml(settings.businessName)}</div>
    </div>
  </footer>

  <script>
    window.addEventListener("load", function () {
      setTimeout(function () { window.print(); }, 250);
    });
  </script>
</body>
</html>`;
}

/**
 * Membuka tampilan PDF siap cetak A4 di tab baru, dengan fallback iframe tersembunyi
 * jika popup diblokir oleh browser.
 */
export function exportReportToPrintablePdf(payload: ReportExportPayload): void {
  const html = buildPrintableHtmlDocument(payload);
  const printWindow = window.open("", "_blank", "width=980,height=780");

  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    return;
  }

  // Fallback otomatis via hidden iframe jika popup diblokir
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentWindow?.document;
  if (iframeDoc) {
    iframeDoc.open();
    iframeDoc.write(html);
    iframeDoc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        document.body.removeChild(iframe);
      }, 1500);
    }, 300);
  }
}