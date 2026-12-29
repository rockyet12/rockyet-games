# Kit de banners — Fling Ranch: Ragdoll Beasts

Banners y artes promocionales del juego en la paleta **Neon Vineyard** (negro `#07060a`, morado vino `#6f2149`, verde neón `#8cff3f`, rojo `#ff3355`, blanco lila `#f6f1ff`).

## Archivos publicados (en `assets/games/fling-ranch/`)

| Archivo | Medidas | Uso |
|---|---|---|
| `keyart_v2_16x9.jpg` | 1344×768 | Hero del juego, hub, `og:image` base y card destacada |
| `keyart_v2_9x16.jpg` | 1080×1920 | Póster vertical (card flotante del hub, historias) |
| `thumbnail_v2_a_1920x1080.jpg/.png` | 1920×1080 | Thumbnail principal (YouTube/Roblox): título + chips |
| `thumbnail_v2_b_1920x1080.jpg/.png` | 1920×1080 | Thumbnail alternativo: "Lanza. Colecciona. Entrena." + regalo de fundador |
| `tiktok_cover_v2.png` | 1080×1920 | Portada TikTok/Reels (zona inferior libre para la UI) |
| `banner_square_1080x1080.jpg/.png` | 1080×1080 | Post cuadrado (Instagram feed) |
| `og_1200x630.jpg` | 1200×630 | Preview de enlaces (OG/Twitter) en hub y página del juego |
| `logo_v2.svg` / `favicon_v2.svg` | vectorial | Emblema del juego (criatura ragdoll cream sobre negro con aro verde neón) |
| `icon_v2_emblem_512.png` | 512×512 | Icono principal (Roblox/social) |
| `icon_v2_beast_512.png` | 512×512 | Icono alternativo (crop de la criatura del key art) |

## Cómo se generó el arte base

1. **Imagen de fondo** con Pollinations (keyless) usando el modelo gratuito de `image.pollinations.ai`:

   - Endpoint: `GET https://image.pollinations.ai/prompt/<prompt-urlencoded>?width=1344&height=768&seed=9&nologo=true&enhance=false&model=flux`
   - Prompt (inglés, resumido): *wide 16:9 stylized 3D mobile game key art, a chubby fluffy cream ragdoll creature with long floppy ears flying in a sideways arc, launched from a giant wooden slingshot, glowing neon lime green motion trail, black and burgundy wine night sky, silhouetted wooden ranch fence and red barn, crimson red lanterns, strong neon green rim lighting, deep black shadows, palette strictly black burgundy wine neon lime green crimson red, crisp polished cartoon render, no text, no logo, no watermark*.
   - Límite gratuito: 1 imagen cada 45 s por red. La salida trae un watermark abajo a la derecha que se elimina recortando la franja inferior.

2. **Grading a la paleta** con ImageMagick (matriz de color + saturación) y reencuadre a 16:9 sin watermark:

   ```bash
   magick raw.jpg -color-matrix "0.95 0.08 0.55 0 0.88 0 0.08 0 0.8" -modulate 100,122,100 -strip -quality 92 graded.jpg
   magick graded.jpg -gravity north -crop 1015x542+0+0 +repage \
     -resize 1344x768^ -gravity center -extent 1344x768 -strip -quality 91 keyart_v2_16x9.jpg
   ```

3. **Composición tipográfica** con la plantilla `banner.html` de esta carpeta: usa las fuentes del sitio (Fraunces + Inter vía Google Fonts), los tokens de `assets/css/base.css` y la misma paleta. Se renderiza cada formato con viewport exacto y captura de navegador (`agent-browser` / Chromium):

   | Formato | Query | Viewport |
   |---|---|---|
   | Thumbnail A | `banner.html?f=thumbA` | 1920×1080 |
   | Thumbnail B | `banner.html?f=thumbB` | 1920×1080 |
   | OG | `banner.html?f=og` | 1200×630 |
   | Póster vertical | `banner.html?f=vertical` | 1080×1920 |
   | TikTok cover | `banner.html?f=tiktok` | 1080×1920 |
   | Cuadrado | `banner.html?f=square` | 1080×1080 |

   Servir la carpeta del repo por HTTP y abrir la plantilla:

   ```bash
   python3 -m http.server 8010 --bind 127.0.0.1
   # abrir http://127.0.0.1:8010/docs/banners/banner.html?f=thumbA
   ```

4. **Optimización** con ImageMagick:

   ```bash
   magick render.png -strip -quality 90 thumbnail_v2_a_1920x1080.jpg
   magick render.png -strip -define png:compression-level=9 banner_square_1080x1080.png
   ```

5. **Emblema/iconos**: `logo_v2.svg` y `favicon_v2.svg` son vectores propios; `icon_v2_emblem_512.png` se rasteriza desde el SVG (512×512, fondo `#09060d`) y `icon_v2_beast_512.png` es un crop 430×430 del key art centrado en la criatura.

## Notas de uso

- Textos visibles al jugador siempre en **español**; comentarios, docs y prompts en **español** (el prompt de imagen va en inglés porque el modelo responde mejor).
- Evitar claims de fecha de lanzamiento: todo dice **Próximamente en Roblox** / **Regalo antes del lanzamiento**.
- Si se cambia el arte base, regenerar todos los formatos desde `banner.html` para mantener tipografía y paleta consistentes, y correr `node --test tests/site.test.mjs`.
