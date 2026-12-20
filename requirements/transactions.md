# Modul 05 — Transaksi

**Status:** Disepakati v1.0 (20 Desember 2026)
**Terkait:** `overview.md`, `pos.md`, `stock.md`, `employees.md`

## 1. Tujuan & Cakupan
Menelusuri, melihat, dan membatalkan (*void*) transaksi penjualan yang sudah dicatat di modul Kasir.

**In Scope MVP:**
- Daftar transaksi dengan ringkasan, pencarian, dan filter.
- Detail transaksi (read-only) berisi struk digital.
- Cetak / simpan PDF struk dari detail.
- Pembatalan (*void*) seluruh transaksi oleh Owner.

**Out of Scope MVP:**
- Edit atau hapus transaksi (data tercatat tidak dapat diubah).
- Retur parsial dan pembatalan sebagian item.
- Berbagi struk via WhatsApp / e-mail.
- Laporan analitik dan laba (masuk Dashboard/laporan).

## 2. Akses
- **Owner:** lihat daftar, lihat detail, cetak struk, **void**.
- **Kasir:** lihat daftar, lihat detail, cetak struk. Tidak ada aksi void.
- Komisi dan HPP/WAC **tidak ditampilkan** pada daftar maupun detail untuk role apa pun (mengikuti `pos.md`); keduanya hanya disimpan sebagai snapshot untuk Penggajian dan laporan.

## 3. Daftar Transaksi
- **Ringkasan (di atas daftar, mengikuti filter aktif):** jumlah transaksi, total penjualan, dan rincian total per metode bayar (Tunai / QRIS / Transfer). Transaksi berstatus **Dibatalkan** tidak dihitung.
- **Pencarian:** nomor transaksi, nama pelanggan, dan nama item.
- **Filter:**
  - Tanggal: **Bulan ini** (default), Hari ini, Semua tanggal, Rentang tanggal.
  - Status: Semua status (default), **Tercatat**, **Dibatalkan**.
  - Metode bayar: Semua metode (default), Tunai, QRIS, Transfer.
- **Urutan:** terbaru di atas.
- **Tablet (tabel):** Nomor transaksi + tanggal/waktu, Pelanggan (jika ada, selain itu "-"), Total bayar, Metode, Status, Aksi (ikon mata). Nomor transaksi juga membuka detail. Tidak ada kolom jumlah item.
- **Smartphone (kartu):** nomor + tanggal, pelanggan, total, metode, badge status.
- Footer jumlah transaksi; *empty state* dengan aksi **Reset filter**. Tidak ada aksi edit/hapus pada daftar.
- **Nomor transaksi:** `TRX-YYYYMMDD-NNN` (contoh `TRX-20261220-001`), urutan harian dimulai dari 001 dan dibuat otomatis oleh Kasir.

## 4. Detail Transaksi
Read-only. Menampilkan snapshot yang tersimpan saat checkout (perubahan master tidak memengaruhi tampilan):
- Header: nomor, tanggal/waktu, pelaku (kasir/owner), status.
- Pelanggan (nama, no. HP) jika diisi.
- Daftar item: nama, tipe, qty, harga satuan transaksi (beserta harga master jika berbeda), diskon item/alokasi, subtotal, nama pegawai.
- Ringkasan: subtotal, total diskon (mode item/total), tips per pegawai, **total bayar**.
- Pembayaran: metode, uang diterima & kembalian (Tunai), lampiran bukti bayar beserta preview (QRIS/Transfer, jika ada).
- Jika **Dibatalkan**: alasan, waktu, dan pelaku pembatalan; transaksi asli tetap ditampilkan.
- Aksi: **Cetak / Simpan PDF** (semua role) dan **Batalkan Transaksi** (Owner, jika status Tercatat).
- Back kembali ke daftar dengan pencarian/filter sebelumnya.

## 5. Struk (Cetak / Simpan PDF)
- Dibuat dari data snapshot detail; berisi nomor, waktu, pelaku, pelanggan (jika ada), item, diskon, tips, total, dan metode bayar (+ uang diterima/kembalian untuk Tunai).
- Tidak memuat komisi, HPP/WAC, atau lampiran bukti bayar.
- Transaksi Dibatalkan tetap dapat dicetak dengan penanda **DIBATALKAN**.
- Menggunakan dialog cetak browser (dapat disimpan sebagai PDF); tanpa integrasi printer termal pada MVP.

## 6. Pembatalan (Void)
- Hanya **Owner**, melalui aksi **Batalkan Transaksi** di detail; seluruh transaksi (bukan sebagian).
- **Alasan wajib** diisi pada dialog konfirmasi.
- Boleh hanya jika status **Tercatat** dan syarat stok di `stock.md` §6 terpenuhi: tidak ada pergerakan stok lain setelah transaksi tersebut pada seluruh produk yang terlibat. Validasi diulang saat konfirmasi.
- Jika memenuhi syarat, stok dan nilai persediaan/WAC dikembalikan secara atomik melalui `stock-engine.js`; jejak reversal disimpan, catatan asli tidak dihapus; status menjadi **Dibatalkan** (alasan, waktu, pelaku tersimpan) dan toast sukses ditampilkan.
- Jika tidak memenuhi syarat: pesan bahwa transaksi tidak dapat dibatalkan karena sudah ada pergerakan stok berikutnya; data tidak berubah.
- Transaksi yang hanya berisi layanan (tanpa stok) dapat dibatalkan tanpa efek stok.
- **Dampak ke pegawai:** komisi dan tips dari transaksi Dibatalkan tidak dihitung dalam Penggajian. Pembatalan (*void*) transaksi **diblokir** jika tanggal transaksi sudah masuk dalam periode penggajian berstatus **Final**, **Dibayar sebagian**, atau **Lunas** (lihat `payroll.md` §7).

## 7. Integrasi
- Sumber data: store transaksi yang dibuat oleh Kasir (`pos-store.js`); Transaksi hanya membaca dan menjalankan void.
- Riwayat stok produk pada Layanan & Produk menampilkan aktivitas **Penjualan** beserta jejak pembatalan; referensi transaksi dapat ditelusuri ke detail.
- Dashboard dan Penggajian membaca hanya transaksi berstatus Tercatat.

## 8. Catatan Implementasi Prototype
- Store in-memory dengan data dummy; role Owner/Kasir disimulasikan.
- Format nomor di Kasir (`pos-store.js`) saat ini `TRX-YYYYMMDD-NNNN` (4 digit); disesuaikan menjadi 3 digit saat implementasi.
