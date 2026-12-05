// "What your friends see": a globe like the flight map on a plane's seat screen. Drag to spin it; day and
// night sweep across it (one day every 24 s); your dot flies from place to place and the globe follows.
// Our own drawing, no globe library. Land outlines: Natural Earth 1:110m, public domain (land.js).
(() => {
  const box = document.querySelector("[data-fmap]");
  const LAND = window.ELSEWHERE_LAND;
  if (!box || !LAND) return;
  const canvas = document.createElement("canvas");
  canvas.className = "fglobe";
  box.prepend(canvas);
  const ctx = canvas.getContext("2d");
  const dot = box.querySelector("[data-fdot]");
  const labels = [...box.querySelectorAll("[data-fplace]")];
  const dist = box.querySelector("[data-fdist]");
  const setPlace = (name) => {
    labels.forEach((el) => { el.textContent = name; });
    // Find My shows how far each person is: great-circle distance from Davis (where the friends are).
    const a = stops[0], b = stops.find((p) => p.name === name);
    if (dist && b) {
      const d = 6371 * Math.acos(Math.min(1, Math.sin(a.lat) * Math.sin(b.lat) + Math.cos(a.lat) * Math.cos(b.lat) * Math.cos(b.lon - a.lon)));
      dist.textContent = d < 1 ? "with you" : Math.round(d).toLocaleString("en-US") + " km";
    }
  };
  // The app switcher: Find My, Snap Map, Life360, Google Maps (the same trip, each app's look).
  const tabs = [...document.querySelectorAll(".fapps [data-skin]")];
  tabs.forEach((tab) => tab.addEventListener("click", () => {
    box.className = box.className.replace(/\bskin-\w+/, "skin-" + tab.dataset.skin);
    tabs.forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
    requestAnimationFrame(() => aim());
  }));
  const rad = Math.PI / 180;
  const stops = [...box.querySelectorAll("[data-city]")].map((el) => {
    const [lat, lon] = el.dataset.ll.split(",").map(Number);
    return { name: el.dataset.city, lat: lat * rad, lon: lon * rad };
  });
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // The land, painted once onto a flat world map, then wrapped onto the sphere pixel by pixel.
  const TW = 1024, TH = 512;
  const flat = document.createElement("canvas");
  flat.width = TW; flat.height = TH;
  const f = flat.getContext("2d");
  f.fillStyle = "#17407a"; f.fillRect(0, 0, TW, TH);
  f.strokeStyle = "rgba(140, 170, 220, 0.10)"; f.lineWidth = 1;
  for (let lon = -180; lon <= 180; lon += 30) { const x = (lon + 180) / 360 * TW; f.beginPath(); f.moveTo(x, 0); f.lineTo(x, TH); f.stroke(); }
  for (let lat = -60; lat <= 60; lat += 30) { const y = (90 - lat) / 180 * TH; f.beginPath(); f.moveTo(0, y); f.lineTo(TW, y); f.stroke(); }
  f.fillStyle = "#7e9d78";
  for (const ring of LAND) {
    f.beginPath();
    for (let i = 0; i < ring.length; i += 2) {
      const x = (ring[i] + 180) / 360 * TW, y = (90 - ring[i + 1]) / 180 * TH;
      if (i) f.lineTo(x, y); else f.moveTo(x, y);
    }
    f.closePath(); f.fill();
  }
  const tex = f.getImageData(0, 0, TW, TH).data;

  // The globe is drawn at a fixed resolution and scaled up smoothly: fast enough on a phone.
  const N = 420;
  const small = document.createElement("canvas");
  small.width = N; small.height = N;
  const s = small.getContext("2d");
  const img = s.createImageData(N, N);

  let W = 0, H = 0, dpr = 1, R = 0, cx = 0, cy = 0;
  const size = () => {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = canvas.width = Math.round(box.clientWidth * dpr);
    H = canvas.height = Math.round(box.clientHeight * dpr);
    aim();
    R = goal.R; cx = goal.cx; cy = goal.cy;
  };
  // Nimit, 4 Dec: the globe looked too small and the apps' panels covered it (only Snap Map looked fine). In the
  // looks with a panel at the bottom it is drawn bigger and higher, filling the map area above the panel; switching
  // looks glides between the two.
  const goal = { R: 0, cx: 0, cy: 0 };
  function aim() {
    const skin = (box.className.match(/\bskin-(\w+)/) || [])[1];
    const panel = skin && skin !== "snap" ? box.querySelector(".p-" + skin) : null;
    goal.R = Math.min(W, H) * 0.43; goal.cx = W / 2; goal.cy = H / 2;
    if (!panel) return;
    // The app's biggest block (its sheet, list or card), in canvas pixels.
    const home = box.getBoundingClientRect();
    let best = null;
    for (const el of [panel, ...panel.querySelectorAll(":scope > *")]) {
      const r = el.getBoundingClientRect();
      if (el !== panel && (!best || r.width * r.height > best.width * best.height)) best = r;
    }
    if (!best || !best.width) best = panel.getBoundingClientRect();
    const left = (best.left - home.left) * dpr, right = (best.right - home.left) * dpr, top = (best.top - home.top) * dpr;
    if (right - left > W * 0.6) {  // across the bottom: fill the map above it, running on behind it
      const free = Math.max(top, H * 0.3);
      goal.cy = free * 0.56;
      goal.R = Math.max(W * 0.46, free * 0.62);
    } else {  // at the side: fill the map beside it
      const free = W - right;
      goal.cx = right + free / 2;
      goal.R = Math.min(free, H) * 0.47;
    }
  }
  size();
  addEventListener("resize", size);

  // View: the longitude and latitude at the centre of the globe.
  let lon0 = stops[0].lon, lat0 = 20 * rad;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  // Sun: the date's real declination; the hour runs fast so day and night keep moving.
  const start = Date.now();
  const sunAt = (now) => {
    const sim = start + (now - start) * (still ? 0 : 3600);
    const d = new Date(sim);
    const day = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5;
    const dec = 23.44 * rad * Math.sin(2 * Math.PI * (day - 81) / 365);
    const hours = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
    const slon = -(hours - 12) * 15 * rad;
    return [Math.cos(dec) * Math.cos(slon), Math.cos(dec) * Math.sin(slon), Math.sin(dec)];
  };

  const paintGlobe = (sun) => {
    const data = img.data;
    const sl = Math.sin(lat0), cl = Math.cos(lat0);
    let k = 0;
    for (let py = 0; py < N; py++) {
      const y = 1 - (py + 0.5) / N * 2;
      for (let px = 0; px < N; px++, k += 4) {
        const x = (px + 0.5) / N * 2 - 1;
        const r2 = x * x + y * y;
        // A pixel past the rim is painted too; the edge is cut smoothly by a clip when drawn.
        if (r2 > 1.03) { data[k + 3] = 0; continue; }
        const z = Math.sqrt(Math.max(0, 1 - r2));
        const lat = Math.asin(Math.max(-1, Math.min(1, z * sl + y * cl)));
        const lon = lon0 + Math.atan2(x, z * cl - y * sl);
        const u = (((lon / rad + 180) % 360 + 360) % 360) / 360 * (TW - 1) | 0;
        const v = (90 - lat / rad) / 180 * (TH - 1) | 0;
        const t = (v * TW + u) * 4;
        const clat = Math.cos(lat);
        const light = clat * Math.cos(lon) * sun[0] + clat * Math.sin(lon) * sun[1] + Math.sin(lat) * sun[2];
        const day = Math.min(1, Math.max(0, (light + 0.08) / 0.16));
        const edge = 0.55 + 0.45 * z;
        const m = (0.34 + 0.76 * day) * edge;
        data[k] = tex[t] * m + 4 * (1 - day);
        data[k + 1] = tex[t + 1] * m + 8 * (1 - day);
        data[k + 2] = tex[t + 2] * m + 22 * (1 - day);
        data[k + 3] = 255;
      }
    }
    s.putImageData(img, 0, 0);
  };

  // Forward projection; null when the point is on the far side.
  const project = (lat, lon) => {
    const cosc = Math.sin(lat0) * Math.sin(lat) + Math.cos(lat0) * Math.cos(lat) * Math.cos(lon - lon0);
    if (cosc < 0) return null;
    const x = Math.cos(lat) * Math.sin(lon - lon0);
    const y = Math.cos(lat0) * Math.sin(lat) - Math.sin(lat0) * Math.cos(lat) * Math.cos(lon - lon0);
    return [cx + x * R, cy - y * R, cosc];
  };
  const vec = (p) => [Math.cos(p.lat) * Math.cos(p.lon), Math.cos(p.lat) * Math.sin(p.lon), Math.sin(p.lat)];
  // A point a fraction t of the way along the great circle from a to b (how planes fly).
  const along = (a, b, t) => {
    const A = vec(a), B = vec(b);
    const w = Math.acos(Math.min(1, Math.max(-1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2])));
    if (w < 1e-6) return { lat: a.lat, lon: a.lon };
    const p = Math.sin((1 - t) * w) / Math.sin(w), q = Math.sin(t * w) / Math.sin(w);
    const X = p * A[0] + q * B[0], Y = p * A[1] + q * B[1], Z = p * A[2] + q * B[2];
    return { lat: Math.asin(Z), lon: Math.atan2(Y, X) };
  };

  // The trip: hop to the next place every few seconds, flying for 1.4 s.
  let from = stops[0], to = stops[0], leftAt = 0;
  const FLY = 1400, STAY = 2400;
  setPlace(to.name);
  const next = (now) => {
    from = to;
    to = stops[(stops.indexOf(to) + 1) % stops.length];
    leftAt = now;
  };

  // Drag to spin; the globe goes back to following the trip a few seconds after letting go.
  let drag = null, heldUntil = 0;
  canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    lon0 -= (e.clientX - drag.x) * dpr / R;
    lat0 = Math.max(-70 * rad, Math.min(70 * rad, lat0 + (e.clientY - drag.y) * dpr / R));
    drag = { x: e.clientX, y: e.clientY };
    heldUntil = performance.now() + 4000;
  });
  // Scrolling over the globe turns it (4 Dec: up and down scrolled the page instead).
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    lon0 += e.deltaX * 0.004;
    lat0 = Math.max(-70 * rad, Math.min(70 * rad, lat0 - e.deltaY * 0.004));
    heldUntil = performance.now() + 4000;
  }, { passive: false });
  const letGo = () => { drag = null; };
  canvas.addEventListener("pointerup", letGo);
  canvas.addEventListener("pointercancel", letGo);

  const frame = (now) => {
    R += (goal.R - R) * 0.12; cx += (goal.cx - cx) * 0.12; cy += (goal.cy - cy) * 0.12;
    const flying = Math.min(1, (now - leftAt) / FLY);
    const ease = flying < 0.5 ? 2 * flying * flying : 1 - Math.pow(-2 * flying + 2, 2) / 2;
    const here = along(from, to, ease);
    if (!drag && now > heldUntil) {
      lon0 += wrap(here.lon - lon0) * 0.06;
      lat0 += (Math.max(-35 * rad, Math.min(45 * rad, here.lat * 0.7)) - lat0) * 0.06;
    }
    const sun = sunAt(Date.now());
    paintGlobe(sun);

    ctx.clearRect(0, 0, W, H);
    // Thin atmosphere.
    const glow = ctx.createRadialGradient(cx, cy, R * 0.98, cx, cy, R * 1.12);
    glow.addColorStop(0, "rgba(90, 140, 255, 0.35)");
    glow.addColorStop(1, "rgba(90, 140, 255, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.12, 0, Math.PI * 2); ctx.fill();
    ctx.imageSmoothingEnabled = true;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(small, cx - R, cy - R, R * 2, R * 2);
    ctx.restore();

    // Places, with their lights on at night.
    ctx.font = `${11 * dpr}px "General Sans", system-ui, sans-serif`;
    ctx.textAlign = "center";
    for (const p of stops) {
      const pt = project(p.lat, p.lon);
      if (!pt) continue;
      const v = vec(p);
      const night = v[0] * sun[0] + v[1] * sun[1] + v[2] * sun[2] < 0;
      ctx.globalAlpha = Math.min(1, pt[2] * 2);
      ctx.fillStyle = night ? "rgba(255, 214, 120, 0.95)" : "rgba(255, 255, 255, 0.55)";
      ctx.beginPath(); ctx.arc(pt[0], pt[1], (night ? 2.6 : 2) * dpr, 0, Math.PI * 2); ctx.fill();
      if (p !== to) { ctx.fillStyle = "rgba(255, 255, 255, 0.55)"; ctx.fillText(p.name, pt[0], pt[1] + 15 * dpr); }
    }
    ctx.globalAlpha = 1;

    // The flight path behind the dot, fading after it lands.
    const sinceLanding = now - leftAt - FLY;
    if (from !== to && sinceLanding < 1200) {
      ctx.strokeStyle = `rgba(110, 140, 255, ${sinceLanding < 0 ? 0.9 : 0.9 * (1 - sinceLanding / 1200)})`;
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      let pen = false;
      for (let i = 0; i <= 48; i++) {
        const p = along(from, to, (i / 48) * ease);
        const pt = project(p.lat, p.lon);
        if (!pt) { pen = false; continue; }
        if (pen) ctx.lineTo(pt[0], pt[1]); else { ctx.moveTo(pt[0], pt[1]); pen = true; }
      }
      ctx.stroke();
    }

    // Your dot (HTML on top, so the name tag stays crisp).
    const at = project(here.lat, here.lon);
    dot.style.opacity = at ? "1" : "0";
    if (at) { dot.style.left = at[0] / dpr + "px"; dot.style.top = at[1] / dpr + "px"; }
    if (flying >= 1 && labels[0].textContent !== to.name) setPlace(to.name);
    if (!still && now - leftAt > FLY + STAY) next(now);
  };

  let running = false;
  const loop = (now) => { if (!running) return; frame(now); requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !running) { running = true; requestAnimationFrame(loop); }
    if (!e.isIntersecting) running = false;
  }).observe(box);
})();
