import fs from "node:fs";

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
