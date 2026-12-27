/* Adegan 3D: lokasi foto 360 derajat, benda, kitiran, serta kamera, lensa, dan tripod. */
window.Adegan = (function () {
  "use strict";
  var T = THREE, V = function (x, y, z) { return new T.Vector3(x, y, z); };
  var scene = new T.Scene(), renderer, pmrem, A = { scene: scene, MUKA: V(0, 1.5, .1), KITIRAN: V(.5, 1.5, -.05), RK: .17, TANAMAN: V(-.66, 1.02, 1.05), LAMPU: V(.2, 2.1, -4.2) };
  var R = 13, H = 1.6, PUSAT = V(0, H, 1.2);

  function byte(b) { var s = atob(b), n = s.length, a = new Uint8Array(n); for (var i = 0; i < n; i++) a[i] = s.charCodeAt(i); return a.buffer; }
  function gambar(b, atur) {
    return new Promise(function (ok, gagal) {
      var im = new Image(); im.onerror = function () { gagal(new Error("Gambar tidak terbaca")); };
      im.onload = function () {
        var maks = Math.min(renderer.capabilities.maxTextureSize, Math.min(screen.width, screen.height) < 500 ? 3072 : 8192), src = im;
        if (im.width > maks) { src = document.createElement("canvas"); src.width = maks; src.height = Math.round(im.height * maks / im.width); src.getContext("2d").drawImage(im, 0, 0, src.width, src.height); }
        var t = new T.Texture(src); atur(t); t.needsUpdate = true; ok(t);
      };
      im.src = "data:image/jpeg;base64," + b;
    });
  }
  function acak(n) { var s = n || 7; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function kanvas(w, h, f) { var c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
  function mat(c, o) { var m = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .6 }, o)); bahan.push(m); return m; }
  var bahan = [];
  function mesh(g, m, x, y, z, p) { var k = new T.Mesh(g, m); k.position.set(x || 0, y || 0, z || 0); k.castShadow = k.receiveShadow = true; (p || scene).add(k); return k; }

  /* ---------- benda hasil pindai ---------- */
  function muatModel(daftar) {
    return Promise.all(daftar.map(function (d) {
      var p = new Uint16Array(byte(d.p)), n = new Int8Array(byte(d.n)), u = new Uint16Array(byte(d.u)), c = p.length / 3, P = new Float32Array(p.length), U = new Float32Array(c * 2), i;
      for (i = 0; i < p.length; i++) P[i] = d.lo[i % 3] + p[i] / 65535 * d.sp[i % 3];
      for (i = 0; i < u.length; i++) U[i] = d.ul[i % 2] + u[i] / 65535 * d.us[i % 2];
      var g = new T.BufferGeometry(), ix = byte(d.i);
      g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(n, 3, true)); g.setAttribute("uv", new T.BufferAttribute(U, 2));
      g.setIndex(new T.BufferAttribute(d.w ? new Uint32Array(ix) : new Uint16Array(ix), 1));
      var m = mat(0xffffff, { roughness: 1, metalness: d.kasar ? d.logam : 0 }), T0 = function (srgb) { return function (t) { t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; }; };
      if (d.mode === "MASK") { m.alphaTest = .45; m.side = T.DoubleSide; }
      if (d.mode === "BLEND") { m.transparent = true; m.opacity = .22; m.depthWrite = false; m.roughness = .1; }
      m.name = d.nama;
      return Promise.all([d.warna && d.mode !== "BLEND" ? gambar(d.warna, T0(1)) : null, d.kasar && d.mode !== "BLEND" ? gambar(d.kasar, T0(0)) : null, d.normal && d.mode !== "BLEND" ? gambar(d.normal, T0(0)) : null]).then(function (t) {
        if (t[0]) m.map = t[0]; if (t[1]) { m.roughnessMap = t[1]; if (d.logam) m.metalnessMap = t[1]; } if (t[2]) m.normalMap = t[2];
        var k = new T.Mesh(g, m); k.castShadow = d.mode !== "BLEND"; k.receiveShadow = true; return k;
      });
    })).then(function (l) { var g = new T.Group(); l.forEach(function (k) { g.add(k); }); return g; });
  }

  /* ---------- lokasi 360 ---------- */
  var kubah, lokasi = {}, uKubah = { tR: { value: null }, tL: { value: null }, uC: { value: 0 }, uV: { value: new T.Vector2() }, uP: { value: PUSAT }, uTerang: { value: 1 } };
  function buatKubah() {
    var nu = 128, nv = 110, p = [], ix = [];
    for (var j = 0; j <= nv; j++) for (var i = 0; i <= nu; i++) {
      var a = i / nu * 2 * Math.PI, q = j / nv, th = Math.PI * (q < .5 ? q : .5 + (q - .5)), y = Math.cos(th), s = Math.sin(th), t = y < 0 ? Math.min(R, H / -y) : R;
      p.push(PUSAT.x + s * Math.cos(a) * t, PUSAT.y + y * t, PUSAT.z + s * Math.sin(a) * t);
    }
    for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) { var o = j * (nu + 1) + i; ix.push(o, o + 1, o + nu + 1, o + 1, o + nu + 2, o + nu + 1); }
    var g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    kubah = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: uKubah,
      vertexShader: "varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}",
      fragmentShader: [
        "varying vec3 w;uniform sampler2D tR,tL;uniform float uC,uTerang;uniform vec2 uV;uniform vec3 uP;",
        "void main(){vec3 d=normalize(w-uP);float u=atan(d.z,d.x)/6.2831853+.5,v=acos(clamp(d.y,-1.,1.))/3.14159265;",
        "vec3 a=texture2D(tL,vec2(u+uC-.25,1.-v)).rgb;vec2 q=vec2(u*2.,(v-uV.x)/(uV.y-uV.x));",
        "float m=smoothstep(0.,.03,q.x)*smoothstep(1.,.97,q.x)*smoothstep(0.,.03,q.y)*smoothstep(1.,.97,q.y);",
        "vec3 b=texture2D(tR,vec2(clamp(q.x,.001,.999),1.-clamp(q.y,.001,.999))).rgb;vec3 c=mix(a,b,m);",
        /* kembalikan rentang terang yang tertekan di foto, supaya lampu tetap menyala saat blur */
        "float L=max(c.r,max(c.g,c.b)),y=min(L,.985);float x=y<.6?y:.6-.4*log(1.-(y-.6)/.4);x*=1.+uTerang*smoothstep(.93,1.,L);",
        "gl_FragColor=vec4(c*(x/max(L,1e-4)),1.);}"].join("\n") }));
    kubah.frustumCulled = false; scene.add(kubah); A.kubah = kubah;
    var b = mesh(new T.CircleGeometry(8, 48), new T.ShadowMaterial({ opacity: .5 }), 0, .004, 0); b.rotation.x = -Math.PI / 2; b.castShadow = false; lantai = b.material; b.renderOrder = 1; A.lantai = b;
  }
  var lantai;
  function siapkanLokasi(id) {
    if (lokasi[id]) return lokasi[id];
    var d = BAHAN[id], cw = d.cw, ch = d.ch, s = new Uint8Array(byte(d.cahaya)), f = new Float32Array(cw * ch * 4), geser = Math.round((d.tengah - .25) * cw);
    for (var y = 0; y < ch; y++) for (var x = 0; x < cw; x++) { var a = (y * cw + (x + geser + cw) % cw) * 4, b = ((ch - 1 - y) * cw + x) * 4, e = Math.pow(2, s[a + 3] - 128) / 255; for (var k = 0; k < 3; k++) f[b + k] = Math.min(s[a + k] * e, 60); f[b + 3] = 1; }
    var t = new T.DataTexture(f, cw, ch, T.RGBAFormat, T.FloatType); t.mapping = T.EquirectangularReflectionMapping; t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true;
    var env = pmrem.fromEquirectangular(t).texture; t.dispose();
    return lokasi[id] = Promise.all([gambar(d.rinci, function (t) { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; }), gambar(d.luas, function (t) { t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; })]).then(function (g) { d.rinci = d.luas = d.cahaya = null; return { env: env, rinci: g[0], luas: g[1], tengah: d.tengah, v: [d.v0, d.v1] }; });
  }
  var CAHAYA = {
    siang: { env: .95, kunci: 1.5, warna: 0xfff1dc, pos: [3.2, 6, 4], bayang: .42, terang: 1.2 },
    malam: { env: 1.25, kunci: 4.2, warna: 0xffb765, pos: [-3.4, 4.6, 4.2], bayang: .55, terang: 9 }
  };
  var kunci, lampuTitik, lenteraTitik, nyala = [];
  A.pakaiLokasi = function (id) {
    return siapkanLokasi(id).then(function (l) {
      var c = CAHAYA[id], malam = id === "malam";
      uKubah.tR.value = l.rinci; uKubah.tL.value = l.luas; uKubah.uC.value = l.tengah; uKubah.uV.value.set(l.v[0], l.v[1]); uKubah.uTerang.value = c.terang;
      scene.environment = l.env; bahan.forEach(function (m) { m.envMapIntensity = c.env; });
      kunci.color.set(c.warna); kunci.intensity = c.kunci; kunci.position.fromArray(c.pos); lantai.opacity = c.bayang;
      lampuTitik.intensity = malam ? 26 : 0; lenteraTitik.intensity = malam ? 2.2 : 0;
      nyala.forEach(function (n) { n.m.color.set(n.c).multiplyScalar(malam ? n.k : n.s); }); ujung.visible = malam;
      renderer.shadowMap.needsUpdate = true; A.lokasi = id;
    });
  };
  function pijar(c, k, s) { var m = new T.MeshBasicMaterial({ color: c }); nyala.push({ m: m, c: new T.Color(c), k: k, s: s }); return m; }

  /* ---------- kitiran ---------- */
  var kitiran = [], ledMat = [], busurKini = -1, ujung = new T.Object3D(), geoKit, geoUjung, uMode = { value: 0 };
  function buatKitiran() {
    var tiang = mat(0xb08d55, { roughness: .7 }), p = A.KITIRAN, bt = mesh(new T.CylinderGeometry(.011, .014, p.y + .06, 14), tiang, p.x, (p.y + .06) / 2, p.z - .045);
    for (var r = .22; r < 1.5; r += .24) mesh(new T.TorusGeometry(.0125, .0022, 6, 18), mat(0x86673a), p.x, r, p.z - .045).rotation.x = Math.PI / 2;
    var as = mesh(new T.CylinderGeometry(.004, .004, .085, 10), mat(0x8b8f92, { metalness: .9, roughness: .3 }), p.x, p.y, p.z - .01); as.rotation.x = Math.PI / 2; bt.castShadow = true;
    var warna = [0xd4202a, 0xf4b51e, 0x1767b8, 0x1f8f4c], pos = [], col = [], ix = [], nr = 14, nf = 12, Rk = A.RK;
    for (var b = 0; b < 4; b++) {
      var o = pos.length / 3, c = new T.Color(warna[b]);
      for (var i = 0; i <= nr; i++) for (var j = 0; j <= nf; j++) {
        var q = .05 + .95 * i / nr, lebar = 1.28 * Math.pow(1 - q, .62) + .05, f = j / nf, a = b * Math.PI / 2 + f * lebar, g = Math.sin(f * Math.PI * .62) * .3 * Rk * Math.pow(1 - q, .55);
        pos.push(Math.cos(a) * q * Rk, Math.sin(a) * q * Rk, g + .004); var t = .86 + .14 * f; col.push(c.r * t, c.g * t, c.b * t);
        if (i < nr && j < nf) { var k = o + i * (nf + 1) + j; ix.push(k, k + nf + 1, k + 1, k + 1, k + nf + 1, k + nf + 2); }
      }
    }
    geoKit = new T.BufferGeometry(); geoKit.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geoKit.setAttribute("color", new T.Float32BufferAttribute(col, 3)); geoKit.setIndex(ix); geoKit.computeVertexNormals();
    /* 16 salinan pada waktu berbeda, tiap salinan mengisi satu dari 16 piksel berpola 4x4 */
    function pola(m, i) { m.onBeforeCompile = function (s) { s.uniforms.uPola = uMode; s.uniforms.uKe = { value: i }; s.fragmentShader = "uniform float uPola,uKe;\n" + s.fragmentShader.replace("void main() {", "void main() {\n if(uPola>.5){vec2 q=mod(floor(gl_FragCoord.xy),4.);float n=mod((q.x+q.y*4.)*7.,16.);if(abs(n-uKe)>.5)discard;}").replace("#include <dithering_fragment>", "#include <dithering_fragment>\n gl_FragColor.a=0.;"); }; return m; }
    var pusat = new T.SphereGeometry(.012, 14, 10), titik = [];
    
    for (var n = 0; n < 16; n++) {
      var grup = new T.Group(); grup.position.copy(p);
      var mk = pola(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .45 }), n); bahan.push(mk);
      grup.add(new T.Mesh(geoKit, mk)); var pj = new T.Mesh(pusat, pola(new T.MeshStandardMaterial({ color: 0xf5f1e6, roughness: .35 }), n)); pj.position.z = .034; grup.add(pj);
      var ug = new T.Group(); [0xff4a22, 0xffc21c, 0x2f8dff, 0x2ee06a].forEach(function (c, b) { var u = new T.Mesh(busur(0), ledMat[b + n * 4] = pola(new T.MeshBasicMaterial(), n)); u.rotation.z = b * Math.PI / 2; u.position.z = .008; ug.add(u); u.material.dasar = new T.Color(c); });
      grup.add(ug); titik.push(ug); grup.visible = n === 0; scene.add(grup); kitiran.push(grup);
    }
    ujung = { set visible(v) { titik.forEach(function (u) { u.visible = v; }); } };
    var pr = new T.Mesh(new T.CircleGeometry(Rk, 24), new T.MeshBasicMaterial({ side: T.DoubleSide })); pr.position.copy(p); pr.visible = false; scene.add(pr); A.proksi = pr;
  }
  /* lampu di ujung bilah: busur sepanjang lintasannya dalam satu sampel waktu, terangnya dibagi panjang lintasan */
  function busur(b) { return new T.TorusGeometry(A.RK * .985, .0062, 8, 6 + Math.ceil(b * 14), Math.max(.05, b)); }
  function aturBusur(b) { if (Math.abs(b - busurKini) < .002) return; busurKini = b; var g = busur(b), k = 24 * Math.min(1, .13 / Math.max(.05, b)); geoUjung && geoUjung.dispose(); geoUjung = g; kitiran.forEach(function (q) { q.children[2].children.forEach(function (u) { u.geometry = g; }); }); ledMat.forEach(function (m) { m.color.copy(m.dasar).multiplyScalar(k); }); }
  /* sudut dalam derajat; n = jumlah salinan (1 atau 16) yang menyebar sepanjang sapuan */
  A.putarKitiran = function (sudut, sapu, n, potong) { aturBusur(Math.min(6.28, Math.abs(potong || 0) * Math.PI / 180)); uMode.value = n > 1 ? 1 : 0; kitiran.forEach(function (g, i) { g.visible = i < n; if (i < n) g.rotation.z = (sudut + (n > 1 ? sapu * (i + .5) / n : 0)) * Math.PI / 180; }); };

  /* ---------- alas patung, rangkaian lampu ---------- */
  function batu(w, h, dasar) { return kanvas(w, h, function (g) { var a = acak(11); g.fillStyle = dasar; g.fillRect(0, 0, w, h); for (var i = 0; i < 5200; i++) { var v = a() > .5 ? 255 : 0, r = Math.pow(a(), 4) * 26 + .6; g.fillStyle = "rgba(" + v + "," + v + "," + (v * .9) + "," + (.02 + a() * .05) + ")"; g.beginPath(); g.ellipse(a() * w, a() * h, r, r * (.5 + a()), a() * 3, 0, 7); g.fill(); } }); }
  function noda(x, z, r, k) { var t = kanvas(128, 128, function (g) { var q = g.createRadialGradient(64, 64, 4, 64, 64, 62); q.addColorStop(0, "rgba(0,0,0," + k + ")"); q.addColorStop(.55, "rgba(0,0,0," + k * .55 + ")"); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }), m = new T.Mesh(new T.PlaneGeometry(r * 2, r * 2), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .006, z); m.renderOrder = 2; scene.add(m); }
  function alas() {
    var t = batu(512, 512, "#8d857a"), m = mat(0xffffff, { map: (t.wrapS = t.wrapT = T.RepeatWrapping, t), bumpMap: t, bumpScale: 1.2, roughness: .88 });
    [[.44, .1, .05], [.38, .05, .125], [.3, .86, .58], [.36, .045, 1.03], [.41, .06, 1.082]].forEach(function (q) { var g = new T.BoxGeometry(q[0], q[1], q[0]), u = g.attributes.uv; for (var i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * q[0] * 1.1 + q[2] * .37, u.getY(i) * (i > 7 && i < 16 ? q[0] : q[1]) * 1.1 + q[2] * .21); mesh(g, m, 0, q[2], 0); });
    noda(0, 0, .5, .75);
  }
  function rangkaian() {
    var kabel = mat(0x16130f, { roughness: .8 }), bola = new T.SphereGeometry(.022, 14, 10), dud = new T.CylinderGeometry(.011, .011, .03, 8), w = [0xffb45a, 0xffc878, 0xff9d45];
    [[V(-4.6, 2.9, -4.6), V(4.4, 3.1, -5.4), 17, .75], [V(-5, 2.35, -6.6), V(5, 2.5, -6), 19, .6]].forEach(function (r, q) {
      var pt = []; for (var i = 0; i <= r[2]; i++) { var f = i / r[2], p = r[0].clone().lerp(r[1], f); p.y -= r[3] * 4 * f * (1 - f); pt.push(p); if (i && i < r[2]) { var b = new T.Mesh(bola, pijar(w[(i + q) % 3], 22, .55)); b.position.copy(p).y -= .045; scene.add(b); mesh(dud, kabel, p.x, p.y - .012, p.z).castShadow = false; } }
      var k = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pt), 80, .005, 5), kabel); scene.add(k);
      [r[0], r[1]].forEach(function (e) { mesh(new T.CylinderGeometry(.03, .035, e.y, 12), kabel, e.x, e.y / 2, e.z); });
    });
  }

  /* ---------- kamera, lensa, tripod ---------- */
  var alat = new T.Group(), badanLensa = new T.Group(), tripod = new T.Group(), bantu = new T.Group(), hitam, karet, logam, layar;
  function kotakBulat(w, h, d, r) { var s = new T.Shape(), x = w / 2 - r, y = h / 2 - r; s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5); s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2); var g = new T.ExtrudeGeometry(s, { depth: d - .006, bevelEnabled: true, bevelThickness: .003, bevelSize: .003, bevelSegments: 3, curveSegments: 8 }); g.translate(0, 0, -(d - .006) / 2); return g; }
  function silinder(r1, r2, p, m, z, par, seg) { var k = mesh(new T.CylinderGeometry(r1, r2, p, seg || 48), m, 0, 0, z, par); k.rotation.x = -Math.PI / 2; return k; }
  function rakitKamera() {
    var butir = kanvas(256, 256, function (g) { var a = acak(5); g.fillStyle = "#808080"; g.fillRect(0, 0, 256, 256); for (var i = 0; i < 4200; i++) { g.fillStyle = a() > .5 ? "#a8a8a8" : "#5a5a5a"; g.beginPath(); g.arc(a() * 256, a() * 256, .8 + a() * 1.6, 0, 7); g.fill(); } }); butir.colorSpace = T.NoColorSpace; butir.wrapS = butir.wrapT = T.RepeatWrapping; butir.repeat.set(14, 14);
    hitam = mat(0x17181a, { roughness: .48 }); karet = mat(0x101113, { roughness: .92, bumpMap: butir, bumpScale: 1.5 }); logam = mat(0xa9adb0, { metalness: .95, roughness: .28 });
    var b = new T.Group(); b.position.z = .035; alat.add(b);
    mesh(kotakBulat(.132, .082, .05, .012), hitam, 0, 0, 0, b); mesh(kotakBulat(.134, .05, .051, .01), karet, 0, -.008, 0, b);
    mesh(kotakBulat(.036, .08, .05, .014), karet, .056, -.002, -.026, b);
    mesh(kotakBulat(.05, .03, .052, .009), hitam, 0, .052, -.002, b); mesh(kotakBulat(.034, .022, .02, .006), karet, 0, .051, .032, b);
    mesh(new T.BoxGeometry(.02, .004, .02), logam, 0, .07, -.004, b);
    [[.05, .012, .009, hitam], [.028, .011, .011, hitam], [-.048, .013, .01, hitam]].forEach(function (q) { mesh(new T.CylinderGeometry(q[1], q[1], q[2] * 2, 36), q[3], q[0], .046, 0, b); mesh(new T.CylinderGeometry(q[1] * .96, q[1] * .96, .001, 36), logam, q[0], .046 + q[2], 0, b); });
    var rn = mesh(new T.CylinderGeometry(.006, .0065, .008, 24), logam, .056, .044, -.034, b); rn.rotation.x = -.35;
    layar = new T.MeshBasicMaterial({ color: 0xffffff }); layar.onBeforeCompile = function (s) { s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "#ifdef USE_MAP\n diffuseColor.rgb*=pow(texture2D(map,vMapUv).rgb,vec3(2.2));\n#endif"); }; mesh(kotakBulat(.084, .056, .008, .004), hitam, -.014, -.008, .03, b);
    var l = new T.Mesh(new T.PlaneGeometry(.078, .0439), layar); l.position.set(-.014, -.006, .0352); b.add(l); A.layar = layar;
    [[.045, .02], [.045, -.004], [.045, -.026]].forEach(function (q, i) { var k = mesh(new T.CylinderGeometry(i === 1 ? .011 : .004, i === 1 ? .011 : .004, .006, 28), i === 1 ? karet : hitam, q[0], q[1], .028, b); k.rotation.x = Math.PI / 2; });
    silinder(.031, .031, .008, logam, .006, alat); alat.add(badanLensa);
    /* tripod */
    var tm = mat(0x1b1d1f, { roughness: .42, metalness: .35 }), krom = mat(0x9da2a5, { metalness: .9, roughness: .3 }); tripod.userData = { tm: tm, krom: krom };
    scene.add(alat, tripod, bantu); [alat, tripod, bantu].forEach(function (g) { g.traverse(function (o) { o.layers.set(1); o.castShadow = false; }); });
  }
  function rakitLensa(l) {
    while (badanLensa.children.length) { var x = badanLensa.children.pop(); x.geometry.dispose(); x.parent = null; }
    var r = l.d / 2, p = l.p, m = l.putih ? mat(0xd9d5ca, { roughness: .45 }) : hitam, z = -.002, add = function (r1, r2, q, mm) { silinder(r2, r1, q, mm, z - q / 2, badanLensa, 64); z -= q; };
    var tulis = function (s, warna, latar) { return kanvas(1024, 64, function (g, w, h) { g.fillStyle = latar; g.fillRect(0, 0, w, h); g.fillStyle = warna; g.font = "600 30px 'Barlow Condensed',sans-serif"; g.textAlign = "center"; for (var i = 0; i < 4; i++) g.fillText(s, w * (i + .5) / 4, 42); }); };
    add(.031, r * .82, p * .12, m); add(r * .82, r * .86, p * .16, m);
    var gr = silinder(r * .87, r * .87, p * .1, mat(0xffffff, { map: tulis(l.f + " mm  1:" + O.koma(l.maks, 1), l.putih ? "#23201c" : "#e8e6df", l.putih ? "#d9d5ca" : "#17181a"), roughness: .5 }), z - p * .05, badanLensa, 64); gr.rotation.y = 0; z -= p * .1;
    /* cincin fokus bergerigi */
    var n = 60, cr = p * .3, gigi = new T.InstancedMesh(new T.BoxGeometry(r * .055, .0022, cr * .94), karet, n), M = new T.Matrix4(); silinder(r * .9, r * .9, cr, karet, z - cr / 2, badanLensa, 64);
    for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2; M.makeRotationZ(a + Math.PI / 2); M.setPosition(Math.cos(a) * r * .905, Math.sin(a) * r * .905, z - cr / 2); gigi.setMatrixAt(i, M); } badanLensa.add(gigi); z -= cr;
    silinder(r * .925, r * .925, .0022, mat(l.putih ? 0xc22a22 : 0xd9a21b, { roughness: .4 }), z - .002, badanLensa, 64); add(r * .9, r * .92, p * .08, m); add(r * .92, r, p * .24, m);
    var bibir = new T.Mesh(new T.TorusGeometry(r * .94, r * .06, 12, 64), m); bibir.position.z = z; badanLensa.add(bibir);
    var dalam = new T.Mesh(new T.CircleGeometry(r * .9, 48), mat(0x030304, { roughness: .4 })); dalam.position.z = z + .001; dalam.rotation.y = Math.PI; badanLensa.add(dalam);
    var kc = new T.Mesh(new T.SphereGeometry(r * 1.7, 40, 16, 0, Math.PI * 2, 0, Math.asin(.86 / 1.7)), new T.MeshPhysicalMaterial({ color: 0x1a1030, metalness: 0, roughness: .03, clearcoat: 1, iridescence: .8, iridescenceIOR: 1.9, transparent: true, opacity: .55, envMapIntensity: 2.4 })); kc.rotation.x = -Math.PI / 2; kc.position.z = z + r * 1.7 * Math.cos(Math.asin(.86 / 1.7)) - .001; badanLensa.add(kc);
    badanLensa.traverse(function (o) { o.layers.set(1); o.castShadow = false; });
  }
  function kaki(cam, yaw, y) {
    while (tripod.children.length) { var x = tripod.children.pop(); x.geometry.dispose(); x.parent = null; }
    var u = tripod.userData, a0 = V(0, y - .1, 0), rj = Math.max(.22, y * .3), garis = function (a, b, r, m) { var d = b.clone().sub(a), k = mesh(new T.CylinderGeometry(r, r, d.length(), 16), m, 0, 0, 0, tripod); k.position.copy(a).addScaledVector(d, .5); k.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); };
    mesh(new T.CylinderGeometry(.026, .026, .012, 24), u.tm, 0, y - .05, 0, tripod); mesh(new T.SphereGeometry(.02, 24, 16), u.krom, 0, y - .066, 0, tripod); mesh(new T.CylinderGeometry(.024, .03, .034, 28), u.tm, 0, y - .092, 0, tripod); garis(V(0, y - .1, 0), V(0, Math.max(.08, y - .5), 0), .013, u.tm);
    for (var i = 0; i < 3; i++) { var s = i * Math.PI * 2 / 3 + Math.PI / 2 + yaw * 0, e = V(Math.cos(s) * rj, 0, Math.sin(s) * rj), t = a0.clone().lerp(e, .52); garis(a0, t, .0145, u.tm); garis(t, e, .0105, u.krom); mesh(new T.CylinderGeometry(.018, .018, .03, 18), u.tm, t.x, t.y, t.z, tripod).quaternion.setFromUnitVectors(V(0, 1, 0), e.clone().sub(a0).normalize()); mesh(new T.SphereGeometry(.016, 14, 10), u.tm, e.x, .012, e.z, tripod); }
    tripod.traverse(function (o) { o.layers.set(1); o.castShadow = false; });
  }
  /* sudut pandang, bidang fokus, dan zona tajam */
  var garisPandang, bidang, zonaMesh;
  function buatBantu() {
    var g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(16 * 3), 3)); garisPandang = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xffd23e, transparent: true, opacity: .95 }));
    bidang = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0x35d07a, transparent: true, opacity: .24, side: T.DoubleSide, depthWrite: false }));
    var z = new T.BufferGeometry(); z.setAttribute("position", new T.BufferAttribute(new Float32Array(24), 3)); z.setIndex([0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    zonaMesh = new T.Mesh(z, new T.MeshBasicMaterial({ color: 0x35d07a, transparent: true, opacity: .13, side: T.DoubleSide, depthWrite: false }));
    [garisPandang, zonaMesh, bidang].forEach(function (o, i) { o.frustumCulled = false; o.renderOrder = 5 + i; o.layers.set(1); bantu.add(o); });
  }
  var lensaKini = 0, kakiKini = "";
  A.susunAlat = function (s, cam) {
    if (lensaKini !== s.f) { lensaKini = s.f; rakitLensa(O.lensa(s.f)); }
    alat.position.copy(cam.position); alat.quaternion.copy(cam.quaternion); bantu.position.copy(cam.position); bantu.quaternion.copy(cam.quaternion);
    tripod.visible = s.tripod; tripod.position.set(cam.position.x, 0, cam.position.z); var k = cam.position.y.toFixed(2); if (k !== kakiKini) { kakiKini = k; kaki(cam, 0, cam.position.y); }
    var hx = O.LEBAR / 2 / s.f, hy = O.SENSOR_T / 2 / s.f, J = 8, q = garisPandang.geometry.attributes.position, sd = function (d, i) { return [(i === 0 || i === 3 ? -1 : 1) * hx * d, (i < 2 ? -1 : 1) * hy * d, -d]; }, a = [];
    for (var i = 0; i < 4; i++) a.push([0, 0, 0], sd(J, i), sd(J, i), sd(J, (i + 1) % 4)); a.forEach(function (p, j) { q.setXYZ(j, p[0], p[1], p[2]); }); q.needsUpdate = true;
    var f = Math.min(s.fokus, 11), z = O.zona(s), zq = zonaMesh.geometry.attributes.position; bidang.scale.set(hx * 2 * f, hy * 2 * f, 1); bidang.position.z = -f;
    var n = Math.min(z.dekat, 11), j2 = Math.min(z.jauh, 11.5); for (i = 0; i < 8; i++) { var w = sd(i < 4 ? n : j2, i % 4); zq.setXYZ(i, w[0], w[1], w[2]); } zq.needsUpdate = true;
  };

  var O = window.Optik;
  A.siapkan = function (r) {
    renderer = r; pmrem = new T.PMREMGenerator(r); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    kunci = new T.DirectionalLight(0xffffff, 1); kunci.castShadow = true; kunci.shadow.mapSize.set(2048, 2048); var c = kunci.shadow.camera; c.left = c.bottom = -4; c.right = c.top = 4; c.near = 1; c.far = 18; kunci.shadow.bias = -.0005; kunci.shadow.normalBias = .012; kunci.shadow.radius = 5; kunci.target.position.set(0, .8, -.6); scene.add(kunci, kunci.target);
    lampuTitik = new T.PointLight(0xffb765, 0, 9, 1.8); lampuTitik.position.set(-1.35, 3.25, -3); lenteraTitik = new T.PointLight(0xff9a3d, 0, 3, 1.8); lenteraTitik.position.set(1.15, 1, -1.55); scene.add(lampuTitik, lenteraTitik);
    buatKubah(); alas(); rangkaian(); buatKitiran(); rakitKamera(); buatBantu();
  };
  A.isi = function () {
    var B = BAHAN;
    return Promise.all([muatModel(B.patung), muatModel(B.benda.lampu), muatModel(B.benda.meja), muatModel(B.benda.teh), muatModel(B.benda.lentera), muatModel(B.benda.kamera), muatModel(B.tanaman)]).then(function (m) {
      var taruh = function (o, x, y, z, r, s) { o.position.set(x, y, z); o.rotation.y = r || 0; if (s) o.scale.setScalar(s); scene.add(o); return o; };
      taruh(m[0], 0, 1.112, 0, 0, 1.12); taruh(m[1], -1.35, 0, -3, .4); taruh(m[2], 1.75, 0, -2, .5, .8); taruh(m[3], 1.5, .597, -1.7, -.5); taruh(m[4], 1.15, .597, -1.5, .6); taruh(m[5], 2.1, .597, -1.45, -.7); taruh(m[6], -.66, 0, 1.05, .5);
      m[1].children.forEach(function (k) { if (/bulb/.test(k.material.name)) { k.material = pijar(0xffb765, 60, .8); k.castShadow = false; } });
      var api = new T.Mesh(new T.SphereGeometry(.028, 16, 12), pijar(0xff9236, 30, .25)); api.scale.y = 1.7; api.position.set(1.15, .74, -1.5); scene.add(api);
      noda(-1.35, -3, .42, .7); noda(1.75, -2, 1.35, .5); noda(-.66, 1.05, .42, .8); window.BAHAN.patung = window.BAHAN.benda = window.BAHAN.tanaman = null;
      A.model = m;
    });
  };
  return A;
})();
