# Product Overview — SalonPOS

Status: Disepakati (v0.2) — penyesuaian scope Layanan & Produk dan Stok

## 1. Product Vision

Menjadi aplikasi POS yang sederhana, fleksibel, dan mudah digunakan oleh pemilik salon dan barbershop untuk mengelola transaksi penjualan serta penggajian pegawai.

## 2. Problem Statement

- Pencatatan transaksi masih dilakukan secara manual.
- Pemilik usaha kesulitan memantau performa penjualan.
- Kontribusi penjualan setiap pegawai sulit ditelusuri.
- Perhitungan gaji dan komisi membutuhkan proses manual.
- Setiap usaha memiliki kebijakan penggajian yang berbeda.

## 3. Target User

Target usaha: salon dan barbershop skala kecil hingga menengah, dengan satu outlet pada MVP.

| Pengguna | Kebutuhan utama |
|---|---|
| Owner | Memantau bisnis dan mengelola penggajian. |
| Kasir | Mencatat transaksi pelanggan dengan cepat. |

Satu pengguna dapat merangkap beberapa tanggung jawab, misalnya owner sekaligus kasir. Pegawai merupakan entitas bisnis yang dikelola dalam aplikasi; akun pegawai belum diperlukan pada MVP.

## 4. Product Scope

Fokus awal produk adalah pencatatan transaksi penjualan dan penggajian pegawai, didukung pengelolaan persediaan sederhana dan pencatatan biaya pemakaian bahan operasional.

| Modul | Objective |
|---|---|
| Dashboard | Memberikan gambaran performa usaha. |
| Kasir | Mempermudah pencatatan transaksi penjualan. |
| Transaksi | Mengelola dan menelusuri transaksi yang telah dicatat. |
| Layanan & Produk | Mengelola master layanan dan produk, termasuk informasi stok dan riwayat stok per produk. |
| Stok | Mengelola persediaan sederhana melalui submenu Restock, Pemakaian Operasional, dan Koreksi Stok. Detail requirement belum difinalisasi. |
| Pegawai | Mengelola data pegawai. |
| Penggajian | Mempermudah perhitungan dan pencatatan penghasilan pegawai. |
| Pengaturan | Mengakomodasi konfigurasi dan kebijakan masing-masing usaha. |

### Keputusan awal lintas modul

- Transaksi dicatat setelah layanan selesai (direct checkout).
- Satu pegawai per item layanan; satu transaksi dapat melibatkan beberapa pegawai.
- Skema penggajian dapat dikonfigurasi pada level usaha.
- Komponen penghasilan yang dapat diaktifkan atau dinonaktifkan: gaji pokok, upah harian, komisi layanan, komisi produk, bonus, tips, dan potongan.
- Periode penggajian: mingguan, dua mingguan, dan bulanan; bukan harian.
- Upah harian dihitung berdasarkan jumlah hari kerja yang diinput saat penggajian. Bonus dan potongan diinput manual; komisi dan tips bersumber dari transaksi.
- Komisi mendukung persentase dan nominal tetap, dengan default usaha dan override per layanan atau produk.

Detail business rules dan mekanisme operasional difinalisasi pada requirement masing-masing modul.

## 5. Product Boundary

### In Scope (MVP)

- Pencatatan penjualan dan pembayaran.
- Master layanan, produk, dan pegawai.
- Basic inventory: stok awal, restock, pemakaian operasional per kemasan, koreksi stok, riwayat pergerakan, dan WAC; detail modul Stok dibahas terpisah.
- Perhitungan komisi dan gaji.
- Riwayat transaksi dan penggajian.
- Laporan operasional.
- Konfigurasi usaha.
- Operasional satu outlet; akses aplikasi untuk owner dan kasir.

### Out of Scope (MVP)

- Appointment dan booking, manajemen antrean, serta open order.
- Inventory management lanjutan (supplier, purchase order, gudang, BOM, atau pemakaian bahan per layanan).
- Absensi pegawai dan penjadwalan shift.
- Membership dan loyalty.
- Integrasi payment gateway dan akuntansi.
- Perhitungan pajak dan BPJS payroll.
- Akun pegawai.
- Operasional multi-outlet, termasuk manajemen outlet, outlet switcher, konfigurasi khusus outlet, laporan konsolidasi, dan hak akses antar-outlet.

Out of scope berarti belum menjadi fokus pengembangan awal, bukan dikecualikan secara permanen.

## 6. Product Principles

| Prinsip | Penjelasan |
|---|---|
| Simplicity First | Menghindari kompleksitas yang tidak diperlukan pengguna. |
| Configurable | Perbedaan kebijakan usaha diakomodasi melalui konfigurasi, bukan perubahan source code. |
| Operational First | Mengutamakan kemudahan dan kecepatan operasional sehari-hari. |
| Responsive | Dapat digunakan melalui desktop, tablet, dan smartphone. |
| Multi-tenant Ready | Arsitektur mendukung isolasi data antarusaha, dengan pendekatan awal satu usaha per deployment. |
| Data Traceability | Perhitungan penghasilan dapat ditelusuri hingga sumber transaksinya. |
| Extensible without Overengineering | Mendukung ekspansi multi-outlet dan multi-tenant di masa depan tanpa menambah kompleksitas operasional MVP. |

### Arah arsitektur

Single-outlet, multi-outlet ready. Rancangan data membedakan entitas Business dan Outlet, dengan business_id dan outlet_id pada entitas yang relevan. Pada MVP, satu business dan satu default outlet digunakan secara otomatis tanpa menu manajemen outlet. Pembagian kepemilikan data dan kebijakan lintas outlet difinalisasi pada rancangan modul terkait; kesiapan arsitektur tidak berarti fitur multi-outlet telah diimplementasikan.

### Pendekatan pengembangan

- Prototype mensimulasikan satu usaha dan satu outlet menggunakan data dummy.
- Website hanya menampilkan aplikasi, bukan requirement.
- Requirement ringkas per modul, termasuk business rules; tidak ada feature inventory terpisah.
- Google Drive menjadi tempat penyimpanan requirement, source code, dan backup versi. Hosting website terpisah; belum dikonfigurasi.
- Diskusi → Simulasi → Sepakat → Simpan → Deploy. Perubahan disimpan setelah disepakati.
