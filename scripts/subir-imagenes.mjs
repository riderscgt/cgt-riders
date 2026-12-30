// Mueve a imgBB las imágenes subidas desde el panel (src/assets/uploads) y
// sustituye su ruta por el enlace de imgBB en todos los textos de la web.
// La clave se lee del secreto IMGBB_KEY de GitHub (nunca está en el código).
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const CLAVE = process.env.IMGBB_KEY;
const DESTINO = process.env.IMGBB_ENDPOINT || "https://api.imgbb.com/1/upload";
const CARPETA = "src/assets/uploads";
const EXT_IMG = /\.(jpe?g|png|webp|gif|avif)$/i;
const EXT_TEXTO = /\.(md|njk|json|yml|yaml|html|css)$/i;
const MAX_BYTES = 32 * 1024 * 1024; // límite de imgBB
const LADO_MAX = 1920;

if (!CLAVE) {
  console.log("IMGBB_KEY no está configurada: las imágenes se quedan en el repositorio.");
  process.exit(0);
}
if (!fs.existsSync(CARPETA)) process.exit(0);

function listar(dir, salida = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (p !== CARPETA) listar(p, salida); }
    else if (EXT_TEXTO.test(e.name)) salida.push(p);
  }
  return salida;
}

async function optimizar(buf, nombre) {
  if (/\.gif$/i.test(nombre)) return buf; // se respetan los GIF animados
  try {
    const base = sharp(buf);
    const meta = await base.metadata();
    const cabe = meta.width <= LADO_MAX && meta.height <= LADO_MAX;
    // Si ya viene reducida por el panel, se sube tal cual (sin comprimir dos veces)
    if (cabe && !/\.avif$/i.test(nombre) && buf.length < 2 * 1024 * 1024) return buf;
    const img = base.rotate().resize({ width: LADO_MAX, height: LADO_MAX, fit: "inside", withoutEnlargement: true });
    if (/\.avif$/i.test(nombre)) return await img.webp({ quality: 85 }).toBuffer();
    if (/\.png$/i.test(nombre)) return await img.png({ compressionLevel: 9 }).toBuffer();
    if (/\.webp$/i.test(nombre)) return await img.webp({ quality: 85 }).toBuffer();
    return await img.jpeg({ quality: 88 }).toBuffer();
  } catch { return buf; }
}

async function subir(buf, nombre) {
  for (let intento = 1; intento <= 3; intento++) {
    try {
      const f = new FormData();
      f.append("key", CLAVE);
      f.append("image", new Blob([buf]), nombre);
      const r = await fetch(DESTINO, { method: "POST", body: f });
      const j = await r.json().catch(() => null);
      if (r.ok && j && j.success && j.data && j.data.url) return j.data.url;
      console.log(`  imgBB respondió ${r.status} (intento ${intento})`);
    } catch (e) { console.log(`  error de red (intento ${intento})`); }
    await new Promise((ok) => setTimeout(ok, 2000 * intento));
  }
  return null;
}

const textos = listar("src");
const imagenes = fs.readdirSync(CARPETA).filter((n) => EXT_IMG.test(n));
let movidas = 0;
const REGISTRO = "src/_data/fotos.json";
const registro = fs.existsSync(REGISTRO) ? JSON.parse(fs.readFileSync(REGISTRO, "utf8")) : [];
const largoInicial = registro.length;

for (const nombre of imagenes) {
  // Todas las formas en que el nombre puede aparecer escrito (tildes de Mac, espacios, símbolos, paréntesis)
  const formas = [nombre, nombre.normalize("NFC"), nombre.normalize("NFD")]
    .flatMap((n) => [n, encodeURI(n), encodeURIComponent(n), n.replace(/ /g, "%20")])
    .flatMap((n) => [n, n.replace(/&/g, "&amp;"), n.replace(/\(/g, "%28").replace(/\)/g, "%29")])
    .flatMap((n) => [n, n.replace(/([()_*[\]])/g, "\\$1"), n.replace(/([()])/g, "\\$1")]);
  const variantes = [...new Set(formas)].map((n) => `/assets/uploads/${n}`).sort((a, b) => b.length - a.length);
  const usadoEn = textos.filter((t) => {
    const c = fs.readFileSync(t, "utf8");
    return variantes.some((v) => c.includes(v));
  });
  // Las fotos sin usar también salen de GitHub: se anotan en src/_data/fotos.json
  const origen = path.join(CARPETA, nombre);
  const datos = fs.readFileSync(origen);
  const buf = await optimizar(datos, nombre);
  if (buf.length > MAX_BYTES) { console.log(`Se omite ${nombre}: pesa más de 32 MB`); continue; }
  console.log(`Subiendo ${nombre} (${Math.round(buf.length / 1024)} KB)…`);
  const url = await subir(buf, nombre.replace(/\.avif$/i, ".webp"));
  if (!url) { console.log(`  No se pudo subir ${nombre}; se deja en el repositorio.`); continue; }
  if (!usadoEn.length) registro.push({ archivo: nombre, url, fecha: new Date().toISOString().slice(0, 10) });
  for (const t of usadoEn) {
    let c = fs.readFileSync(t, "utf8");
    for (const v of variantes) c = c.split(v).join(url);
    fs.writeFileSync(t, c);
  }
  fs.rmSync(origen);
  movidas++;
  console.log(`  OK → ${url}`);
}
if (registro.length > largoInicial) fs.writeFileSync(REGISTRO, JSON.stringify(registro, null, 2) + "\n");
console.log(`Imágenes movidas a imgBB: ${movidas}`);
