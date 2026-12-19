# 00A — Frontend Foundation & Design System

Versi: 0.5 | 14 Desember 2026
Status: Baseline desain disepakati; UI Kit integration v0.3 dan revisi soft border disepakati; review visual pengguna dan pengujian perangkat nyata masih terbuka.

## 1. Arah pengembangan

- Tablet First; smartphone dan desktop tetap didukung.
- Android First; arsitektur web yang dapat dikembangkan menuju PWA dan Capacitor. Belum ada keputusan framework production.
- Frontend modular HTML, CSS, JavaScript. Prototype dikembangkan bertahap menuju aplikasi fungsional; bukan langsung aplikasi production.
- Gaya clean, minimal, compact; Plus Jakarta Sans; minim teks pendamping. Tema light Muted Cocoa; detail token pada bagian 4.
- Requirement dan business rules Layanan & Produk yang sudah final tetap berlaku.

## 2. App Shell & Navigasi

### Tablet landscape

Sidebar dengan label menu, dapat diringkas menjadi icon sidebar. Menu: Dashboard, Kasir, Transaksi, Layanan & Produk, Stok, Pegawai, Penggajian, Pengaturan.

Stok expandable dengan submenu Restock, Pemakaian Operasional, dan Koreksi Stok. Daftar menggunakan tabel; form 2–3 kolom sesuai ruang; detail full page.

### Tablet portrait

Icon sidebar (navigation rail). Submenu Stok diakses melalui menu pilihan. Daftar menggunakan tabel, form 2–3 kolom sesuai ruang, detail full page.

### Smartphone

Bottom navigation dengan lima posisi berjarak seimbang, urutan kiri ke kanan:

| Posisi | Label | Fungsi |
|---|---|---|
| 1 | Beranda | Dashboard |
| 2 | Transaksi | Riwayat transaksi yang sudah tercatat |
| 3 | Tambah (+) | Membuka form transaksi baru (Kasir) |
| 4 | Stok | Restock, Pemakaian Operasional, Koreksi Stok |
| 5 | Menu | Layanan & Produk, Pegawai, Penggajian, Pengaturan |

- CTA Tambah berupa tombol lingkaran di tengah bottom bar (centered FAB), sedikit menonjol ke atas, dengan ikon plus dan label Tambah. Bukan floating button di kanan bawah.
- Dua menu navigasi di masing-masing sisi CTA. Tidak ada menu Kasir terpisah pada bottom bar.
- CTA langsung membuka Kasir, tanpa menu pilihan tambahan. Bottom bar disembunyikan saat membuat transaksi. Detail behavior setelah simpan ditetapkan bersama modul Kasir/Transaksi; usulan awal menuju detail transaksi.
- Stok memiliki menu pilihan menuju ketiga submenu. Menu berisi modul lain sesuai tabel.
- Daftar data memakai compact list, bukan tabel lebar yang harus digeser horizontal. Form 1–2 kolom sesuai ruang; detail full page; kontrol touch-friendly.
- Nama Beranda pada smartphone merujuk ke Dashboard, bukan modul baru.

### Perbedaan Kasir dan Transaksi

Kasir adalah workspace pembuatan transaksi baru: pemilihan layanan/produk, pegawai, diskon, pembayaran. Transaksi adalah daftar/riwayat transaksi yang telah tercatat dan akses detail. Requirement rinci masing-masing belum difinalisasi.

## 3. Rencana struktur frontend

Di dalam `prototype/`: `index.html`, `components/`, `layouts/`, `pages/`, `styles/`, `services/`, `utils/`, `data/`, `assets/`. Struktur ini menjadi dasar refactor v0.2; lihat checkpoint implementasi pada bagian 6.

## 4. Design Tokens v0.1

Arah visual: clean, compact, modern, neutral. Gunakan komposisi visual Petrol Teal yang disukai pengguna dengan primary Muted Cocoa, bukan tema earthy atau krem dominan. Warna utama disepakati 12 Desember 2026. Tidak ada theme selector untuk MVP.

### Color tokens

| Token | HEX | Penggunaan |
|---|---|---|
| Primary | `#79584B` | Primary CTA, centered FAB, active navigation |
| Primary hover/pressed | `#624539` | Interaction state |
| Primary soft | `#F2EBE8` | Selected background, icon accent |
| Background | `#F7F7F7` | App canvas |
| Surface / on primary | `#FFFFFF` | Card, form, tabel / teks di atas primary |
| Text primary | `#242429` | Teks utama |
| Text secondary | `#66716A` | Teks sekunder |
| Border subtle | `#E6E6EA` | Separator dekoratif |
| Border control (default) | `#D4D4D8` | Outline 1 px seragam pada input, dropdown, filter, textarea dan outlined action |
| Border control (preferensi kontras tinggi) | `#89898F` | Keempat sisi seragam ketika sistem meminta `prefers-contrast: more` |
| Disabled | `#A1AAA2` | Kontrol nonaktif |
| Success | `#39734D` | Status berhasil |
| Warning | `#8D6018` | Peringatan, stok menipis |
| Error | `#A33F35` | Kesalahan, stok habis |
| Info | `#3566A8` | Informasi |

Primary, soft, background, surface mengikuti palet Muted Cocoa yang disetujui; hover dan token pelengkap adalah keputusan implementasi awal, bukan pilihan eksplisit pengguna. Status harus memiliki label, bukan warna saja. Prioritaskan surface putih dan latar netral; gunakan primary secara terbatas untuk aksi utama dan state aktif. Focus ring primary dengan offset yang terlihat. Audit WCAG AA seluruh state tetap terbuka; border default yang soft tidak diklaim memenuhi kontras non-teks 3:1 bila batas tersebut diperlukan untuk mengenali kontrol.

### Border interaction states (revisi disepakati 14 Desember 2026)

- Default: outline 1 px `#D4D4D8` seragam pada keempat sisi; tanpa garis bawah yang lebih gelap. Berlaku global untuk input, textarea, dropdown, filter, secondary/outlined button, back, dan outline komponen terkait.
- Focus: border Muted Cocoa `#79584B` pada field aktif, dengan focus-visible ring yang sudah ada. Error: semantic red `#A33F35`. Disabled/read-only: border subtle `#E6E6EA`.
- Mode kontras tinggi: `#89898F` hanya saat preferensi sistem `prefers-contrast: more`; ini keputusan implementasi untuk membantu aksesibilitas tanpa mengubah tampilan default. Border soft default memiliki kontras rendah pada putih; audit non-teks tetap terbuka.
- UI Kit dan aplikasi memakai token/CSS bersama. Kedua standalone preview diregenerasi; tidak ada perubahan business rule, layout, typography atau navigasi.

### Typography

Font Plus Jakarta Sans (fallback sans-serif); tabular numerals untuk data angka. Ukuran CSS px, line-height body sekitar 1.5.

| Role | Size | Weight |
|---|---:|---:|
| Page title | 24 px (smartphone 22 px) | 700 |
| Section heading | 20 px | 700 |
| Item heading | 16 px | 600 |
| Body | 14 px | 400 |
| Label/caption | 12 px | 500 |
| Metric | 28 px (compact smartphone 24 px) | 700 |

### Spacing dan radius

- Spacing: 4, 8, 12, 16, 20, 24, 32 px.
- Radius: 6 px input/button; 8 px card/table; 12 px dialog; 24 px bottom sheet; lingkaran penuh untuk FAB.
- Border tipis sebagai separator; shadow terbatas pada FAB, dropdown, overlay bila diperlukan.

### Ukuran komponen (CSS px)

| Komponen | Tablet | Smartphone |
|---|---:|---:|
| Button | 44 | 48 |
| Input/dropdown | 44 | 48 |
| Icon action touch area | 44 | 48 |
| Table row/list item minimum | 56 | 64 |
| Page padding | 24 | 16 |
| Icon standar | 20 | 24 |
| Bottom navigation | - | 64 + safe area |
| Centered FAB | - | 56 |

Ikon outline konsisten, satu primary CTA per konteks, label/helper text seperlunya. Prioritaskan keterbacaan, touch target dan efisiensi operasional. Jangan menambah dekorasi, gradient, atau card statistik tanpa kebutuhan.

## 5. Reusable Components v0.1

Disepakati 12 Desember 2026. Gunakan UI Kit bersama, dengan Design Tokens Muted Cocoa dan ukuran responsif yang sudah disepakati. Inventory berikut adalah baseline implementasi MVP; bukan klaim bahwa semua komponen sudah dibuat atau diuji.

| Group | Komponen |
|---|---|
| Actions | Primary, secondary, text, destructive, icon button, centered FAB |
| Form | Text input, currency input, number input, dropdown, radio, checkbox, textarea, date picker, quantity stepper |
| Data display | Table, compact list, metric card, status label, pagination |
| Navigation | Sidebar, navigation rail, bottom navigation, tabs, back button |
| Filtering | Search, dropdown filter, quick filter |
| Overlay | Confirmation dialog, selection dialog, bottom sheet |
| Feedback | Toast, inline validation, inline alert, loading, empty state, error state |

### Behavior

- Satu primary CTA per konteks; secondary untuk aksi pendukung, destructive untuk tindakan berisiko, disabled ketika aksi belum tersedia. Icon action memakai label aksesibel dan touch target sesuai token. Ikon mata membuka detail full page untuk katalog; detail dialog dalam UI Kit hanya contoh komponen, bukan perubahan requirement.
- Form validation: error inline di bawah field terkait, pertahankan input saat validasi gagal. Field read-only berbeda dari disabled. Form kompleks full page. Detail validasi bisnis mengikuti requirement modul.
- Tablet menggunakan tabel, smartphone compact list. Search dan filter tersedia pada keduanya. Untuk katalog, status di kiri kategori; quick filter statistik produk mengikuti ketentuan yang telah disepakati. Jangan mengubah business rules katalog.
- Standar compact list master mobile (revisi disepakati): identitas di kiri, status aktif/nonaktif di kanan sebelum ikon detail, metadata finansial di area bawah bila ada. Padding 12 px, touch target aksi 48 px; teks panjang dan metadata dapat wrap. Thumbnail dipertahankan bila diperlukan, status stok dipisahkan dari status master. Berlaku untuk Pegawai, Layanan, Produk dan sebagai baseline master list berikutnya; compact list riwayat/transaksi tidak diubah.
- Confirmation dialog untuk aksi berisiko; selection dialog pada tablet dan bottom sheet untuk pilihan singkat pada smartphone. Modal perlu fokus keyboard, dismiss yang sesuai konteks, dan pemulihan fokus.
- Toast untuk keberhasilan sederhana; inline error/alert untuk kegagalan atau pesan kontekstual; loading saat memproses; empty dan error state dibedakan, dengan aksi reset atau retry sesuai konteks. Status dilengkapi teks, bukan hanya warna.

### Notification / inline alert (revisi disepakati)

Icon dan title menggunakan semantic color yang senada dengan soft background masing-masing jenis notifikasi, bukan title hitam seragam. Deskripsi memakai teks netral `#45454D` agar mudah dibaca. Gunakan title semibold, icon outline, dan radius 6 px sesuai contoh. Muted Cocoa tetap untuk aksi dan navigasi.

| Jenis | Title dan icon | Background | Contoh title |
|---|---|---|---|
| Success | `#39734D` | `#EAF3EC` | Berhasil |
| Warning | `#8D6018` | `#FFF4DB` | Stok menipis |
| Error | `#A33F35` | `#FCEBEA` | Gagal menyimpan |
| Info | `#3566A8` | `#EAF1FB` | Informasi |

Warna netral deskripsi adalah keputusan implementasi untuk keterbacaan. Audit kontras seluruh pasangan, focus states dan screen reader dilakukan pada implementasi. Toast tetap komponen terpisah dari inline alert.

### Rencana file bersama

- `components/actions.js`, `forms.js`, `data-display.js`, `filters.js`, `navigation.js`, `overlays.js`, `feedback.js`.
- `styles/tokens.css`, `base.css`, `components.css`, `responsive.css`.
- Nama file merupakan rancangan implementasi yang dapat disesuaikan saat refactor. UI Kit chat adalah simulasi, bukan source code production. Date picker, pagination dan navigasi lengkap belum didemonstrasikan; verifikasi saat implementasi.

## 6. Checkpoint implementasi frontend v0.2

- Source modular ES modules, tanpa framework/build dependency eksternal: `app.js`, `layouts/app-shell.js`, `pages/catalog.js`, `components/`, `styles/`, `services/catalog-store.js`, `data/catalog.js`, `utils/`. `tools/build_preview.py` membuat preview HTML tunggal dari source modular.
- Breakpoint awal: smartphone <768 CSS px; rail 768–1023 px dan portrait sampai 1200 px; sidebar label pada viewport lain yang lebih besar. Ini keputusan implementasi awal, belum diuji pada perangkat fisik.
- Semua alur katalog baseline dipertahankan; termasuk status di kiri kategori, quick filter, upload gambar opsional, komisi default/khusus, riwayat stok, WAC dan stok read-only saat edit. Konfirmasi status dan inline validation mengikuti UI Kit. Smartphone menggunakan compact list dan riwayat stok tanpa tabel lebar.
- Navigasi Stok menggunakan submenu expandable pada sidebar, selection dialog pada rail, bottom sheet pada smartphone. Kasir dan modul lain yang belum difinalisasi masih placeholder.
- Pengujian Chromium/Playwright: 11 kelompok smoke test lulus, tanpa runtime JS error; viewport 1280×800, 820×1180, 1024×1366, 390×844, 320×640. Tes menggunakan intercept resource lokal (localhost diblokir di lingkungan tes) dan fallback font karena font eksternal diblokir. Bukan audit aksesibilitas penuh atau pengujian perangkat nyata.
- Shared components yang dipakai katalog dan shell telah dimodularkan; date picker, pagination, behavior stepper lintas modul, dan error/loading yang terhubung data riil belum lengkap. Data dummy in-memory reset saat reload; backend, role/permission, transaksi, restock/WAC, PWA, Capacitor dan deployment belum diimplementasikan.
- Source lama `prototype/index.html` tetap dipertahankan. Checkpoint baru: [SalonPOS-frontend-v0.2.zip](https://drive.google.com/file/d/1yafWHmGFfmd-QNaovStcVR9hhyteIuWa/view) dan [SalonPOS-preview-v0.2.html](https://drive.google.com/file/d/1pPwgQZAJdhXDi1GW1GfsSu7AXMSHs63X/view), disimpan terpisah di folder prototype. Preview dibuka setelah diunduh; bukan deployment.

## 7. Checkpoint

- [x] Arah pengembangan tablet/mobile disepakati.
- [x] App Shell & Navigasi tablet dan smartphone disepakati sementara.
- [x] Design Tokens v0.1 (Muted Cocoa).
- [x] Reusable Components v0.1 (termasuk revisi notification).
- [x] Refactor frontend modular dan migrasi Layanan & Produk (prototype v0.2).
- [x] Responsive smoke testing browser (11 kelompok tes).
- [ ] Review visual pengguna, pengujian perangkat nyata, dan audit aksesibilitas lengkap.

Prototype katalog final sebelumnya tetap menjadi baseline fungsi dan tidak ditimpa. Source modular v0.2 merupakan prototype, bukan aplikasi production. Modul Stok, Kasir, Transaksi dan modul lain belum difinalisasi. Breakpoint awal perlu diuji pada perangkat nyata; hak akses navigasi per role, behavior form/detail lintas modul, token pelengkap, dan aksesibilitas seluruh state masih perlu diverifikasi.
