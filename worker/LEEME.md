# Subida de fotos a imgBB sin exponer tu clave

La clave de imgBB **no puede ir en la web** (el código es público). Por eso las fotos pasan por
un pequeño servicio gratuito de Cloudflare (un "Worker") que guarda la clave en secreto y solo
deja subir a quien tenga permiso de edición en el repositorio.

## Montarlo (una sola vez, ~10 min)
1. Crea una cuenta gratis en **dash.cloudflare.com** (no pide tarjeta para Workers).
2. Menú **Workers y Pages → Crear → Crear Worker**. Nómbralo `subida-fotos` y pulsa **Implementar**.
3. Pulsa **Editar código**, borra lo que hay, pega TODO el contenido de `imgbb-proxy.js` y pulsa **Implementar**.
4. Ve a **Configuración → Variables y secretos → Agregar** y crea tres:
   - `IMGBB_KEY`  (tipo **Secreto**): tu clave NUEVA de imgBB.
   - `GITHUB_REPO` (tipo Texto): `riderscgt/cgt-riders`
   - `ALLOWED_ORIGIN` (tipo Texto): `https://riderscgt.github.io`
   Pulsa **Implementar** otra vez.
5. Copia la dirección del Worker (algo como `https://subida-fotos.TU-CUENTA.workers.dev`).
6. En el panel: **Ajustes de la web → Datos generales → Dirección del servicio de subida de fotos** → pégala y publica.

## Usarlo
1. Abre `https://riderscgt.github.io/cgt-riders/subir/`, elige la foto y copia el enlace.
2. En la noticia, pega el enlace en **Imagen externa**.

Importante: crea una clave nueva en imgBB; la anterior se compartió en un chat.
