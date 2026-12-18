# Audit kinerja dan penghapusan di ruang admin

Pengukuran pada 18 Desember 2026 membandingkan rilis `d609e50` dengan perubahan lokal. Semua percobaan hapus memakai basis data sementara. Produksi hanya diakses sebagai tamu untuk membaca halaman dan API.

## Temuan di produksi

Pada kunjungan pertama ke beranda, judul muncul setelah 1,65 detik. API jadwal membutuhkan 5,63 detik, lokasi 5,21 detik, dan pengaturan 4,75 detik. Ketiganya berjalan bersamaan. Pada kunjungan berikutnya, durasi jadwal turun ke 1,67 detik dan lokasi ke 0,55 detik. Angka ini mencakup jaringan dan waktu server. Penyebab jeda di Netlify atau koneksi ke basis data belum dapat dipisahkan dari dua kunjungan ini.

## Perbandingan lokal

Dua build produksi berjalan di browser Chromium dengan basis data PGlite terpisah, masing-masing memuat 601 akun dan 600 pendaftaran sintetis. Pengujian memasukkan jeda 100 ms per permintaan API. Profil admin disimulasikan dan fungsi data memakai akun pengembangan. Angka waktu di bawah adalah median tiga kali membuka halaman dari awal hingga respons API terakhir selesai. Ukuran mencakup isi seluruh respons API setelah didekompresi.

| Halaman | Permintaan sebelum → sesudah | Ukuran sebelum → sesudah | Median sebelum → sesudah |
| --- | --- | --- | --- |
| Dashboard admin | 11 → 3 | 3.476 → 1.041 byte | 557 → 425 ms |
| Semua pengguna | 6 → 3 | 141.272 → 6.148 byte | 907 → 738 ms |
| Data pendaftaran | 13 → 3 | 291.203 → 6.373 byte | 1.100 → 753 ms |

- Dashboard kini meminta jumlah program, pertemuan, lokasi aktif, jadwal dan tiga draf terbaru per jenis melalui satu panggilan ke `/api/admin/summary`. Dua panggilan lain memeriksa profil serta kemampuan akun.
- Daftar pengguna dan pendaftaran memuat 20 baris per halaman. Pencarian menunggu 250 ms setelah ketikan terakhir dan mencakup seluruh hasil. Judul program dikirim bersama pendaftaran sehingga tab ini bisa dibuka tanpa mengunduh direktori akun dan katalog program.
- Hasil pemeriksaan akun dipakai kembali hingga tiga detik untuk membuka menu dan profil. Pemeriksaan sesi baru tetap membaca server. Masuk, keluar dan perubahan profil membersihkan data yang relevan. Setiap fungsi server memeriksa izin operasi secara terpisah.
- JavaScript awal turun dari 764.856 menjadi 599.047 byte, atau dari sekitar 232 menjadi 191 KB dengan gzip. Perhitungan menjumlahkan modul awal dan tautan `modulepreload` di `dist/index.html`. Pembaca CSV baru dimuat saat membuka Impor CSV.
- Halaman beranda hanya meminta dua agenda mendatang dan tiga lokasi aktif. Server tetap memeriksa pengaturan jadwal. Perhitungan waktu agenda menggunakan aturan WIB, WITA dan WIT yang sama di server dan browser.

Dalam tiga pengukuran awal yang memuat aset lewat intersepsi browser, median respons API terakhir beranda berubah dari 287 ke 413 ms. Pengukuran ulang melalui server HTTP lokal dengan sepuluh kunjungan per versi dan urutan bergantian menghasilkan 233,5 dan 233 ms. Median tampilan konten pertama sama-sama 110 ms. Ilustrasi mulai diminta lebih cepat, dari 70,5 ke 10,5 ms. Waktu muat beranda secara keseluruhan belum menunjukkan peningkatan yang konsisten.

## Cara menggunakan Hapus

| Menu | Tindakan | Perlindungan |
| --- | --- | --- |
| Peserta & pengguna → Semua pengguna | Pilih **Hapus akun** dan ketik email akun. | Hanya admin dapat menghapus akun yang tidak memegang peran pengelola. Akun sendiri, akun dengan riwayat belajar, koleksi, persetujuan atau pendaftaran dilindungi. Jika ada pendaftaran, **Lihat pendaftaran** membuka daftar yang sudah difilter. |
| Peserta & pengguna → Data pendaftaran atau Program → Peserta | Pilih **Hapus pendaftaran** untuk satu peserta dan satu program. | Akun tetap tersedia. Pendaftaran yang selesai, berubah sejak dibuka, memiliki progres, catatan atau percobaan kuis tidak dapat dihapus. |
| Program → Seri & Kitab | Gunakan **Hapus seri** pada seri atau **Hapus kitab** di katalog bersama. | Hapus seri melepaskan tautan ke kitab. Kitab yang masih digunakan seri atau modul dilindungi. Program dengan revisi terkunci mengikuti alur revisi. |
| Program → Pertemuan & Materi → Kelola kuis | Pilih **Hapus kuis** lalu konfirmasi. | Hanya kuis yang belum pernah dimulai peserta. Soal dan pilihan ikut dihapus. Materi dan pertemuan tetap ada. Kuis yang sudah dikerjakan dapat disembunyikan. |

Tombol hapus yang sudah tersedia pada program, modul, pertemuan, jadwal, lokasi dan pengumuman sekarang menyertakan teks. Hak hapus konten tetap mengikuti izin penerbit dan admin. Server menolak penghapusan data yang masih dirujuk. Penghapusan bersifat permanen dan dilakukan satu per satu.

## Verifikasi

- Node 24, build produksi, lint, serta 577 tes dalam 71 berkas lulus.
- Uji browser memeriksa perpindahan halaman, pencarian, impor CSV hingga dialog terbuka, pembatalan, konfirmasi, hasil di basis data uji, penanganan konflik kitab, dan penolakan akses tamu. Respons konflik kitab di browser disimulasikan.
- Pemeriksaan otomatis pada 18 tampilan admin di lebar 340, 360 dan 1.366 piksel tidak mendeteksi halaman melebar atau pelanggaran aturan axe-core yang diuji. Pengujian memakai emulasi browser.
- Waktu produksi sesudah perubahan, login Google dan transaksi dengan akun produksi belum diuji. Setelah rilis, ulangi pemeriksaan di domain produksi dan bandingkan durasi fungsi Netlify dengan kueri basis data bila jeda awal masih tinggi.
