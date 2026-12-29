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
  "novedades.html",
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
  for (const key of ["game", "group", "discord", "tiktok", "instagram", "x", "youtube", "waitlist", "email"]) {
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
  assert.match(hub, /Próximamente/);
  assert.match(game, /Próximamente/);
  assert.match(hub, /data-empty-label="Jugar en Roblox — próximamente"/);
  assert.match(game, /data-empty-label="Jugar en Roblox — próximamente"/);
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
      assert.ok(!(bad === "TODO" ? /\bTODO\b/.test(html) : html.toLowerCase().includes(bad.toLowerCase())), `${page}: contiene "${bad}"`);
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

  for (const page of ["index.html", "games/fling-ranch/index.html", "novedades.html", "privacy.html", "cookies.html", "terms.html"]) {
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
    assert.match(html, /Última actualización/, `${name}: sin fecha de actualización`);
    assert.match(html, /class="site-footer"/, `${name}: sin footer compartido`);
    assert.match(html, /class="site-header"/, `${name}: sin header compartido`);
  }

  assert.match(privacy, /Google Fonts/);
  assert.match(privacy, /GitHub Pages/);
  assert.match(privacy, /analítica/i);
  assert.match(privacy, /no usa cookies|no crea cookies/i);
  assert.match(privacy, /Roblox Corporation/);

  assert.match(cookies, /no crea cookies/i);
  assert.match(cookies, /aviso de consentimiento/i);
  assert.match(cookies, /Google Fonts/);

  assert.match(terms, /todavía no está publicado en Roblox/i);
  assert.match(terms, /no están afiliados a Roblox Corporation ni cuentan con su respaldo o patrocinio/i);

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
    "https://rockyet12.github.io/rockyet-games/novedades.html",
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
  for (const file of ["index.html", "novedades.html", "404.html", "privacy.html", "cookies.html", "terms.html", "robots.txt", "sitemap.xml"]) {
    assert.ok(workflow.includes(file), `deploy.yml no copia ${file}`);
  }
});

// ---------------------------------------------------------------------------
// Conversión honesta: CTA condicionales, Coming soon no clickeable, copy
// ---------------------------------------------------------------------------

// DOM mínimo para ejecutar core.js en Node sin dependencias: sólo lo que el
// script toca para resolver [data-link] y los canales opcionales.
const makeEl = (tag, { dataset = {}, attrs = {}, classes = [] } = {}) => {
  const attrMap = new Map(Object.entries(attrs));
  const classSet = new Set(classes);
  const el = {
    tagName: tag.toUpperCase(),
    dataset: { ...dataset },
    children: [],
    hidden: false,
    textContent: "",
    className: "",
    style: { setProperty() {} },
    classList: {
      add: (c) => classSet.add(c),
      remove: (c) => classSet.delete(c),
      contains: (c) => classSet.has(c),
      toggle: (c, force) => {
        const next = force === undefined ? !classSet.has(c) : force;
        if (next) classSet.add(c);
        else classSet.delete(c);
        return next;
      },
    },
    setAttribute: (name, value) => attrMap.set(name, String(value)),
    getAttribute: (name) => (attrMap.has(name) ? attrMap.get(name) : null),
    removeAttribute: (name) => attrMap.delete(name),
    addEventListener: () => {},
    querySelectorAll: () => [],
    appendChild: (child) => el.children.push(child),
  };
  return el;
};

const runCore = (elements, config = {}) => {
  const document = {
    documentElement: { classList: new Set(), style: { setProperty() {} } },
    body: { appendChild() {} },
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: (selector) => elements[selector] || [],
    createElement: (tag) => makeEl(tag),
  };
  document.documentElement.classList = {
    add: () => {},
    remove: () => {},
    toggle: () => false,
    contains: () => false,
  };
  const window = {
    ROCKYET: { studio: { name: "Rockyet Games" }, links: config },
    matchMedia: () => ({ matches: false }),
    addEventListener: () => {},
    setTimeout: () => 0,
    clearTimeout: () => {},
    innerWidth: 1200,
    innerHeight: 800,
    scrollY: 0,
    location: { href: "https://example.test/" },
  };
  const sandbox = {
    window,
    document,
    navigator: {},
    URL,
    IntersectionObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
    requestAnimationFrame: () => 0,
    performance: { now: () => 0 },
    setTimeout: () => 0,
    clearTimeout: () => {},
    console,
  };
  vm.runInNewContext(read("assets/js/core.js"), sandbox);
  return { elements };
};

test("sin config, los CTA quedan Coming soon sin href ni tab order", () => {
  const cta = makeEl("a", {
    classes: ["btn", "btn-gold", "is-disabled"],
    attrs: { "aria-disabled": "true", tabindex: "-1" },
    dataset: { link: "game", emptyLabel: "Play on Roblox — coming soon", readyLabel: "Play on Roblox" },
  });
  const row = makeEl("a", {
    classes: ["community-row", "is-disabled"],
    attrs: { "aria-disabled": "true", tabindex: "-1" },
    dataset: { link: "discord" },
  });
  const waitlist = makeEl("a", {
    classes: ["btn", "is-disabled"],
    attrs: { "aria-disabled": "true", tabindex: "-1" },
    dataset: {
      link: "waitlist",
      emptyLabel: "Playtest signup — coming soon",
      readyLabel: "Join the playtest waitlist",
      emailLabel: "Email the studio",
    },
  });
  runCore({ "[data-link]": [cta, row, waitlist] });

  for (const el of [cta, row, waitlist]) {
    assert.equal(el.getAttribute("href"), null, "sin URL no debe haber href");
    assert.equal(el.getAttribute("aria-disabled"), "true");
    assert.equal(el.getAttribute("tabindex"), "-1");
    assert.ok(el.classList.contains("is-disabled"));
  }
  assert.equal(cta.textContent, "Play on Roblox — coming soon");
  assert.equal(waitlist.textContent, "Playtest signup — coming soon");
  assert.equal(row.textContent, "", "las filas no pisan su copy");
});

test("con config válida, los CTA y filas se vuelven links reales accesibles", () => {
  const config = {
    game: "https://www.roblox.com/games/123",
    discord: "https://discord.gg/example",
    waitlist: "https://forms.example.com/waitlist",
    email: "studio@example.com",
  };
  const cta = makeEl("a", {
    classes: ["btn", "is-disabled"],
    attrs: { "aria-disabled": "true", tabindex: "-1" },
    dataset: { link: "game", readyLabel: "Play on Roblox" },
  });
  const row = makeEl("a", {
    classes: ["community-row", "is-disabled"],
    attrs: { "aria-disabled": "true", tabindex: "-1" },
    dataset: { link: "discord" },
  });
  const waitlist = makeEl("a", {
    classes: ["btn", "is-disabled"],
    attrs: { "aria-disabled": "true", tabindex: "-1" },
    dataset: { link: "waitlist", readyLabel: "Join the playtest waitlist", emailLabel: "Email the studio" },
  });
  runCore({ "[data-link]": [cta, row, waitlist] }, config);

  assert.equal(cta.getAttribute("href"), config.game);
  assert.equal(cta.getAttribute("target"), "_blank");
  assert.equal(cta.getAttribute("rel"), "noopener noreferrer");
  assert.equal(cta.getAttribute("aria-disabled"), null);
  assert.equal(cta.getAttribute("tabindex"), null);
  assert.ok(!cta.classList.contains("is-disabled"));
  assert.equal(cta.textContent, "Play on Roblox");

  assert.equal(row.getAttribute("href"), config.discord);
  assert.equal(row.getAttribute("rel"), "noopener noreferrer");
  assert.ok(!row.classList.contains("is-disabled"));

  assert.equal(waitlist.getAttribute("href"), config.waitlist);
  assert.equal(waitlist.textContent, "Join the playtest waitlist");
});

test("el CTA de waitlist cae al email cuando no hay formulario", () => {
  const waitlist = makeEl("a", {
    classes: ["btn", "is-disabled"],
    attrs: { "aria-disabled": "true", tabindex: "-1" },
    dataset: { link: "waitlist", readyLabel: "Join the playtest waitlist", emailLabel: "Email the studio" },
  });
  runCore({ "[data-link]": [waitlist] }, { email: "studio@example.com" });

  assert.equal(waitlist.getAttribute("href"), "mailto:studio@example.com");
  assert.equal(waitlist.getAttribute("target"), null, "mailto no abre pestaña nueva");
  assert.equal(waitlist.textContent, "Email the studio");
  assert.ok(!waitlist.classList.contains("is-disabled"));
});

test("una URL peligrosa en config se descarta y el CTA sigue Coming soon", () => {
  const cta = makeEl("a", {
    classes: ["btn"],
    dataset: { link: "game", emptyLabel: "Play on Roblox — coming soon" },
  });
  runCore({ "[data-link]": [cta] }, { game: "javascript:alert(1)" });
  assert.equal(cta.getAttribute("href"), null);
  assert.equal(cta.getAttribute("aria-disabled"), "true");
  assert.ok(cta.classList.contains("is-disabled"));
  assert.equal(cta.textContent, "Play on Roblox — coming soon");
});

test("waitlist/contacto sólo se muestran si hay canal configurado", () => {
  const slot = makeEl("span", { attrs: { hidden: "" }, dataset: { contactLabel: "Email the studio" } });
  const channelNote = makeEl("p", { dataset: {} });
  const contactEmpty = makeEl("p", { dataset: {} });
  const contactLine = makeEl("p", { attrs: { hidden: "" }, dataset: {} });

  // Sin canal: nota honesta visible, slots de contacto ocultos.
  runCore({
    "[data-contact]": [slot],
    "[data-channel-empty]": [channelNote],
    "[data-contact-empty]": [contactEmpty],
    "[data-contact-line]": [contactLine],
  });
  assert.equal(channelNote.hidden, false);
  assert.equal(contactEmpty.hidden, false);
  assert.equal(contactLine.hidden, true);
  assert.equal(slot.hidden, true);
  assert.equal(slot.children.length, 0);

  // Con email: mailto real en el footer y en las legales; se oculta el texto "sin email".
  const slot2 = makeEl("span", { attrs: { hidden: "" }, dataset: { contactLabel: "Email the studio" } });
  const channelNote2 = makeEl("p", { dataset: {} });
  const contactEmpty2 = makeEl("p", { dataset: {} });
  const contactLine2 = makeEl("p", { attrs: { hidden: "" }, dataset: {} });
  runCore(
    {
      "[data-contact]": [slot2],
      "[data-channel-empty]": [channelNote2],
      "[data-contact-empty]": [contactEmpty2],
      "[data-contact-line]": [contactLine2],
    },
    { email: "studio@example.com" }
  );
  assert.equal(channelNote2.hidden, true, "con canal no se muestra el aviso de que no hay canal");
  assert.equal(contactEmpty2.hidden, true);
  assert.equal(contactLine2.hidden, false);
  assert.equal(slot2.hidden, false);
  assert.equal(slot2.children.length, 1);
  assert.equal(slot2.children[0].getAttribute("href"), "mailto:studio@example.com");
  assert.equal(slot2.children[0].textContent, "Email the studio");
});

test("los CTA de waitlist, contacto y Discord son condicionales en el HTML", () => {
  const hub = read("index.html");
  const game = read("games/fling-ranch/index.html");

  for (const [name, html] of [["index.html", hub], ["games/fling-ranch/index.html", game]]) {
    const waitlistCtas = html.match(/<a\b[^>]*data-link="waitlist"[^>]*>/gi) || [];
    assert.ok(waitlistCtas.length >= 1, `${name}: falta CTA de waitlist`);
    for (const cta of waitlistCtas) {
      assert.match(cta, /data-empty-label="[^"]*próximamente[^"]*"/i, `${name}: CTA de waitlist sin estado honesto`);
      assert.match(cta, /data-ready-label="[^"]+"/, `${name}: CTA de waitlist sin label activo`);
      assert.match(cta, /data-email-label="[^"]+"/, `${name}: CTA de waitlist sin fallback de email`);
      assert.match(cta, /aria-disabled="true"/, `${name}: CTA de waitlist debe arrancar deshabilitado`);
      assert.ok(!/\bhref\s*=/.test(cta), `${name}: CTA de waitlist no debe ser link sin canal`);
    }
    assert.match(html, /data-channel-empty/, `${name}: falta el aviso honesto de canal vacío`);
    assert.match(html, /data-contact data-contact-label="Escribir al estudio" hidden/, `${name}: footer sin slot de contacto`);
    assert.match(html, /data-empty-label="Discord · pronto"/, `${name}: el botón Discord debe decir "pronto"`);
    assert.ok(
      !/data-empty-label="Discord"/.test(html),
      `${name}: el botón Discord no puede prometer un canal inexistente`
    );
  }

  // Copy sin promesas de invites/canales que no existen.
  const promised = /join before launch|follow the build to get in early|get in before the gate opens|follow the community channels for the invite|cannot wait to see you/i;
  for (const [name, html] of [["index.html", hub], ["games/fling-ranch/index.html", game]]) {
    assert.ok(!promised.test(html), `${name}: copy que promete invites/canales inexistentes`);
  }

  // El mecanismo está en core.js: fallback waitlist -> email y contacto dinámico.
  const core = read("assets/js/core.js");
  assert.match(core, /resolveTarget/);
  assert.match(core, /key === "waitlist"/);
  assert.match(core, /data-contact/);
  assert.match(core, /data-channel-empty/);
  assert.match(core, /removeAttribute\("href"\)/, "sin URL se debe quitar el href");
  assert.match(core, /setAttribute\("tabindex", "-1"\)/);
  assert.match(core, /noopener noreferrer/);
});

test("las filas Coming soon no son links falsos ni muestran flecha", () => {
  for (const page of ["index.html", "games/fling-ranch/index.html"]) {
    const html = read(page);
    const rows = html.match(/<a\b[^>]*class="community-row[^"]*"[^>]*>/gi) || [];
    assert.ok(rows.length >= 3, `${page}: no se encontraron filas de comunidad`);
    for (const row of rows) {
      assert.match(row, /class="community-row is-disabled"/, `${page}: fila sin estado deshabilitado en markup`);
      assert.match(row, /aria-disabled="true"/, `${page}: fila sin aria-disabled`);
      assert.match(row, /tabindex="-1"/, `${page}: fila todavía tabulable`);
      assert.ok(!/\bhref\s*=/.test(row), `${page}: fila Coming soon con href: ${row.slice(0, 90)}`);
      assert.ok(!/\bhref="#"/.test(html), `${page}: quedó algún href="#"`);
    }
  }
  const base = read("assets/css/base.css");
  assert.match(base, /\.community-row\.is-disabled\s+\.row-arrow\s*\{\s*display:\s*none;\s*\}/, "la flecha debe ocultarse sin link");
  assert.match(base, /\.community-row\.is-disabled\s+\.soon\s*\{\s*display:\s*inline-flex;\s*\}/, "el chip Coming soon debe verse");
});

test("tipografía funcional mínima de 0.75rem (12px)", () => {
  for (const file of ["assets/css/base.css", "assets/css/hub.css", "assets/css/game.css", "assets/css/legal.css"]) {
    const css = read(file);
    const matches = css.match(/font-size:\s*0\.\d+rem/gi) || [];
    for (const decl of matches) {
      const value = Number(decl.match(/0\.\d+/)[0]);
      assert.ok(value >= 0.75, `${file}: ${decl} queda por debajo de 0.75rem`);
    }
  }
  const hub = read("assets/css/hub.css");
  const game = read("assets/css/game.css");
  const legal = read("assets/css/legal.css");
  assert.match(hub, /\.hub-hero-foot\s*\{[^}]*font-size:\s*0\.75rem/, "hub-hero-foot sin subir a 0.75rem");
  assert.match(hub, /\.hero-note span\s*\{[^}]*font-size:\s*0\.75rem/, "hero-note span sin subir a 0.75rem");
  assert.match(game, /\.zone-tag\s*\{[^}]*font-size:\s*0\.75rem/, "zone-tag sin subir a 0.75rem");
  assert.match(game, /\.mode-facts li\s*\{[^}]*font-size:\s*0\.75rem/, "mode-facts sin subir a 0.75rem");
  assert.match(legal, /\.legal-updated\s*\{[^}]*font-size:\s*0\.76rem/, "legal-updated revisado");
});

test("copy de diseño de juego unificada: sin contradicciones de pagos/rolls", () => {
  for (const page of ["index.html", "games/fling-ranch/index.html"]) {
    const html = read(page);
    for (const bad of [
      /no paid random rolls|sin tiradas pagas|sin sorteos pagos/i,
      /no paid rolls/i,
      /no paid random items/i,
      /no selling distance or rarity/i,
      /skill over luck/i,
      /buy a guaranteed legendary roll/i,
      /0<\/strong><span>Paid random rolls/i,
    ]) {
      assert.ok(!bad.test(html), `${page}: copy contradictoria (${bad})`);
    }
    // El catálogo del juego prevé huevos por Robux: no prometer que pagar nunca afecta la rareza.
    assert.ok(!/pay-to-win|nothing sold for real money|pagar nunca/i.test(html), `${page}: promesa de pagos que el juego no puede garantizar`);
  }

  const hub = read("index.html");
  const game = read("games/fling-ranch/index.html");
  assert.match(hub, /La distancia decide la rareza/);
  assert.match(hub, /Las compras no están activas/);
  assert.match(game, /100\.000 monedas del juego/);
  assert.match(game, /las compras no están activas mientras el juego está en desarrollo/);
  assert.match(game, /Si más adelante hay objetos pagos, se mostrarán con claridad dentro del juego/);
  assert.match(game, /camino premium del Pase Real sigue bloqueado/);
});

test("devlog con secuencia de builds coherente y ancla correcta", () => {
  const hub = read("index.html");
  const versions = [...hub.matchAll(/Build v([\d.]+)/g)].map((m) => m[1]);
  assert.ok(versions.length >= 3, "faltan entradas de devlog");
  for (const version of versions) {
    assert.match(version, /^\d+$/, `versión no normalizada: v${version}`);
  }
  const numbers = versions.map(Number);
  for (let i = 1; i < numbers.length; i += 1) {
    assert.ok(numbers[i] < numbers[i - 1], `secuencia de builds no descendente: ${versions.join(", ")}`);
  }
  assert.match(hub, /href="games\/fling-ranch\/#captures"/, "devlog del HUD sin ancla a las capturas");
  assert.ok(!/See it in the game/.test(hub), "texto de ancla ambiguo en el devlog");
  assert.match(read("games/fling-ranch/index.html"), /id="captures"/, "la página del juego no tiene #captures");
});

test("erratas, aria-label con rol, año dinámico en 404 y contraste", () => {
  for (const page of htmlFiles) {
    const html = read(page);
    assert.ok(!/mystical/i.test(html), `${page}: dice "mystical" en vez de "mythical"`);
    const badDivs = html.match(/<div\b(?![^>]*\brole=)[^>]*aria-label=/gi) || [];
    assert.equal(badDivs.length, 0, `${page}: div con aria-label sin role: ${badDivs[0] || ""}`);
  }
  const game = read("games/fling-ranch/index.html");
  assert.equal((game.match(/jefe mítico/g) || []).length, 2, "faltan las 2 menciones al jefe mítico");

  const notFound = read("404.html");
  assert.match(notFound, /<span id="year">\d{4}<\/span>/, "404 sin año dinámico");
  assert.ok(!/©\s*2026/.test(notFound), "404 con año fijo");
  assert.match(notFound, /<script src="\/rockyet-games\/assets\/js\/core\.js"><\/script>/, "404 sin core.js del año");
  assert.match(read("assets/js/core.js"), /getElementById\("year"\)/);
});

test("legales describen el mecanismo real de waitlist/contacto", () => {
  const privacy = read("privacy.html");
  const terms = read("terms.html");
  const cookies = read("cookies.html");
  assert.match(privacy, /Próximamente[\s\S]{0,80}no es interactivo/i);
  assert.match(privacy, /lista de espera solo se convierte en enlace cuando hay un canal configurado/i);
  assert.match(privacy, /data-contact-empty/, "privacy sin texto honesto de contacto");
  assert.match(privacy, /data-contact-line/, "privacy sin línea de contacto dinámica");
  assert.match(privacy, /data-contact /, "privacy sin slot de contacto");
  assert.match(terms, /data-contact-empty/);
  assert.match(terms, /data-contact-line/);
  assert.match(terms, /no se puede hacer clic/i);
  assert.match(cookies, /lista de espera y contacto/i);
  for (const [name, html] of [["privacy.html", privacy], ["cookies.html", cookies], ["terms.html", terms]]) {
    assert.match(html, /Última actualización · 29 de diciembre de 2026/, `${name}: fecha de actualización desfasada`);
    assert.match(html, /data-contact data-contact-label="Escribir al estudio" hidden/, `${name}: footer sin contacto`);
  }
});


test("todas las páginas están en español", () => {
  for (const page of PAGES) {
    const html = read(page);
    assert.match(html, /<html lang="es">/, `${page}: lang incorrecto`);
    assert.ok(!/coming soon|skip to content|\bthe ranch\b|not affiliated/i.test(html), `${page}: quedó copy en inglés`);
  }
});

test("mini demo: rarezas y distancias coinciden con los límites del juego", () => {
  const sandbox = { window: {}, document: { getElementById: () => null } };
  vm.runInNewContext(read("assets/js/fling.js"), sandbox);
  const { bandFor, distanceFor, SWEET } = sandbox.window.FLING_DEMO;
  const limits = [[0, "Común"], [59, "Común"], [60, "Poco común"], [139, "Poco común"], [140, "Raro"], [260, "Épico"], [419, "Épico"], [420, "Legendario"], [649, "Legendario"], [650, "Mítico"], [900, "Mítico"]];
  for (const [studs, name] of limits) assert.equal(bandFor(studs).name, name, `${studs} studs`);
  assert.ok(distanceFor(SWEET, 45, -1) >= 650, "el tiro perfecto debe llegar a Mítico aun con viento en contra");
  assert.ok(distanceFor(0, 45, -1) > 0, "la distancia nunca es negativa");
  assert.ok(distanceFor(1, 45, 0) < distanceFor(SWEET, 45, 0), "pasarse de carga debe penalizar");
});

test("hub y novedades enlazan al perfil tech", () => {
  for (const page of ["index.html", "novedades.html"]) {
    const html = read(page);
    assert.match(html, /href="https:\/\/rockyet12\.github\.io\/portfolio\/"/, `${page}: sin portafolio`);
    assert.match(html, /href="https:\/\/www\.instagram\.com\/rocky\.tech777"/, `${page}: sin Instagram tech`);
  }
});
