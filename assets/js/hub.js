// Animaciones del hub (GSAP + ScrollTrigger + Lenis, vendorizados en assets/vendor).
// Si alguna librería no carga o el usuario pide menos movimiento, el sitio queda
// estático y totalmente legible: todo el contenido es visible por defecto.
(() => {
  const root = document.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;

  if (reduceMotion || !window.gsap || !window.ScrollTrigger) return;

  const gsap = window.gsap;
  gsap.registerPlugin(window.ScrollTrigger);
  const ScrollTrigger = window.ScrollTrigger;

  // ---------------------------------------------------------------------------
  // Scroll suave con Lenis (sólo desktop con pointer fino).
  // ---------------------------------------------------------------------------
  let lenis = null;
  if (window.Lenis && finePointer) {
    lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1 });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);

    document.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener("click", (event) => {
        const id = link.getAttribute("href");
        if (!id || id === "#") return;
        const target = document.querySelector(id);
        if (!target) return;
        event.preventDefault();
        const headerOffset = parseInt(getComputedStyle(root).getPropertyValue("--header-h"), 10) || 72;
        lenis.scrollTo(target, { offset: -headerOffset - 12 });
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Hero: entrada de líneas del título, copy y tarjetas flotantes.
  // ---------------------------------------------------------------------------
  const hero = document.querySelector(".hub-hero");
  if (hero) {
    const titleLines = hero.querySelectorAll(".hub-title .line > span");
    const fadeEls = hero.querySelectorAll("[data-hero-fade]");
    const cards = hero.querySelectorAll(".hero-card");
    const note = hero.querySelector(".hero-note");

    gsap.set(titleLines, { yPercent: 112, rotate: 2 });
    gsap.set(fadeEls, { autoAlpha: 0, y: 18 });
    gsap.set(cards, { autoAlpha: 0, y: 44, scale: 0.94 });
    gsap.set(note, { autoAlpha: 0, y: 16 });

    const tl = gsap.timeline({ defaults: { ease: "power3.out" }, delay: 0.08 });
    tl.to(titleLines, { yPercent: 0, rotate: 0, duration: 1.05, stagger: 0.09 }, 0)
      .to(fadeEls, { autoAlpha: 1, y: 0, duration: 0.75, stagger: 0.08 }, 0.18)
      .to(cards, { autoAlpha: 1, y: 0, scale: 1, duration: 0.95, stagger: 0.1 }, 0.24)
      .to(note, { autoAlpha: 1, y: 0, duration: 0.6 }, 0.78);

    // Parallax de scroll: las tarjetas se separan suavemente al bajar del hero.
    gsap.to(".hero-card--main", {
      yPercent: 5,
      ease: "none",
      scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true },
    });
    gsap.to(".hero-card--tall", {
      yPercent: -7,
      ease: "none",
      scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true },
    });
    gsap.to(".hero-card--shot", {
      yPercent: 8,
      ease: "none",
      scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true },
    });

    // Spotlight dorado que sigue al puntero por el fondo del hero.
    let glowRaf = 0;
    let glowX = 78;
    let glowY = 24;
    const applyGlow = () => {
      glowRaf = 0;
      hero.style.setProperty("--px", `${glowX.toFixed(1)}%`);
      hero.style.setProperty("--py", `${glowY.toFixed(1)}%`);
    };
    hero.addEventListener("pointermove", (event) => {
      const rect = hero.getBoundingClientRect();
      glowX = ((event.clientX - rect.left) / rect.width) * 100;
      glowY = ((event.clientY - rect.top) / rect.height) * 100;
      if (!glowRaf) glowRaf = requestAnimationFrame(applyGlow);
    });

    // Parallax del arte con el puntero (sólo pointer fino).
    const stage = hero.querySelector(".hub-hero-art");
    if (stage && finePointer) {
      const movers = Array.from(stage.querySelectorAll(".hero-card img")).map((img) => {
        const card = img.closest(".hero-card");
        const depth = parseFloat(card?.dataset.depth || "1");
        gsap.set(img, { scale: 1.08 });
        return {
          xTo: gsap.quickTo(img, "x", { duration: 0.6, ease: "power3.out" }),
          yTo: gsap.quickTo(img, "y", { duration: 0.6, ease: "power3.out" }),
          depth,
        };
      });
      stage.addEventListener("pointermove", (event) => {
        const rect = stage.getBoundingClientRect();
        const nx = (event.clientX - rect.left) / rect.width - 0.5;
        const ny = (event.clientY - rect.top) / rect.height - 0.5;
        movers.forEach(({ xTo, yTo, depth }) => {
          xTo(nx * 16 * depth);
          yTo(ny * 12 * depth);
        });
      });
      stage.addEventListener("pointerleave", () => {
        movers.forEach(({ xTo, yTo }) => {
          xTo(0);
          yTo(0);
        });
      });
    }
  }

  // --------------------------------------------------------------------------
  // Hover tilt sutil en las tarjetas de próximos juegos.
  // --------------------------------------------------------------------------
  if (finePointer) {
    document.querySelectorAll(".game-card").forEach((card) => {
      gsap.set(card, { transformPerspective: 900 });
      const rx = gsap.quickTo(card, "rotationX", { duration: 0.5, ease: "power2.out" });
      const ry = gsap.quickTo(card, "rotationY", { duration: 0.5, ease: "power2.out" });
      card.addEventListener("pointermove", (event) => {
        const rect = card.getBoundingClientRect();
        const nx = (event.clientX - rect.left) / rect.width - 0.5;
        const ny = (event.clientY - rect.top) / rect.height - 0.5;
        ry(nx * 6);
        rx(-ny * 5);
      });
      card.addEventListener("pointerleave", () => {
        rx(0);
        ry(0);
      });
    });
  }

  // --------------------------------------------------------------------------
  // Parallax leve de la key art del juego destacado.
  // --------------------------------------------------------------------------
  gsap.fromTo(
    ".feature-media",
    { yPercent: 1.5 },
    {
      yPercent: -1.5,
      ease: "none",
      scrollTrigger: { trigger: ".feature-media", start: "top bottom", end: "bottom top", scrub: true },
    }
  );

  // Refrescar triggers cuando terminan de cargar las fuentes/imágenes.
  window.addEventListener("load", () => ScrollTrigger.refresh());
})();
