// The Route section: a small map where you choose how to get somewhere (walk,
// cycle or drive) and watch the trip at that pace. Driving speeds up, brakes
// for corners and waits at a stop, the way the app drives a route.

(() => {
  const root = document.querySelector(".rt");
  if (!root) return;
  const svg = root.querySelector("svg");
  const NS = "http://www.w3.org/2000/svg";
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Streets and blocks.
  const XS = [70, 200, 330, 460, 590, 720], YS = [70, 170, 270, 370, 450];
  const streets = svg.querySelector(".rt-streets");
  const add = (tag, attrs, parent = streets) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); parent.appendChild(el); return el; };
  const parks = new Set(["1,2", "4,0", "3,3"]);
  for (let i = 0; i < XS.length + 1; i++)
    for (let j = 0; j < YS.length + 1; j++) {
      const x0 = i ? XS[i - 1] : -60, x1 = XS[i] ?? 860, y0 = j ? YS[j - 1] : -60, y1 = YS[j] ?? 540;
      add("rect", { x: x0 + 12, y: y0 + 12, width: Math.max(0, x1 - x0 - 24), height: Math.max(0, y1 - y0 - 24), rx: 6, class: parks.has(i + "," + j) ? "park" : "" });
    }
  for (const x of XS) add("path", { d: `M${x} -20V500`, "stroke-width": x === 330 ? 14 : 9, class: x === 330 ? "major" : "" });
  for (const y of YS) add("path", { d: `M-20 ${y}H820`, "stroke-width": y === 270 ? 14 : 9, class: y === 270 ? "major" : "" });

  // The route, on the streets.
  const PTS = [[70, 450], [70, 270], [330, 270], [330, 170], [590, 170], [590, 70], [720, 70]];
  const d = "M" + PTS.map((p) => p.join(" ")).join("L");
  svg.querySelector(".rt-path").setAttribute("d", d);
  const done = svg.querySelector(".rt-done");
  done.setAttribute("d", d);
  const lens = [0];
  for (let i = 1; i < PTS.length; i++) lens.push(lens[i - 1] + Math.hypot(PTS[i][0] - PTS[i - 1][0], PTS[i][1] - PTS[i - 1][1]));
  const TOTAL = lens[lens.length - 1];
  done.style.strokeDasharray = TOTAL + " " + TOTAL;
  svg.querySelector(".rt-start").setAttribute("transform", `translate(${PTS[0]})`);
  svg.querySelector(".rt-end").setAttribute("transform", `translate(${PTS[PTS.length - 1]})`);
  const meEl = svg.querySelector(".rt-me"), icon = svg.querySelector(".rt-icon");
  function at(s) {
    for (let i = 1; i < PTS.length; i++)
      if (s <= lens[i] || i === PTS.length - 1) {
        const t = Math.min(1, (s - lens[i - 1]) / (lens[i] - lens[i - 1]));
        return [PTS[i - 1][0] + (PTS[i][0] - PTS[i - 1][0]) * t, PTS[i - 1][1] + (PTS[i][1] - PTS[i - 1][1]) * t];
      }
  }
  const toCorner = (s) => { for (let i = 1; i < lens.length - 1; i++) if (lens[i] >= s) return [lens[i] - s, i]; return [TOTAL - s, lens.length - 1]; };

  // The three ways to get there.
  const ICONS = {
    walk: '<circle cx="9" cy="2.6" r="1.6" fill="#fff" stroke="none"/><path d="M8.2 5.5L7 10l-3 4.5M7 10l3 2 1 3.5M8.2 5.5l2.8 2.2 2-.7M8.2 5.5L5.3 7.6 4.6 10"/>',
    cycle: '<circle cx="3.6" cy="11" r="3"/><circle cx="12.4" cy="11" r="3"/><path d="M3.6 11l2.8-6h3.8l2.2 6M6.4 5L8.6 11l1.6-6M5.6 3.4h2.2"/>',
    drive: '<path d="M2 11.5V8.4L4 4.5h8l2 3.9v3.1Z"/><circle cx="5" cy="11.5" r="1.4" fill="#fff" stroke="none"/><circle cx="11" cy="11.5" r="1.4" fill="#fff" stroke="none"/><path d="M4.3 8h7.4"/>',
  };
  const MODES = {
    walk: { word: "Walking", max: 62, desc: "On foot, along real streets, at a walking pace." },
    cycle: { word: "Cycling", max: 150, desc: "By bike, on real roads, at a cycling pace." },
    drive: { word: "Driving", max: 340, desc: "Speeds up, brakes, slows for corners and waits at stops, like a real car." },
  };
  const modeWord = root.querySelector(".rt-eta-mode"), stateWord = root.querySelector(".rt-eta-state"), desc = root.querySelector(".rt-desc");
  let mode = "walk", s = 0, v = 0, waitUntil = 0, waited = false, arrivedAt = 0;
  function setMode(m) {
    mode = m; s = 0; v = 0; waited = false; arrivedAt = 0; waitUntil = 0;
    icon.innerHTML = ICONS[m];
    icon.setAttribute("transform", "translate(-8 -8)");
    modeWord.textContent = MODES[m].word;
    desc.textContent = MODES[m].desc;
    for (const b of root.querySelectorAll(".rt-seg button")) { const on = b.dataset.mode === m; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); }
    if (still) { s = TOTAL * 0.62; place(); stateWord.textContent = "On the way"; }
  }
  for (const b of root.querySelectorAll(".rt-seg button")) b.addEventListener("click", () => setMode(b.dataset.mode));

  function place() {
    const [x, y] = at(s);
    meEl.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    done.style.strokeDashoffset = (TOTAL - s).toFixed(1);
  }

  let last = 0;
  function step(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    const M = MODES[mode];
    if (arrivedAt) {
      if (now - arrivedAt > 1600) { s = 0; v = 0; waited = false; arrivedAt = 0; }
    } else if (now < waitUntil) {
      stateWord.textContent = "Waiting at a stop";
    } else {
      const [gap, corner] = toCorner(s);
      let target = M.max;
      if (mode === "drive") {
        target = M.max * Math.min(1, Math.max(0.18, gap / 140));            // brake into corners
        if (corner === 3 && !waited && gap < 2) { waited = true; v = 0; waitUntil = now + 900; }
        const a = target > v ? 260 : 700;                                     // gentle on the gas, firm on the brake
        v += Math.sign(target - v) * Math.min(Math.abs(target - v), a * dt);
      } else {
        v = M.max * (gap < 14 ? 0.75 : 1);
      }
      s = Math.min(TOTAL, s + v * dt);
      stateWord.textContent = "On the way";
      if (s >= TOTAL) { arrivedAt = now; stateWord.textContent = "Arrived"; }
    }
    place();
    if (running) requestAnimationFrame(step);
  }

  let running = false;
  setMode("walk");
  place();
  if (!still) new IntersectionObserver(([e]) => {
    const was = running; running = e.isIntersecting;
    if (running && !was) { last = 0; requestAnimationFrame(step); }
  }).observe(root);
})();
