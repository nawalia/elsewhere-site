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

  // An endless city seen from above, like the app's map in dark mode. Every
  // street and block comes from its own grid position, so the map never ends
  // and always looks the same in the same place.
  const STEP = 64;
  const hash = (a, b) => {
    let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const colX = (i) => i * STEP + (hash(i, 7) - 0.5) * 22;
  const rowY = (j) => j * STEP + (hash(11, j) - 0.5) * 22;
  function build() {}

  // Map units are metres from the user's real spot; shown as coordinates near Davis.
  const real = { x: 0, y: 0 };
  const view = { x: 0, y: 0 };
  let aim = { x: 0, y: 0 };
  let pin = null, pinDrop = 0, ring = 0;
  let phase = "real", since = 0, phaseAt = 0;
  let touched = false;
  let ORIGIN = { lat: 38.5449, lon: -121.7405 };
  let placeName = "";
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
    show("Setting…", toLL(world), "busy");
    coordsLine.textContent = toLL(world);
    button.textContent = "Back to real";
    button.classList.add("real");
    hint.classList.add("gone");
  }

  // "Elsewhere, right now": fly to a real place and hold it at its real
  // coordinates. The map travels there (it is endless), the blue dot of the
  // real location is left behind, and Antarctica gets an icy map.
  let palette = "city";
  window.elsewhereDemo = {
    goTo(lat, lon, name) {
      touched = true;
      hint.classList.add("gone");
      const far = { x: view.x + 2200 + Math.random() * 600, y: view.y - 1600 - Math.random() * 600 };
      ORIGIN = { lat: lat + far.y / 111320, lon: lon - far.x / 87120 };
      placeName = name;
      palette = lat < -60 ? "ice" : "city";
      setAt(far, performance.now());
      const phone = document.querySelector(".iphone");
      (phone || document.querySelector(".intro")).scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
    },
  };

  function backToReal(now) {
    placeName = ""; palette = "city"; ORIGIN = { lat: 38.5449, lon: -121.7405 };
    pin = null; phase = "real"; phaseAt = now;
    aim = { x: real.x, y: real.y };
    show("Using your real location", "", null);
    coordsLine.textContent = "Tap the map to pick a place";
    button.textContent = "Set";
    button.classList.remove("real");
    if (!touched) hint.classList.remove("gone");
  }

  function update(now) {
    if (phase === "setting" && now - phaseAt > 650) { phase = "applied"; phaseAt = now; since = now; ring = now; show("Applied", "Every app now sees this place", "held"); }
    if (phase === "applied" && now - phaseAt > 1300) { phase = "holding"; }
    if (phase === "holding") {
      const s = Math.floor((now - since) / 1000);
      show(placeName ? "Holding · " + placeName : "Holding", toLL(pin) + "   " + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"), "held");
    }
    const k = Math.hypot(aim.x - view.x, aim.y - view.y) > 600 ? 0.035 : 0.08;
    view.x += (aim.x - view.x) * k;
    view.y += (aim.y - view.y) * k;
  }

  function drawPin(x, y, s, alpha) {
    ctx.globalAlpha = alpha;
    ctx.beginPath(); ctx.ellipse(x, y, 9 * s, 3.5 * s, 0, 0, Math.PI * 2); ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fill();
    const r = 13 * s, cy = y - 30 * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x - r * 0.4, y - 12 * s, x - r, cy + r * 0.6, x - r, cy);
    ctx.arc(x, cy, r, Math.PI, 0);
    ctx.bezierCurveTo(x + r, cy + r * 0.6, x + r * 0.4, y - 12 * s, x, y);
    ctx.fillStyle = "#ef4b4b"; ctx.fill();
    ctx.beginPath(); ctx.arc(x, cy, r * 0.38, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill();
    ctx.globalAlpha = 1;
  }

  function draw(now) {
    const ice = palette === "ice";
    ctx.fillStyle = ice ? "#c9d6e2" : "#1b1d22"; ctx.fillRect(0, 0, W, H);
    const Z = 1.4;
    const left = view.x - W / 2 / Z, right = view.x + W / 2 / Z;
    const top = view.y - H * 0.46 / Z, bottom = view.y + H * 0.54 / Z;
    const i0 = Math.floor(left / STEP) - 1, i1 = Math.ceil(right / STEP) + 1;
    const j0 = Math.floor(top / STEP) - 1, j1 = Math.ceil(bottom / STEP) + 1;
    const sx = (x) => W / 2 + (x - view.x) * Z, sy = (y) => H * 0.46 + (y - view.y) * Z;

    for (let i = i0; i < i1; i++) {
      for (let j = j0; j < j1; j++) {
        const x0 = colX(i), x1 = colX(i + 1), y0 = rowY(j), y1 = rowY(j + 1);
        const r = hash(i * 31 + 5, j * 17 + 3);
        if (!ice && r < 0.06) {
          ctx.fillStyle = "#1f3a2c";
          ctx.fillRect(sx(x0 + 4), sy(y0 + 4), (x1 - x0 - 8) * Z, (y1 - y0 - 8) * Z);
          continue;
        }
        if (!ice && r > 0.985) {
          ctx.fillStyle = "#1c2c45";
          ctx.fillRect(sx(x0 + 4), sy(y0 + 4), (x1 - x0 - 8) * Z, (y1 - y0 - 8) * Z);
          continue;
        }
        if (ice) continue;   // the ice is mostly empty
        ctx.fillStyle = "#24272e";
        const n = 1 + Math.floor(hash(i, j * 3 + 1) * 3);
        for (let k = 0; k < n; k++) {
          const bx = x0 + 8 + hash(i + k, j) * (x1 - x0 - 30), by = y0 + 8 + hash(i, j + k) * (y1 - y0 - 30);
          ctx.fillRect(sx(bx), sy(by), (12 + hash(k, i + j) * 16) * Z, (10 + hash(j, k + i) * 14) * Z);
        }
      }
    }
    ctx.lineCap = "butt";
    for (let i = i0; i < i1; i++) {
      const major = ((i % 5) + 5) % 5 === 0;
      ctx.beginPath(); ctx.moveTo(sx(colX(i)), 0); ctx.lineTo(sx(colX(i)), H);
      ctx.strokeStyle = ice ? (major ? "#eef3f8" : "rgba(238,243,248,0)") : (major ? "#4a4e5a" : "#353843"); ctx.lineWidth = (major ? 9 : 4) * Z / 1.4; ctx.stroke();
    }
    for (let j = j0; j < j1; j++) {
      const major = ((j % 5) + 5) % 5 === 0;
      ctx.beginPath(); ctx.moveTo(0, sy(rowY(j))); ctx.lineTo(W, sy(rowY(j)));
      ctx.strokeStyle = ice ? (major ? "#eef3f8" : "rgba(238,243,248,0)") : (major ? "#4a4e5a" : "#353843"); ctx.lineWidth = (major ? 9 : 4) * Z / 1.4; ctx.stroke();
    }

    // The real location: the familiar blue dot, greyed while elsewhere.
    const d = toScreen(real);
    ctx.beginPath(); ctx.arc(d.x, d.y, 16, 0, Math.PI * 2); ctx.fillStyle = "rgba(58, 130, 247, 0.18)"; ctx.fill();
    ctx.beginPath(); ctx.arc(d.x, d.y, 8, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill();
    ctx.beginPath(); ctx.arc(d.x, d.y, 6, 0, Math.PI * 2); ctx.fillStyle = pin ? "#7c8596" : "#3a82f7"; ctx.fill();

    if (pin) {
      const p = toScreen(pin);
      if (ring) {
        const age = (now - ring) / 1400;
        if (age < 1) { ctx.beginPath(); ctx.arc(p.x, p.y, 10 + age * 70, 0, Math.PI * 2); ctx.strokeStyle = `rgba(61, 220, 151, ${1 - age})`; ctx.lineWidth = 2; ctx.stroke(); }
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
    if (sy < H * 0.2 || sy > H * 0.74) return;        // the search bar and sheet aren't map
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
  // The aerial photo settles as it scrolls past.
  const ground = document.querySelector("[data-ground]");
  if (ground && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const tick = () => {
      const r = ground.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));
      ground.style.setProperty("--g", p.toFixed(3));
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
})();

// Live local times, from the visitor's own clock only.
(() => {
  const box = document.querySelector("[data-places]");
  if (!box) return;
  const fmt = (tz) => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date());
  const here = document.querySelector("[data-here]");
  const tick = () => {
    if (here) here.textContent = "It's " + fmt(Intl.DateTimeFormat().resolvedOptions().timeZone) + " where you are.";
    for (const b of box.querySelectorAll("button")) b.querySelector("time").textContent = fmt(b.dataset.tz);
  };
  tick(); setInterval(tick, 30000);
  for (const b of box.querySelectorAll("button")) {
    b.addEventListener("click", () => {
      for (const o of box.querySelectorAll("button")) o.classList.toggle("on", o === b);
      const [lat, lon] = b.dataset.ll.split(",").map(Number);
      if (window.elsewhereDemo) window.elsewhereDemo.goTo(lat, lon, b.dataset.name);
    });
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
