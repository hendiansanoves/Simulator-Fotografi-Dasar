# Simulator Kamera dan Lensa

Media belajar kamera dan lensa untuk Broadcasting dan Perfilman SMK Negeri 7 Surakarta.
Pengembang: Noves Hendiansa, S.Sn.

## Cara memakai

- **Preview kamera:** ketuk untuk memfokuskan, geser untuk mengarahkan kamera, gulir atau cubit untuk maju mundur.
- **Lokasi 3D:** geser untuk memutar pandangan. Garis kuning adalah bidang pandang lensa, area hijau adalah zona tajam.
- **Cincin di bawah:** pilih pengaturan (Lensa, Diafragma, Shutter, dan lainnya), lalu putar cincinnya.
- **Tombol merah:** menjepret foto. Di komputer bisa juga dengan tombol spasi.
- **Misi:** delapan tugas bernilai. Nilai terbaik dan fotonya bisa diunduh sebagai PDF di menu **Hasil**.

## Membuka tanpa internet

- **Komputer atau PID:** salin folder ini, lalu klik dua kali `index.html` (Chrome atau Edge).
- **HP:** buka alamat GitHub Pages sekali dengan internet dan tunggu pesan "Tersimpan". Setelah itu bisa dibuka tanpa internet.

Unduhan pertama sekitar 16 MB.

## Memasang di GitHub Pages

1. Masuk ke github.com, tekan **New repository**. Isi nama, misalnya `kamera-lensa`, pilih **Public**, lalu **Create repository**.
2. Tekan **uploading an existing file**. Pilih **semua isi** folder ini (bukan foldernya), lalu seret ke halaman itu.
3. Tunggu semua berkas selesai diunggah, lalu tekan **Commit changes**.
4. Buka **Settings > Pages**. Di bagian **Branch** pilih `main` dan `/ (root)`, lalu **Save**.
5. Tunggu beberapa menit. Alamatnya: `https://NAMA-AKUN.github.io/kamera-lensa/`

## Mengubah isi

- Daftar lensa, penjelasan, dan misi ada di `optik.js`.
- Kalau berkas di `bahan`, `img`, `huruf`, atau `pustaka` diganti, naikkan angka `VERSI` di `sw.js`.

## Sumber

- Benda 3D dan foto lokasi 360 derajat: Poly Haven (polyhaven.com), lisensi CC0.
- Logo: milik SMK Negeri 7 Surakarta.
- three.js 0.160.0 (MIT), jsPDF 2.5.1 (MIT), huruf Barlow (SIL Open Font License 1.1).
