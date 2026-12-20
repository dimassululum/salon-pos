# Modul 03 — Pegawai

Status: Scope dan business rules umum disepakati; seluruh desain master Pegawai disepakati; prototype master diimplementasikan. Desain konfigurasi penghasilan menunggu Modul Penggajian.

## Objective
Mengelola master pegawai sebagai dasar atribusi penjualan dan penghasilan, terpisah dari proses penghitungan serta pembayaran gaji.

## Scope dan business rules
- Pegawai merupakan entitas bisnis, bukan akun aplikasi. Satu outlet pada MVP; akun pegawai, absensi, shift, administrasi HRIS dan penghapusan permanen tidak termasuk scope.
- Modul Pegawai hanya untuk owner. Kasir tetap dapat memilih pegawai aktif dalam transaksi dan melihat identitas pegawai pada transaksi, tanpa akses konfigurasi penghasilan.
- Fitur: daftar, tambah, detail, edit, aktifkan/nonaktifkan, penambahan master posisi dan jabatan dari form, konfigurasi dasar penghasilan, histori konfigurasi internal. Tidak ada submenu tambahan, statistik penggajian, atau riwayat pembayaran gaji di modul ini.
- Master: ID internal stabil; nama wajib; posisi, jabatan, nomor HP, tanggal mulai bekerja, dan catatan opsional. Nama pegawai yang sama diperbolehkan.
- Posisi dan jabatan merupakan dua dropdown master terpisah dan independen; masing-masing opsional, maksimal satu nilai per pegawai, dan dapat ditambahkan langsung dari form. Default posisi: Barber, Hair Stylist, Kasir, Manajer. Default jabatan: Junior, Senior, Expert. Nama master tidak boleh duplikat dalam jenis master yang sama (abaikan kapitalisasi dan spasi di awal/akhir). Posisi dan jabatan tidak menentukan hak akses aplikasi, tarif komisi, atau skema penghasilan. Pengelolaan master lebih lanjut dibahas di Pengaturan.
- Pegawai baru otomatis aktif; status dikelola dari detail, bukan di form tambah. Nonaktif tidak tersedia untuk transaksi baru; dapat diaktifkan kembali. Histori transaksi dan hak penghasilan yang telah diperoleh tidak hilang akibat perubahan status atau data master.
- Gaji pokok dan upah harian dapat digunakan bersamaan. Arah konfigurasi dasar penghasilan langsung per pegawai, bukan global enable/disable. Histori perubahan konfigurasi dan waktu berlaku disimpan internal. Rincian field dan perilaku konfigurasi dibahas pada desain form dan Modul Penggajian; tidak ada halaman histori konfigurasi tersendiri.
- Tarif komisi tidak diatur pada pegawai: mengikuti default usaha atau override master layanan/produk. Satu pegawai per item layanan; satu transaksi dapat melibatkan beberapa pegawai. Atribusi penjualan produk opsional, maksimal satu pegawai per item produk. Aktivitas stok nonpenjualan tidak menghasilkan komisi.
- Satu periode penggajian default untuk usaha. Penggajian menghitung dan mencatat gaji, upah, komisi, tips, bonus, potongan serta pembayaran; bukan master pegawai. Perubahan master tidak mengubah nominal historis transaksi atau penggajian final.
- Detail kelayakan komisi/tips per pegawai, konfigurasi komponen penghasilan, default komponen, basis nominal gaji, waktu efektif perubahan, prorata, penyesuaian dan reversal payroll dibahas lebih lanjut pada modul terkait; tidak dianggap final. Tidak ada override tarif komisi per pegawai. Dasar diskon, kuantitas dan pembulatan komisi mengikuti pembahasan Kasir.

## Desain UI — Daftar Pegawai (disepakati)
- Judul Pegawai, tanpa statistik card.
- Toolbar: pencarian nama/posisi/jabatan, dropdown Status (Aktif, Nonaktif, Semua status; default Aktif), dropdown Posisi (default Semua posisi), dropdown Jabatan (default Semua jabatan), CTA + Tambah Pegawai. Filter dan pencarian berlaku bersamaan; urut nama A–Z.
- Tablet: tabel Nama pegawai, Posisi, Jabatan, Status, Aksi (ikon mata menuju halaman detail). Smartphone: compact list dua baris identitas di kiri (nama, lalu posisi · jabatan bila ada), status Aktif/Nonaktif di kanan tepat sebelum ikon mata. Hilangkan tanda strip dan pemisah untuk nilai opsional kosong hanya pada daftar mobile; teks dapat wrap, tanpa horizontal scroll.
- Footer jumlah pegawai yang sesuai filter. Jika hasil kosong, tampilkan empty state dan Reset filter (pencarian kosong, status Aktif, semua posisi, semua jabatan). Jika belum ada pegawai, empty state dengan CTA Tambah Pegawai.
- Pegawai baru muncul bila sesuai filter; pegawai yang dinonaktifkan tidak muncul pada filter Aktif.
- Tidak menampilkan foto, nomor HP, tanggal mulai bekerja, nominal penghasilan atau performa penjualan pada daftar. Aksi edit dan status melalui halaman detail.
- Gunakan app shell, shared components dan design tokens aktual (Muted Cocoa, Plus Jakarta Sans, soft border), tablet first, smartphone responsive, Android first, Capacitor-ready. Simulasi desain telah disetujui.

- Penyesuaian kolom, filter dan pencarian posisi/jabatan mengikuti pemisahan master pada desain Tambah Pegawai; layout toolbar responsif perlu diverifikasi saat review desain.

## Desain UI — Tambah Pegawai (disepakati)
- Halaman form terpisah, header back dan judul Tambah Pegawai. Shared formpanel, input, dropdown, textarea, tombol Batal dan Simpan; tablet dua kolom (nama dan catatan lebar penuh, posisi/jabatan serta HP/tanggal berdampingan), smartphone satu kolom.
- Field: Nama pegawai (wajib), Posisi (opsional), Jabatan (opsional), Nomor HP (opsional), Tanggal mulai bekerja (opsional), Catatan (opsional, textarea penuh). Nomor HP menggunakan input telepon; tanggal menggunakan date picker. Tidak ada foto, ID yang diisi user, status, atau tarif komisi pada form.
- Dropdown posisi dan jabatan masing-masing mempunyai opsi tambah master baru. Pilihan tersebut menampilkan input nama baru pada form, wajib diisi bila dipilih; tolak nama duplikat dalam master yang sama. Master baru disimpan bersama pegawai dan tersedia bagi pegawai lain setelah simpan berhasil.
- Validasi inline; nama tidak boleh kosong setelah trim, draft dipertahankan jika validasi gagal. Nama pegawai yang sama diperbolehkan.
- Batal/back dengan perubahan belum disimpan meminta konfirmasi buang perubahan; tanpa perubahan kembali ke daftar. Simpan berhasil: pegawai otomatis aktif, toast berhasil, menuju Detail Pegawai.
- Pendaftaran master pegawai tidak mensyaratkan skema penghasilan. Konfigurasi dasar penghasilan tetap menjadi arah scope namun desainnya ditunda hingga pembahasan Modul Penggajian; tidak ditampilkan dalam form ini.

## Desain UI — Detail Pegawai dan status (disepakati)
- Halaman detail terpisah dengan header back dan judul Detail Pegawai. Satu panel informasi; nama pegawai sebagai heading, status Aktif/Nonaktif di samping nama.
- Tampilkan Posisi dan Jabatan sebagai dua field terpisah, Nomor HP, Tanggal mulai bekerja (format tanggal Indonesia); gunakan layout detail dua kolom responsif. Field opsional kosong ditampilkan sebagai strip (—). Catatan ditampilkan bila tersedia.
- Aksi Edit Pegawai (primary) dan Nonaktifkan (destructive outlined) atau Aktifkan (secondary outlined). Pegawai nonaktif tetap dapat diedit.
- Kedua perubahan status menggunakan confirmation dialog bersama; nonaktif menjelaskan pegawai tidak tersedia pada transaksi baru, histori transaksi dan penghasilan tetap tersimpan; aktif menjelaskan pegawai kembali tersedia untuk transaksi baru. Tidak meminta alasan nonaktif. Konfirmasi sukses mengubah status pada detail dan menampilkan toast; batal tidak mengubah data.
- Back kembali ke daftar dengan pencarian/filter sebelumnya. Tidak ada foto, tab, statistik, riwayat transaksi/gaji, nominal komisi, atau konfigurasi penghasilan (desain konfigurasi ditunda hingga Modul Penggajian).
- Gunakan shared detail display, status label, actions, confirmation dialog, feedback dan tokens aktual.

## Desain UI — Edit Pegawai (disepakati)
- Form yang sama dengan Tambah Pegawai, judul Edit Pegawai; field berisi data terkini termasuk Posisi dan Jabatan terpisah. Tombol Simpan disabled bila tidak ada perubahan.
- Validasi dan penambahan master baru sama seperti Tambah; pegawai nonaktif dapat diedit. Simpan mempertahankan ID dan status, memperbarui data master, menampilkan toast dan kembali ke detail.
- Batal/back tanpa perubahan kembali ke detail; perubahan belum disimpan meminta konfirmasi buang perubahan, termasuk saat navigasi keluar modul. Batal dialog mempertahankan draft.
- Perubahan master tidak menghitung ulang komisi atau penggajian final. Tidak ada halaman histori jabatan/posisi khusus pada MVP.

## Implementasi prototype
- Shared app shell dan komponen existing, employee store in-memory terpisah, master posisi/jabatan ber-ID independen. Seed dummy dan role owner simulasi; autentikasi/persistence belum ada. Store menyediakan daftar pegawai aktif minimal untuk integrasi Kasir mendatang; Kasir/Transaksi/Penggajian belum terimplementasi.
- Konfigurasi penghasilan, histori tarif dan integrasi payroll belum dibangun karena desainnya ditunda sampai Modul Penggajian. Tidak ada tarif komisi pada master pegawai.
- Native date input; nomor HP opsional tanpa validasi format ketat. Tidak menambah larangan tanggal mendatang yang belum disepakati.

## Checkpoint
- [x] Scope dan business rules umum.
- [x] Desain Daftar Pegawai.
- [x] Desain Tambah Pegawai.
- [x] Desain Detail Pegawai.
- [x] Desain aktivasi/deaktivasi.
- [x] Desain Edit Pegawai.
- [x] Implementasi master Pegawai dan routing melalui shared components.
- [ ] Verifikasi browser/perangkat dan deployment live (lihat hasil pengujian).
- [x] Desain dan implementasi konfigurasi penghasilan pada pembahasan Penggajian (`payroll.md` §3).
