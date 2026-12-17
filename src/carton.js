import * as THREE from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";

// ---------- helpers ----------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
function hash2(ix, iz) { let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sz) * 2 - 1;
}

// ---------- procedural textures ----------
function canvas(S) { const c = document.createElement("canvas"); c.width = c.height = S; return c; }
function wrapDraw(S, x, y, pad, fn) {
  const xs = [0], ys = [0];
  if (x < pad) xs.push(S); if (x > S - pad) xs.push(-S);
  if (y < pad) ys.push(S); if (y > S - pad) ys.push(-S);
  for (const dx of xs) for (const dy of ys) fn(x + dx, y + dy);
}

function pulpTextures() {
  const S = 1024, rnd = mulberry32(7);
  const A = canvas(S), B = canvas(S), R = canvas(S);
  const a = A.getContext("2d"), b = B.getContext("2d"), r = R.getContext("2d");
  a.fillStyle = "#bb9a70"; a.fillRect(0, 0, S, S);
  b.fillStyle = "#808080"; b.fillRect(0, 0, S, S);
  r.fillStyle = "#f0f0f0"; r.fillRect(0, 0, S, S);
  // soft blotches: uneven pulp density
  for (let i = 0; i < 320; i++) {
    const x = rnd() * S, y = rnd() * S, rad = 24 + rnd() * 140;
    const dark = rnd() < 0.5;
    wrapDraw(S, x, y, rad, (px, py) => {
      let g = a.createRadialGradient(px, py, 0, px, py, rad);
      const col = dark ? "92,70,46" : "214,190,152";
      g.addColorStop(0, "rgba(" + col + "," + (0.025 + rnd() * 0.04) + ")"); g.addColorStop(1, "rgba(" + col + ",0)");
      a.fillStyle = g; a.fillRect(px - rad, py - rad, rad * 2, rad * 2);
      g = b.createRadialGradient(px, py, 0, px, py, rad);
      const v = dark ? "0,0,0" : "255,255,255";
      g.addColorStop(0, "rgba(" + v + ",0.06)"); g.addColorStop(1, "rgba(" + v + ",0)");
      b.fillStyle = g; b.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    });
  }
  // fibres
  const tones = ["#6a5037", "#8c6f4c", "#a58763", "#c9b08a", "#dcc7a4", "#e8d8bb"];
  for (let i = 0; i < 17000; i++) {
    const x = rnd() * S, y = rnd() * S, ang = rnd() * Math.PI, len = 5 + rnd() * 20, w = 0.5 + rnd() * 1.3;
    const tone = tones[(rnd() * tones.length) | 0], al = 0.05 + rnd() * 0.17;
    const dx = Math.cos(ang) * len * 0.5, dy = Math.sin(ang) * len * 0.5;
    const light = rnd() < 0.5;
    wrapDraw(S, x, y, 14, (px, py) => {
      a.strokeStyle = tone; a.globalAlpha = Math.min(0.34, al * 1.45); a.lineWidth = w; a.lineCap = "round";
      a.beginPath(); a.moveTo(px - dx, py - dy); a.lineTo(px + dx, py + dy); a.stroke();
      b.strokeStyle = light ? "#ffffff" : "#000000"; b.globalAlpha = 0.08 + rnd() * 0.12; b.lineWidth = w;
      b.beginPath(); b.moveTo(px - dx, py - dy); b.lineTo(px + dx, py + dy); b.stroke();
    });
  }
  a.globalAlpha = 1; b.globalAlpha = 1;
  // bark flecks and lumps
  for (let i = 0; i < 200; i++) {
    const x = rnd() * S, y = rnd() * S, rad = 0.6 + rnd() * 1.7;
    wrapDraw(S, x, y, 6, (px, py) => {
      a.fillStyle = rnd() < 0.7 ? "rgba(70,50,32,0.5)" : "rgba(230,214,184,0.5)";
      a.beginPath(); a.ellipse(px, py, rad * (1 + rnd()), rad, rnd() * 3, 0, 6.3); a.fill();
      b.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.3)";
      b.beginPath(); b.arc(px, py, rad, 0, 6.3); b.fill();
    });
  }
  // grain
  const id = b.getImageData(0, 0, S, S), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 34; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  b.putImageData(id, 0, 0);
  const rd = r.getImageData(0, 0, S, S), q = rd.data;
  for (let i = 0; i < q.length; i += 4) { const n = (rnd() - 0.5) * 30; q[i] += n; q[i + 1] += n; q[i + 2] += n; }
  r.putImageData(rd, 0, 0);
  const mk = (c, srgb) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: mk(A, true), bump: mk(B, false), rough: mk(R, false) };
}

function eggTextures() {
  const S = 512, rnd = mulberry32(21);
  const mkSet = (speck, mottle) => {
    const A = canvas(S), B = canvas(S);
    const a = A.getContext("2d"), b = B.getContext("2d");
    a.fillStyle = "#ffffff"; a.fillRect(0, 0, S, S);
    b.fillStyle = "#808080"; b.fillRect(0, 0, S, S);
    for (let i = 0; i < 90; i++) {
      const x = rnd() * S, y = rnd() * S, rad = 30 + rnd() * 90;
      wrapDraw(S, x, y, rad, (px, py) => {
        const g = a.createRadialGradient(px, py, 0, px, py, rad);
        const dk = rnd() < 0.5;
        g.addColorStop(0, "rgba(" + (dk ? "120,90,70" : "255,255,255") + "," + mottle * (0.4 + rnd() * 0.6) + ")");
        g.addColorStop(1, "rgba(255,255,255,0)");
        a.fillStyle = g; a.fillRect(px - rad, py - rad, rad * 2, rad * 2);
      });
    }
    for (let i = 0; i < speck; i++) {
      const x = rnd() * S, y = rnd() * S, rad = 0.5 + rnd() * 1.6;
      wrapDraw(S, x, y, 4, (px, py) => {
        a.fillStyle = "rgba(70,42,24," + (0.1 + rnd() * 0.22) + ")";
        a.beginPath(); a.arc(px, py, rad, 0, 6.3); a.fill();
      });
    }
    // shell pores: fine bumps
    for (let i = 0; i < 4200; i++) {
      const x = rnd() * S, y = rnd() * S, rad = 0.5 + rnd() * 0.9;
      b.fillStyle = rnd() < 0.7 ? "rgba(0,0,0,0.25)" : "rgba(255,255,255,0.18)";
      b.beginPath(); b.arc(x, y, rad, 0, 6.3); b.fill();
    }
    const id = b.getImageData(0, 0, S, S), d = id.data;
    for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 16; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    b.putImageData(id, 0, 0);
    const m = new THREE.CanvasTexture(A); m.colorSpace = THREE.SRGBColorSpace; m.wrapS = m.wrapT = THREE.RepeatWrapping; m.anisotropy = 4;
    const bu = new THREE.CanvasTexture(B); bu.wrapS = bu.wrapT = THREE.RepeatWrapping; bu.anisotropy = 4;
    return { map: m, bump: bu };
  };
  return { brown: mkSet(380, 0.1), white: mkSet(50, 0.06) };
}

// ---------- geometry ----------
const PITCH = 0.5, COLS = 6;
const CUP_R = 0.236, CUP_DEPTH = 0.34;
const TRAY_W = 3.14, TRAY_D = 1.12;
const ROWS_Z = [0.25, -0.25];
const LID_H = 0.37;

function cupX(i) { return (i - (COLS - 1) / 2) * PITCH; }

function buildTrayGeometry() {
  const nx = 204, nz = 74;   // v14: lighter mesh (was 300 x 108); the bump map carries the fine detail
  const rnd = mulberry32(99);
  const cups = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < COLS; c++) {
    cups.push({ x: cupX(c) + (rnd() - 0.5) * 0.012, z: ROWS_Z[r] + (rnd() - 0.5) * 0.012, R: CUP_R + (rnd() - 0.5) * 0.008, D: CUP_DEPTH + (rnd() - 0.5) * 0.03 });
  }
  const posts = [];
  for (let c = 0; c < COLS - 1; c++) posts.push({ x: (cupX(c) + cupX(c + 1)) / 2, z: 0 });
  const heightAt = (x, z) => {
    let y = 0;
    for (const cup of cups) {
      const d = Math.hypot(x - cup.x, z - cup.z);
      const u = d / cup.R;
      if (u < 1) y = Math.min(y, -cup.D * (1 - Math.pow(u, 3.0)));
      y += 0.016 * Math.exp(-Math.pow((d - cup.R * 1.06) / 0.034, 2));
    }
    for (const p of posts) {
      const pd = Math.hypot(x - p.x, z - p.z);
      if (pd < 0.115) y = Math.max(y, 0.16 * Math.pow(1 - pd / 0.115, 1.35));
    }
    const ex = TRAY_W / 2 - Math.abs(x), ez = TRAY_D / 2 - Math.abs(z);
    const ed = Math.min(ex, ez);
    y += 0.022 * smooth(0.06, 0.0, ed);
    y += 0.0045 * vnoise(x * 9, z * 9) + 0.002 * vnoise(x * 31, z * 31);
    return y;
  };
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3);
  const col = new Float32Array((nx + 1) * (nz + 1) * 3);
  const uv = new Float32Array((nx + 1) * (nz + 1) * 2);
  const idx = [];
  const e = 0.004;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = -TRAY_W / 2 + (TRAY_W * i) / nx, z = -TRAY_D / 2 + (TRAY_D * j) / nz;
    const y = heightAt(x, z);
    const k = j * (nx + 1) + i;
    pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
    // baked ambient occlusion: deeper = darker, plus a little darkening at post bases
    let ao = 1 - 0.62 * smooth(-0.02, -CUP_DEPTH, y);
    ao *= 1 - 0.12 * smooth(0.0, 0.12, -Math.min(0, heightAt(x + 0.05, z) + heightAt(x - 0.05, z) + heightAt(x, z + 0.05) + heightAt(x, z - 0.05) - 4 * y) * 0.5);
    col[k * 3] = ao; col[k * 3 + 1] = ao * 0.985; col[k * 3 + 2] = ao * 0.96;
    // uv: planar, nudged along slope so steep cup walls stretch less
    const gx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), gz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
    const s = 0.95;
    uv[k * 2] = (x + gx * y * 0.55) * s; uv[k * 2 + 1] = (z + gz * y * 0.55) * s;
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + (nx + 1), d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // make sure the top faces up
  let ny = 0; const n = g.attributes.normal; for (let i = 0; i < n.count; i += 37) ny += n.getY(i);
  if (ny < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
  g.userData.heightAt = heightAt;
  return g;
}

function buildSkirtGeometry() {
  // flared perimeter wall with a scalloped lower edge that dips under each cup
  const a = TRAY_W / 2, b = TRAY_D / 2;
  const pts = [];
  const step = 0.012;
  const side = (x0, z0, x1, z1, nxo, nzo) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len / step);
    for (let i = 0; i < n; i++) { const t = i / n; pts.push({ x: lerp(x0, x1, t), z: lerp(z0, z1, t), nx: nxo, nz: nzo }); }
  };
  side(a, -b, a, b, 1, 0); side(a, b, -a, b, 0, 1); side(-a, b, -a, -b, -1, 0); side(-a, -b, a, -b, 0, -1);
  const N = pts.length;
  const pos = new Float32Array(N * 2 * 3), col = new Float32Array(N * 2 * 3), uv = new Float32Array(N * 2 * 2);
  const idx = [];
  let s = 0;
  for (let i = 0; i < N; i++) {
    const p = pts[i];
    if (i > 0) s += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    let inf = 0;
    if (Math.abs(p.z) > b - 0.001) for (let c = 0; c < COLS; c++) inf = Math.max(inf, smooth(0.27, 0.11, Math.abs(p.x - cupX(c))));
    const bottom = -0.2 - 0.1 * inf;
    const flare = 0.045;
    const topY = 0.012;
    // top
    pos.set([p.x, topY, p.z], i * 6);
    pos.set([p.x + p.nx * flare, bottom, p.z + p.nz * flare], i * 6 + 3);
    col.set([0.94, 0.93, 0.9], i * 6); col.set([0.6, 0.58, 0.55], i * 6 + 3);
    uv.set([s * 0.95, topY * 0.95], i * 4); uv.set([s * 0.95, bottom * 0.95], i * 4 + 2);
    const j = (i + 1) % N;
    idx.push(i * 2, j * 2, i * 2 + 1, j * 2, j * 2 + 1, i * 2 + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function rrect(a, b, r, ne = 44, ns = 16, nc = 12) {
  const pts = [], cx = Math.max(0, a - r), cz = Math.max(0, b - r), rr = Math.min(r, a, b);
  for (let i = 0; i <= ns; i++) pts.push([a, -cz + (2 * cz * i) / ns]);
  for (let k = 1; k < nc; k++) { const t = (k / nc) * Math.PI / 2; pts.push([cx + rr * Math.cos(t), cz + rr * Math.sin(t)]); }
  for (let i = 0; i <= ne; i++) pts.push([cx - (2 * cx * i) / ne, b]);
  for (let k = 1; k < nc; k++) { const t = Math.PI / 2 + (k / nc) * Math.PI / 2; pts.push([-cx + rr * Math.cos(t), cz + rr * Math.sin(t)]); }
  for (let i = 0; i <= ns; i++) pts.push([-a, cz - (2 * cz * i) / ns]);
  for (let k = 1; k < nc; k++) { const t = Math.PI + (k / nc) * Math.PI / 2; pts.push([-cx + rr * Math.cos(t), -cz + rr * Math.sin(t)]); }
  for (let i = 0; i <= ne; i++) pts.push([-cx + (2 * cx * i) / ne, -b]);
  for (let k = 1; k < nc; k++) { const t = 1.5 * Math.PI + (k / nc) * Math.PI / 2; pts.push([cx + rr * Math.cos(t), -cz + rr * Math.sin(t)]); }
  return pts;
}

function buildLidGeometry() {
  const a0 = TRAY_W / 2 + 0.07, b0 = TRAY_D / 2 + 0.07, R0 = 0.1;
  // profile of (inset, y): drafted wall, rounded shoulder, slightly domed top panel
  const prof = [];
  const wallN = 12, shN = 10, topN = 26;
  const shR = 0.085, draft = 0.035;
  for (let i = 0; i <= wallN; i++) { const t = i / wallN; prof.push({ i: draft * t, y: (LID_H - shR) * t, wall: true }); }
  for (let i = 1; i <= shN; i++) { const t = (i / shN) * Math.PI / 2; prof.push({ i: draft + shR * (1 - Math.cos(t)), y: LID_H - shR + shR * Math.sin(t), wall: false }); }
  const i0 = draft + shR, iMax = b0 - 0.006;
  for (let i = 1; i <= topN; i++) { const t = i / topN; const ins = lerp(i0, iMax, t); prof.push({ i: ins, y: LID_H + 0.02 * (1 - Math.cos(t * Math.PI / 2)) * 0.9, wall: false, top: true }); }
  const rings = prof.map((p) => rrect(Math.max(0.01, a0 - p.i), Math.max(0.01, b0 - p.i), Math.max(0.006, R0 - p.i * 0.6)));
  const N = rings[0].length, M = rings.length;
  const pos = new Float32Array(N * M * 3), col = new Float32Array(N * M * 3), uv = new Float32Array(N * M * 2);
  for (let m = 0; m < M; m++) {
    let s = 0;
    for (let n = 0; n < N; n++) {
      const [x, z] = rings[m][n];
      const k = m * N + n;
      pos[k * 3] = x; pos[k * 3 + 1] = prof[m].y; pos[k * 3 + 2] = z;
      if (n > 0) s += Math.hypot(x - rings[m][n - 1][0], z - rings[m][n - 1][1]);
      if (prof[m].top || m >= wallN + shN - 3) { uv[k * 2] = x * 0.95; uv[k * 2 + 1] = z * 0.95; }
      else { uv[k * 2] = (x + z) * 0.95; uv[k * 2 + 1] = prof[m].y * 0.95 + (Math.abs(x) > a0 - 0.2 ? z * 0.6 : x * 0.6); }
      const g = 1 - 0.3 * smooth(0.6, 0.0, prof[m].y);
      col[k * 3] = g; col[k * 3 + 1] = g * 0.99; col[k * 3 + 2] = g * 0.97;
    }
  }
  for (let n = 0; n < N; n++) pos[((M - 1) * N + n) * 3 + 2] = 0;
  const idx = [];
  for (let m = 0; m < M - 1; m++) for (let n = 0; n < N; n++) {
    const a = m * N + n, b = m * N + ((n + 1) % N), c = (m + 1) * N + n, d = (m + 1) * N + ((n + 1) % N);
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  let ny = 0; const nn = g.attributes.normal; for (let i = M * N - N; i < M * N; i += 3) ny += nn.getY(i);
  if (ny < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
  g.userData.a0 = a0; g.userData.b0 = b0;
  return g;
}

function eggGeometry(rnd, scaleL, scaleW) {
  const L = 0.57 * scaleL, Wd = 0.44 * scaleW, steps = 34;
  const pts = [];
  const ph1 = rnd() * 6.28, ph2 = rnd() * 6.28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const uu = -1 + 2 * t;
    const base = Math.sqrt(Math.max(0, 1 - uu * uu));
    let r = (Wd / 2) * base * (1 + 0.14 * uu - 0.03 * uu * uu);
    r *= 1 + 0.006 * Math.sin(uu * 5 + ph1) + 0.004 * Math.sin(uu * 11 + ph2);
    pts.push(new THREE.Vector2(Math.max(r, 0.0001), (uu * L) / 2));
  }
  const g = new THREE.LatheGeometry(pts, 40);
  return g;
}

// ---------- label texture for the lid ----------
function drawLabel(c, colorName) {
  const W = c.width, H = c.height, g = c.getContext("2d");
  g.clearRect(0, 0, W, H);
  const ink = "#3a2713";
  g.fillStyle = ink; g.strokeStyle = ink; g.textBaseline = "alphabetic";
  g.lineWidth = 5;
  g.beginPath(); g.roundRect(14, 14, W - 28, H - 28, 26); g.stroke();
  g.lineWidth = 2; g.beginPath(); g.roundRect(30, 30, W - 60, H - 60, 16); g.stroke();
  g.textAlign = "center";
  g.font = "600 112px Fraunces, Georgia, serif";
  g.fillText("Meadowlay Farm", W / 2, 190);
  g.font = "italic 400 44px Fraunces, Georgia, serif";
  g.fillText("pasture-raised eggs, Front Range, Colorado", W / 2, 250);
  g.font = "500 36px 'DM Mono', monospace";
  const l = "12 LARGE  ·  " + colorName.toUpperCase() + "  ·  GRADE A";
  g.fillText(l, W / 2, 340);
  g.font = "400 26px 'DM Mono', monospace";
  g.fillText("KEEP COLD  ·  PACKED BY HAND AT THE FARM", W / 2, 400);
  // yolk dot mark
  g.beginPath(); g.ellipse(W / 2, 74, 15, 20, 0, 0, 6.3); g.fillStyle = ink; g.fill();
  g.beginPath(); g.ellipse(W / 2, 74, 7, 9, 0, 0, 6.3); g.fillStyle = "#e8c07a"; g.fill();
}

// ---------- the scene ----------
export async function createCarton({ canvasEl, getAsset, hdriName = "bloem_field_sunrise_1k.hdr", onFail }) {
  const w0 = canvasEl.clientWidth || 800, h0 = canvasEl.clientHeight || 600;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (e) { onFail && onFail(e); return null; }
  if (!renderer.getContext()) { onFail && onFail(new Error("no webgl")); return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w0, h0, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;   // v14: the shadow map is only redrawn when something actually moved, not for camera-only changes

  let dirty = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, w0 / h0, 0.5, 60);

  // image based light from a Poly Haven (CC0) HDRI
  try {
    const buf = await getAsset(hdriName);
    const tex = new HDRLoader().parse(buf);
    const dt = new THREE.DataTexture(tex.data, tex.width, tex.height, tex.format, tex.type);
    dt.colorSpace = THREE.LinearSRGBColorSpace; dt.minFilter = dt.magFilter = THREE.LinearFilter; dt.generateMipmaps = false; dt.flipY = true; dt.needsUpdate = true;
    dt.mapping = THREE.EquirectangularReflectionMapping;
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(dt).texture;
    scene.environmentIntensity = 0.85;
    scene.environmentRotation = new THREE.Euler(0, 2.2, 0);
    dt.dispose(); pm.dispose();
  } catch (e) { console.warn("hdri", e); scene.add(new THREE.HemisphereLight(0xfff4e0, 0x6b5030, 1.4)); }

  const key = new THREE.DirectionalLight(0xfff1dc, 2.1);
  key.position.set(3.2, 6.5, 3.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);   // v14: half the shadow work per frame, and a softer edge
  key.shadow.camera.left = -3.2; key.shadow.camera.right = 3.2; key.shadow.camera.top = 3.4; key.shadow.camera.bottom = -3.4;
  key.shadow.camera.near = 1; key.shadow.camera.far = 16;
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = 5;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffe2b0, 0.5);
  rim.position.set(-4, 2.5, -3);
  scene.add(rim);

  // materials
  const pt = pulpTextures();
  const pulp = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: pt.map, bumpMap: pt.bump, bumpScale: 2.8, roughnessMap: pt.rough, roughness: 1, metalness: 0,
    vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 0.7,
  });
  const labelCanvas = document.createElement("canvas"); labelCanvas.width = 1024; labelCanvas.height = 460;
  let colorName = "brown";
  const labelTex = new THREE.CanvasTexture(labelCanvas); labelTex.colorSpace = THREE.SRGBColorSpace; labelTex.anisotropy = 8;
  drawLabel(labelCanvas, colorName); labelTex.needsUpdate = true;
  try { Promise.all([document.fonts.load("600 80px Fraunces"), document.fonts.load("italic 400 40px Fraunces"), document.fonts.load("500 30px 'DM Mono'")]).then(() => { drawLabel(labelCanvas, colorName); labelTex.needsUpdate = true; dirty = true; }); } catch (_) {}
  const labelMat = new THREE.MeshStandardMaterial({ map: labelTex, transparent: true, roughness: 1, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, envMapIntensity: 0.5 });

  // tray
  const trayGeo = buildTrayGeometry();
  const tray = new THREE.Group();
  const trayMesh = new THREE.Mesh(trayGeo, pulp);
  const skirtMesh = new THREE.Mesh(buildSkirtGeometry(), pulp);
  [trayMesh, skirtMesh].forEach((m) => { m.castShadow = true; m.receiveShadow = true; tray.add(m); });
  scene.add(tray);

  // lid on a hinge at the back edge
  const lidGeo = buildLidGeometry();
  const lidPivot = new THREE.Group();
  const lid = new THREE.Group();
  const lidMesh = new THREE.Mesh(lidGeo, pulp);
  lidMesh.castShadow = true; lidMesh.receiveShadow = true;
  lid.add(lidMesh);
  const labelGeo = new THREE.PlaneGeometry(1.55, 0.7);
  labelGeo.rotateX(-Math.PI / 2);
  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  labelMesh.position.set(0, LID_H + 0.021, 0.02);
  lid.add(labelMesh);
  { // moulded ribs and a lip on the underside, so the open lid reads as a pressed shell and not a flat slab
    const a = lidGeo.userData.a0, b = lidGeo.userData.b0, yb = LID_H - 0.05;
    const add = (w, h, d, x, y, z) => { const bg = new THREE.BoxGeometry(w, h, d); const n = bg.attributes.position.count; const cc = new Float32Array(n * 3).fill(0.93); bg.setAttribute('color', new THREE.BufferAttribute(cc, 3)); const m = new THREE.Mesh(bg, pulp); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; lid.add(m); };
    // v14: low, rounded mouldings (a pressed shell has soft ribs, not square sticks)
    const rib = (len, x, y, z, alongX, r) => { const cg = new THREE.CylinderGeometry(r, r, len, 12, 1); if (alongX) { cg.scale(0.55, 1, 1); cg.rotateZ(Math.PI / 2); } else { cg.scale(1, 1, 0.55); cg.rotateX(Math.PI / 2); } const n = cg.attributes.position.count; const cc = new Float32Array(n * 3).fill(0.97); cg.setAttribute('color', new THREE.BufferAttribute(cc, 3)); const m = new THREE.Mesh(cg, pulp); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; lid.add(m); };
    for (const zz of [-0.34, 0.34]) rib(a * 1.62, 0, yb + 0.022, b * zz * 1.2, true, 0.03);
    for (let i = -2; i <= 2; i++) rib(b * 1.3, i * a * 0.36, yb + 0.022, 0, false, 0.024);
    add(a * 1.86, 0.045, 0.04, 0, LID_H - 0.04, b * 0.9); add(a * 1.86, 0.045, 0.04, 0, LID_H - 0.04, -b * 0.9);
  }
  lid.position.z = lidGeo.userData.b0; // back edge sits on the pivot
  lidPivot.add(lid);
  const HINGE = { y: -0.035, z: -lidGeo.userData.b0 };
  lidPivot.position.set(0, HINGE.y, HINGE.z);
  scene.add(lidPivot);

  // eggs: none identical
  const eggTex = eggTextures();
  const rnd = mulberry32(2026);
  const eggs = [];
  const eggGroup = new THREE.Group();
  scene.add(eggGroup);
  for (let r = 0; r < 2; r++) for (let c = 0; c < COLS; c++) {
    const sL = 0.955 + rnd() * 0.1, sW = 0.965 + rnd() * 0.075;
    const geo = eggGeometry(rnd, sL, sW);
    const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0, sheen: 0.45, sheenRoughness: 0.8, sheenColor: new THREE.Color(0xfff1e2), bumpScale: 0.5, envMapIntensity: 0.95 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    const holder = new THREE.Group();
    holder.add(mesh);
    const x = cupX(c) + (rnd() - 0.5) * 0.014, z = ROWS_Z[r] + (rnd() - 0.5) * 0.014;
    holder.position.set(x, -0.015 + (rnd() - 0.5) * 0.012, z);
    const tilt = { x: (rnd() - 0.5) * 0.1, z: (rnd() - 0.5) * 0.1 };
    mesh.rotation.set(tilt.x, rnd() * Math.PI * 2, tilt.z);
    eggGroup.add(holder);
    const seed = { h: rnd(), s: rnd(), l: rnd(), ox: rnd(), oy: rnd(), rot: rnd() * 6.28 };
    eggs.push({ holder, mesh, mat, base: holder.position.clone(), tilt, seed, c, r, lift: 0.7 + rnd() * 0.2, delay: c * 0.026 + r * 0.04 + rnd() * 0.03, oy: 0, vy: 0, wx: 0, vwx: 0, wz: 0, vwz: 0, pr: null, pv: 0, kick: 0.6 + rnd() * 0.8, sx: rnd() < 0.5 ? -1 : 1, sz: rnd() < 0.5 ? -1 : 1, t: 0, rise: 0, spin: (rnd() - 0.5) * 1.4, drift: { x: (rnd() - 0.5) * 0.05, z: (rnd() - 0.5) * 0.05 } });
  }
  function applyEggColor(name) {
    colorName = name;
    for (const e of eggs) {
      const s = e.seed;
      const set = name === "white" ? eggTex.white : eggTex.brown;
      const col = new THREE.Color();
      if (name === "white") col.setHSL(0.105 + s.h * 0.02, 0.2 + s.s * 0.2, 0.8 + s.l * 0.08, THREE.SRGBColorSpace);
      else col.setHSL(0.07 + s.h * 0.02, 0.4 + s.s * 0.16, 0.47 + s.l * 0.1, THREE.SRGBColorSpace);
      e.mat.color.copy(col);
      const m = set.map.clone(); m.offset.set(s.ox, s.oy); m.rotation = s.rot; m.center.set(0.5, 0.5); m.repeat.set(1.5, 1.5); m.needsUpdate = true;
      const b = set.bump.clone(); b.offset.set(s.oy, s.ox); b.repeat.set(2.5, 2.5); b.needsUpdate = true;
      if (e.mat.map && e.mat.map !== set.map) { e.mat.map.dispose(); e.mat.bumpMap.dispose(); }
      e.mat.map = m; e.mat.bumpMap = b; e.mat.bumpScale = name === "white" ? 0.35 : 0.55;
      e.mat.roughness = name === "white" ? 0.5 : 0.44;
      e.mat.needsUpdate = true;
    }
    drawLabel(labelCanvas, name); labelTex.needsUpdate = true;
    dirty = true;
  }
  applyEggColor("brown");

  // ground: soft shadow only
  const groundY = -0.385;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.24, color: 0x3a2200 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = groundY; ground.receiveShadow = true;
  scene.add(ground);
  // contact shadow: a soft blob that widens and fades as parts separate
  const cs = document.createElement("canvas"); cs.width = cs.height = 128;
  { const g = cs.getContext("2d"); const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, "rgba(40,22,0,0.55)"); gr.addColorStop(0.55, "rgba(40,22,0,0.22)"); gr.addColorStop(1, "rgba(40,22,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const csTex = new THREE.CanvasTexture(cs);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: csTex, transparent: true, depthWrite: false, opacity: 1 }));
  contact.rotation.x = -Math.PI / 2; contact.position.y = groundY + 0.003; contact.renderOrder = -1;
  scene.add(contact);

  // ---------- state ----------
  const S = { q: 0, reduced: false, region: { x0: 0.04, x1: 0.96, y0: 0.14, y1: 0.9 } };
  const fitBox = new THREE.Box3(), tmpBox = new THREE.Box3(), fitC = new THREE.Vector3(), corner = new THREE.Vector3();
  const aspectInfo = { w: w0, h: h0 };
  const eggTop = (i, dx = 0, dz = 0) => ({ get: () => eggs[i].holder.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(dx, 0.3, dz)) });
  const anchors = [
    eggTop(6, -0.04, 0),
    eggTop(11, 0.05, 0),
    eggTop(5, 0.06, 0.1),
    { get: () => tray.localToWorld(new THREE.Vector3(1.28, -0.2, 0.6)) },
  ];

  function uOf(q) {
    // 0..1 explode amount over the scroll: build up, hold, then come back together
    // v13: smootherstep inside each stage, so the speed eases to zero at every stage boundary instead of changing abruptly
    const ss = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
    if (q <= 0.55) return ss(q / 0.55);
    if (q <= 0.78) return 1;
    if (q <= 0.95) return 1 - ss((q - 0.78) / 0.17);
    return 0;
  }
  const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const ph = (u, a, b) => ease(clamp((u - a) / (b - a)));

  // v14: kinematics first (pure function of q), then springy secondary motion on top (time based, see advance)
  const K = { u: 0, open: 0, lift: 0 };
  function kin(q) {
    const u = S.reduced ? 1 : uOf(q);
    const tO = clamp((u - 0.08) / 0.22);
    // the lid leaves and reaches the closed position with some speed, so a closing lid lands with a soft thump
    K.open = 0.45 * ease(tO) + 0.55 * (1 - Math.pow(1 - tO, 2.2));
    K.lift = ph(u, 0.28, 0.52);
    K.u = u;
    for (const e of eggs) {
      const a0 = 0.42 + e.delay, a1 = 0.82 + e.delay * 0.5, t = clamp((u - a0) / (a1 - a0));
      e.t = ease(t);
      // pops out of the cup quickly, then floats to a stop; on the way back it drops into the cup with some speed
      e.rise = e.lift * (0.4 * e.t + 0.6 * (1 - Math.pow(1 - t, 3)));
    }
    return u;
  }
  const SEC = { la: 0, vla: 0, ty: 0, vty: 0, pOpen: null, pv: 0, px: 0, py: 0, vpx: 0, vpy: 0, ptx: 0, pty: 0 };
  function springStep(x, v, k, c, f, h) { const a = -k * x - c * v + f; v += a * h; return [x + v * h, v]; }
  function advance(dt) {
    if (!(dt > 0)) return false;
    kin(S.q);
    const n = Math.min(32, Math.max(1, Math.ceil(dt / 0.008))), h = dt / n;
    let active = false;
    // lid landing: a small bounce on the hinge and a dip of the tray
    const ov = SEC.pOpen === null ? 0 : (K.open - SEC.pOpen) / dt;
    if (SEC.pOpen !== null && SEC.pOpen > 0.004 && K.open <= 0.004 && ov < -0.3) {
      const sp = Math.min(6, -ov);
      SEC.vla += sp * 0.11; SEC.vty -= sp * 0.035;
      for (const e of eggs) if (e.t < 0.01) e.vy += sp * 0.018 * e.kick;
    }
    SEC.pOpen = K.open;
    for (let i = 0; i < n; i++) {
      [SEC.la, SEC.vla] = springStep(SEC.la, SEC.vla, 200, 7, 0, h);
      [SEC.ty, SEC.vty] = springStep(SEC.ty, SEC.vty, 420, 13, 0, h);
      [SEC.px, SEC.vpx] = springStep(SEC.px - SEC.ptx, SEC.vpx, 30, 11, 0, h); SEC.px += SEC.ptx;
      [SEC.py, SEC.vpy] = springStep(SEC.py - SEC.pty, SEC.vpy, 30, 11, 0, h); SEC.py += SEC.pty;
    }
    SEC.la = clamp(SEC.la, -0.08, 0.08); SEC.ty = clamp(SEC.ty, -0.02, 0.02);
    active = Math.abs(SEC.la) + Math.abs(SEC.vla) * 0.05 + Math.abs(SEC.ty) * 4 + Math.abs(SEC.vty) * 0.2 > 2e-4
      || Math.abs(SEC.px - SEC.ptx) + Math.abs(SEC.py - SEC.pty) + Math.abs(SEC.vpx) * 0.05 + Math.abs(SEC.vpy) * 0.05 > 4e-4;
    for (const e of eggs) {
      if (e.pr === null) { e.pr = e.rise; e.pv = 0; continue; }
      const vel = (e.rise - e.pr) / dt;
      const acc = clamp((vel - e.pv) / dt, -60, 60);
      // landing in the cup: a little wobble, the faster it drops the more
      if (e.pr > 0.006 && e.rise <= 0.006 && vel < -0.15) {
        const sp = Math.min(4, -vel);
        e.vwx += e.sx * sp * 0.9 * e.kick; e.vwz += e.sz * sp * 0.7 * e.kick; e.vy += sp * 0.05;
      }
      e.pr = e.rise; e.pv = vel;
      for (let i = 0; i < n; i++) {
        // the egg lags a touch behind its own motion (inertia), then settles
        [e.oy, e.vy] = springStep(e.oy, e.vy, 330, 9, -acc * 0.0045, h);
        [e.wx, e.vwx] = springStep(e.wx, e.vwx, 260, 6.5, e.sx * acc * 0.01 * e.kick, h);
        [e.wz, e.vwz] = springStep(e.wz, e.vwz, 240, 6.5, e.sz * acc * 0.008 * e.kick, h);
      }
      e.oy = clamp(e.oy, -0.035, 0.05); e.wx = clamp(e.wx, -0.14, 0.14); e.wz = clamp(e.wz, -0.14, 0.14);
      if (!active && Math.abs(e.oy) * 10 + Math.abs(e.wx) + Math.abs(e.wz) + (Math.abs(e.vy) + Math.abs(e.vwx) + Math.abs(e.vwz)) * 0.03 > 6e-4) active = true;
    }
    if (!active) { // settle exactly, so the on-demand renderer can go idle
      SEC.la = SEC.vla = SEC.ty = SEC.vty = 0; SEC.px = SEC.ptx; SEC.py = SEC.pty; SEC.vpx = SEC.vpy = 0;
      for (const e of eggs) { e.oy = e.vy = e.wx = e.vwx = e.wz = e.vwz = 0; }
    }
    return active;
  }
  function resetSecondary() { SEC.la = SEC.vla = SEC.ty = SEC.vty = 0; SEC.pOpen = null; for (const e of eggs) { e.oy = e.vy = e.wx = e.vwx = e.wz = e.vwz = 0; e.pr = null; } }

  function pose(q) {
    const u = kin(q);
    const open = K.open, lift = K.lift;
    // lid: swing up on the hinge, then rise and lean back
    lidPivot.rotation.x = -(open * 1.95 - lift * 0.62 + SEC.la);
    lidPivot.position.set(0, HINGE.y + lift * 1.3 + SEC.ty, HINGE.z - lift * 0.4);
    tray.position.y = -ph(u, 0.34, 0.62) * 0.02 + SEC.ty;
    let eggMax = 0;
    for (const e of eggs) {
      const t = e.t, rise = e.rise + e.oy;
      e.holder.position.set(e.base.x + e.drift.x * t, e.base.y + Math.max(-0.006, rise) + SEC.ty * (1 - t), e.base.z + e.drift.z * t);
      e.holder.rotation.set(t * e.tilt.x * 3 + e.wx, t * e.spin * 0.35, t * e.tilt.z * 3 + e.wz);
      eggMax = Math.max(eggMax, rise);
    }
    const ext = ph(u, 0.28, 0.82);
    const az = lerp(-0.42, 0.18, smooth(0, 1, q)) + SEC.px * 0.06;
    const el = lerp(0.46, 0.36, ext) + SEC.py * 0.03;
    const R = S.region, aspect = aspectInfo.w / aspectInfo.h;
    const fx = R.x1 - R.x0, fy = R.y1 - R.y0;
    scene.updateMatrixWorld(true);
    fitBox.makeEmpty();
    for (const o of fitObjs) { tmpBox.setFromObject(o); fitBox.union(tmpBox); }
    fitBox.getCenter(fitC);
    fitC.x = 0;
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const fwd = dir.clone().negate();
    const rightV = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const upV = new THREE.Vector3().crossVectors(rightV, fwd).normalize();
    const tanV = Math.tan((camera.fov * Math.PI) / 360) * fy * 0.94;
    const tanH = Math.tan((camera.fov * Math.PI) / 360) * aspect * fx * 0.94;
    let dist = 6;
    for (let a = 0; a < 8; a++) {
      corner.set(a & 1 ? fitBox.max.x : fitBox.min.x, a & 2 ? fitBox.max.y : fitBox.min.y, a & 4 ? fitBox.max.z : fitBox.min.z).sub(fitC);
      const xc = Math.abs(corner.dot(rightV)), yc = Math.abs(corner.dot(upV)), zc = corner.dot(dir);
      dist = Math.max(dist, xc / tanH + zc, yc / tanV + zc);
    }
    camera.position.copy(fitC).addScaledVector(dir, dist);
    camera.lookAt(fitC);
    camera.aspect = aspect;
    const cx = (R.x0 + R.x1) / 2, cy = (R.y0 + R.y1) / 2;
    camera.setViewOffset(aspectInfo.w, aspectInfo.h, (0.5 - cx) * aspectInfo.w, (0.5 - cy) * aspectInfo.h, aspectInfo.w, aspectInfo.h);
    camera.updateProjectionMatrix();
    const spread = 1 + ext * 0.9;
    contact.scale.set(3.6 * spread, 1.5 * spread, 1);
    contact.material.opacity = lerp(1, 0.45, ext);
    return { u, ext };
  }

  const fitObjs = [tray, lidPivot, eggGroup];
  const projected = anchors.map(() => ({ x: 0, y: 0, v: 0 }));
  const bbox = { minX: 0, maxX: 1, minY: 0, maxY: 1 };
  let shadowKey = NaN;
  function render() {
    const info = pose(S.q);
    let sk = S.q * 7 + SEC.la * 3 + SEC.ty * 11;
    for (const e of eggs) sk += e.oy * 13 + e.wx * 5 + e.wz * 3;
    if (sk !== shadowKey) { shadowKey = sk; renderer.shadowMap.needsUpdate = true; }
    renderer.render(scene, camera);
    const v = new THREE.Vector3();
    // screen-space bounds of the carton, so labels can sit outside it
    let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9;
    for (let c = 0; c < 8; c++) {
      v.set(c & 1 ? fitBox.max.x : fitBox.min.x, c & 2 ? fitBox.max.y : fitBox.min.y, c & 4 ? fitBox.max.z : fitBox.min.z).project(camera);
      const px = (v.x * 0.5 + 0.5) * aspectInfo.w, py = (-v.y * 0.5 + 0.5) * aspectInfo.h;
      bx0 = Math.min(bx0, px); bx1 = Math.max(bx1, px); by0 = Math.min(by0, py); by1 = Math.max(by1, py);
    }
    bbox.minX = bx0; bbox.maxX = bx1; bbox.minY = by0; bbox.maxY = by1;
    anchors.forEach((a, i) => {
      v.copy(a.get()).project(camera);
      projected[i].x = (v.x * 0.5 + 0.5) * aspectInfo.w;
      projected[i].y = (-v.y * 0.5 + 0.5) * aspectInfo.h;
    });
    return info;
  }

  // v14: dynamic resolution. While the carton is moving on a slow GPU it renders at a lower pixel ratio so frames keep coming;
  // the moment it stops, one crisp full-resolution frame is drawn.
  const basePR = () => Math.min(window.devicePixelRatio || 1, 2);
  const QL = { levels: [1, 0.8, 0.64, 0.5], li: 0, cur: 1, bad: 0, good: 0, lastMove: 0 };
  function applyScale(sc) { if (sc === QL.cur) return; QL.cur = sc; renderer.setPixelRatio(basePR() * sc); renderer.setSize(aspectInfo.w, aspectInfo.h, false); }
  function resize(w, h) {
    aspectInfo.w = w; aspectInfo.h = h;
    renderer.setPixelRatio(basePR() * QL.cur);
    renderer.setSize(w, h, false);
    dirty = true;
  }

  // dev helper for static stills
  function snapshot(q, size) {
    const prevQ = S.q; S.q = q; resetSecondary();
    if (size) resize(size.w, size.h);
    render();
    const url = canvasEl.toDataURL("image/png");
    S.q = prevQ; dirty = true;
    return url;
  }

  return {
    state: S, anchors: projected, bbox, snapshot, resize, setColor: applyEggColor,
    markDirty() { dirty = true; },
    advance, _r: renderer, _scene: scene, _trayMesh: trayMesh,
    pointer(x, y) { SEC.ptx = clamp(x, -1, 1); SEC.pty = clamp(y, -1, 1); },
    quality: QL,
    frame(frameMs = 16, moving = false) {
      const now = performance.now();
      if (dirty && moving) {
        QL.lastMove = now;
        if (frameMs > 34) { QL.good = 0; if (++QL.bad >= 3 && QL.li < QL.levels.length - 1) { QL.li++; QL.bad = 0; } }
        else if (frameMs < 19) { QL.bad = 0; if (++QL.good >= 40 && QL.li > 0) { QL.li--; QL.good = 0; } }
        applyScale(QL.levels[QL.li]);
      } else if (!dirty && QL.cur !== 1 && now - QL.lastMove > 240) { applyScale(1); dirty = true; }
      if (!dirty) return null;
      dirty = false;
      return render();
    },
    isDirty() { return dirty; },
    uOf,
  };
}
