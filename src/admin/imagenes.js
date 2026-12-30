// Campo de imagen del panel: sube a imgBB a través de la pasarela de Cloudflare.
(function () {
  const PASARELA = "https://subir-fotos.cgtriders1936.workers.dev";

  const token = () => { try { return JSON.parse(localStorage.getItem("sveltia-cms.user")).token || ""; } catch (e) { return ""; } };
  const nombre = n => (n || "imagen").replace(/\.\w+$/, "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "imagen";

  async function reduce(file) {
    if (file.type === "image/gif") return new File([file], nombre(file.name) + ".gif", { type: file.type });
    if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) throw new Error("La imagen tiene que ser JPG, PNG, WebP, AVIF o GIF.");
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, 1920 / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.type === "image/webp") return new File([file], nombre(file.name) + ".webp", { type: file.type });
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const b = await new Promise(ok => c.toBlob(ok, "image/webp", 0.86));
    if (!b) throw new Error("No se ha podido leer la imagen.");
    return new File([b], nombre(file.name) + (b.type === "image/webp" ? ".webp" : ".png"), { type: b.type });
  }
  // No se da por buena una foto hasta verla cargar desde imgBB: así nunca se guarda un enlace roto.
  async function comprueba(url) {
    for (let n = 0; n < 4; n++) {
      const bien = await new Promise(ok => {
        const i = new Image(), t = setTimeout(() => ok(false), 15000);
        i.onload = () => { clearTimeout(t); ok(i.naturalWidth > 0); };
        i.onerror = () => { clearTimeout(t); ok(false); };
        i.src = url + (n ? "?" + n : "");
      });
      if (bien) return;
      await new Promise(ok => setTimeout(ok, 1500 * (n + 1)));
    }
    throw new Error("La foto se ha subido, pero imgBB todavía no la muestra. Inténtalo de nuevo.");
  }
  async function sube(file) {
    if (!token()) throw new Error("Vuelve a iniciar sesión en el panel para subir imágenes.");
    const f = new FormData();
    f.append("imagen", await reduce(file));
    const r = await fetch(PASARELA, { method: "POST", headers: { Authorization: "Bearer " + token() }, body: f })
      .catch(() => { throw new Error("No hay conexión con la pasarela de imágenes."); });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !/^https:\/\//.test(j.url || "")) throw new Error(j.error || "No se ha podido subir la imagen.");
    await comprueba(j.url);
    apunta(j.url);
    return j.url;
  }
  // Fotos ya subidas. imgBB no deja pedir la lista, así que sale de la web (/admin/fotos.json), los borradores y lo subido desde este navegador.
  const SUBIDAS = "fotos-cgt.subidas";
  const subidas = () => { try { return JSON.parse(localStorage.getItem(SUBIDAS)) || []; } catch (e) { return []; } };
  const apunta = url => { try { localStorage.setItem(SUBIDAS, JSON.stringify([{ url, fecha: new Date().toISOString().slice(0, 10) }, ...subidas().filter(f => f.url !== url)].slice(0, 300))); } catch (e) { } };
  const REPO = "https://api.github.com/repos/riderscgt/cgt-riders/contents/src/noticias";
  // Borradores y lo guardado hace un momento: lo que está en GitHub y la web todavía no enseña.
  async function sinPublicar(publicadas) {
    if (!token()) return [];
    const pide = async u => { const r = await fetch(u, { cache: "no-store", headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token() } }); if (!r.ok) throw new Error("GitHub " + r.status); return r.json(); };
    const faltan = (await pide(REPO)).filter(a => /\.md$/.test(a.name) && !publicadas.includes(a.name.normalize("NFC")));
    const salen = await Promise.all(faltan.map(async a => {
      const t = new TextDecoder().decode(Uint8Array.from(atob((await pide(a.git_url)).content.replace(/\s/g, "")), c => c.charCodeAt(0)));
      const dato = c => ((t.match(new RegExp("^" + c + ":[ \\t]*(.*)$", "m")) || [])[1] || "").trim().replace(/^(["'])(.*)\1$/, "$2");
      return [...new Set(t.match(/https:\/\/i\.ibb\.co\/[^\s)"'<>]+/g) || [])].map(url => ({ url, fecha: dato("date").slice(0, 10), donde: (dato("title") || a.name) + (dato("borrador") === "true" ? " (borrador)" : "") }));
    }));
    return salen.flat();
  }
  async function todas() {
    const web = await fetch("fotos.json?" + Date.now(), { cache: "no-store" }).then(r => { if (!r.ok) throw 0; return r.json(); });
    const m = new Map();
    for (const f of [...subidas(), ...await sinPublicar(web.publicadas).catch(() => []), ...web.fotos]) {
      if (!/^(https:\/\/|\/assets\/)/.test(f.url || "")) continue;
      const a = m.get(f.url) || { url: f.url, fecha: "", donde: [] };
      if (f.donde && !a.donde.includes(f.donde)) a.donde.push(f.donde);
      if ((f.fecha || "") > a.fecha) a.fecha = f.fecha;
      m.set(f.url, a);
    }
    return [...m.values()].sort((a, b) => b.fecha.localeCompare(a.fecha));
  }
  window.IMAGENES = { sube, token, todas };
  if (!window.CMS) return;

  const { useState, useEffect, useRef, useImperativeHandle, forwardRef } = CMS.React, h = CMS.React.createElement;
  const boton = { padding: "7px 14px", border: "1px solid #aaa", borderRadius: 4, background: "#fff", color: "#222", cursor: "pointer", font: "inherit", marginRight: 8 };
  const estilo = document.createElement("style");
  estilo.textContent = `.fotos{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;margin:0;padding:0;list-style:none}.fotos li{display:flex;flex-direction:column;border:1px solid color-mix(in srgb,currentColor 20%,transparent);border-radius:4px;overflow:hidden;font-size:13px;line-height:1.35}
.fotos img{display:block;width:100%;aspect-ratio:3/2;object-fit:contain;background:#d9d9d9}.fotos button{display:block;width:100%;margin:0;padding:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer;text-align:left}.fotos button:focus-visible{outline:3px solid #e30613;outline-offset:-3px}
.fotos span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;margin:7px 9px}.fotos .fotos-copia{margin-top:auto;padding:8px 9px;border-top:1px solid color-mix(in srgb,currentColor 15%,transparent);font-weight:500}.fotos button:hover{background:color-mix(in srgb,currentColor 8%,transparent)}
.fotos-busca{box-sizing:border-box;width:100%;max-width:420px;margin:0 0 12px;padding:9px 10px;font:inherit;color:inherit;background:transparent;border:1px solid color-mix(in srgb,currentColor 35%,transparent);border-radius:4px}.fotos-elige{margin-top:14px}.fotos-elige .fotos{max-height:420px;overflow:auto}`;
  document.head.append(estilo);
  const llano = t => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  // Con «elige», cada foto es un botón que la pone en el campo; sin él, cada una lleva su botón para copiar el enlace.
  function Rejilla({ elige, vuelta }) {
    const [fotos, pon] = useState(null), [mal, ponMal] = useState(false), [q, busca] = useState(""), [copiada, ponCopiada] = useState("");
    useEffect(() => { let vivo = true; todas().then(f => vivo && (ponMal(false), pon(f)), () => vivo && ponMal(true)); return () => { vivo = false; }; }, [vuelta]);
    if (mal) return h("p", { role: "alert" }, "No se han podido cargar las fotos. Recarga la página para intentarlo otra vez.");
    if (!fotos) return h("p", { role: "status" }, "Cargando las fotos…");
    const ver = fotos.filter(f => { const t = llano(f.donde.join(" ") + " " + f.url); return llano(q).split(/\s+/).every(p => t.includes(p)); });
    const copia = async u => { try { await navigator.clipboard.writeText(new URL(u, location.origin).href); ponCopiada(u); } catch (e) { prompt("Copia el enlace:", new URL(u, location.origin).href); } };
    return h("div", null,
      h("input", { className: "fotos-busca", type: "search", placeholder: "Buscar por el titular donde sale", "aria-label": "Buscar fotos", value: q, onChange: e => busca(e.target.value), onKeyDown: e => { if (e.key === "Enter") e.preventDefault(); } }),
      ver.length ? h("ul", { className: "fotos" }, ver.map(f => {
        const donde = f.donde.length ? f.donde.join(" · ") : "Sin usar todavía", foto = h("img", { src: f.url, alt: "", loading: "lazy" }), pie = h("span", { title: donde }, donde);
        return h("li", { key: f.url }, elige ? h("button", { type: "button", "aria-label": "Usar la foto de: " + donde, onClick: () => elige(f.url) }, foto, pie)
          : [h("a", { key: "a", href: f.url, target: "_blank", rel: "noopener", "aria-label": "Ver la foto de: " + donde }, foto), h("span", { key: "b", title: donde }, donde), h("button", { key: "c", type: "button", className: "fotos-copia", onClick: () => copia(f.url) }, copiada === f.url ? "Enlace copiado" : "Copiar enlace")]);
      })) : h("p", null, q ? "Ninguna foto coincide con la búsqueda." : "Todavía no hay fotos."));
  }
  IMAGENES.Rejilla = Rejilla;
  const Control = forwardRef(function (p, ref) {
    const [estado, pon] = useState(""), [mal, ponMal] = useState(false), [encima, ponEncima] = useState(false), [abre, ponAbre] = useState(false), entrada = useRef(null), ocupado = useRef(false);
    useImperativeHandle(ref, () => ({ isValid: () => ocupado.current ? { error: { message: "Espera a que termine de subirse la imagen." } } : true }));
    const elige = async file => {
      if (!file || ocupado.current) return;
      ocupado.current = true; ponMal(false); pon("Subiendo la imagen a imgBB…");
      try { p.onChange(await sube(file)); pon("Imagen subida."); }
      catch (e) { ponMal(true); pon(e.message); }
      finally { ocupado.current = false; if (entrada.current) entrada.current.value = ""; }
    };
    return h("div", {
      onDragOver: e => { e.preventDefault(); ponEncima(true); }, onDragLeave: () => ponEncima(false),
      onDrop: e => { e.preventDefault(); ponEncima(false); elige(e.dataTransfer.files[0]); },
      style: { border: "2px dashed " + (encima ? "#e30613" : "#b5b5b5"), borderRadius: 4, padding: 14 }
    },
    p.value ? h("img", { src: p.value, alt: "Imagen actual", style: { display: "block", maxWidth: "100%", maxHeight: 220, marginBottom: 12 } }) : null,
    h("input", { ref: entrada, id: p.forID, type: "file", accept: "image/jpeg,image/png,image/webp,image/avif,image/gif", style: { display: "none" }, onChange: e => elige(e.target.files[0]) }),
    h("button", { type: "button", style: boton, onClick: () => entrada.current.click() }, p.value ? "Cambiar imagen" : "Subir imagen"),
    p.value ? h("button", { type: "button", style: boton, onClick: () => { p.onChange(""); pon(""); } }, "Quitar") : null,
    h("button", { type: "button", style: boton, "aria-expanded": abre, onClick: () => ponAbre(!abre) }, abre ? "Cerrar las ya subidas" : "Elegir una ya subida"),
    p.value ? null : h("span", null, "o arrástrala aquí"),
    abre ? h("div", { className: "fotos-elige" }, h(Rejilla, { elige: u => { p.onChange(u); ponAbre(false); ponMal(false); pon("Foto elegida."); } })) : null,
    h("div", { role: "status", style: { marginTop: estado ? 10 : 0, color: mal ? "#c1121f" : "inherit" } }, estado));
  });
  const Vista = p => p.value ? h("img", { src: p.value, alt: "", style: { maxWidth: "100%" } }) : null;
  CMS.registerFieldType("imgbb", Control, Vista);

  const cod = t => (t || "").trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  CMS.registerEditorComponent({
    id: "foto", label: "Foto", icon: "image", trigger: "button",
    fields: [{ name: "imagen", label: "Foto", widget: "imgbb" }, { name: "alt", label: "Descripción de la foto", widget: "string", required: false }],
    pattern: /^!\[(?<alt>[^\]]*)\]\((?<imagen>[^)\s]+)\)$/m,
    toBlock: p => `![${(p.alt || "").replace(/[[\]]/g, "")}](${p.imagen || ""})`,
    htmlSelector: "figure.foto-texto",
    fromBlockHTML: e => { const i = e.querySelector("img"); return i ? { imagen: i.getAttribute("src") || "", alt: i.getAttribute("alt") || "" } : undefined; },
    toBlockHTML: p => `<figure class="foto-texto"><img src="${cod(p.imagen)}" alt="${cod(p.alt)}" loading="lazy"></figure>`,
    toPreview: p => p.imagen ? h("img", { src: p.imagen, alt: p.alt || "", style: { maxWidth: "100%" } }) : ""
  });

  // Galería: todas las fotos subidas a imgBB, con su enlace y dónde se usan.
  function Fotos() {
    const [estado, pon] = useState(null), [ocupado, ocupa] = useState(false), [vuelta, da] = useState(0), entrada = useRef(null);
    const sube = async lista => {
      const a = [...lista]; if (!a.length || ocupado) return;
      ocupa(true);
      let hechas = 0; const fallos = [];
      for (const f of a) { pon(["", `Subiendo ${hechas + fallos.length + 1} de ${a.length}…`]); try { await IMAGENES.sube(f); hechas++; } catch (e) { fallos.push(f.name + ": " + e.message); } }
      pon(fallos.length ? ["mal", "No se ha podido subir " + fallos.join(" · ")] : ["bien", hechas === 1 ? "Foto subida." : hechas + " fotos subidas."]);
      if (entrada.current) entrada.current.value = "";
      ocupa(false); da(v => v + 1);
    };
    return h("div", { className: "pag-fotos", onDragOver: e => e.preventDefault(), onDrop: e => { e.preventDefault(); sube(e.dataTransfer.files); } },
      h("input", { ref: entrada, type: "file", multiple: true, accept: "image/jpeg,image/png,image/webp,image/avif,image/gif", hidden: true, onChange: e => sube(e.target.files) }),
      h("div", { className: "fotos-barra" }, h("button", { type: "button", style: { ...boton, background: "#e30613", borderColor: "#e30613", color: "#fff" }, disabled: ocupado, onClick: () => entrada.current.click() }, "Subir fotos")),
      estado ? h("p", { className: "fotos-aviso " + estado[0], role: estado[0] === "mal" ? "alert" : "status" }, estado[1]) : null,
      h(IMAGENES.Rejilla, { vuelta }));
  }
  CMS.registerCustomPage({ id: "fotos", label: "Fotos", icon: "photo_library", component: Fotos });

  // El apartado de serie «Recursos» guarda en GitHub: se esconde y su dirección lleva a «Fotos».
  estilo.textContent += `.pag-fotos{box-sizing:border-box;width:100%;max-width:1180px;margin:0 auto;padding:24px;font-size:14px;line-height:1.5}.fotos-barra{margin:0 0 14px}.fotos-aviso{margin:0 0 14px;padding:10px 12px;border-left:4px solid #888;background:color-mix(in srgb,currentColor 7%,transparent);overflow-wrap:anywhere}.fotos-aviso.mal{border-color:#e30613}.fotos-aviso.bien{border-color:#1a7f37}
button[role="radio"][aria-keyshortcuts="Alt+2"]:is([aria-label="Recursos"],[aria-label="Assets"]),[role="menu"]:is([aria-label="Crear una entrada o recurso"],[aria-label="Create Entry or Assets"])>:is([role="separator"],[role="separator"]~*){display:none!important}`;
  const sinRecursos = () => { if (/^#\/assets/.test(location.hash)) location.replace("#/pages/fotos"); };
  addEventListener("hashchange", sinRecursos); sinRecursos();
})();
