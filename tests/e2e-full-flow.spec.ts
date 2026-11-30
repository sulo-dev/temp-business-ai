// tests/e2e-full-flow.spec.ts
import { test, expect } from "@playwright/test";

test.describe("SULO Business OS — End-to-End Browser Flow", () => {
  test.beforeEach(async ({ page }) => {
    // Pastikan setiap skenario dimulai dengan localStorage bersih
    await page.goto("/");
    await page.evaluate(() => window.localStorage.clear());
  });

  test("Alur Utama: Landing Page -> Staf POS Checkout -> Reload Browser -> Owner Void Faktur", async ({
    page,
  }) => {
    // 1. Verifikasi Halaman Utama (Gerbang 4 Peran RBAC)
    await page.goto("/");
    await expect(page.getByText(/Owner/i).first()).toBeVisible();
    await expect(page.getByText(/Admin/i).first()).toBeVisible();
    await expect(page.getByText(/Manager/i).first()).toBeVisible();
    await expect(page.getByText(/Staf/i).first()).toBeVisible();

    // 2. Masuk ke Kasir POS sebagai STAF
    await page.goto("/staf/pos");
    await expect(
      page.getByRole("heading", { name: /Kasir Penjualan & Faktur POS/i })
    ).toBeVisible();

    // Pastikan tombol Void tidak tersedia untuk Staf
    await expect(page.getByRole("button", { name: /^Void$/i })).toHaveCount(0);

    // 3. Tambahkan item pertama ke keranjang & proses checkout LUNAS
    const firstProductBtn = page
      .locator('button:has-text("+ Tambah")')
      .first();
    await expect(firstProductBtn).toBeVisible();
    await firstProductBtn.click();

    const checkoutBtn = page.getByRole("button", {
      name: /Proses Pembayaran & Terbitkan Faktur/i,
    });
    await expect(checkoutBtn).toBeEnabled();
    await checkoutBtn.click();

    // Tangkap nomor faktur yang baru diterbitkan (INV-...)
    const successBanner = page.locator("text=/INV-\\d+-\\d+/").first();
    await expect(successBanner).toBeVisible();
    const bannerText = (await successBanner.textContent()) ?? "";
    const invoiceMatch = bannerText.match(/INV-\d+-\d+/);
    expect(invoiceMatch).not.toBeNull();
    const createdInvoiceRef = invoiceMatch![0];

    // 4. Uji Persistensi Hard Reload Browser (F5)
    await page.reload();
    await expect(page.getByText(createdInvoiceRef)).toBeVisible();

    // 5. Beralih ke Workspace OWNER (/owner/pos) dan batalkan (Void) faktur tersebut
    await page.goto("/owner/pos");
    await expect(page.getByText(createdInvoiceRef)).toBeVisible();

    // Klik tombol Void pada baris faktur yang baru dibuat
    const targetRow = page.locator("tr", { hasText: createdInvoiceRef });
    await targetRow.getByRole("button", { name: /^Void$/i }).click();

    await targetRow
      .getByPlaceholder("Alasan void...")
      .fill("Pengujian E2E Pembatalan");
    await targetRow.getByRole("button", { name: /Konfirmasi/i }).click();

    // Verifikasi status faktur berubah menjadi VOID
    await expect(targetRow.getByText("VOID")).toBeVisible();
  });

test("Audit Pagar RBAC: Akses langsung URL terlarang menampilkan layar pembatasan", async ({
    page,
  }) => {
    // Staf mencoba mengakses Keuangan Pusat
    await page.goto("/staf/finance", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: /Modul Keuangan Pusat Dibatasi/i })
    ).toBeVisible();

    // Staf mencoba mengakses Pemasok & Utang Usaha
    await page.goto("/staf/suppliers", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: /Modul Pemasok & Utang Dibatasi/i })
    ).toBeVisible();

    // Staf mencoba mengakses Pengaturan Bisnis
    await page.goto("/staf/settings", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: /Pengaturan Bisnis Tidak Tersedia/i })
    ).toBeVisible();

    // Manager mencoba mengakses Pengaturan Bisnis
    await page.goto("/manager/settings", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: /Pengaturan Bisnis Tidak Tersedia/i })
    ).toBeVisible();
  });

  test("Persistensi Pengaturan & Integritas Inventori Lintas Halaman", async ({
    page,
  }) => {
    // Buka halaman Inventori Manager dan pastikan kolom HPP WAC tampil
    await page.goto("/manager/inventory");
    await expect(page.getByText(/HPP/i).first()).toBeVisible();

    // Buka halaman Inventori Staf dan pastikan informasi HPP WAC terisolasi
    await page.goto("/staf/inventory");
    await expect(page.getByText(/HPP WAC/i)).toHaveCount(0);
  });
});