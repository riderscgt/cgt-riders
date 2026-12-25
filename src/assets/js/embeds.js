// Publicaciones de X e Instagram incrustadas en los artículos: se cargan al abrir la página.
// Además se muestra un aviso informativo sobre cookies, que se recuerda en este navegador.
(function () {
  var CLAVE = "cgt_cookies_aviso";
  var cuerpo = document.querySelector(".texto");
  if (cuerpo) {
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
  try { if (localStorage.getItem(CLAVE)) return; } catch (e) {}
  var d = document.createElement("div");
  d.id = "banner-cookies"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Cookies");
  d.innerHTML =
    '<p><strong>Cookies.</strong> Esta web no usa cookies propias ni de publicidad o analítica. Algunos artículos incluyen contenido de terceros (publicaciones de X e Instagram, vídeos) que puede instalar sus propias cookies. ' +
    'Más información en la <a href="/cookies/">política de cookies</a>.</p>' +
    '<div class="acciones"><button type="button" class="boton claro">Entendido</button></div>';
  d.querySelector("button").onclick = function () {
    try { localStorage.setItem(CLAVE, "1"); } catch (e) {}
    d.remove();
  };
  document.body.appendChild(d);
})();
