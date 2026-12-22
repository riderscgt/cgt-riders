// Publicaciones de X e Instagram incrustadas en los artículos: se cargan al abrir la página.
(function () {
  var cuerpo = document.querySelector(".texto");
  if (!cuerpo) return;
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
})();
