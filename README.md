# Night Garage — Kustomisasi Mobil 3D

**Night Garage** adalah showroom 3D dan aplikasi kustomisasi mobil yang berjalan langsung di peramban. Pengunjung dapat menjelajahi garasi bernuansa malam, melihat koleksi tiga mobil, lalu membuka Workshop untuk mengganti komponen yang tersedia, cat, roda, kaca, dan pencahayaan. Konfigurasi disimpan secara lokal di peramban—tanpa akun dan tanpa server backend.

> Proyek ini sepenuhnya berjalan di sisi frontend. Pengalaman 3D dirender di peramban menggunakan WebGL.

![Night Garage — Nissan Skyline GT-R R34 di showroom](public/poster/hero-desktop.jpg)

## Koleksi mobil

| Mobil | Opsi kustomisasi |
| --- | --- |
| **Nissan Skyline GT-R R34** | Bumper depan dan belakang, side skirt, spoiler, spion, dan roda modular; warna dan jenis cat, kaca, pencahayaan, serta underglow dapat disesuaikan. |
| **Porsche 911 Turbo S** | Model terintegrasi dengan pengaturan cat, tingkat gelap kaca, warna roda, lampu depan, dan underglow. Bodi dan roda menyatu dengan model, bukan komponen terpisah yang dapat ditukar. |
| **Collect 80s Wedge** | Mobil pajangan dengan model terintegrasi serta pengaturan cat, pencahayaan, dan underglow. |

> Kategori yang tersedia di Workshop bergantung pada mobil yang dipilih. Kategori komponen modular disembunyikan jika mobil tidak mendukungnya.

## Fitur

- **Showroom tiga ruang** — jelajahi garasi yang saling terhubung dengan menggulir halaman. Setiap ruang menampilkan label, spesifikasi mobil, daftar build, dan informasi proyek.
- **Ornamen tiap ruang** — stanchion dan tali beludru, sorot dinding, properti sesuai karakter ruang (garasi, museum, galeri retro), serta debu halus. Ornamen memakai geometri instanced agar tetap ringan dan mengikuti tingkat kualitas render.
- **Workshop** — sesuaikan mobil tanpa meninggalkan showroom.
- **Komponen modular R34** — ganti bumper, side skirt, spoiler, spion, dan roda yang tersedia di katalog.
- **Pengaturan material secara langsung** — ubah warna dan jenis cat, tingkat gelap kaca, warna roda, lampu depan, serta underglow sesuai dukungan setiap mobil.
- **Kamera bebas** — putar dan perbesar tampilan mobil di Workshop. Kamera akan membingkai kategori yang dipilih dan berhenti mengikuti otomatis setelah pengguna mulai mengendalikan kamera.
- **Mode kalibrasi** — periksa dan sesuaikan transformasi komponen, lalu salin nilai kalibrasi untuk memperbarui katalog.
- **Penyimpanan lokal** — Zustand menyimpan konfigurasi garasi di `localStorage` peramban.
- **Impor dan ekspor** — simpan atau pulihkan konfigurasi dalam format JSON.
- **Ekspor tangkapan layar** — simpan gambar kanvas 3D tanpa antarmuka.
- **Pemuatan poster terlebih dahulu** — gambar hero lokal yang ringan ditampilkan sebelum scene 3D dimuat. Scene mulai dimuat ketika pengguna berinteraksi; jika tidak ada interaksi, pemuatan dimulai otomatis setelah jeda.
- **Kualitas render adaptif** — perangkat dengan layar kecil atau kemampuan terbatas menggunakan pengaturan render yang lebih ringan.
- **Penanganan kegagalan aset** — jika model gagal dimuat, aplikasi dapat menggunakan geometri mobil atau komponen prosedural sebagai pengganti.

## Cara menggunakan

1. Buka situs dan gulir untuk menjelajahi showroom. Scene 3D dimuat setelah ada interaksi; jika tidak ada interaksi, scene akan dimuat otomatis setelah beberapa saat.
2. Pilih **Customise this car** di salah satu ruang atau **Open the workshop** pada navigasi.
3. Pilih mobil dan kategori, lalu gunakan kontrol yang tersedia untuk menyesuaikan tampilannya.
4. Pilih **Free view** untuk melihat mobil secara leluasa. Seret untuk memutar kamera dan gulir untuk memperbesar atau memperkecil tampilan. Pilih **Back to workshop** untuk kembali ke panel kontrol.
5. Gunakan **Export** untuk mengunduh konfigurasi, **Import** untuk memuat konfigurasi JSON, atau **Screenshot** untuk menyimpan gambar kanvas 3D.

## Kontrol

| Tindakan | Kontrol |
| --- | --- |
| Menjelajahi showroom | Gulir halaman atau pilih **Scroll to enter** |
| Membuka Workshop | Tautan navigasi atau tombol **Customise this car** di ruang mobil |
| Memutar tampilan mobil | Seret pada tampilan 3D |
| Memperbesar atau memperkecil tampilan | Gulir saat berinteraksi dengan tampilan 3D |
| Membingkai komponen tertentu | Pilih kategori di Workshop |
| Mengambil alih kamera setelah fokus kategori | Seret pada tampilan 3D |
| Masuk atau keluar dari tampilan penuh | **Free view** / **Back to workshop** |
| Menutup Workshop | **Done**, **Close**, atau tombol `Escape` |

## Teknologi

- React 19 dan Vite
- Three.js, React Three Fiber, dan Drei
- `@react-three/postprocessing` untuk efek visual
- Zustand untuk status dan penyimpanan konfigurasi garasi
- Lenis untuk pengguliran halus
- `maath` untuk interpolasi kamera
- Tailwind CSS, Lucide React, dan Leva

## Memulai proyek

### Persyaratan

- Node.js dan npm (disarankan menggunakan rilis LTS Node.js terbaru)
- Peramban modern dengan dukungan WebGL untuk scene 3D interaktif

### Clone dan jalankan

```bash
git clone https://github.com/MFSA01/3d-car-showroom.git
cd 3d-car-showroom
npm install
npm run dev
```

Vite akan menampilkan alamat server pengembangan di terminal, biasanya <http://localhost:5173/>.

### Perintah yang tersedia

```bash
npm run dev              # Menjalankan server pengembangan Vite
npm run lint             # Menjalankan ESLint
npm run build            # Membuat build produksi di direktori dist/
npm run preview          # Meninjau build produksi secara lokal
npm run optimize:models  # Mengoptimalkan GLB runtime (cukup saat aset berubah)
```

Untuk meninjau build produksi di komputer lokal:

```bash
npm run build
npm run preview
```

Vite akan menampilkan alamat server pratinjau di terminal. Perintah `preview` menyajikan hasil build dalam direktori `dist/`. Jalankan kembali `npm run build` setelah mengubah kode sumber.

## Struktur proyek

```text
src/
  components/
    canvas/       Komponen mobil, komponen modular, roda, underglow, dan utilitas 3D
    showroom/     Scene showroom, geometri ruang, navigasi, label, dan antarmuka Workshop
    ui/           Kontrol kustomisasi bersama dan panel kalibrasi
  config/         Konfigurasi pemuat GLTF
  data/           Katalog mobil, lokasi model, opsi komponen, dan nilai bawaan
  showroom/      Rencana kamera, pengendali gulir, teks, aksi garasi, dan gaya
  store/          Store konfigurasi garasi Zustand
public/
  models/         Aset model mobil, roda, komponen, dan tekstur untuk runtime
  poster/         Gambar hero poster-first untuk desktop dan perangkat seluler
  draco/          Berkas decoder Draco lokal untuk aset GLTF terkompresi
scripts/          Utilitas persiapan model sumber dan pembuatan katalog
tools/            Utilitas optimasi GLB runtime (prune, gabung, Draco)
assets/source/    Model sumber untuk keperluan persiapan aset
```

### Katalog dan data kustomisasi

`src/data/carCatalog.json` mendeskripsikan mobil, jalur model, kategori yang didukung, opsi komponen, transformasi, dan nilai bawaan. Status konfigurasi runtime dan penyimpanannya di `localStorage` dikelola oleh `src/store/useGarageStore.js`.

Komponen modular R34 dimuat dari berkas GLB lokal di `public/models/r34/`. Porsche dan Wedge menggunakan model terintegrasi, bukan kit modular yang sama. Kode scene dimuat secara tertunda agar halaman awal dapat menampilkan poster tanpa langsung menginisialisasi renderer 3D.

### Utilitas persiapan aset

Skrip di direktori `scripts/` digunakan untuk mempersiapkan model sumber dan memperbarui entri katalog. Skrip tersebut tidak diperlukan untuk menjalankan situs.

- `r34_split.py` — menyiapkan dan memisahkan model R34 menjadi bodi dasar dan aset komponen.
- `update_catalog.py` — memperbarui entri katalog R34 dari metadata aset yang telah disiapkan.
- `porsche_prepare.py` — menormalisasi model Porsche dan nama materialnya.
- `update_catalog_porsche.py` — memperbarui entri katalog Porsche.
- `r34_preview.html` — halaman pengembangan untuk meninjau dan melakukan QA aset R34.

Direktori `tools/` berisi pipeline optimasi GLB runtime. Jalankan `npm run optimize:models` setiap kali aset di `public/models/` diganti dengan versi sumber baru. Pipeline menggabungkan primitif Porsche per material, memangkas data yang tidak terpakai, mengompresi geometri dengan Draco, dan mempertahankan tekstur bersama sebagai berkas eksternal. Berkas yang sudah memakai Draco dilewati agar tidak terkompresi dua kali; gunakan `-- --force` hanya bila memang ingin mengompres ulang.

Model sumber asli berada di `assets/source/` untuk alur persiapan aset dan tidak diperlukan oleh frontend saat runtime.

## Data dan privasi

Night Garage tidak memiliki backend aplikasi. Konfigurasi mobil disimpan di `localStorage` peramban. Berkas impor dan ekspor diproses secara lokal. Beberapa fitur atau proses pengembangan dapat meminta sumber daya eksternal, seperti Google Fonts; model mobil, poster, dan decoder Draco yang digunakan proyek ini disajikan dari aset lokal.

## Kredit dan lisensi model

Model 3D sumber dan turunannya tetap tunduk pada lisensi masing-masing. Lisensi aset 3D terpisah dari lisensi kode aplikasi.

### Nissan Skyline GT-R R34

- Model oleh **Lexyc16** di Sketchfab: <https://sketchfab.com/3d-models/nissan-skyline-r34-gt-r-ff8fb2251dfa4bb9979e7022c5a6666c>
- Lisensi: **Creative Commons Attribution 4.0 (CC BY 4.0)** — <https://creativecommons.org/licenses/by/4.0/>
- Perubahan untuk proyek ini mencakup normalisasi, pemisahan menjadi komponen modular, ekstraksi tekstur bersama, pembuatan varian komponen, serta kompresi geometri dengan Draco.

### Porsche 911 Turbo S

- Model oleh **3D Cars Studio** di Sketchfab: <https://sketchfab.com/3d-models/porsche-911-turbo-s-081cf9a708bb4b8b8f14d55b56ffdfe9>
- Lisensi: **Creative Commons Attribution-NonCommercial-ShareAlike 4.0 (CC BY-NC-SA 4.0)** — <https://creativecommons.org/licenses/by-nc-sa/4.0/>
- Perubahan untuk proyek ini mencakup normalisasi, pembaruan nama material agar dapat dikustomisasi saat runtime, penggabungan primitif per material untuk mengurangi draw call, dan kompresi geometri dengan Draco.
- **Batasan penggunaan komersial:** model ini dan turunannya tidak boleh digunakan untuk tujuan komersial. Karya turunan wajib dibagikan dengan lisensi yang sama.

Periksa lisensi model sumber sebelum mendistribusikan atau menggunakan asetnya. Informasi atribusi juga tersedia di dalam aplikasi.

## Kontribusi

Saat mengubah koleksi mobil, perbarui data katalog yang relevan dan pastikan aset terkait serta atribusinya sesuai. Sebelum mengajukan pull request, jalankan:

```bash
npm run lint
npm run build
```

## Lisensi

Repositori ini belum menetapkan lisensi tersendiri untuk kode sumber aplikasi. Model 3D dan aset turunannya tetap tunduk pada lisensi masing-masing yang tercantum di atas. Tambahkan lisensi tingkat repositori hanya jika Anda memang bermaksud memberikan izin tersebut untuk kode aplikasi.
