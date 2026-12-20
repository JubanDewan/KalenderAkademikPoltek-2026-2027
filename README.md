# Kalender Akademik 2026/2027 Politeknik Negeri Batam

Aplikasi web statis untuk menelusuri jadwal akademik Politeknik Negeri Batam Tahun Akademik 2026/2027 secara langsung dari berkas `data.json`, tanpa langkah build dan tanpa dependensi runtime.

![Pratinjau desktop mode terang dan ponsel potret mode gelap Kalender Akademik Politeknik Negeri Batam 2026/2027](dokuentasi/readme-hero.png)

## Ringkasan isi data

Seluruh jadwal dibaca langsung dari `data.json` dengan cakupan:

- 62 agenda akademik dari Juli 2026 sampai dengan September 2027 (15 bulan).
- 2 semester: Semester Ganjil 2026/2027 (31 agenda) dan Semester Genap 2026/2027 (31 agenda).
- 6 kategori agenda: Administrasi & Registrasi, Perkuliahan & Akademik, Ujian & Evaluasi, Libur & Hari Nasional, Admisi & Pendaftaran Mahasiswa, serta Kegiatan Kemahasiswaan & Wisuda.

## Fitur utama

- Urutan tata letak potret-utama yang mengikuti alur baca ponsel: ringkasan agenda terdekat, hari terpilih dan agenda bulan ini, linimasa 15 bulan (`Jul 26` s.d. `Sep 27`), filter tampilan/semester/kategori, kalender atau daftar agenda, kotak pencarian di bawah kalender, serta tombol ekspor `.ics` dan cetak di bagian bawah halaman.
- Dua mode tampilan: kalender bulanan (mulai hari Senin) dan daftar agenda kronologis per bulan.
- Filter semester, kategori, dan pencarian langsung pada nama kegiatan, keterangan, kategori, maupun nama bulan, disertai penghitung hasil langsung dan state kosong yang bisa direset dalam satu klik.
- Dialog rincian agenda yang menampilkan rentang tanggal, durasi, status relatif terhadap hari ini, serta ekspor berkas `.ics` (RFC 5545) baik per agenda maupun seluruh hasil filter.
- Animasi perpindahan elemen berbasis compositor (`transform` dan `opacity`): indikator geser FLIP pada tab dan filter semester, pergeseran kalender mengikuti arah bulan dengan posisi scroll tetap terkunci, stagger daftar maksimal 6 item, transisi dialog `@starting-style`, dan degradasi bertingkat saat `prefers-reduced-motion: reduce` aktif.
- Tema terang dan gelap yang otomatis mengikuti pengaturan sistem (`prefers-color-scheme`) tanpa toggle manual, rasio kontras WCAG AA, navigasi keyboard penuh, dan tampilan cetak (`@media print`).

## Pratinjau antarmuka

### Alur potret ponsel (375px)

![Tiga tahap tampilan potret ponsel: ringkasan atas, linimasa dan filter mode gelap, serta kalender, pencarian, dan tombol ekspor di bagian bawah](dokuentasi/readme-mobile-flow.png)

### Mode terang dan mode gelap desktop (otomatis mengikuti sistem)

| Mode terang (November 2026) | Mode gelap (Agustus 2026) |
| --- | --- |
| ![Kalender mode terang bulan November 2026](dokuentasi/readme-light.png) | ![Kalender mode gelap bulan Agustus 2026](dokuentasi/readme-dark.png) |

### Daftar agenda kronologis dan dialog rincian `.ics`

![Tampilan daftar agenda kronologis dan dialog rincian agenda dengan tombol ekspor .ics](dokuentasi/readme-views.png)

### Pencarian langsung dan state kosong

![Hasil pencarian kata kunci ATS di bawah kalender dan tampilan state kosong dengan tombol reset](dokuentasi/readme-search-filter.png)

### Tata letak tablet (768px)

![Tampilan tablet 768px bagian atas dengan kartu ringkasan 2 kolom dan bagian bawah dengan kotak cari serta tombol ekspor dan cetak](dokuentasi/readme-tablet.png)

Tangkap layar penuh lainnya tersimpan di folder [`dokuentasi/`](dokuentasi/).

## Struktur berkas

```text
.
├── index.html          # Struktur HTML semantik, state loading/error/empty, dan dialog native
├── styles.css          # Token desain 3 lapis, tema sistem terang/gelap, animasi, responsif, dan print
├── app.js              # Pemuat data.json, kalender, animasi FLIP/WAAPI, filter, pencarian, dan ekspor .ics
├── data.json           # Sumber data jadwal akademik 2026/2027
├── app.test.mjs        # 8 tes unit bawaan Node.js (node:test)
├── DESIGN.md           # Dokumentasi palet warna terverifikasi, tipografi, animasi, dan keputusan desain
├── README.md           # Dokumentasi repositori
└── dokuentasi/         # Gambar pratinjau README dan tangkap layar pengujian
```

## Menjalankan secara lokal

Karena browser membatasi `fetch("./data.json")` saat berkas dibuka langsung lewat protokol `file://`, jalankan lewat server statis lokal:

```bash
python -m http.server 8765
```

Lalu buka `http://localhost:8765` di browser. Jika `index.html` tetap dibuka langsung dari Explorer tanpa server, halaman error menyediakan tombol **Pilih data.json lokal** agar jadwal tetap bisa dimuat.

## Menjalankan tes

Proyek ini memakai runner bawaan Node.js tanpa paket tambahan:

```bash
node --test app.test.mjs
```

Tes memeriksa normalisasi 62 agenda dan 15 bulan, perhitungan agenda lintas bulan, filter semester/kategori/pencarian, grid kalender mulai Senin, format tanggal `s.d.`, ekspor `.ics` (`DTEND` eksklusif), penentuan agenda terdekat, serta arah transisi bulan.

## Memperbarui data jadwal

Edit `data.json` langsung, simpan, lalu muat ulang browser. Format setiap item di dalam `semesters[].agenda`:

```json
{
  "id_agenda": 63,
  "id_kategori": 2,
  "nama_kegiatan": "Kuliah Umum Industri",
  "tanggal_mulai": "2027-04-12",
  "tanggal_selesai": "2027-04-12",
  "keterangan": null,
  "is_tentatif": false
}
```

Pastikan `tanggal_mulai` dan `tanggal_selesai` memakai format `YYYY-MM-DD`, lalu jalankan `node --test app.test.mjs` untuk memverifikasi struktur berkas.

## Deploy ke GitHub Pages

1. Push seluruh isi folder ini ke branch `main` repositori GitHub Anda.
2. Buka **Settings > Pages** pada repositori.
3. Pada bagian **Build and deployment**, pilih **Deploy from a branch**, pilih branch `main` dan folder `/ (root)`, lalu klik **Save**.

## Catatan

> Jadwal tentatif, mohon aktif melihat informasi pada laman resmi Polibatam.
