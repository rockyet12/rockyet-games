// Chequeo de integridad del sitio estático (sin dependencias, offline y read-only).
// Verifica archivos, assets, anclas internas, config y atributos básicos de a11y/SEO.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";
import { dirname, resolve, relative } from "node:path";
import vm from "node:vm";

const ROOT = resolve(import.meta.dirname, "..");
const PAGES = ["index.html", "games/fling-ranch/index.html", "404.html"];
const NON_PAGE_LINKS = /^(https?:|mailto:|tel:|#|data:)/i;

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
      const target = resolve(baseDir, clean);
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
