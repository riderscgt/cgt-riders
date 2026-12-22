// Publicaciones de X e Instagram: solo se cargan si el lector lo acepta.
(function () {
  var cuerpo = document.querySelector(".texto");
  if (!cuerpo) return;
  var tw = cuerpo.querySelector("blockquote.twitter-tweet, blockquote.twitter-video");
  var ig = cuerpo.querySelector("blockquote.instagram-media");
  if (!tw && !ig) return;

  var CLAVE = "embeds-aceptados";
  function recordado() { try { return localStorage.getItem(CLAVE) === "1"; } catch (e) { return false; } }
  function recordar() { try { localStorage.setItem(CLAVE, "1"); } catch (e) {} }

  function cargar() {
    if (tw) {
      var s = document.createElement("script");
      s.async = true; s.src = "https://platform.twitter.com/widgets.js"; s.charset = "utf-8";
      document.body.appendChild(s);
    }
    if (ig) {
      var i = document.createElement("script");
      i.async = true; i.src = "https://www.instagram.com/embed.js";
      i.onload = function () { if (window.instgrm) window.instgrm.Embeds.process(); };
      document.body.appendChild(i);
    }
  }

  if (recordado()) { cargar(); return; }

  var redes = [tw ? "X" : "", ig ? "Instagram" : ""].filter(Boolean).join(" e ");
  var aviso = document.createElement("div");
  aviso.className = "aviso-embed";
  aviso.innerHTML =
    "<p>Este artículo incluye publicaciones de <strong>" + redes + "</strong>. Al cargarlas, esa plataforma puede instalar cookies y recoger datos tuyos. " +
    "Más información en la <a href=\"/privacidad/\">política de privacidad</a>.</p>" +
    "<button type=\"button\">Cargar contenido</button>";
  var primero = cuerpo.querySelector("blockquote.twitter-tweet, blockquote.twitter-video, blockquote.instagram-media");
  primero.parentNode.insertBefore(aviso, primero);
  aviso.querySelector("button").addEventListener("click", function () {
    recordar(); aviso.remove(); cargar();
  });
})();
