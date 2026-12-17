import { cluck } from "./cluck.js";

/* Crafted 2D hen (SVG + GSAP part animation). Shown when WebGL or the 3D model is unavailable, so something animated always appears.
   Parts: body, wing, neck+head (comb, beak, wattle, eye), two legs, tail, shadow. */
const SVG = '<svg class="h2" viewBox="0 0 320 280" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
'<defs>' +
'<linearGradient id="h2body" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="#D2682E"/><stop offset="0.55" stop-color="#B2501F"/><stop offset="1" stop-color="#7C3112"/></linearGradient>' +
'<linearGradient id="h2wing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#A24418"/><stop offset="1" stop-color="#6E2A0F"/></linearGradient>' +
'<linearGradient id="h2tail" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#5A2209"/><stop offset="1" stop-color="#8E3A14"/></linearGradient>' +
'<radialGradient id="h2sheen" cx="0.3" cy="0.2" r="0.8"><stop offset="0" stop-color="#FFD9A6" stop-opacity=".45"/><stop offset="1" stop-color="#FFD9A6" stop-opacity="0"/></radialGradient>' +
'</defs>' +
'<ellipse class="h2-shadow" cx="168" cy="266" rx="92" ry="9" fill="rgba(12,7,2,.5)"/>' +
'<g class="h2-root">' +
  '<g class="h2-legB"><path d="M184 200 L182 246" stroke="#C98A22" stroke-width="7.5" stroke-linecap="round" fill="none"/><path d="M182 246 L164 257 M182 246 L180 260 M182 246 L197 257" stroke="#E9A92B" stroke-width="5.5" stroke-linecap="round" fill="none"/></g>' +
  '<g class="h2-tail"><path d="M238 128 C 262 78 292 70 300 92 C 292 100 296 112 284 122 C 288 134 270 144 252 152Z" fill="url(#h2tail)"/><path d="M246 132 C 266 104 284 92 294 90 M250 144 C 270 124 284 112 292 108" stroke="#C26A30" stroke-opacity=".5" stroke-width="2" fill="none" stroke-linecap="round"/></g>' +
  '<g class="h2-body">' +
    '<path d="M98 150 C 94 108 148 86 200 104 C 246 120 262 172 222 206 C 186 230 114 224 100 184 C 96 170 98 160 98 150Z" fill="url(#h2body)"/>' +
    '<path d="M98 150 C 94 108 148 86 200 104 C 246 120 262 172 222 206 C 186 230 114 224 100 184 C 96 170 98 160 98 150Z" fill="url(#h2sheen)"/>' +
    '<g stroke="#6E2A0F" stroke-opacity=".35" stroke-width="2" fill="none" stroke-linecap="round"><path d="M112 176 q8 8 16 0 M132 190 q8 8 16 0 M154 198 q8 8 16 0 M176 200 q8 8 16 0 M122 160 q8 8 16 0 M196 192 q8 8 16 0 M214 176 q8 8 14 0"/></g>' +
    '<g class="h2-wing"><path d="M140 130 C 172 112 224 128 226 166 C 212 196 160 194 140 166 C 130 152 132 138 140 130Z" fill="url(#h2wing)"/><path d="M152 140 C 176 134 206 142 212 160 M150 152 C 172 150 198 156 204 168 M158 166 C 176 168 192 170 198 176" stroke="#D88A4C" stroke-opacity=".55" stroke-width="2.2" fill="none" stroke-linecap="round"/></g>' +
  '</g>' +
  '<g class="h2-legF"><path d="M152 208 L150 248" stroke="#C98A22" stroke-width="7.5" stroke-linecap="round" fill="none"/><path d="M150 248 L131 259 M150 248 L148 262 M150 248 L166 259" stroke="#E9A92B" stroke-width="5.5" stroke-linecap="round" fill="none"/></g>' +
  '<g class="h2-neck">' +
    '<path d="M96 156 C 84 128 80 104 92 84 L 124 90 C 118 112 122 134 134 152Z" fill="url(#h2body)"/>' +
    '<g stroke="#6E2A0F" stroke-opacity=".3" stroke-width="2" fill="none" stroke-linecap="round"><path d="M96 130 q7 7 14 0 M100 112 q7 7 14 0 M104 146 q7 7 14 0"/></g>' +
    '<g class="h2-head">' +
      '<path class="h2-comb" d="M80 52 C 76 36 86 30 90 40 C 92 28 104 28 104 42 C 110 36 118 44 110 56Z" fill="#D8301F"/>' +
      '<circle cx="92" cy="68" r="22" fill="url(#h2body)"/>' +
      '<ellipse cx="82" cy="76" rx="9" ry="10" fill="#D8301F" opacity=".92"/>' +
      '<path class="h2-wattle" d="M76 88 C 70 96 74 108 82 106 C 90 104 90 94 86 88Z" fill="#C42818"/>' +
      '<path class="h2-beak" d="M72 64 L 50 72 L 72 80 C 76 76 76 68 72 64Z" fill="#F4A917"/><path d="M72 72 L 54 72" stroke="#B7730B" stroke-width="1.6" stroke-linecap="round"/>' +
      '<circle cx="84" cy="62" r="4.4" fill="#1B1006"/><circle cx="82.6" cy="60.6" r="1.4" fill="#fff" opacity=".9"/>' +
    '</g>' +
  '</g>' +
'</g></svg>';

export function createHen2D({ gsap, heroEl, sayEl, reduced }) {
  const wrap = document.createElement("div");
  wrap.className = "hero__hen2d"; wrap.setAttribute("aria-hidden", "true");
  wrap.innerHTML = SVG;
  heroEl.insertBefore(wrap, heroEl.querySelector(".hero__body"));
  const q = (s) => wrap.querySelector(s);
  const svg = q("svg"), root = q(".h2-root"), legF = q(".h2-legF"), legB = q(".h2-legB"), body = q(".h2-body"), neck = q(".h2-neck"), head = q(".h2-head"), wing = q(".h2-wing"), tail = q(".h2-tail"), shadow = q(".h2-shadow"), beak = q(".h2-beak");
  const O = { legF: "152 206", legB: "184 200", neck: "118 150", head: "96 80", wing: "150 132", tail: "240 140", body: "170 215" };
  gsap.set(legF, { svgOrigin: O.legF }); gsap.set(legB, { svgOrigin: O.legB });
  gsap.set(neck, { svgOrigin: O.neck }); gsap.set(head, { svgOrigin: O.head });
  gsap.set(wing, { svgOrigin: O.wing }); gsap.set(tail, { svgOrigin: O.tail }); gsap.set(body, { svgOrigin: O.body });

  let W = 260, H = 227, left = 0, top = 0, vw = 1, away = false, destroyed = false, ptrY = 0, visible = true;
  const st = { x: 0 };            // horizontal offset in px (0 = standing spot)
  const parts = { walk: null, idle: [], act: null, enter: null, off: null };
  const rand = (a, b) => a + Math.random() * (b - a);

  function layout() {
    const w = heroEl.clientWidth, h = heroEl.clientHeight; if (!w || !h) return;
    vw = w; const narrow = w <= 760;
    W = narrow ? clamp(w * 0.5, 150, 230) : clamp(w * 0.2, 220, 320); H = W * 280 / 320;
    const label = heroEl.querySelector(".hero__body .label");
    const labelTop = label ? label.getBoundingClientRect().top - heroEl.getBoundingClientRect().top : h * 0.6;
    const ground = narrow ? Math.min(h * 0.52, labelTop - 26) : h * 0.8;
    const cx = narrow ? w * 0.6 : w * 0.77;
    left = cx - W / 2; top = ground - H * 0.945;
    wrap.style.cssText = "left:" + left.toFixed(1) + "px;top:" + top.toFixed(1) + "px;width:" + W.toFixed(1) + "px;height:" + H.toFixed(1) + "px";
  }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function legsWalk(on, speed = 1) {
    if (on && !parts.walk) {
      const d = 0.17 / speed;
      parts.walk = gsap.timeline({ repeat: -1, yoyo: true })
        .fromTo(legF, { rotation: -30 }, { rotation: 30, duration: d, ease: "sine.inOut" }, 0)
        .fromTo(legB, { rotation: 30 }, { rotation: -30, duration: d, ease: "sine.inOut" }, 0)
        .fromTo(root, { y: 0 }, { y: -5, duration: d / 2, ease: "sine.inOut", repeat: 1, yoyo: true }, 0)
        .fromTo(head, { rotation: -6 }, { rotation: 6, duration: d, ease: "sine.inOut" }, 0)
        .fromTo(tail, { rotation: -4 }, { rotation: 4, duration: d, ease: "sine.inOut" }, 0);
    } else if (!on && parts.walk) {
      parts.walk.kill(); parts.walk = null;
      gsap.to([legF, legB, head, tail], { rotation: 0, duration: 0.2, overwrite: "auto" }); gsap.to(root, { y: 0, duration: 0.2 });
    }
  }
  function startBreath() {
    // idle breathing and a lazy head bob: always running, also with reduced motion
    parts.idle.push(gsap.to(body, { scaleY: 1.025, scaleX: 0.995, duration: 1.4, ease: "sine.inOut", yoyo: true, repeat: -1 }));
    parts.idle.push(gsap.to(neck, { rotation: 2.4, duration: 1.7, ease: "sine.inOut", yoyo: true, repeat: -1 }));
    parts.idle.push(gsap.to(head, { rotation: -3, duration: 0.9, ease: "sine.inOut", yoyo: true, repeat: -1 }));
    parts.idle.push(gsap.to(tail, { rotation: 3, duration: 1.2, ease: "sine.inOut", yoyo: true, repeat: -1 }));
  }
  function peck() {
    const tl = gsap.timeline();
    for (let i = 0; i < (Math.random() < 0.5 ? 2 : 3); i++)
      tl.to(neck, { rotation: -46, duration: 0.14, ease: "power2.in", overwrite: "auto" })
        .to(body, { rotation: -5, duration: 0.14, ease: "power2.in" }, "<")
        .to(neck, { rotation: 0, duration: 0.22, ease: "power2.out" })
        .to(body, { rotation: 0, duration: 0.22, ease: "power2.out" }, "<");
    return tl;
  }
  function glance() { return gsap.timeline().to(head, { rotation: rand(-16, 14), duration: 0.35, ease: "power2.out" }).to(head, { rotation: 0, duration: 0.5, delay: 0.6 }); }
  function flap() {
    say("bawk!"); cluck();
    const tl = gsap.timeline();
    tl.to(root, { y: -26, duration: 0.16, ease: "power2.out" }).to(root, { y: 0, duration: 0.22, ease: "bounce.out" }, 0.18);
    tl.to(wing, { rotation: -52, duration: 0.07, yoyo: true, repeat: 7, ease: "sine.inOut" }, 0);
    tl.to(shadow, { scaleX: 0.8, duration: 0.16, transformOrigin: "50% 50%" }, 0).to(shadow, { scaleX: 1, duration: 0.25 }, 0.18);
    tl.to(beak, { rotation: -10, svgOrigin: "72 72", duration: 0.08, yoyo: true, repeat: 5 }, 0);
    return tl;
  }
  function say(text) {
    if (!sayEl) return;
    sayEl.textContent = text; sayEl.style.left = (left + W * 0.3) + "px"; sayEl.style.top = (top - 4) + "px";
    sayEl.classList.remove("is-on"); void sayEl.offsetWidth; sayEl.classList.add("is-on");
  }
  function idleLoop() {
    if (destroyed) return;
    parts.act = gsap.delayedCall(rand(0.9, 2.2), () => {
      if (!away && visible) { const r = Math.random(); if (r < 0.62) peck(); else glance(); }
      idleLoop();
    });
  }
  function enter() {
    away = false; if (parts.off) { parts.off.kill(); parts.off = null; }
    const from = Math.max(0, vw - left) + 30;
    gsap.set(wrap, { x: from, scaleX: 1 }); st.x = from;
    legsWalk(true, 1.35);
    parts.enter = gsap.to(wrap, { x: 0, duration: 2.3, ease: "power1.out", onComplete: () => { legsWalk(false); idleLoop(); } });
  }
  function walkOff() {
    away = true; if (parts.enter) parts.enter.kill(); if (parts.act) parts.act.kill();
    legsWalk(true, 1.3);
    parts.off = gsap.to(wrap, { x: Math.max(0, vw - left) + 40, duration: 1.4, ease: "power1.in", onComplete: () => legsWalk(false) });
  }
  function onScroll() {
    if (reduced || destroyed) return;
    const y = window.scrollY;
    if (y > 60 && !away) walkOff();
    else if (y < 10 && away) { enter(); }
  }
  function onMove(e) {
    const r = svg.getBoundingClientRect();
    const dy = clamp((e.clientY - (r.top + r.height * 0.3)) / (window.innerHeight * 0.5), -1, 1);
    gsap.to(head, { rotation: dy * 9, duration: 0.5, overwrite: false, ease: "power2.out" });
    wrap.classList.toggle("is-hover", inside(e.clientX, e.clientY));
  }
  function inside(x, y) { const r = svg.getBoundingClientRect(); return x > r.left && x < r.right && y > r.top && y < r.bottom && !away; }
  function onDown(e) { if (e.target.closest && e.target.closest("a,button,input")) return; if (inside(e.clientX, e.clientY)) flap(); }

  layout();
  const ro = new ResizeObserver(layout); ro.observe(heroEl);
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; }, { rootMargin: "80px" }).observe(heroEl);
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onDown, { passive: true });
  startBreath();
  if (reduced) { gsap.set(wrap, { x: 0 }); idleLoop(); }      // no walk-in with reduced motion, just a gentle idle loop
  else if (window.scrollY > 60) { away = true; gsap.set(wrap, { x: 9999 }); }
  else enter();
  window.__hen2d = { wrap, flap, peck, glance, enter, walkOff };
  return {
    destroy() { destroyed = true; ro.disconnect(); window.removeEventListener("scroll", onScroll); window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerdown", onDown); parts.act && parts.act.kill(); gsap.killTweensOf([wrap, legF, legB, body, neck, head, wing, tail, root]); wrap.remove(); },
    flap, wrap,
  };
}
