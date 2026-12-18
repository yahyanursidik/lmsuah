# Audit dan implementasi ruang admin Kajian UAH

Audit ini melanjutkan [audit portal](audit-ui-ux.md) dengan pemeriksaan per menu, tab, formulir dan peran. Semua contoh menggunakan data uji. Perubahan aplikasi, pengujian dan laporan ini disiapkan di ruang kerja lokal.

## Hasil yang paling berdampak

- **Akun peserta.** Pembuatan akun, kredensial, profil dan peran kini berlangsung dalam satu transaksi per peserta. Kegagalan satu tahap membatalkan baris itu. Admin bisa melihat baris CSV mana yang berhasil dan mana yang harus diperbaiki.
- **Materi belajar.** Admin dapat mencari pertemuan lintas program dan langsung membuka kartu yang bersangkutan di kurikulum. Langkah persiapan mengarahkan admin ke bagian yang belum lengkap sebelum program bisa terbit.
- **Hak akses.** Akun dengan beberapa peran mendapat tampilan sesuai peran pengelola dan izin yang dikembalikan server. Daftar pendaftaran pribadi tidak lagi muncul sebagai jumlah peserta seluruh program untuk peninjau.
- **Publikasi.** Pengumuman baru tanpa pilihan status disimpan sebagai draf. Perubahan pengaturan dari sesi lama ditolak bila versi di server sudah berubah. Alur tinjauan terpisah dan PDF privat tetap mengikuti konfigurasi server.

## Bukti visual

Perbandingan menggunakan lebar 360 piksel. Jumlah akun dan pertemuan berubah selama pengujian tambah, ubah, impor dan hapus.

| Bagian | Sebelum | Sesudah |
| --- | --- | --- |
| Peserta dan pengguna | ![Panel pengguna lama dengan tombol bertumpuk](audit-ui/admin-akun-awal.png) | ![Aksi, pencarian, filter peran dan kontak pengguna](audit-ui/admin-akun-baru.png) |
| Daftar pertemuan | ![Pengelolaan materi lama](audit-ui/admin-pertemuan-awal.png) | ![Filter program dan status serta tautan materi dan kuis](audit-ui/admin-pertemuan-baru.png) |
| Persiapan program | ![Empat langkah lama dalam satu kolom](audit-ui/admin-persiapan-awal.png) | ![Empat langkah dan awal daftar pemeriksaan pada satu layar](audit-ui/admin-persiapan-baru.png) |

Contoh lain memperlihatkan [kurikulum pada lebar 1024 piksel](audit-ui/admin-kurikulum.png), [hasil impor sebagian](audit-ui/admin-impor.png) dan [tombol pengaturan pada lebar 320 piksel](audit-ui/admin-pengaturan.png).

## Temuan dan perbaikan per menu

| Menu atau tab | Masalah yang diperiksa | Implementasi dan perilaku yang diharapkan |
| --- | --- | --- |
| Navigasi utama | Pencarian “materi” juga menemukan “pemateri”. Laci bisa menutup saat berpindah cepat. | Pencarian mengenali tugas seperti impor CSV, draf pertemuan dan pemeliharaan. Laci mengikuti halaman aktif. Escape mengembalikan fokus ke pemicu. Menu desktop, pintasan dan navigasi bawah mengikuti izin. |
| Dashboard | Draf pertemuan sulit ditemukan. | Pintasan membuka daftar yang sudah difilter. Tautan pertemuan membawa pengguna ke kartu terkait di program. Periksa juga jumlah, daftar kosong dan tombol segarkan. |
| Program Kajian | Judul kurang jelas sebagai tautan, tautan draf dapat disalin, dan tindakan berisiko terlalu mudah dipilih. | Judul membuka detail. Hanya program terbit yang memiliki aksi salin tautan publik. Ada konfirmasi kembali ke draf. Fokus awal dialog hapus berada pada Batal. Aksi arsip dan hapus permanen tetap terpisah. |
| Daftar Pertemuan | Istilah materi dan pertemuan bercampur. Pencarian tidak membantu memilih program. | Tersedia pencarian judul atau alamat, filter program dan status, jumlah materi, penanda kuis, paginasi dan tautan ke pertemuan terpilih. Pencarian dan filter disimpan di URL. |
| Peserta & Pengguna, Semua pengguna | Data kontak dan tindakan sulit dipakai di ponsel. Hitungan peserta dan admin tumpang tindih tanpa konteks. | Cari nama, email, telepon atau peran. Saring satu peran, hapus filter, buka detail, edit profil, pilih peran atau ganti sandi lokal. Akun dapat dihitung sebagai peserta sekaligus admin bila keduanya berlaku. |
| Peserta & Pengguna, Data pendaftaran | Riwayat per program sulit ditelusuri. | Filter berdasarkan status dan pencarian. Buka profil dari nama pengguna, lalu ikuti judul program untuk melihat daftar pesertanya. Nama status dan tanggal ditampilkan dalam bahasa Indonesia. |
| Lokasi Majelis | Alamat singkat manual berubah ketika nama diedit. Tautan peta, foto dan status kurang jelas. | Nama yang berubah mempertahankan slug manual. Ada validasi kontak dan URL, pratinjau foto, akses peta, status aktif atau nonaktif, pencarian, penyegaran dan pemberitahuan hasil. Data yang masih dipakai jadwal terlindungi saat dihapus. |
| Jadwal & Agenda | Konteks program hilang dan waktu selesai yang lebih awal dapat tersimpan. | Daftar dan jumlah mengikuti filter program. Formulir membantu mengisi judul, lokasi, tanggal, zona waktu, pemateri, tautan siaran, perubahan status dan alasannya. Pemeriksaan urutan waktu berlaku juga ketika hanya satu jam diubah melalui API. |
| Pengumuman | Status awal berisiko langsung terbit. Judul kosong dan tautan tidak valid bisa lolos. | Status awal Draf. Admin dapat memeriksa isi, gambar dan tautan, memfilter daftar, menerbitkan, mengedit dan menghapus. Akses publik dibatasi ke konten terbit. |
| Pengaturan Sistem | Tindakan simpan jauh di bawah formulir. Perubahan pengelola lain dapat tertimpa. | Identitas portal, kontak, zona waktu, pendaftaran, pemeliharaan, akses jadwal dan unduh PDF ada dalam satu formulir. Bilah tindakan menunjukkan perubahan, simpan dan batalkan. Saat ada konflik versi, muat ulang nilai terbaru sebelum menyimpan ulang. |

### Program Kajian dan enam submenu

| Submenu atau langkah | Perbaikan dan pemeriksaan |
| --- | --- |
| Ringkasan | Sampul dan kategori memberi konteks. Jumlah pertemuan, sumber, kuis dan peserta menaut ke bagian yang sesuai. Daftar kekurangan menunjukkan alasan program belum siap. |
| Persiapan, 1. Informasi program | Periksa sampul, kategori, judul, slug dan deskripsi. Perpindahan langkah atau tautan internal meminta konfirmasi jika formulir berubah. |
| Persiapan, 2. Pertemuan & materi | Tambahkan modul, pertemuan dan sumber dari alur yang sama dengan kurikulum. Pertemuan baru dimulai sebagai draf sampai syarat materi terpenuhi. |
| Persiapan, 3. Evaluasi & jadwal | Kondisi kosong menawarkan pembuatan pertemuan. Setiap kuis terikat ke judul pertemuan. Tautan jadwal mempertahankan program. Kuis dan jadwal bersifat opsional. |
| Persiapan, 4. Review & terbitkan | Periksa informasi dasar, pertemuan terbit dan ketersediaan materi. Tombol perbaikan menuju langkah terkait. Periksa ulang, pratinjau dan terbitkan ketika syarat terpenuhi. |
| Seri & Kitab | Buat atau edit kitab dan seri, kaitkan kitab, atur urutan serta status. Pencarian kosong menawarkan penghapusan filter. Izin penerbitan dan mode revisi membatasi penyuntingan langsung. |
| Pertemuan & Materi, modul dan urutan | Urutan berlaku untuk seluruh program. Tombol naik dan turun dibatasi di ujung daftar dan ketika hasil disaring. Pertemuan dari tautan langsung diberi fokus dan tanda. |
| Pertemuan & Materi, sumber | Kelola YouTube, PDF, audio, Drive, DOCX dan tautan. Simpan penanda waktu dalam menit atau jam. Pertahankan deskripsi pada waktu yang sama. Menghapus seluruh sumber memerlukan konfirmasi. |
| Pertemuan & Materi, kuis | Kelola judul, nilai minimum, jumlah percobaan, pertanyaan, bobot, pilihan, jawaban dan penjelasan. Opsi kosong atau duplikat ditolak. Satu soal memerlukan satu jawaban benar. Riwayat percobaan tetap dilindungi. |
| Pertemuan & Materi, PDF privat | Tombol muncul sesuai konfigurasi. Unggah, pengajuan, persetujuan, revisi dan arsip mengikuti hak tiap akun. Pengunggah tidak dapat menyetujui berkas sendiri. Persetujuan dalam alur revisi dilanjutkan melalui versi program. |
| Review & Revisi | Saat fitur belum aktif, tersedia tautan pemeriksaan kesiapan dan informasi teknis yang dapat dibuka. Saat aktif, alasan dan catatan dilengkapi petunjuk. Tautan versi di luar program memberikan jalan kembali. Editor membatasi urutan, menyediakan pratinjau dan mempertahankan draf lokal saat terjadi konflik. |
| Peserta | Daftar dibatasi ke program yang dipilih. Tersedia pencarian, status aktif, selesai atau berhenti, paginasi 20 baris dan detail peserta. Hanya akun yang dapat melihat seluruh pendaftaran yang memperoleh submenu tersebut. |

### Akun, impor dan perlindungan data

- Formulir tambah peserta dan penggantian sandi meminta konfirmasi sandi. Perubahan nama disinkronkan ke profil dan nama akun. Nomor telepon yang tidak dikirim dipertahankan. Akun tanpa kredensial lokal tidak mendapat tombol penggantian sandi lokal.
- Impor menggunakan templat CSV dengan kolom Nama, Email, No WhatsApp dan Kata sandi. Telepon opsional. Sandi wajib 8–128 karakter per peserta tanpa sandi bawaan. Gunakan sandi yang berbeda dan jaga kerahasiaan berkas.
- Pembaca CSV menerima koma atau titik koma, karakter BOM dan tanda kutip. Batas berkas 2 MB dengan satu peserta per baris. Pratinjau menyembunyikan sandi. Impor dikirim bertahap, maksimal sepuluh akun per permintaan. Jika ada kegagalan, perbaiki dan unggah hanya baris yang gagal.
- Penetapan peran memeriksa duplikasi dan mencegah penambahan peran pada diri sendiri. Hanya Super Admin yang boleh memberikan peran Super Admin. Server tetap memeriksa izin untuk setiap operasi.

## Verifikasi

Pengujian menggunakan Node 24, Chromium melalui Brave dan Playwright, handler aplikasi lokal dan PostgreSQL sementara melalui PGlite. Adapter pengujian mengembalikan nilai waktu mentah ke Drizzle agar pembacaan versi data sesuai dengan driver HTTP yang dipakai aplikasi.

| Pemeriksaan | Hasil dan cakupan |
| --- | --- |
| Build dan lint | `npm run build` dan `npm run lint` lulus. |
| Regresi | `npm test -- --reporter=dot --maxWorkers=2` lulus untuk 550 tes dalam 68 berkas. |
| Pemeriksaan awal | Enam dari 34 kombinasi tampilan dan lebar memunculkan temuan axe pada nama tombol urutan atau kontras status. Dialog hapus juga memerlukan perbaikan kontras dan fokus. |
| Pemeriksaan akhir | 18 tampilan pada lebar 320, 390, 768, 1024 dan 1366 piksel. Delapan menu utama, tab pendaftaran, enam submenu program dan tiga langkah tambahan dalam persiapan. |
| Formulir dan dialog | 16 keadaan dialog pada lebar 320 dan 1366 piksel, ditambah skenario akun, impor, PDF dan revisi. Periksa nama dialog, fokus, Escape, teks tombol, validasi dan posisi tindakan. |

Pada 90 kombinasi halaman dan lebar layar serta 32 tampilan dialog tersebut, axe-core tidak menemukan pelanggaran dan dokumen tidak melebar keluar layar. Pemeriksaan tambahan pada skenario akun, persetujuan dan menu juga lulus. Hasil ini berlaku untuk data dan keadaan yang diuji.

### Catatan interaksi browser

| Alur yang dijalankan | Hasil yang diperiksa |
| --- | --- |
| Masuk melalui Demo admin, buka menu, cari hasil kosong, pulihkan, tekan Escape dan buka lagi | Fokus kembali ke tombol pembuka. Tab dan Enter berhasil untuk pencarian impor CSV, draf pertemuan, pemateri, materi dan pemeliharaan. Permintaan identitas sebelum login mengembalikan 401 untuk pengunjung. |
| Tambah akun, buka detail, edit, konfirmasi sandi, tambah peran, impor data campuran | Perubahan profil terlihat setelah dibuka ulang. Kesalahan konfirmasi dan baris bermasalah ditampilkan. Satu akun berhasil dibuat dari berkas yang juga memuat satu email tidak valid dan satu email terdaftar. |
| Tambah program, edit, periksa empat langkah, coba terbit tanpa materi, batalkan atau hapus | Penerbitan belum lengkap diblokir. Program uji lengkap dapat diterbitkan, diperiksa melalui API tanpa login, lalu dikembalikan ke draf. |
| Buat seri dan kitab, modul, dua pertemuan, materi dan kuis | Penanda termasuk 23 jam 15 menit 32 detik terbaca kembali. Jawaban pilihan tunggal dan benar atau salah tersimpan. Tautan pencarian, ubah urutan dan hapus pertemuan uji berfungsi. |
| Buat dan edit lokasi, jadwalkan acara, ubah status, hapus jadwal lalu lokasi | Slug manual tetap, waktu tidak valid ditolak, zona WITA, tautan siaran manual dan status diundur tersimpan. |
| Buat pengumuman draf, periksa pratinjau, terbitkan, baca tanpa login lalu hapus | Draf disembunyikan dari pengunjung. Versi terbit tersedia melalui API publik lokal. |
| Ubah pengaturan, batalkan navigasi, simpan lalu pulihkan akses jadwal | Nilai isian tetap ada saat perpindahan dibatalkan. API jadwal tanpa login mengembalikan 403 saat ditutup dan 200 setelah dibuka lagi. |
| Masuk sebagai peserta, peninjau, kontributor dan admin dengan kombinasi peran | Peserta ditolak dari ruang admin. Peninjau dan kontributor tidak melihat menu akun, pengumuman atau pengaturan tanpa izin. Keduanya berbeda pada izin penambahan lokasi. |
| Unggah PDF uji, ajukan dan setujui dengan akun kedua, lampirkan pada revisi, simpan, ajukan, setujui dan terbitkan | Persetujuan sendiri diblokir. Judul versi terbit baru ditemukan pada API publik lokal. Penyimpanan PDF menggunakan simulasi sementara di memori. |

### Desain dan batas hasil

Warna hijau untuk aksi utama, merah untuk tindakan berisiko dan kuning untuk peringatan selalu disertai teks atau nama tindakan. Ikon membedakan submenu dan jenis sumber. Foto lokasi, sampul program dan gambar pengumuman membantu pengenalan konten. Latar formulir tetap sederhana agar data dan tindakan mudah dibaca. Pemeriksaan desain portal lainnya dicatat di [lampiran audit UI](audit-ui-ux.md#lampiran-pemeriksaan-desain).

Pemeriksaan otomatis memakai axe-core dengan aturan WCAG 2.0 dan 2.1 tingkat A dan AA serta praktik baik. Pengukuran lebar membandingkan lebar dokumen dengan viewport. Pengujian ini tidak mencakup semua teknologi bantu, perangkat fisik, Safari atau Firefox. Uji berkas mencakup validasi dan pengolahan gambar dengan penyimpanan uji. OAuth eksternal, pengiriman email, layanan penyimpanan produksi dan siaran langsung tidak digunakan.

Tidak ada migrasi basis data, perubahan konfigurasi fitur produksi, unggahan data peserta asli, push GitHub atau deployment Netlify dalam audit admin ini.
