// "What your friends see": your dot on a friends' map hops between places. Drawn by us, no map service.
(() => {
  const map = document.querySelector("[data-fmap]");
  if (!map) return;
  const dot = map.querySelector("[data-fdot]");
  const label = map.querySelector("[data-fplace]");
  const stops = [...map.querySelectorAll("[data-city]")].map((el) => {
    const [lat, lon] = el.dataset.ll.split(",").map(Number);
    // Equirectangular, cropped to 72N..48S, inside a margin: the dot and its tag sit above the point.
    const x = 6 + ((lon + 180) / 360) * 88;
    const y = 30 + ((72 - lat) / 120) * 62;
    el.style.left = x + "%";
    el.style.top = y + "%";
    return { name: el.dataset.city, x, y };
  });
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // The hop drawn as a fading arc, in a 100x100 box stretched over the card.
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.classList.add("farc");
  map.prepend(svg);
  const cities = [...map.querySelectorAll("[data-city]")];
  let i = 0;
  let prev = null;
  const go = () => {
    const s = stops[i % stops.length];
    dot.style.left = s.x + "%";
    dot.style.top = s.y + "%";
    label.textContent = s.name;
    cities.forEach((el) => el.classList.toggle("here", el.dataset.city === s.name));
    if (prev && !still) {
      const path = document.createElementNS(ns, "path");
      const mx = (prev.x + s.x) / 2;
      const my = Math.min(prev.y, s.y) - 14;
      path.setAttribute("d", `M${prev.x} ${prev.y} Q${mx} ${my} ${s.x} ${s.y}`);
      svg.append(path);
      setTimeout(() => path.remove(), 2400);
    }
    prev = s;
    i += 1;
  };
  go();
  if (still) return;
  let timer = null;
  // Only runs while the card is on screen.
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !timer) timer = setInterval(go, 2600);
    if (!e.isIntersecting && timer) { clearInterval(timer); timer = null; }
  }).observe(map);
})();
