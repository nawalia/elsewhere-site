// The founder section: when it comes into view, Nimit's things burst out of the photo (dogs, sports,
// surfing, the gym, India, bed, a pin). The photo isn't clickable and no song plays.
(() => {
  const pfp = document.querySelector("[data-pfp]");
  if (!pfp) return;

  const THINGS = ["🐶", "🐕", "🏀", "🏄", "🏋️", "🇮🇳", "🛏️", "📍", "🐾", "⚽", "🐶", "📍", "🌊", "💻", "🔥"];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const burst = () => {
    const r = pfp.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const bits = [];
    for (let i = 0; i < 34; i++) {
      const el = document.createElement("span");
      el.className = "burst-bit";
      el.textContent = THINGS[i % THINGS.length];
      el.setAttribute("aria-hidden", "true");
      document.body.append(el);
      // Up and across the page, away from the nearer edge, so nothing flies straight off screen.
      const aim = cx < innerWidth / 2 ? -Math.PI / 3 : -2 * Math.PI / 3;
      const angle = aim + (Math.random() - 0.5) * Math.PI * 0.85;
      const speed = 420 + Math.random() * 520;
      bits.push({ el, x: cx, y: cy, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
                  spin: (Math.random() - 0.5) * 720, size: 18 + Math.random() * 22, delay: Math.random() * 0.12 });
    }
    pfp.classList.add("pop");
    setTimeout(() => pfp.classList.remove("pop"), 700);
    const start = performance.now();
    const step = (now) => {
      const t = (now - start) / 1000;
      let alive = false;
      for (const b of bits) {
        const s = Math.max(0, t - b.delay);
        const life = 1.9;
        if (s > life) { b.el.remove(); continue; }
        alive = true;
        const x = b.x + b.vx * s;
        const y = b.y + b.vy * s + 900 * s * s;  // gravity
        const scale = Math.min(1, s * 6);
        b.el.style.fontSize = b.size + "px";
        b.el.style.opacity = String(Math.max(0, 1 - Math.pow(s / life, 3)));
        b.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${b.spin * s}deg) scale(${scale})`;
      }
      if (alive) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const section = document.getElementById("founder");
  if (!section || !("IntersectionObserver" in window)) return;
  let done = false;
  new IntersectionObserver((entries, watcher) => {
    if (done || !entries.some((e) => e.isIntersecting)) return;
    done = true;
    watcher.disconnect();
    if (!calm) setTimeout(burst, 350);
  }, { threshold: 0.45 }).observe(pfp);
})();
