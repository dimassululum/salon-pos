# Modul 02 — Stok

Versi: 1.0 | 14 Desember 2026
Status: Disepakati — business rules, seluruh desain UI dan keputusan teknis MVP. Prototype frontend v0.4 diimplementasikan; verifikasi browser dan review visual masih terbuka.

## Objective

Memudahkan owner/kasir mencatat pergerakan persediaan, menjaga akurasi jumlah dan harga pokok produk, serta menyediakan dasar HPP penjualan dan biaya pemakaian operasional.

Baseline: [Product Overview](overview.md), [Layanan & Produk](services-products.md), dan [Frontend Foundation](frontend-foundation.md). GitHub branch main adalah single source of truth. Tidak mengubah business rules Modul 01.

## 1. Scope dan aturan umum

- Tiga submenu: Restock, Pemakaian Operasional, Koreksi Stok. Tidak menambah submenu riwayat stok tersendiri.
- Single outlet pada MVP, multi-outlet ready; seluruh aktivitas menggunakan default outlet usaha. Tidak ada supplier, purchase order, gudang, BOM, satuan alternatif, pemakaian per ml/gram atau per layanan.
- Semua produk dapat digunakan untuk operasional, tanpa tipe produk jual/operasional. Produk aktif tersedia di kasir sesuai validasi stok; produk nonaktif tidak dapat dijual.
- Stok dihitung dalam unit/kemasan utuh, bilangan bulat nonnegatif. Stok menipis 1–5 unit; habis 0. Stok negatif tidak diizinkan.
- Ketiga aktivitas mendukung multi-item: satu transaksi minimal satu produk, dapat memuat beberapa produk; setiap item mempunyai pergerakan stok dengan referensi transaksi yang sama.
- Stok awal dari pendaftaran produk di Modul 01 juga tercatat sebagai pergerakan apabila jumlahnya lebih dari nol. Stok dan harga pokok tidak dapat diedit melalui master.
- Nomor transaksi otomatis (format Restock: RST-000001; Pemakaian Operasional: OPS-000001; Koreksi Stok: ADJ-000001).
- Transaksi langsung tercatat saat berhasil disimpan, tanpa draft tersimpan atau approval. Data transaksi tercatat tidak dapat diedit atau dihapus permanen.
- Simpan tanggal aktivitas dan waktu aktual pencatatan secara terpisah, serta identitas pencatat. Perubahan stok, nilai persediaan dan riwayat harus berhasil atau gagal sebagai satu kesatuan; validasi stok terkini dilakukan kembali saat simpan.
- Akses: owner dan kasir dapat melakukan Restock serta Pemakaian Operasional. Koreksi Stok dan pembatalan hanya owner. Implementasi autentikasi dan konfigurasi akses mengikuti modul terkait.

## 2. Restock

Menambah persediaan melalui pembelian/penerimaan produk.

- Tanggal wajib; default hari ini, dapat backdate, tidak dapat tanggal mendatang. Stok dan WAC mengikuti urutan aktual penyimpanan, bukan urutan tanggal yang dipilih. Tidak menghitung ulang HPP transaksi terdahulu.
- Hanya produk aktif yang dapat dipilih, termasuk yang stoknya nol. Satu produk hanya satu baris dalam transaksi.
- Jumlah masuk wajib, bilangan bulat minimal 1; default 1 ketika produk dipilih.
- Harga beli wajib diinput aktual, default kosong; Rp0 diperbolehkan untuk bonus, sampel, atau penerimaan gratis.
- Dua metode harga per item: harga per unit (default) dan harga total untuk seluruh jumlah item tersebut. Pada mode per unit, subtotal = jumlah × harga per unit. Pada mode total, subtotal mengikuti nominal total yang diinput, harga efektif per unit = subtotal / jumlah.
- Input harga dalam Rupiah nonnegatif utuh. Harga efektif per unit dapat berupa pecahan; gunakan subtotal aktual yang diinput sebagai dasar nilai persediaan, bukan hasil pembulatan harga efektif. Contoh: 12 unit dengan harga total Rp200.000 tetap bernilai Rp200.000.
- Gunakan harga pembelian bersih setelah diskon. Tidak ada field diskon/ongkos kirim terpisah; ongkos kirim dapat dimasukkan ke harga total jika ingin diperhitungkan. Tidak ada supplier, lampiran nota, termin atau status pembayaran.
- Subtotal per item dan total transaksi dihitung otomatis. Catatan transaksi opsional.
- Stok saat ini ditampilkan sebagai informasi pada form. Tidak menampilkan teks atau nilai WAC di form; perhitungan WAC otomatis saat transaksi berhasil disimpan.
- Restock menambah jumlah dan nilai persediaan. Pembelian persediaan bukan langsung beban pengurang laba; pengeluaran kas berbeda dari pengakuan biaya.

## 3. Pemakaian Operasional

Mengeluarkan produk dari persediaan untuk digunakan dalam kegiatan salon, bukan dijual.

- Semua produk dengan stok tersedia, termasuk produk nonaktif, dapat digunakan.
- Stok berkurang saat kemasan diambil/dialokasikan untuk operasional, bukan saat isinya habis.
- Jumlah pemakaian dalam unit utuh, minimal 1 dan tidak melebihi stok tersedia. Tidak ada stok negatif.
- Tanggal mengikuti Restock: default hari ini, backdate diperbolehkan, tidak boleh tanggal mendatang; tetap simpan waktu pencatatan aktual.
- Tidak ada alasan wajib; catatan opsional pada level transaksi.
- Biaya pemakaian = jumlah × WAC pada waktu pencatatan. Tidak ada pendapatan penjualan dan tidak mengubah WAC per unit.
- Form tidak menampilkan WAC per unit. Biaya pemakaian dihitung otomatis dan ditampilkan pada detail transaksi.
- Desain form/list/detail disepakati; lihat bagian 9.

## 4. Koreksi Stok

Menyesuaikan persediaan sistem dengan kondisi fisik aktual.

- Produk aktif dan nonaktif dapat dikoreksi.
- Tanggal hanya hari ini; tidak ada backdate atau tanggal mendatang.
- User memasukkan stok fisik aktual (bilangan bulat nonnegatif). Sistem menampilkan stok sistem dan menghitung selisih = stok fisik aktual − stok sistem.
- Koreksi dapat menambah atau mengurangi stok. Selisih nol tidak menghasilkan pergerakan stok.
- Alasan wajib per produk: Selisih stok fisik, Produk rusak, Produk hilang, Kedaluwarsa, Lainnya. Jika Lainnya, penjelasan wajib. Catatan umum transaksi opsional.
- Gunakan WAC terakhir yang valid untuk menilai perubahan persediaan. Koreksi tidak mengubah WAC.
- Jika sebenarnya ada pembelian yang belum dicatat, gunakan Restock, bukan Koreksi Stok. Koreksi bukan sarana mengganti harga pokok.
- Koreksi pengurangan merupakan kerugian persediaan, terpisah dari HPP dan pemakaian operasional. Perlakuan laporan untuk koreksi penambahan dibahas bersama Dashboard.
- Desain form/list/detail disepakati; lihat bagian 10.

## 5. Weighted Average Cost (WAC)

Gunakan moving weighted average cost per produk.

- Harga beli pada pendaftaran menjadi harga pokok awal.
- WAC setelah restock = (nilai persediaan sebelum restock + subtotal pembelian aktual) / (stok sebelumnya + jumlah masuk). Jika stok sebelumnya nol, WAC = subtotal pembelian / jumlah masuk.
- Penjualan, Pemakaian Operasional dan Koreksi Stok tidak mengubah WAC per unit dalam kondisi normal. Jika stok menjadi nol, pertahankan informasi WAC terakhir; restock berikutnya menggunakan harga pembelian efektif terbaru.
- Koreksi penambahan menggunakan WAC terakhir yang valid; harga Rp0 yang dicatat secara sah berbeda dari harga pokok yang tidak diketahui. Harga beli awal tetap menjadi dasar WAC meskipun stok awal nol. Rp0 yang dicatat secara sah valid. Jika harga pokok tidak valid/tidak diketahui, blokir aktivitas yang membutuhkan nilai tersebut dengan error; tidak ada field pengganti harga pokok di Koreksi Stok.
- Simpan presisi desimal yang memadai dan hindari pembulatan WAC ke Rupiah utuh pada setiap transaksi. WAC ditampilkan dalam Rupiah bulat; harga beli efektif pada detail Restock dapat ditampilkan sampai dua desimal sesuai simulasi.
- Simpan snapshot harga pokok yang digunakan pada penjualan, pemakaian dan koreksi; perubahan master/restock berikutnya tidak mengubah biaya transaksi lama.
- Gunakan presisi internal minimal enam angka desimal Rupiah; subtotal, biaya dan nilai persediaan dihitung dari nilai internal, bukan angka UI yang dibulatkan. Jika stok habis, nilai persediaan harus tepat nol; sisa pembulatan diselesaikan pada pengeluaran terakhir.

## 6. Pembatalan (Void)

- Hanya owner; aksi pengguna cukup Batalkan Transaksi dari detail.
- Berlaku untuk seluruh transaksi, bukan pembatalan sebagian item. Alasan pembatalan wajib.
- Sistem mengizinkan pembatalan hanya jika transaksi belum dibatalkan dan tidak ada pergerakan stok yang dicatat setelah transaksi tersebut pada **seluruh produk** yang terlibat. Pergerakan produk lain tidak menghalangi pembatalan.
- Validasi ulang kondisi tersebut saat konfirmasi. Jika memenuhi syarat, kembalikan jumlah stok dan nilai persediaan/WAC ke kondisi sebelum transaksi. Simpan jejak pembatalan/reversal tanpa menghapus catatan asli; status berubah menjadi Dibatalkan.
- Jika tidak memenuhi syarat, tampilkan pesan bahwa transaksi tidak dapat dibatalkan karena sudah terdapat pergerakan berikutnya. Tidak ada pembatalan parsial atau rekalkulasi HPP historis pada MVP.
- Koreksi Stok dapat digunakan untuk selisih fisik, tetapi bukan solusi untuk kesalahan harga pembelian atau klasifikasi biaya historis yang tidak bisa di-void. Ini batasan MVP yang disepakati.

## 7. Riwayat dan integrasi

- Setiap submenu memiliki daftar dan detail transaksi sendiri. Detail produk pada Layanan & Produk tetap menampilkan riwayat seluruh aktivitas produk: Stok Awal, Restock, Penjualan, Pemakaian Operasional, Koreksi Stok, dan jejak pembatalan.
- Riwayat per produk mengikuti format Modul 01: tanggal, aktivitas, perubahan jumlah, harga/unit pada pergerakan, stok akhir. Harga/unit Restock merepresentasikan harga pembelian efektif, bukan WAC baru; aktivitas keluar menggunakan snapshot WAC saat pergerakan. Simpan referensi transaksi, waktu aktual dan pelaku untuk traceability.
- Kasir: penjualan produk mengurangi stok saat transaksi berhasil, dengan validasi stok terkini dan snapshot HPP. Detail pembatalan penjualan mengikuti modul Kasir/Transaksi.
- Transaksi: referensi penjualan ke pergerakan stok; histori transaksi tetap dapat ditelusuri.
- Dashboard: nilai persediaan, HPP produk terjual, biaya pemakaian operasional, kerugian persediaan. Jangan menghitung restock kembali sebagai beban laba, atau menghitung pemakaian sebagai HPP penjualan. Untuk stok historis, gunakan urutan aktual pencatatan; desain laporan rinci belum difinalisasi.
- Penggajian: pergerakan stok nonpenjualan tidak memicu komisi.
- Pengaturan: kebijakan akses dan konfigurasi sesuai scope modul terkait.

## 8. Desain UI — Restock (disepakati)

Status: Desain interaktif di chat telah direview dan disetujui 14 Desember 2026. Berikut spesifikasi untuk merealisasikan desain tersebut; bukan implementasi HTML atau hasil pengujian.

### Pola visual

- Pakai app shell, design tokens dan shared components aktual (Muted Cocoa #79584B, Plus Jakarta Sans, border kontrol 1 px #D4D4D8 seragam, semantic feedback). Tablet First; smartphone responsive, Android First, Capacitor-ready.
- Navigasi Stok menggunakan submenu yang telah tersedia. Tablet menggunakan tabel dan full-page form/detail; smartphone compact list tanpa horizontal scroll. Bottom navigation smartphone tampil pada daftar, disembunyikan pada form/detail.
- Satu primary CTA per konteks; minim teks, tidak menambah statistik tanpa kebutuhan. Gunakan thumbnail/placeholder produk, ikon mata untuk detail, back button, date picker, search/filter, notification, toast, confirmation dialog dan selection overlay sesuai shared UI Kit.

### 8.1 Daftar Restock

- Judul Restock; tanpa stats card.
- Toolbar: pencarian nomor transaksi/nama produk; filter tanggal (default Bulan ini, Hari ini, Semua tanggal, Rentang tanggal); filter status (default Semua status, Tercatat, Dibatalkan); CTA + Tambah Restock.
- Rentang tanggal menampilkan Dari/Sampai. Filter menggunakan tanggal aktivitas; urutan default terakhir dicatat paling atas.
- Tablet: tabel Transaksi (nomor + tanggal), Produk (jumlah jenis dan unit), Total (Rupiah), Status, Aksi (ikon mata). Nomor transaksi dapat membuka detail.
- Smartphone: compact list dengan informasi yang sama dan ikon mata; bukan tabel lebar.
- Footer jumlah transaksi; empty state jika tidak ada hasil, aksi Reset filter. Tidak ada aksi edit/hapus langsung pada daftar.
- Sketsa struktur: judul → panel toolbar → tabel/compact list → footer.

### 8.2 Tambah Restock

- Full page dengan back button dan judul Tambah Restock.
- Panel form: Tanggal* (default hari ini) → Daftar produk dengan tombol + Tambah Produk → item produk → Catatan (opsional) → ringkasan total → Batal / Simpan.
- Awalnya daftar item kosong, dengan empty state. Setelah dipilih, tiap item menampilkan thumbnail/placeholder, nama, stok saat ini, ikon hapus item; jumlah masuk sebagai input pertama (default 1); pemilih metode Per unit / Total (default Per unit); field harga yang menyesuaikan metode (default kosong); subtotal otomatis. Tidak menampilkan WAC.
- Tablet: jumlah dan kelompok input metode/harga dapat berdampingan sesuai ruang. Smartphone: susunan vertikal/compact, touch-friendly.
- Jika beralih metode harga, pertahankan nominal ekuivalen bila dapat direpresentasikan tepat; jika tidak dapat direpresentasikan sebagai Rupiah utuh per unit, kosongkan input harga agar user mengisi ulang (behavior simulasi yang direview, tidak membulatkan diam-diam).
- Ringkasan Total Restock memuat jumlah jenis produk, total unit dan total Rupiah.
- Inline validation untuk tanggal, daftar produk kosong, jumlah dan harga; pertahankan draft saat validasi gagal. Simpan berhasil memunculkan toast dan menuju detail transaksi baru. Batal/back setelah mengisi data meminta konfirmasi membuang perubahan; tanpa perubahan kembali langsung ke daftar.

### 8.3 Pemilihan produk

- Selection dialog pada tablet, bottom sheet pada smartphone.
- Judul Pilih Produk, pencarian nama/kategori, checklist multi-select, thumbnail/placeholder, nama, kategori dan stok tersedia.
- Hanya produk aktif yang belum ada di form ditampilkan. Pilihan lintas pencarian tetap tersimpan selama overlay terbuka.
- CTA Tambahkan (jumlah pilihan), nonaktif jika tidak ada pilihan. Tambahkan produk terpilih sekaligus dan kembali ke form. Tutup overlay tanpa menambahkan jika dibatalkan.

### 8.4 Detail Restock

- Full page, read-only, back button dan judul Detail Restock.
- Header: nomor transaksi, tanggal aktivitas, status Tercatat/Dibatalkan. Informasi Dicatat oleh dan Waktu pencatatan.
- Daftar produk: nama, jumlah masuk, harga beli efektif/unit, subtotal, serta snapshot stok sebelum → sesudah. Tablet menggunakan tabel; smartphone compact list.
- Total Restock, jumlah jenis produk, total unit, dan catatan jika ada. Tidak perlu menampilkan WAC.
- Aksi Batalkan Transaksi (owner, hanya transaksi tercatat) menggunakan destructive outlined button. Jika sudah dibatalkan, tampilkan status dan alasan pembatalan; tidak ada aksi batal ulang.
- Konfirmasi pembatalan meminta alasan wajib dan menjelaskan bahwa stok/nilai persediaan dikembalikan. Tombol Kembali dan Ya, Batalkan. Jika tidak dapat dibatalkan, tampilkan error dan tombol Tutup.
- Void berhasil: tetap di detail, status diperbarui dan toast berhasil. Kembali dari detail menuju daftar Restock.

### 8.5 Catatan simulasi review

Simulasi chat menggunakan data dummy, mode Tablet/Smartphone, daftar dengan search/filter, tambah multi-item, kalkulasi subtotal/total, pemilihan produk, validasi, detail, void dan reset. Data hanya in-memory di simulasi; dialog digambarkan sebagai panel. Implementasi nantinya memakai overlay/shared components repository, tanpa kontrol device/reset dalam UI operasional. Simulasi tidak menghitung WAC internal dan bukan bukti pengujian implementasi. Spesifikasi UI ini menyimpan keputusan desain, bukan salinan runtime simulasi chat.

## 9. Desain UI — Pemakaian Operasional (disepakati)

Status: Desain interaktif di chat telah direview dan disetujui. Prototype v0.4 telah diimplementasikan. Gunakan pola visual, shared components, responsive layout dan navigasi yang sama dengan Restock (bagian 8), kecuali perbedaan di bawah.

### 9.1 Daftar Pemakaian Operasional

- Judul Pemakaian Operasional; tanpa stats card. Primary CTA + Tambah Pemakaian.
- Pencarian nomor transaksi/nama produk; filter tanggal (default Bulan ini, Hari ini, Semua tanggal, Rentang tanggal); filter status (default Semua status, Tercatat, Dibatalkan). Filter tanggal berdasarkan tanggal aktivitas, urutan terakhir dicatat paling atas.
- Tablet: Transaksi (nomor + tanggal), Produk (jumlah jenis dan unit), Total biaya, Status, Aksi (ikon mata). Nomor transaksi dapat membuka detail.
- Smartphone: compact list dengan informasi yang sama, tanpa horizontal scroll. Bottom navigation hanya pada daftar; form/detail full page.
- Footer jumlah transaksi dan empty state dengan Reset filter.
- Total biaya pada daftar adalah nilai biaya historis transaksi; status Dibatalkan tetap terlihat agar transaksi void tidak dianggap biaya aktif.
- Nomor transaksi otomatis OPS-000001, OPS-000002, dan seterusnya.

### 9.2 Tambah Pemakaian Operasional

- Full page dengan back button, judul Tambah Pemakaian Operasional, tanggal wajib (default hari ini, backdate diizinkan, tidak boleh tanggal mendatang).
- Daftar produk awal kosong; tombol + Tambah Produk membuka pemilihan multi-item. Satu produk satu baris.
- Tiap item menampilkan thumbnail/placeholder, nama, stok tersedia, penanda Nonaktif jika relevan, ikon hapus item, Jumlah pemakaian* (default 1) dan Sisa stok read-only yang dihitung otomatis. Tidak menampilkan harga, WAC, subtotal Rupiah atau total biaya pada form.
- Jumlah pemakaian wajib, bilangan bulat minimal 1 dan tidak melebihi stok tersedia. Berikan inline error bila tidak valid; sisa stok menampilkan tanda — jika jumlah tidak valid. Jika jumlah sama dengan stok tersedia, tampilkan warning "Stok akan habis setelah pemakaian." tanpa memblokir simpan.
- Catatan transaksi opsional; tidak ada alasan wajib. Ringkasan Total Pemakaian menampilkan jumlah jenis produk dan total unit saja.
- Batal / Simpan; validasi minimal satu produk dan tanggal/jumlah valid, pertahankan draft bila gagal. Validasi ulang stok terkini saat simpan; simpan secara atomik. Berhasil: toast dan menuju detail transaksi baru.

### 9.3 Pemilihan produk

- Selection dialog pada tablet, bottom sheet pada smartphone; judul Pilih Produk, pencarian nama/kategori, checklist multi-select, thumbnail/placeholder, nama, kategori, stok tersedia, penanda Nonaktif bila relevan.
- Produk aktif dan nonaktif dengan stok lebih dari nol dapat dipilih. Produk habis dan produk yang sudah masuk form disembunyikan. Tidak ada duplikasi item.
- Pilihan lintas pencarian tetap tersimpan selama overlay terbuka. CTA Tambahkan (jumlah pilihan) nonaktif jika belum ada pilihan; tambahkan sekaligus dengan jumlah awal 1. Tutup overlay tanpa perubahan bila dibatalkan.

### 9.4 Detail Pemakaian Operasional

- Full page read-only, back button, judul Detail Pemakaian Operasional, nomor, tanggal aktivitas, status, Dicatat oleh, Waktu pencatatan.
- Daftar produk: nama, jumlah pemakaian, Biaya/unit (snapshot WAC saat pencatatan, tidak diberi label WAC), subtotal biaya, snapshot stok sebelum → sesudah. Tablet tabel; smartphone compact list. Nilai Rupiah ditampilkan bulat mengikuti prinsip WAC; nilai historis tidak berubah akibat restock berikutnya.
- Ringkasan Total Biaya Pemakaian memuat jumlah jenis produk, total unit dan total biaya. Catatan ditampilkan jika ada.
- Aksi Batalkan Transaksi dan validasi Void sama seperti Restock (bagian 6 dan 8.4). Owner saja, alasan wajib, pembatalan seluruh transaksi, tidak boleh jika ada pergerakan berikutnya pada produk yang terlibat. Pembatalan mengembalikan stok dan nilai persediaan serta membalik biaya pemakaian; catatan asli tetap tersimpan. Detail transaksi Dibatalkan tetap memperlihatkan data historis dan alasan pembatalan.
- Simpan/void berhasil tetap menuju/berada di detail dengan toast. Kembali dari detail menuju daftar; batal/back dari form berisi perubahan meminta konfirmasi membuang data.

### 9.5 Catatan simulasi review

Simulasi chat menggunakan data dummy, mode Tablet/Smartphone, daftar dengan search/filter, tambah multi-item, validasi stok dan warning habis, pemilihan produk nonaktif yang masih memiliki stok, detail biaya, void dan reset. Data hanya in-memory, biaya menggunakan harga pokok dummy; overlay digambarkan sebagai panel. Implementasi nanti menggunakan shared components dan mekanisme persediaan yang sama lintas modul. Tidak ada kontrol device/reset simulasi pada UI operasional. Ini spesifikasi desain yang disepakati, bukan source code atau bukti pengujian.

## 10. Desain UI — Koreksi Stok (disepakati)

Status: Desain interaktif di chat dan sembilan poin review telah disetujui. Prototype v0.4 telah diimplementasikan. Gunakan pola visual, shared components, responsive layout dan navigasi yang sama dengan Restock (bagian 8) dan Pemakaian Operasional (bagian 9), kecuali perbedaan berikut.

### 10.1 Daftar Koreksi Stok

- Judul Koreksi Stok; tanpa stats card. Primary CTA + Tambah Koreksi Stok.
- Pencarian nomor transaksi/nama produk; filter tanggal (default Bulan ini, Hari ini, Semua tanggal, Rentang tanggal); filter status (default Semua status, Tercatat, Dibatalkan). Filter tanggal berdasarkan tanggal aktivitas, urutan terakhir dicatat paling atas.
- Tablet: Transaksi (nomor + tanggal), Produk (jumlah jenis yang dikoreksi), Selisih stok, Status, Aksi (ikon mata). Nomor transaksi dapat membuka detail. Smartphone: compact list dengan informasi yang sama, tanpa horizontal scroll.
- Tampilkan jumlah penambahan dan pengurangan secara terpisah dengan tanda +/− dan warna semantik, bukan hanya selisih bersih. Tidak ada nominal Rupiah pada daftar. Footer jumlah transaksi dan empty state dengan Reset filter.
- Nomor otomatis ADJ-000001, ADJ-000002, dan seterusnya.

### 10.2 Tambah Koreksi Stok

- Full page dengan back button, judul Tambah Koreksi Stok, tanggal hari ini read-only (tidak bisa backdate atau tanggal mendatang).
- Daftar produk awal kosong; tombol + Tambah Produk membuka pemilihan multi-item. Satu produk satu baris.
- Tiap item menampilkan thumbnail/placeholder, nama, kategori, penanda Nonaktif jika relevan dan ikon hapus item. Stok sistem read-only dan Stok fisik aktual* berdampingan sesuai ruang. Stok fisik aktual default kosong, bukan 0 atau stok sistem; user wajib memasukkan bilangan bulat nonnegatif secara eksplisit.
- Selisih dihitung otomatis = stok fisik aktual − stok sistem. Tampilkan tanda + untuk penambahan, − untuk pengurangan, 0 jika sama, dan — jika belum diisi/tidak valid. Gunakan warna semantik disertai angka/tanda.
- Untuk item dengan selisih nonnol, alasan koreksi wajib dipilih, tanpa default: penambahan menawarkan Selisih stok fisik dan Lainnya; pengurangan menawarkan Selisih stok fisik, Produk rusak, Produk hilang, Kedaluwarsa dan Lainnya. Jika Lainnya, penjelasan wajib. Jika perubahan jumlah membuat alasan sebelumnya tidak relevan, reset alasan dan minta pilih ulang.
- Untuk penambahan, tampilkan informasi singkat: jika berasal dari pembelian yang belum dicatat, gunakan Restock. Tidak ada harga, WAC, atau nilai Rupiah dalam form.
- Jika selisih nol, tampilkan informasi bahwa produk tidak akan dicatat sebagai koreksi; tidak meminta alasan untuk item tersebut. Item tanpa selisih otomatis dikecualikan dari transaksi tersimpan dan riwayat pergerakan; user tidak perlu menghapusnya manual.
- Catatan transaksi opsional. Ringkasan Total Koreksi menampilkan jumlah produk dengan selisih, total unit bertambah dan total unit berkurang secara terpisah, serta informasi jumlah item tanpa selisih yang akan dikecualikan.
- Batal / Simpan. Validasi minimal satu produk dengan selisih nonnol, seluruh input stok fisik terisi valid, serta alasan/penjelasan lengkap untuk item yang dikoreksi. Jika seluruh produk memiliki selisih nol, transaksi tidak dapat disimpan. Pertahankan draft saat validasi gagal.
- Validasi ulang stok sebelum simpan. Jika stok produk berubah sejak nilai stok sistem ditampilkan untuk pengisian koreksi, jangan menyimpan atau menghitung ulang selisih diam-diam. Tampilkan warning Stok telah berubah, produk terdampak, stok sebelumnya dan stok terkini, serta aksi Periksa Kembali. Tetap di form, pertahankan draft dan minta user memeriksa kembali stok fisik produk terdampak sebelum menyimpan. Implementasi harus mencegah konflik pada saat simpan secara atomik.
- Simpan berhasil: toast dan menuju detail transaksi baru.

### 10.3 Pemilihan produk

- Selection dialog pada tablet, bottom sheet pada smartphone; judul Pilih Produk, pencarian nama/kategori, checklist multi-select, thumbnail/placeholder, nama, kategori, stok tersedia, penanda Nonaktif bila relevan.
- Semua produk dapat dipilih, aktif maupun nonaktif, termasuk stok nol; kecuali produk yang telah ada di form.
- Pilihan lintas pencarian dipertahankan selama overlay terbuka. CTA Tambahkan (jumlah pilihan) nonaktif jika belum ada pilihan; tambahkan sekaligus dengan stok fisik aktual dan alasan kosong. Tutup overlay tanpa perubahan bila dibatalkan.

### 10.4 Detail Koreksi Stok

- Full page read-only, back button, judul Detail Koreksi Stok, nomor, tanggal aktivitas, status Tercatat/Dibatalkan, Dicatat oleh, Waktu pencatatan.
- Daftar produk: nama dan alasan/penjelasan koreksi, snapshot stok sebelum → sesudah, selisih bertanda +/−, nilai koreksi bertanda +/− dan biaya/unit berdasarkan snapshot WAC. Tablet tabel; smartphone compact list. Nilai historis tidak berubah akibat aktivitas berikutnya.
- Ringkasan Koreksi memisahkan Penambahan stok (unit dan Rupiah) dan Pengurangan stok (unit dan Rupiah); tampilkan Perubahan nilai persediaan bersih (nilai penambahan dikurangi pengurangan) dan jumlah produk. Selisih bersih bukan otomatis kerugian usaha. WAC tidak berubah karena koreksi.
- Catatan jika ada. Aksi Batalkan Transaksi dan validasi Void mengikuti bagian 6 dan 8.4: hanya owner, alasan wajib, seluruh transaksi, tidak boleh jika terdapat pergerakan berikutnya pada produk terlibat. Kembalikan jumlah/nilai persediaan dan simpan reversal. Transaksi Dibatalkan tetap menampilkan data historis dan alasan pembatalan.
- Simpan/void berhasil menuju/tetap pada detail dengan toast. Kembali dari detail menuju daftar; batal/back dari form berisi perubahan meminta konfirmasi membuang data. Bottom navigation smartphone tampil pada daftar, disembunyikan pada form/detail.

### 10.5 Catatan simulasi review

Simulasi chat menggunakan data dummy, mode Tablet/Smartphone, daftar dengan search/filter, tambah multi-item, pemilihan semua status stok, validasi stok aktual, alasan kontekstual, penanganan selisih nol, ringkasan nilai koreksi, detail, void dan reset. Data in-memory, biaya menggunakan harga pokok dummy; overlay digambarkan sebagai panel. Validasi konflik stok telah disetujui sebagai requirement tetapi belum disimulasikan. Tidak ada kontrol device/reset pada UI operasional. Ini spesifikasi desain yang disepakati, bukan source code atau bukti pengujian.

## 11. Arsitektur prototype (disepakati)

- Satu shared stock engine dan satu sumber data persediaan yang terintegrasi dengan katalog: validasi, WAC, stock movement, snapshot biaya, pembatalan/reversal. Modul Kasir kelak menggunakan mekanisme yang sama.
- Stok, WAC, indikator stok dan riwayat pada Layanan & Produk diperbarui segera setelah transaksi tersimpan atau dibatalkan. Ketiga submenu memakai data persediaan terkini yang sama.
- Pertahankan in-memory store; reload mengembalikan data dummy awal. Tidak menambahkan database, Local Storage, autentikasi, PWA atau Capacitor pada checkpoint ini. Prototype menggunakan konteks owner; hak akses aktual mengikuti modul terkait.
- Implementasikan dengan shared components yang ada, termasuk multi-product selection, layout tablet/smartphone, form/detail dan feedback. Regenerate kedua standalone preview, lakukan functional dan regression testing, commit dan verifikasi GitHub Pages.

## 12. Checkpoint dan dependency

- [x] Multi-item transaction untuk ketiga aktivitas.
- [x] Business rules utama Restock, Pemakaian Operasional, Koreksi Stok, WAC, pembatalan dan integrasi.
- [x] Review desain interaktif Restock: daftar, form, pemilihan produk, detail, navigasi dan void.
- [x] Review desain interaktif Pemakaian Operasional: daftar, form, pemilihan produk, validasi, detail, navigasi dan void.
- [x] Review desain interaktif Koreksi Stok: daftar, form, pemilihan produk, alasan kontekstual, selisih nol, validasi konflik, detail, navigasi dan void.
- [x] Detail teknis presisi, pembulatan/rekonsiliasi WAC, kondisi tanpa WAC valid, dan arsitektur in-memory disepakati. Rincian laporan dan pembatalan penjualan mengikuti modul terkait.
- [x] Final review requirement keseluruhan sebelum implementasi.
- [x] Implementasi prototype dengan shared components dan regenerate kedua standalone preview.
- [x] Pengujian logika stock engine (10 kelompok) dan integrasi JavaScript dengan harness DOM (6 kelompok).
- [ ] Pengujian browser Playwright/Chromium, regresi katalog/UI Kit, verifikasi GitHub Pages dan review visual pengguna. Lihat [catatan development](../docs/stock-development.md).

Requirement v1.0 disepakati sebelum development; status pengujian dan deployment dicatat terpisah.
