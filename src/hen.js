import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { cluck } from "./cluck.js";

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const damp = (cur, tgt, lambda, dt) => cur + (tgt - cur) * (1 - Math.exp(-lambda * dt));

function blobTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"), grd = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  grd.addColorStop(0, "rgba(10,6,2,0.85)"); grd.addColorStop(0.45, "rgba(10,6,2,0.42)"); grd.addColorStop(1, "rgba(10,6,2,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function featherTexture() {
  const c = document.createElement("canvas"); c.width = 64; c.height = 128;
  const g = c.getContext("2d"); g.translate(32, 64);
  const grd = g.createLinearGradient(0, -60, 0, 60); grd.addColorStop(0, "#f0d7b0"); grd.addColorStop(1, "#b9672c");
  g.fillStyle = grd; g.beginPath(); g.moveTo(0, -60); g.bezierCurveTo(30, -30, 26, 30, 0, 60); g.bezierCurveTo(-26, 30, -30, -30, 0, -60); g.fill();
  g.strokeStyle = "rgba(70,36,10,.55)"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -58); g.lineTo(0, 62); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* reduced = prefers-reduced-motion: she still idles, breathes, pecks and follows the cursor, but skips the walk-in, the walk-off and the blur. */
export async function createHen({ canvasEl, heroEl, sayEl, getAsset, reduced, hdriName = "bloem_field_sunrise_1k.hdr" }) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: true, powerPreference: "high-performance" }); } catch (e) { return null; }
  if (!renderer.getContext()) return null;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.32;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const hdr = new HDRLoader().parse(await getAsset(hdriName));
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromEquirectangular(new THREE.DataTexture(hdr.data, hdr.width, hdr.height, hdr.format, hdr.type, THREE.EquirectangularReflectionMapping)).texture;
  scene.environmentIntensity = 1.25;
  pm.dispose();

  const camera = new THREE.PerspectiveCamera(16, 1, 0.1, 40);
  const TILT = THREE.MathUtils.degToRad(10);

  const key = new THREE.DirectionalLight(0xffe0b0, 3.3);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  const sc = key.shadow.camera; sc.left = -0.8; sc.right = 0.8; sc.top = 0.8; sc.bottom = -0.8; sc.near = 0.1; sc.far = 6;
  key.shadow.bias = -0.0004; key.shadow.radius = 5;
  scene.add(key, key.target);
  // warm rim from behind-right and a soft fill from the front, to lift her off the dark background
  const rim = new THREE.DirectionalLight(0xffb066, 3.4); rim.position.set(2.2, 1.3, -1.6); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffe6c8, 0.9); fill.position.set(-1.2, 0.6, 2.4); scene.add(fill);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 6), new THREE.ShadowMaterial({ opacity: 0.32 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, toneMapped: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.002; blob.scale.set(0.82, 0.46, 1); scene.add(blob);

  const rig = new THREE.Group(); scene.add(rig);
  const glbBuf = await getAsset("hen.glb");
  const gltf = await new Promise((res, rej) => {
    const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
    l.parse(glbBuf, "", res, rej);
  });
  const hen = gltf.scene; rig.add(hen);
  hen.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false; o.castShadow = true; o.receiveShadow = false;
      const m = o.material; if (!m) return;
      (Array.isArray(m) ? m : [m]).forEach((mm) => {
        if (mm.name === "Plumage" || mm.name === "Feather") { mm.roughness = Math.max(mm.roughness ?? 0.8, 0.8); mm.envMapIntensity = 1.0; mm.clearcoat = 0; mm.color && mm.color.multiplyScalar(1.5); }
        if (mm.name === "Comb") { mm.roughness = 0.55; }
      });
    }
  });
  const bone = (n) => hen.getObjectByName(n);
  const B = { n1: bone("Neck1"), n2: bone("Neck2"), n3: bone("Neck3"), head: bone("Head") };
  if (!B.head) throw new Error("hen rig not found");
  const mixer = new THREE.AnimationMixer(hen);
  const A = {};
  for (const n of ["Idle", "Walk", "Peck", "Call", "Fly"]) {
    const clip = THREE.AnimationClip.findByName(gltf.animations, n);
    if (clip) A[n] = mixer.clipAction(clip);
  }
  if (!A.Idle || !A.Walk || !A.Peck) throw new Error("hen clips missing");
  A.Peck.setLoop(THREE.LoopOnce, 1); A.Peck.clampWhenFinished = true;
  if (A.Call) { A.Call.setLoop(THREE.LoopOnce, 1); A.Call.clampWhenFinished = true; }
  if (A.Fly) A.Fly.setLoop(THREE.LoopRepeat, Infinity);
  let cur = null;
  function play(n, fade = 0.3, ts = 1, restart = false) {
    const a = A[n] || A.Idle; a.timeScale = ts;
    if (cur === a && !restart) return;
    a.enabled = true; a.setEffectiveWeight(1);
    if (restart) a.reset();
    if (cur && cur !== a) { a.reset(); a.play(); cur.crossFadeTo(a, fade, false); } else a.play();
    cur = a;
  }

  /* ---- layout: world metres <-> hero pixels ---- */
  const L = { w: 1, h: 1, ppm: 600, gx: 0, gy: 0, stopX: 0, offX: 0, startX: 0 };
  function layout(w, h) {
    L.w = w; L.h = h;
    const narrow = w <= 760;
    // about 72% of v10 on desktop and about 85% on phones
    L.ppm = narrow ? clamp(w * 0.95, 250, 440) : clamp(Math.min(h * 0.65, w * 0.41), 360, 640);
    const bodyEl = heroEl.querySelector(".hero__body .label");
    const labelTop = bodyEl ? bodyEl.getBoundingClientRect().top - heroEl.getBoundingClientRect().top : h * 0.6;
    L.gy = narrow ? Math.min(h * 0.52, labelTop - 30) : h * 0.8;
    L.gx = narrow ? w * 0.6 : w * 0.77;
    L.stopX = 0; L.offX = (w + L.ppm * 0.45 - L.gx) / L.ppm; L.startX = L.offX;
    const D = h / (2 * L.ppm * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    camera.aspect = w / h;
    camera.position.set(0, 0.12 + D * Math.sin(TILT), D * Math.cos(TILT));
    camera.lookAt(0, 0.12, 0);
    camera.setViewOffset(w, h, w / 2 - L.gx, h / 2 - (L.gy - 0.12 * L.ppm * Math.cos(TILT)), w, h);
    camera.updateProjectionMatrix();
    heroEl.style.setProperty("--hx", L.gx + "px"); heroEl.style.setProperty("--hy", (L.gy - 0.2 * L.ppm) + "px"); heroEl.style.setProperty("--hr", (0.62 * L.ppm) + "px");
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    if (!S.placed) {
      S.placed = true;
      if (reduced) { S.x = L.stopX; S.mode = "idle"; S.idleT = 0; S.nextAct = 0.9; play("Idle", 0); }
      else { S.x = L.startX; S.delay = 0.2; }
    }
    if (reduced && S.placed) S.x = L.stopX;
  }

  /* ---- state ---- */
  let t = 0, frame = 0, visible = true;
  const S = {
    x: 0, yaw: -Math.PI / 2, mode: "walk", busy: 0, goalX: 0, faceTarget: -Math.PI / 2, placed: false, delay: 0,
    idleT: 0, nextAct: 0.8, hopV: 0, hopY: 0, squash: 0, squashV: 0, arrived: false,
    look: { yaw: 0, pitch: 0, raw: 0, w: 1, behindT: 0 }, yawVel: 0, walkV: 0, walkTS: 1, glance: { t: 0, yaw: 0, pitch: 0 }, clicks: 0, away: false, turnCool: 0,
  };
  const pointer = { x: -1, y: -1, has: false };
  const V_REF = 0.165;   // m/s the walk clip covers at timeScale 1 (measured from the foot travel)
  const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), inv = new THREE.Matrix4();

  function headScreen() { B.head.getWorldPosition(tmpV); const v = tmpV.clone().project(camera); return { x: (v.x * 0.5 + 0.5) * L.w, y: (-v.y * 0.5 + 0.5) * L.h }; }
  function bodyScreen() { tmpV.set(S.x, 0.2, 0).project(camera); return { x: (tmpV.x * 0.5 + 0.5) * L.w, y: (-tmpV.y * 0.5 + 0.5) * L.h }; }
  function say(text) {
    if (!sayEl) return;
    const p = headScreen();
    sayEl.textContent = text; sayEl.style.left = p.x + "px"; sayEl.style.top = (p.y - 26) + "px";
    sayEl.classList.remove("is-on"); void sayEl.offsetWidth; sayEl.classList.add("is-on");
  }

  const featherTex = featherTexture(), puffs = [];
  for (let i = 0; i < 12; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: featherTex, transparent: true, depthWrite: false, opacity: 0 }));
    sp.scale.set(0.02, 0.04, 1); sp.visible = false; scene.add(sp); puffs.push({ sp, v: new THREE.Vector3(), life: 0, spin: 0 });
  }
  function puff() {
    const o = new THREE.Vector3(S.x, 0.28, 0);
    puffs.forEach((p) => {
      p.sp.position.copy(o).add(new THREE.Vector3((Math.random() - 0.5) * 0.3, Math.random() * 0.12, 0.05 + Math.random() * 0.1));
      p.v.set((Math.random() - 0.5) * 0.7, 0.45 + Math.random() * 0.55, (Math.random() - 0.3) * 0.3);
      p.life = 1; p.spin = (Math.random() - 0.5) * 6; p.sp.material.rotation = Math.random() * 6; p.sp.visible = true;
      const s = 0.55 + Math.random() * 0.7; p.sp.scale.set(0.02 * s, 0.04 * s, 1);
    });
  }

  function startBusy(kind) {
    if (kind === "call" && !A.Call) kind = "peck";
    if (kind === "fly" && !A.Fly) kind = "peck";
    S.mode = kind;
    if (kind === "peck") { play("Peck", 0.2, 1.1, true); S.busy = A.Peck.getClip().duration / 1.1; }
    if (kind === "call") { play("Call", 0.15, 1, true); S.busy = A.Call.getClip().duration; }
    if (kind === "fly") { play("Fly", 0.1, 1, true); S.busy = 0.9; S.hopV = 1.5; }
  }
  function click() {
    if (S.mode === "walk" || S.mode === "turn") return;
    S.clicks++; S.squashV = -2.6; puff(); cluck();
    if (S.clicks % 2) { startBusy("call"); say("bawk!"); } else { startBusy("fly"); say("brrrk!"); }
  }
  function overHen(px, py) {
    const r = heroEl.getBoundingClientRect(); if (py < r.top || py > r.bottom) return false;
    const c = bodyScreen(); const x = px - r.left, y = py - r.top;
    return Math.pow((x - c.x) / (0.34 * L.ppm), 2) + Math.pow((y - (c.y - 0.04 * L.ppm)) / (0.3 * L.ppm), 2) < 1;
  }
  const onMove = (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.has = true; heroEl.classList.toggle("is-hen-hover", overHen(e.clientX, e.clientY) && !S.away); };
  const onDown = (e) => {
    if (S.away) return;
    if (e.target.closest && e.target.closest("a,button,input")) return;
    if (overHen(e.clientX, e.clientY)) click();
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onDown, { passive: true });

  function lookTarget(dt) {
    const Lk = S.look; let ty = 0, tp = 0;
    if (pointer.has) {
      const r = heroEl.getBoundingClientRect();
      const nx = ((pointer.x - r.left) / r.width) * 2 - 1, ny = -(((pointer.y - r.top) / r.height) * 2 - 1);
      B.head.getWorldPosition(tmpV);
      tmpV2.set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize();
      const dist = (0 - camera.position.z) / tmpV2.z;
      const target = camera.position.clone().add(tmpV2.multiplyScalar(dist));
      const dir = target.sub(tmpV); dir.z += 0.45;
      inv.copy(rig.matrixWorld).invert(); dir.transformDirection(inv);
      Lk.raw = Math.atan2(dir.x, dir.z);
      ty = clamp(Lk.raw, -1.0, 1.0);
      tp = clamp(Math.atan2(dir.y, Math.hypot(dir.x, dir.z)), -0.16, 0.34);   // clamped so the neck never over-reaches
    }
    if (S.glance.t > 0) { S.glance.t -= dt; ty = S.glance.yaw; tp = S.glance.pitch; }
    const busyW = S.mode === "peck" ? 0 : S.mode === "call" || S.mode === "fly" ? 0.25 : S.mode === "walk" ? 0.3 : 1;
    Lk.w = damp(Lk.w, busyW, 6, dt);
    Lk.yaw = damp(Lk.yaw, ty, 7, dt); Lk.pitch = damp(Lk.pitch, tp, 7, dt);
  }
  const WY = [0.14, 0.22, 0.26, 0.24], WP = [0.06, 0.13, 0.18, 0.2];
  function applyLook() {
    const bs = [B.n1, B.n2, B.n3, B.head], Lk = S.look;
    bs.forEach((b, i) => { if (!b) return; tmpE.set(-Lk.pitch * WP[i] * Lk.w, Lk.yaw * WY[i] * Lk.w, 0, "YXZ"); tmpQ.setFromEuler(tmpE); b.quaternion.multiply(tmpQ); });
  }
  function nextIdle() { return 1.0 + Math.random() * 1.7; }

  // v13: smooth turning. A critically damped spring turns her with eased start and stop instead of a constant angular speed that stops dead.
  function turnYaw(target, omega, dt) {
    let d = angDiff(S.yaw, target);
    const acc = omega * omega * d - 2 * omega * S.yawVel;
    S.yawVel += acc * dt;
    S.yaw += S.yawVel * dt;
    return Math.abs(d) > 0.03 || Math.abs(S.yawVel) > 0.08;
  }

  function step(dt) {
    if (S.delay > 0) { S.delay -= dt; mixer.update(dt); lookTarget(dt); applyLook(); place(); return; }
    t += dt; S.turnCool = Math.max(0, S.turnCool - dt);
    const away = !reduced && window.scrollY > 60; S.away = away;
    S.goalX = away ? L.offX : L.stopX;
    if (S.busy > 0) {
      S.busy -= dt;
      if (S.mode === "fly") { S.hopV -= 7 * dt; S.hopY = Math.max(0, S.hopY + S.hopV * dt * 0.35); if (S.hopY === 0 && S.hopV < 0) S.hopV = 0; }
      if (S.busy <= 0) { S.mode = "idle"; S.hopY = 0; S.hopV = 0; S.nextAct = nextIdle(); S.idleT = 0; play("Idle", 0.3); }
      if (away && S.busy > 0.4) S.busy = 0.4;
    } else {
      const dx = S.goalX - S.x;
      if (Math.abs(dx) > 0.02) {
        const face = dx > 0 ? Math.PI / 2 : -Math.PI / 2; S.faceTarget = face;
        const dy = angDiff(S.yaw, face);
        if (Math.abs(dy) > 0.06 || Math.abs(S.yawVel) > 0.08) { turnYaw(face, 5.5, dt); S.mode = "turn"; play("Walk", 0.25, 1.0); }
        else {
          // scurry in: speed eases down toward the goal, walk clip is time-scaled to match so her feet keep up
          // v13: the speed itself is eased (accelerate in, settle out) and the walk clip follows it, so feet don't skate or snap
          const dist = Math.abs(dx), vWant = Math.min(0.62, 0.12 + 1.9 * dist);
          S.walkV = damp(S.walkV, vWant, 5, dt);
          const v = Math.max(0.04, S.walkV);
          S.x += Math.sign(dx) * Math.min(dist, v * dt); S.mode = "walk";
          const tsWant = clamp(v / V_REF, 0.7, 3.4); S.walkTS = damp(S.walkTS, tsWant, 8, dt);
          play("Walk", 0.25, S.walkTS);
          if (A.Walk) A.Walk.timeScale = S.walkTS;
        }
      } else {
        if (S.mode === "walk" || S.mode === "turn") { S.mode = "idle"; S.idleT = 0; S.nextAct = away ? 99 : 0.35; S.walkV = 0; S.yawVel = 0; play("Idle", 0.45); S.arrived = true; }
        const behind = Math.abs(S.look.raw) > 1.35 && pointer.has && !away;
        S.look.behindT = behind ? S.look.behindT + dt : 0;
        if (S.look.behindT > 1.3 && S.turnCool === 0) { S.faceTarget = S.yaw > 0 ? -Math.PI / 2 : Math.PI / 2; S.turnCool = 5; S.look.behindT = 0; }
        const dy = angDiff(S.yaw, S.faceTarget);
        if (Math.abs(dy) > 0.06 || (S.mode === "turn" && Math.abs(S.yawVel) > 0.08)) { turnYaw(S.faceTarget, 4.8, dt); S.mode = "turn"; play("Walk", 0.25, 0.8); }
        else if (S.mode === "turn") { S.mode = "idle"; S.yawVel = 0; play("Idle", 0.4); }
        else if (S.mode === "idle" && !away) {
          S.idleT += dt;
          if (S.idleT > S.nextAct) {
            S.idleT = 0; const r = Math.random();
            if (r < 0.52) { startBusy("peck"); }
            else if (r < 0.92) { S.glance.t = 1.0 + Math.random() * 0.9; S.glance.yaw = (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.45); S.glance.pitch = (Math.random() - 0.3) * 0.35; S.nextAct = 0.9 + Math.random() * 1.4; }
            else { startBusy("call"); }
          }
        }
      }
    }
    S.squashV += (-S.squash * 90 - S.squashV * 9) * dt; S.squash += S.squashV * dt;
    mixer.update(dt);
    lookTarget(dt); applyLook();
    puffs.forEach((p) => { if (p.life <= 0) return; p.life -= dt * 0.9; p.v.y -= 0.7 * dt; p.v.multiplyScalar(1 - 1.2 * dt); p.sp.position.addScaledVector(p.v, dt); p.sp.material.rotation += p.spin * dt; p.sp.material.opacity = clamp(p.life * 1.4, 0, 1); if (p.life <= 0) p.sp.visible = false; });
    place();
  }
  function place() {
    rig.position.set(S.x, S.hopY, 0); rig.rotation.y = S.yaw;
    const sq = S.squash; rig.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
    blob.position.x = S.x; ground.position.x = S.x;
    const sh = 1 - Math.min(1, S.hopY * 2.2) * 0.4; blob.scale.set(0.82 * sh, 0.46 * sh, 1); blob.material.opacity = 0.9 * sh;
    key.position.set(S.x - 0.9, 1.7, 1.3); key.target.position.set(S.x, 0.1, 0); key.target.updateMatrixWorld();
  }
  function render() { renderer.render(scene, camera); }
  function checkVisible() {
    const r = heroEl.getBoundingClientRect(), vh = window.innerHeight || document.documentElement.clientHeight || 0;
    visible = vh === 0 ? true : r.bottom > -80 && r.top < vh + 80;
  }

  const api = {
    S, L, A, B, camera, scene, renderer, mixer, manual: false,
    resize(w, h) { if (w > 0 && h > 0) layout(w, h); },
    update(dt) {
      if (api.manual || !S.placed) return;
      if ((frame++ % 5) === 0) checkVisible();
      if (!visible) return;
      step(dt); render();
    },
    step(dt) { step(dt); render(); },
    click, startBusy, pointer, glance(y, p) { S.glance.t = 1.5; S.glance.yaw = y; S.glance.pitch = p; },
    destroy() { window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerdown", onDown); },
  };
  window.__hen = api;
  return api;
}
