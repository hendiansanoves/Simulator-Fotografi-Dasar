/* Rumus optik, daftar lensa, dan misi. Sensor full frame dipotong 16:9 (36 x 20,25 mm). */
window.Optik = (function () {
  "use strict";
  var LEBAR = 36, TINGGI = 20.25, PUTARAN = 432; /* derajat per detik kitiran */
  var LENSA = [
    { f: 16, nama: "16 mm", jenis: "Ultra wide", maks: 2.8, dekat: .25, k: .2, p: .078, d: .082, ket: "Ruang tampak sangat luas. Dari dekat, wajah ikut melar." },
    { f: 24, nama: "24 mm", jenis: "Wide", maks: 1.4, dekat: .25, k: .1, p: .09, d: .078, ket: "Cocok untuk suasana lokasi dan ruang sempit." },
    { f: 35, nama: "35 mm", jenis: "Semi wide", maks: 1.4, dekat: .3, k: .04, p: .094, d: .072, ket: "Subjek dan lingkungannya sama-sama bercerita." },
    { f: 50, nama: "50 mm", jenis: "Normal", maks: 1.4, dekat: .4, k: .015, p: .074, d: .07, ket: "Perspektif terasa wajar, seperti pandangan mata." },
    { f: 85, nama: "85 mm", jenis: "Tele potret", maks: 1.4, dekat: .8, k: 0, p: .106, d: .084, ket: "Proporsi wajah enak dilihat dan latar mudah blur." },
    { f: 100, nama: "100 mm makro", jenis: "Makro", maks: 2.8, dekat: .28, k: 0, p: .138, d: .074, ket: "Bisa fokus sangat dekat untuk detail kecil." },
    { f: 135, nama: "135 mm", jenis: "Tele", maks: 1.8, dekat: .7, k: 0, p: .128, d: .09, ket: "Latar terlihat mendekat dan membesar." },
    { f: 200, nama: "200 mm", jenis: "Tele panjang", maks: 2.8, dekat: 1.5, k: 0, p: .225, d: .09, putih: true, ket: "Menjangkau dari jauh. Sedikit goyang langsung terlihat." }
  ];
  var F = [1.4, 1.8, 2.8, 4, 5.6, 8, 11, 16, 22];
  var T = [2, 1, 1 / 2, 1 / 4, 1 / 8, 1 / 15, 1 / 30, 1 / 50, 1 / 60, 1 / 125, 1 / 250, 1 / 500, 1 / 1000, 1 / 2000, 1 / 4000];
  var ISO = [100, 200, 400, 800, 1600, 3200, 6400, 12800, 25600];
  var WB = [2500, 2800, 3200, 3600, 4000, 4500, 5000, 5600, 6500, 7500, 8500, 10000];
  function log(a, b, n) { var r = []; for (var i = 0; i < n; i++) r.push(a * Math.pow(b / a, i / (n - 1))); return r; }
  function lurus(a, b, s) { var r = []; for (var v = a; v <= b + 1e-6; v += s) r.push(Math.round(v * 100) / 100); return r; }
  var FOKUS = log(.25, 20, 110).concat([1000]), JARAK = log(.4, 7, 70), TINGGIK = lurus(.3, 2.3, .05), SUDUT = lurus(-60, 60, 2);

  var koma = function (v, n) { return v.toFixed(n).replace(".", ","); };
  function teksT(t) { return t >= 1 ? t + " dtk" : "1/" + Math.round(1 / t); }
  function meter(m) { return m > 100 ? "∞" : m < 1 ? Math.round(m * 100) + " cm" : koma(m, m < 10 ? 2 : 1) + " m"; }
  function lensa(f) { return LENSA.filter(function (l) { return l.f === f; })[0]; }
  /* diameter blur di sensor dibanding lebar gambar; tanda negatif = di depan titik fokus */
  function K(s) { var fm = s.f, fk = Math.max(s.fokus * 1000, fm * 1.2); return fm * fm / (s.a * (fk - fm)) / LEBAR; }
  function coc(s, d) { return K(s) * (d - s.fokus) / d; }
  function zona(s) {
    var c = .03, f = s.f, H = f * f / (s.a * c) + f, u = s.fokus * 1000;
    return { dekat: u * (H - f) / (H + u - 2 * f) / 1000, jauh: u >= H ? Infinity : u * (H - f) / (H - u) / 1000 };
  }
  var EV = { siang: 12, malam: 5 };
  /* selisih stop dari pencahayaan pas: 0 = pas, + = terlalu terang */
  function stop(s) { return EV[s.lokasi] - (Math.log2(s.a * s.a / s.t) - Math.log2(s.iso / 100)) - s.nd; }
  function goyang(s) { return s.tripod ? 0 : s.f * .03 * s.t / LEBAR; }
  function kelvin(k) {
    var t = k / 100, r, g, b;
    r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -.1332); g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -.0755);
    b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
    return [r, g, b].map(function (v) { return Math.pow(Math.min(255, Math.max(1, v)) / 255, 2.2); });
  }
  var DASAR = { siang: 5600, malam: 4000 };
  function gainWB(s) { var a = kelvin(DASAR[s.lokasi]), b = kelvin(s.wb), g = [a[0] / b[0], a[1] / b[1], a[2] / b[2]], l = g[0] * .3 + g[1] * .59 + g[2] * .11; return g.map(function (v) { return v / l; }); }

  /* ---------- penilaian ---------- */
  function rentang(v, a, b, tol) { return v < a ? Math.max(0, 1 - (a - v) / tol) : v > b ? Math.max(0, 1 - (v - b) / tol) : 1; }
  var pas = { teks: "Pencahayaan pas", nilai: function (m) { return rentang(Math.abs(m.ev), 0, .7, 1.8); }, saran: function (m) { return m.ev > 0 ? "Foto terlalu terang " + koma(m.ev, 1) + " stop. Kecilkan ISO, percepat shutter, atau naikkan angka f." : "Foto terlalu gelap " + koma(-m.ev, 1) + " stop. Buka diafragma, perlambat shutter, atau naikkan ISO."; } };
  var muka = { teks: "Wajah patung tajam", nilai: function (m) { return m.muka.ada ? rentang(Math.abs(m.muka.coc) + m.goyang, 0, .0012, .004) : 0; }, saran: function (m) { return !m.muka.ada ? "Wajah patung harus terlihat di dalam gambar." : m.goyang > .0012 ? "Kamera goyang. Pakai tripod atau percepat shutter." : "Fokus meleset. Ketuk wajah patung di preview."; } };
  function ukuran(a, b) { return { teks: "Ukuran wajah sesuai contoh", nilai: function (m) { return m.muka.ada ? rentang(m.kepala, a, b, .22) : 0; }, saran: function (m) { return m.kepala > b ? "Wajah terlalu besar. Mundurkan kamera atau pakai lensa lebih lebar." : "Wajah terlalu kecil. Dekatkan kamera atau pakai lensa lebih panjang."; } }; }
  var kitiran = { teks: "Kitiran terlihat utuh dan fokus", nilai: function (m) { return m.kitiran.ada ? rentang(Math.abs(m.kitiran.coc) + m.goyang, 0, .002, .006) : 0; }, saran: function (m) { return !m.kitiran.ada ? "Seluruh kitiran harus masuk ke dalam gambar." : m.goyang > .002 ? "Kamera goyang. Pakai tripod." : "Ketuk kitiran di preview supaya fokusnya tepat."; } };

  var MISI = [
    { judul: "Potret dengan latar lembut", lokasi: "siang", tugas: "Buat potret patung yang wajahnya tajam, sementara bangunan di belakangnya blur.", belajar: "Latar makin blur jika diafragma dibuka (angka f kecil), lensa lebih panjang, dan kamera lebih dekat ke subjek.",
      target: { f: 85, a: 1.8, t: 1 / 1000, iso: 100, jarak: 1.95 }, syarat: [muka, { bobot: 2, teks: "Latar belakang blur", nilai: function (m) { return rentang(m.latar, .022, 9, .02); }, saran: function () { return "Pakai f/1,4 sampai f/2,8 dengan lensa 85 mm atau lebih panjang."; } }, ukuran(.42, .75), pas] },
    { judul: "Semua harus tajam", lokasi: "siang", tugas: "Tanaman di depan, patung di tengah, dan rumah di belakang harus tajam dalam satu gambar.", belajar: "Angka f besar dan lensa lebar membuat ruang tajam (depth of field) menjadi dalam.",
      target: { f: 24, a: 11, t: 1 / 125, iso: 400, jarak: 2.5, fokus: 2 }, awal: { f: 85, a: 2.8, t: 1 / 500, jarak: 2.5 }, syarat: [{ bobot: 2, teks: "Tanaman masuk gambar dan tajam", nilai: function (m) { return m.tanaman.ada ? rentang(Math.abs(m.tanaman.coc), 0, .0011, .002) : 0; }, saran: function (m) { return m.tanaman.ada ? "Naikkan angka f ke f/11, lalu fokuskan ke jarak sekitar 2 m." : "Tanaman belum terlihat. Pakai lensa 16 atau 24 mm."; } }, muka, { bobot: 2, teks: "Rumah di belakang tajam", nilai: function (m) { return rentang(m.latar, 0, .0011, .002); }, saran: function () { return "Ruang tajam belum sampai ke latar. Pakai lensa lebar dan f/11."; } }, pas] },
    { judul: "Bekukan kitiran", lokasi: "siang", tugas: "Kitiran terus berputar. Buat baling-balingnya tampak diam dan tajam.", belajar: "Shutter cepat hanya merekam waktu yang sangat singkat, sehingga gerakan tampak membeku.",
      target: { f: 85, a: 2.8, t: 1 / 1000, iso: 200, jarak: 2, bidik: "kitiran" }, syarat: [kitiran, { bobot: 3, teks: "Putaran membeku", nilai: function (m) { return rentang(m.putar, 0, 1, 6); }, saran: function () { return "Percepat shutter ke 1/500 atau lebih cepat."; } }, pas] },
    { judul: "Putaran yang lembut", lokasi: "siang", tugas: "Sekarang tunjukkan bahwa kitiran sedang berputar. Patung dan tiang tetap tajam.", belajar: "Shutter lambat merekam jejak gerak. Di siang hari, filter ND menahan cahaya supaya foto tidak putih.",
      target: { f: 50, a: 8, t: 1 / 8, iso: 100, nd: 3, jarak: 2.1, bidik: "kitiran" }, syarat: [{ bobot: 3, teks: "Jejak putaran terlihat", nilai: function (m) { return m.kitiran.ada ? rentang(m.putar, 20, 130, 12) : 0; }, saran: function (m) { return !m.kitiran.ada ? "Seluruh kitiran harus masuk ke dalam gambar." : m.putar < 20 ? "Perlambat shutter ke 1/15 atau 1/8." : "Shutter terlalu lambat sampai bentuk kitiran hilang."; } }, { teks: "Kamera tidak goyang", nilai: function (m) { return rentang(m.goyang, 0, .0012, .004); }, saran: function () { return "Pasang kamera di tripod."; } }, pas] },
    { judul: "Malam yang bersih", lokasi: "malam", tugas: "Potret patung malam hari dengan warna wajar dan bintik (noise) sesedikit mungkin.", belajar: "Di tempat gelap, buka diafragma dulu, pakai tripod, baru naikkan ISO. WB sekitar 3200 K menetralkan lampu jalan.",
      awal: { a: 4, iso: 400 }, target: { f: 85, a: 1.8, t: 1 / 60, iso: 800, wb: 3200, jarak: 2 }, syarat: [muka, pas, { teks: "ISO 1600 atau lebih rendah", nilai: function (m) { return m.iso <= 1600 ? 1 : m.iso <= 3200 ? .5 : 0; }, saran: function () { return "ISO terlalu tinggi sehingga gambar berbintik. Buka diafragma atau perlambat shutter."; } }, { teks: "Warna netral", nilai: function (m) { return rentang(m.wb, 2800, 3600, 1200); }, saran: function (m) { return m.wb > 3600 ? "Gambar masih terlalu kuning. Turunkan WB ke sekitar 3200 K." : "Gambar terlalu biru. Naikkan WB ke sekitar 3200 K."; } }] },
    { judul: "Bola-bola bokeh", lokasi: "malam", tugas: "Ubah rangkaian lampu di belakang patung menjadi lingkaran cahaya yang besar.", belajar: "Titik cahaya di luar fokus berubah menjadi bokeh. Bentuknya mengikuti bukaan diafragma.",
      awal: { a: 4, iso: 400 }, target: { f: 85, a: 1.4, t: 1 / 125, iso: 800, wb: 3600, jarak: 1.9 }, syarat: [muka, { bobot: 2, teks: "Bokeh besar", nilai: function (m) { return rentang(m.lampu, .03, 9, .025); }, saran: function () { return "Buka diafragma selebar mungkin, pakai 85 mm atau lebih, dan dekati patung."; } }, ukuran(.36, .8), pas] },
    { judul: "Melukis cincin cahaya", lokasi: "malam", tugas: "Ujung kitiran menyala di malam hari. Rekam putarannya menjadi cincin cahaya.", belajar: "Shutter setengah detik atau lebih menggabungkan seluruh lintasan cahaya. Tripod wajib dipakai.",
      awal: { a: 4, iso: 400 }, target: { f: 50, a: 5.6, t: 1 / 2, iso: 200, wb: 3600, jarak: 2, bidik: "kitiran" }, syarat: [{ bobot: 2, teks: "Cincin cahaya tersambung", nilai: function (m) { return m.kitiran.ada ? rentang(m.putar, 90, 9999, 60) : 0; }, saran: function (m) { return m.kitiran.ada ? "Perlambat shutter ke 1/4 detik atau lebih lambat." : "Seluruh kitiran harus masuk ke dalam gambar."; } }, { teks: "Kamera tidak goyang", nilai: function (m) { return rentang(m.goyang, 0, .0012, .004); }, saran: function () { return "Pasang kamera di tripod."; } }, pas] },
    { judul: "Menarik latar mendekat", lokasi: "siang", tugas: "Buat papan pengumuman di belakang tampak besar dan dekat, tetapi ukuran wajah patung tetap seperti potret.", belajar: "Perspektif ditentukan oleh jarak kamera. Mundur jauh lalu pakai lensa tele membuat latar terlihat membesar.",
      target: { f: 200, a: 5.6, t: 1 / 250, iso: 200, jarak: 6.2 }, syarat: [{ bobot: 2, teks: "Kamera mundur minimal 4 m", nilai: function (m) { return rentang(m.jarak, 4, 99, 1); }, saran: function () { return "Mundurkan kamera sampai 4 m atau lebih, lalu ganti ke lensa tele."; } }, ukuran(.32, .72), muka, pas] }
  ];
  function nilai(i, m) {
    var r = MISI[i].syarat.map(function (y) { var v = y.nilai(m); return { teks: y.teks, v: v, b: y.bobot || 1, saran: v < .95 ? y.saran(m) : "" }; });
    return { rinci: r, skor: Math.round(r.reduce(function (a, b) { return a + b.v * b.b; }, 0) / r.reduce(function (a, b) { return a + b.b; }, 0) * 100) };
  }
  return { LENSA: LENSA, F: F, T: T, ISO: ISO, WB: WB, FOKUS: FOKUS, JARAK: JARAK, TINGGI: TINGGIK, SUDUT: SUDUT, LEBAR: LEBAR, SENSOR_T: TINGGI, PUTARAN: PUTARAN, koma: koma, teksT: teksT, meter: meter, lensa: lensa, K: K, coc: coc, zona: zona, stop: stop, goyang: goyang, gainWB: gainWB, MISI: MISI, nilai: nilai };
})();
