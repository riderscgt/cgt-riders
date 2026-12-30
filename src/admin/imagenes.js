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
    return j.url;
  }
  window.IMAGENES = { sube, token };
  if (!window.CMS) return;

  const { useState, useRef, useImperativeHandle, forwardRef } = CMS.React, h = CMS.React.createElement;
  const boton = { padding: "7px 14px", border: "1px solid #aaa", borderRadius: 4, background: "#fff", color: "#222", cursor: "pointer", font: "inherit", marginRight: 8 };
  const Control = forwardRef(function (p, ref) {
    const [estado, pon] = useState(""), [mal, ponMal] = useState(false), [encima, ponEncima] = useState(false), entrada = useRef(null), ocupado = useRef(false);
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
    p.value ? null : h("span", null, "o arrástrala aquí"),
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

})();
