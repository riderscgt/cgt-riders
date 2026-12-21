// Servicio intermedio (Cloudflare Worker, gratis) para subir fotos a imgBB
// SIN exponer la clave de imgBB. La clave vive solo como "secreto" en Cloudflare.
//
// Variables que se configuran en Cloudflare (ver worker/LEEME.md):
//   IMGBB_KEY       (secreto)  tu clave de imgBB
//   GITHUB_REPO     riderscgt/cgt-riders
//   ALLOWED_ORIGIN  https://riderscgt.github.io

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB (la página ya reduce las fotos antes)

export default {
  async fetch(request, env) {
    const origen = env.ALLOWED_ORIGIN;
    const cors = {
      "Access-Control-Allow-Origin": origen,
      "Access-Control-Allow-Headers": "Authorization",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
    };
    const responder = (obj, status = 200) =>
      new Response(JSON.stringify(obj), { status, headers: { ...cors, "Content-Type": "application/json" } });

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return responder({ error: "Método no permitido" }, 405);
    if (request.headers.get("Origin") !== origen) return responder({ error: "Origen no permitido" }, 403);

    // Solo puede subir quien tenga permiso de escritura en el repositorio de la web
    const token = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
    if (!token) return responder({ error: "Falta el token" }, 401);
    const gh = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}`, {
      headers: { Authorization: `Bearer ${token}`, "User-Agent": "cgt-riders-subida", Accept: "application/vnd.github+json" },
    });
    if (!gh.ok) return responder({ error: "Token no válido" }, 403);
    const repo = await gh.json();
    if (!repo.permissions || !repo.permissions.push) return responder({ error: "Sin permiso de edición" }, 403);

    let archivo;
    try { archivo = (await request.formData()).get("imagen"); } catch { return responder({ error: "Petición no válida" }, 400); }
    if (!archivo || typeof archivo === "string") return responder({ error: "Falta la imagen" }, 400);
    if (!/^image\//.test(archivo.type)) return responder({ error: "Solo se admiten imágenes" }, 415);
    if (archivo.size > MAX_BYTES) return responder({ error: "La imagen pesa demasiado" }, 413);

    const salida = new FormData();
    salida.append("image", archivo, archivo.name || "foto.jpg");
    const r = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(env.IMGBB_KEY)}`, { method: "POST", body: salida });
    let datos = null;
    try { datos = await r.json(); } catch {}
    if (!r.ok || !datos || !datos.success) return responder({ error: "imgBB rechazó la subida" }, 502);

    return responder({ url: datos.data.url, pagina: datos.data.url_viewer || null });
  },
};
