// Mini demo de lanzamiento de la página del juego (canvas 2D, sin dependencias).
// Mantener = la carga va y viene; soltar = vuelo. Usa los mismos límites de
// rareza que el juego, pero la física es una versión simplificada.
// No guarda nada: el récord vive en memoria y se pierde al recargar.
(() => {
  const BANDS = [
    { min: 0, id: "common", name: "Común", color: "#b3abc4" },
    { min: 60, id: "uncommon", name: "Poco común", color: "#8cff3f" },
    { min: 140, id: "rare", name: "Raro", color: "#4c9bff" },
    { min: 260, id: "epic", name: "Épico", color: "#c55bff" },
    { min: 420, id: "legendary", name: "Legendario", color: "#ffc93c" },
    { min: 650, id: "mythic", name: "Mítico", color: "#ff4fc3" },
  ];
  const SWEET = 0.86; // punto justo de la barra
  const bandFor = (studs) => BANDS.filter((band) => studs >= band.min).pop();
  // charge 0..1, angle en grados, wind -1..1 -> studs (0..715)
  const distanceFor = (charge, angle, wind) => {
    const power = Math.max(0, 1 - Math.abs(charge - SWEET) / SWEET);
    const lift = Math.sin((2 * angle * Math.PI) / 180);
    return Math.max(4, Math.round(690 * Math.pow(power, 1.7) * lift + wind * 25));
  };
  window.FLING_DEMO = { BANDS, SWEET, bandFor, distanceFor };

  const root = document.getElementById("flingDemo");
  if (!root) return;
  const $ = (name) => root.querySelector(`[data-fling="${name}"]`);
  const canvas = $("canvas");
  const ctx = canvas.getContext("2d");
  const button = $("launch");
  const meter = $("meter");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sprite = new Image();
  sprite.src = canvas.dataset.sprite;

  let width = 0;
  let height = 0;
  let angle = 45;
  let charge = 0;
  let chargeStart = 0;
  let state = "idle"; // idle | charging | flying | landed
  let flight = null;
  let sparks = [];
  let best = 0;
  let raf = 0;

  const ground = () => height - 34;
  const startX = () => Math.max(34, width * 0.06);
  const scale = () => (width - startX() - 30) / 730; // px por stud

  const resize = () => {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
  };

  const pointAt = (t) => {
    const peak = Math.min(height - 90, flight.studs * scale() * Math.tan((angle * Math.PI) / 180) * 0.5 + 12);
    return {
      x: startX() + flight.studs * scale() * t,
      y: ground() - 16 - 4 * peak * t * (1 - t),
    };
  };

  function draw() {
    ctx.clearRect(0, 0, width, height);
    const base = ground();
    // Suelo pintado con los colores de cada rareza.
    BANDS.forEach((band, i) => {
      const from = startX() + band.min * scale();
      const to = i + 1 < BANDS.length ? startX() + BANDS[i + 1].min * scale() : width;
      const glow = ctx.createLinearGradient(0, base - 110, 0, base);
      glow.addColorStop(0, "rgba(0,0,0,0)");
      glow.addColorStop(1, `${band.color}38`);
      ctx.fillStyle = glow;
      ctx.fillRect(from, base - 110, to - from, 110);
      ctx.fillStyle = band.color;
      ctx.fillRect(from, base, to - from - 2, 5);
      if (band.min && (width > 520 || band.min >= 140)) {
        ctx.fillStyle = "rgba(246,241,255,.75)";
        ctx.font = "600 12px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(String(band.min), from, base + 23);
      }
    });

    let pos = { x: startX(), y: base - 16 };
    let spin = 0;
    if (flight) {
      pos = pointAt(flight.t);
      spin = flight.t * Math.PI * 2 * Math.max(1, Math.round(flight.studs / 160));
      ctx.strokeStyle = flight.band.color;
      ctx.lineWidth = 3;
      ctx.setLineDash([2, 9]);
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let i = 0; i <= 40; i += 1) {
        const p = pointAt((flight.t * i) / 40);
        if (i) ctx.lineTo(p.x, p.y);
        else ctx.moveTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      // Guía del ángulo.
      const rad = (angle * Math.PI) / 180;
      ctx.strokeStyle = "rgba(140,255,63,.85)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pos.x + Math.cos(rad) * 26, pos.y - Math.sin(rad) * 26);
      ctx.lineTo(pos.x + Math.cos(rad) * (48 + charge * 46), pos.y - Math.sin(rad) * (48 + charge * 46));
      ctx.stroke();
    }
    sparks.forEach((s) => {
      ctx.globalAlpha = Math.max(0, s.life);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x, s.y, s.size, s.size);
    });
    ctx.globalAlpha = 1;
    const size = width < 520 ? 40 : 52;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(spin);
    if (sprite.complete && sprite.naturalWidth) ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  const showResult = () => {
    const { studs, band } = flight;
    const record = studs > best;
    best = Math.max(best, studs);
    root.dataset.band = band.id;
    $("studs").textContent = `${studs} studs`;
    $("band").textContent = band.name;
    $("best").textContent = `${best} studs`;
    $("tip").textContent =
      band.id === "mythic"
        ? "¡Lanzamiento perfecto!"
        : record
          ? "¡Nuevo récord! Busca el punto justo de la barra."
          : "Suelta cuando la barra llegue a la marca. El mejor ángulo es 45°.";
    button.textContent = "Lanzar otra vez";
    state = "landed";
  };

  const loop = (now) => {
    raf = 0;
    if (state === "charging") {
      const t = ((now - chargeStart) / 1100) % 2;
      charge = t < 1 ? t : 2 - t;
      meter.style.clipPath = `inset(0 ${((1 - charge) * 100).toFixed(1)}% 0 0)`;
    } else if (state === "flying") {
      flight.t = Math.min(1, (now - flight.start) / flight.duration);
      if (flight.t === 1) {
        const p = pointAt(1);
        const amount = 14 + BANDS.indexOf(flight.band) * 14;
        sparks = Array.from({ length: amount }, () => ({
          x: p.x,
          y: p.y,
          vx: (Math.random() - 0.5) * 9,
          vy: -Math.random() * 9 - 1,
          size: 3 + Math.random() * 5,
          life: 1,
          color: Math.random() < 0.25 ? "#f6f1ff" : flight.band.color,
        }));
        showResult();
      }
    }
    sparks.forEach((s) => {
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.35;
      s.life -= 0.018;
    });
    sparks = sparks.filter((s) => s.life > 0);
    draw();
    if (state === "charging" || state === "flying" || sparks.length) raf = requestAnimationFrame(loop);
  };
  const run = () => {
    if (!raf) raf = requestAnimationFrame(loop);
  };

  const press = () => {
    if (state === "flying" || state === "charging") return;
    flight = null;
    sparks = [];
    charge = 0;
    delete root.dataset.band;
    chargeStart = performance.now();
    state = "charging";
    button.textContent = "¡Suelta para lanzar!";
    run();
  };
  const release = () => {
    if (state !== "charging") return;
    const studs = distanceFor(charge, angle, Math.random() * 2 - 1);
    flight = { studs, band: bandFor(studs), t: 0, start: performance.now(), duration: 700 + studs * 1.7 };
    state = "flying";
    button.textContent = "Volando…";
    if (reduceMotion) {
      flight.t = 1;
      showResult();
      draw();
      return;
    }
    run();
  };
  const cancel = () => {
    if (state !== "charging") return;
    state = "idle";
    charge = 0;
    meter.style.clipPath = "inset(0 100% 0 0)";
    button.textContent = "Mantén para cargar";
  };

  button.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    button.setPointerCapture(event.pointerId);
    press();
  });
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", cancel);
  button.addEventListener("contextmenu", (event) => event.preventDefault());
  button.addEventListener("keydown", (event) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    if (!event.repeat) press();
  });
  button.addEventListener("keyup", (event) => {
    if (event.key === " " || event.key === "Enter") release();
  });
  button.addEventListener("blur", cancel);

  const turn = (delta) => {
    if (state === "flying") return;
    angle = Math.min(75, Math.max(15, angle + delta));
    $("angle").textContent = `${angle}°`;
    if (state === "landed") {
      flight = null;
      state = "idle";
    }
    draw();
  };
  $("less").addEventListener("click", () => turn(-5));
  $("more").addEventListener("click", () => turn(5));

  sprite.addEventListener("load", draw);
  window.addEventListener("resize", resize);
  resize();
})();
