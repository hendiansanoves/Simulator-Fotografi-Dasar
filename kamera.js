/* Kamera virtual: render adegan, blur diafragma, blur gerak, eksposur, noise, dan foto kualitas penuh. */
window.Kamera = (function () {
  "use strict";
  var T = THREE, O = window.Optik, A = window.Adegan, r, tri = new T.Mesh(new T.PlaneGeometry(2, 2)), kamLayar = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new T.Scene(), tuf = {};
  tri.frustumCulled = false; sc.add(tri);
  var cam = new T.PerspectiveCamera(30, 16 / 9, .06, 60), dunia = new T.PerspectiveCamera(42, 1, .06, 60); dunia.layers.enable(1);
  var VS = "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";
  function sh(u, fs) { return new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false }); }
  function N(v) { return { value: v }; }

  /* 1. warna + ukuran blur tiap piksel; piksel kitiran berpola 4x4 dirata-rata */
  var mSiap = sh({ tC: N(null), tD: N(null), uK: N(0), uS: N(1), uNF: N(new T.Vector2(.06, 60)), uR: N(new T.Vector2()), uPola: N(0), uLin: N(new T.Vector4()) }, [
    "varying vec2 v;uniform sampler2D tC,tD;uniform float uK,uS,uPola;uniform vec2 uNF,uR;uniform vec4 uLin;",
    "float z(vec2 p){float d=texture2D(tD,p).x;return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}",
    "void main(){vec4 c=texture2D(tC,v);float d=z(v);",
    "if(uPola>.5&&distance(gl_FragCoord.xy,uLin.xy)<uLin.z){vec2 o=floor(gl_FragCoord.xy)-1.;vec3 s=vec3(0.);float a=0.,m=1e3;for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec2 p=(o+vec2(float(i),float(j))+.5)/uR;vec4 q=texture2D(tC,p);s+=min(q.rgb,vec3(60.));a+=1.-q.a;m=min(m,z(p));}if(a>.05){c.rgb=s/16.;d=m;}}",
    "gl_FragColor=vec4(min(c.rgb,vec3(60.)),clamp(uK*(d-uS)/d,-.09,.09));}"].join("\n"));
  /* 2. blur diafragma: spiral sudut emas, bentuk iris mengikuti bilah */
  var mBlur = sh({ tC: N(null), uR: N(new T.Vector2()), uM: N(0), uN: N(48), uP: N(0), uA: N(0) }, [
    "varying vec2 v;uniform sampler2D tC;uniform vec2 uR;uniform float uM,uN,uP,uA;",
    "float iris(float a){float k=6.2831853/9.;return mix(1.,cos(k*.5)/cos(mod(a+.2,k)-k*.5),uP);}",
    "void main(){vec4 c=texture2D(tC,v);float s0=abs(c.a)*.5*uR.x,M=uM*uR.x;if(M<.6){gl_FragColor=vec4(c.rgb,1.);return;}",
    "float t=max(.04,1.-s0*.25);vec3 s=c.rgb*t;float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853*uA;",
    "float lod=max(0.,log2(M*1.2/sqrt(uN)));",
    "for(int i=0;i<72;i++){if(float(i)>=uN)break;float f=sqrt((float(i)+.7)/uN),a=float(i)*2.39996323+g,q=f*M;vec2 o=vec2(cos(a),sin(a))*q*iris(a);",
    " vec4 p=textureLod(tC,v+o/uR,lod);float s1=abs(p.a)*.5*uR.x;if(p.a>c.a)s1=min(s1,s0*2.);float e=max(1.,q*.12);float m=smoothstep(q-e,q+e,s1);s+=mix(s/t,p.rgb,m);t+=1.;}",
    "gl_FragColor=vec4(s/t,1.);}"].join("\n"));
  /* 3. pengolahan gambar kamera */
  var mAkhir = sh({ tC: N(null), tB: N(null), uE: N(new T.Vector3(1, 1, 1)), uD: N(0), uV: N(0), uI: N(0), uW: N(0), uG: N(new T.Vector2()), uF: N(0), uR: N(new T.Vector2(1, 1)), uAsp: N(1.78) }, [
    "varying vec2 v;uniform sampler2D tC,tB;uniform vec3 uE;uniform float uD,uV,uI,uW,uF,uAsp;uniform vec2 uG,uR;",
    "float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}",
    "float gs(vec2 p){return h(p)+h(p+17.3)+h(p+41.7)-1.5;}",
    "vec3 kurva(vec3 x){return mix(x,.6+.4*(1.-exp(-(x-.6)/.4)),step(.6,x));}",
    "void main(){vec2 p=v-.5;float r2=dot(p*vec2(uAsp,1.),p*vec2(uAsp,1.)),rm=.25*(uAsp*uAsp+1.);vec2 u=.5+p*(1.+uD*r2)/(1.+uD*rm);",
    "vec3 c=vec3(0.);if(dot(uG,uG)>1e-7){for(int i=0;i<12;i++)c+=texture2D(tC,u+uG*((float(i)+.5)/12.-.5)).rgb;c/=12.;}else c=texture2D(tC,u).rgb;",
    "c*=uE*(1.-uV*smoothstep(.1,1.05,r2/rm));c=kurva(c);c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));",
    "if(uI>0.){vec2 g=floor(v*uR);float w=uW*7.13;float l=dot(c,vec3(.3,.59,.11));float n=gs(g+w)*.65+gs(floor(g*.5)+w+5.)*.5;vec3 k=vec3(gs(floor(g*.5)+w+9.),gs(floor(g*.5)+w+23.)*.6,gs(floor(g*.5)+w+31.));c+=uI*(1.25-l)*(n+k*.55);}",
    "if(uF>.5){vec2 e=1.2/uR;float a=0.;for(int i=0;i<4;i++){vec2 q=i==0?vec2(e.x,0.):i==1?vec2(-e.x,0.):i==2?vec2(0.,e.y):vec2(0.,-e.y);vec4 b=texture2D(tB,u+q),b0=texture2D(tB,u);a+=length(b.rgb-b0.rgb)/(length(b0.rgb)+.08);}float tj=smoothstep(.0011,.0006,abs(texture2D(tB,u).a));c=mix(c,vec3(1.,.1,.12),tj*smoothstep(.55,1.1,a));}",
    "gl_FragColor=vec4(clamp(c,0.,1.),1.);}"].join("\n"));
  var mTumpuk = sh({ tC: N(null), uB: N(1) }, "varying vec2 v;uniform sampler2D tC;uniform float uB;void main(){gl_FragColor=vec4(texture2D(tC,v).rgb*uB,1.);}"); mTumpuk.blending = T.CustomBlending; mTumpuk.blendSrc = T.OneFactor; mTumpuk.blendDst = T.OneFactor; mTumpuk.transparent = true;
  var mSalin = sh({ tC: N(null) }, "varying vec2 v;uniform sampler2D tC;void main(){gl_FragColor=vec4(texture2D(tC,v).rgb,1.);}");

  function rt(nama, w, h, o) {
    var k = tuf[nama]; o = o || {};
    if (k && k.width === w && k.height === h && k.ms === (o.ms || 0)) return k;
    if (k) { if (k.depthTexture) k.depthTexture.dispose(); k.dispose(); }
    k = new T.WebGLRenderTarget(w, h, { type: o.b8 ? T.UnsignedByteType : o.f32 ? T.FloatType : T.HalfFloatType, samples: o.ms || 0, depthBuffer: !!o.dalam, minFilter: o.mip ? T.LinearMipmapLinearFilter : T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: !!o.mip });
    if (o.dalam) { k.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); }
    k.ms = o.ms || 0; return tuf[nama] = k;
  }
  function lukis(m, ke) { tri.material = m; r.setRenderTarget(ke || null); r.render(sc, kamLayar); }

  var K = { cam: cam, dunia: dunia, mutu: 1, orbit: { yaw: .95, pitch: .34, jarak: 6.2, x: 0, y: 1, z: .6 } }, sudutK = 0, waktu = 0, waktuG = 0, _v = new T.Vector3(), depan = new T.Vector3();

  /* posisi kamera dari jarak, tinggi, sudut, dan arah bidik */
  function pasang(s, c, w) {
    var a = s.sudut * Math.PI / 180, h = Math.sqrt(Math.max(.04, s.jarak * s.jarak - Math.pow(s.tinggi - A.MUKA.y, 2)));
    c.position.set(A.MUKA.x + Math.sin(a) * h, s.tinggi, A.MUKA.z + Math.cos(a) * h);
    c.fov = 2 * Math.atan(O.SENSOR_T / 2 / s.f) * 180 / Math.PI; c.aspect = 16 / 9;
    c.lookAt(_v.set(A.MUKA.x, A.MUKA.y - .03, A.MUKA.z)); c.rotateY(s.geser * Math.PI / 180); c.rotateX(s.angguk * Math.PI / 180);
    if (!s.tripod && w != null) { var g = .0032; c.rotateY((Math.sin(w * 1.9) + Math.sin(w * 3.7 + 1) * .5) * g); c.rotateX((Math.sin(w * 2.3 + 2) + Math.sin(w * 4.1) * .5) * g); }
    c.updateProjectionMatrix(); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
  }
  K.pasang = pasang;
  function lihat(p, c) { var q = p.clone().applyMatrix4(c.matrixWorldInverse), d = -q.z; q.applyMatrix4(c.projectionMatrix); return { x: q.x, y: q.y, d: d, ada: d > .1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1 }; }
  K.lihat = lihat;

  function rantai(s, w, h, o) {
    /* render adegan lalu blur; hasil masih HDR di rt "blur" */
    var a = rt("a" + o.n, w, h, { ms: o.ms, dalam: true }); r.setRenderTarget(a); r.render(A.scene, o.cam);
    var b = rt("b" + o.n, w, h, { mip: true }), u = mSiap.uniforms, kk = O.K(s) * o.skala; u.tC.value = a.texture; u.tD.value = a.depthTexture; u.uK.value = kk; u.uS.value = s.fokus; u.uR.value.set(w, h); u.uPola.value = o.pola ? 1 : 0;
    if (o.pola) { var q = lihat(A.KITIRAN, o.cam); u.uLin.value.set((q.x + 1) / 2 * w, (q.y + 1) / 2 * h, A.RK * 1.12 * s.f / O.LEBAR / Math.max(q.d, .1) * w, 0); }
    lukis(mSiap, b);
    var c = rt("c" + o.n, w, h), g = mBlur.uniforms, dk = Math.max(.35, s.jarak * .45); g.tC.value = b.texture; g.uR.value.set(w, h);
    g.uM.value = Math.min(.045, .5 * Math.max(Math.abs(kk * (30 - s.fokus) / 30), Math.abs(kk * (dk - s.fokus) / dk)));
    g.uN.value = o.tap; g.uP.value = s.a <= O.lensa(s.f).maks * 1.05 ? 0 : s.a < 4 ? .7 : 1; g.uA.value = o.acak; lukis(mBlur, c); return c;
  }
  function setelAkhir(s, w, h, tek, o) {
    var u = mAkhir.uniforms, g = O.gainWB(s), e = Math.pow(2, O.stop(s)), L = O.lensa(s.f); u.tC.value = tek; u.uE.value.set(g[0] * e, g[1] * e, g[2] * e); u.uD.value = L.k; u.uV.value = .16 + .4 * Math.min(1, L.maks / s.a); u.uI.value = .0011 * Math.sqrt(s.iso) * (o.noise || 1); u.uW.value = o.w || 0; u.uF.value = o.puncak ? 1 : 0; u.uR.value.set(w, h); u.uAsp.value = 16 / 9;
    var gy = o.goyang ? O.goyang(s) : 0; u.uG.value.set(gy * .8, gy * .6 * 16 / 9);
  }

  /* gambar langsung (live view) */
  K.live = function (s, w, h, dt) {
    waktu += dt; waktuG += dt; sudutK = (sudutK + dt * O.PUTARAN) % 360; pasang(s, cam, waktuG);
    var q = K.mutu, sk = Math.min(1, 1280 / w) * q, W = Math.max(320, Math.round(w * sk)), Hh = Math.round(W * 9 / 16), sapu = O.PUTARAN * s.t, pola = sapu > 1.2;
    A.putarKitiran(-sudutK, -Math.min(sapu, 720), pola ? 16 : 1, pola ? Math.min(sapu, 720) / 16 : 0);
    var c = rantai(s, W, Hh, { n: "L", cam: cam, ms: q > .6 ? 4 : 0, skala: 1, tap: q > .8 ? 64 : 36, acak: .25, pola: pola });
    var u = rt("hasil", W, Hh, { b8: true }); setelAkhir(s, W, Hh, c.texture, { w: Math.floor(waktu * 24) % 97, goyang: true, puncak: s.puncak, noise: 1 }); mAkhir.uniforms.tB.value = tuf.bL.texture; lukis(mAkhir, u);
    A.putarKitiran(-sudutK, 0, 1); K.tekstur = u.texture; return u;
  };
  /* panel dunia 3D */
  K.gambarDunia = function (s, w, h) {
    var o = K.orbit, c = dunia, q = Math.min(1, K.mutu + .1); c.aspect = w / h; c.fov = w > h ? 42 : 52; var cp = Math.cos(o.pitch);
    c.position.set(o.x + Math.sin(o.yaw) * cp * o.jarak, Math.max(.12, o.y + Math.sin(o.pitch) * o.jarak), o.z + Math.cos(o.yaw) * cp * o.jarak); c.lookAt(o.x, o.y, o.z); c.updateProjectionMatrix();
    A.susunAlat(s, cam); A.layar.map = K.tekstur; if (!A.layar.siap) { A.layar.siap = 1; A.layar.needsUpdate = true; }
    var W = Math.max(200, Math.round(w * q)), Hh = Math.max(150, Math.round(h * q)), a = rt("dunia", W, Hh, { ms: K.mutu > .6 ? 4 : 0, dalam: true }); r.setRenderTarget(a); r.render(A.scene, c);
    var u = mAkhir.uniforms; u.tC.value = a.texture; u.uE.value.setScalar(s.lokasi === "malam" ? .72 : 1); u.uD.value = 0; u.uV.value = 0; u.uI.value = 0; u.uF.value = 0; u.uG.value.set(0, 0); u.uAsp.value = w / h; return a;
  };
  K.keLayar = function (kotak, jenis) {
    r.setRenderTarget(null); r.setViewport(kotak.x, kotak.y, kotak.w, kotak.h); r.setScissor(kotak.x, kotak.y, kotak.w, kotak.h); r.setScissorTest(true);
    if (jenis === "dunia") tri.material = mAkhir; else { mSalin.uniforms.tC.value = tuf.hasil.texture; tri.material = mSalin; } r.render(sc, kamLayar); r.setScissorTest(false);
  };

  K.bersih = function () { r.setRenderTarget(null); r.setClearColor(0x1c1e1f, 1); r.setScissorTest(false); r.clear(); };
  K.histo = function (b) { var u = rt("histo", 96, 54, { b8: true }); mSalin.uniforms.tC.value = tuf.hasil.texture; lukis(mSalin, u); r.readRenderTargetPixels(u, 0, 0, 96, 54, b); return b; };

  /* foto: banyak sampel melalui bukaan lensa dan sepanjang shutter, lalu dirata-rata */
  K.foto = function (s, w, n, maju) {
    s = Object.assign({}, s); var h = Math.round(w * 9 / 16), kf = new T.PerspectiveCamera(30, 16 / 9, .06, 60), P0 = new T.Matrix4(), M0 = new T.Matrix4(), kn = new T.Vector3(), at = new T.Vector3(), i = 0, s0 = sudutK, buka = s.f / 1000 / s.a / 2, bulat = s.a <= O.lensa(s.f).maks * 1.05;
    pasang(s, kf, s.tripod ? null : waktuG); P0.copy(kf.projectionMatrix); M0.copy(kf.matrixWorld); kn.setFromMatrixColumn(M0, 0); at.setFromMatrixColumn(M0, 1);
    var ak = rt("tumpuk", w, h, { f32: !!r.extensions.get("EXT_float_blend") }); r.setRenderTarget(ak); r.setClearColor(0, 1); r.clear();
    var sapu = O.PUTARAN * s.t;
    function satu() {
      var f = (i + .5) / n, a = i * 2.39996323, k = 2 * Math.PI / 9, pl = bulat ? 1 : Math.cos(k / 2) / Math.cos(((a + .2) % k + k) % k - k / 2), R = Math.sqrt(f) * buka * pl, dx = Math.cos(a) * R, dy = Math.sin(a) * R, jx = (i * .7548776662) % 1 - .5, jy = (i * .5698402910) % 1 - .5;
      kf.position.setFromMatrixPosition(M0).addScaledVector(kn, dx).addScaledVector(at, dy); kf.updateMatrixWorld();
      kf.projectionMatrix.copy(P0); var e = kf.projectionMatrix.elements; e[8] = -e[0] * dx / s.fokus + jx * 2 / w; e[9] = -e[5] * dy / s.fokus + jy * 2 / h; kf.projectionMatrixInverse.copy(kf.projectionMatrix).invert();
      /* urutan waktu diacak agar gerak tidak berkaitan dengan posisi di bukaan lensa */
      var tw = (i * .6180339887 + .5) % 1, potong = sapu / n; A.putarKitiran(-(s0 + sapu * tw + potong * jx), 0, 1, potong);
      var c = rantai(s, w, h, { n: "F", cam: kf, ms: 0, skala: 1.7 / Math.sqrt(n), tap: 14, acak: 1, pola: false });
      mTumpuk.uniforms.tC.value = c.texture; mTumpuk.uniforms.uB.value = 1 / n; r.autoClear = false; lukis(mTumpuk, ak); r.autoClear = true; i++;
    }
    return new Promise(function (ok) {
      function jalan() {
        var t = performance.now(); do satu(); while (i < n && performance.now() - t < 28); if (maju) maju(i / n);
        if (i < n) return setTimeout(jalan, 0);
        A.putarKitiran(-sudutK, 0, 1); var u = rt("jadi", w, h, { b8: true }); setelAkhir(s, w, h, ak.texture, { w: Math.random() * 90, goyang: true, noise: 1 }); lukis(mAkhir, u);
        var b = new Uint8Array(w * h * 4), cv = document.createElement("canvas"); r.readRenderTargetPixels(u, 0, 0, w, h, b); cv.width = w; cv.height = h; var g = cv.getContext("2d"), d = g.createImageData(w, h);
        for (var y = 0; y < h; y++) d.data.set(b.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); g.putImageData(d, 0, 0); r.setRenderTarget(null); ok(cv.toDataURL("image/jpeg", .9));
      }
      jalan();
    });
  };

  /* fokus otomatis: jarak benda di titik yang diketuk (x, y dari -1 sampai 1) */
  var sinar = new T.Raycaster();
  K.jarakDi = function (x, y) {
    sinar.setFromCamera(new T.Vector2(x, y), cam); var d = sinar.intersectObject(A.proksi, false)[0], ls = A.model.concat([A.kubah]), l = sinar.intersectObjects(ls, true).filter(function (q) { return !q.object.material.transparent; }), alas = sinar.intersectObjects(A.scene.children.filter(function (o) { return o.isMesh && o.castShadow; }), false);
    var c = [d, l[0], alas[0]].filter(Boolean).sort(function (a, b) { return a.distance - b.distance; })[0]; if (!c) return null; cam.getWorldDirection(depan); return Math.max(.1, c.point.clone().sub(cam.position).dot(depan));
  };
  K.tertutup = function (p) { var a = cam.position, d = p.clone().sub(a), j = d.length(); sinar.set(a, d.normalize()); return sinar.intersectObject(A.model[6], true).some(function (q) { return q.distance < j - .15; }); };
  K.ukur = function (s) {
    pasang(s, cam, null); var m = lihat(A.MUKA, cam), k = lihat(A.KITIRAN, cam), tn = lihat(A.TANAMAN, cam), pj = s.f / O.SENSOR_T, rk = A.RK * pj * 2 / k.d, ada = m.ada && Math.abs(m.x) < .92 && Math.abs(m.y) < .85;
    return { ev: O.stop(s), kepala: .29 * pj / Math.max(m.d, .1), muka: { ada: ada && !K.tertutup(A.MUKA), coc: O.coc(s, m.d - .02) }, kitiran: { ada: k.d > .1 && Math.abs(k.x) + rk * 9 / 16 < 1.02 && Math.abs(k.y) + rk < 1.02, coc: O.coc(s, k.d) }, tanaman: { ada: tn.d > .1 && Math.abs(tn.x) < 1 && Math.abs(tn.y) < 1.1, coc: O.coc(s, tn.d) }, latar: Math.abs(O.coc(s, s.jarak + 11)), lampu: Math.abs(O.coc(s, s.jarak + 5)), putar: O.PUTARAN * s.t, goyang: O.goyang(s), wb: s.wb, iso: s.iso, jarak: s.jarak, f: s.f };
  };
  K.siapkan = function (kv) { r = new T.WebGLRenderer({ canvas: kv, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: false }); r.outputColorSpace = T.SRGBColorSpace; r.setClearColor(0x000000, 1); K.r = r; r.extensions.get("EXT_color_buffer_float"); r.extensions.get("EXT_float_blend"); return r; };
  return K;
})();
