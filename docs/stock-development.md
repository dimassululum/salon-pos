# Modul Stok — Frontend v0.4

Status: implementasi prototype untuk review. Requirement final: [stock.md](../requirements/stock.md) v1.0. Tidak mengubah aturan Modul 01.

## Implementasi

- `services/stock-engine.js`: shared inventory engine menggunakan nilai Rupiah internal berupa BigInt micro-Rupiah (6 desimal), saldo persediaan yang terpisah dari WAC, snapshot sebelum/sesudah, nomor transaksi per aktivitas, dan revision per produk. Pengeluaran terakhir menghabiskan sisa nilai persediaan tepat ke nol.
- `pages/stock.js`: satu halaman reusable untuk tiga aktivitas, dengan list, form, detail, pencarian/filter, picker, validasi, ringkasan, void, dan navigasi. Konflik koreksi memerlukan pemeriksaan ulang: item terdampak meminta hitung fisik baru, item lain dan catatan dipertahankan.
- `components/overlays.js`: picker multi-select yang juga tersedia di UI Kit, dialog alasan void, dan perluasan dialog umum. Style mengikuti Muted Cocoa, token border kontrol dan breakpoint yang telah disepakati.
- `app.js`: route Restock, Pemakaian Operasional, dan Koreksi Stok dihubungkan ke halaman nyata. Katalog dan semua aktivitas memakai array produk yang sama. Riwayat produk menampilkan referensi transaksi jika tersedia.
- `tools/build_preview.py`: common bundle mencakup stock engine dan halaman stok; kedua preview dibangun ulang dari source yang sama.
- Data dummy katalog awal dipertahankan. Restock dan Koreksi Stok mulai dengan empty state; Pemakaian Operasional menautkan satu pergerakan contoh Hair Tonic yang sudah ada. Ini keputusan implementasi untuk menghindari perubahan saldo dummy tanpa transaksi. Tanggal seed bersifat historis.
- Prototype menggunakan owner dan default outlet secara implisit; engine memvalidasi role bila diberikan. Belum ada login, persistence, concurrency antarperangkat, backend, atau implementasi Kasir. Konflik revision diuji dengan pergerakan lain pada engine dalam sesi yang sama. Semua data in-memory reset saat reload.

## Verifikasi

| Tes | Hasil |
|---|---|
| Stock engine, 10 kelompok | Lulus di runtime JavaScript V8, dari source engine yang sama |
| Routing dan integrasi JavaScript, 6 kelompok | Lulus di runtime JavaScript V8, dengan harness event DOM dan script standalone aktual (bukan browser) |
| Parse/syntax kedua bundle | Lulus |
| Playwright stock UI | Script tersedia; belum dijalankan |
| Regresi browser katalog dan UI Kit | Belum dijalankan ulang pada v0.4; hasil historis v0.3 tidak dianggap hasil v0.4 |
| GitHub Pages dan review visual perangkat | Belum terverifikasi pada checkpoint ini |

Lihat [stock-results.txt](../tests/stock-results.txt). Pengujian browser lokal terblokir karena lingkungan eksekusi tidak dapat resolve GitHub/clone repository; connector GitHub dapat membaca dan menulis source tetapi tidak menyediakan browser untuk menjalankan aplikasi.

## Jalankan verifikasi lanjutan

Dari checkout branch main, gunakan Node.js 22+, Python, Playwright, dan Chromium:

```sh
python tools/build_preview.py
node tests/stock-engine.mjs
node tests/stock-dom.mjs
python tests/stock_ui.py
python tests/smoke.py
python tests/ui_kit.py
git diff --exit-code -- preview.html ui-kit-preview.html
```

`tests/stock_ui.py` menerima environment variable CHROMIUM_PATH; suite lama memakai /usr/bin/chromium. Review browser landscape/portrait tablet, 390 dan 320 px smartphone, font Plus Jakarta Sans, modal/focus, dan aksesibilitas sebelum menutup checkpoint visual.

Kasir/Transaksi dan Dashboard tetap dependency: pembatalan penjualan, pelaporan tanggal aktivitas vs urutan pencatatan dan perlakuan penambahan koreksi di laba belum difinalisasi.
