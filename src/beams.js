/* Animated beams between the Collected, Packed and Delivered steps.
   Vanilla JS + SVG + GSAP port of the idea behind Magic UI's "Animated Beam" (https://github.com/magicuidesign/magicui, MIT).
   A gradient slides along a curved path joining two nodes.
   v12: the pulse also runs under reduced motion (a little slower and softer); it is driven by a timer as well as GSAP's ticker,
   and paused while the steps are off screen. */
const NS = "http://www.w3.org/2000/svg";
const mk = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

export function createBeams({ gsap, container, nodes, reduced }) {
  const svg = container.querySelector("svg.beams");
  let beams = [], visible = true, t0 = performance.now();
  const period = reduced ? 3.6 : 2.9, travel = reduced ? 2.8 : 2.4;

  function build() {
    beams = [];
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const cr = container.getBoundingClientRect(); if (!cr.width || !cr.height) return;
    svg.setAttribute("viewBox", "0 0 " + cr.width + " " + cr.height);
    svg.setAttribute("width", cr.width); svg.setAttribute("height", cr.height);
    const defs = mk("defs"); svg.appendChild(defs);
    const centre = (el) => { const r = el.getBoundingClientRect(); return { x: r.left - cr.left + r.width / 2, y: r.top - cr.top + r.height / 2, r: r.width / 2 }; };
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = centre(nodes[i]), b = centre(nodes[i + 1]);
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
      const p1 = { x: a.x + ux * (a.r + 6), y: a.y + uy * (a.r + 6) }, p2 = { x: b.x - ux * (b.r + 6), y: b.y - uy * (b.r + 6) };
      const curv = Math.min(46, len * 0.16), nx = -uy, ny = ux;
      const horizontal = Math.abs(dx) > Math.abs(dy);
      const cx = (p1.x + p2.x) / 2 + (horizontal ? 0 : curv), cy = (p1.y + p2.y) / 2 + (horizontal ? -curv : 0);
      const d = "M" + p1.x.toFixed(1) + "," + p1.y.toFixed(1) + " Q" + cx.toFixed(1) + "," + cy.toFixed(1) + " " + p2.x.toFixed(1) + "," + p2.y.toFixed(1);
      const id = "beamg" + i;
      const g = mk("linearGradient", { id, gradientUnits: "userSpaceOnUse", x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y });
      [[0, "#F4A917", 0], [0.3, "#F4A917", 1], [0.62, "#FFE2A0", 1], [1, "#FFE2A0", 0]].forEach(([o, c, op]) => g.appendChild(mk("stop", { offset: o, "stop-color": c, "stop-opacity": op })));
      defs.appendChild(g);
      const base = mk("path", { d, class: "beam__base", fill: "none", "stroke-linecap": "round" });
      const glow = mk("path", { d, class: "beam__glow", fill: "none", "stroke-linecap": "round", stroke: "url(#" + id + ")" });
      const core = mk("path", { d, class: "beam__core", fill: "none", "stroke-linecap": "round", stroke: "url(#" + id + ")" });
      if (reduced) { glow.style.opacity = "0.32"; }
      svg.append(base, glow, core);
      beams.push({ g, p1, p2, delay: 0.3 + i * 0.7 });
    }
    render(performance.now());
  }
  const easeIO = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  function render(now) {
    const time = (now - t0) / 1000;
    for (const bm of beams) {
      let lt = (time - bm.delay) % period; if (lt < 0) lt += period;
      const k = lt < travel ? easeIO(lt / travel) : 1;
      const t = -0.5 + 2.05 * k, span = 0.55, s = t - span, e = t;
      const { g, p1, p2 } = bm;
      g.setAttribute("x1", (p1.x + (p2.x - p1.x) * s).toFixed(1)); g.setAttribute("y1", (p1.y + (p2.y - p1.y) * s).toFixed(1));
      g.setAttribute("x2", (p1.x + (p2.x - p1.x) * e).toFixed(1)); g.setAttribute("y2", (p1.y + (p2.y - p1.y) * e).toFixed(1));
    }
  }
  let pausedAt = 0;
  function frame() {
    const now = performance.now();
    const r = container.getBoundingClientRect(), vh = window.innerHeight;
    visible = r.bottom > -120 && r.top < vh + 120;
    if (!visible) { if (!pausedAt) pausedAt = now; return; }
    if (pausedAt) { t0 += now - pausedAt; pausedAt = 0; }
    render(now);
  }
  build();
  new ResizeObserver(() => build()).observe(container);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
  // v13: animation-frame loop (no 50 ms timer steps); a slow watchdog only covers a throttled rAF
  let rafLast = performance.now(), lastDraw = 0;
  const loop = () => { rafLast = performance.now(); frame(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  setInterval(() => { if (performance.now() - rafLast > 300) frame(); }, 120);
  window.__beams = { get n() { return beams.length; }, state: () => beams.map((b) => b.g.getAttribute("x1")) };
  return { rebuild: build };
}
