// Avisa a los buscadores (IndexNow: Bing, Yandex, Seznam, Naver...) de los artículos
// nuevos o modificados en este despliegue. Google se entera por el sitemap.xml.
import { execSync } from "node:child_process";
import { slugUrl } from "./slug.mjs";
import { readFileSync, existsSync, readdirSync } from "node:fs";

const HOST = "www.cgtriders.net";
const key = readFileSync("src/indexnow-key.njk", "utf8").match(/permalink: \/([a-f0-9]+)\.txt/)?.[1];
if (!key) { console.log("Sin clave IndexNow; nada que hacer."); process.exit(0); }

const antes = process.env.ANTES;
const vacio = !antes || /^0+$/.test(antes);
let cambios = [];
if (process.env.TODOS === "1") {
  cambios = [
    ...readdirSync("src/noticias").filter((f) => f.endsWith(".md")).map((f) => `src/noticias/${f}`),
    ...readdirSync("src").filter((f) => f.endsWith(".md")).map((f) => `src/${f}`),
  ];
} else try {
  const rango = vacio ? "HEAD~1 HEAD" : `${antes} HEAD`;
  cambios = execSync(`git -c core.quotepath=off diff --name-only --diff-filter=AM ${rango} -- src/noticias src/*.md`, { encoding: "utf8" })
    .split("\n").filter((f) => f.endsWith(".md"));
} catch { console.log("No se pudo calcular el rango de cambios; solo se avisa de portada."); }

const urls = new Set();
for (const f of cambios) {
  if (!existsSync(f)) continue;
  const fm = readFileSync(f, "utf8").split("---")[1] || "";
  if (/^borrador:\s*true/m.test(fm)) continue;
  const perma = fm.match(/^permalink:\s*(\S+)/m)?.[1];
  if (!f.startsWith("src/noticias/")) { if (perma && !/\.\w+$/.test(perma)) urls.add(`https://${HOST}${encodeURI(perma)}`); continue; }
  const slug = f.split("/").pop().replace(/\.md$/, "").replace(/^\d{4}-\d{2}-\d{2}-/, "");
  urls.add(`https://${HOST}/noticias/${slugUrl(slug)}/`);
}
if (urls.size === 0) { console.log("Sin artículos nuevos o modificados; no se avisa."); process.exit(0); }
urls.add(`https://${HOST}/`);
urls.add(`https://${HOST}/noticias/`);

const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key, keyLocation: `https://${HOST}/${key}.txt`, urlList: [...urls] }),
});
console.log(`IndexNow respondió ${res.status} para ${urls.size} URL(s):`, [...urls].join("\n"));
