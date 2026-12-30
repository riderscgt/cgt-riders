// Solo puede haber un artículo de portada: el último que se marque como destacado.
// Si hay varios con "destacada: true", se queda el que se haya tocado en este cambio
// (o, si ninguno, el más reciente) y a los demás se les quita la marca.
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";

const DIR = "src/noticias/";
const frontmatter = (t) => t.split(/^---\s*$/m)[1] || "";
const archivos = readdirSync(DIR).filter((f) => f.endsWith(".md")).map((f) => DIR + f);

const destacados = archivos
  .map((f) => {
    const fm = frontmatter(readFileSync(f, "utf8"));
    return {
      f,
      on: /^destacada:\s*true\s*$/m.test(fm),
      fecha: Date.parse((fm.match(/^date:\s*(.+)$/m)?.[1] || "").replace(/["']/g, "")) || 0,
    };
  })
  .filter((a) => a.on);

if (destacados.length <= 1) { console.log("Portada: nada que corregir."); process.exit(0); }

const antes = process.env.ANTES;
let tocados = [];
if (antes && !/^0+$/.test(antes)) {
  try {
    tocados = execSync(`git diff --name-only --diff-filter=AM ${antes} HEAD -- ${DIR}`, { encoding: "utf8" })
      .split("\n").filter(Boolean);
  } catch { /* sin historial: se usa la fecha */ }
}
// Si no se puede saber qué se tocó ahora, gana el último editado en el panel
// (se ignoran los commits automáticos).
const ultimaEdicion = (f) => {
  try {
    return Number(execSync(`git log -1 --format=%ct --invert-grep --grep="Imágenes movidas" --grep="^Portada única" -- "${f}"`, { encoding: "utf8" }).trim()) || 0;
  } catch { return 0; }
};
for (const a of destacados) a.edicion = ultimaEdicion(a.f);
const candidatos = destacados.filter((a) => tocados.includes(a.f));
const lista = candidatos.length ? candidatos : destacados;
const ganador = lista.sort((a, b) => b.edicion - a.edicion || b.fecha - a.fecha)[0];

for (const a of destacados) {
  if (a.f === ganador.f) continue;
  const t = readFileSync(a.f, "utf8").replace(/^destacada:\s*true\s*$/m, "destacada: false");
  writeFileSync(a.f, t);
  console.log("Portada: se quita la marca a", a.f);
}
console.log("Portada: se mantiene", ganador.f);
