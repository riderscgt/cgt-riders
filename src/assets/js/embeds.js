// Cookies y contenido externo (X, Instagram, vídeos).
// Nada de terceros se carga hasta que la persona lo acepta; la decisión se guarda en este navegador.
(function () {
  var CLAVE = "cgt_cookies_externo";
  function leer() { try { return localStorage.getItem(CLAVE); } catch (e) { return null; } }
  function guardar(v) { try { localStorage.setItem(CLAVE, v); } catch (e) {} }

  var cuerpo = document.querySelector(".texto");
  var items = cuerpo ? cuerpo.querySelectorAll("blockquote.twitter-tweet, blockquote.twitter-video, blockquote.instagram-media, iframe[data-src]") : [];

  function cargar() {
    if (!cuerpo) return;
    cuerpo.querySelectorAll("iframe[data-src]").forEach(function (f) { f.src = f.getAttribute("data-src"); f.removeAttribute("data-src"); });
    if (cuerpo.querySelector("blockquote.twitter-tweet, blockquote.twitter-video")) {
      var s = document.createElement("script");
      s.async = true; s.src = "https://platform.twitter.com/widgets.js"; s.charset = "utf-8";
      document.body.appendChild(s);
    }
    if (cuerpo.querySelector("blockquote.instagram-media")) {
      var i = document.createElement("script");
      i.async = true; i.src = "https://www.instagram.com/embed.js";
      i.onload = function () { if (window.instgrm) window.instgrm.Embeds.process(); };
      document.body.appendChild(i);
    }
  }

  function avisosEnArticulo() {
    items.forEach(function (el) {
      var aviso = document.createElement("div");
      aviso.className = "aviso-embed";
      aviso.innerHTML = '<p>Este contenido es de una plataforma externa (X, Instagram, vídeo…) que puede instalar cookies y recoger datos tuyos. No se carga hasta que lo aceptes.</p>';
      var b = document.createElement("button");
      b.type = "button"; b.className = "boton"; b.textContent = "Aceptar y ver el contenido";
      b.onclick = function () { decidir("si"); };
      aviso.appendChild(b);
      el.parentNode.insertBefore(aviso, el);
      el.setAttribute("data-bloqueado", "1");
    });
  }

  function quitarAvisos() {
    document.querySelectorAll(".aviso-embed").forEach(function (a) { a.remove(); });
    document.querySelectorAll("[data-bloqueado]").forEach(function (e) { e.removeAttribute("data-bloqueado"); });
  }

  function cerrarBanner() { var b = document.getElementById("banner-cookies"); if (b) b.remove(); }

  function decidir(v) {
    guardar(v);
    cerrarBanner();
    if (v === "si") { quitarAvisos(); cargar(); }
    else if (!document.querySelector(".aviso-embed")) { avisosEnArticulo(); }
  }

  function banner() {
    if (document.getElementById("banner-cookies")) return;
    var d = document.createElement("div");
    d.id = "banner-cookies"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Cookies");
    d.innerHTML =
      '<p><strong>Cookies.</strong> Esta web no usa cookies propias ni de publicidad o analítica. Solo, si lo aceptas, cargará contenido de terceros (publicaciones de X e Instagram, vídeos), que pueden instalar sus propias cookies. ' +
      'Más información en la <a href="/cookies/">política de cookies</a>.</p>' +
      '<div class="acciones"><button type="button" class="boton claro" data-c="no">Rechazar</button><button type="button" class="boton claro" data-c="si">Aceptar</button></div>';
    d.querySelectorAll("button").forEach(function (b) { b.onclick = function () { decidir(b.getAttribute("data-c")); }; });
    document.body.appendChild(d);
  }

  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("[data-abrir-cookies]")) { e.preventDefault(); banner(); }
  });

  var v = leer();
  if (v === "si") { cargar(); }
  else {
    if (v !== "no") banner();
    if (items.length) avisosEnArticulo();
  }
})();
