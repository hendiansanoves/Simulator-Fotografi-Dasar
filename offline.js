/* Menyimpan simulator di perangkat supaya bisa dibuka lagi tanpa internet.
   Hanya berjalan saat dibuka lewat alamat web (https), tidak saat index.html diklik dua kali. */
(function () {
  if (!("serviceWorker" in navigator) || !/^http/.test(location.protocol)) return;
  var baru = !navigator.serviceWorker.controller;
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js").then(function () { return navigator.serviceWorker.ready; }).then(function () {
      if (!baru) return; var i = document.getElementById("info"); i.textContent = "Tersimpan. Simulator sudah bisa dibuka tanpa internet."; 
    }).catch(function () { /* tanpa penyimpanan, simulator tetap jalan selama ada internet */ });
  });
})();
