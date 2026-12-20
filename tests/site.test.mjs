// Chequeo de integridad del sitio estático (sin dependencias, offline y read-only).
// Verifica archivos, assets, anclas internas, config y atributos básicos de a11y/SEO.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";
import { dirname, resolve, relative } from "node:path";
import vm from "node:vm";

const ROOT = resolve(import.meta.dirname, "..");
const PAGES = [
  "index.html",
  "games/fling-ranch/index.html",
  "404.html",
  "privacy.html",
  "cookies.html",
  "terms.html",
];
const NON_PAGE_LINKS = /^(https?:|mailto:|tel:|#|data:)/i;
// Base path de GitHub Pages: la 404 se sirve en cualquier profundidad y usa
// rutas absolutas del sitio (/rockyet-games/...).
const SITE_BASE = "/rockyet-games/";

const read = (file) => readFileSync(resolve(ROOT, file), "utf8");

const htmlFiles = PAGES.filter((page) => existsSync(resolve(ROOT, page)));

const extractAttrs = (html, attr) => {
  const values = [];
  const re = new RegExp(`${attr}\\s*=\\s*"([^"]*)"`, "gi");
  let match;
  while ((match = re.exec(html))) values.push(match[1]);
  return values;
};

const getIdSet = (html) => new Set(extractAttrs(html, "id"));

test("las páginas principales existen y no están vacías", () => {
  for (const page of PAGES) {
    assert.ok(existsSync(resolve(ROOT, page)), `falta ${page}`);
    assert.ok(read(page).trim().length > 500, `${page} parece vacía`);
  }
});

test("todos los assets locales referenciados existen", () => {
  for (const page of htmlFiles) {
    const html = read(page);
    const baseDir = dirname(resolve(ROOT, page));
    const refs = [
      ...extractAttrs(html, "src"),
      ...extractAttrs(html, "href"),
    ].filter((ref) => ref && !NON_PAGE_LINKS.test(ref));

    for (const ref of refs) {
      const clean = ref.split(/[?#]/)[0];
      if (!clean || clean.endsWith("/")) continue;
      const target = clean.startsWith(SITE_BASE)
        ? resolve(ROOT, clean.slice(SITE_BASE.length))
        : resolve(baseDir, clean);
      assert.ok(existsSync(target), `${page}: falta el asset ${ref}`);
      assert.ok(statSync(target).size > 0, `${page}: asset vacío ${ref}`);
    }
  }
});

test("todas las anclas internas apuntan a un id existente", () => {
  for (const page of htmlFiles) {
    const html = read(page);
    const ids = getIdSet(html);
    const hrefs = extractAttrs(html, "href").filter((href) => href.startsWith("#") && href.length > 1);
    for (const href of hrefs) {
      const id = decodeURIComponent(href.slice(1));
      assert.ok(ids.has(id), `${page}: el ancla ${href} no tiene destino`);
    }
  }
});

test("los enlaces de navegación entre páginas existen", () => {
  const hub = read("index.html");
  assert.match(hub, /href="games\/fling-ranch\/"/, "hub sin link al juego");
  const game = read("games/fling-ranch/index.html");
  assert.match(game, /href="\.\.\/\.\.\/"/, "juego sin link al hub");
  for (const page of ["privacy.html", "cookies.html", "terms.html"]) {
    const html = read(page);
    assert.match(html, /href="index\.html"/, `${page}: sin link al hub`);
    assert.match(html, /href="games\/fling-ranch\/"/, `${page}: sin link al juego`);
  }
});

test("el footer de todas las páginas enlaza a las páginas legales", () => {
  for (const page of PAGES) {
    const html = read(page);
    const footerIndex = html.indexOf("<footer");
    assert.ok(footerIndex > 0, `${page}: sin footer`);
    const footer = html.slice(footerIndex);
    for (const target of ["privacy.html", "cookies.html", "terms.html"]) {
      assert.match(
        footer,
        new RegExp(`href="[^"]*${target.replace(".", "\\.")}"`),
        `${page}: el footer no enlaza a ${target}`
      );
    }
  }
});

test("las imágenes tienen alt, dimensiones o carga diferida razonable", () => {
  for (const page of htmlFiles) {
    const html = read(page);
    const imgs = html.match(/<img\b[^>]*>/gi) || [];
    for (const img of imgs) {
      assert.match(img, /\balt\s*=\s*"/i, `${page}: <img> sin alt: ${img.slice(0, 80)}`);
      assert.match(img, /\bwidth\s*=\s*"\d+"/i, `${page}: <img> sin width: ${img.slice(0, 80)}`);
      assert.match(img, /\bheight\s*=\s*"\d+"/i, `${page}: <img> sin height: ${img.slice(0, 80)}`);
    }
  }
});

test("config.js expone window.ROCKYET.links con las claves esperadas", () => {
  const sandbox = { window: {} };
  vm.runInNewContext(read("assets/js/config.js"), sandbox);
  const rockyet = sandbox.window.ROCKYET;
  assert.ok(rockyet, "no se definió window.ROCKYET");
  assert.ok(rockyet.studio && typeof rockyet.studio.name === "string");
  for (const key of ["game", "group", "discord", "tiktok", "instagram", "youtube", "waitlist", "email"]) {
    assert.ok(key in rockyet.links, `falta links.${key}`);
    assert.equal(typeof rockyet.links[key], "string", `links.${key} debe ser string`);
  }
});

test("todos los data-link usados existen en la config", () => {
  const sandbox = { window: {} };
  vm.runInNewContext(read("assets/js/config.js"), sandbox);
  const links = sandbox.window.ROCKYET.links;
  const used = new Set();
  for (const page of htmlFiles) {
    for (const value of read(page).match(/\bdata-link="([^"]+)"/g) || []) {
      const key = value.match(/data-link="([^"]+)"/)[1];
      used.add(key);
    }
  }
  for (const key of used) {
    assert.ok(key in links, `data-link="${key}" no existe en window.ROCKYET.links`);
  }
});

test("vendors de animación presentes y referenciados solo en el hub", () => {
  for (const file of ["assets/vendor/gsap.min.js", "assets/vendor/ScrollTrigger.min.js", "assets/vendor/lenis.min.js"]) {
    assert.ok(existsSync(resolve(ROOT, file)), `falta ${file}`);
    assert.ok(statSync(resolve(ROOT, file)).size > 10_000, `${file} parece corrupto`);
  }
  const hub = read("index.html");
  assert.match(hub, /assets\/vendor\/gsap\.min\.js/);
  assert.match(hub, /assets\/js\/hub\.js/);
});

test("SEO y social cards presentes en las dos páginas principales", () => {
  for (const page of ["index.html", "games/fling-ranch/index.html"]) {
    const html = read(page);
    assert.match(html, /<title>[^<]+<\/title>/, `${page}: sin title`);
    assert.match(html, /name="description" content="[^"]{40,}"/, `${page}: sin description`);
    assert.match(html, /property="og:title"/, `${page}: sin og:title`);
    assert.match(html, /property="og:image" content="https:\/\//, `${page}: sin og:image absoluto`);
    assert.match(html, /name="twitter:card" content="summary_large_image"/, `${page}: sin twitter card`);
    assert.match(html, /rel="canonical" href="https:\/\/rockyet12\.github\.io\/rockyet-games\//, `${page}: sin canonical`);
    assert.match(html, /application\/ld\+json/, `${page}: sin JSON-LD`);
  }
});

test("el estado Coming soon es visible sin links configurados", () => {
  const sandbox = { window: {} };
  vm.runInNewContext(read("assets/js/config.js"), sandbox);
  assert.equal(sandbox.window.ROCKYET.links.game, "", "game debe empezar vacío (Coming soon)");
  const hub = read("index.html");
  const game = read("games/fling-ranch/index.html");
  assert.match(hub, /Coming soon/);
  assert.match(game, /Coming soon —|Play on Roblox — coming soon|Coming soon/);
  assert.match(hub, /data-empty-label="Play on Roblox — coming soon"/);
  assert.match(game, /data-empty-label="Play on Roblox — coming soon"/);
});

test("robots.txt y sitemap.xml apuntan al dominio de GitHub Pages", () => {
  assert.match(read("robots.txt"), /https:\/\/rockyet12\.github\.io\/rockyet-games\/sitemap\.xml/);
  const sitemap = read("sitemap.xml");
  assert.match(sitemap, /https:\/\/rockyet12\.github\.io\/rockyet-games\//);
  assert.match(sitemap, /games\/fling-ranch\//);
});

test("las páginas no contienen placeholders sin terminar ni comentarios TODO", () => {
  for (const page of htmlFiles) {
    const html = read(page);
    for (const bad of ["TODO", "FIXME", "lorem ipsum", "REPLACE_ME"]) {
      assert.ok(!html.toLowerCase().includes(bad.toLowerCase()), `${page}: contiene "${bad}"`);
    }
  }
});

test("el kit de banners y redes sociales está completo y en las medidas correctas", () => {
  const dir = "assets/games/fling-ranch/";
  const files = [
    "keyart_v2_16x9.jpg",
    "keyart_v2_9x16.jpg",
    "thumbnail_v2_a_1920x1080.jpg",
    "thumbnail_v2_a_1920x1080.png",
    "thumbnail_v2_b_1920x1080.jpg",
    "thumbnail_v2_b_1920x1080.png",
    "tiktok_cover_v2.png",
    "og_1200x630.jpg",
    "banner_square_1080x1080.jpg",
    "banner_square_1080x1080.png",
    "logo_v2.svg",
    "favicon_v2.svg",
    "icon_v2_emblem_512.png",
    "icon_v2_beast_512.png",
  ];
  for (const name of files) {
    const file = dir + name;
    assert.ok(existsSync(resolve(ROOT, file)), `falta ${file}`);
    assert.ok(statSync(resolve(ROOT, file)).size > 1000, `${file} está vacío o truncado`);
  }

  const pngSize = (name) => {
    const buf = readFileSync(resolve(ROOT, dir + name));
    assert.equal(buf.subarray(1, 4).toString("ascii"), "PNG", `${name} no es PNG`);
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  };
  assert.deepEqual(pngSize("thumbnail_v2_a_1920x1080.png"), { width: 1920, height: 1080 });
  assert.deepEqual(pngSize("thumbnail_v2_b_1920x1080.png"), { width: 1920, height: 1080 });
  assert.deepEqual(pngSize("tiktok_cover_v2.png"), { width: 1080, height: 1920 });
  assert.deepEqual(pngSize("banner_square_1080x1080.png"), { width: 1080, height: 1080 });
  assert.deepEqual(pngSize("icon_v2_emblem_512.png"), { width: 512, height: 512 });
  assert.deepEqual(pngSize("icon_v2_beast_512.png"), { width: 512, height: 512 });
});

test("la plantilla de banners del repo referencia assets existentes", () => {
  const file = "docs/banners/banner.html";
  assert.ok(existsSync(resolve(ROOT, file)), "falta la plantilla de banners");
  const html = read(file);
  assert.match(html, /assets\/games\/fling-ranch\/keyart_v2_16x9\.jpg/);
  assert.match(html, /f-thumbA/);
  assert.match(html, /f-tiktok/);
  assert.ok(existsSync(resolve(ROOT, "docs/banners/README.md")), "falta docs/banners/README.md");
});

// ---------------------------------------------------------------------------
// Seguridad estática, CSP, páginas legales y hardening
// ---------------------------------------------------------------------------

test("los enlaces externos con target=_blank llevan rel=noopener noreferrer", () => {
  for (const page of PAGES) {
    const html = read(page);
    const anchors = html.match(/<a\b[^>]*target="_blank"[^>]*>/gi) || [];
    for (const anchor of anchors) {
      assert.match(
        anchor,
        /rel="[^"]*(noopener[^"]*noreferrer|noreferrer[^"]*noopener)[^"]*"/i,
        `${page}: enlace externo sin rel seguro: ${anchor.slice(0, 100)}`
      );
    }
  }
});

test("CSP estricta y meta referrer presentes en todas las páginas", () => {
  for (const page of PAGES) {
    const html = read(page);
    assert.match(html, /<meta name="referrer" content="strict-origin-when-cross-origin">/, `${page}: sin meta referrer`);
    const cspMatch = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/);
    assert.ok(cspMatch, `${page}: sin meta CSP`);
    const policy = cspMatch[1];

    for (const directive of [
      "default-src 'self'",
      "script-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'none'",
      "frame-src 'none'",
    ]) {
      assert.ok(policy.includes(directive), `${page}: CSP sin "${directive}"`);
    }
    assert.ok(!/script-src[^;]*unsafe-inline/i.test(policy), `${page}: CSP permite scripts inline`);
    assert.ok(!/script-src[^;]*unsafe-eval/i.test(policy), `${page}: CSP permite eval`);
    assert.ok(!/style-src[^;]*unsafe-inline/i.test(policy), `${page}: CSP permite estilos inline`);
    assert.ok(policy.includes("style-src 'self' https://fonts.googleapis.com"), `${page}: CSP no permite Google Fonts CSS`);
    assert.ok(policy.includes("font-src https://fonts.gstatic.com"), `${page}: CSP no permite Google Fonts files`);
    assert.ok(policy.includes("img-src 'self' data:"), `${page}: CSP sin data: para el ruido SVG`);
    assert.ok(!policy.includes("frame-ancestors"), `${page}: frame-ancestors se ignora en <meta>`);

    // El meta CSP debe aparecer antes de cualquier hoja de estilos o script.
    const cspIndex = html.indexOf("http-equiv=\"Content-Security-Policy\"");
    const firstResource = html.search(/<(?:link|script|style)\b/i);
    assert.ok(cspIndex > 0 && cspIndex < firstResource, `${page}: el meta CSP debe ir antes de los recursos`);
  }
});

test("sin scripts, estilos ni handlers inline (compatibilidad con CSP estricta)", () => {
  for (const page of PAGES) {
    const html = read(page);
    const inlineScripts = html.match(/<script\b(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/gi) || [];
    for (const tag of inlineScripts) {
      assert.match(
        tag,
        /type="application\/ld\+json"/,
        `${page}: script inline bloqueado por CSP: ${tag.slice(0, 80)}`
      );
    }
    assert.ok(!/<style\b/i.test(html), `${page}: <style> inline sería bloqueado por CSP`);
    assert.ok(!/\sstyle="/i.test(html), `${page}: atributo style inline sería bloqueado por CSP`);
    assert.ok(!/\son[a-z]+\s*=\s*"/i.test(html), `${page}: handler inline sería bloqueado por CSP`);
  }
});

test("boot.js externaliza la clase js y se carga temprano en las páginas con core.js", () => {
  const boot = "assets/js/boot.js";
  assert.ok(existsSync(resolve(ROOT, boot)), "falta assets/js/boot.js");
  assert.match(read(boot), /classList\.add\("js"\)/, "boot.js no marca la clase js");

  for (const page of ["index.html", "games/fling-ranch/index.html", "privacy.html", "cookies.html", "terms.html"]) {
    const html = read(page);
    assert.match(
      html,
      /<script src="(?:assets|\.\.\/\.\.\/assets)\/js\/boot\.js"><\/script>/,
      `${page}: sin boot.js`
    );
    assert.match(html, /assets\/js\/core\.js/, `${page}: sin core.js`);
  }
});

test("el JS del sitio no usa cookies, storage, red ni sinks de XSS", () => {
  for (const file of ["assets/js/config.js", "assets/js/core.js", "assets/js/hub.js", "assets/js/boot.js"]) {
    const js = read(file);
    assert.ok(
      !/document\.cookie|localStorage|sessionStorage|indexedDB|sendBeacon|fetch\(|XMLHttpRequest/i.test(js),
      `${file}: acceso a almacenamiento/red no esperado`
    );
    assert.ok(
      !/innerHTML|insertAdjacentHTML|outerHTML|document\.write|eval\(|new Function/i.test(js),
      `${file}: sink inseguro de DOM/eval`
    );
  }
  const core = read("assets/js/core.js");
  assert.match(core, /SAFE_HTTPS_URL/, "core.js sin allowlist https para config");
  assert.match(core, /normalizeLink/, "core.js sin normalización de URLs");
  assert.match(core, /noopener/, "core.js sin rel noopener");
});

test("links de config.js son URLs https, emails válidos o cadenas vacías", () => {
  const sandbox = { window: {} };
  vm.runInNewContext(read("assets/js/config.js"), sandbox);
  const links = sandbox.window.ROCKYET.links;
  for (const [key, value] of Object.entries(links)) {
    assert.equal(typeof value, "string", `links.${key} debe ser string`);
    if (!value) continue;
    if (key === "email") {
      assert.match(value, /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/, `links.email inválido: ${value}`);
    } else {
      assert.match(value, /^https:\/\/[^\s"'<>]+$/, `links.${key} debe ser https:// (o vacío)`);
    }
  }
});

test("404 usa rutas absolutas del base path y footer con páginas legales", () => {
  const html = read("404.html");
  const refs = [...extractAttrs(html, "src"), ...extractAttrs(html, "href")].filter(
    (ref) => ref && !NON_PAGE_LINKS.test(ref)
  );
  for (const ref of refs) {
    assert.ok(ref.startsWith(SITE_BASE), `404: ruta no absoluta al base path: ${ref}`);
  }
  assert.match(html, /name="robots" content="noindex"/);
  assert.match(html, /assets\/css\/error\.css/);
});

test("páginas legales honestas y consistentes con el sitio", () => {
  assert.ok(existsSync(resolve(ROOT, "assets/css/legal.css")), "falta assets/css/legal.css");
  const privacy = read("privacy.html");
  const cookies = read("cookies.html");
  const terms = read("terms.html");

  for (const [name, html] of [["privacy.html", privacy], ["cookies.html", cookies], ["terms.html", terms]]) {
    assert.match(html, /<title>[^<]+<\/title>/, `${name}: sin title`);
    assert.match(html, /name="description" content="[^"]{40,}"/, `${name}: sin description`);
    assert.match(html, /rel="canonical" href="https:\/\/rockyet12\.github\.io\/rockyet-games\//, `${name}: sin canonical`);
    assert.match(html, /href="assets\/css\/legal\.css"/, `${name}: sin estilos legales`);
    assert.match(html, /Last updated/, `${name}: sin fecha de actualización`);
    assert.match(html, /class="site-footer"/, `${name}: sin footer compartido`);
    assert.match(html, /class="site-header"/, `${name}: sin header compartido`);
  }

  assert.match(privacy, /Google Fonts/);
  assert.match(privacy, /GitHub Pages/);
  assert.match(privacy, /analytics/i);
  assert.match(privacy, /no cookies|does not use cookies|does not set cookies/i);
  assert.match(privacy, /Roblox Corporation/);

  assert.match(cookies, /does not set cookies/i);
  assert.match(cookies, /consent banner/i);
  assert.match(cookies, /Google Fonts/);

  assert.match(terms, /not published on Roblox yet/i);
  assert.match(terms, /not affiliated with, endorsed by or sponsored by Roblox Corporation/i);

  // Si algún día se agrega analítica real, este test obliga a actualizar
  // políticas y consentimiento en el mismo cambio.
  for (const file of ["index.html", "games/fling-ranch/index.html", "privacy.html", "cookies.html", "terms.html"]) {
    const html = read(file);
    assert.ok(
      !/google-analytics|googletagmanager|gtag\(|plausible\.io|umami|matomo|facebook\.net|hotjar/i.test(html),
      `${file}: referencia a analítica/tracking no declarada en las políticas`
    );
  }
});

test("sitemap incluye hub, juego y páginas legales", () => {
  const sitemap = read("sitemap.xml");
  for (const path of [
    "https://rockyet12.github.io/rockyet-games/",
    "https://rockyet12.github.io/rockyet-games/games/fling-ranch/",
    "https://rockyet12.github.io/rockyet-games/privacy.html",
    "https://rockyet12.github.io/rockyet-games/cookies.html",
    "https://rockyet12.github.io/rockyet-games/terms.html",
  ]) {
    assert.ok(sitemap.includes(`<loc>${path}</loc>`), `sitemap sin ${path}`);
  }
});

test("los vendors no usan eval ni new Function (compatibles con CSP sin unsafe-eval)", () => {
  for (const file of ["assets/vendor/gsap.min.js", "assets/vendor/ScrollTrigger.min.js", "assets/vendor/lenis.min.js"]) {
    const js = read(file);
    assert.ok(!/\beval\s*\(/.test(js), `${file}: usa eval()`);
    assert.ok(!/new Function\b/.test(js), `${file}: usa new Function`);
  }
});

test("el workflow de deploy publica las páginas legales", () => {
  const workflow = read(".github/workflows/deploy.yml");
  for (const file of ["index.html", "404.html", "privacy.html", "cookies.html", "terms.html", "robots.txt", "sitemap.xml"]) {
    assert.ok(workflow.includes(file), `deploy.yml no copia ${file}`);
  }
});
