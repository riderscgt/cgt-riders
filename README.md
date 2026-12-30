# Web CGT Riders (sección estatal) · gratis y editable

Web estática con panel de edición tipo WordPress, **100 % gratuita**:
- **Eleventy**: genera la web (sin base de datos, muy rápida y segura).
- **Sveltia CMS**: panel de edición en `tu-web/admin/` (escribir noticias, subir fotos, cambiar menú, textos y colores).
- **GitHub + GitHub Pages**: alojamiento gratis; cada vez que guardas en el panel, la web se republica sola.
- **Formspree** (gratis, 50 envíos/mes): recibe los formularios de afiliación y contacto.
- **Pagefind**: buscador integrado, sin servicios externos.

## Puesta en marcha (una sola vez, ~20 min)
1. Crea una cuenta en github.com y un repositorio **público** (por ejemplo `cgt-riders`).
2. Sube todo el contenido de esta carpeta al repositorio (botón *Add file → Upload files*).
3. En el repositorio: *Settings → Pages → Source: GitHub Actions*. En 1-2 minutos la web estará en `https://TU_USUARIO.github.io/cgt-riders/`.
4. Edita `src/admin/config.yml` y cambia `TU_USUARIO/TU_REPOSITORIO` por el tuyo. Edita también `url` en `src/_data/site.json` (solo el dominio: `https://TU_USUARIO.github.io`).
5. Crea tu formulario gratis en formspree.io y pega su enlace en *Ajustes → Datos generales → Enlace del formulario*.
6. Crea un token en GitHub: *Settings → Developer settings → Fine-grained tokens* → solo ese repositorio, permiso **Contents: Read and write**.

## Uso diario
1. Entra en `https://TU_USUARIO.github.io/cgt-riders/admin/` y elige iniciar sesión con token.
2. **Noticias → Nueva noticia**: título, categoría, resumen, imagen, texto. Marca *destacada* para ponerla en la portada. *Borrador* la oculta.
3. **Ajustes de la web**: nombre, color, logo, redes, menú, categorías, afiliación y territorios.
4. Al pulsar *Publicar*, la web se actualiza en 1-2 minutos.

## Dominio propio (opcional)
Un dominio .org/.es cuesta unos 10 €/año (único coste posible). En *Settings → Pages* puedes enlazarlo; con dominio propio, quita `PATH_PREFIX` en `.github/workflows/deploy.yml`.

## Notas
- Las entradas marcadas **[EJEMPLO]** son de prueba: bórralas desde el panel.
- Sin analítica ni cookies de seguimiento, por eso no hay banner de cookies. Revisa el texto de `privacidad` con vuestros servicios jurídicos.
- Para probar en local: `npm install` y `npm start`.
- Una categoría nueva: *Ajustes → Categorías* y, si quieres, añádela al menú.

## Fotos: panel → Cloudflare → imgBB
Al elegir una foto en el panel, se reduce en el navegador y se envía al Worker `subir-fotos` de Cloudflare (código en `pasarela/worker.js`). El Worker comprueba que quien sube tiene permiso de escritura en este repositorio y la guarda en imgBB. En GitHub solo queda el enlace.

- La clave de imgBB es el secreto `IMGBB_API_KEY` del Worker: **no se escribe nunca en este repositorio, que es público**. Se cambia en Cloudflare: *Workers & Pages → subir-fotos → Settings*.
- Si cambia el dominio de la web, hay que añadirlo a `ORIGENES` en el Worker.
- Red de seguridad: si alguna foto llega a `src/assets/uploads`, al publicar se pasa a imgBB sola (`scripts/subir-imagenes.mjs`, secreto `IMGBB_KEY` de GitHub).
- Galería: el apartado *Fotos* del panel enseña las fotos de imgBB, dónde se usan y su enlace. imgBB no permite pedir la lista de fotos, así que se saca de las noticias, los borradores y lo subido desde ese navegador. Borrar una foto se hace en imgbb.com.
