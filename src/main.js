import "./styles.css";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { createCarton } from "./carton.js";
import { createHen } from "./hen.js";
import { createHen2D } from "./hen2d.js";
import { createBeams } from "./beams.js";
import { createRoute } from "./route.js";

gsap.registerPlugin(ScrollTrigger);

const root = document.documentElement;
const reduced = root.classList.contains("rm");
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };

/* ---------- assets: inlined as base64 in the single file, fetched in dev ---------- */
function b64ToBytes(s) { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
const assetEl = (name) => document.getElementById("asset-" + name.replace(/[^\w]/g, "_"));
async function getAsset(name) {
  const el = assetEl(name);
  if (el) return b64ToBytes(el.textContent.trim()).buffer;
  return (await fetch("./media/" + name)).arrayBuffer();
}
function getUrl(name, type) {
  const el = assetEl(name);
  if (el) return URL.createObjectURL(new Blob([b64ToBytes(el.textContent.trim())], { type }));
  return "./media/" + name;
}

/* ---------- smooth scroll ---------- */
let lenis = null;
if (true) {   // v12: smooth scrolling also under reduced motion, a little quicker and lighter
  // v13: lerp mode (frame-rate independent damping toward the wheel target) instead of a duration tween that restarts on every notch;
  // respectReducedMotion:false keeps the smoothing when Windows "Animation effects" is off (Lenis otherwise jumps straight to each notch).
  lenis = new Lenis({ lerp: 0.085, smoothWheel: true, respectReducedMotion: false });
  lenis.on("scroll", () => { manualQ = false; ScrollTrigger.update(); });
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
function scrollToY(y) { if (lenis) lenis.scrollTo(y, { duration: 1.6 }); else window.scrollTo({ top: y }); }

/* ---------- nav ---------- */
const nav = $("#nav"), hero = $(".hero");
function navState() { nav.classList.toggle("is-solid", window.scrollY > hero.offsetHeight - 90); }
window.addEventListener("scroll", navState, { passive: true }); navState();

/* ---------- hero video ---------- */
const video = $("#heroVideo");
if (video) {   // v12: the hero loop plays under reduced motion too (slow, ambient footage)
  video.src = getUrl("hero-loop.mp4", "video/mp4");
  video.addEventListener("playing", () => video.classList.add("is-on"), { once: true });
  const p = video.play(); if (p && p.catch) p.catch(() => {});
}

/* ---------- WebGL probe (avoids console noise when it is unavailable) ---------- */
const glOK = (() => { try { const c = document.createElement("canvas"); const g = c.getContext("webgl2") || c.getContext("webgl"); if (!g) return false; const x = g.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); return true; } catch (e) { return false; } })();

/* ---------- the hen ----------
   She starts as soon as the model is ready: no dependence on the video, focus, a hidden tab, IntersectionObserver or the scroll position.
   Fallbacks: a watchdog timer keeps her ticking if requestAnimationFrame stalls; if WebGL or the model fails, a 2D SVG hen takes over. */
const henCanvas = $("#henCanvas"), henSay = $("#henSay");
let henApi = null, hen2d = null, henReady = false, henLast = performance.now(), lastTick = performance.now();
function startFallback() {
  if (hen2d || henApi) return;
  try { hen2d = createHen2D({ gsap, heroEl: hero, sayEl: henSay, reduced }); root.classList.add("hen2d"); } catch (e) { console.warn("2D hen failed", e && e.message); }
}
function stopFallback() { if (!hen2d) return; hen2d.destroy(); hen2d = null; root.classList.remove("hen2d"); }
async function initHen() {
  if (!henCanvas) return;
  if (!glOK) { startFallback(); return; }
  const timer = setTimeout(() => { if (!henReady) startFallback(); }, 8000);
  let api = null;
  try { api = await createHen({ canvasEl: henCanvas, heroEl: hero, sayEl: henSay, getAsset, reduced }); }
  catch (e) { console.warn("3D hen unavailable, using the 2D hen:", e && e.message); api = null; }
  clearTimeout(timer);
  if (!api) { startFallback(); return; }
  henApi = api; henReady = true; stopFallback(); root.classList.add("hen");
  const fit = () => henApi && henApi.resize(hero.clientWidth, hero.clientHeight);
  fit(); new ResizeObserver(fit).observe(hero);       // a 0-size init (sandboxed preview) is fixed as soon as the hero gets a size
  window.addEventListener("load", fit); window.addEventListener("resize", fit);
  document.fonts && document.fonts.ready.then(fit);
  henCanvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); root.classList.remove("hen"); if (henApi) henApi.destroy(); henApi = null; henReady = false; startFallback(); });
}
const henTick = () => { const now = performance.now(); const dt = Math.min(0.1, (now - henLast) / 1000); henLast = now; lastTick = now; if (henApi) henApi.update(dt); };
gsap.ticker.add(henTick);
setInterval(() => { if (performance.now() - lastTick > 300) henTick(); }, 66);   // keeps her moving if rAF is throttled
if ("IntersectionObserver" in window && video) {
  new IntersectionObserver((e) => { if (e[0].isIntersecting) { const pp = video.play(); if (pp && pp.catch) pp.catch(() => {}); } else video.pause(); }, { rootMargin: "80px 0px 80px 0px" }).observe(hero);
}
initHen();

/* ---------- the carton ---------- */
const stage = $(".eggs__stage"), track = $(".eggs__track"), canvasEl = $("#cartonCanvas"), orderEl = $("#order"), legendEl = $("#legend");
const callouts = $$(".callout"), steps = $$(".step");
const pinned = root.classList.contains("js");   // v12: the pinned explode-on-scroll sequence also runs under reduced motion
let carton = null, targetQ = 0, q = pinned ? 0 : 0.6, inView = false, compact = false;
const cal = callouts.map((el) => ({ el, w: 0, h: 0 }));
const NS = "http://www.w3.org/2000/svg";
const calSvg = document.createElementNS(NS, "svg"); calSvg.setAttribute("class", "callouts__lines"); calSvg.setAttribute("aria-hidden", "true");
stage.insertBefore(calSvg, $(".callouts"));
const calLines = callouts.map(() => { const g = document.createElementNS(NS, "g"); const p = document.createElementNS(NS, "path"); const c = document.createElementNS(NS, "circle"); c.setAttribute("r", "4.5"); g.append(p, c); calSvg.appendChild(g); return { g, p, c }; });
const M = { W: 0, H: 0, ox: 0, oy: 0, navB: 84, headAR: 0, headAB: 0, headBR: 0, headBB: 0, cardL: 0, lw: 210, legendH: 0 };

const trackTop = () => track.getBoundingClientRect().top + window.scrollY;
function orderY() {
  if (!pinned) return stage.getBoundingClientRect().top + window.scrollY;
  return trackTop() + track.offsetHeight - window.innerHeight;
}
function measure() {
  M.W = canvasEl.clientWidth; M.H = canvasEl.clientHeight; M.ox = canvasEl.offsetLeft; M.oy = canvasEl.offsetTop;
  cal.forEach((c) => { c.w = c.el.offsetWidth; c.h = c.el.offsetHeight; });
  M.lw = Math.max(150, ...cal.map((c) => c.w));
  const cr = canvasEl.getBoundingClientRect();
  const ta = $(".t--a"), tb = $(".t--b");
  if (ta && tb) { const tr = (e) => { const g = document.createRange(); g.selectNodeContents(e); const rs = [...g.getClientRects()]; const r0 = e.getBoundingClientRect(); if (!rs.length) return r0; return { right: Math.max(...rs.map((x) => x.right)), bottom: r0.bottom }; }; const a = tr(ta), b = tr(tb); M.headAR = a.right - cr.left; M.headAB = a.bottom - cr.top; M.headBR = b.right - cr.left; M.headBB = b.bottom - cr.top; }
  M.cardL = orderEl.offsetLeft - M.ox;
  const nb = $(".nav__in"); M.navB = nb ? nb.getBoundingClientRect().bottom + 10 : 84;
  // can the callouts fit around the carton? if not, they become a list under it
  const wide = pinned ? M.W : M.W;
  if (!pinned) compact = M.W < 860 || M.H < 360;
  else if (M.W <= 760) compact = true;
  else compact = M.W < 1160 || M.H < 560;
  stage.classList.toggle("is-compact", compact);
  M.legendH = compact ? legendEl.offsetHeight + 20 : 0;
  calSvg.setAttribute("viewBox", "0 0 " + stage.clientWidth + " " + stage.clientHeight);
}
function sizeCanvas() {
  if (!carton) return;
  const w = canvasEl.clientWidth, h = canvasEl.clientHeight;
  if (w && h) carton.resize(w, h);
  measure(); regionNow = true;
}

const frac = (x0, y0, x1, y1) => ({ x0: x0 / M.W, y0: y0 / M.H, x1: x1 / M.W, y1: y1 / M.H });
let regionNow = true;
/* where the carton may be drawn: left of the order card, under the heading (or beside it), with room for labels */
function targetRegion(ordering, u) {
  const { W, H } = M; if (!W || !H) return { x0: 0.04, x1: 0.96, y0: 0.14, y1: 0.9 };
  const pad = 22;
  if (!pinned) return frac(pad, 14, W - pad, H - 14 - M.legendH);
  if (W <= 760) return ordering ? frac(W * 0.03, H * 0.1, W * 0.97, H * 0.55) : frac(W * 0.03, H * 0.16, W * 0.97, H * 0.84 - M.legendH);
  const xr = ordering ? Math.min(W - pad, M.cardL - 28) : W - pad;
  const bottom = H - Math.max(24, H * 0.06) - (ordering ? 0 : M.legendH);
  const hR = (ordering ? M.headBR : M.headAR) + 22, hB = (ordering ? M.headBB : M.headAB) + 8;
  const top = M.navB + 6;
  const reserve = (compact || ordering) ? 0 : (M.lw + 56) * smooth(0.6, 1, u);
  const ar = 2.15 - 1.1 * u;
  const A = { x0: pad + reserve, y0: Math.max(top, hB), x1: xr - reserve, y1: bottom };
  const B = { x0: Math.max(pad, hR) + reserve, y0: top, x1: xr - reserve, y1: bottom };
  const sc = (r) => Math.min((r.x1 - r.x0) / ar, r.y1 - r.y0);
  const r = sc(B) > sc(A) * 1.04 ? B : A;
  return frac(r.x0, r.y0, r.x1, r.y1);
}

function updateUI(info) {
  const u = info ? info.u : carton ? carton.uOf(q) : 0;
  const ordering = pinned && q > 0.9;
  stage.classList.toggle("is-ordering", ordering);
  if (pinned) {
    const s = q < 0.1 ? 0 : q < 0.36 ? 1 : q < 0.8 ? 2 : -1;
    steps.forEach((el, i) => el.classList.toggle("is-on", i === s));
  }
  placeCallouts(u, ordering);
}

/* v12: in compact layouts the step caption sits just above the legend instead of on top of it */
const stepsEl = $(".eggs__steps");
function placeSteps() {
  if (!stepsEl) return;
  if (compact && pinned) stepsEl.style.bottom = (legendEl.offsetHeight + 30) + "px";
  else stepsEl.style.bottom = "";
}

/* callouts: labels sit in two tidy columns outside the carton, are kept apart by a collision pass, and stay inside the canvas */
function placeCallouts(u, ordering) {
  const showAmt = ordering ? 0 : smooth(0.9, 0.99, u);
  legendEl.style.opacity = compact ? showAmt.toFixed(3) : "0";
  legendEl.style.pointerEvents = "none";
  const hide = !carton || compact || showAmt < 0.001;
  cal.forEach((c, i) => { c.el.style.opacity = hide ? "0" : showAmt.toFixed(3); });
  calSvg.style.opacity = hide ? "0" : showAmt.toFixed(3);
  placeSteps();
  if (compact) {
    legendEl.style.left = (M.ox + 18) + "px"; legendEl.style.width = (M.W - 36) + "px";
    legendEl.style.top = (M.oy + M.H - legendEl.offsetHeight - 12) + "px";
    placeSteps();
    return;
  }
  if (hide) return;
  const bb = carton.bbox, A = carton.anchors, W = M.W, H = M.H, padX = 16, gap = 36;
  const cols = { L: [], R: [] };
  cal.forEach((c, i) => { cols[c.el.dataset.side === "left" ? "L" : "R"].push(i); });
  const place = (idxs, side) => {
    if (!idxs.length) return;
    const wmax = Math.max(...idxs.map((i) => cal[i].w));
    let edge = side === "R" ? Math.min(bb.maxX + gap, W - padX - wmax) : Math.max(bb.minX - gap, padX + wmax);
    const items = idxs.map((i) => ({ i, ay: A[i].y, h: cal[i].h })).sort((a, b) => a.ay - b.ay);
    const yMin = M.navB + 6, yMax = H - 14, gapY = 12;
    items.forEach((it, k) => { it.y = Math.max(it.ay, k ? items[k - 1].y + items[k - 1].h / 2 + gapY + it.h / 2 : yMin + it.h / 2); });
    for (let k = items.length - 1; k >= 0; k--) { const lim = k === items.length - 1 ? yMax - items[k].h / 2 : items[k + 1].y - items[k + 1].h / 2 - gapY - items[k].h / 2; if (items[k].y > lim) items[k].y = lim; }
    items.forEach((it) => {
      const c = cal[it.i], x = side === "R" ? edge : edge - c.w, y = it.y - c.h / 2;
      c.el.style.transform = "translate3d(" + (M.ox + x).toFixed(1) + "px," + (M.oy + y).toFixed(1) + "px,0)";
      const L = calLines[it.i], ax = M.ox + A[it.i].x, ay = M.oy + A[it.i].y, ex = M.ox + (side === "R" ? edge - 6 : edge + 6), ey = M.oy + it.y, dir = side === "R" ? -1 : 1;
      L.p.setAttribute("d", "M" + ax.toFixed(1) + "," + ay.toFixed(1) + " L" + (ex + dir * 16).toFixed(1) + "," + ey.toFixed(1) + " L" + ex.toFixed(1) + "," + ey.toFixed(1));
      L.c.setAttribute("cx", ax.toFixed(1)); L.c.setAttribute("cy", ay.toFixed(1));
    });
  };
  place(cols.L, "L"); place(cols.R, "R");
}

async function initCarton() {
  try {
    carton = await createCarton({ canvasEl, getAsset, onFail: () => {} });
  } catch (e) { console.warn("carton failed", e); carton = null; }
  if (!carton) { updateUI(null); return; }
  root.classList.add("gl");
  carton.state.reduced = !pinned;
  measure(); sizeCanvas(); measure();
  carton.state.q = q;
  carton.markDirty();
  gsap.ticker.add(tick);
  new ResizeObserver(sizeCanvas).observe(canvasEl);
  new ResizeObserver(() => { measure(); regionNow = true; if (carton) carton.markDirty(); }).observe(stage);
  document.fonts && document.fonts.ready.then(() => { measure(); regionNow = true; });
  updateUI(carton.frame());
}

let lastT = performance.now(), frameMs = 16, qv = 0, manualQ = false;
/* v14: the carton is no longer driven by ScrollTrigger callbacks. Every frame it reads the (Lenis-smoothed) scroll position and
   follows it with a critically damped spring. Unlike the v13 exponential chase, the spring's speed changes continuously, so the
   carton eases into and out of every wheel notch instead of lurching at the start of each one. Integrated exactly, so it is stable at any frame rate. */
const Q_OMEGA = 4.8;   // about 0.4 s catch-up, like a GSAP scrub of about 1
function springQ(x, v, T, w, dt) { const y = x - T, ex = Math.exp(-w * dt), m = (v + w * y) * dt; return [T + (y + m) * ex, (v - w * m) * ex]; }
function tick() {
  const now = performance.now(), raw = (now - lastT) / 1000, dt = Math.min(0.1, raw); lastT = now;
  frameMs = frameMs * 0.75 + Math.min(400, raw * 1000) * 0.25;
  if (!carton || !inView) return;
  const k = 1 - Math.exp(-dt * 6.5);
  if (pinned) {
    if (cartonST && !manualQ) { const a = cartonST.start, b = cartonST.end; if (b > a) targetQ = clamp((window.scrollY - a) / (b - a)); }
    const sdt = Math.min(0.25, raw);
    [q, qv] = springQ(q, qv, targetQ, Q_OMEGA, sdt);
    if (Math.abs(targetQ - q) < 0.00015 && Math.abs(qv) < 0.002) { q = targetQ; qv = 0; }
    q = clamp(q);
  }
  const ordering = pinned && q > 0.9;
  const tr = targetRegion(ordering, carton.uOf(q));
  const S = carton.state;
  let moved = false;
  for (const kk of ["x0", "x1", "y0", "y1"]) {
    const d = tr[kk] - S.region[kk];
    if (regionNow) { S.region[kk] = tr[kk]; moved = true; }
    else if (Math.abs(d) > 0.0004) { S.region[kk] += d * k; moved = true; } else if (d !== 0) { S.region[kk] = tr[kk]; moved = true; }
  }
  regionNow = false;
  const qMoved = S.q !== q;
  if (qMoved) S.q = q;
  const wob = carton.advance(Math.min(0.25, raw));   // v14: springy secondary motion (eggs settle, lid lands)
  const motion = qMoved || moved || wob;
  if (motion) carton.markDirty();
  const info = carton.frame(frameMs, motion);
  if (info) updateUI(info);
}

let cartonST = null;
if (pinned) {
  cartonST = ScrollTrigger.create({ trigger: track, start: "top top", end: "bottom bottom", onUpdate: (s) => { targetQ = s.progress; } });
}
/* v14: a gentle look-around that follows the mouse (fine pointers only) */
if (matchMedia("(pointer: fine)").matches) {
  window.addEventListener("pointermove", (e) => { if (!carton || !inView) return; const w = window.innerWidth || 1, h = window.innerHeight || 1; carton.pointer((e.clientX / w) * 2 - 1, (e.clientY / h) * 2 - 1); }, { passive: true });
}
new IntersectionObserver((e) => { inView = e[0].isIntersecting; }, { rootMargin: "60% 0px 60% 0px" }).observe(track);
if (glOK) initCarton(); else { measure(); updateUI(null); }

/* ---------- delivery: beams between the steps, and the route that draws as you scroll ---------- */
try {
  createBeams({ gsap, container: $("#route"), nodes: $$("#steps [data-node]"), reduced });
  createRoute({ gsap, ScrollTrigger, wrap: $("#routeMap"), reduced });
} catch (e) { console.warn("delivery motion failed", e && e.message); }


/* ---------- order panel + cart ---------- */
const PRICES = { 12: 9, 24: 17 }, NAMES = { 12: "A dozen", 24: "Two dozen" };
const cart = new Map();
const fmt = (n) => "$" + n.toFixed(2);
const sizeOf = () => $('input[name="size"]:checked').value;
const shellOf = () => $('input[name="shell"]:checked').value;
function drawCart() {
  const list = $("#cartList"); list.innerHTML = "";
  let n = 0, total = 0;
  if (!cart.size) { list.innerHTML = '<li class="cart__empty">Nothing yet.</li>'; }
  cart.forEach((v, key) => {
    const [size, shell] = key.split("-");
    n += v; total += PRICES[size] * v;
    const li = document.createElement("li");
    li.innerHTML = "<span>" + v + " &times; " + NAMES[size] + ", " + shell + "</span><span>" + fmt(PRICES[size] * v) + "</span>";
    list.appendChild(li);
  });
  $("#cartTotal").textContent = fmt(total);
  $$("[data-cart-count]").forEach((el) => { el.textContent = n; });
}
$$('input[name="size"]').forEach((i) => i.addEventListener("change", () => { $("#addPrice").textContent = fmt(PRICES[sizeOf()]); }));
$$('input[name="shell"]').forEach((i) => i.addEventListener("change", () => { if (carton) carton.setColor(shellOf()); }));
$("#addBtn").addEventListener("click", () => {
  const key = sizeOf() + "-" + shellOf();
  cart.set(key, (cart.get(key) || 0) + 1);
  drawCart();
  const b = $("#addBtn");
  b.firstChild.textContent = "Added \u2713 ";
  setTimeout(() => { b.firstChild.textContent = "Add to cart "; }, 1400);
  $("#live").textContent = NAMES[sizeOf()] + ", " + shellOf() + ", added to your cart.";
});

/* ---------- delivery zip ---------- */
$("#zipForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const z = $("#zip").value.trim(), msg = $("#zipMsg");
  msg.classList.remove("is-yes");
  if (!/^\d{5}$/.test(z)) { msg.textContent = "Enter a five-digit ZIP code."; return; }
  if (/^80\d{3}$/.test(z)) { msg.textContent = z + " is on our route. We deliver there on Tuesdays and Fridays."; msg.classList.add("is-yes"); }
  else msg.textContent = "Not yet. " + z + " is outside our Front Range route, but we are growing it slowly.";
});

/* ---------- anchors ---------- */
$$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
  const id = a.getAttribute("href"); if (id.length < 2) return;
  const el = $(id); if (!el) return;
  e.preventDefault();
  let y;
  if (id === "#order") y = orderY();
  else if (id === "#eggs") y = trackTop();
  else y = el.getBoundingClientRect().top + window.scrollY - (id === "#top" ? 0 : 40);
  scrollToY(y);
}));

/* ---------- photo reveal + gentle parallax ----------
   v12: the clip-path reveal runs under reduced motion too; the parallax (a vestibular-type effect) stays off there. */
$$(".ph").forEach((ph) => {
  const img = $("img", ph);
  if (!reduced) gsap.fromTo(img, { yPercent: -6 }, { yPercent: 6, ease: "none", scrollTrigger: { trigger: ph, start: "top bottom", end: "bottom top", scrub: true } });
  if (ph.classList.contains("band__ph")) return;
  gsap.fromTo(ph, { clipPath: "inset(8% 6% 8% 6% round 4px)" }, { clipPath: "inset(0% 0% 0% 0% round 4px)", duration: 1.2, ease: "power3.out", scrollTrigger: { trigger: ph, start: "top 90%", once: true } });
});

/* debug / still-capture hook */
window.__ml = {
  scrollTo(y) { if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y); },
  get carton() { return carton; },
  set(v) { q = targetQ = v; qv = 0; manualQ = true; if (carton) { carton.state.q = v; carton.markDirty(); const i = carton.frame(); updateUI(i); } },
};
