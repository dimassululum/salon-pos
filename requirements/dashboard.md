# Modul 08 — Dashboard (Beranda)

**Status:** Disepakati v1.0 (20 Desember 2026)  
**Terkait:** `overview.md`, `pos.md`, `transactions.md`, `settings.md`

## 1. Tujuan & Cakupan
Memberikan gambaran ringkas performa penjualan dan kontribusi pegawai secara jelas dan konsisten dengan filter periode sebagai halaman awal (**default route**) saat aplikasi dibuka.

**In Scope MVP:**
- Filter periode cepat: **Hari ini** (default), **7 Hari**, **Bulan ini**, dan **Rentang tanggal**.
- **Mode Owner:**
  - Hero card **Total Penjualan** (total bayar pelanggan, jumlah & rata-rata transaksi, catatan tips jika > 0, serta rincian **Tunai / QRIS / Transfer** yang selalu identik 100% dengan Total Penjualan).
  - **Komposisi Penjualan** (**Layanan** vs **Produk** dengan stacked bar & persentase).
  - **Grafik Tren Penjualan** (bar chart ringan pure HTML/CSS — **per 2 jam operasional** untuk Hari ini, per hari/grup tanggal untuk 7 Hari / Bulan ini / Rentang).
  - **Layanan & Produk Terlaris** (Top 5).
  - **Kontribusi Penjualan per Pegawai** (Top 5).
- **Mode Kasir (Ringkas Operasional):**
  - Hero card **Total Penjualan** + rincian metode bayar dan pintasan cepat ke **Kasir** / **Transaksi**.
  - Tanpa Komposisi, Grafik, maupun peringkat item/pegawai.

**Out of Scope MVP:**
- Kartu Estimasi Laba Kotor, saldo Penggajian Belum Dibayar, dan kartu peringatan/alert (dijaga tetap bersih agar 100% metrik selaras dengan filter periode).
- Laporan akuntansi penuh, ekspor CSV/PDF, dan perbandingan multi-outlet.

## 2. Akses & Default Route
- **Owner & Kasir** sama-sama dapat membuka Dashboard (Beranda) dengan isi sesuai role.
- **Dashboard (`dashboard`)** menjadi **halaman awal (default route)** saat aplikasi dibuka.

## 3. Filter Periode & Konsistensi Data
- Chip cepat 1 baris: **Hari ini** (default), **7 Hari** (termasuk hari ini), **Bulan ini**, dan **Rentang** (menampilkan input `Dari` & `Sampai`).
- Hanya menghitung transaksi penjualan berstatus **Tercatat** (transaksi **Dibatalkan** dikecualikan).
- **Total Penjualan** dan rincian **Tunai / QRIS / Transfer** sama-sama menggunakan `grandTotal` (konsisten dengan daftar Transaksi) sehingga `Total Penjualan === Tunai + QRIS + Transfer`. Jika terdapat tips, sub-info mencantumkan `Termasuk tips Rp...`.

## 4. Visualisasi & Ringkasan Performa (Owner)
- **Komposisi Penjualan:** perbandingan nominal & persentase **Layanan** vs **Produk** berdasarkan `net` item terjual.
- **Tren Penjualan (Bar Chart):**
  - **Hari ini:** slot **per 2 jam operasional** (`09–11`, `11–13`, `13–15`, `15–17`, `17–19`, `19–21`, otomatis melebar bila ada transaksi di luar jam tersebut).
  - **7 Hari / Bulan ini / Rentang:** per hari (≤ 10 hari), dikelompokkan rata (11–90 hari), atau per bulan (> 90 hari) sehingga selalu mencakup seluruh rentang.
- **Layanan & Produk Terlaris (Top 5):** diurutkan berdasarkan total penjualan (`net`), menampilkan nama, jumlah terjual, dan total Rp.
- **Kontribusi Pegawai (Top 5):** diurutkan berdasarkan total penjualan item yang diatribusikan ke pegawai tersebut (tanpa menampilkan komisi/gaji).

## 5. Prinsip UI/UX
- Lebar konten terukur (`max-width: 1120px`), subtitle di bawah `Beranda` menampilkan rentang tanggal aktif.
- Baris atas desktop (`1.6fr 1fr`): **Hero Total Penjualan** di kiri, **Komposisi Penjualan** di kanan.
- Baris tengah: **Tren Penjualan** lebar penuh dalam container.
- Baris bawah: grid 2 kolom di tablet/desktop (bertumpuk di mobile) untuk **Item Terlaris** dan **Kontribusi Pegawai**.

## 6. Catatan Implementasi Prototype
- Membaca data secara live dari `posStore`, `stockEngine` (utilitas tanggal), dan `settingsStore`.
