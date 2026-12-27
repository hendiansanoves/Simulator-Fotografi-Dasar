(function () {
  "use strict";
  var O = Optik, A = Adegan, K = Kamera, $ = function (i) { return document.getElementById(i); }, koma = O.koma;
  function simpan(k, v) { try { localStorage.setItem("skl_" + k, JSON.stringify(v)); } catch (e) { } }
  function ambil(k, d) { try { var v = localStorage.getItem("skl_" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function aman(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pesan(t) { var p = $("pesan"); p.textContent = t; p.hidden = false; clearTimeout(pesan.t); pesan.t = setTimeout(function () { p.hidden = true; }, 2600); }

  var AWAL = { f: 35, a: 8, t: 1 / 60, iso: 100, wb: 5600, nd: 0, jarak: 3, tinggi: 1.45, sudut: 0, fokus: 2.8, geser: 0, angguk: 0, tripod: false, puncak: false, lokasi: "siang" };
  var S = Object.assign({}, AWAL, { f: 50, a: 2.8, t: 1 / 500, tripod: true, jarak: 2.4 }), titikAF = A.MUKA, misi = -1, aktif = "f", mode = "awal", sibuk = false, siap = false, siswa = { nama: "", kelas: "" }, rekor = {}, contoh = {}, dpr = 1, kotak = {};

  /* ---------- parameter kamera ---------- */
  var fk = function (v) { return "f/" + (v % 1 ? koma(v, 1) : v); };
  var P = {
    f: { n: "Lensa", arr: O.LENSA.map(function (l) { return l.f; }), teks: function (v) { return v + " mm"; }, ket: function () { var l = O.lensa(S.f); return l.jenis + ". " + l.ket; } },
    a: { n: "Diafragma", arr: O.F, teks: fk, ket: function () { return S.a <= 2.8 ? "Lubang lensa besar: cahaya banyak, ruang tajam tipis, latar blur." : S.a <= 8 ? "Lubang sedang: ruang tajam cukup untuk satu orang atau kelompok kecil." : "Lubang kecil: hampir semua tajam, tetapi cahaya yang masuk sedikit."; } },
    t: { n: "Shutter", arr: O.T, teks: O.teksT, ket: function () { return S.t <= 1 / 500 ? "Sangat cepat: gerakan membeku, cahaya yang masuk sedikit." : S.t === 1 / 50 ? "1/50 adalah patokan video 25 fps, karena gerakannya terasa wajar." : S.t <= 1 / 60 ? "Cukup cepat untuk orang diam. Gerakan cepat mulai berbayang." : S.t >= 1 / 4 ? "Sangat lambat: gerakan menjadi jejak cahaya. Wajib tripod." : "Lambat: gerakan berbayang dan kamera mudah goyang."; } },
    iso: { n: "ISO", arr: O.ISO, teks: String, ket: function () { return S.iso <= 400 ? "ISO rendah: gambar bersih, tetapi butuh cahaya cukup." : S.iso <= 1600 ? "ISO sedang: gambar lebih terang, bintik mulai muncul." : "ISO tinggi: terang di tempat gelap, tetapi penuh bintik (noise)."; } },
    wb: { n: "WB", arr: O.WB, teks: function (v) { return v + " K"; }, ket: function () { return S.wb <= 3600 ? "Angka rendah membuat gambar lebih biru. Pas untuk lampu kuning." : S.wb <= 6500 ? "Sekitar 5600 K menghasilkan warna wajar di siang hari." : "Angka tinggi membuat gambar lebih kuning dan hangat."; } },
    fokus: { n: "Fokus", arr: O.FOKUS, rapat: true, teks: O.meter, ket: function () { var z = O.zona(S); return "Titik paling tajam ada di " + O.meter(S.fokus) + ". Area tajam: " + O.meter(z.dekat) + " sampai " + O.meter(z.jauh) + "."; } },
    jarak: { n: "Jarak", arr: O.JARAK, rapat: true, teks: O.meter, ket: function () { return S.jarak < 1 ? "Sangat dekat: hidung dan dahi tampak lebih besar dari aslinya." : S.jarak > 4 ? "Jauh: wajah lebih datar. Dengan tele, latar tampak mendekat." : "Jarak kamera menentukan perspektif, lensa hanya memotong bingkainya."; } },
    tinggi: { n: "Tinggi", arr: O.TINGGI, rapat: true, teks: O.meter, ket: function () { return S.tinggi < 1.1 ? "Low angle: subjek tampak gagah dan berkuasa." : S.tinggi > 1.85 ? "High angle: subjek tampak kecil atau lemah." : "Eye level: sejajar mata, terasa netral."; } },
    sudut: { n: "Posisi", arr: O.SUDUT, rapat: true, teks: function (v) { return v === 0 ? "Depan" : Math.abs(v) + "° " + (v < 0 ? "kiri" : "kanan"); }, ket: function () { return "Geser kamera mengitari patung untuk memilih latar dan arah cahaya."; } }
  };
  function dekat(arr, v) { var b = 0; arr.forEach(function (x, i) { if (Math.abs(Math.log((x + 100) / (v + 100))) < Math.abs(Math.log((arr[b] + 100) / (v + 100)))) b = i; }); return b; }
  function batas() {
    var l = O.lensa(S.f); if (S.a < l.maks) { S.a = O.F.filter(function (v) { return v >= l.maks; })[0]; }
    if (S.fokus < l.dekat) S.fokus = l.dekat;
  }
  function ikutFokus() {
    if (!titikAF) return; K.pasang(S, K.cam, null); var d = K.lihat(titikAF, K.cam).d, l = O.lensa(S.f); S.fokus = Math.max(l.dekat, d); ikutFokus.gagal = d < l.dekat * .97;
  }
  function atur(k, v) {
    var a0 = S.a; if (k === "fokus") titikAF = null; S[k] = v; batas();
    if (k === "f" && S.a !== a0 && S.a > a0) pesan("Bukaan terbesar lensa ini " + fk(O.lensa(S.f).maks));
    if (k === "fokus" && S.fokus > v) pesan("Jarak fokus terdekat lensa ini " + O.meter(O.lensa(S.f).dekat));
    ikutFokus(); segar(); if (/jarak|tinggi|sudut/.test(k)) ikutiPandang();
  }
  function ikutiPandang() { K.pasang(S, K.cam, null); if (pandangKini) pandang(pandangKini); }

  /* ---------- ubin dan cincin ---------- */
  Object.keys(P).forEach(function (k) { var b = document.createElement("button"); b.dataset.k = k; b.setAttribute("role", "tab"); b.innerHTML = P[k].n + "<b></b>"; b.onclick = function () { aktif = k; pos = null; segar(); }; $("ubin").appendChild(b); });
  var saklar = [["nd", "Filter ND", function () { S.nd = S.nd === 0 ? 3 : S.nd === 3 ? 6 : 0; }, function () { return S.nd ? "ND" + Math.pow(2, S.nd) : "Lepas"; }, function () { return S.nd ? "Kacamata hitam untuk lensa: cahaya berkurang " + S.nd + " stop." : "Tanpa filter ND."; }],
    ["tripod", "Penyangga", function () { S.tripod = !S.tripod; }, function () { return S.tripod ? "Tripod" : "Genggam"; }, function () { return S.tripod ? "Kamera diam di tripod, aman untuk shutter lambat." : "Kamera digenggam. Aman jika shutter minimal 1/" + S.f + "."; }],
    ["puncak", "Bantu fokus", function () { S.puncak = !S.puncak; }, function () { return S.puncak ? "Nyala" : "Mati"; }, function () { return S.puncak ? "Garis merah menandai bagian yang tajam. Tidak ikut terekam di foto." : "Bantuan fokus dimatikan."; }]];
  saklar.forEach(function (q) { var b = document.createElement("button"); b.className = "saklar"; b.innerHTML = q[1] + "<b></b>"; b.onclick = function () { q[2](); segar(); $("ket").textContent = q[4](); }; q.b = b; $("ubin").appendChild(b); });

  var cc = $("cincin"), cg = cc.getContext("2d"), pos = null;
  function langkah() { var w = Math.max(120, cc.clientWidth), s = Math.min(1, 900 / w + .35); return P[aktif].rapat ? Math.max(.075 * s, 22 / w) : Math.max(.27 * s, 136 / w); }
  function gambarCincin() {
    var r = cc.getBoundingClientRect(), w = Math.round(r.width * dpr), h = Math.round(r.height * dpr); if (!w || !h) return; if (cc.width !== w || cc.height !== h) { cc.width = w; cc.height = h; }
    var p = P[aktif], n = p.arr.length, i0 = pos === null ? dekat(p.arr, S[aktif]) : pos, st = langkah(), g = cg, R = w / 2, cx = w / 2, gd = g.createLinearGradient(0, 0, w, 0);
    gd.addColorStop(0, "#050606"); gd.addColorStop(.18, "#1a1c1d"); gd.addColorStop(.5, "#3a3e40"); gd.addColorStop(.82, "#1a1c1d"); gd.addColorStop(1, "#050606"); g.fillStyle = gd; g.fillRect(0, 0, w, h);
    var yk = h * .62, a, x, c; /* gerigi karet */
    for (var k = -40; k <= 40; k++) { a = (k * .0393 - (i0 * st) % .0393); if (Math.abs(a) > 1.55) continue; x = cx + Math.sin(a) * R; c = Math.cos(a); g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(x, yk, Math.max(1, .017 * c * R), h - yk); g.fillStyle = "rgba(255,255,255," + .13 * c + ")"; g.fillRect(x + .017 * c * R, yk, Math.max(1, dpr), h - yk); }
    var fs = Math.min(h * .33, 30 * dpr), tiap = p.rapat ? 6 : 1; g.textAlign = "center"; g.textBaseline = "middle";
    for (var i = 0; i < n; i++) {
      a = (i - i0) * st; if (Math.abs(a) > 1.45) continue; x = cx + Math.sin(a) * R; c = Math.cos(a); var boleh = !(aktif === "a" && p.arr[i] < O.lensa(S.f).maks || aktif === "fokus" && p.arr[i] < O.lensa(S.f).dekat);
      g.globalAlpha = c * (boleh ? 1 : .28); g.fillStyle = "#f1efe8"; var besar = i % tiap === 0 || i === n - 1; g.fillRect(x - dpr * .75, yk - h * (besar ? .13 : .08), dpr * 1.5, h * (besar ? .13 : .08));
      if (besar && !(p.rapat && i !== n - 1 && n - 1 - i < 5)) { g.save(); g.translate(x, h * .27); g.scale(Math.max(.25, c), 1); g.font = (Math.round(i0) === i ? "700 " : "600 ") + fs + "px 'Barlow Condensed',sans-serif"; g.fillText(p.teks(p.arr[i]), 0, 0); g.restore(); }
    }
    g.globalAlpha = 1; g.fillStyle = "#e2372c"; g.fillRect(cx - 1.5 * dpr, yk - h * .16, 3 * dpr, h - yk + h * .16);
    cc.setAttribute("aria-label", p.n); cc.setAttribute("aria-valuetext", p.teks(S[aktif])); cc.setAttribute("aria-valuenow", Math.round(i0)); cc.setAttribute("aria-valuemin", 0); cc.setAttribute("aria-valuemax", n - 1);
  }
  function kePos(q) { var arr = P[aktif].arr, i = Math.max(0, Math.min(arr.length - 1, q)); pos = i; var v = arr[Math.round(i)]; if (v !== S[aktif]) { detak(); atur(aktif, v); } else gambarCincin(); }
  function tahap(d) { pos = null; kePos(dekat(P[aktif].arr, S[aktif]) + d); pos = null; segar(); }
  var tarik = null;
  cc.onpointerdown = function (e) { cc.setPointerCapture(e.pointerId); tarik = { x: e.clientX, p: dekat(P[aktif].arr, S[aktif]) }; };
  cc.onpointermove = function (e) { if (!tarik) return; var r = cc.clientWidth / 2, st = langkah(); kePos(tarik.p - (e.clientX - tarik.x) / (r * st)); };
  cc.onpointerup = cc.onpointercancel = function (e) { if (!tarik) return; var d = e.clientX - tarik.x, r = cc.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2; tarik = null; pos = null; if (Math.abs(d) < 5 && Math.abs(x) > 24) { var st = langkah(); kePos(dekat(P[aktif].arr, S[aktif]) + Math.round(Math.asin(Math.max(-.99, Math.min(.99, x / (r.width / 2)))) / st)); pos = null; } segar(); };
  cc.onkeydown = function (e) { var d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key]; if (d) { e.preventDefault(); tahap(d); } };
  cc.addEventListener("wheel", function (e) { e.preventDefault(); gulir += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY); if (Math.abs(gulir) > 24) { tahap(gulir > 0 ? 1 : -1); gulir = 0; } }, { passive: false }); var gulir = 0;
  [["kurang", -1], ["tambah", 1]].forEach(function (q) { var b = $(q[0]), t; b.onpointerdown = function () { tahap(q[1]); t = setTimeout(function u() { tahap(q[1]); t = setTimeout(u, 90); }, 420); }; b.onpointerup = b.onpointerleave = b.onpointercancel = function () { clearTimeout(t); }; b.onclick = function (e) { if (e.detail === 0) tahap(q[1]); }; });

  function segar() {
    [].forEach.call($("ubin").children, function (b) { var k = b.dataset.k; if (!k) return; b.lastChild.textContent = P[k].teks(S[k]); b.classList.toggle("on", k === aktif); b.setAttribute("aria-selected", k === aktif); });
    saklar.forEach(function (q) { q.b.lastChild.textContent = q[3](); q.b.classList.toggle("nyala", !!S[q[0]]); });
    var z = O.zona(S), e = O.stop(S); $("ket").textContent = ikutFokus.gagal && titikAF ? "Terlalu dekat. Lensa ini baru bisa fokus mulai " + O.meter(O.lensa(S.f).dekat) + "." : P[aktif].ket();
    $("hF").textContent = (titikAF ? "AF " : "MF ") + O.meter(S.fokus); $("hT").textContent = O.teksT(S.t); $("hA").textContent = fk(S.a); $("hI").textContent = "ISO " + S.iso; $("hM").textContent = (e > .05 ? "+" : e < -.05 ? "−" : "") + koma(Math.abs(e), 1);
    $("zona").innerHTML = "<b>Zona tajam</b> " + O.meter(z.dekat) + " sampai " + O.meter(z.jauh) + (z.jauh < 100 ? " (tebal " + O.meter(z.jauh - z.dekat) + ")" : "");
    var m = $("meter"), g = m.getContext("2d"); g.clearRect(0, 0, 260, 44); g.fillStyle = "#f1efe8"; for (var i = -9; i <= 9; i++) { var b = i % 3 === 0; g.fillRect(130 + i * 13 - 1, b ? 6 : 13, 2, b ? 18 : 11); } var x = 130 + Math.max(-3.2, Math.min(3.2, e)) * 39; g.fillStyle = Math.abs(e) <= .7 ? "#3fcf80" : "#ff6a5c"; g.beginPath(); g.moveTo(x, 26); g.lineTo(x + 9, 42); g.lineTo(x - 9, 42); g.fill();
    $("tengah").hidden = Math.abs(S.geser) + Math.abs(S.angguk) < 1; $("titik").classList.toggle("mf", !titikAF); $("titik").classList.toggle("gagal", !!ikutFokus.gagal);
    [].forEach.call(document.querySelectorAll("[data-lokasi]"), function (b) { b.classList.toggle("on", b.dataset.lokasi === S.lokasi); }); gambarCincin();
  }

  /* ---------- jendela preview: ketuk = fokus, geser = arahkan, gulir/cubit = maju mundur ---------- */
  function gerak(el, o) {
    var pt = {}, n = 0, jauh = 0, c0 = 0;
    el.addEventListener("pointerdown", function (e) { if (e.target.closest("button")) return; el.setPointerCapture(e.pointerId); pt[e.pointerId] = { x: e.clientX, y: e.clientY }; n = Object.keys(pt).length; if (n === 1) jauh = 0; else { jauh = 99; c0 = 0; } });
    el.addEventListener("pointermove", function (e) {
      var p = pt[e.pointerId]; if (!p) return; var dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; jauh += Math.abs(dx) + Math.abs(dy); var k = Object.keys(pt);
      if (k.length > 1) { var a = pt[k[0]], b = pt[k[1]], c = Math.hypot(a.x - b.x, a.y - b.y); if (c0) o.dekat(c0 / c); c0 = c; } else if (jauh > 6) o.geser(dx, dy);
    });
    function lepas(e) { if (!pt[e.pointerId]) return; delete pt[e.pointerId]; if (e.type === "pointerup" && jauh <= 6 && o.ketuk) o.ketuk(e); c0 = 0; }
    el.addEventListener("pointerup", lepas); el.addEventListener("pointercancel", lepas);
    el.addEventListener("wheel", function (e) { e.preventDefault(); o.dekat(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .0022)); }, { passive: false });
  }
  function jarakKali(k) { S.jarak = Math.max(.4, Math.min(7, S.jarak * k)); ikutFokus(); segar(); ikutiPandang(); }
  gerak($("pv"), {
    geser: function (dx, dy) { var d = O.LEBAR / S.f / $("pv").clientWidth * 57.3; S.geser = Math.max(-60, Math.min(60, S.geser + dx * d)); S.angguk = Math.max(-40, Math.min(40, S.angguk + dy * d)); ikutFokus(); segar(); }, dekat: jarakKali,
    ketuk: function (e) {
      if (sibuk) return; var r = $("pv").getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = 1 - (e.clientY - r.top) / r.height * 2; K.pasang(S, K.cam, null); var d = K.jarakDi(x, y); if (!d) return;
      var p = new THREE.Vector3(x, y, .5).unproject(K.cam).sub(K.cam.position), a = new THREE.Vector3(); K.cam.getWorldDirection(a); titikAF = K.cam.position.clone().addScaledVector(p, d / p.dot(a)); ikutFokus(); bip(); segar();
    }
  });
  gerak($("dn"), { geser: function (dx, dy) { K.orbit.yaw -= dx * .007; K.orbit.pitch = Math.max(-.02, Math.min(1.5, K.orbit.pitch + dy * .006)); pandang(""); }, dekat: function (k) { K.orbit.jarak = Math.max(.45, Math.min(8, K.orbit.jarak * k)); } });
  var tuju = null, pandangKini = "";
  function pandang(v) {
    pandangKini = v;
    [].forEach.call(document.querySelectorAll("[data-pandang]"), function (b) { b.classList.toggle("on", b.dataset.pandang === v); }); var z = Math.max(1, S.jarak) / 2, a = S.sudut * Math.PI / 180, c = K.cam.position; if (!v) { tuju = null; return; }
    tuju = v === "samping" ? { yaw: a + 1.35, pitch: .2, jarak: Math.max(3.4, S.jarak * 1.75), x: Math.sin(a) * z, y: .95, z: Math.cos(a) * z } : v === "atas" ? { yaw: a + .01, pitch: 1.42, jarak: Math.max(4.4, S.jarak * 1.9), x: Math.sin(a) * z, y: .6, z: Math.cos(a) * z } : { yaw: a + .75, pitch: .22, jarak: .62, x: c.x, y: c.y, z: c.z };
    var d = tuju.yaw - K.orbit.yaw; tuju.yaw -= Math.round(d / 6.2832) * 6.2832;
  }
  [].forEach.call(document.querySelectorAll("[data-pandang]"), function (b) { b.onclick = function () { pandang(b.dataset.pandang); }; });
  $("tengah").onclick = function () { S.geser = S.angguk = 0; titikAF = A.MUKA; ikutFokus(); segar(); };

  /* ---------- suara ---------- */
  var ac; function suara() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); return ac; } catch (e) { return null; } }
  function desis(w, lama, k, f) { var a = suara(); if (!a) return; var n = Math.floor(a.sampleRate * lama), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); var s = a.createBufferSource(), g = a.createGain(), q = a.createBiquadFilter(); q.type = "bandpass"; q.frequency.value = f; q.Q.value = .8; g.gain.value = k; s.buffer = b; s.connect(q).connect(g).connect(a.destination); s.start(a.currentTime + w); }
  function detak() { desis(0, .012, .12, 3800); }
  function bip() { var a = suara(); if (!a) return; [0, .09].forEach(function (w) { var o = a.createOscillator(), g = a.createGain(); o.frequency.value = 2100; g.gain.setValueAtTime(.05, a.currentTime + w); g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + w + .06); o.connect(g).connect(a.destination); o.start(a.currentTime + w); o.stop(a.currentTime + w + .07); }); }

  /* ---------- foto, misi, hasil ---------- */
  var galeri = [];
  function buka(id) { [].forEach.call(document.querySelectorAll(".dialog"), function (d) { d.hidden = d.id !== id; }); var b = id && $(id).querySelector(".utama,button"); if (b) b.focus({ preventScroll: true }); }
  [].forEach.call(document.querySelectorAll("[data-tutup]"), function (b) { b.onclick = function () { buka(""); }; });
  addEventListener("keydown", function (e) { if (e.key === "Escape" && $("dFoto").hidden) buka(""); if (e.code === "Space" && mode === "kerja" && !document.querySelector(".dialog:not([hidden])") && !/BUTTON|INPUT/.test(document.activeElement.tagName)) { e.preventDefault(); jepret(); } });
  function setelan(s) { return s.f + " mm, " + fk(s.a) + ", " + O.teksT(s.t) + ", ISO " + s.iso + ", " + s.wb + " K" + (s.nd ? ", ND" + Math.pow(2, s.nd) : "") + ", " + (s.tripod ? "tripod" : "genggam"); }
  function jepret() {
    if (sibuk || !siap) return; sibuk = true; ikutFokus(); var s = Object.assign({}, S), m = K.ukur(s); desis(0, .05, .8, 1800); desis(Math.min(s.t, 2) + .05, .06, .7, 1300);
    $("maju").style.width = 0; $("proses").hidden = false;
    setTimeout(function () {
      K.foto(s, K.mutu > .6 ? 1280 : 960, K.mutu > .6 ? 72 : 48, function (p) { $("maju").style.width = p * 100 + "%"; }).then(function (u) { $("proses").hidden = true; sibuk = false; hasilFoto(u, s, m); }).catch(function (e) { console.error(e); $("proses").hidden = true; sibuk = false; pesan("Foto gagal dibuat. Coba jepret lagi."); });
    }, 60);
  }
  $("jepret").onclick = jepret;
  function kecil(u, w) { return new Promise(function (ok) { var i = new Image(); i.onload = function () { var c = document.createElement("canvas"); c.width = w; c.height = w * 9 / 16; c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL("image/jpeg", .82)); }; i.src = u; }); }
  function hasilFoto(u, s, m) {
    $("fImg").src = u; $("fSimpan").href = u; $("fK").textContent = setelan(s); var ul = $("fR"); ul.innerHTML = ""; $("fC").hidden = misi < 0; $("fIsi").classList.toggle("satu", misi < 0); $("fLanjut").hidden = misi < 0; $("fUlang").classList.toggle("utama", misi < 0); $("fUlang").textContent = misi < 0 ? "Lanjut memotret" : "Atur lagi";
    if (misi < 0) {
      $("fJ").textContent = "Foto kamu"; $("fN").textContent = ""; var e = m.ev, c = [];
      c.push([Math.abs(e) <= .7, Math.abs(e) <= .7 ? "Pencahayaan pas" : e > 0 ? "Terlalu terang " + koma(e, 1) + " stop" : "Terlalu gelap " + koma(-e, 1) + " stop"]); c.push([m.goyang < .0012, m.goyang < .0012 ? "Kamera stabil" : "Kamera goyang karena shutter terlalu lambat untuk digenggam"]); if (s.iso > 1600) c.push([false, "Bintik terlihat karena ISO " + s.iso]);
      c.forEach(function (q) { var l = document.createElement("li"); l.className = q[0] ? "ok" : "setengah"; l.textContent = q[1]; ul.appendChild(l); });
      kecil(u, 480).then(function (k) { galeri.unshift({ foto: k, s: setelan(s) }); galeri.length = Math.min(8, galeri.length); }); return buka("dFoto");
    }
    var n = O.nilai(misi, m), i = misi; $("fJ").textContent = n.skor >= 95 ? "Tepat sekali!" : n.skor >= 75 ? "Hampir sempurna" : "Belum pas, coba lagi"; $("fN").textContent = "Nilai " + n.skor; $("fT").src = contoh[i] || "";
    n.rinci.forEach(function (q) { var l = document.createElement("li"); l.className = q.v >= .95 ? "ok" : q.v > .3 ? "setengah" : ""; l.textContent = q.teks; if (q.saran) { var t = document.createElement("small"); t.textContent = q.saran; l.appendChild(t); } ul.appendChild(l); });
    $("fLanjut").classList.toggle("utama", n.skor >= 75); $("fUlang").classList.toggle("utama", n.skor < 75); $("fLanjut").textContent = i < O.MISI.length - 1 ? "Misi berikutnya" : "Lihat hasil";
    if (!rekor[i] || n.skor >= rekor[i].skor) kecil(u, 560).then(function (k) { rekor[i] = { skor: n.skor, foto: k, s: setelan(s) }; simpan("rekor_" + kunciSiswa(), rekor); }); buka("dFoto");
  }
  $("fUlang").onclick = function () { buka(""); };
  $("fLanjut").onclick = function () { if (misi < O.MISI.length - 1) bukaMisi(misi + 1); else { bebas(); bukaHasil(); } };

  function target(i) {
    var t = O.MISI[i], s = Object.assign({}, AWAL, { tripod: true, lokasi: t.lokasi }, t.target), c = new THREE.PerspectiveCamera(); if (t.target.bidik) s.geser = -Math.atan(A.KITIRAN.x / s.jarak) * 57.3 * (s.f > 60 ? .92 : .6);
    if (!t.target.fokus) { K.pasang(s, c, null); s.fokus = K.lihat(t.target.bidik ? A.KITIRAN : A.MUKA, c).d; } return s;
  }
  var antre = Promise.resolve();
  function buatContoh(i) {
    if (contoh[i]) return Promise.resolve(contoh[i]);
    return antre = antre.then(function () { if (contoh[i]) return contoh[i]; var l = S.lokasi, t = target(i); sibuk = true; return A.pakaiLokasi(t.lokasi).then(function () { return K.foto(t, 640, 36); }).then(function (u) { contoh[i] = u; return A.pakaiLokasi(l); }).then(function () { sibuk = false; return contoh[i]; }, function (e) { sibuk = false; throw e; }); });
  }
  function pakaiLokasi(l) { var p = BAHAN[l] ? Promise.resolve() : (pesan("Memuat lokasi malam"), malamSiap); return p.then(function () { return A.pakaiLokasi(l); }).then(function () { S.lokasi = l; segar(); }); }
  function bukaDaftar() {
    $("daftar").innerHTML = ""; O.MISI.forEach(function (m, i) {
      var b = document.createElement("button"), r = rekor[i]; b.innerHTML = "<img alt=''><span><b>" + (i + 1) + ". " + m.judul + "</b><em>" + (r ? "Nilai terbaik " + r.skor : m.lokasi === "malam" ? "Malam" : "Siang") + "</em></span>"; var im = b.firstChild; if (r) im.src = r.foto; else if (contoh[i]) im.src = contoh[i]; b.onclick = function () { bukaMisi(i); }; $("daftar").appendChild(b);
      if (!r && !contoh[i]) (m.lokasi === "malam" ? malamSiap : Promise.resolve()).then(function () { return buatContoh(i); }).then(function (u) { im.src = u; });
    }); buka("dMisi");
  }
  function bukaMisi(i) {
    var m = O.MISI[i]; misi = i; $("tJ").textContent = (i + 1) + ". " + m.judul; $("tT").textContent = m.tugas; $("tB").textContent = m.belajar; $("tS").innerHTML = m.syarat.map(function (y) { return "<li>" + aman(y.teks) + "</li>"; }).join(""); $("tImg").removeAttribute("src"); $("kJ").textContent = "Misi " + (i + 1) + ". " + m.judul; $("kT").textContent = m.tugas; $("kImg").removeAttribute("src"); buka("dTugas");
    (m.lokasi === "malam" ? malamSiap : Promise.resolve()).then(function () { return buatContoh(i); }).then(function (u) { if (misi === i) $("tImg").src = $("kImg").src = u; });
    tugasBaru = true;
  }
  var tugasBaru = false;
  $("tMulai").onclick = function () {
    buka(""); $("kartu").hidden = false; $("bBebas").hidden = false; if (!tugasBaru) return; tugasBaru = false; var l = O.MISI[misi].lokasi; antre = antre.then(function () { Object.assign(S, AWAL, O.MISI[misi].awal, { lokasi: S.lokasi }); titikAF = A.MUKA; return pakaiLokasi(l); }).then(function () { ikutFokus(); segar(); tata(); pandang("samping"); });
  };
  $("kartu").onclick = function () { buka("dTugas"); };
  $("bMisi").onclick = bukaDaftar;
  function bebas() { misi = -1; $("kartu").hidden = true; $("bBebas").hidden = true; tata(); } $("bBebas").onclick = bebas;
  [].forEach.call(document.querySelectorAll("[data-lokasi]"), function (b) { b.onclick = function () { if (misi >= 0 && O.MISI[misi].lokasi !== b.dataset.lokasi) return pesan("Misi ini berlangsung " + O.MISI[misi].lokasi + " hari"); antre = antre.then(function () { return pakaiLokasi(b.dataset.lokasi); }); }; });

  function rata() { var j = 0; O.MISI.forEach(function (m, i) { j += rekor[i] ? rekor[i].skor : 0; }); return Math.round(j / O.MISI.length); }
  function bukaHasil() {
    var n = Object.keys(rekor).length; $("rN").textContent = siswa.nama + ", " + siswa.kelas + ". Nilai akhir " + rata() + " dari 100 (" + n + " dari " + O.MISI.length + " misi selesai).";
    $("rG").innerHTML = O.MISI.map(function (m, i) { var r = rekor[i]; return "<div>" + (r ? "<img src='" + r.foto + "' alt=''>" : "") + "<span><b>" + (i + 1) + ". " + m.judul + "</b><em>" + (r ? "Nilai " + r.skor + ". " + r.s : "Belum dikerjakan") + "</em></span></div>"; }).join("") + galeri.map(function (g) { return "<div><img src='" + g.foto + "' alt=''><span><b>Foto bebas</b><em>" + g.s + "</em></span></div>"; }).join(""); buka("dHasil");
  }
  $("bHasil").onclick = bukaHasil;
  function muatSkrip(u, ulang) { return new Promise(function (ok, gagal) { var s = document.createElement("script"); s.src = u; s.onload = ok; s.onerror = function () { s.remove(); if (!ulang) return setTimeout(function () { muatSkrip(u, 1).then(ok, gagal); }, 400); gagal(new Error("Berkas " + u + " tidak ditemukan")); }; document.head.appendChild(s); }); }
  function pdf() {
    var d = new jspdf.jsPDF({ unit: "mm", format: "a4" }), tx = function (t, x, y, z, b, c) { d.setFont("helvetica", b ? "bold" : "normal"); d.setFontSize(z); d.setTextColor(c || 30); d.text(t, x, y); }, t = function (s) { return String(s).replace(/[−]/g, "-"); };
    d.addImage(BAHAN.logo, "PNG", 15, 12, 18, 17.6);
    tx("SMK Negeri 7 Surakarta", 37, 18, 14, 1); tx("Broadcasting dan Perfilman", 37, 24, 10.5, 0, 80); tx("Laporan Simulator Kamera dan Lensa", 15, 40, 17, 1); d.setDrawColor(200); d.line(15, 43.5, 195, 43.5);
    tx("Nama: " + t(siswa.nama), 15, 51, 11.5); tx("Kelas: " + t(siswa.kelas), 15, 57, 11.5); tx("Tanggal: " + new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }), 15, 63, 11.5); tx("Nilai akhir", 158, 49, 10.5, 0, 80); tx(String(rata()), 158, 62, 32, 1);
    O.MISI.forEach(function (m, i) {
      var r = rekor[i], x = 15 + (i % 2) * 92, y = 70 + Math.floor(i / 2) * 51.5; if (r) d.addImage(r.foto, "JPEG", x, y, 60, 33.75); else { d.setFillColor(236); d.rect(x, y, 60, 33.75, "F"); tx("Belum dikerjakan", x + 16, y + 18, 9.5, 0, 90); }
      tx(r ? String(r.skor) : "-", x + 64, y + 9, 19, 1); tx((i + 1) + ". " + m.judul, x, y + 38.5, 10.5, 1); if (r) { d.setFont("helvetica", "normal"); d.setFontSize(8.5); d.setTextColor(80); d.text(d.splitTextToSize(t(r.s), 86), x, y + 42.6); }
    });
    d.line(15, 280, 195, 280); tx("Pengembang media: Noves Hendiansa, S.Sn.", 15, 285, 9, 0, 80); return d;
  }
  $("rP").onclick = function () {
    var b = $("rP"); b.disabled = true; b.textContent = "Menyiapkan PDF…"; (window.jspdf ? Promise.resolve() : muatSkrip("pustaka/jspdf.umd.min.js")).then(function () { pdf().save("Hasil Kamera dan Lensa - " + siswa.nama.replace(/[^\w ]/g, "") + ".pdf"); pesan("PDF sudah diunduh"); }).catch(function (e) { console.error(e); pesan("PDF gagal dibuat. Coba sekali lagi."); }).then(function () { b.disabled = false; b.textContent = "Unduh PDF"; });
  };

  /* ---------- tata letak dan putaran gambar ---------- */
  function tata() {
    var W = innerWidth, H = innerHeight, pendek = H < 480, tegak = W <= 700; dpr = Math.min(2, window.devicePixelRatio || 1); K.r.setPixelRatio(1); K.r.setSize(Math.round(W * dpr), Math.round(H * dpr), false); if (mode !== "kerja") return;
    var atas = pendek ? 44 : 54, bawah = tegak ? 300 : pendek ? 126 : Math.round(Math.max(172, H * .2)), g = 8, t = H - atas - bawah - g, pw, ph, el = function (i, x, y, w, h) { var s = $(i).style; s.left = x + "px"; s.top = y + "px"; s.width = w + "px"; s.height = h + "px"; };
    $("panel").style.height = bawah - 6 + "px"; var ada = !$("kartu").hidden;
    if (tegak) { pw = W - 2 * g; ph = Math.round(pw * 9 / 16); if (ph > t * .55) { ph = Math.round(t * .55); pw = Math.round(ph * 16 / 9); } el("pv", Math.round((W - pw) / 2), atas, pw, ph); var ky = ada ? 62 : 0; if (ada) el("kartu", g, atas + ph + g, W - 2 * g, 56); el("dn", g, atas + ph + g + ky, W - 2 * g, Math.max(90, t - ph - g - ky)); }
    else { pw = Math.min(Math.round(t * 16 / 9), Math.round((W - 3 * g) * (pendek ? .56 : .685))); ph = Math.round(pw * 9 / 16); el("pv", g, atas, pw, ph); var x = pw + 2 * g, kh = ada ? (pendek ? 54 : Math.round(Math.max(76, t * .16))) : 0; if (ada) el("kartu", x, atas, W - x - g, kh); el("dn", x, atas + (kh ? kh + g : 0), W - x - g, t - (kh ? kh + g : 0)); }
    ["pv", "dn"].forEach(function (i) { var r = $(i).getBoundingClientRect(); kotak[i] = { x: Math.round(r.left * dpr), y: Math.round((H - r.bottom) * dpr), w: Math.round(r.width * dpr), h: Math.round(r.height * dpr) }; }); gambarCincin();
  }
  addEventListener("resize", tata);
  var lalu = 0, hit = 0, jum = 0, bing = 0, hb = new Uint8Array(96 * 54 * 4);
  function histo() {
    var r = K.histo(hb), h = $("histo").getContext("2d"), n = new Float32Array(64), m = 0; for (var i = 0; i < r.length; i += 4) n[Math.min(63, (r[i] * .3 + r[i + 1] * .59 + r[i + 2] * .11) >> 2)]++; for (i = 1; i < 63; i++) m = Math.max(m, n[i]); m = Math.max(m, 40);
    h.clearRect(0, 0, 128, 48); h.fillStyle = "#e9e7df"; for (i = 0; i < 64; i++) { if (i === 0 || i === 63) h.fillStyle = n[i] > 260 ? "#ff6a5c" : "#e9e7df"; else h.fillStyle = "#e9e7df"; var t = Math.min(46, n[i] / m * 42); h.fillRect(i * 2, 47 - t, 2, t); }
  }
  function putar(w) {
    requestAnimationFrame(putar); var dt = Math.min(.1, (w - lalu) / 1000); lalu = w; if (!siap || sibuk) return;
    if (mode === "awal") { /* tarik fokus pelan di halaman awal */
      var W = innerWidth * dpr, H = innerHeight * dpr, tg = W < H, s = Object.assign({}, S, { f: 35, a: 1.4, t: 1 / 4000, iso: 200, jarak: 2.15, tinggi: 1.5, geser: tg ? -4 : 13, angguk: tg ? -6 : 0, tripod: true, puncak: false }), q = (1 - Math.cos(w * .0007)) / 2; q = q * q * (3 - 2 * q); s.fokus = .98 + q * 1.1;
      var bw = Math.max(W, H * 16 / 9), bh = bw * 9 / 16; K.live(s, Math.round(bw), Math.round(bh), dt); K.bersih(); K.keLayar({ x: Math.round((W - bw) / 2), y: Math.round((H - bh) / 2), w: Math.round(bw), h: Math.round(bh) }, "p");
    } else {
      if (document.querySelector(".dialog:not([hidden])")) return;
      if (tuju) { var o = K.orbit, l = 1 - Math.pow(.004, dt), sisa = 0; Object.keys(tuju).forEach(function (k) { var d = tuju[k] - o[k]; o[k] += d * l; sisa += Math.abs(d); }); if (sisa < .004) tuju = null; }
      K.live(S, kotak.pv.w, kotak.pv.h, dt); if (++bing % 10 === 0) histo(); K.gambarDunia(S, kotak.dn.w, kotak.dn.h); K.bersih(); K.keLayar(kotak.dn, "dunia"); K.keLayar(kotak.pv, "p");
      if (titikAF) { var p = K.lihat(titikAF, K.cam), t = $("titik").style; t.left = (p.x + 1) * 50 + "%"; t.top = (1 - p.y) * 50 + "%"; }
    }
    if (dt < .1) { jum += dt; if (++hit === 40) { var r = jum / 40; if (r > .036 && K.mutu > .42) { K.mutu = K.mutu > .8 ? .75 : K.mutu > .6 ? .55 : .42; } hit = jum = 0; } }
  }

  /* ---------- mulai ---------- */
  function kunciSiswa() { return (siswa.nama + "|" + siswa.kelas).toLowerCase().trim(); }
  var malamOk, malamSiap = new Promise(function (ok) { malamOk = ok; });
  var d0 = ambil("siswa", null); if (d0) { $("nama").value = d0.nama; $("kelas").value = d0.kelas; }
  $("form").onsubmit = function (e) {
    e.preventDefault(); if (!siap) return; siswa = { nama: $("nama").value.trim(), kelas: $("kelas").value.trim() }; if (!siswa.nama || !siswa.kelas) return pesan("Isi nama dan kelas dulu"); simpan("siswa", siswa); rekor = ambil("rekor_" + kunciSiswa(), {}); suara();
    $("siswa").textContent = siswa.nama + ", " + siswa.kelas; $("awal").hidden = true; $("kerja").hidden = false; mode = "kerja"; if (document.activeElement) document.activeElement.blur(); ikutFokus(); segar(); tata(); K.pasang(S, K.cam, null); pandang("samping"); Object.assign(K.orbit, tuju); tuju = null;
    if (!ambil("kenal", 0)) { simpan("kenal", 1); pesan("Ketuk preview untuk fokus. Putar cincin di bawah untuk mengatur."); }
  };
  $("bPenuh").onclick = function () { var d = document, e = d.documentElement; if (d.fullscreenElement) d.exitFullscreen(); else if (e.requestFullscreen) e.requestFullscreen().catch(function () { pesan("Layar penuh tidak tersedia di sini"); }); else pesan("Layar penuh tidak tersedia di sini"); };
  function maju(p) { $("muat").style.width = p + "%"; }
  try { K.siapkan($("gl")); } catch (e) { $("mulai").textContent = "Perangkat ini belum mendukung grafis 3D"; return; }
  tata(); var urut = ["patung", "siang", "benda", "tanaman", "logo"], n = 0;
  Promise.all(urut.map(function (u) { return muatSkrip("bahan/" + u + ".js").then(function () { maju(++n * 14); }); })).then(function () { A.siapkan(K.r); maju(80); return A.isi(); }).then(function () { maju(92); return A.pakaiLokasi("siang"); }).then(function () {
    siap = true; maju(100); $("mulai").disabled = false; $("mulai").textContent = "Mulai memotret"; $("muat").parentNode.style.visibility = "hidden"; requestAnimationFrame(putar); if (document.fonts) Promise.all([600, 700].map(function (b) { return document.fonts.load(b + " 20px 'Barlow Condensed'"); })).then(gambarCincin); return muatSkrip("bahan/malam.js");
  }).then(malamOk).catch(function (e) { console.error(e); $("mulai").textContent = "Gagal memuat. Muat ulang halaman ini."; });
  window.SKL = { S: S, buka: bukaMisi, target: target, jepret: jepret, rekor: function () { return rekor; }, pdf: pdf, segar: segar };
})();
