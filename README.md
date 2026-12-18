# Rockyet Games — hub de estudio + Fling Ranch

Sitio estático de promoción para el estudio **Rockyet Games** y su primer juego, **Fling Ranch: Ragdoll Beasts** (Roblox, en desarrollo).

**En vivo:** https://rockyet12.github.io/rockyet-games/

## Qué hay en el sitio

| Ruta | Qué es | Objetivo |
|---|---|---|
| `/` | Hub de estudio: hero animado, juego destacado, estantería de títulos, estudio, devlog y comunidad. | Presentar el estudio y empujar al jugador a explorar Fling Ranch y seguir los canales sociales. |
| `/games/fling-ranch/` | Landing completa del juego: loop, capturas reales, mundo/islas, rareza, modos, rancho, jefe semanal, Founder Gift, roadmap y FAQ. | Convertir visitas en interesados: jugar cuando salga (CTA configurable) y compartir. |
| `/404.html` | Página de error on-brand. | Devolver al visitante al hub o al juego. |
| `sitemap.xml` / `robots.txt` | SEO técnico para indexación. | Aparecer en búsquedas y previews. |

Todo apunta a un estado **Coming soon** real: los links que todavía no existen quedan vacíos en `assets/js/config.js` y la interfaz muestra el badge “Coming soon” sin romper la navegación.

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

- Los botones y filas usan `data-link="game"`, `data-link="discord"`, etc.
- Si el link tiene URL: se activa, abre en pestaña nueva (para `http(s)`) y cambia al texto de `data-ready-label` (por ejemplo “Play on Roblox”).
- Si está vacío: usa `data-empty-href` + `data-empty-label` para seguir funcionando como ancla o ir a Community; las filas sociales quedan deshabilitadas con el chip **Coming soon**.
- No hace falta build ni deploy manual: con hacer push a `main`, GitHub Actions corre los tests y publica.

## Estructura

```
.
├── index.html                    # Hub de estudio (GSAP + Lenis)
├── games/fling-ranch/index.html  # Página del juego
├── 404.html
├── robots.txt / sitemap.xml
├── assets/
│   ├── css/
│   │   ├── base.css              # Tokens, reset, header, footer, botones, comunidad, toast
│   │   ├── hub.css               # Hero animado, juego destacado, estantería, estudio, devlog
│   │   └── game.css              # Secciones de la landing del juego
│   ├── js/
│   │   ├── config.js             # Links configurables (window.ROCKYET) — comentarios en español
│   │   ├── core.js               # Links "coming soon", menú, reveal, contadores, compartir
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
3. **Links de promoción como datos.** Toda la conversión (Roblox, Community, Discord, TikTok, Instagram, YouTube) vive en `config.js`. El HTML declara intención con `data-link` y `core.js` resuelve URL / label / estado coming soon. Publicar el juego es cambiar una línea.
4. **Rutas relativas para subpath.** Todas las rutas internas son relativas, así el sitio funciona igual en `http://localhost:8000/` que en `https://rockyet12.github.io/rockyet-games/`. Las únicas URLs absolutas son las de SEO (`canonical`, `og:image`, sitemap), que deben actualizarse si cambia el dominio.
5. **Diseño compartido con herencia real.** `base.css` define tokens y componentes comunes (header sticky, botones, community rows, footer, toast). `hub.css` y `game.css` solo agregan lo propio de cada página. Un solo lenguaje visual: negro, morado vino, verde neón y rojo; **Fraunces** para display e **Inter** para cuerpo.
6. **Animación con librerías reales, vendorizadas.** GSAP 3.15 + ScrollTrigger + Lenis viven en `assets/vendor/`, sin CDN. El hero tiene timeline de entrada con líneas enmascaradas, spotlight que sigue el puntero, parallax por puntero y por scroll, tilt sutil en cards y smooth scroll en desktop.
7. **Promoción integrada, no pegada.** Cada página tiene CTA primario de juego (se vuelve “Play on Roblox” al configurarlo), CTA secundario, bloque de compartir con Web Share API + fallback a portapapeles, social cards OG/Twitter con imagen 16:9, JSON-LD y sitemap.
8. **Accesibilidad y rendimiento.** Skip link, focus visible, alt descriptivo, `width`/`height` en imágenes, `loading="lazy"` fuera del hero, `prefers-reduced-motion` cubierto, sin fuentes de UI externas salvo Google Fonts con fallback del sistema.
9. **Tests sin red y sin dependencias.** `node --test tests/site.test.mjs` valida archivos, assets, anclas, links de config, OG/SEO, JSON-LD, vendors y que no queden placeholders. Solo lee disco: offline, determinístico y rápido.
10. **CI como puerta de calidad.** GitHub Actions corre los tests antes de cada deploy; si fallan, no publica. El deploy usa el flujo oficial de Pages (artifact + `deploy-pages`) y staged solo con los archivos del sitio.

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
2. `deploy` prepara `_site/` con `index.html`, `404.html`, `robots.txt`, `sitemap.xml`, `assets/` y `games/`, y publica en GitHub Pages.

Para activar Pages en un repo nuevo: Settings → Pages → Source: **GitHub Actions** (o `gh api repos/<owner>/<repo>/pages -X POST -f build_type=workflow`).

## Qué actualizar cuando el juego avance

- **Publicar en Roblox** → llenar `links.game` en `config.js`; los CTA cambian solos a “Play on Roblox”.
- **Abrir redes/community** → llenar los links en `config.js`; las filas dejan de mostrar “Coming soon”.
- **Agregar un juego nuevo** → sumar una card en la estantería de `index.html` (`.game-card`), su carpeta en `games/<slug>/index.html`, el link en `sitemap.xml` y una entrada en `tests/site.test.mjs` si querés validarlo.
- **Cambiar el dominio** → actualizar `canonical`, `og:url`, `og:image`, `twitter:image`, `siteUrl`, `robots.txt` y `sitemap.xml`.
- **Cambiar nombre del estudio** → `config.js`, header/footer de ambas páginas, `assets/brand/` y metadatos.

## Estado

Sitio en construcción activa junto al juego. Fling Ranch sigue en desarrollo sin publicar; el contenido de la página refleja el build interno actual (52 especies, 6 bandas de rareza, PvP de 4 rondas, Coin Parkour, trading seguro, 8 jefes semanales rotativos y Lobby expandido).
