# Rockyet Games — hub de estudio + Rancho Salvaje

Sitio estático de promoción para el estudio **Rockyet Games** y su primer juego, **Rancho Salvaje: ¡Atrapa y Pelea!** (Roblox, en desarrollo).

**En vivo:** https://rockyet12.github.io/rockyet-games/

## Qué hay en el sitio

| Ruta | Qué es | Objetivo |
|---|---|---|
| `/` | Hub de estudio: hero animado, juego destacado, estantería de títulos, estudio, devlog y comunidad. | Presentar el estudio y empujar al jugador a explorar Rancho Salvaje y seguir los canales sociales. |
| `/games/fling-ranch/` | Landing completa del juego: loop, capturas reales, mundo/islas, rareza, modos, rancho, jefe semanal, Founder Gift, roadmap y FAQ. | Convertir visitas en interesados: jugar cuando salga (CTA configurable) y compartir. |
| `/404.html` | Página de error on-brand. | Devolver al visitante al hub o al juego. |
| `/privacy.html` | Política de privacidad (en español). | Explicar con honestidad que no hay analítica/cookies y qué terceros intervienen (GitHub Pages, Google Fonts, links externos). |
| `/cookies.html` | Política de cookies (en español). | Documentar que el sitio no setea cookies ni storage y por qué no hay banner de consentimiento. |
| `/terms.html` | Términos de uso del sitio promocional. | Cubrir contenido "coming soon", links de terceros, propiedad intelectual y no afiliación con Roblox. |
| `sitemap.xml` / `robots.txt` | SEO técnico para indexación. | Aparecer en búsquedas y previews. |

Todo apunta a un estado **Coming soon** real: los links que todavía no existen quedan vacíos en `assets/js/config.js`. Los CTA sin canal quedan **deshabilitados y sin `href`** (no son links falsos ni tabulables), las filas sociales muestran el chip “Coming soon” sin flecha, y la copy no promete invites ni canales inexistentes.

## Cómo activar los links de promoción (sin tocar HTML)

Editá `assets/js/config.js`:

```js
window.ROCKYET = {
  studio: { name: "Rockyet Games", siteUrl: "https://rockyet12.github.io/rockyet-games/" },
  links: {
    game: "https://www.roblox.com/games/<id>", // aparece "Play on Roblox" y lleva a la experiencia
    group: "https://www.roblox.com/communities/<id>",
    discord: "https://discord.gg/...",
    tiktok: "https://www.tiktok.com/@...",
    instagram: "https://www.instagram.com/...",
    youtube: "https://www.youtube.com/@...",
    waitlist: "", // opcional: Formspree / Google Form / invitación
    email: "",    // opcional: contacto (se usa como mailto)
  },
};
```

- Los botones y filas usan `data-link="game"`, `data-link="discord"`, `data-link="waitlist"`, etc.
- Si el link tiene URL: se activa (href real), abre en pestaña nueva (para `http(s)`) con `rel="noopener noreferrer"` y cambia al texto de `data-ready-label` (por ejemplo “Play on Roblox”).
- `data-link="waitlist"` usa `links.waitlist`; si está vacío cae a `links.email` (mailto) con el texto de `data-email-label`. Si ninguno existe, el CTA queda “Coming soon” deshabilitado.
- Seguridad: `core.js` valida cada URL antes de usarla — solo acepta `https://` para links externos y un email básico para `email` (se prefija `mailto:`). Cualquier otro valor (`javascript:`, `data:`, `http://`, comillas, etc.) se descarta y el elemento queda en “Coming soon”.
- Si está vacío: los CTA de juego/Discord/waitlist quedan deshabilitados (`is-disabled`, `aria-disabled="true"`, `tabindex="-1"`, sin `href`) y las filas sociales muestran el chip **Coming soon** sin flecha. `data-empty-href` + `data-empty-label` se reservan para CTA que sí tienen una página interna real (por ejemplo “See Rancho Salvaje”).
- Waitlist y contacto sólo se muestran si hay canal: `[data-channel-empty]` oculta el aviso “no hay waitlist” cuando `waitlist` o `email` está configurado; `[data-contact]` crea el `mailto:` en el footer y en las páginas legales (y `[data-contact-empty]` / `[data-contact-line]` alternan el texto honesto).
- No hace falta build ni deploy manual: con hacer push a `main`, GitHub Actions corre los tests y publica.

## Estructura

```
.
├── index.html                    # Hub de estudio (GSAP + Lenis)
├── games/fling-ranch/index.html  # Página del juego
├── 404.html                      # Error on-brand (rutas absolutas /rockyet-games/)
├── privacy.html / cookies.html / terms.html  # Páginas legales
├── robots.txt / sitemap.xml
├── assets/
│   ├── css/
│   │   ├── base.css              # Tokens, reset, header, footer, botones, comunidad, toast
│   │   ├── hub.css               # Hero animado, juego destacado, estantería, estudio, devlog
│   │   ├── game.css              # Secciones de la landing del juego
│   │   ├── legal.css             # Layout de las páginas legales
│   │   └── error.css             # Estilos de la 404 (antes inline)
│   ├── js/
│   │   ├── config.js             # Links configurables (window.ROCKYET) — comentarios en español
│   │   ├── boot.js               # Clase .js temprana (externalizada para CSP sin inline scripts)
│   │   ├── core.js               # Links "coming soon", sanitización de URLs, menú, reveal, contadores, compartir
│   │   └── hub.js                # GSAP + ScrollTrigger + Lenis (solo en el hub)
│   ├── vendor/                   # gsap.min.js, ScrollTrigger.min.js, lenis.min.js (vendoreados)
│   ├── brand/                    # Logo/favicon del estudio (SVG)
│   └── games/fling-ranch/        # Key arts, banners sociales, logo, iconos, favicon y capturas del juego
├── docs/banners/                 # Plantilla compositora de banners + guía de prompts/medidas
├── tests/site.test.mjs           # Chequeos offline sin dependencias
├── .github/workflows/deploy.yml  # test → deploy a GitHub Pages
└── README.md
```

## Principios de arquitectura

1. **Estático primero, sin build.** HTML + CSS + JS plano servido directo por GitHub Pages. Cualquier cambio se ve en segundos y no hay cadena de dependencias que romper.
2. **Mejora progresiva.** El contenido es visible por defecto. Las animaciones (GSAP + Lenis) solo se cargan en el hub y se activan si las librerías existen y el usuario no pidió `prefers-reduced-motion`. Si algo falla, el sitio queda perfectamente legible.
3. **Links de promoción como datos.** Toda la conversión (Roblox, Community, Discord, TikTok, Instagram, YouTube) vive en `config.js`. El HTML declara intención con `data-link` y `core.js` resuelve URL / label / estado coming soon. Los botones se activan cambiando una línea; los textos que dicen que el juego no salió se cambian a mano (ver "Publicar en Roblox").
4. **Rutas relativas para subpath.** Todas las rutas internas son relativas, así el sitio funciona igual en `http://localhost:8000/` que en `https://rockyet12.github.io/rockyet-games/`. Las únicas URLs absolutas son las de SEO (`canonical`, `og:image`, sitemap), que deben actualizarse si cambia el dominio.
5. **Diseño compartido con herencia real.** `base.css` define tokens y componentes comunes (header sticky, botones, community rows, footer, toast). `hub.css` y `game.css` solo agregan lo propio de cada página. Un solo lenguaje visual: negro, morado vino, verde neón y rojo; **Russo One** para display e **Inter** para cuerpo.
6. **Animación con librerías reales, vendorizadas.** GSAP 3.15 + ScrollTrigger + Lenis viven en `assets/vendor/`, sin CDN. El hero tiene timeline de entrada con líneas enmascaradas, spotlight que sigue el puntero, parallax por puntero y por scroll, tilt sutil en cards y smooth scroll en desktop.
7. **Promoción integrada, no pegada.** Cada página tiene CTA primario de juego (se vuelve “Play on Roblox” al configurarlo), CTA secundario, bloque de compartir con Web Share API + fallback a portapapeles, social cards OG/Twitter con imagen 16:9, JSON-LD y sitemap.
8. **Accesibilidad y rendimiento.** Skip link, focus visible, alt descriptivo, `width`/`height` en imágenes, `loading="lazy"` fuera del hero, `prefers-reduced-motion` cubierto, sin fuentes de UI externas salvo Google Fonts con fallback del sistema.
9. **Tests sin red y sin dependencias.** `node --test tests/site.test.mjs` valida archivos, assets, anclas, links de config, OG/SEO, JSON-LD, vendors y que no queden placeholders. Solo lee disco: offline, determinístico y rápido.
10. **CI como puerta de calidad.** GitHub Actions corre los tests antes de cada deploy; si fallan, no publica. El deploy usa el flujo oficial de Pages (artifact + `deploy-pages`) y staged solo con los archivos del sitio.

## Seguridad y privacidad en un hosting estático

GitHub Pages no permite cabeceras HTTP propias, así que el hardening vive en el HTML:

- **CSP por `<meta http-equiv="Content-Security-Policy">`** en todas las páginas: `default-src 'self'`; `script-src 'self'` (sin `unsafe-inline` ni `unsafe-eval`); `style-src 'self' https://fonts.googleapis.com` (sin `unsafe-inline`); `font-src https://fonts.gstatic.com`; `img-src 'self' data:` (para el ruido SVG de `base.css`); `connect-src 'self' https://fonts.googleapis.com https://fonts.gstatic.com`; `object-src 'none'`; `frame-src 'none'`; `base-uri 'self'`; `form-action 'none'`.
  - Por eso **no hay scripts inline**: `document.documentElement.classList.add("js")` vive en `assets/js/boot.js` y el JSON-LD (`type="application/ld+json"`) no se ejecuta ni lo bloquea CSP.
  - Tampoco hay `<style>` ni atributos `style="..."` inline: los estilos de la 404 están en `assets/css/error.css` y las bandas de rareza usan clases `.rarity-row--*` en `game.css` (los `style.setProperty` de `core.js`/`hub.js` son CSSOM y sí funcionan bajo CSP).
  - `frame-ancestors`, `X-Frame-Options` y `Permissions-Policy` no se pueden aplicar por meta ni por headers en GitHub Pages; si algún día hay hosting con headers, agregarlos ahí.
  - Nota sobre vendors: GSAP/ScrollTrigger manipulan estilos por CSSOM (`el.style`, `cssText`), permitido bajo CSP. ScrollTrigger además intenta `setAttribute("style", "")` sobre un div temporal de medición: con esta CSP el navegador lo bloquea y puede registrar una violación benigna en consola, pero la limpieza sigue con `removeAttribute("style")` y las animaciones funcionan. Se prefirió no parchear el vendor; si molesta el ruido, se puede exceptuar con `style-src-attr 'unsafe-inline'` (no recomendado) o esperar una versión de ScrollTrigger que no use ese atributo.
  - Verificación hecha en este repo: `node --test` (offline) + serve estático con `curl` bajo `/rockyet-games/` + chequeo unitario del sanitizador de `core.js`. No había navegador headless disponible en el entorno para inspeccionar violaciones CSP en runtime; conviene una pasada manual en DevTools → Console/Network al desplegar.
  - Si se configura un formulario propio (waitlist embebida) o una fuente/estilo extra, hay que ampliar la CSP en el mismo cambio.
- **`<meta name="referrer" content="strict-origin-when-cross-origin">`** en todas las páginas.
- **Links externos**: `core.js` agrega `target="_blank"` + `rel="noopener noreferrer"` a las URLs configuradas y refuerza `rel` en cualquier `a[target="_blank"]` (incluidos los links de las páginas legales).
- **Sanitización de config**: solo `https://` y emails válidos; valores raros caen a “Coming soon”. No se usa `innerHTML`/`insertAdjacentHTML`/`eval` en ningún JS del sitio.
- **Cookies/consentimiento**: el sitio no usa cookies, `localStorage`, `sessionStorage` ni analítica, así que no hay banner; está documentado en `cookies.html` y `privacy.html`. Si se agrega analítica real, hay que sumar consentimiento condicionado y actualizar ambas páginas + tests.
- **404**: se sirve para cualquier ruta inexistente (incluidas rutas profundas), por eso sus assets y links usan el base path absoluto `/rockyet-games/`.
- **Recursos externos**: solo Google Fonts (con fallback del sistema) y los links de salida configurados en `config.js`. Los vendors de animación son locales.

## Correr localmente

```bash
# En la raíz del repo
python3 -m http.server 8000
# abrir http://127.0.0.1:8000/
```

> Las animaciones se pueden desactivar desde DevTools → Rendering → `prefers-reduced-motion: reduce`; el sitio debe quedar completamente usable.

## Tests

```bash
node --test tests/site.test.mjs
```

Sin `npm install`, sin red, sin escritura a disco.

## Deploy

Cada push a `main` dispara `.github/workflows/deploy.yml`:

1. `test` corre el chequeo de integridad con Node 22.
2. `deploy` prepara `_site/` con `index.html`, `404.html`, `privacy.html`, `cookies.html`, `terms.html`, `robots.txt`, `sitemap.xml`, `assets/` y `games/`, y publica en GitHub Pages.

Para activar Pages en un repo nuevo: Settings → Pages → Source: **GitHub Actions** (o `gh api repos/<owner>/<repo>/pages -X POST -f build_type=workflow`).

## Qué actualizar cuando el juego avance

- **Publicar en Roblox** → llenar `links.game` en `config.js`; los CTA cambian solos a “Jugar en Roblox”. En el mismo commit, corregir a mano los textos que dicen que todavía no se puede jugar: `grep -rniE "próximamente|todavía no|no está publicado|cuando abra" *.html games`.
- **Abrir redes/community** → llenar los links en `config.js`; las filas dejan de mostrar “Coming soon”.
- **Agregar un juego nuevo** → sumar una card en la estantería de `index.html` (`.game-card`), su carpeta en `games/<slug>/index.html`, el link en `sitemap.xml` y una entrada en `tests/site.test.mjs` si querés validarlo.
- **Activar el email de contacto o una waitlist** → llenar `links.email` / `links.waitlist` en `config.js` (https o email válido). Los CTA de waitlist, el footer y las páginas legales se actualizan solos (mailto dinámico, textos honestos que se ocultan). Si la waitlist es un formulario embebido (no solo link), actualizar la CSP (`form-action`/`frame-src`) y la política de privacidad.
- **Agregar analítica o cookies** → primero consentimiento condicionado (banner), actualizar `privacy.html` + `cookies.html` y los tests de `site.test.mjs` que hoy detectan cualquier tag de tracking no declarado.
- **Cambiar de hosting** → si el nuevo hosting permite headers HTTP, mover la CSP a headers reales (agregando `frame-ancestors`/`X-Frame-Options`) y revisar el base path de la 404.
- **Cambiar el dominio** → actualizar `canonical`, `og:url`, `og:image`, `twitter:image`, `siteUrl`, `robots.txt` y `sitemap.xml`.
- **Cambiar nombre del estudio** → `config.js`, header/footer de ambas páginas, `assets/brand/` y metadatos.

## Estado

Sitio en construcción activa junto al juego. Rancho Salvaje sigue en desarrollo sin publicar; el contenido de la página refleja el build interno actual (52 especies, 6 bandas de rareza, PvP por turnos, torre de parkour, trading seguro, 8 jefes semanales rotativos y Lobby expandido).
