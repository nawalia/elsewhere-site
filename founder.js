// The founder section: tap the round photo to see it full size, and Nimit's song comes up in Spotify's own
// player (plays legally). Spotify's scripted player needs eval, which the site's security policy refuses, so
// this is the plain embed; it starts on its own where the browser allows, otherwise one tap on its play button.
//
// Nimit, 4 Dec: "make the music automatically play when they scroll down to my founder page ... something crazy
// animated". When the section comes into view, his things burst out of the photo (dogs, the lion, surfing, the
// gym, India, bed, a pin). Browsers never let sound start from scrolling alone: the song starts by itself only if
// the visitor has already tapped or clicked somewhere on the site; otherwise the photo asks for one tap.
(() => {
  const pfp = document.querySelector("[data-pfp]");
  const box = document.querySelector("[data-photo-box]");
  const song = document.querySelector("[data-song]");
  if (!pfp || !box || !song) return;
  const EMBED = "https://open.spotify.com/embed/track/4ZPdLEztrlZqbJkgHNw54L?utm_source=generator&theme=0&autoplay=1";

  const playSong = () => {
    if (!song.hidden) return;
    const f = document.createElement("iframe");
    f.src = EMBED;
    f.width = "100%";
    f.height = "80";
    f.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
    f.loading = "eager";
    f.title = "Nimit's song on Spotify";
    f.style.border = "0";
    song.querySelector("#song-player").append(f);
    song.hidden = false;
    pfp.classList.remove("ask");
    document.dispatchEvent(new Event("elsewhere-hold"));
  };

  pfp.addEventListener("click", () => {
    box.showModal();
    playSong();
  });
  // Tapping outside the photo closes it; the song stays in the small player.
  box.addEventListener("click", (e) => { if (e.target === box) box.close(); });

  const THINGS = ["🐶", "🐕", "🦁", "🏄", "🏋️", "🇮🇳", "🛏️", "📍", "🐾", "🦁", "🐶", "📍", "🌊", "💻", "🔥"];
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
    setTimeout(() => {
      if (!calm) burst();
      const tapped = navigator.userActivation ? navigator.userActivation.hasBeenActive : false;
      if (tapped) playSong(); else pfp.classList.add("ask");
    }, 350);
  }, { threshold: 0.45 }).observe(pfp);
})();
