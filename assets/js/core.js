// Lógica compartida del sitio (sin dependencias externas).
// - Aplica los links de window.ROCKYET.links a [data-link]; si están vacíos,
//   muestra "Coming soon" y mantiene la navegación sin romperse.
// - Menú mobile, stagger de reveals, contadores, FAQ, compartir y header.
(() => {
  const root = document.documentElement;
  root.classList.add("js");

  const config = (window.ROCKYET && window.ROCKYET.links) || {};
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;

  // ---------------------------------------------------------------------------
  // Toast simple para avisos (compartir, copiar link...).
  // ---------------------------------------------------------------------------
  let toastEl = null;
  let toastTimer = 0;
  const showToast = (message) => {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove("is-visible"), 2200);
  };

  // ---------------------------------------------------------------------------
  // Links configurables: si no hay URL, la fila/tarjeta queda "Coming soon".
  // Seguridad: config.js es local, pero las URLs se validan igual (allowlist):
  // solo https:// para links externos y un email básico para mailto:. Cualquier
  // valor raro (javascript:, data:, vbscript:, rutas, comillas...) se descarta
  // y el elemento cae al estado "Coming soon".
  // ---------------------------------------------------------------------------
  const SAFE_HTTPS_URL = /^https:\/\/[^\s"'<>\\]+$/i;
  const SAFE_EMAIL = /^[^\s@<>"'\\]+@[^\s@<>"'\\]+\.[^\s@<>"'\\]+$/;

  const normalizeLink = (key, raw) => {
    const value = typeof raw === "string" ? raw.trim() : "";
    if (!value) return "";
    if (key === "email") {
      const address = value.replace(/^mailto:/i, "").trim();
      return SAFE_EMAIL.test(address) ? `mailto:${address}` : "";
    }
    if (!SAFE_HTTPS_URL.test(value)) return "";
    try {
      const parsed = new URL(value);
      return parsed.protocol === "https:" ? value : "";
    } catch {
      return "";
    }
  };

  document.querySelectorAll("[data-link]").forEach((el) => {
    const key = el.dataset.link;
    const url = normalizeLink(key, config[key]);
    const isAnchor = el.tagName === "A";

    if (url) {
      if (isAnchor) el.setAttribute("href", url);
      if (isAnchor && /^https?:/i.test(url)) {
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener noreferrer");
      }
      el.classList.remove("is-disabled");
      el.removeAttribute("aria-disabled");
      if (el.dataset.readyLabel) el.textContent = el.dataset.readyLabel;
      return;
    }

    // Sin URL pero con destino interno: el CTA sigue funcionando como ancla o página.
    if (el.dataset.emptyHref && isAnchor) {
      el.setAttribute("href", el.dataset.emptyHref);
      if (el.dataset.emptyLabel) el.textContent = el.dataset.emptyLabel;
      return;
    }

    // Sin URL ni destino: se deshabilita sin romper la navegación.
    if (isAnchor) {
      el.setAttribute("href", "#");
      el.setAttribute("aria-disabled", "true");
      el.classList.add("is-disabled");
      el.addEventListener("click", (event) => event.preventDefault());
    } else {
      el.setAttribute("aria-disabled", "true");
      el.classList.add("is-disabled");
    }
  });

  // Defensa extra: cualquier enlace externo que abra en pestaña nueva (hoy o
  // en el futuro) recibe siempre rel="noopener noreferrer".
  document.querySelectorAll('a[target="_blank"]').forEach((a) => {
    const rel = new Set((a.getAttribute("rel") || "").split(/\s+/).filter(Boolean));
    rel.add("noopener");
    rel.add("noreferrer");
    a.setAttribute("rel", [...rel].join(" "));
  });

  // ---------------------------------------------------------------------------
  // Menú mobile (panel desplegable bajo el header).
  // ---------------------------------------------------------------------------
  const nav = document.getElementById("nav");
  const navToggle = document.getElementById("navToggle");
  const closeNav = () => {
    if (!nav?.classList.contains("open")) return;
    nav.classList.remove("open");
    navToggle?.setAttribute("aria-expanded", "false");
    navToggle?.setAttribute("aria-label", "Open menu");
  };
  navToggle?.addEventListener("click", () => {
    const open = nav?.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });
  nav?.querySelectorAll("a").forEach((a) => a.addEventListener("click", closeNav));
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeNav();
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth >= 960) closeNav();
  });

  // ---------------------------------------------------------------------------
  // Stagger por grupo: --d se asigna a los .reveal hijos directos de [data-stagger].
  // ---------------------------------------------------------------------------
  document.querySelectorAll("[data-stagger]").forEach((group) => {
    group.querySelectorAll(":scope > .reveal").forEach((el, i) => {
      el.style.setProperty("--d", `${Math.min(i, 6) * 0.07}s`);
    });
  });

  // ---------------------------------------------------------------------------
  // Reveal al scrollear. Sin observer o con reduced motion: todo visible.
  // ---------------------------------------------------------------------------
  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -5% 0px" }
    );
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  }

  // ---------------------------------------------------------------------------
  // Contadores (una vez, al entrar al viewport).
  // ---------------------------------------------------------------------------
  const counters = document.querySelectorAll("[data-count]");
  const animateCount = (el) => {
    const target = Number(el.dataset.count);
    if (!Number.isFinite(target)) return;
    if (reduceMotion) {
      el.textContent = String(target);
      return;
    }
    const duration = 950;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = String(Math.round(target * eased));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  if ("IntersectionObserver" in window) {
    const countObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateCount(entry.target);
            countObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.6 }
    );
    counters.forEach((el) => countObserver.observe(el));
  } else {
    counters.forEach((el) => (el.textContent = el.dataset.count));
  }

  // ---------------------------------------------------------------------------
  // Header al scrollear + barra de progreso + parallax suave de la key art.
  // ---------------------------------------------------------------------------
  const header = document.querySelector(".site-header");
  const scrollBar = document.getElementById("scrollBar");
  const heroArt = document.getElementById("heroArt");
  let scrollRaf = 0;

  const applyScroll = () => {
    scrollRaf = 0;
    const y = window.scrollY;

    header?.classList.toggle("is-scrolled", y > 14);

    if (scrollBar) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      scrollBar.style.transform = `scaleX(${progress.toFixed(4)})`;
    }

    if (heroArt && !reduceMotion && y < window.innerHeight * 1.4) {
      const offset = Math.max(-20, Math.min(20, y * 0.04));
      heroArt.style.setProperty("--py", `${offset.toFixed(2)}px`);
    }
  };
  const requestScroll = () => {
    if (!scrollRaf) scrollRaf = requestAnimationFrame(applyScroll);
  };
  applyScroll();
  window.addEventListener("scroll", requestScroll, { passive: true });
  window.addEventListener("resize", requestScroll);

  // Parallax suave con el puntero en la key art del juego (sólo pointer fino).
  if (heroArt && finePointer && !reduceMotion) {
    let pointerRaf = 0;
    let targetX = 0;
    let targetY = 0;
    const applyPointer = () => {
      pointerRaf = 0;
      heroArt.style.setProperty("--mx", targetX.toFixed(3));
      heroArt.style.setProperty("--my", targetY.toFixed(3));
    };
    heroArt.addEventListener("pointermove", (event) => {
      const rect = heroArt.getBoundingClientRect();
      targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      if (!pointerRaf) pointerRaf = requestAnimationFrame(applyPointer);
    });
    heroArt.addEventListener("pointerleave", () => {
      targetX = 0;
      targetY = 0;
      if (!pointerRaf) pointerRaf = requestAnimationFrame(applyPointer);
    });
  }

  // ---------------------------------------------------------------------------
  // FAQ: un solo panel abierto a la vez.
  // ---------------------------------------------------------------------------
  const faqItems = document.querySelectorAll(".faq-list details");
  faqItems.forEach((item) => {
    item.addEventListener("toggle", () => {
      if (!item.open) return;
      faqItems.forEach((other) => {
        if (other !== item) other.open = false;
      });
    });
  });

  // ---------------------------------------------------------------------------
  // Compartir: Web Share API con fallback a portapapeles.
  // ---------------------------------------------------------------------------
  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      area.remove();
      return ok;
    }
  };

  document.querySelectorAll("[data-share]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const title = document.title;
      const text = document.querySelector('meta[name="description"]')?.content || title;
      const url = window.location.href;
      const message = btn.dataset.shareMessage || "Link copied to clipboard";

      if (navigator.share) {
        try {
          await navigator.share({ title, text, url });
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
      }

      const ok = await copyText(url);
      showToast(ok ? message : "Copy the link from the address bar");
    });
  });

  // ---------------------------------------------------------------------------
  // Año del footer.
  // ---------------------------------------------------------------------------
  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());
})();
