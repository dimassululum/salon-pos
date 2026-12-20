# Modul 07 — Pengaturan (Settings)

**Status:** Disepakati v1.0 (20 Desember 2026)  
**Terkait:** `overview.md`, `services-products.md`, `employees.md`, `pos.md`, `transactions.md`, `payroll.md`

## 1. Tujuan & Cakupan
Menyediakan pusat konfigurasi usaha, kebijakan komisi default, tipe periode penggajian, dan pengelolaan akun akses Kasir dalam satu tempat.

**In Scope MVP:**
- **Profil Usaha & Struk:** logo usaha (opsional), nama usaha (wajib), alamat (opsional), no. HP (opsional), dan catatan footer struk (opsional).
- **Komisi Default Usaha:** tarif komisi default untuk **Layanan** dan **Produk** (masing-masing mendukung `%` atau nominal tetap `Rp`).
- **Periode Penggajian Usaha:** pemilihan 1 tipe periode rigid (**Bulanan**, **2 Mingguan**, atau **Mingguan**).
- **Pengguna & Akses:** daftar akun **Owner** (read-only) dan pengelolaan akun **Kasir** (tambah, edit nama & email/username, aktifkan/nonaktifkan).
- **Simulasi Role (khusus Prototype):** pengalih role sementara (**Owner** / **Kasir**) untuk menguji batasan akses lintas modul.

**Out of Scope MVP:**
- Pengelolaan master Posisi, Jabatan, atau Kategori di Pengaturan (tetap ditambah langsung dari form modul terkait).
- Pengaturan ambang batas "Stok Menipis" (tetap fix 1–5 unit pada MVP).
- Pengaturan pajak, service charge, printer termal, dan integrasi payment gateway.
- Manajemen multi-outlet, ganti password/autentikasi produksi, dan custom role selain Owner & Kasir.

## 2. Akses
- **Hanya Owner.** Menu Pengaturan tidak tampil / tidak dapat diakses oleh role Kasir.
- Khusus prototype, pengalih **Simulasi Role** tersedia juga di panel akun (atau tombol cepat kembali ke Owner) agar penguji dapat berpindah balik dari mode Kasir ke Owner.

## 3. Profil Usaha & Struk
- **Logo usaha (opsional):** upload gambar JPG, PNG, atau WebP maksimal 5 MB (dengan preview, ganti, dan hapus). Tampil di header struk Transaksi dan Slip Gaji (dan inisial tetap jadi fallback di avatar sidebar).
- **Nama usaha (wajib):** default `"Studio Barbershop"`. Otomatis memperbarui nama usaha pada sidebar/topbar, struk Transaksi, dan Slip Gaji.
- **Alamat (opsional)** & **No. HP (opsional):** tampil di bawah nama usaha pada struk Transaksi dan Slip Gaji jika diisi.
- **Catatan footer struk (opsional):** default `"Terima kasih"`. Tampil di bagian bawah struk Transaksi.

## 4. Komisi Default Usaha
- Terpisah untuk **Layanan** (default awal `30%`) dan **Produk** (default awal `5%`).
- Masing-masing mendukung tipe **Persentase (%)** (0–100) atau **Nominal tetap (Rp)** (bilangan bulat ≥ 0).
- Perubahan langsung dibaca oleh modul **Layanan & Produk** (item tanpa override khusus) dan **Kasir** untuk transaksi baru.
- Tidak mengubah snapshot komisi pada transaksi lama maupun periode penggajian yang sudah Final/Lunas.

## 5. Periode Penggajian Usaha
- Satu usaha menggunakan **1 tipe periode rigid**: **Bulanan** (default), **2 Mingguan**, atau **Mingguan**.
- Perubahan tipe periode **diblokir** jika masih terdapat periode penggajian berstatus **Draft** (tampilkan pesan agar menyelesaikan atau menghapus Draft terlebih dahulu).
- Perubahan hanya berlaku untuk pembuatan periode penggajian baru ke depan; periode historis tidak berubah.

## 6. Pengguna & Akses (Owner & Kasir)
- Menampilkan akun **Owner** utama (tidak dapat dihapus atau dinonaktifkan).
- Daftar akun **Kasir**:
  - **Tambah / Edit Kasir:** Nama (wajib), Email / Username (wajib, unik tanpa membedakan kapitalisasi).
  - **Aktifkan / Nonaktifkan Kasir** dengan dialog konfirmasi (tidak ada hapus permanen agar jejak pelaku transaksi tetap terjaga).
- **Batasan Akses Role Kasir (diverifikasi lewat Simulasi Role di prototype):**
  - Dapat mengakses: **Beranda (Dashboard)**, **Kasir**, **Transaksi** (tanpa tombol *void*), dan **Stok** (Restock & Pemakaian Operasional saja, tanpa Koreksi Stok dan tanpa *void*).
  - Tidak dapat mengakses: **Layanan & Produk** (master), **Pegawai**, **Penggajian**, dan **Pengaturan**.

## 7. Alur Layar & Prinsip UI/UX
- Halaman **Pengaturan** menyembunyikan bottom navigation di mobile (menggunakan *back-link* `← Menu`) dan menggunakan pola **Read & Edit** dengan 1 tombol aksi:
  - **Mode Read (default):** menampilkan ringkasan bersih untuk **Profil Usaha & Struk**, **Komisi Default Usaha**, **Periode Penggajian**, ditambah seksi interaktif **Pengguna & Akses** dan **Simulasi Role (Prototype)**, dengan 1 tombol **Edit Pengaturan** di action bar bawah.
  - **Mode Edit:** membuka form untuk Profil Usaha, Komisi Default, dan Periode Penggajian secara bersamaan, dengan tombol **Batal** dan **Simpan Pengaturan** di action bar bawah.
- Pada **Pengguna & Akses**, setiap baris akun menampilkan identitas (nama + badge status di baris atas, email/username utuh di bawahnya) dan tombol aksi (Edit & Nonaktifkan/Aktifkan) terpisah di baris bawah agar tidak tumpang tindih di layar sempit.

## 8. Catatan Implementasi Prototype
- Store in-memory baru (`services/settings-store.js`) menjadi sumber kebenaran tunggal untuk profil usaha, komisi default (`catalog-store.js` membaca dari sini), tipe periode (`payroll-store.js` tersinkron ke sini), daftar akun Kasir, dan role aktif simulasi (`owner` / `cashier`).
- Di `app-shell.js` / `navigation.js`, nama usaha dan role aktif ikut tersinkron otomatis saat diubah; saat mode **Kasir** aktif, tombol kecil di header/sidebar memungkinkan penguji langsung kembali ke **Mode Owner** tanpa terjebak.
