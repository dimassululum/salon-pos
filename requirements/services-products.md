# Modul 01 — Layanan & Produk

Status: Disepakati (v0.1)

## Objective

Memudahkan owner mengelola master layanan dan produk yang digunakan dalam transaksi penjualan, termasuk harga, kategori, komisi dan informasi persediaan produk. Pemeliharaan stok operasional dipisahkan ke modul Stok.

## Functional Requirements

### Daftar layanan dan produk

- Satu menu Layanan & Produk dengan dua tab terpisah: Layanan dan Produk. Tidak ada tab Semua.
- Tab Layanan tidak menggunakan stats card. Tab Produk menampilkan Total produk, Stok menipis, dan Stok habis; kartu dapat diklik untuk memfilter daftar. Angka mengikuti filter status; kartu Total produk mereset filter stok.
- Kedua tab menyediakan pencarian nama/kategori, dropdown Status (Aktif, Nonaktif, Semua; default Aktif), dan dropdown Kategori (default Semua kategori). Status berada di kiri Kategori, pada toolbar yang sama. Tombol tambah sesuai tab.
- Daftar layanan menampilkan nama, kategori, harga jual, komisi, status dan aksi detail berupa ikon mata. Daftar produk menambahkan gambar/placeholder, harga pokok (WAC) dan stok beserta indikatornya.
- Aksi detail membuka halaman detail item. Tidak ada aksi pergerakan stok pada daftar maupun detail produk.

### Penyesuaian compact list smartphone (disepakati)
- Layanan: nama dan kategori di kiri, status Aktif/Nonaktif di kanan sebelum ikon mata. Harga jual dan komisi berada dalam satu baris informasi di bawah identitas, dapat wrap pada layar sempit.
- Produk: thumbnail tetap di kiri; nama dan kategori di samping thumbnail, status Aktif/Nonaktif di kanan sebelum ikon mata. Harga jual, jumlah stok dan indikator Menipis/Habis berada di area finansial bawah, sejajar dengan identitas; HPP dan komisi di baris berikutnya.
- Padding item 12 px, touch target aksi 48 px, tidak mengecilkan font/touch target untuk memaksa satu baris. Teks panjang dapat wrap, tanpa horizontal scroll. Tabel tablet, filter, detail, dan business rules tidak berubah.

### Tambah dan edit layanan

| Field | Ketentuan |
|---|---|
| Nama layanan | Wajib |
| Kategori | Pilih kategori yang ada atau buat kategori baru |
| Harga jual | Wajib, Rupiah |
| Deskripsi | Opsional |
| Komisi | Default usaha atau khusus; persentase atau Rupiah |

Nama dan kategori berdampingan. Form tambah tidak menampilkan status aktif; layanan baru otomatis aktif.

### Tambah dan edit produk

| Field | Ketentuan |
|---|---|
| Gambar produk | Opsional |
| Nama produk | Wajib |
| Kategori | Pilih kategori yang ada atau buat kategori baru |
| Harga beli | Wajib, harga per unit/kemasan |
| Harga jual | Wajib, Rupiah |
| Stok awal | Wajib, bilangan bulat nonnegatif, default 0 |
| Deskripsi | Opsional |
| Komisi | Default usaha atau khusus; persentase atau Rupiah |

- Nama dan kategori berdampingan (dua kolom); harga beli, harga jual dan stok awal berdampingan (tiga kolom). Gambar opsional dan deskripsi berada terpisah; bagian komisi ringkas tanpa estimasi komisi.
- Tidak ada field tipe penggunaan, satuan, minimum stok per produk, atau status aktif pada form tambah.
- Pada form edit, harga pokok dan stok saat ini ditampilkan sebagai read-only. Perubahan stok dan pembaruan WAC dilakukan melalui modul Stok, bukan edit master.

### Detail dan status

- Detail layanan: informasi layanan, komisi, status, deskripsi bila ada, serta aksi Edit dan Aktifkan/Nonaktifkan.
- Detail produk: informasi produk, gambar, harga pokok, harga jual, stok, komisi, status, deskripsi bila ada, aksi Edit dan Aktifkan/Nonaktifkan; diikuti riwayat stok produk tersebut (tanggal, aktivitas, jumlah perubahan, harga/unit saat pergerakan, dan stok akhir).
- Detail produk tidak berisi form/action Restock, Pemakaian Operasional atau Koreksi Stok. Ketiga aktivitas tersebut memiliki submenu dan form sendiri di modul Stok.

## Business Rules

- Satu item termasuk satu master (layanan atau produk). Kategori dapat dibuat sendiri; katalog tidak membutuhkan varian, barcode atau supplier pada MVP.
- Item baru otomatis aktif. Semua layanan dan produk aktif tersedia di kasir, tanpa klasifikasi produk jual/operasional. Stok yang tersedia menentukan apakah produk dapat dijual; aturan validasi transaksi dibahas di modul Kasir.
- Harga jual master merupakan harga default di kasir dan dapat disesuaikan saat transaksi (Editable Price).
- Komisi item mengikuti default usaha atau override khusus. Default tipe persentase dan nilai mengikuti konfigurasi usaha untuk jenis item terkait; jika default usaha memakai nominal Rupiah, item yang mengikuti default ikut memakai tipe tersebut. Komisi khusus mendukung persentase atau Rupiah. Tidak ada estimasi komisi pada form.
- Harga dan komisi yang dicatat pada transaksi lama tidak diubah oleh edit master; detail basis diskon dan mekanisme snapshot difinalisasi pada modul Kasir/Penggajian.
- Produk tidak menggunakan field satuan; pencatatan stok dalam unit/kemasan utuh. Pemakaian bahan operasional dicatat manual per kemasan, bukan per ml/gram atau per layanan. Semua produk dapat digunakan untuk operasional.
- Batas stok menipis seragam untuk semua produk: 1–5 unit (MVP); stok habis = 0. Tidak ada konfigurasi minimum per produk.
- Harga beli saat pendaftaran menjadi harga pokok awal. WAC (moving weighted average cost) dihitung otomatis saat restock: (stok lama × harga pokok lama + jumlah masuk × harga beli baru) / stok setelah restock. Jika stok awal sebelum restock nol, gunakan harga beli restock. Harga pokok digunakan untuk HPP dan biaya pemakaian operasional; detail pencatatan dan pembulatan dibahas pada modul Stok.
- Pengeluaran produk untuk operasional berbeda dari penjualan; biaya tidak dihitung dua kali. Riwayat pergerakan tetap dapat ditelusuri pada detail produk.
- Pengelolaan status melalui aktivasi/deaktivasi. Penghapusan permanen tidak termasuk simulasi final ini; kebijakan penghapusan bila diperlukan dibahas terpisah.

## Related Screens

| Screen | Keterangan |
|---|---|
| Daftar Layanan | Tab Layanan, tanpa statistik |
| Tambah Layanan | Form terpisah |
| Edit Layanan | Form master layanan |
| Detail Layanan | Informasi dan aksi status/edit |
| Daftar Produk | Tab Produk, tiga statistik stok/katalog |
| Tambah Produk | Form compact, gambar opsional |
| Edit Produk | Stok dan WAC read-only |
| Detail Produk | Informasi dan riwayat stok |

Prototype: `prototype/index.html` (simulasi interaktif data dummy, belum deployment). UI clean/compact, Plus Jakarta Sans, minim teks pendamping. Filter status berupa dropdown di kiri kategori; aksi pada tabel menggunakan ikon mata.

## Open Questions / Dependency

- Modul Stok: restock, pemakaian operasional, koreksi stok, riwayat, pembulatan dan pencatatan WAC; belum difinalisasi.
- Modul Kasir dan Penggajian: validasi penjualan berdasarkan stok, basis komisi terhadap diskon, mekanisme snapshot, dan atribusi komisi.
- Modul Pengaturan: nilai default komisi usaha dan kebijakan akses. Angka 30% layanan dan 5% produk pada simulasi hanya dummy.
