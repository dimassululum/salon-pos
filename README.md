# SalonPOS — Frontend v0.5

Prototype modular Layanan & Produk, Stok, dan Pegawai, Muted Cocoa, tablet/mobile-first, vanilla HTML/CSS/JS (ES modules).

**Status: Master Modul Pegawai telah diimplementasikan untuk review prototype.** Aplikasi dan UI Kit memakai shared components dan styles yang sama. Katalog terintegrasi dengan stock engine; Kasir, Transaksi, Penggajian dan modul lain masih placeholder. Konfigurasi penghasilan Pegawai menunggu desain Penggajian.

## Run
- Buka `preview.html` di browser untuk aplikasi; `ui-kit-preview.html` untuk galeri komponen. Kedua preview mandiri dihasilkan dari source yang sama. Simpan keduanya di folder yang sama agar link antarfail berfungsi.
- Untuk source modular: jalankan `python -m http.server 8000` dari root; buka http://localhost:8000/ dan http://localhost:8000/ui-kit.html.
- Setelah mengubah source, jalankan `python tools/build_preview.py` (membangun kedua preview). Jangan edit preview secara terpisah.
- Internet diperlukan untuk Google Fonts Plus Jakarta Sans; fallback sans-serif.

## Source
- `app.js`, `layouts/`: app shell dan routing.
- `styles/`: tokens, base, components, responsive.
- `components/`: reusable actions, forms, data display, filters, navigation, overlays, feedback.
- `pages/stock.js`: shared halaman Restock, Pemakaian Operasional, Koreksi Stok; `services/stock-engine.js`: perhitungan stok, WAC, ledger, snapshot, dan void.
- `pages/catalog.js`: Layanan & Produk, juga dipakai langsung dalam tab Form dan Data UI Kit.
- `pages/employees.js`, `services/employee-store.js`, `data/employees.js`: master pegawai, posisi dan jabatan, filter, detail, form tambah/edit dan perubahan status.
- `pages/ui-kit.js`: galeri interaktif development, bukan menu operasional.
- `services/`, `data/`, `utils/`: store in-memory, dummy data, helper.

## Tests
`python tests/smoke.py` dan `python tests/ui_kit.py` (Python Playwright dengan Chromium di `/usr/bin/chromium`; resource lokal dimuat via browser route). Hasil tersimpan di `tests/results.txt` dan `tests/ui-results.txt`. 11 kelompok smoke test katalog + 6 kelompok UI Kit lulus pada build lokal v0.3 (hasil historis, bukan klaim hasil v0.4). Jalankan `node tests/stock-engine.mjs` dan `python tests/stock_ui.py` untuk Modul Stok; lihat `docs/stock-development.md` untuk status verifikasi v0.4. Bukan bukti pixel-perfect atau audit aksesibilitas penuh.

Pegawai: jalankan `node tests/employees.mjs`; lihat `tests/employee-results.txt` untuk verifikasi bundle dan regresi non-browser.

## Scope
Katalog dengan tambah, edit, detail, filter, gambar opsional, komisi dan riwayat stok; Restock, Pemakaian Operasional, Koreksi Stok, WAC dan void yang terintegrasi. Data kembali ke dummy awal setelah reload. Navigasi tablet dan smartphone dengan centered FAB. Tidak ada backend, autentikasi, persistence, PWA, Capacitor atau data produksi; GitHub Pages digunakan untuk live preview sementara. Nilai komisi dummy; harga pokok dan stok read-only saat edit. Date picker native, pagination, dan simulasi data state di UI Kit belum dikaitkan ke business rules modul lain.

Lihat `docs/ui-review.md` untuk hasil audit dan review yang masih terbuka.

## Requirements and version control

- `requirements/` is the canonical product requirement location from this migration onward. The nine original Markdown files were copied from the SalonPOS Drive requirements folder without changing their content; `stock.md` contains the approved Stock v1.0 requirement.
- `overview.md` and `services-products.md` are agreed baselines; `frontend-foundation.md` retains the original v0.4 design and implementation checkpoint for frontend v0.2. Frontend v0.3 integration/review status is in `docs/ui-review.md`; v0.4 stock development status is in `docs/stock-development.md`. Empty module files are not approved requirements.
- GitHub is the single source of truth for requirements, source, UI Kit and tests. The earlier Drive storage arrangement described in the imported documents is superseded by this decision. Drive remains a backup; existing files and historical archives are not deleted.
- Discuss and approve requirement changes before implementation; commit requirements and related code together where appropriate. The operational UI must not expose requirement documents.
- `index.html` and `ui-kit.html` are the modular entry points. `preview.html` and `ui-kit-preview.html` are generated standalone review artifacts, not separately maintained source. Regenerate both with `python tools/build_preview.py` after source changes. External fonts still require network access unless cached.
