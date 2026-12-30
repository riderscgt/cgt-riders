import fs from "node:fs";
import { slugUrl } from "./scripts/slug.mjs";

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy("src/assets");
  eleventyConfig.addPassthroughCopy("src/admin");
  eleventyConfig.addPassthroughCopy({ "src/assets/img/favicon.ico": "favicon.ico" });
  // Tipografía Montserrat alojada en la propia web (licencia libre OFL, sin Google Fonts)
  const fuente = "node_modules/@fontsource-variable/montserrat/files/";
  eleventyConfig.addPassthroughCopy({
    [fuente + "montserrat-latin-wght-normal.woff2"]: "assets/fonts/montserrat-latin.woff2",
    [fuente + "montserrat-latin-ext-wght-normal.woff2"]: "assets/fonts/montserrat-latin-ext.woff2",
  });

  // Los scripts de X e Instagram pegados en un artículo se quitan: se cargan solo si el lector lo acepta
  eleventyConfig.addTransform("sinScriptsDeRedes", (contenido, ruta) => {
    if (!ruta || !ruta.endsWith(".html")) return contenido;
    return contenido.replace(
      /<script\b[^>]*\bsrc=["'][^"']*(platform\.twitter\.com|platform\.x\.com|instagram\.com\/embed\.js|platform\.instagram\.com)[^"']*["'][^>]*>\s*<\/script>/gi,
      ""
    );
  });

  // Las direcciones de los artículos nunca llevan tildes ni ñ
  eleventyConfig.addFilter("slugUrl", slugUrl);
  // Direcciones antiguas (con tildes o ñ) que redirigen a la nueva, para no romper enlaces ya publicados
  eleventyConfig.addCollection("redirecciones", (api) =>
    api
      .getFilteredByGlob("src/noticias/*.md")
      .filter((p) => !p.data.borrador && slugUrl(p.fileSlug) !== p.fileSlug)
      .map((p) => ({ viejo: `/noticias/${p.fileSlug}/`, nuevo: `/noticias/${slugUrl(p.fileSlug)}/` }))
  );

  const leerCategorias = () =>
    JSON.parse(fs.readFileSync("src/_data/categorias.json", "utf8")).lista;

  // Noticias publicadas (sin borradores), de más nueva a más antigua
  eleventyConfig.addCollection("noticias", (api) =>
    api
      .getFilteredByGlob("src/noticias/*.md")
      .filter((p) => !p.data.borrador)
      .sort((a, b) => b.date - a.date)
  );

  // Una entrada por categoría con sus noticias
  eleventyConfig.addCollection("porCategoria", (api) => {
    const posts = api
      .getFilteredByGlob("src/noticias/*.md")
      .filter((p) => !p.data.borrador)
      .sort((a, b) => b.date - a.date);
    return leerCategorias().map((c) => ({
      ...c,
      posts: posts.filter((p) => p.data.categoria === c.slug),
    }));
  });

  // Fotos usadas en la web, para la galería del panel (/admin/fotos.json)
  eleventyConfig.addFilter("fotosWeb", (noticias, sueltas, site) => ({
    publicadas: (noticias || []).map((p) => p.inputPath.split("/").pop().normalize("NFC")),
    fotos: [
      ...(noticias || []).flatMap((p) =>
        [...new Set([p.data.imagen, ...(p.rawInput.match(/https:\/\/i\.ibb\.co\/[^\s)"'<>]+/g) || [])])]
          .filter(Boolean)
          .map((url) => ({ url, donde: p.data.title, fecha: new Date(p.date).toISOString().slice(0, 10) }))
      ),
      ...(sueltas || []).map((f) => ({ url: f.url, fecha: f.fecha })),
      ...(site.logo ? [{ url: site.logo, donde: "Logo de la cabecera" }] : []),
    ],
  }));

  // Filtros
  const fmt = new Intl.DateTimeFormat("es-ES", {
    day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid",
  });
  eleventyConfig.addFilter("fecha", (d) => fmt.format(new Date(d)));
  eleventyConfig.addFilter("urlEnc", (u) => encodeURI(u));
  eleventyConfig.addFilter("fechaIso", (d) => new Date(d).toISOString());
  eleventyConfig.addFilter("fechaRss", (d) => new Date(d).toUTCString());
  eleventyConfig.addFilter("primeros", (arr, n) => (arr || []).slice(0, n));
  eleventyConfig.addFilter("saltar", (arr, n) => (arr || []).slice(n));
  eleventyConfig.addFilter("sinUrl", (arr, url) => (arr || []).filter((p) => p.url !== url));
  eleventyConfig.addFilter("destacada", (arr) => (arr || []).find((p) => p.data.destacada) || (arr || [])[0]);
  eleventyConfig.addFilter("buscarCat", (lista, slug) => (lista || []).find((c) => c.slug === slug));
  eleventyConfig.addFilter("relacionadas", (arr, slug, url) =>
    (arr || []).filter((p) => p.data.categoria === slug && p.url !== url).slice(0, 3)
  );
  eleventyConfig.addFilter("siglas", (s) =>
    String(s || "").split(/\s+/).filter((w) => w.length > 2).map((w) => w[0]).join("").slice(0, 3).toUpperCase() || "S"
  );

  return {
    dir: { input: "src", output: "_site", includes: "_includes", data: "_data" },
    pathPrefix: process.env.PATH_PREFIX || "/",
    templateFormats: ["md", "njk"],
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
}
