// The Find My globe on the landing page: you and your family on a dotted Earth,
// the way Find My shows people. You jump across the world (that is Elsewhere);
// the family moves the ordinary way. Drag to spin it, flick it to throw it,
// tap anywhere on it to send yourself there. Plain canvas, no libraries.

(() => {
  const box = document.querySelector(".fm-globe");
  const LAND = window.GLOBE_LAND;
  if (!box || !LAND) return;
  const canvas = box.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const list = document.querySelector(".fm-people");
  const goBox = document.querySelector(".fm-go");
  const hint = box.querySelector(".fm-hint");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const RAD = Math.PI / 180;

  // Land dots, with their trig worked out once.
  // (Skipping the far south and far north, where the outline data leaves stray bands.)
  const KEEP = [];
  for (let i = 0; i < LAND.length; i += 2) if (LAND[i] > -580 && LAND[i] < 830) KEEP.push(LAND[i], LAND[i + 1]);
  const n = KEEP.length / 2;
  const dLat = new Float32Array(n), dCos = new Float32Array(n), dSin = new Float32Array(n), dLon = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const la = KEEP[i * 2] / 10 * RAD, lo = KEEP[i * 2 + 1] / 10 * RAD;
    dLat[i] = la; dCos[i] = Math.cos(la); dSin[i] = Math.sin(la); dLon[i] = lo;
  }

  // Places, to name where someone is.
  const CITIES = [
    ["Davis, CA", 38.545, -121.74], ["San Francisco", 37.77, -122.42], ["Stockton, CA", 37.95, -121.29], ["Fresno, CA", 36.74, -119.79],
    ["Bakersfield, CA", 35.37, -119.02], ["Los Angeles", 34.05, -118.24], ["Seattle", 47.61, -122.33], ["Las Vegas", 36.17, -115.14],
    ["Denver", 39.74, -104.99], ["Grand Junction, CO", 39.06, -108.55], ["Richfield, UT", 38.77, -112.08], ["St. George, UT", 37.1, -113.58], ["Salt Lake City", 40.76, -111.89], ["Chicago", 41.88, -87.63], ["New York", 40.71, -74.0], ["Boston", 42.36, -71.06], ["Miami", 25.76, -80.19],
    ["Mexico City", 19.43, -99.13], ["Toronto", 43.65, -79.38], ["Vancouver", 49.28, -123.12], ["Honolulu", 21.31, -157.86], ["Anchorage", 61.22, -149.9],
    ["Rio de Janeiro", -22.91, -43.17], ["São Paulo", -23.55, -46.63], ["Buenos Aires", -34.6, -58.38], ["Lima", -12.05, -77.04], ["Bogotá", 4.71, -74.07],
    ["Reykjavík", 64.15, -21.94], ["London", 51.51, -0.13], ["Paris", 48.86, 2.29], ["Madrid", 40.42, -3.7], ["Lisbon", 38.72, -9.14], ["Rome", 41.9, 12.5],
    ["Berlin", 52.52, 13.4], ["Stockholm", 59.33, 18.07], ["Moscow", 55.76, 37.62], ["Istanbul", 41.01, 28.98], ["Cairo", 30.04, 31.24], ["Lagos", 6.52, 3.38],
    ["Nairobi", -1.29, 36.82], ["Cape Town", -33.92, 18.42], ["Dubai", 25.2, 55.27], ["Mumbai", 19.08, 72.88], ["Pune", 18.52, 73.86], ["Ahmedabad", 23.02, 72.57],
    ["Jaipur", 26.91, 75.79], ["Delhi", 28.61, 77.21], ["Bengaluru", 12.97, 77.59], ["Bangkok", 13.76, 100.5], ["Singapore", 1.35, 103.82], ["Jakarta", -6.2, 106.85],
    ["Hong Kong", 22.32, 114.17], ["Shanghai", 31.23, 121.47], ["Beijing", 39.9, 116.4], ["Seoul", 37.57, 126.98], ["Tokyo", 35.66, 139.75], ["Manila", 14.6, 120.98],
    ["Sydney", -33.87, 151.21], ["Melbourne", -37.81, 144.96], ["Perth", -31.95, 115.86], ["Auckland", -36.85, 174.76], ["McMurdo, Antarctica", -77.85, 166.67],
  ];
  const vec = (lat, lon) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
  const ll = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [Math.asin(v[2] / l) / RAD, Math.atan2(v[1], v[0]) / RAD]; };
  const angle = (a, b) => { const A = vec(a[0], a[1]), B = vec(b[0], b[1]); return Math.acos(Math.min(1, Math.max(-1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2]))); };
  const slerp = (a, b, t) => {
    const A = vec(a[0], a[1]), B = vec(b[0], b[1]), w = angle(a, b);
    if (w < 1e-6) return a.slice();
    const s = Math.sin(w), ka = Math.sin((1 - t) * w) / s, kb = Math.sin(t * w) / s;
    return ll([A[0] * ka + B[0] * kb, A[1] * ka + B[1] * kb, A[2] * ka + B[2] * kb]);
  };
  const miles = (a, b) => angle(a, b) * 3958.8;
  function placeName(p) {
    let best = null, bd = 1e9;
    for (const c of CITIES) { const d = miles(p, [c[1], c[2]]); if (d < bd) { bd = d; best = c[0]; } }
    if (bd < 25) return best;
    if (bd < 260) return "Near " + best;
    // far from every named city: land or water?
    const v = vec(p[0], p[1]);
    for (let i = 0; i < n; i++) {
      const c = dCos[i], x = c * Math.cos(dLon[i]), y = c * Math.sin(dLon[i]), z = dSin[i];
      if (x * v[0] + y * v[1] + z * v[2] > 0.9995) return "Somewhere remote";
    }
    return "Open ocean";
  }

  // The people. Your family moves the ordinary way; you move with Elsewhere.
  const route = (pts, seconds) => ({ pts, seconds });
  const people = [
    { id: "me", name: "You", initials: "Me", color: ["#6f86ff", "#4f69f2"], pos: [38.545, -121.74], skin: "#f1c27d", hair: "#3b2a20", battery: 82 },
    { id: "mom", name: "Mom", initials: "M", color: ["#ff7aa8", "#e0457b"], home: [38.553, -121.73], skin: "#e0ac69", hair: "#6b3e26", battery: 64, since: 47,
      route: route([[38.553, -121.73], [38.56, -121.76], [38.545, -121.75], [38.553, -121.73]], 40) },
    { id: "dad", name: "Dad", initials: "D", color: ["#ffb340", "#f08a00"], skin: "#c68642", hair: "#222", battery: 41, moving: "Driving",
      route: route([[39.74, -104.99], [39.06, -108.55], [38.77, -112.08], [37.1, -113.58], [36.17, -115.14]], 46) },
    { id: "maya", name: "Maya", initials: "MA", color: ["#4cd97b", "#20a852"], skin: "#ffdbac", hair: "#d9a441", battery: 93, moving: "In flight",
      away: "In flight over the Atlantic",
      route: route([[40.71, -74.0], [51.51, -0.13]], 70) },
    { id: "leo", name: "Leo", initials: "L", color: ["#c58bff", "#9a52f0"], skin: "#8d5524", hair: "#111", battery: 57, moving: "On a train",
      route: route([[19.08, 72.88], [23.02, 72.57], [26.91, 75.79], [28.61, 77.21]], 52) },
  ];
  const me = people[0];
  // Travel along a route and back again, at an even speed.
  for (const p of people) {
    if (!p.route) continue;
    const legs = [];
    let total = 0;
    for (let i = 1; i < p.route.pts.length; i++) { const a = angle(p.route.pts[i - 1], p.route.pts[i]); legs.push(a); total += a; }
    p.legs = legs; p.total = total;
    p.at = (t) => {
      let u = ((t / p.route.seconds) % 2 + 2) % 2;
      if (u > 1) u = 2 - u;
      u = u * u * (3 - 2 * u) * 0.15 + u * 0.85;   // a little slower at each end
      let d = u * total;
      for (let i = 0; i < legs.length; i++) {
        if (d <= legs[i] || i === legs.length - 1) return slerp(p.route.pts[i], p.route.pts[i + 1], Math.min(1, d / legs[i]));
        d -= legs[i];
      }
    };
    p.pos = p.at(0);
  }

  // Where you go when left alone, and the buttons to send yourself.
  const TOUR = [["Paris", 48.8584, 2.2945], ["Tokyo", 35.6586, 139.7454], ["Reykjavík", 64.1466, -21.9426], ["Cape Town", -33.9249, 18.4241],
    ["New York", 40.758, -73.9855], ["Sydney", -33.8568, 151.2153], ["Davis, CA", 38.545, -121.74]];
  let tourAt = 0, userAt = -1e9;
  let flight = null;   // { from, to, t0, dur }
  let landedAt = -1e9;
  let meLabel = "Davis, CA";
  function sendMe(to, label, now) {
    const from = me.pos.slice();
    const dur = still ? 0 : 900 + angle(from, to) / Math.PI * 1100;
    flight = { from, to, t0: now, dur };
    meLabel = label || placeName(to);
    focus = me; focusUntil = 0;
    renderList();
  }

  if (goBox) {
    for (const [name, lat, lon] of TOUR) {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = name === "Davis, CA" ? "Home" : name;
      b.addEventListener("click", () => {
        userAt = performance.now();
        for (const o of goBox.children) o.classList.toggle("on", o === b);
        sendMe([lat, lon], name === "Davis, CA" ? "Davis, CA" : name, performance.now());
      });
      goBox.appendChild(b);
    }
  }

  // The view: which way the globe faces, and how fast it is spinning.
  const view = { lon: -110, lat: 28 }, vel = { lon: 0, lat: 0 };
  let focus = me, focusUntil = 0;
  let W = 0, DPR = 1, R = 0, CX = 0, CY = 0;
  function size() {
    const r = box.getBoundingClientRect();
    DPR = Math.min(devicePixelRatio || 1, 2);
    W = r.width;
    canvas.width = W * DPR; canvas.height = W * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    R = W * 0.4; CX = W / 2; CY = W * 0.47;
  }

  // Latitude/longitude to the screen; z > 0 faces us.
  let cp = 1, sp = 0, lon0 = 0;
  function frameSetup() { lon0 = view.lon * RAD; cp = Math.cos(view.lat * RAD); sp = Math.sin(view.lat * RAD); }
  function project(lat, lon, lift) {
    const la = lat * RAD, dl = lon * RAD - lon0, c = Math.cos(la);
    const x = c * Math.sin(dl), y = Math.sin(la), z0 = c * Math.cos(dl);
    const yy = y * cp - z0 * sp, z = y * sp + z0 * cp, k = R * (1 + (lift || 0));
    return { x: CX + x * k, y: CY - yy * k, z };
  }
  function unproject(sx, sy) {
    const x = (sx - CX) / R, yy = -(sy - CY) / R, q = x * x + yy * yy;
    if (q > 1) return null;
    const z = Math.sqrt(1 - q);
    const y = yy * cp + z * sp, z0 = -yy * sp + z * cp;
    return [Math.asin(y) / RAD, ((lon0 + Math.atan2(x, z0)) / RAD + 540) % 360 - 180];
  }

  // Dragging, flicking and tapping.
  let drag = null;
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), lt: performance.now(), moved: 0 };
    vel.lon = vel.lat = 0;
    canvas.classList.add("dragging");
    if (hint) hint.style.opacity = "0";
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const now = performance.now(), dt = Math.max(8, now - drag.lt) / 1000;
    const k = 1 / (R * RAD);   // pixels to degrees at the globe's face
    const dx = (e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k;
    view.lon -= dx; view.lat += dy;
    // a little give past the poles, then it springs back
    if (view.lat > 70) view.lat -= (view.lat - 70) * 0.5;
    if (view.lat < -70) view.lat -= (view.lat + 70) * 0.5;
    vel.lon = vel.lon * 0.5 + (-dx / dt) * 0.5; vel.lat = vel.lat * 0.5 + (dy / dt) * 0.5;
    drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy));
    drag.x = e.clientX; drag.y = e.clientY; drag.lt = now;
  });
  const end = (e) => {
    if (!drag) return;
    const now = performance.now();
    if (now - drag.lt > 80) { vel.lon = 0; vel.lat = 0; }       // held still before letting go
    userAt = now;
    if (drag.moved < 6 && now - drag.t < 500 && e.type === "pointerup") {
      const r = canvas.getBoundingClientRect();
      const p = unproject(e.clientX - r.left, e.clientY - r.top);
      if (p) { for (const o of goBox ? goBox.children : []) o.classList.remove("on"); sendMe(p, null, now); }
    } else { focus = me; focusUntil = now + 3500; }
    drag = null; canvas.classList.remove("dragging");
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);

  // Four looks: the same people, drawn the way each app draws people. Drawn to
  // resemble them, not taken from them: no logos, no artwork from the apps.
  const LOOKS = {
    findmy: { title: "People", me: "You", sea: ["#1c2546", "#0d1226", "#070912"], glow: "79,105,242", rim: "rgba(138,155,255,.35)", land: "dots",
      tones: ["rgba(170,182,240,.28)", "rgba(185,196,245,.5)", "rgba(205,213,250,.72)", "rgba(225,230,255,.92)"], arc: "138,155,255" },
    snap: { title: "Friends", me: "Me", sea: ["#86dbfa", "#41ace4", "#2275b8"], glow: "130,215,255", rim: "rgba(255,255,255,.55)", land: "fill",
      tones: ["#86c070", "#9bd083", "#b0dd95", "#c3e7a7"], arc: "255,252,0" },
    life: { title: "Family", me: "You", sea: ["#d6e2ef", "#b3c5da", "#8ea4bf"], glow: "140,90,255", rim: "rgba(255,255,255,.65)", land: "fill",
      tones: ["#e4ddcd", "#ede7d9", "#f4efe4", "#faf7f0"], arc: "123,63,242" },
    google: { title: "Location sharing", me: "You", sea: ["#b8deff", "#9dcdf6", "#7cb4e7"], glow: "120,180,255", rim: "rgba(255,255,255,.65)", land: "fill",
      tones: ["#d9e2cd", "#e3e9d8", "#ecf0e3", "#f4f6ee"], arc: "66,133,244" },
  };
  let look = LOOKS.findmy, lookKey = "findmy";
  const sheet = document.querySelector(".fm");
  const title = document.querySelector(".fm-head b");
  for (const b of document.querySelectorAll(".fm-apps button")) {
    b.addEventListener("click", () => {
      lookKey = b.dataset.look; look = LOOKS[lookKey];
      for (const o of document.querySelectorAll(".fm-apps button")) { o.classList.toggle("on", o === b); o.setAttribute("aria-selected", o === b); }
      if (sheet) sheet.dataset.look = lookKey;
      if (title) title.textContent = look.title;
      if (!still) canvas.animate([{ opacity: 0.35, transform: "scale(0.97)" }, { opacity: 1, transform: "none" }], { duration: 450, easing: "cubic-bezier(.2,.75,.15,1)" });
      renderList();
      if (!running) draw(performance.now());
    });
  }
  // Busy places, glowing on the Snap-style map.
  const HEAT = [[35.68, 139.76, 1], [40.73, -73.99, 1], [51.51, -0.12, 0.9], [34.05, -118.25, 0.8], [48.86, 2.35, 0.8], [-23.55, -46.63, 0.8],
    [19.08, 72.88, 0.9], [37.57, 126.98, 0.7], [25.2, 55.27, 0.6], [-33.87, 151.21, 0.6], [41.88, -87.63, 0.6], [6.52, 3.38, 0.7], [30.04, 31.24, 0.6]];

  // The list, styled as each app's sheet.
  const clock = (ms) => new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase();
  function renderList() {
    if (!list) return;
    list.innerHTML = "";
    for (const p of people) {
      const li = document.createElement("li");
      if (p === me) li.className = "me";
      const flying = p === me && flight && performance.now() - flight.t0 < flight.dur;
      const where = p === me ? (flying ? "Moving with Elsewhere…" : meLabel) : (p.away && !/^(Near )?(New York|London|Boston)/.test(placeName(p.pos)) ? p.away : placeName(p.pos));
      const far = p === me ? "" : Math.round(miles(me.pos, p.pos)).toLocaleString("en-US") + " mi";
      const name = p === me ? look.me : p.name;
      let right;
      if (lookKey === "snap") right = `<b>${p === me ? "Now" : "Just now"}</b>${far}`;
      else if (lookKey === "life") right = `<b><i class="batt" style="--b:${p.battery}%"></i>${p.battery}%</b>${p.moving || (p === me && flying) ? (p.moving || "Moving") : "Since " + clock(p === me ? Date.now() - (landedAt > 0 ? performance.now() - landedAt : 12 * 60000) : Date.now() - p.since * 60000)}`;
      else if (lookKey === "google") right = `<b>${p === me ? "Sharing" : "Updated now"}</b>${far}`;
      else right = `<b>Now</b>${far}`;
      li.innerHTML = `<span class="fm-av" style="background:linear-gradient(160deg,${p.color[0]},${p.color[1]})">${p.initials}</span>` +
        `<span class="fm-who"><b>${name}</b><span>${where}</span></span><span class="fm-when">${right}</span>`;
      li.addEventListener("click", () => { focus = p; focusUntil = performance.now() + 9000; vel.lon = vel.lat = 0; });
      list.appendChild(li);
    }
  }

  // Drawing.
  const FONT = '-apple-system, "SF Pro Text", "Segoe UI", Roboto, sans-serif';
  function pill(text, x, y, bg, fg) {
    ctx.font = `600 11px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "top";
    const tw = ctx.measureText(text).width + 12;
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x - tw / 2, y, tw, 17, 8.5); ctx.fill();
    ctx.fillStyle = fg; ctx.fillText(text, x, y + 3);
    ctx.textBaseline = "alphabetic";
  }
  function initials(p, x, y, r) {
    const g = ctx.createLinearGradient(x, y - r, x, y + r);
    g.addColorStop(0, p.color[0]); g.addColorStop(1, p.color[1]);
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = `600 ${p.initials.length > 1 ? Math.round(r * 0.75) : Math.round(r * 0.9)}px ${FONT}`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(p.initials, x, y + 0.5);
    ctx.textBaseline = "alphabetic";
  }
  const shadow = (blur, dy, a) => { ctx.shadowColor = `rgba(0,0,0,${a})`; ctx.shadowBlur = blur; ctx.shadowOffsetY = dy; };
  const noShadow = () => { ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; };

  function drawAvatar(p, s, now) {
    const x = s.x, y = s.y;
    ctx.globalAlpha = Math.min(1, s.z * 6);
    if (p === me && now - landedAt < 1400) {
      const a = (now - landedAt) / 1400;
      ctx.beginPath(); ctx.arc(x, y, 6 + a * 40, 0, Math.PI * 2); ctx.strokeStyle = `rgba(${look.arc},${1 - a})`; ctx.lineWidth = 2; ctx.stroke();
    }
    const name = p === me ? look.me : p.name;
    if (lookKey === "snap") {
      // a little cartoon person standing on the map
      ctx.beginPath(); ctx.ellipse(x, y, 10, 3.5, 0, 0, Math.PI * 2); ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.fill();
      ctx.fillStyle = "#2d2d3a"; ctx.fillRect(x - 6, y - 7, 5, 7); ctx.fillRect(x + 1, y - 7, 5, 7);
      ctx.fillStyle = p.color[1]; ctx.beginPath(); ctx.roundRect(x - 9, y - 22, 18, 17, 6); ctx.fill();
      ctx.fillStyle = p.skin; ctx.beginPath(); ctx.arc(x, y - 31, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(x, y - 33, 10.5, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
      ctx.fillStyle = "#1d1d1f"; ctx.beginPath(); ctx.arc(x - 3.5, y - 30, 1.4, 0, Math.PI * 2); ctx.arc(x + 3.5, y - 30, 1.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y - 28, 3.2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.strokeStyle = "#1d1d1f"; ctx.lineWidth = 1.3; ctx.stroke();
      shadow(4, 1, 0.25); pill(name, x, y + 5, "#fff", "#111"); noShadow();
    } else if (lookKey === "life") {
      // a purple map pin holding the photo
      const r = 15, cy = y - 27;
      shadow(8, 3, 0.35);
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.bezierCurveTo(x - 5, y - 8, x - r - 2, cy + 10, x - r - 2, cy);
      ctx.arc(x, cy, r + 2, Math.PI, 0);
      ctx.bezierCurveTo(x + r + 2, cy + 10, x + 5, y - 8, x, y);
      ctx.fillStyle = "#7b3ff2"; ctx.fill(); noShadow();
      ctx.beginPath(); ctx.arc(x, cy, r - 1, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill();
      initials(p, x, cy, r - 3);
      pill(name, x, y + 5, "#7b3ff2", "#fff");
    } else if (lookKey === "google") {
      // a round photo with a white edge, centred on the spot
      if (p === me) { ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fillStyle = "rgba(66,133,244,.18)"; ctx.fill(); }
      shadow(6, 2, 0.35);
      ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill(); noShadow();
      initials(p, x, y, 13.5);
      ctx.font = `500 11.5px ${FONT}`; ctx.textAlign = "center";
      ctx.lineWidth = 3; ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.strokeText(name, x, y + 31);
      ctx.fillStyle = "#202124"; ctx.fillText(name, x, y + 31);
    } else {
      // Find My: a photo in a white bubble, pointing at the spot
      const r = 15, ay = y - r - 9;
      ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill();
      shadow(10, 3, 0.5);
      ctx.beginPath(); ctx.moveTo(x - 6, ay + r - 2); ctx.lineTo(x, y - 4); ctx.lineTo(x + 6, ay + r - 2); ctx.closePath(); ctx.fillStyle = "#fff"; ctx.fill();
      ctx.beginPath(); ctx.arc(x, ay, r + 2.5, 0, Math.PI * 2); ctx.fill(); noShadow();
      initials(p, x, ay, r);
      pill(name, x, y + 7, p === me ? "rgba(79,105,242,.92)" : "rgba(28,28,30,.85)", "#fff");
    }
    ctx.globalAlpha = 1;
  }

  function draw(now) {
    ctx.clearRect(0, 0, W, W);
    frameSetup();
    // atmosphere
    const glow = ctx.createRadialGradient(CX, CY, R * 0.9, CX, CY, R * 1.3);
    glow.addColorStop(0, `rgba(${look.glow},.35)`); glow.addColorStop(0.35, `rgba(${look.glow},.12)`); glow.addColorStop(1, `rgba(${look.glow},0)`);
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(CX, CY, R * 1.3, 0, Math.PI * 2); ctx.fill();
    // the sea
    const sea = ctx.createRadialGradient(CX - R * 0.35, CY - R * 0.4, R * 0.1, CX, CY, R);
    sea.addColorStop(0, look.sea[0]); sea.addColorStop(0.7, look.sea[1]); sea.addColorStop(1, look.sea[2]);
    ctx.fillStyle = sea; ctx.beginPath(); ctx.arc(CX, CY, R, 0, Math.PI * 2); ctx.fill();
    // the land: dots for Find My, solid ground for the others
    const solid = look.land === "fill";
    const ds = solid ? R * 0.0235 : Math.max(1.3, R / 190);
    const buckets = [[], [], [], []];
    for (let i = 0; i < n; i++) {
      const dl = dLon[i] - lon0, c = dCos[i];
      const z0 = c * Math.cos(dl), z = dSin[i] * sp + z0 * cp;
      if (z <= (solid ? 0 : 0.02)) continue;
      const yy = dSin[i] * cp - z0 * sp;
      buckets[Math.min(3, (z * 4) | 0)].push(CX + c * Math.sin(dl) * R, CY - yy * R);
    }
    ctx.save(); ctx.beginPath(); ctx.arc(CX, CY, R, 0, Math.PI * 2); ctx.clip();
    for (let b = 0; b < 4; b++) {
      ctx.fillStyle = look.tones[b];
      const a = buckets[b];
      if (solid) { ctx.beginPath(); for (let i = 0; i < a.length; i += 2) { ctx.moveTo(a[i] + ds * 0.62, a[i + 1]); ctx.arc(a[i], a[i + 1], ds * 0.62, 0, Math.PI * 2); } ctx.fill(); }
      else for (let i = 0; i < a.length; i += 2) ctx.fillRect(a[i] - ds / 2, a[i + 1] - ds / 2, ds, ds);
    }
    // light from the top left, shade to the bottom right, on the solid globes
    if (solid) {
      const shade = ctx.createRadialGradient(CX - R * 0.4, CY - R * 0.45, R * 0.1, CX, CY, R * 1.05);
      shade.addColorStop(0, "rgba(255,255,255,.18)"); shade.addColorStop(0.6, "rgba(255,255,255,0)"); shade.addColorStop(1, "rgba(0,20,50,.28)");
      ctx.fillStyle = shade; ctx.fillRect(CX - R, CY - R, R * 2, R * 2);
    }
    // Snap-style heat over busy places
    if (lookKey === "snap") {
      for (const [la, lo, k] of HEAT) {
        const s = project(la, lo);
        if (s.z <= 0) continue;
        const r = R * 0.07 * k * (0.5 + s.z * 0.5) * (1 + 0.06 * Math.sin(now / 600 + la));
        const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
        g.addColorStop(0, "rgba(255,60,40,.75)"); g.addColorStop(0.45, "rgba(255,170,0,.5)"); g.addColorStop(1, "rgba(255,240,0,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Life360-style place: a circle round home
    if (lookKey === "life") {
      const mom = people[1], s = project(mom.home[0], mom.home[1]);
      if (s.z > 0) {
        ctx.beginPath(); ctx.arc(s.x, s.y, 30, 0, Math.PI * 2); ctx.fillStyle = "rgba(123,63,242,.14)"; ctx.fill();
        ctx.strokeStyle = "rgba(123,63,242,.6)"; ctx.lineWidth = 1.5; ctx.stroke();
      }
    }
    ctx.restore();
    // rim
    ctx.beginPath(); ctx.arc(CX, CY, R, 0, Math.PI * 2); ctx.strokeStyle = look.rim; ctx.lineWidth = 1; ctx.stroke();

    // where the family is headed: faint routes
    ctx.setLineDash(lookKey === "google" ? [] : [2, 5]); ctx.lineWidth = lookKey === "google" ? 3 : 1.5;
    for (const p of people) {
      if (!p.route || p.id === "mom") continue;
      ctx.strokeStyle = lookKey === "google" ? "rgba(66,133,244,.55)" : lookKey === "life" ? "rgba(123,63,242,.5)" : p.color[0] + (solid ? "cc" : "66");
      ctx.beginPath();
      let on = false;
      for (let i = 1; i < p.route.pts.length; i++)
        for (let k = 0; k <= 16; k++) {
          const q = slerp(p.route.pts[i - 1], p.route.pts[i], k / 16), s = project(q[0], q[1]);
          if (s.z > 0) { on ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y); on = true; } else on = false;
        }
      ctx.stroke();
    }
    // your jump, arcing over the globe
    if (flight && now - flight.t0 < flight.dur + 700) {
      const t = Math.min(1, (now - flight.t0) / flight.dur);
      const w = angle(flight.from, flight.to), lift = Math.min(0.35, w * 0.22);
      ctx.setLineDash([]); ctx.lineWidth = lookKey === "snap" ? 3 : 2;
      ctx.strokeStyle = `rgba(${look.arc},${t < 1 ? 0.95 : Math.max(0, 1 - (now - flight.t0 - flight.dur) / 700)})`;
      ctx.beginPath();
      let on = false;
      for (let k = 0; k <= 48 * t; k++) {
        const u = k / 48, q = slerp(flight.from, flight.to, u), s = project(q[0], q[1], lift * Math.sin(Math.PI * u));
        if (s.z > -0.1) { on ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y); on = true; } else on = false;
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // the people, back to front
    const shown = [];
    for (const p of people) {
      let lift = 0;
      if (p === me && flight && now - flight.t0 < flight.dur) {
        const t = (now - flight.t0) / flight.dur, w = angle(flight.from, flight.to);
        lift = Math.min(0.35, w * 0.22) * Math.sin(Math.PI * t);
      }
      const s = project(p.pos[0], p.pos[1], lift);
      if (s.z > 0 || (lift && s.z > -0.1)) shown.push([p, s]);
    }
    shown.sort((a, b) => a[1].z - b[1].z);
    for (const [p, s] of shown) drawAvatar(p, { ...s, z: Math.max(s.z, 0.2) }, now);
  }

  // Moving everyone, and turning the globe.
  let last = 0, listAt = 0;
  const t0 = performance.now();
  function update(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    const t = still ? 0 : (now - t0) / 1000;
    for (const p of people) if (p.at) p.pos = p.at(t);
    // you
    if (flight) {
      const u = flight.dur ? Math.min(1, (now - flight.t0) / flight.dur) : 1;
      const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      me.pos = slerp(flight.from, flight.to, e);
      if (u === 1 && landedAt < flight.t0) { landedAt = now; renderList(); }
    }
    // left alone, you keep travelling
    if (!still && now - userAt > 14000 && now > tourAt) {
      const [name, lat, lon] = TOUR[(TOUR.findIndex((c) => c[0] === meLabel) + 1) % TOUR.length];
      if (goBox) for (const o of goBox.children) o.classList.remove("on");
      sendMe([lat, lon], name, now);
      tourAt = now + 6500;
    }
    if (!drag) {
      // thrown: keep spinning, slowing down
      view.lon += vel.lon * dt; view.lat += vel.lat * dt;
      const f = Math.exp(-dt * 1.8); vel.lon *= f; vel.lat *= f;
      if (view.lat > 70) { view.lat += (70 - view.lat) * Math.min(1, dt * 8); vel.lat = Math.min(vel.lat, 0); }
      if (view.lat < -70) { view.lat += (-70 - view.lat) * Math.min(1, dt * 8); vel.lat = Math.max(vel.lat, 0); }
      // once it settles, turn to whoever we are following
      // (after a drag, wait a moment before turning back to you)
      if (focus !== me && now > focusUntil) { focus = me; focusUntil = 0; }
      if (Math.hypot(vel.lon, vel.lat) < 20 && (focus !== me || now > focusUntil)) {
        const tl = focus.pos[1], tb = Math.max(-50, Math.min(55, focus.pos[0] * 0.8));
        const dl = ((tl - view.lon) % 360 + 540) % 360 - 180;
        const k = Math.min(1, dt * (still ? 60 : 1.6));
        view.lon += dl * k; view.lat += (tb - view.lat) * k;
      }
    }
    view.lon = ((view.lon + 540) % 360) - 180;
    if (now - listAt > 1000) { listAt = now; renderList(); }
  }

  let running = false;
  function frame(now) {
    update(now); draw(now);
    if (running) requestAnimationFrame(frame);
  }
  size(); renderList();
  if ("ResizeObserver" in window) new ResizeObserver(() => { size(); if (!running) draw(performance.now()); }).observe(box);
  else addEventListener("resize", size);
  new IntersectionObserver(([e]) => {
    const was = running; running = e.isIntersecting;
    if (running && !was) { last = 0; tourAt = Math.max(tourAt, performance.now() + 2500); requestAnimationFrame(frame); }
  }).observe(box);
})();
