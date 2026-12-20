# Modul 08 — Dashboard (Beranda)

**Status:** Disepakati v1.0 (20 Desember 2026)  
**Terkait:** `overview.md`, `pos.md`, `transactions.md`, `stock.md`, `payroll.md`, `settings.md`

## 1. Tujuan & Cakupan
Memberikan gambaran ringkas performa penjualan dan kesehatan operasional usaha secara cepat sebagai halaman awal (**default route**) saat aplikasi dibuka.

**In Scope MVP:**
- Filter periode cepat: **Hari ini** (default), **7 Hari**, **Bulan ini**, dan **Rentang tanggal**.
- **Mode Owner:**
  - Hero card **Total Penjualan** (jumlah transaksi, rata-rata transaksi, rincian Tunai / QRIS / Transfer).
  - 2 kartu metrik ringkas: **Estimasi Laba Kotor** dan **Penggajian Belum Dibayar**.
  - **Grafik Tren Penjualan** (bar chart ringan tanpa library eksternal).
  - **Layanan & Produk Terlaris** (Top 5).
  - **Kontribusi Penjualan per Pegawai** (Top 5).
- **Mode Kasir (Ringkas Operasional):**
  - Hero card **Total Penjualan** (jumlah transaksi + rincian Tunai / QRIS / Transfer) dan pintasan cepat ke **Kasir** / **Transaksi**.
  - Tanpa Estimasi Laba Kotor, HPP, Penggajian, maupun peringkat pegawai.

**Out of Scope MVP:**
- Kartu peringatan / *alert list* stok menipis, draft penggajian, atau tabel transaksi terakhir (fokus pada angka & performa).
- Laporan akuntansi penuh (laba rugi bersih, neraca, arus kas, pajak).
- Ekspor CSV / Excel / PDF laporan.
- Perbandingan antar-outlet (single-outlet MVP).

## 2. Akses & Default Route
- **Owner & Kasir** sama-sama dapat membuka Dashboard (Beranda) dengan isi yang disesuaikan role.
- **Dashboard (`dashboard`)** menjadi **halaman awal (default route)** saat aplikasi dibuka.

## 3. Filter Periode
- Chip cepat 1 baris (scrollable di mobile): **Hari ini** (default), **7 Hari** (termasuk hari ini), **Bulan ini**, dan **Rentang tanggal** (menampilkan input `Dari` dan `Sampai` saat dipilih).
- Seluruh angka penjualan, laba kotor, grafik tren, item terlaris, dan kontribusi pegawai mengikuti filter periode aktif.
- Hanya menghitung transaksi penjualan berstatus **Tercatat** (transaksi **Dibatalkan** dikecualikan).

## 4. Definisi Metrik (Owner)
- **Total Penjualan (Omzet):** jumlah `salesTotal` (subtotal item setelah diskon, tidak termasuk tips) dari seluruh transaksi *Tercatat* pada periode aktif.
  - Sub-info: jumlah transaksi, rata-rata nilai per transaksi, serta total **Tips** (jika > 0) agar selisih dengan total kas masuk per metode bayar terlihat transparan.
  - Rincian metode bayar (Tunai / QRIS / Transfer) mengikuti total penerimaan (`grandTotal`) per metode agar konsisten dengan daftar Transaksi.
- **Estimasi Laba Kotor:** `Total Penjualan − HPP Produk Terjual − Biaya Pemakaian Operasional − Komisi Transaksi` pada periode aktif (semua dari snapshot `pos-store.js` dan `stock-engine.js` berstatus *Tercatat*).
- **Penggajian Belum Dibayar:** total sisa gaji yang belum dibayar dari seluruh periode penggajian berstatus **Final** dan **Dibayar sebagian** (ditandai jelas **"Saat ini · semua periode"**, klik langsung ke menu Penggajian).
- **Komposisi Penjualan:** perbandingan total dan persentase penjualan **Layanan** vs **Produk** pada periode aktif.

## 5. Visualisasi & Ringkasan Performa (Owner)
- **Tren Penjualan (Bar Chart):**
  - Pure HTML/CSS (tanpa library eksternal).
  - Untuk **7 Hari** / **Bulan ini** / **Rentang tanggal**: bar per hari (dikelompokkan ringkas bila rentang panjang).
  - Untuk **Hari ini**: bar per blok waktu (Pagi, Siang, Sore, Malam).
- **Layanan & Produk Terlaris (Top 5):**
  - Diurutkan berdasarkan total penjualan (`net`) tertinggi; menampilkan nama item, jumlah terjual, dan total penjualan.
- **Kontribusi Penjualan per Pegawai (Top 5):**
  - Diurutkan berdasarkan total penjualan item yang diatribusikan ke pegawai tersebut; menampilkan nama pegawai, jumlah item, dan total penjualan (tanpa menampilkan komisi/gaji).

## 6. Prinsip UI/UX
- Menggunakan bahasa visual yang sama dengan `list-kit` dengan batas lebar konten terukur (`max-width: 1120px`):
  - Subtitle di bawah `Beranda` menampilkan rentang tanggal aktif (tidak mengulang nama usaha).
  - Baris atas desktop (`2fr 1fr`): **Hero card Total Penjualan** di kiri, **2 kartu KPI** bertumpuk di kanan.
  - Baris tengah desktop (`2fr 1fr`): **Grafik Tren Penjualan** di kiri, **Komposisi Layanan vs Produk** di kanan.
  - Baris bawah: grid 2 kolom di desktop/tablet (bertumpuk di mobile) untuk **Item Terlaris** dan **Kontribusi Pegawai**.
  - Empty state yang ramah saat belum ada transaksi pada periode terpilih (dengan pintasan ke **Kasir** atau ubah ke **Bulan ini**).

## 7. Catatan Implementasi Prototype
- Membaca data secara live dari `posStore`, `stockEngine`, `payrollStore`, dan `settingsStore` — tidak memerlukan store terpisah.
- Data dummy yang sudah ada (transaksi Desember 2026, pemakaian operasional, dan penggajian) langsung teragregasi otomatis di Dashboard.
