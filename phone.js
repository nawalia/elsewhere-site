// The working demo at the top of elsewheres.live: Elsewhere's map screen on an
// iPhone. Tap anywhere on the map and the pin goes there, the status goes
// Setting, Applied, Holding, and the timer runs, the way the real app behaves.
// "Back to real" returns to the blue dot. Left alone, it demonstrates itself.

(() => {
  const screen = document.querySelector(".screen");
  if (!screen) return;
  const canvas = screen.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const status = screen.querySelector(".app-status");
  const statusWord = status.querySelector("b");
  const statusSmall = status.querySelector("small");
  const coordsLine = screen.querySelector(".app-coords");
  const button = screen.querySelector(".app-btn");
  const hint = screen.querySelector(".tap-hint");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let W = 0, H = 0, DPR = 1;

  // The map is real satellite imagery (USGS / USDA NAIP, Davis), like the app's
  // Apple satellite map. It is mirrored into a 2x2 tile so it repeats without seams.
  let tile = null;
  const TILE_SCALE = 0.5;           // the photo at half size; one tile pixel is one map unit
  const img = new Image();
  img.onload = () => {
    const w = Math.round(img.width * TILE_SCALE), h = Math.round(img.height * TILE_SCALE);
    tile = document.createElement("canvas"); tile.width = w * 2; tile.height = h * 2;
    const t = tile.getContext("2d");
    for (const [fx, fy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      t.setTransform(fx, 0, 0, fy, fx < 0 ? w * 2 : 0, fy < 0 ? h * 2 : 0);
      t.drawImage(img, 0, 0, w, h);
    }
  };
  img.src = "/aerial-davis.jpg";
  function build() {}

  // Map units are metres from the user's real spot; shown as coordinates near Davis.
  const real = { x: 0, y: 0 };
  const view = { x: 0, y: 0 };
  let aim = { x: 0, y: 0 };
  let pin = null, pinDrop = 0, ring = 0;
  let phase = "real", since = 0, phaseAt = 0;
  let touched = false;
  const ORIGIN = { lat: 38.5449, lon: -121.7405 };
  const toLL = (p) => (ORIGIN.lat - p.y / 111320).toFixed(5) + ", " + (ORIGIN.lon + p.x / 87120).toFixed(5);

  function size() {
    const r = screen.getBoundingClientRect();
    DPR = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = W * DPR; canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  const toScreen = (p) => ({ x: W / 2 + (p.x - view.x) * 1.4, y: H * 0.46 + (p.y - view.y) * 1.4 });
  const toWorld = (sx, sy) => ({ x: view.x + (sx - W / 2) / 1.4, y: view.y + (sy - H * 0.46) / 1.4 });

  function show(word, detail, kind) {
    statusWord.textContent = word;
    statusSmall.textContent = detail || "";
    status.classList.toggle("held", kind === "held");
    status.classList.toggle("busy", kind === "busy");
  }

  function setAt(world, now) {
    pin = world; pinDrop = now; ring = 0;
    phase = "setting"; phaseAt = now;
    aim = { x: world.x, y: world.y };
    show("Setting…", "", "busy");
    coordsLine.textContent = toLL(world);
    button.textContent = "Back to real";
    button.classList.add("real");
    hint.classList.add("gone");
  }

  function backToReal(now) {
    pin = null; phase = "real"; phaseAt = now;
    aim = { x: real.x, y: real.y };
    show("Using your real location", "", null);
    coordsLine.textContent = "Tap the map to pick a place";
    button.textContent = "Set";
    button.classList.remove("real");
    if (!touched) hint.classList.remove("gone");
  }

  function update(now) {
    if (phase === "setting" && now - phaseAt > 650) { phase = "applied"; phaseAt = now; since = now; ring = now; show("Applied", "", "held"); }
    if (phase === "applied" && now - phaseAt > 1300) { phase = "holding"; }
    if (phase === "holding") {
      const s = Math.floor((now - since) / 1000);
      show("Holding · " + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"), "", "held");
    }
    const k = Math.hypot(aim.x - view.x, aim.y - view.y) > 600 ? 0.035 : 0.08;
    view.x += (aim.x - view.x) * k;
    view.y += (aim.y - view.y) * k;
  }

  // Apple Maps' red marker, with its label underneath, as the app shows it.
  function drawPin(x, y, s, alpha) {
    ctx.globalAlpha = alpha;
    const r = 13 * s, cy = y - 22 * s;
    ctx.beginPath(); ctx.ellipse(x, y + 1, 5 * s, 2 * s, 0, 0, Math.PI * 2); ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 1.6 * s, cy + r - 1); ctx.lineTo(x, y); ctx.lineTo(x + 1.6 * s, cy + r - 1); ctx.closePath(); ctx.fillStyle = "#e5e5ea"; ctx.fill();
    ctx.shadowColor = "rgba(0,0,0,0.4)"; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
    ctx.beginPath(); ctx.arc(x, cy, r, 0, Math.PI * 2); ctx.fillStyle = "#ff3b30"; ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = 1.5; ctx.strokeStyle = "#fff"; ctx.stroke();
    // the pin glyph inside
    ctx.beginPath(); ctx.arc(x, cy - 2 * s, 4 * s, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill();
    ctx.fillRect(x - 1 * s, cy - 2 * s, 2 * s, 8 * s);
    ctx.font = "600 11px -apple-system, 'SF Pro Text', sans-serif"; ctx.textAlign = "center";
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.75)"; ctx.strokeText("Selected", x, y + 15);
    ctx.fillStyle = "#fff"; ctx.fillText("Selected", x, y + 15);
    ctx.globalAlpha = 1;
  }

  function draw(now) {
    const Z = 1.4;
    ctx.fillStyle = "#2b3a2c"; ctx.fillRect(0, 0, W, H);
    if (tile) {
      const tw = tile.width, th = tile.height;
      const left = view.x - W / 2 / Z, top = view.y - H * 0.46 / Z;
      const ox = Math.floor(left / tw) * tw, oy = Math.floor(top / th) * th;
      for (let x = ox; x < left + W / Z; x += tw)
        for (let y = oy; y < top + H / Z; y += th)
          ctx.drawImage(tile, W / 2 + (x - view.x) * Z, H * 0.46 + (y - view.y) * Z, tw * Z, th * Z);
      // a touch darker, like the hybrid map under labels and controls
      ctx.fillStyle = "rgba(0, 0, 0, 0.12)"; ctx.fillRect(0, 0, W, H);
    }

    // The real location: Apple's blue dot, greyed while elsewhere.
    const d = toScreen(real);
    ctx.beginPath(); ctx.arc(d.x, d.y, 22, 0, Math.PI * 2); ctx.fillStyle = pin ? "rgba(142, 142, 147, 0.18)" : "rgba(10, 132, 255, 0.2)"; ctx.fill();
    ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowBlur = 5;
    ctx.beginPath(); ctx.arc(d.x, d.y, 9, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.beginPath(); ctx.arc(d.x, d.y, 6.5, 0, Math.PI * 2); ctx.fillStyle = pin ? "#8e8e93" : "#0a84ff"; ctx.fill();

    if (pin) {
      const p = toScreen(pin);
      if (ring) {
        const age = (now - ring) / 1400;
        if (age < 1) { ctx.beginPath(); ctx.arc(p.x, p.y, 10 + age * 70, 0, Math.PI * 2); ctx.strokeStyle = `rgba(48, 209, 88, ${1 - age})`; ctx.lineWidth = 2; ctx.stroke(); }
      }
      const t = Math.min(1, (now - pinDrop) / 420);
      const bounce = t < 1 ? (1 - t) * (1 - t) * 60 : 0;
      drawPin(p.x, p.y - bounce, 1, Math.min(1, t * 2));
    }
  }

  // Interaction ------------------------------------------------------------
  let autoAt = 0;
  function tap(clientX, clientY) {
    const r = screen.getBoundingClientRect();
    const sx = clientX - r.left, sy = clientY - r.top;
    const sheetTop = screen.querySelector(".app-sheet").getBoundingClientRect().top - r.top;
    if (sy < H * 0.2 || sy > sheetTop - 6) return;    // the search bar and sheet aren't map
    touched = true;
    hint.classList.add("gone");
    setAt(toWorld(sx, sy), performance.now());
  }
  screen.addEventListener("click", (e) => {
    if (e.target === button) return;
    tap(e.clientX, e.clientY);
  });
  button.addEventListener("click", () => {
    touched = true;
    hint.classList.add("gone");
    const now = performance.now();
    if (pin) backToReal(now);
    else setAt({ x: real.x + 260, y: real.y - 180 }, now);
  });

  // Left alone, it shows itself: set, hold, go back, somewhere else.
  const demoSpots = [{ x: 240, y: -210 }, { x: -190, y: 160 }, { x: 120, y: 260 }];
  let demoIndex = 0;
  function attract(now) {
    if (touched || now < autoAt) return;
    if (!pin) { setAt(demoSpots[demoIndex++ % demoSpots.length], now); autoAt = now + 5200; }
    else { backToReal(now); autoAt = now + 1600; }
  }

  // The phone turns towards the pointer, and flattens as the page scrolls.
  const phone = document.querySelector(".iphone");
  let px = 0, py = 0;
  addEventListener("pointermove", (e) => { px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5; }, { passive: true });
  function tilt() {
    if (!phone || still) return;
    const k = Math.min(1, scrollY / (innerHeight * 0.7));
    const narrow = innerWidth < 680;
    const ry = (narrow ? -10 : -22) * (1 - k) + px * 10;
    const rx = (narrow ? 8 : 14) * (1 - k) - py * 8;
    phone.style.setProperty("--ry", ry.toFixed(2) + "deg");
    phone.style.setProperty("--rx", rx.toFixed(2) + "deg");
    phone.style.setProperty("--rz", ((narrow ? 2 : 3) * (1 - k)).toFixed(2) + "deg");
  }

  let running = false;
  function frame(now) {
    attract(now); update(now); draw(now); tilt();
    if (running) requestAnimationFrame(frame);
  }
  build(); size(); backToReal(0);
  addEventListener("resize", size);
  autoAt = performance.now() + 2600;
  if (still) {
    setAt(demoSpots[0], 0); phase = "holding"; since = 0; update(1000); draw(1000);
  } else {
    // Only animate while the phone is on screen.
    new IntersectionObserver(([e]) => {
      const was = running; running = e.isIntersecting;
      if (running && !was) requestAnimationFrame(frame);
    }).observe(screen);
  }
})();

// The headline rises in once the fonts are ready, then sections as they arrive.
(() => {
  // The opening plays once per visit, then gets out of the way.
  const loader = document.querySelector(".loader");
  let went = false;
  const go = () => {
    if (went) return; went = true;
    const reveal = () => { document.body.classList.add("ready"); if (loader) loader.classList.add("done"); };
    if (loader && !document.documentElement.classList.contains("no-loader")) {
      sessionStorage.setItem("seenIntro", "1");
      setTimeout(reveal, 1150);
      setTimeout(() => loader.remove(), 2200);
    } else reveal();
  };
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(go));
  setTimeout(go, 900);

  const items = document.querySelectorAll(".reveal, .mask");
  if (!("IntersectionObserver" in window)) { items.forEach((el) => el.classList.add("in")); return; }
  const seen = new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add("in"); seen.unobserve(entry.target); }
  }, { rootMargin: "0px 0px -8% 0px" });
  items.forEach((el) => seen.observe(el));

  const header = document.querySelector("header");
  addEventListener("scroll", () => header && header.classList.toggle("solid", scrollY > 30), { passive: true });

  // Early supporter spots left: 20 in all; the server counts every sale (Polar) and the page follows. If it can't
  // tell, the page keeps the number it shows. At 0 the deal is closed.
  const spots = document.querySelectorAll("[data-founder-left]");
  if (spots.length) {
    fetch("https://elsewhere-api.elsewheres.workers.dev/v1/founder-spots").then((r) => r.json()).then((d) => {
      if (typeof d.left !== "number") return;
      spots.forEach((el) => {
        el.textContent = d.left;
        if (d.left > 0) return;
        el.textContent = "0";
        const box = el.closest(".supporter");
        const buy = box && box.querySelector("a.btn");
        if (buy) { buy.textContent = "Sold out"; buy.removeAttribute("href"); buy.removeAttribute("data-polar-checkout"); buy.classList.add("ghost"); buy.style.pointerEvents = "none"; }
      });
    }).catch(() => {});
  }

  // Countdown to the launch, then to the price rise. Real dates only.
  for (const el of document.querySelectorAll("[data-countdown]")) {
    const launch = new Date("2026-12-05T00:00:00-08:00"), rise = new Date("2027-02-01T00:00:00-08:00");
    const tick = () => {
      const now = new Date();
      const [target, what] = now < launch ? [launch, "until launch"] : now < rise ? [rise, "until prices go up"] : [null, ""];
      if (!target) { el.textContent = ""; return; }
      const s = Math.max(0, Math.floor((target - now) / 1000));
      el.textContent = `${Math.floor(s / 86400)}d ${String(Math.floor(s / 3600) % 24).padStart(2, "0")}h ${String(Math.floor(s / 60) % 60).padStart(2, "0")}m ${what}`;
    };
    tick(); setInterval(tick, 30000);
  }
})();

// A visit count, no cookies: only the page and the site that linked here.
(() => {
  try {
    // Elsewhere's own backend (worker/ in the app repo). Plain text, so no extra preflight request.
    const API = "https://elsewhere-api.elsewheres.workers.dev";
    // Only the real site counts: previews on a computer (localhost) were showing up as visits (4 Dec).
    const real = /(^|\.)elsewheres\.live$/.test(location.hostname);
    const count = (path) => real && fetch(API + "/v1/visit", {
      method: "POST", keepalive: true, headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ path: path.slice(0, 200), referrer }),
    }).catch(() => {});
    // Which post or link sent them: elsewheres.live/?ref=tiktok1 (no cookies, nothing personal).
    const source = () => { const q = new URLSearchParams(location.search); const r = q.get("ref") || q.get("utm_source"); return r ? "?ref=" + r.replace(/[^\w-]/g, "").slice(0, 30) : ""; };
    let referrer = null;
    try { const r = new URL(document.referrer); if (r.host !== location.host) referrer = r.host; } catch {}
    count(location.pathname + source());
    window.elsewhereCount = (path) => count(path + source());
    // Downloads count as their own event, so visits and downloads can be compared per source.
    for (const a of document.querySelectorAll('a[href$=".zip"], a[href$=".dmg"]')) {
      // Elsewhere for Mac and the plain installer are counted apart (both start "/event/download").
      const which = a.getAttribute("href").includes("Elsewhere-for-Mac") ? "/event/download-mac-app" : "/event/download-mac";
      a.addEventListener("click", () => count(which + source()));
    }
    // Video plays: once per video per visit, e.g. /event/play-how-it-works.
    for (const v of document.querySelectorAll("video")) {
      const name = ((v.querySelector("source") || v).getAttribute("src") || "video").split("/").pop().replace(/\.\w+$/, "");
      v.addEventListener("play", () => count("/event/play-" + name + source()), { once: true });
    }
  } catch {}
})();

// Scroll-driven depth: the floating phones turn and spread, the poster grows,
// and the counted numbers tick up when they arrive. Plain math, no library.
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const scenes = [...document.querySelectorAll("[data-scroll]")];
  const minis = [...document.querySelectorAll("[data-float]")];
  const poster = document.querySelector(".poster");
  let px = 0;
  addEventListener("pointermove", (e) => { px = e.clientX / innerWidth - 0.5; }, { passive: true });
  const progress = (el) => {
    const r = el.getBoundingClientRect();
    return Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));
  };
  function frame() {
    if (!still && innerWidth > 680) {
      const stage = document.getElementById("screens");
      if (stage) {
        const p = progress(stage);
        for (const m of minis) {
          const k = Number(m.dataset.float);
          const spread = 150 + p * 190;
          m.style.setProperty("--x", (k * spread) + "px");
          m.style.setProperty("--z", (k === 0 ? 60 : -40) + "px");
          m.style.setProperty("--y", ((k === 0 ? -20 : 30) - p * 30) + "px");
          m.style.setProperty("--ry", (k * -24 * (1 - p) + k * -8 + px * 14) + "deg");
          m.style.setProperty("--rx", (10 * (1 - p)) + "deg");
        }
      }
      if (poster) poster.style.setProperty("--p", Math.min(1, progress(poster.parentElement) * 1.6).toFixed(3));
    }
    requestAnimationFrame(frame);
  }
  if (scenes.length) requestAnimationFrame(frame);

  const counters = document.querySelectorAll("[data-count]");
  const seen = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      seen.unobserve(entry.target);
      const el = entry.target, end = Number(el.dataset.count);
      if (still) continue;
      const t0 = performance.now();
      const tick = (now) => {
        const t = Math.min(1, (now - t0) / 1400), eased = 1 - Math.pow(1 - t, 3);
        el.textContent = Math.round(end * eased).toLocaleString("en-US");
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }, { threshold: 0.4 });
  counters.forEach((el) => seen.observe(el));
})();

// Section links scroll smoothly and leave the address clean (no '#').
(() => {
  for (const link of document.querySelectorAll("[data-section]")) {
    link.addEventListener("click", (e) => {
      const target = document.getElementById(link.dataset.section);
      if (!target) return;                         // not on this page: follow the link
      e.preventDefault();
      target.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
  }
  // Arriving from another page at /#founder: scroll there, then tidy the address.
  if (location.hash) {
    const target = document.getElementById(location.hash.slice(1));
    if (target) setTimeout(() => target.scrollIntoView(), 50);
    history.replaceState(null, "", location.pathname + location.search);
  }
})();

// "Install" anywhere on the site opens the three ways to get Elsewhere, so nobody lands on a
// download that doesn't fit them (Nimit, 3 Dec: "three options, on your phone itself, the mac app,
// and the mac installer for iphone only"). On the Install page itself it just scrolls to them.
(() => {
  const links = [...document.querySelectorAll('a[href="/install"]')].filter((a) => !a.closest(".chooser"));
  if (!links.length) return;
  const onInstallPage = /^\/install(\.html)?\/?$/.test(location.pathname);
  let sheet;
  const build = () => {
    sheet = document.createElement("div");
    sheet.className = "chooser";
    sheet.hidden = true;
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-label", "Ways to get Elsewhere");
    sheet.innerHTML = `
      <div class="sheet">
        <div class="top"><h2>How do you want to get it?</h2><button class="close" type="button">Close</button></div>
        <div class="choices">
          <div class="choice">
            <p class="label"><b>No Mac</b> &nbsp;/&nbsp; soon</p>
            <h3>On your iPhone</h3>
            <p>Straight from Safari, no computer. Join the list to hear the day it works.</p>
            <a class="btn ghost" href="/install#join">Join the list</a>
          </div>
          <div class="choice best">
            <p class="label"><b>Mac</b> &nbsp;/&nbsp; recommended</p>
            <h3>Elsewhere for Mac</h3>
            <p>Installs it on your iPhone, renews it in one click, and sets the location from your Mac.</p>
            <a class="btn blue" href="/download/Elsewhere-for-Mac.dmg" download data-count="/event/download-mac-app">Download</a>
          </div>
          <div class="choice">
            <p class="label"><b>Mac</b> &nbsp;/&nbsp; iPhone only</p>
            <h3>Install Elsewhere</h3>
            <p>Just the installer: puts Elsewhere on your iPhone over the cable.</p>
            <a class="btn ghost" href="/download/Elsewhere-Installer-mac.dmg" download data-count="/event/download-mac">Download</a>
          </div>
        </div>
        <p class="more"><a href="/install">The full install guide</a> &nbsp;/&nbsp; Apple silicon Macs</p>
      </div>`;
    document.body.appendChild(sheet);
    const close = () => { sheet.hidden = true; document.body.style.overflow = ""; };
    sheet.querySelector(".close").addEventListener("click", close);
    sheet.addEventListener("click", (e) => { if (e.target === sheet) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !sheet.hidden) close(); });
    for (const a of sheet.querySelectorAll("a")) {
      a.addEventListener("click", () => {
        if (a.dataset.count && window.elsewhereCount) window.elsewhereCount(a.dataset.count);
        if (!a.hasAttribute("download")) close();
      });
    }
  };
  for (const a of links) {
    a.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      if (onInstallPage) {
        document.getElementById("choices")?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      if (!sheet) build();
      sheet.hidden = false;
      document.body.style.overflow = "hidden";
      sheet.querySelector(".close").focus();
    });
  }
})();
