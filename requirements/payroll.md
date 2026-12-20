# Modul 06 — Penggajian (Payroll)

**Status:** Disepakati v1.0 (20 Desember 2026)  
**Terkait:** `overview.md`, `employees.md`, `pos.md`, `transactions.md`, `services-products.md`

## 1. Tujuan & Cakupan
Menghitung, memfinalisasi, dan mencatat pembayaran penghasilan pegawai per periode berdasarkan konfigurasi dasar pegawai dan snapshot transaksi penjualan.

**In Scope MVP:**
- Konfigurasi dasar penghasilan per pegawai pada master **Pegawai** (gaji pokok, upah harian, kelayakan komisi layanan, komisi produk, dan tips).
- Pembuatan periode penggajian mengikuti **1 tipe periode usaha** yang diatur di Pengaturan (**Bulanan**, **2 Mingguan**, atau **Mingguan**; sementara default **Bulanan**) dengan validasi anti-overlap.
- Alur status periode: **Draft** → **Final** → **Dibayar sebagian** → **Lunas** (serta **Dibatalkan** jika di-void dari status Final).
- Penarikan otomatis komisi layanan, komisi produk, dan tips dari transaksi berstatus **Tercatat** dalam rentang periode.
- Input manual per pegawai pada Draft: jumlah hari kerja (untuk upah harian), bonus (+ catatan opsional), dan potongan (+ catatan opsional).
- Pencatatan pembayaran per pegawai (metode **Tunai** / **Transfer**, tanggal bayar, catatan opsional, dan **lampiran** gambar opsional).
- **Cetak / Simpan PDF** slip gaji per pegawai (dialog cetak browser).
- Pembatalan (*void*) periode berstatus **Final** (belum ada pembayaran) oleh Owner dengan alasan wajib.

**Out of Scope MVP:**
- Perhitungan pajak penghasilan (PPh 21) dan BPJS.
- Absensi, jam lembur, dan penjadwalan shift otomatis.
- Override tarif komisi per pegawai (tarif tetap mengikuti default usaha atau override master layanan/produk).
- Akun login pegawai / portal slip gaji mandiri.
- Prorata otomatis gaji pokok dan pembayaran cicilan/parsial per pegawai (1 pegawai = 1 status bayar lunas per periode).

## 2. Akses
- **Hanya Owner.** Kasir tidak memiliki akses ke menu Penggajian maupun konfigurasi penghasilan pada master Pegawai.

## 3. Konfigurasi Dasar Penghasilan (pada Master Pegawai)
Tindak lanjut dari `employees.md` — ditambahkan pada form tambah/edit dan detail **Pegawai** (khusus Owner):
- **Gaji pokok (Rp / periode):** opsional, default `Rp0` (bilangan bulat ≥ 0).
- **Upah harian (Rp / hari):** opsional, default `Rp0` (bilangan bulat ≥ 0). Dapat digunakan bersamaan dengan gaji pokok.
- **Kelayakan komisi & tips:**
  - Berhak komisi layanan (toggle, default aktif).
  - Berhak komisi produk (toggle, default aktif).
  - Berhak tips (toggle, default aktif).
- Perubahan konfigurasi penghasilan pada master Pegawai **tidak mengubah** periode penggajian yang sudah **Final / Dibayar sebagian / Lunas**. Histori perubahan dasar penghasilan disimpan internal.

## 4. Periode & Siklus Status Penggajian
- **Nomor periode:** `PAY-YYYYMM-NN` atau urutan otomatis `PAY-000001` (unik per periode).
- **Rentang tanggal (Rigid sesuai Pengaturan Usaha):**
  - Satu usaha hanya menggunakan **1 tipe periode** (**Bulanan**, **2 Mingguan**, atau **Mingguan**) yang dikonfigurasi pada modul Pengaturan (default awal prototype: **Bulanan**). Perubahan tipe periode di Pengaturan hanya berlaku untuk periode baru ke depan.
  - Saat membuat periode baru, Owner tidak memilih tipe periode atau mengedit tanggal bebas, melainkan langsung memilih slot periode (mis. **Bulan** untuk tipe Bulanan) sehingga rentang tanggal otomatis terisi penuh dan konsisten dengan gaji pokok.
  - **Validasi anti-overlap:** rentang tanggal tidak boleh bertumpukan dengan periode lain yang berstatus **Draft**, **Final**, **Dibayar sebagian**, atau **Lunas** (periode **Dibatalkan** tidak menghalangi).
- **Pegawai yang masuk periode baru:**
  - Seluruh pegawai berstatus **Aktif** otomatis masuk.
  - Pegawai berstatus **Nonaktif** tetap otomatis masuk **hanya jika** memiliki komisi atau tips dari transaksi *Tercatat* pada rentang tanggal periode tersebut (hak penghasilan historis tidak hilang).
- **Status periode:**
  - **Draft:** dapat diedit (hari kerja, bonus, potongan), disinkronkan ulang terhadap transaksi *Tercatat* terbaru, atau dihapus.
  - **Final:** angka seluruh pegawai dikunci menjadi snapshot; tidak dapat diedit. Siap dicatat pembayarannya.
  - **Dibayar sebagian:** minimal 1 pegawai sudah ditandai **Dibayar**, tetapi belum semua.
  - **Lunas:** seluruh pegawai dalam periode sudah ditandai **Dibayar**.
  - **Dibatalkan:** periode berstatus **Final** (belum ada satu pun pegawai yang dibayar) yang dibatalkan oleh Owner dengan alasan wajib.

## 5. Aturan Perhitungan Penghasilan per Pegawai
Untuk setiap pegawai pada periode `[tanggal mulai .. tanggal selesai]`:
- **Gaji Pokok:** sesuai konfigurasi pegawai (snapshot saat Final).
- **Upah Harian:** `upah harian × jumlah hari kerja` (jumlah hari kerja bilangan bulat ≥ 0, default `0`, diinput manual pada Draft).
- **Komisi Layanan:** jumlah `commissionAmount` dari seluruh item bertipe **Layanan** yang diatribusikan ke pegawai tersebut pada transaksi berstatus **Tercatat** dalam rentang periode (jika pegawai berhak komisi layanan; jika tidak, `Rp0`).
- **Komisi Produk:** jumlah `commissionAmount` dari seluruh item bertipe **Produk** yang diatribusikan ke pegawai tersebut pada transaksi berstatus **Tercatat** dalam rentang periode (jika pegawai berhak komisi produk; jika tidak, `Rp0`).
- **Tips:** jumlah entri tips untuk pegawai tersebut dari seluruh transaksi berstatus **Tercatat** dalam rentang periode (jika pegawai berhak tips; jika tidak, `Rp0`).
- **Bonus:** input manual Rp ≥ 0 (+ catatan opsional).
- **Potongan:** input manual Rp ≥ 0 (+ catatan opsional).
- **Total Diterima (Take-Home Pay):**
  `max(0, Gaji Pokok + Upah Harian + Komisi Layanan + Komisi Produk + Tips + Bonus - Potongan)`
  *(Validasi: potongan tidak boleh membuat total diterima negatif).*
- Setiap nominal komisi dan tips menyimpan referensi daftar nomor transaksi (`TRX-...`) agar dapat ditelusuri (*traceability*).

## 6. Pembayaran per Pegawai & Slip Gaji
- **Pencatatan Pembayaran (pada status Final / Dibayar sebagian):**
  - Owner memilih pegawai yang belum dibayar → klik **Tandai Dibayar**.
  - Input: **Metode bayar** (`Tunai` atau `Transfer`), **Tanggal bayar** (default hari ini), **Catatan** (opsional), dan **Lampiran** (opsional — foto/gambar JPG/PNG/WebP maks. 5 MB dengan preview, ganti, dan hapus; tersedia untuk Tunai maupun Transfer).
  - Setelah tersimpan, status pegawai berubah menjadi **Dibayar** (beserta preview lampiran jika ada), dan status periode otomatis diperbarui (**Dibayar sebagian** atau **Lunas** jika semua pegawai sudah dibayar).
- **Slip Gaji (Cetak / Simpan PDF):**
  - Tersedia per pegawai pada detail penggajian (status Final / Dibayar sebagian / Lunas).
  - Memuat: nama usaha, nomor & rentang periode, nama/posisi/jabatan pegawai, rincian seluruh komponen penghasilan (yang bernilai > 0 + gaji pokok/upah harian jika aktif), potongan, **Total Diterima**, serta status/tanggal/metode pembayaran (tanpa lampiran).
  - Menggunakan dialog cetak browser (dapat disimpan sebagai PDF).

## 7. Pembatalan (Void) & Dampak Lintas Modul
- **Hapus Draft:** periode berstatus **Draft** dapat dihapus permanen setelah konfirmasi.
- **Void Periode Final:**
  - Hanya Owner, hanya jika status **Final** dan **belum ada pegawai yang dibayar**.
  - **Alasan wajib** diisi pada dialog konfirmasi.
  - Status berubah menjadi **Dibatalkan** (alasan, waktu, pelaku tersimpan); catatan tidak dihapus.
  - Jika sudah ada minimal 1 pegawai yang **Dibayar** (status **Dibayar sebagian** atau **Lunas**), periode **tidak dapat di-void**.
- **Dampak ke Modul Transaksi (`transactions.md`):**
  - Pembatalan (*void*) transaksi penjualan **diblokir** jika tanggal transaksi berada dalam rentang periode penggajian yang berstatus **Final**, **Dibayar sebagian**, atau **Lunas** (pesan jelas bahwa transaksi sudah masuk periode penggajian final).
  - Jika periode masih **Draft** atau sudah **Dibatalkan**, transaksi tetap dapat di-void mengikuti aturan stok di `stock.md`; Draft penggajian akan memperbarui angka saat disinkronkan / dibuka.
- **Dampak ke Modul Pegawai (`employees.md`):**
  - Form tambah/edit dan detail Pegawai dilengkapi bagian **Konfigurasi Penghasilan** sesuai §3.

## 8. Alur Layar & Prinsip UI/UX
Mengikuti standar `list-kit`:
1. **Daftar Penggajian:**
   - **Hero card** (warna brand) menampilkan ringkasan sesuai filter: total nilai penggajian (tidak termasuk Dibatalkan), jumlah periode, dan rincian status (Lunas / Belum lunas).
   - Toolbar 1 baris di mobile (Search + Filter sheet + tombol `+` Buat Periode); dropdown inline di tablet/desktop.
   - Filter: **Status** (default: aktif / non-Dibatalkan, opsi Semua / Draft / Final / Dibayar sebagian / Lunas / Dibatalkan) dan **Tahun / Periode**.
   - Daftar: tabel di tablet, kartu ringkas 2 baris di mobile (rentang periode + total gaji; jumlah pegawai + badge status).
2. **Buat Periode Baru (Dialog):**
   - Mengikuti tipe periode usaha di Pengaturan (mis. pilih **Bulan** untuk tipe Bulanan, rentang tanggal otomatis terisi), catatan opsional → klik **Buat Draft**.
3. **Detail Periode Penggajian:**
   - `backNav` polos (`← Penggajian`) + card identitas periode (`PAY-...`, rentang tanggal, badge status, total beban gaji, progres pembayaran `X/Y pegawai dibayar`).
   - Banner alasan jika **Dibatalkan**.
   - Daftar pegawai dalam periode:
     - **Desktop/Tablet:** tabel (`Pegawai`, `Gaji & Harian`, `Komisi & Tips`, `Bonus / Potongan`, `Total Diterima`, `Status`, `Aksi`).
     - **Mobile:** card ringkas 2 baris saja (`Nama` + `Total Diterima`; `Posisi · Jabatan` + badge status/`Atur`, tanpa teks breakdown panjang).
     - Pada **Draft**: tap pegawai membuka sheet edit **Hari kerja**, **Bonus**, **Potongan**, serta melihat rincian otomatis komisi & tips (dengan referensi transaksi *collapsible*); tombol **Sinkronkan Transaksi**, **Hapus Draft**, dan **Finalisasi Penggajian**.
     - Pada **Final / Dibayar sebagian / Lunas**: tap pegawai membuka rincian komponen + referensi transaksi (*collapsible*) + form **Tandai Dibayar** (dengan **Lampiran** opsional) dan **Cetak Slip Gaji**.
   - Action bar bawah: aksi utama sesuai status (**Finalisasi** pada Draft; **Batalkan Periode** hanya pada Final yang belum ada pembayaran).

## 9. Catatan Implementasi Prototype
- Store in-memory baru (`services/payroll-store.js`) terhubung langsung ke `employeeStore` dan `posStore`.
- Seed dummy awal (mis. 1 periode bulan sebelumnya berstatus **Lunas**) agar daftar Penggajian tidak kosong saat dibuka, sambil tetap memungkinkan Owner langsung membuat Draft untuk bulan berjalan (Desember 2026) yang otomatis menarik transaksi dari `posStore`.
- Role Owner disimulasikan; konfigurasi periode default usaha sementara memakai default **Bulanan** hingga modul Pengaturan dibuat.
