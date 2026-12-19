# Modul 04 — Kasir (POS)

**Status:** Disepakati v1.0 (19 Desember 2026)  
**Terkait:** `overview.md`, `services-products.md`, `stock.md`, `employees.md`

## 1. Tujuan & Cakupan
Workspace pencatatan transaksi penjualan setelah layanan selesai (*direct checkout*).

**In Scope MVP:**
- Pemilihan layanan dan produk aktif.
- Penyesuaian harga jual (*editable price*) hanya untuk layanan tertentu yang ditandai pada master layanan.
- Penugasan pegawai pada layanan (wajib) dan produk (opsional).
- Data pelanggan opsional (nama dan no. HP, tanpa master pelanggan).
- Diskon per item atau diskon total transaksi (saling eksklusif).
- Tips opsional untuk satu atau lebih pegawai.
- Pembayaran tunggal: Tunai, QRIS, Transfer (tanpa pajak/service charge).
- Lampiran bukti pembayaran opsional (foto/gambar) khusus metode QRIS dan Transfer.
- Validasi stok terkini, pengurangan stok atomik, dan snapshot transaksi.
- Ringkasan selesai setelah transaksi tersimpan.

**Out of Scope MVP:**
- Booking/appointment, antrean, dan *open order* (simpan draft tagihan).
- Master/database pelanggan dan *membership/loyalty*.
- Split payment dan metode Kartu/EDC.
- Pajak, *service charge*, dan integrasi payment gateway.
- Retur barang parsial (pembatalan hanya *void* seluruh transaksi oleh owner).

## 2. Akses & Sumber Data
- **Akses:** Owner dan Kasir.
- **Katalog:** Menampilkan seluruh layanan dan produk berstatus **Aktif** (tanpa pemisahan produk jual/operasional). Item nonaktif tidak tampil.
- **Pegawai:** Hanya menampilkan pegawai berstatus **Aktif**. Kasir hanya memilih dan melihat identitas pegawai, tanpa akses ke konfigurasi penghasilan.
- **Stok:** Menggunakan *shared stock engine* yang sama dengan modul Stok.

## 3. Aturan Keranjang & Item
- **Tab / Filter Katalog:** Mendukung pencarian nama, filter tab (**Layanan** / **Produk**), dan filter kategori.
- **Layanan:**
  - Wajib memilih **1 pegawai aktif** per baris item.
  - Jika layanan yang sama dikerjakan oleh pegawai berbeda, dicatat sebagai **baris item terpisah** (1 baris = 1 layanan + 1 pegawai).
- **Produk:**
  - Atribusi pegawai bersifat **opsional** (maks. 1 pegawai aktif per baris item).
  - Kuantitas (`qty`) dapat ditambah dalam satu baris, terbatas pada stok tersedia.
  - Indikator stok mengikuti modul Stok: **Menipis (1–5)**, **Habis (0)**. Badge stok pada katalog kasir cukup ditampilkan saat stok menipis atau habis.
  - Produk dengan stok **0** tetap tampil dengan label **Habis** dan tidak dapat ditambahkan (*disabled*).
- **Editable Price (Penyesuaian Harga):**
  - Harga **produk** selalu mengikuti harga master (tidak editable di kasir; penyesuaian harga dilakukan melalui Diskon).
  - Harga **layanan** hanya dapat diubah di kasir jika layanan tersebut ditandai dapat disesuaikan harganya pada master layanan (tindak lanjut penyesuaian akan dilakukan pada `services-products.md` dan form master layanan).
  - Perubahan harga saat transaksi tidak mengubah harga master dan tidak boleh bernilai negatif.
- **Validasi Checkout:** Tombol utama tetap berlabel **Bayar** dalam kondisi *disabled* jika keranjang kosong, ada item layanan tanpa pegawai, atau kuantitas produk melebihi stok.

## 4. Aturan Diskon, Komisi, & Tips
- **Diskon (Saling Eksklusif):**
  - Mendukung tipe **Persentase (%)** dan **Nominal (Rp)**.
  - Satu transaksi hanya dapat memakai **diskon per item** *atau* **diskon total transaksi** (tidak boleh keduanya sekaligus).
  - Jika user memilih mode baru sementara mode lain sudah aktif, tampilkan konfirmasi untuk mengganti/menghapus diskon mode sebelumnya.
  - Nilai diskon tidak boleh melebihi subtotal item/transaksi (subtotal setelah diskon minimal Rp0).
- **Dasar Perhitungan Komisi (Snapshot Internal):**
  - Tarif komisi mengikuti default usaha atau *override* pada master layanan/produk.
  - **Komisi persentase (%)** dihitung dari **harga setelah diskon**. Jika memakai diskon total transaksi, diskon dialokasikan secara proporsional ke tiap baris item berdasarkan subtotalnya.
  - **Komisi nominal tetap (Rp)** dihitung tetap per unit/item (tidak ikut terpotong diskon).
  - Pembulatan Rupiah dilakukan ke bilangan bulat terdekat.
  - Nilai komisi dan HPP/WAC **tidak ditampilkan** di layar operasional Kasir.
- **Tips:**
  - Opsional pada tahap pembayaran.
  - Satu transaksi dapat memiliki **lebih dari satu entri tips** (masing-masing terdiri dari **1 pegawai aktif** dan **nominal Rp > 0**).
  - Tips tidak memengaruhi subtotal penjualan maupun dasar komisi, tetapi tetap dihitung dalam **total yang dibayar pelanggan**.

## 5. Pelanggan, Pembayaran, & Bukti Bayar
- **Pelanggan (Opsional):** Input teks **Nama** dan **No. HP** (tidak disimpan sebagai master pelanggan).
- **Pajak:** Tidak diterapkan pada MVP.
- **Metode Pembayaran (1 metode per transaksi):**
  - **Tunai:** Input **Uang diterima** (Rp), tombol cepat (**Uang Pas** dan pecahan Rupiah umum), serta perhitungan **Kembalian** otomatis. Tidak dapat disimpan jika uang diterima kurang dari total bayar.
  - **QRIS:** Tanpa input uang diterima/kembalian. Mendukung **lampiran bukti pembayaran opsional** (foto/gambar dengan preview, ganti, dan hapus).
  - **Transfer:** Tanpa input uang diterima/kembalian. Mendukung **lampiran bukti pembayaran opsional** (foto/gambar dengan preview, ganti, dan hapus).
- **Total Bayar:** `Subtotal Item - Total Diskon + Total Tips`.

## 6. Alur Layar & Prinsip UI/UX
1. **Layar Utama Kasir:** Katalog ringkas (layanan: nama + harga; produk: thumbnail + nama + harga + badge hanya saat stok menipis/habis) dan daftar keranjang minimal (nama item, pegawai, qty produk, subtotal). Footer keranjang (subtotal, diskon jika > 0, total, CTA **Bayar**) harus memiliki pembeda visual/kontras yang jelas dari daftar item.
2. **Panel Edit Item:** Dibuka saat baris keranjang di-tap untuk mengatur pegawai, harga satuan (khusus layanan bertanda editable), diskon item (`%`/`Rp`), dan hapus item.
3. **Layar Pembayaran:** Ringkasan total, pelanggan opsional, tips opsional (multi-pegawai), pilihan metode bayar (`Tunai` / `QRIS` / `Transfer`), input uang diterima & kembalian (Tunai), atau lampiran bukti bayar opsional (QRIS/Transfer).
4. **Layar Selesai:** Nomor transaksi, metode bayar, total bayar, kembalian (jika Tunai), dan tombol **Transaksi Baru**.

## 7. Penyimpanan, Snapshot, & Efek Stok
- Penyimpanan transaksi, pengurangan stok, perhitungan nilai persediaan, dan pencatatan riwayat stok (`Penjualan`) dilakukan secara **atomik** melalui `stock-engine.js`.
- **Validasi ulang stok terkini** dijalankan tepat saat transaksi disimpan; jika stok tidak lagi mencukupi, transaksi gagal disimpan dengan pesan jelas dan keranjang tetap dipertahankan.
- **Snapshot yang disimpan per transaksi:**
  - Nomor transaksi, tanggal/waktu, pelaku (kasir/owner), dan data pelanggan opsional.
  - Per item: ID & nama item saat transaksi, tipe (layanan/produk), harga master, harga jual transaksi, kuantitas, diskon item/alokasi diskon, ID & nama pegawai, aturan & nominal komisi snapshot, serta **snapshot HPP/WAC** (khusus produk).
  - Total diskon & mode diskon, daftar tips (pegawai + nominal), metode pembayaran, uang diterima, kembalian, dan lampiran bukti bayar opsional (jika ada).
- Perubahan data master (harga, komisi, nama item, status pegawai) di kemudian hari **tidak mengubah** transaksi yang sudah tersimpan.
- Pembatalan (*void*) transaksi dilakukan dari modul **Transaksi** oleh **owner** mengikuti syarat *reversal* atomik di `stock.md`.
