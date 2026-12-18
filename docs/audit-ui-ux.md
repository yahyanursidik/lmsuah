# Audit UI dan UX LMS Kajian Abu Haidar

## Hasil utama

Pada layar selebar 360 piksel, sebagian kontrol keluar dari layar di 9 tampilan. Masalah ini mengenai materi tamu dan peserta, progres, serta enam bagian pengelolaan program. Setelah perbaikan, seluruh kontrol tersebut masuk dalam layar. Pada pemeriksaan lanjutan di 320 piksel, teks dasbor dan akun peserta juga sudah ditata ulang.

Pengujian API menemukan dua masalah yang berdampak pada penyimpanan. Kegagalan pemberian peran bisa menyisakan akun sehingga alamat email sulit dipakai ulang. Admin demo juga gagal membuat lokasi. Keduanya diperbaiki dan diuji dengan basis data sementara.

## Bukti visual

Contoh pada lebar 360 piksel memakai data uji yang sama untuk kedua versi. Judul, tempat, waktu, angka progres dan ketersediaan video di gambar hanya menggambarkan skenario pengujian.

| Sebelum | Sesudah |
| --- | --- |
| ![Beranda awal di ponsel](audit-ui/beranda-awal.webp) | ![Beranda baru dengan pencarian dan agenda di ponsel](audit-ui/beranda-baru.webp) |
| ![Materi dengan kontrol terpotong di ponsel](audit-ui/materi-awal.webp) | ![Judul materi panjang dan kontrol bertumpuk di ponsel](audit-ui/materi-baru.webp) |
| ![Navigasi admin program sebelum perbaikan](audit-ui/program-admin-awal.webp) | ![Enam tujuan program dalam dua kolom](audit-ui/program-admin-baru.webp) |

Bandingkan juga [beranda desktop awal](audit-ui/beranda-desktop-awal.webp) dan [beranda desktop baru](audit-ui/beranda-desktop-baru.webp).

## Temuan per halaman dan implementasi

Pemeriksaan mencakup 44 tampilan. Beberapa halaman berbagi komponen. Tabel mengelompokkannya agar dampak satu perbaikan mudah dilacak. Rute dengan parameter memakai satu contoh data untuk setiap tampilan. Alias `lessons` menggunakan komponen yang sama dengan `lesson` dan tidak dihitung dua kali.

### Publik · 15 tampilan

| Halaman | Kendala atau hal yang diperiksa | Perubahan dan hasil |
| --- | --- | --- |
| Beranda `/` | Pengunjung perlu segera menemukan kitab dan jadwal. | Pencarian mengarah ke katalog sesuai peran. Dua agenda terdekat menampilkan tanggal, waktu dan lokasi jika tersedia. Ilustrasi papercut menampilkan Ka'bah di Mekkah dan Kubah Hijau Masjid Nabawi di Madinah dalam dua bagian lanskap padang pasir. |
| Katalog dan detail `/programs`, `/programs/:id` | Pencarian, filter dan langkah setelah memilih program kurang jelas. | Pencarian dari beranda, hapus filter, buka program dan lanjut ke materi diuji. Tampilan membedakan hasil kosong dan gangguan pemuatan. |
| Pertemuan `/lesson/:id` | Judul panjang mendesak tombol. Pengunjung yang ingin menyimpan materi perlu kembali ke halaman yang sama sesudah masuk. | Kontrol bisa turun baris. Aksi simpan dan catatan mengarah ke halaman masuk dengan tujuan kembali yang divalidasi. |
| Jadwal `/schedules` dan detail `?agenda=…` | Sulit memilih hari, mengirim tautan khusus dan membawa jadwal ke kalender pribadi. | Tanggal tersimpan di URL. Kembali dari detail mempertahankan filter. Tautan bisa disalin atau dipilih secara manual. Ekspor iCalendar mengonversi WIB, WITA dan WIT ke UTC. Jadwal batal, diundur atau dengan waktu tidak valid tidak diekspor. |
| Lokasi dan detail `/venues`, `/venues/:id` | Pengunjung perlu menemukan tempat lalu memeriksa agenda di sana. | Menu, daftar, detail, tautan agenda dan kondisi akses jadwal ditinjau. Judul dan navigasi mengikuti ruang layar. |
| Pemateri `/speaker` | Keterbacaan dan jalur masuk dari menu. | Tujuan menu, judul dan kontras diuji dengan tata letak bersama. Isi profil tetap menggunakan sumber proyek. |
| Masuk, daftar dan penyelesaian login `/login`, `/register`, `/auth/complete` | Tujuan awal bisa hilang. Kegagalan pendaftaran berisiko meninggalkan data parsial. | Tujuan kembali dibatasi ke jalur lokal, formulir memberi umpan balik dan persetujuan harus dipilih pengguna. Empat operasi pembuatan akun dijalankan dalam satu transaksi. Percobaan ulang dengan email yang sama berhasil setelah simulasi kegagalan. |
| Ketentuan dan privasi `/terms`, `/privacy` | Keterbacaan dokumen dan akses navigasi. | Diuji dengan tata letak publik, fokus dan kontras bersama. Isi hukum tidak diubah. |
| Halaman 404, diuji melalui `/hilang` | Pengunjung perlu jalur keluar dari URL yang keliru. | Judul halaman, area konten utama dan tautan pemulihan ditinjau. Tautan kembali diuji. |

### Peserta · 15 tampilan

Lihat [audit lanjutan ruang pembelajar](audit-pembelajar.md) untuk hasil uji per tab, alur kuis, penyimpanan koleksi lintas perangkat, dan bukti visual terbaru.

| Halaman | Kendala atau hal yang diperiksa | Perubahan dan hasil |
| --- | --- | --- |
| Ringkasan `/dashboard` | Preferensi pengingat belum menghasilkan tindakan yang terlihat. | Dasbor menampilkan pengingat jadwal dan progres sesuai pilihan, dengan tautan langsung ke tujuan. Tata letak diperiksa hingga 320 piksel. |
| Kajian saya dan detail `/belajar`, `/belajar/program/:id` | Membuka program dan mengubah status keikutsertaan berpotensi tertukar. | Tautan dan tombol tindakan dipisahkan. Berhenti mengikuti, mengikuti kembali dan membuka daftar pertemuan diuji. |
| Katalog peserta `/belajar/katalog`, `/belajar/katalog/:id` | Konsistensi pencarian dan jalur kembali saat sudah masuk. | Katalog memakai komponen bersama dengan navigasi peserta. |
| Pertemuan `/belajar/lesson/:id` | Materi panjang memotong kontrol. Status lokal berisiko terbawa ke pertemuan lain. | Status dipisahkan per akun dan pertemuan. Daftar pertemuan dapat dicari. Pratinjau materi mendukung layar penuh, Escape dan unduhan sesuai izin. Lanjut otomatis membuka pertemuan berikutnya setelah progres tersimpan, kecuali ada kuis atau draf catatan. |
| Progres `/belajar/progres` | Filter melewati tepi layar dan kegagalan memuat data bisa tampak seperti progres kosong. | Filter menyesuaikan lebar dan memiliki nama yang dapat dibaca teknologi bantu. Pesan kesalahan dibedakan dari kondisi kosong. |
| Jadwal dan lokasi `/belajar/jadwal`, `/belajar/lokasi`, `/belajar/lokasi/:id` | Konsistensi tujuan dan keterbacaan dalam portal peserta. | Menu peserta, judul, detail lokasi serta tautan agenda diuji di enam lebar layar. |
| Tersimpan dan catatan `/tersimpan`, `?tab=catatan` | Catatan perlu bisa diperbarui. Penghapusan tidak sengaja dan kegagalan penyimpanan perlu ditangani. | Tambah, edit, muat ulang, konfirmasi hapus dan penanda materi diuji. Ada umpan balik bila penyimpanan lokal gagal. |
| Akun `/akun` | Sebagian pilihan belajar belum berdampak pada pengalaman belajar. | Preferensi pengingat dan lanjut otomatis dihubungkan ke dasbor dan materi. Perubahan disimpan per akun di peramban. |
| Pelengkapan profil `/onboarding` | Kegagalan menyimpan persetujuan bisa terlewat. | Halaman memerlukan sesi. Formulir mempertahankan isian bila persetujuan gagal sehingga pengguna bisa mengirim ulang. |
| Kuis `/belajar/kuis/:id` | Urutan judul, bahasa dan kondisi gagal memuat. | Hierarki judul dan teks tindakan diperbaiki. Ada aksi coba lagi untuk kuis yang tidak tersedia. |

### Admin · 14 tampilan

Lihat juga [audit admin lanjutan](audit-admin.md) untuk rincian submenu, penanganan izin, impor peserta, persiapan, persetujuan versi dan bukti pengujian terbaru.

| Halaman | Kendala atau hal yang diperiksa | Perubahan dan hasil |
| --- | --- | --- |
| Dasbor dan program `/admin`, `/admin/programs` | Akses ke pertemuan kurang terlihat. | Navigasi utama dan ringkasan dasbor menyediakan tujuan ke daftar pertemuan. Daftar program tetap menjadi pintu ke pengelolaan tiap kajian. |
| Ringkasan program `/admin/programs/:id` dan lima bagian `setup`, `references`, `curriculum`, `revisions`, `participants` | Enam tampilan memakai navigasi yang memotong pilihan di ponsel. | Pada layar kecil, pilihan disusun dua kolom dengan teks yang bisa membungkus. Keenam tujuan berhasil dibuka dan status aktif terlihat. |
| Daftar pertemuan `/admin/lessons` | Sulit menemukan materi lintas program. | Pencarian, akses formulir tambah dan penutupan lewat Escape diuji. |
| Pengguna `/admin/users` | Tabel, menu peran dan kontrol pendaftaran sulit dipakai pada layar sempit. | Informasi disusun ulang untuk ponsel. Tombol menu memiliki nama dan status terbuka. Escape dan tab pendaftaran diuji. |
| Jadwal `/admin/schedules` | Hari bisa tidak sesuai tanggal. Zona, jam akhir dan dampak menutup draf perlu jelas. | Hari mengikuti tanggal, zona awal mengikuti pengaturan dan jam akhir divalidasi. Konfirmasi melindungi draf. Penyimpanan agenda WITA dengan lokasi baru berhasil. |
| Lokasi `/admin/venues` | Status aktif kurang jelas. Identitas admin demo menyebabkan kegagalan relasi data. | Formulir memperjelas status, slug dan konfirmasi. Identitas pembuat dipetakan ke ID yang didukung basis data. |
| Pengumuman `/admin/announcements` | Penelusuran dan penyaringan status. | Pencarian, filter status, formulir dan penutupan dialog melalui Escape diuji. |
| Pengaturan `/admin/settings` | Data gagal dimuat bisa tertimpa nilai awal. Kebijakan jadwal perlu berlaku saat API diakses langsung. | Simpan dikunci saat pemuatan gagal. Pengaturan mengendalikan akses jadwal publik dan pendaftaran, identitas situs, kontak bantuan, serta zona waktu. Mode pemeliharaan menampilkan pemberitahuan dan tetap mengizinkan akses. |

## Pembaruan stack

Versi pada tabel berasal dari perbandingan lockfile awal dan [lockfile saat ini](../package-lock.json). Sebanyak 39 dependensi langsung diperbarui. Paket tipe terpisah untuk bcryptjs dilepas karena deklarasi tipe sudah tersedia di paket utama.

| Bagian | Versi awal | Versi baru |
| --- | --- | --- |
| React dan React DOM | 19.2.8 | 19.3.1 |
| React Router DOM | 7.18.2 | 7.18.8 |
| TanStack React Query | 5.101.4 | 5.108.8 |
| Tailwind CSS dan plugin Vite | 4.3.3 | 4.3.5 |
| Lucide React | 0.475.0 | 1.94.0 |
| Vite dan plugin React | 6.4.3 dan 4.7.0 | 8.4.4 dan 6.3.1 |
| TypeScript | 5.7.3 | 6.0.3 |
| ESLint dan plugin React Hooks | 9.39.5 dan 5.2.0 | 10.17.0 dan 7.1.1 |
| Vitest dan jsdom | 3.2.7 dan 26.1.0 | 5.1.2 dan 31.3.0 |
| Playwright | 1.62.1 | 1.66.1 |
| Better Auth | 1.6.25 | 1.7.30 |
| Netlify Functions | 5.3.0 | 7.1.0 |
| Neon Serverless dan Drizzle ORM | 1.1.0 dan 0.45.2 | 1.2.2 dan 0.45.4 |
| Zod | 3.25.76 | 4.6.7 |

### Keputusan kompatibilitas

- [Versi Node untuk proyek](../.nvmrc) mengarah ke Node 24, selaras dengan [runtime fungsi Netlify](https://docs.netlify.com/build/functions/configuration/). Versi Node global di Mac tetap sama. [Manifest proyek](../package.json) mencantumkan rentang versi yang didukung dependensi.
- TypeScript dipertahankan pada seri 6.0 karena `typescript-eslint@8.76.0` mensyaratkan TypeScript di bawah 6.1. Opsi `baseUrl` dihapus sesuai [panduan TypeScript 6](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-6-0.html). Alias `@/` tetap mengarah ke `src/`.
- [Konfigurasi build](../vite.config.ts) mengikuti [migrasi Vite 8](https://vite.dev/guide/migration) dan [pemisahan kode Rolldown](https://rolldown.rs/in-depth/manual-code-splitting). Kode React, akses data dan autentikasi dikelompokkan secara terpisah.
- [Zod 4](https://zod.dev/v4/changelog) bisa mengisi nilai awal pada kolom opsional. Formulir program, seri, kitab, bab, pertemuan, lokasi dan jadwal kini memisahkan aturan pembuatan dari perubahan parsial. [Tes jadwal](../tests/schedules-handler.test.ts) memastikan revisi judul tidak mengubah jenis, zona waktu, status dan siaran.
- Saat React berpindah akun, kuis, dokumen atau peserta, keadaan formulir mengikuti data yang dipilih. Saat ada draf program, perubahan di server tidak otomatis menimpa isian lokal.
- `npm audit` awal mencatat 29 temuan. Empat temuan yang tersisa setelah pembaruan paket langsung berasal dari satu jalur dependensi alat Drizzle Kit. Aturan khusus untuk `@esbuild-kit/core-utils` menyelaraskan esbuild ke 0.25.12, di luar rentang terdampak pada [advisori esbuild](https://github.com/advisories/GHSA-67mh-4wv8-2f99). Instalasi bersih dari lockfile melaporkan 0 temuan. `drizzle-kit check` berhasil. npm masih menandai beberapa paket tidak langsung esbuild-kit dan OpenTelemetry sebagai usang.

## Verifikasi

| Pemeriksaan | Hasil |
| --- | --- |
| Kondisi awal pada revisi `b017f09` | 498 tes lulus. Dari 41 tampilan × 2 lebar, 9 tampilan memiliki elemen keluar layar pada 360 piksel. Dalam 46 dari 82 kombinasi, axe-core mendeteksi setidaknya satu pelanggaran. |
| Perbandingan setara | Pada 41 tampilan yang sama di 360 dan 1366 piksel, pemeriksaan ulang tidak mendeteksi elemen keluar layar atau pelanggaran axe-core. |
| Cakupan akhir | 44 tampilan × 320, 360, 390, 768, 1024 dan 1366 piksel menghasilkan 264 pemeriksaan. Tidak terdeteksi elemen keluar layar, halaman tanpa judul utama atau kesalahan JavaScript yang dipantau. Area gulir internal diperiksa terpisah dari lebar halaman. |
| Aksesibilitas otomatis | 132 pemeriksaan halaman pada lebar 320, 360 dan 1366 piksel, ditambah 8 pemeriksaan dialog. Tidak ada pelanggaran yang dilaporkan pada kondisi uji tersebut. Tag axe-core mencakup WCAG 2.0 dan 2.1 tingkat A dan AA serta praktik yang disarankan. |
| Navigasi | 7 tujuan menu publik, 9 peserta dan 9 admin berhasil dibuka. Tujuan yang digunakan beberapa peran dihitung sekali per peran. |
| Kode | Di Node 24.24.0, `npm run lint`, `npm run build` dan `npm test -- --reporter=dot --maxWorkers=2` berhasil. Seluruh 525 tes lulus di 66 berkas. Pemeriksaan `git diff --check` juga berhasil. |
| Build produksi lokal | Beranda, katalog, pertemuan, jadwal, daftar dan masuk dapat dibuka di peramban dengan respons API uji. Gambar berhasil dimuat dan pencarian dari beranda mencapai katalog dengan kata kunci yang benar. |

Temuan aksesibilitas awal mencakup kontras warna, urutan judul, judul utama yang hilang, penanda area konten, keunikan area, kesesuaian label dengan nama aksesibel dan tombol tanpa nama.

### Interaksi yang dijalankan

Playwright menjalankan Brave berbasis Chromium dengan respons API terkontrol untuk membandingkan halaman. Pemeriksaan tata letak memakai preferensi pengurangan gerak.

1. Buka menu publik, tutup dengan Escape, buka lokasi dan detailnya.
2. Cari kitab dari beranda, hapus filter dan buka detail program.
3. Pilih tanggal, buka agenda, unduh berkas `.ics` dan periksa waktu UTC.
4. Salin tautan dan kembali ke daftar terfilter.
5. Tekan simpan sebagai tamu, buka daftar, masuk demo dan kembali ke materi.
6. Ubah preferensi, periksa pengingat dasbor dan buka progres.
7. Selesaikan materi dengan lanjut otomatis dan periksa status pertemuan berikutnya.
8. Cari pertemuan lalu beralih dari materi selesai ke materi yang belum selesai.
9. Simpan penanda materi dan buat catatan.
10. Ubah catatan, muat ulang dan hapus dengan konfirmasi.
11. Berhenti mengikuti, ikuti lagi dan buka daftar pertemuan.
12. Buka menu admin, cari materi, buka formulir tambah dan tekan Escape.
13. Buka keenam bagian pengelolaan program.
14. Periksa hari otomatis, zona, jam akhir yang salah dan konfirmasi menutup draf.
15. Periksa nama lokasi, slug, status dan pembatalan.
16. Saring pengumuman, buka dialog dan tekan Escape.
17. Buka menu peran, tekan Escape dan pindah ke tab pendaftaran.
18. Ubah draf pengaturan dan periksa statusnya.

Empat skenario tambahan mencakup pemulihan dari 404 dan akses tamu termasuk tampilkan sandi serta Google yang belum aktif, pengiriman ulang persetujuan, larangan menyimpan pengaturan saat pemuatan gagal, dan pemilihan dua materi dengan layar penuh serta Escape. Pratinjau dokumen menggunakan bingkai HTML pengganti untuk menguji kontrol penampil.

### Uji dengan API aplikasi dan basis data sementara

Fungsi Netlify dan Better Auth dijalankan secara lokal dengan PGlite di memori, terpisah dari data produksi.

- Buka agenda publik, detail dan katalog.
- Tutup akses jadwal publik. Permintaan tamu ke daftar dan detail menerima HTTP 403, sedangkan admin tetap mendapat HTTP 200. Pulihkan pengaturan.
- Daftarkan peserta, masuk, ikuti program, simpan progres dan pastikan perubahan bertahan setelah halaman dimuat ulang.
- Sebagai admin demo, buat lokasi serta jadwal WITA yang merujuk lokasi tersebut dan periksa nilai yang tersimpan.

Uji integrasi terpisah di [registration.pg.test.ts](../tests/registration.pg.test.ts) memicu kegagalan penulisan peran untuk memeriksa pembatalan transaksi dan pendaftaran ulang.

## Batas verifikasi dan persiapan rilis

- Catatan, penanda dan preferensi disimpan per akun dalam penyimpanan lokal peramban. Menghapus data situs dapat menghapusnya. Sinkronisasi lintas perangkat belum tersedia.
- Pengingat muncul di dasbor. Lanjut otomatis membuka pertemuan berikutnya. Fitur ini tidak mengirim notifikasi sistem atau memutar video sendiri.
- Pratinjau sementara memakai contoh program dan agenda. Data server hilang saat proses berhenti. Untuk lingkungan tetap, siapkan koneksi basis data, migrasi, peran awal `participant`, URL dan rahasia Better Auth, serta kredensial Google jika layanan itu dipakai.
- Belum ada pengujian pada perangkat fisik, pembaca layar, Safari, Firefox, layanan Google aktif, berkas PDF produksi, unggahan eksternal atau seluruh variasi data. Penerbitan, pengiriman dan penghapusan data produksi tidak dilakukan. Hasil pemindaian otomatis hanya berlaku bagi kondisi yang dijalankan.

## Lampiran pemeriksaan desain

<details>
<summary>Keputusan tampilan dan bukti pemeriksaan per aturan</summary>

Acuan tampilan berasal dari [design.md](../design.md). Hasil di bawah berlaku untuk komponen dan skenario yang diuji. Tanda “sebagian” menunjukkan batas pemeriksaan.

### 1. Persyaratan utama

| Aturan | Hasil | Bukti |
| --- | --- | --- |
| R-02 | Lulus | Naskah baru memakai kalimat langsung. Pemisah pada label gambar lama dipertahankan sebagai penanda gambar yang tidak tersedia. |
| R-03 | Lulus | Tidak ada elemen keluar layar yang terdeteksi pada 264 kombinasi akhir. |
| R-17 | Lulus | Jumlah agenda, program dan progres bersumber dari respons aplikasi. |
| R-18 | Lulus | Tidak ada testimoni atau tokoh rekaan yang ditambahkan. |
| R-23 | Lulus | Logo dan identitas dipertahankan. Ilustrasi yang diminta berada di beranda. Halaman lokasi tetap mengandalkan sumber data lokasi. |
| R-24 | Lulus | 25 tujuan menu tiga peran bisa dibuka. |
| R-25 | Lulus | Pemindaian tidak melaporkan pelanggaran kontras pada 132 pemeriksaan halaman dan 8 dialog. |
| R-26 | Lulus pada alur uji | Berkas kalender berhasil diunduh, catatan dapat diedit dan progres bertahan setelah muat ulang. |
| R-27 | Lulus | Beranda memisahkan pemuatan, hasil kosong dan kegagalan dengan tombol coba lagi. Pengaturan mencegah penyimpanan saat pembacaan gagal. |
| R-28 | Tidak berlaku | Tidak ada bagian FAQ dalam pembaruan. |
| R-32 | Lulus pada alur uji | Menu dan dialog dapat ditutup dengan Escape. Ada tautan lewati navigasi, pengelolaan fokus dialog dan penanda fokus yang terlihat. |
| R-33 | Lulus | Perubahan ditulis langsung di komponen, fungsi API dan CSS proyek. |
| R-34 | Tidak berlaku | Tidak ada sakelar tema pada cakupan ini. |
| R-35 | Sebagian | Build berhasil. Daftar interaksi memuat 18 alur utama dan 4 skenario tambahan. Layanan eksternal dan semua variasi tindakan admin belum diuji secara menyeluruh. |
| R-36 | Lulus | Tidak ditambahkan janji keamanan, kepatuhan atau kecepatan tanpa pengukuran. |
| R-37 | Lulus | Arah visual memakai panduan proyek, latar kertas hangat dan aksen hijau. Nilai desain tercatat di bagian 3. |
| R-38 | Lulus | Data simulasi pengujian dan pratinjau terpisah dari data situs. Daftar beranda mengambil program terbit dari API. |
| R-39 | Sebagian | Kontrol utama menargetkan ukuran sentuh 44 piksel, memiliki status fokus dan nama aksesibel. Dokumen memakai bahasa Indonesia dan mengizinkan zoom. Pengurangan gerak aktif saat pengujian. Uji pembaca layar masih diperlukan. |
| R-40 | Lulus untuk aset baru | Ilustrasi WebP berdimensi 1280 × 853, memakai `loading="eager"`, `fetchPriority="high"` dan alt kosong karena dekoratif. |

### 2. Alasan penggunaan elemen visual

| Aturan | Hasil | Alasan |
| --- | --- | --- |
| R-01 | Lulus | Bidang hijau tua yang rata memisahkan judul dan pencarian dari agenda. |
| R-04 | Lulus | Ikon buku, jam, kalender dan pin lokasi menghubungkan tindakan dengan isi. Ikon Lucide mempertahankan keseragaman dengan menu lama. |
| R-06 | Lulus | Huruf sistem dan judul tebal mengikuti panduan, dengan ukuran yang menyesuaikan lebar untuk judul kitab panjang. |
| R-07 | Lulus | Latar polos menjaga keterbacaan daftar dan formulir. |
| R-08 | Lulus | Panah menunjukkan perpindahan ke halaman tujuan atau tautan eksternal. |
| R-09 | Lulus | Label ringkas mengidentifikasi status program dan nomor pertemuan. |
| R-10 | Lulus | Panel menu dan formulir memakai latar yang terbaca tanpa tumpukan efek kaca. |
| R-12 | Lulus | Pemisah tipis membedakan baris. Bayangan membantu membedakan lapisan dialog. |
| R-13 | Lulus | Fokus memakai garis tepi dan perubahan warna. |
| R-14 | Lulus | Pencarian menempati area utama, agenda disusun per tanggal dan katalog memberi penekanan pada program utama. |
| R-19 | Lulus | Peralihan warna dan opasitas memberi umpan balik. Aturan pengurangan gerak diterapkan di CSS bersama. |
| R-22 | Lulus | Bukit pasir berlapis memisahkan dua kota suci. Tata letak menempatkan gambar di atas pencarian pada layar sempit agar kedua penanda tetap terlihat. |

### 3. Arah visual

| Pemeriksaan | Hasil | Bukti |
| --- | --- | --- |
| Nilai desain | Lulus | ENERGY 2, RHYTHM 2, MOTION 1. |
| Konsistensi | Lulus | Warna beranda lebih kuat, bagian isi tenang dan kontrol admin padat. |
| Titik perhatian | Lulus | Pencarian pada halaman awal, materi pada pertemuan, aksi kerja pada halaman admin. |
| Ruang | Lulus | Judul, tindakan dan isi dipisah per kelompok. Ruang gulir memperhitungkan bilah tetap dan area aman bawah perangkat. |
| Aksen | Lulus | Warna madu menekankan frasa judul dan tanggal. Hijau tetap menandai tindakan. |
| Identitas | Lulus | Motif buku serta judul tebal berulang pada jalur dari beranda ke materi. |
| Acuan | Lulus | Panduan proyek menetapkan tampilan editorial dan pembatasan dekorasi untuk login dan admin. |

### 4. Mutu dan konsistensi

| Aturan | Hasil | Bukti |
| --- | --- | --- |
| C-1 | Lulus | Susunan ponsel memberi ruang terpisah untuk judul, status dan tindakan. |
| C-2 | Lulus pada alur uji | Tombol kalender, filter, simpan, hapus dan preferensi mengubah hasil yang dapat diperiksa. |
| C-3 | Lulus | Bagian publik mengarah ke katalog, waktu kajian atau tempat pelaksanaan. |
| C-4 | Sebagian | Enam lebar layar, kondisi gagal, navigasi keyboard dan dialog diuji dalam satu keluarga peramban. |
| C-5 | Lulus | Hasil pengujian dipisahkan dari angka pada tangkapan layar contoh. |
| R-05 | Lulus | Urutan pencarian kitab, agenda terdekat dan pilihan program mengikuti kebutuhan pengunjung. |
| R-11 | Lulus | Sudut panel, masukan dan tombol dibedakan sesuai fungsi. |
| R-15 | Lulus | Tindakan spesifik mencakup “Cari”, “Lihat jadwal” dan “Lanjut belajar”. |
| R-16 | Lulus | Naskah menyebut kajian, tempat dan waktu secara langsung. |
| R-20 | Lulus | Identitas tampak dari nama pemateri, papercut Mekkah dan Madinah serta urutan pertemuan. |
| R-21 | Lulus | Permukaan utama tetap terang sesuai arah visual proyek. |
| R-29 | Lulus | Krem, hijau zamrud dan abu kebiruan membentuk palet utama dengan aksen madu. |
| R-30 | Lulus | Ilustrasi khusus dan susunan tanggal agenda mengikuti isi LMS. |
| R-31 | Lulus | Pilihan warna, ilustrasi, jarak, tipografi dan hierarki diuraikan pada bagian 2 dan 3. |

</details>

<details>
<summary>Asal ilustrasi beranda</summary>

[Ilustrasi beranda dalam format WebP](../public/majelis-ilmu.webp) dibuat dengan ImageGen bawaan dan dioptimalkan menjadi 201.338 byte. Komposisi simbolis ini menggabungkan dua pemandangan terpisah. Lokasi kajian tetap bersumber dari data portal.

Instruksi gambar asli

> Create an original, beautifully art-directed tactile papercut landscape illustration for an Indonesian Islamic learning website. Wide landscape 3:2, full bleed artwork only, no UI, no typography. A poetic panorama of TWO DISTINCT sacred cities in the Arabian desert, Mecca on the left and Medina on the right, separated by an elegant curving bank of sand dunes sweeping through the middle distance. On the mid LEFT, at about 31% width, the one Kaaba, perfectly recognizable, standing respectfully in the ivory courtyard of Masjid al-Haram, a matte black cuboid in three-quarter view with a single narrow horizontal metallic ochre-gold kiswah band near the top and a modest gold door, airy pale arcades and two slender white minarets behind it. On the mid RIGHT, at about 69% width, the silhouette of Al-Masjid an-Nabawi in Medina, a distinctly rich emerald green ribbed dome with a fine gold finial over its cream arches, smaller pale domes and tall elegant cream minarets, nestled in a separate oasis with date palms. The two landmarks must be visually balanced, unobstructed and legible at thumbnail size. No text, calligraphy, lettering or marks anywhere, even on the Kaaba. A pale gold paper sun in a warm cream sky between the two cities, a few slim cut-paper clouds, layered distant Hejaz mountains, wide flowing ribbons of ochre, apricot, honey and soft sand dunes, framing date palm silhouettes cut from dark forest green cardstock near the outer edges. A winding light sand path through the layered dunes draws the eye inward. Hand-crafted layered paper relief, real matte cardstock with fine fibers and crisp cut edges visibly casting delicate offset shadows on each lower sheet, satisfying crafted depth, confident graphic shapes, restrained intricate details in architecture. Deep emerald, jade, charcoal, honey gold, sand and warm ivory. Calm luminous morning. Foreground and sky may crop responsively, keep the important landmarks inside the central 70% horizontally and central 62% vertically. Clean edges, generous space, grounded architecture. No people, animals, signs, logos, modern towers, borders, book, frame, floating objects or gradients.

</details>
