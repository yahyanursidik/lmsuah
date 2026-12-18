# Audit ruang pembelajar Kajian UAH

Pemeriksaan mencakup delapan menu peserta, halaman turunannya, kuis, dan pelengkapan profil. Perubahan dilakukan pada aplikasi dan fungsi API di ruang kerja lokal. Identitas, nilai, jadwal, dan catatan di gambar berasal dari data simulasi.

## Temuan utama

- **Keluar akun.** Sesi sudah berakhir di server, tetapi profil masih terlihat di layar. Tombol keluar di profil dan navigasi kini mengganti halaman dengan halaman masuk setelah server mengonfirmasi keberhasilan. Saat koneksi gagal, pengguna melihat pesan dan bisa mencoba lagi.
- **Pencarian.** Ketikan cepat bisa hilang saat alamat halaman ikut diperbarui. Pada uji sepuluh huruf, lima halaman hanya mempertahankan dua atau tiga huruf. Kolom sekarang menampilkan perubahan langsung dan menyimpan filter di alamat halaman.
- **Riwayat belajar.** Pendaftaran berstatus selesai bisa hilang, sedangkan materi dari kajian yang ditinggalkan masih disarankan. Status pendaftaran kini dipisahkan dari jumlah materi selesai. Contohnya, 199 dari 200 pertemuan ditampilkan sebagai 99%.
- **Koleksi.** Catatan dan penanda baru tersimpan per akun. Catatan lama tetap tersedia di browser asal tanpa unggahan otomatis. Perubahan yang memakai versi lama ditolak agar tidak menimpa suntingan yang lebih baru.
- **Pertemuan.** Pada lebar 360 piksel, daftar tiga materi beserta kuis menghabiskan layar pertama. Pemilih materi ringkas sekarang menyediakan ruang untuk video dan tombol putar. Judul panjang pada daftar pertemuan dapat dibaca hingga akhir.

## Bukti visual

| Tampilan | Sebelum | Sesudah |
| --- | --- | --- |
| Ringkasan desktop | [Awal](audit-ui/pembelajar-ringkasan-awal.png) | [Ilustrasi, langkah belajar dan agenda](audit-ui/pembelajar-ringkasan-baru.png) |
| Pertemuan di ponsel | [Awal](audit-ui/pembelajar-pertemuan-awal.png) | [Video dan pemilih materi](audit-ui/pembelajar-pertemuan-baru.png) |

Lihat juga [daftar pertemuan](audit-ui/pembelajar-daftar.png), [pengerjaan kuis](audit-ui/pembelajar-kuis.png), dan [hasil sebelumnya](audit-ui/pembelajar-riwayat.png). Jumlah catatan dan waktu tersimpan berubah selama pengujian.

## Pemeriksaan per menu dan fitur

| Area dan jalur | Fitur yang diperiksa | Perubahan atau hasil |
| --- | --- | --- |
| Navigasi peserta | Bilah samping, menu bawah, Lainnya, pencarian menu, jejak halaman, kembali dan Escape | Menu ponsel mengikuti halaman aktif. Kata seperti pengingat, kalender, penanda, dan nilai menemukan menu terkait. Tautan kuis kembali ke evaluasi. |
| Ringkasan `/dashboard` | Lanjut belajar, pengingat, kalender, metrik, pengumuman, akses cepat, segarkan | Materi belum selesai yang masih tersedia diprioritaskan. Pengingat memakai pendaftaran aktif. Ringkasan menampilkan agenda berikutnya dan pintasan ke riwayat, kurikulum, serta catatan. |
| Kajian Saya `/belajar` | Diikuti, Tersedia, Selesai, pencarian, ikuti, batalkan, berhenti | Pendaftaran selesai tetap tercantum dan diberi label. Progres materi dihitung terpisah. Berhenti mengikuti meminta konfirmasi. Progres dan catatan dipertahankan. |
| Detail kajian `/belajar/program/:id` | Status, nomor, judul, topik, hapus filter, pertemuan berikutnya, jadwal | Judul panjang membungkus. Status terlihat di ponsel. Kontras teks Berjalan diperbaiki dari 3,19 banding 1 di desktop. Ada tautan ke jadwal khusus kajian dan pendaftaran. |
| Katalog `/belajar/katalog` | Kategori, pencarian, tanpa hasil, hapus filter, detail via slug atau ID | Judul sesuai menu. Pencarian dan kategori bekerja bersama. Hasil filter dapat dibuka kembali dari URL. |
| Detail katalog `/belajar/katalog/:id` | Simpan, ikuti, lanjut, ulangi, jadwal program, kurikulum dan kajian tanpa materi | Pendaftaran dan progres sesuai akun. Pertemuan terakhir yang belum selesai diprioritaskan. Program tanpa pertemuan memberikan keterangan. |
| Pertemuan `/belajar/lesson/:id` dan `/belajar/lessons/:id` | Pindah materi, sebelumnya, berikutnya, daftar pertemuan, cari, filter belum selesai atau selesai | Daftar panjang dipindah ke pemilih materi. Daftar pertemuan memiliki tombol hapus filter. Judul, deskripsi, dan tujuan navigasi diperiksa pada layar kecil. |
| Ringkasan dan pemutar | Sampul video, waktu mulai, putar, buka di YouTube, tandai selesai, batalkan selesai | Sampul lokal tampil sebelum pemutar eksternal dimuat. Pilihan waktu, tautan langsung, dan status selesai memakai data pertemuan. Tombol tidak menerima perubahan ganda selama penyimpanan. |
| Catatan Saya | Tambah, waktu opsional, edit, batal, hapus, putar dari waktu tertentu | Format seperti 07:33 dan 1:02:03 diterima. Waktu seperti 1:87 ditolak. Jika kosong, catatan dibuat tanpa penanda waktu. Tautan catatan membuka tab dan waktu terkait. |
| Daftar Isi Video | Pilih bab, pindah waktu, penanda aktif | Penanda mengikuti video yang dipilih. Posisi tersimpan dan catatan bertanda waktu mengacu ke video utama karena satu pertemuan memiliki satu posisi. |
| Semua Materi | Video, tautan, PDF, buka sumber, perbesar, tutup, akses privat | Ikon membedakan jenis materi. URL yang tidak sesuai tidak ditampilkan sebagai tautan aktif. Dokumen privat memerlukan akses. Ada cara membuka PDF langsung jika pratinjau tidak tersedia. |
| Kuis Evaluasi | Mulai, lanjut, jumlah terjawab, lompat ke soal kosong, kirim, buka hasil dan pembahasan | Riwayat harus termuat sebelum memulai. Pilihan lama yang sudah tidak valid diabaikan. Batas percobaan dan versi lama dihormati. Pembahasan mengikuti kebijakan server. |
| Progres `/belajar/progres` | Capaian program, persentase, aktivitas Semua, Berjalan dan Selesai | Persentase 100% memerlukan seluruh materi selesai. Daftar aktivitas dan statistik berjalan memakai kriteria yang sama. Posisi tampil hingga detik. |
| Evaluasi `/belajar/kuis/:id` | Sedang dikerjakan, Hasil sebelumnya, perbarui, lihat dan tutup hasil | Nomor percobaan dan waktu membedakan nilai yang sama. Kembali dari hasil membawa peserta ke tab riwayat. Kesalahan mengambil nilai dapat dicoba lagi tanpa membuat percobaan baru. |
| Jadwal `/belajar/jadwal` | Mendatang, Kajian saya, Perubahan, Semua, tanggal, jenis, program, lokasi | Filter tidak menghapus ketikan. Diuji navigasi ke detail agenda, kurikulum dan lokasi, salin tautan serta unduh kalender berformat ICS. |
| Lokasi `/belajar/lokasi` dan detail | Cari lokasi, kosongkan filter, buka detail, alamat, bagikan, peta, agenda di lokasi | Detail dan jadwal terhubung. Alamat serta aksi bagikan tersedia. Tujuan peta diperiksa sebagai tautan keluar. |
| Tersimpan `/tersimpan` | Penanda kajian dan pertemuan, cari, buka kembali, hapus | Penanda baru dibaca dari akun dan digabung dengan koleksi browser tanpa menggandakan entri. Penyimpanan ulang penanda yang sama tidak membuat duplikat. |
| Catatan `/tersimpan?tab=catatan` | Cari isi atau judul, edit, hapus, buka waktu, ekspor TXT | Unduhan hanya memuat hasil yang terlihat. Catatan lokal berlabel perangkat. Judul konten yang sudah tidak tersedia tidak menghalangi akses ke isi catatan. |
| Profil `/akun` | Nama, email, preferensi, simpan, batalkan, sesi | Nama tampilan disimpan ke identitas dan profil dalam satu transaksi. Email tetap mengikuti penyedia akun. Perubahan preferensi dapat dibatalkan sebelum disimpan. |
| Pelengkapan profil `/onboarding` | Isi nama, ketentuan, privasi, persetujuan, simpan dan masuk ringkasan | Nama terisi dari identitas jika tersedia. Baris profil dibuat bila belum ada. Identitas dimuat ulang setelah profil dan persetujuan tersimpan. |

## Dasar desain

Palet mengikuti [panduan desain](../design.md) dan [pemeriksaan desain portal](audit-ui-ux.md#lampiran-pemeriksaan-desain). Warna kertas dan hijau tua dipertahankan. Kondisi selesai, aktif, gagal, dan belum dimulai juga ditulis agar dapat dibedakan tanpa mengandalkan warna. Ilustrasi papercut gurun, Ka'bah dan kubah hijau menggunakan [aset lokal](../public/majelis-ilmu.webp). Tombol utama dan opsi jawaban memiliki tinggi sentuh minimal 44 piksel. Ukuran layar kecil diuji dengan judul pertemuan panjang.

## Perilaku data

- Fungsi `/api/collection` menggunakan tabel `user_notes` dan `bookmarks` yang sudah ada. Akun yang sedang masuk menentukan pemilik data. Perubahan ini tidak menambah migrasi basis data.
- Catatan lama tetap lokal, termasuk bila diedit. Peserta dapat mengunduh salinannya. Catatan baru dari akun peserta dapat dibaca di sesi lain setelah memuat ulang koleksi. Demo tetap menggunakan penyimpanan browser.
- Akun demo baru dimulai tanpa penanda, catatan atau riwayat buatan yang mengacu ke materi contoh lama. Data yang sudah tersimpan tidak dihapus. Jika browser menolak penyimpanan, peserta demo melihat pesan gagal.
- Preferensi pengingat dan lanjut otomatis berlaku pada browser tersebut. Pengingat ditampilkan di ringkasan. Draf jawaban hanya berada di tab saat ini. Percobaan dan nilai tersimpan di server.
- Posisi video berasal dari penanda yang dipilih secara eksplisit. Sistem tidak menganggap lama halaman terbuka sebagai waktu menonton.

## Verifikasi

### Pengujian lokal

- Aplikasi dijalankan dengan Node.js 24, Vite, fungsi Netlify lokal, Better Auth, dan basis data PGlite sementara. Akun pengujian menggunakan sesi masuk berbeda. Tidak ada data produksi yang diubah.
- Pemeriksaan awal memakai 19 keadaan halaman pada lebar 360 dan 1366 piksel. Hasilnya mencakup teks status yang kurang kontras dan judul pertemuan yang terpotong.
- Pemeriksaan akhir mencakup 25 keadaan halaman pada lima lebar layar, yaitu 320, 360, 768, 1024, dan 1366 piksel. Ada 125 kombinasi halaman dan ukuran layar. Dua belas tampilan interaksi tambahan meliputi daftar selesai, filter, catatan, koleksi, PDF, materi, daftar pertemuan, pengerjaan kuis, hasil, riwayat, detail agenda, dan lokasi.
- Pemeriksaan otomatis menggunakan Playwright dan axe-core dengan aturan WCAG 2.0 dan 2.1 level A dan AA serta praktik baik. Pada 137 pemeriksaan tersebut tidak terdeteksi pelanggaran axe atau halaman yang melebar secara horizontal. Pemeriksaan tidak memasukkan isi iframe pihak ketiga. Angka ini tidak menyatakan sertifikasi aksesibilitas.
- Seluruh 568 tes dalam 70 berkas lulus. Build produksi, lint dan pemeriksaan spasi Git selesai dengan kode keluar nol.
- Perintah verifikasi proyek adalah `npm run build`, `npm run lint`, `npm test -- --reporter=dot --maxWorkers=2` dan `git diff --check`. Pengujian otomatis mencakup skenario kegagalan yang sengaja dibuat. Beberapa tes server menampilkan peringatan Better Auth tentang URL dasar pada lingkungan tes tanpa konfigurasi produksi.

### Catatan pengujian interaksi

| Skenario | Hasil yang diamati |
| --- | --- |
| Ketik cepat `tauhidform` dengan jeda 3 milidetik, lalu hapus kata pencarian dan ganti status pertemuan | Kelima halaman mempertahankan sepuluh huruf. Setelah reset, filter berjalan tidak memunculkan kata pencarian lama. |
| Ikuti kajian, tekan berhenti, batalkan, lalu konfirmasi | Kajian tetap berada di Diikuti setelah dibatalkan. Kajian kembali ke Tersedia setelah dikonfirmasi. |
| Tandai pertemuan selesai, buka aktivitas, kembali ke materi, lalu batalkan status | Status materi dan daftar aktivitas berubah sesuai tindakan. Status pendaftaran selesai tetap terpisah dari progres materi. |
| Pilih penanda 07:33, buat catatan di ponsel, edit di sesi desktop, buka tautan dan hapus | Kedua sesi akun yang sama melihat catatan. Tautan memuat posisi 453 detik. Akun lain tidak melihat catatan. Pengujian basis data menolak edit dan hapus oleh akun lain serta penimpaan versi lama. |
| Cari satu catatan lalu unduh | Teks hasil pencarian ada dalam berkas TXT. Catatan lain tidak ikut diunduh. |
| Pilih PDF, perbesar, tekan Escape, buka daftar pertemuan dan cari judul panjang | Pratinjau ditutup, materi lain dapat dipilih, daftar dapat difilter dan pencarian dapat dihapus. |
| Kerjakan satu soal, buka progres, lanjutkan kuis dan kirim | Jawaban pertama muncul lagi di tab yang sama. Tombol kirim aktif sesudah seluruh soal dijawab. Setelah percobaan keempat pada kuis uji, percobaan baru terkunci dan pembahasan dapat dibuka. |
| Putuskan respons koleksi, riwayat kuis, simpan profil, dan keluar akun dengan simulasi HTTP 503 | Tersedia pemulihan koleksi dan riwayat. Formulir nama mempertahankan isian dan bisa dibatalkan. Keluar dapat diulang. Sesudah berhasil, sesi berakhir dan akses ke profil mengarah ke halaman masuk. |
| Isi profil, simpan nama, ubah preferensi, batalkan, simpan dan muat ulang | Nama tersimpan dan preferensi tetap terbaca setelah halaman dimuat ulang. Pelengkapan profil dan pencatatan persetujuan mengarah ke ringkasan pada akun simulasi. |
| Masuk melalui Mode demo pengembangan, buka Lainnya, cari penanda, periksa Catatan dan keluar | Demo baru menampilkan koleksi kosong dan keluar dari menu mengarah ke halaman masuk. Data lama di browser tetap dipertahankan. |
| Filter jadwal, buka detail, unduh, salin tautan, buka lokasi dan lihat seluruh agenda di lokasi | Berkas ICS berisi acara dan memakai ekstensi yang tepat. Kontrol agenda dan lokasi mengarah ke halaman terkait. |

### Batas pemeriksaan

Pemutaran dari jaringan YouTube, isi berkas PDF pada penyimpanan eksternal, siaran langsung, aplikasi peta, masuk melalui Google dan pengiriman ke kalender pihak ketiga belum diuji langsung. Browser pengujian membatasi jaringan ke server lokal. Alamat, parameter waktu, pemilih materi, perilaku saat gagal dan unduhan lokal diperiksa terpisah. Peramban menggunakan mesin Chromium. Safari, perangkat fisik dan pembaca layar belum diuji. Hasil ini berlaku untuk ruang kerja lokal dan belum merupakan verifikasi produksi.
