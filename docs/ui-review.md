# UI parity review — v0.3 / 14 Desember 2026

Baseline: commit 4815fd6 (v0.2), frontend-foundation.md v0.3, services-products.md v0.1, dan UI Kit chat termasuk revisi notification. Audit dibatasi pada lean requirements SalonPOS; tidak ada screen-spec package SCR/CPY/GWT GroApp.

## Temuan dan tindakan
| ID | Severity | File | Gap v0.2 | Perbaikan v0.3 | Status |
|---|---|---|---|---|---|
| UI-01 | Medium | components/data-display.js, styles/components.css, pages/catalog.js | Status dot saja, stok beda markup | Shared statusLabel dengan semantic background, label, dan icon; stock dipakai di tablet, HP, detail | Fixed |
| UI-02 | Medium | components/forms.js, pages/catalog.js | Komisi checkbox, custom disabled terlihat | commissionFields radio Default usaha / Komisi khusus; custom hidden dan disabled ketika default; sync tanpa reset draft | Fixed |
| UI-03 | Medium | pages/catalog.js, styles/responsive.css | Nama/kategori dua kolom di HP | identity-fields satu kolom <=767px; harga dan stok tetap compact | Fixed |
| UI-04 | Medium | components/feedback.js, pages/catalog.js | Toast tidak bisa dismiss | Tombol close dengan aria-label dan touch target; dismiss tanpa rerender form | Fixed |
| UI-05 | Medium | components/overlays.js, styles/components.css, styles/responsive.css | Pilihan stok kurang konsisten | Outline icon, selection title dan chevron; handle bottom sheet khusus HP; dialog tablet | Fixed |
| UI-06 | Medium | styles/base.css, styles/components.css | Input mewarisi font bold; error notice/status mendapat margin dari class error | Input weight 400, textarea min 80px; error margin hanya untuk container error | Fixed |
| UI-07 | High | ui-kit.html, pages/ui-kit.js, tools/build_preview.py | UI Kit chat terpisah dari kode aplikasi | Galeri memakai shared component exports/styles dan createCatalog langsung di Form/Data; standalone previews dibangun dari source yang sama | Fixed |
| UI-08 | Low | components/data-display.js, pages/ui-kit.js | Pagination, date picker, state belum demo | Kontrol native date, pagination, loading/empty/error dan retry didemokan; bukan penambahan business scope | Fixed untuk galeri |

## Verifikasi
- 11 kelompok smoke test katalog lulus; data dummy, filter, layanan, detail/edit/riwayat, aktivasi, tambah, komisi fixed, gambar, navigasi, bundle.
- 6 kelompok UI Kit lulus; aksi/stepper/status/toast, form/draft/date, filter/data states/pagination, empat semantic notification/dialog/selection, responsive layout dan touch target, bundle.
- 0 JavaScript page errors pada dua suite. Viewport katalog 1280x800, 820x1180, 1024x1366, 390x844, 320x640; galeri 1280x800, 820x1180, 390x844, 320x640. Screenshot tablet actions dan HP form/feedback diperiksa; konflik margin error diperbaiki dan kedua suite dijalankan ulang.
- Token Muted Cocoa, centered FAB, aturan harga pokok/stok read-only, fungsi dan seed katalog dipertahankan. Detail produk tetap full page.

## Masih terbuka
- [ ] User visual review dari HTML aktual; belum klaim pixel-perfect terhadap simulasi chat.
- [ ] Verifikasi Plus Jakarta Sans pada browser dengan akses font; pengujian lokal memakai fallback karena Google Fonts diblokir.
- [ ] Audit aksesibilitas penuh (screen reader, fokus seluruh flow, contrast semua state) dan device fisik.
- [ ] Integrasikan pagination, state jaringan/backend, native date format dan quantity stepper ke modul terkait bila requirement disetujui. Hak akses role dan PWA/Capacitor belum diimplementasikan.

Jangan menutup Frontend Foundation sebelum user review. Modul Stok belum dimulai. Galeri bukan menu operasional dan perubahan data dummy tidak menjadi data produksi.

## Revisi soft border — 14 Desember 2026

Feedback pengguna melalui GitHub Pages: border field dan filter terlalu kontras; standar soft border disetujui tanpa garis bawah gelap. Default token `#D4D4D8` (outline merata), focus `#79584B`, error `#A33F35`, read-only/disabled `#E6E6EA`. Preferensi kontras tinggi sistem memakai `#89898F`. Tidak mengubah business rules. Hasil pengujian build lokal: 11/11 kelompok katalog, 6/6 kelompok UI Kit, 0 runtime errors; tes tambahan lulus untuk keseragaman empat sisi, filter, field tablet/HP, focus, validasi dan `prefers-contrast`. Kedua bundle cocok dengan build yang diuji. Font eksternal diblokir di lingkungan pengujian; review visual pengguna, audit kontras non-teks default dan perangkat fisik tetap terbuka. Belum memverifikasi deployment GitHub Pages.
