/* Delivery route: the line from the nest to your door is drawn as you scroll, with an egg travelling along it.
   Uses Anime.js (https://github.com/juliangarnier/anime, MIT): svg.createDrawable for the line drawing and svg.createMotionPath for the marker.
   v12: runs under reduced motion too (scroll-linked, gentle). Progress is computed from the element's own position on scroll, resize and a timer,
   so it does not depend on ScrollTrigger. If the map is on screen and nothing scrolls for a while, the draw plays once by itself. */
import { createTimeline, svg } from "animejs";

const VARIANTS = {
  wide: { viewBox: "0 0 1200 210", d: "M80 150 C 170 150 180 66 270 66 S 390 150 480 144 S 540 52 640 66 S 760 158 850 142 S 960 62 1050 82 S 1128 150 1150 126", nest: [80, 150], door: [1150, 126], stops: [0, 0.5, 1], labels: ["Nest box", "Packing shed", "Your door"] },
  tall: { viewBox: "0 0 340 460", d: "M70 44 C 70 118 272 100 272 178 S 70 196 70 262 S 272 284 272 346 S 196 396 196 420", nest: [70, 44], door: [196, 420], stops: [0, 0.5, 1], labels: ["Nest box", "Packing shed", "Your door"] },
};
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function createRoute({ gsap, ScrollTrigger, wrap, reduced }) {
  const svgEl = wrap.querySelector("svg"), $ = (s) => svgEl.querySelector(s);
  const drawPath = $("#routeDraw"), basePath = $("#routePath"), egg = $("#routeEgg");
  const stopEls = [...svgEl.querySelectorAll(".rstop")], nestEl = $("#routeNest"), doorEl = $("#routeDoor");
  let tl = null, variant = "", progress = 0, shown = 0;
  const mqNarrow = window.matchMedia("(max-width: 760px)");
  // auto-play fallback state
  let autoDone = false, autoY = 0, lastScrollAt = performance.now(), lastY = window.scrollY, inViewSince = 0;

  function setStops(v) {
    const total = basePath.getTotalLength();
    stopEls.forEach((el, i) => {
      const p = basePath.getPointAtLength(total * v.stops[i]);
      el.dataset.at = v.stops[i];
      el.querySelector("circle").setAttribute("cx", p.x); el.querySelector("circle").setAttribute("cy", p.y);
      const tx = el.querySelector("text"); tx.textContent = v.labels[i];
      const wide = v === VARIANTS.wide;
      tx.setAttribute("x", p.x + (wide ? 0 : (p.x > 170 ? -16 : (i === 0 ? 44 : 16)))); tx.setAttribute("y", p.y + (wide ? (p.y < 100 ? 34 : -22) : 5));
      tx.setAttribute("text-anchor", wide ? "middle" : (p.x > 170 ? "end" : "start"));
    });
    nestEl.setAttribute("transform", "translate(" + v.nest[0] + "," + v.nest[1] + ")");
    doorEl.setAttribute("transform", "translate(" + v.door[0] + "," + v.door[1] + ")");
  }
  function build() {
    const key = mqNarrow.matches ? "tall" : "wide"; if (key === variant && tl) return;
    variant = key; const v = VARIANTS[key];
    if (tl) { tl.revert(); tl = null; }
    svgEl.setAttribute("viewBox", v.viewBox);
    drawPath.setAttribute("d", v.d); basePath.setAttribute("d", v.d);
    wrap.dataset.variant = key;
    setStops(v);
    const motion = svg.createMotionPath(basePath);
    tl = createTimeline({ autoplay: false, defaults: { ease: "linear" } });
    tl.add(svg.createDrawable(drawPath), { draw: ["0 0", "0 1"], duration: 1000 }, 0);
    tl.add(egg, { translateX: motion.translateX, translateY: motion.translateY, duration: 1000 }, 0);
    apply(shown);
  }
  function apply(p) {
    shown = p;
    if (tl) tl.seek(p * 1000);
    stopEls.forEach((el) => el.classList.toggle("is-on", p >= parseFloat(el.dataset.at) - 0.001));
    egg.style.opacity = p <= 0.002 ? "0" : "1";
    wrap.classList.toggle("is-done", p >= 0.995);
  }

  /* scroll progress from geometry: 0 when the map's top is at 92% of the viewport height,
     1 when the map's bottom has risen to 62% of it (well before the map leaves the screen). */
  function geometryProgress() {
    const r = wrap.getBoundingClientRect(), vh = window.innerHeight || document.documentElement.clientHeight;
    if (!vh || (!r.width && !r.height)) return null;           // not laid out yet
    const doc = document.documentElement, maxScroll = doc.scrollHeight - vh;
    let start = r.top + window.scrollY - 0.92 * vh;
    let end = r.bottom + window.scrollY - 0.62 * vh;
    if (end - start < 0.25 * vh) end = start + 0.25 * vh;
    // never ask for more scroll than the page has
    if (end > maxScroll) { end = maxScroll; if (end - start < 0.2 * vh) start = end - 0.2 * vh; }
    return clamp((window.scrollY - start) / (end - start));
  }

  /* v13: one animation-frame loop. The drawn progress eases toward the scroll progress with frame-rate independent damping,
     so wheel notches and the 250 ms checks never show up as steps. Auto-play blends in and out instead of switching. */
  let lastT = performance.now(), lastCheck = 0, autoP = null, autoFrom = 0, autoStart = 0, autoDur = 1, hold = false, vel = 0;
  const easeIO = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  function tick() {
    const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
    if (Math.abs(window.scrollY - lastY) > 0.5) { lastY = window.scrollY; lastScrollAt = now; }
    const g = geometryProgress();
    if (g === null) return;
    progress = g;
    // target: scroll progress, unless auto-play is drawing or has drawn and the user has not scrolled back up
    let target = g;
    if (autoP !== null) {
      const k = Math.min(1, (now - autoStart) / autoDur);
      autoP = autoFrom + (1 - autoFrom) * easeIO(k);
      if (k >= 1) { autoP = null; hold = true; }
    }
    if (hold && window.scrollY < autoY - 2) hold = false;          // scrolled back up: follow the scroll again
    if (autoP !== null) target = Math.max(g, autoP);
    else if (hold) target = Math.max(g, shown, 1);
    if (hold && g >= 0.999) hold = false;
    // critically damped-ish follow: exponential smoothing, frame-rate independent
    const lambda = 9;
    const next = shown + (target - shown) * (1 - Math.exp(-lambda * dt));
    if (Math.abs(target - next) < 0.0004) apply(target); else if (Math.abs(next - shown) > 0.00001) apply(next);
    // fallback check (cheap, ~5 Hz): on screen, idle, not drawn yet -> play the draw once
    if (now - lastCheck > 200) {
      lastCheck = now;
      const r = wrap.getBoundingClientRect(), vh = window.innerHeight;
      const visible = r.top < vh * 0.9 && r.bottom > vh * 0.1;
      if (!visible) { inViewSince = 0; return; }
      if (!inViewSince) inViewSince = now;
      if (!autoDone && shown < 0.98 && autoP === null && now - lastScrollAt > 1600 && now - inViewSince > 1200) {
        autoDone = true; autoY = window.scrollY;
        autoFrom = shown; autoStart = now; autoDur = (reduced ? 3.2 : 2.6) * (1 - shown) * 1000; autoP = shown;
      }
    }
  }

  build();
  apply(0);
  tick();
  window.addEventListener("scroll", tick, { passive: true });
  window.addEventListener("resize", () => { build(); tick(); });
  window.addEventListener("load", tick);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(tick);
  new ResizeObserver(() => { build(); tick(); }).observe(wrap);
  // animation-frame loop, with a slow timer only as a watchdog if rAF is throttled
  let rafLast = performance.now();
  const loop = () => { rafLast = performance.now(); tick(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  setInterval(() => { if (performance.now() - rafLast > 300) tick(); }, 120);
  const onChange = () => { build(); tick(); };
  mqNarrow.addEventListener ? mqNarrow.addEventListener("change", onChange) : mqNarrow.addListener(onChange);
  window.__route = { tick, get progress() { return shown; }, get scrollProgress() { return progress; }, get autoPlayed() { return autoDone; } };
  return { seek: apply };
}
