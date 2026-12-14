// Shared 3D engine for the Play Club block games: voxel world + mesher,
// walking character with simple physics, follow camera, laptop and touch controls.
import * as THREE from 'three';
import { GLTFLoader } from '../lib/jsm/loaders/GLTFLoader.js';
import { BLOCKS, ATLAS } from './blocks-data.js?v=5';

export { THREE };
const IS_TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

// ---------------------------------------------------------------- world
export class VoxelWorld {
  constructor(sx, sy, sz, { edgeSolid = false } = {}) {
    this.sx = sx; this.sy = sy; this.sz = sz; this.edgeSolid = edgeSolid;
    this.data = new Uint8Array(sx * sy * sz);
    this.chunk = 16; this.dirty = new Set();
    this.version = 0;
  }
  inside(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz; }
  get(x, y, z) {
    if (!this.inside(x, y, z)) return 0;
    return this.data[(y * this.sz + z) * this.sx + x];
  }
  set(x, y, z, id) {
    if (!this.inside(x, y, z)) return false;
    const i = (y * this.sz + z) * this.sx + x;
    if (this.data[i] === id) return false;
    this.data[i] = id; this.version++;
    const c = this.chunk, cx = Math.floor(x / c), cz = Math.floor(z / c);
    this.dirty.add(cx + ',' + cz);
    // neighbours share faces / ambient occlusion along the border
    if (x % c === 0) this.dirty.add(cx - 1 + ',' + cz); if (x % c === c - 1) this.dirty.add(cx + 1 + ',' + cz);
    if (z % c === 0) this.dirty.add(cx + ',' + (cz - 1)); if (z % c === c - 1) this.dirty.add(cx + ',' + (cz + 1));
    return true;
  }
  solidAt(x, y, z) {
    if (y < 0) return false;
    if (!this.inside(x, y, z)) return this.edgeSolid && y < this.sy + 40 && (x < 0 || z < 0 || x >= this.sx || z >= this.sz);
    const b = BLOCKS[this.get(x, y, z)];
    return !!(b && b.solid);
  }
  fill(x0, y0, z0, x1, y1, z1, id) {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
      for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++)
        for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.set(x, y, z, id);
  }
  markAllDirty() {
    for (let cx = 0; cx * this.chunk < this.sx; cx++) for (let cz = 0; cz * this.chunk < this.sz; cz++) this.dirty.add(cx + ',' + cz);
  }
  // Voxel ray traversal. Returns the first non-air cell hit, with the face normal.
  raycast(o, d, maxT = 40, test = id => id && !BLOCKS[id].liquid) {
    let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z);
    const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
    const tdx = Math.abs(1 / d.x), tdy = Math.abs(1 / d.y), tdz = Math.abs(1 / d.z);
    let tx = sx > 0 ? (x + 1 - o.x) * tdx : sx < 0 ? (o.x - x) * tdx : Infinity;
    let ty = sy > 0 ? (y + 1 - o.y) * tdy : sy < 0 ? (o.y - y) * tdy : Infinity;
    let tz = sz > 0 ? (z + 1 - o.z) * tdz : sz < 0 ? (o.z - z) * tdz : Infinity;
    let nx = 0, ny = 0, nz = 0, t = 0;
    while (t <= maxT) {
      if (this.inside(x, y, z) && test(this.get(x, y, z))) return { x, y, z, nx, ny, nz, t };
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; nx = -sx; ny = 0; nz = 0; }
      else if (ty < tz) { y += sy; t = ty; ty += tdy; nx = 0; ny = -sy; nz = 0; }
      else { z += sz; t = tz; tz += tdz; nx = 0; ny = 0; nz = -sz; }
    }
    return null;
  }
  serialize() { // run-length encoding, base64
    const out = []; const d = this.data;
    for (let i = 0; i < d.length;) { let j = i; while (j < d.length && d[j] === d[i] && j - i < 255) j++; out.push(d[i], j - i); i = j; }
    let s = ''; const bytes = new Uint8Array(out);
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  load(b64) {
    const s = atob(b64), d = this.data; let k = 0;
    for (let i = 0; i < s.length; i += 2) { const id = s.charCodeAt(i), n = s.charCodeAt(i + 1); for (let j = 0; j < n && k < d.length; j++) d[k++] = BLOCKS[id] ? id : 0; }
    if (k !== d.length) throw Error('size');
    this.version++; this.markAllDirty();
  }
}

// ---------------------------------------------------------------- mesher
const FACES = [
  { dir: [-1, 0, 0], shade: 0.78, c: [[0, 1, 0, 0, 1], [0, 0, 0, 0, 0], [0, 1, 1, 1, 1], [0, 0, 1, 1, 0]] },
  { dir: [1, 0, 0], shade: 0.78, c: [[1, 1, 1, 0, 1], [1, 0, 1, 0, 0], [1, 1, 0, 1, 1], [1, 0, 0, 1, 0]] },
  { dir: [0, -1, 0], shade: 0.55, c: [[1, 0, 1, 1, 0], [0, 0, 1, 0, 0], [1, 0, 0, 1, 1], [0, 0, 0, 0, 1]] },
  { dir: [0, 1, 0], shade: 1.0, c: [[0, 1, 1, 1, 1], [1, 1, 1, 0, 1], [0, 1, 0, 1, 0], [1, 1, 0, 0, 0]] },
  { dir: [0, 0, -1], shade: 0.88, c: [[1, 0, 0, 0, 0], [0, 0, 0, 1, 0], [1, 1, 0, 0, 1], [0, 1, 0, 1, 1]] },
  { dir: [0, 0, 1], shade: 0.88, c: [[0, 0, 1, 0, 0], [1, 0, 1, 1, 0], [0, 1, 1, 0, 1], [1, 1, 1, 1, 1]] },
];
const AO = [0.5, 0.68, 0.84, 1];
export class WorldMesh {
  // range: only chunks this close to the focus point (the player) are built; far ones are let go
  constructor(world, scene, atlasTex, { range = 0 } = {}) {
    this.world = world; this.scene = scene; this.meshes = new Map();
    this.range = range; this.fx = world.sx / 2; this.fz = world.sz / 2; this.cullT = 0;
    this.opaque = new THREE.MeshLambertMaterial({ map: atlasTex, vertexColors: true });
    this.clear = new THREE.MeshLambertMaterial({ map: atlasTex, vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
    const A = ATLAS, C = A.tile + A.pad * 2; this.W = C * A.cols; this.H = C * A.rows; this.C = C;
  }
  uv(tile, u, v) {
    const A = ATLAS, col = tile % A.cols, row = Math.floor(tile / A.cols), C = this.C;
    return [(col * C + A.pad + u * A.tile) / this.W, 1 - (row * C + A.pad + (1 - v) * A.tile) / this.H];
  }
  focus(x, z) { this.fx = x; this.fz = z; }
  dist(cx, cz) { const c = this.world.chunk; return Math.hypot(cx * c + c / 2 - this.fx, cz * c + c / 2 - this.fz); }
  update(budget = 99, near = Infinity) {
    const w = this.world;
    if (this.range) {
      if (++this.cullT > 40) { this.cullT = 0;
        for (const [key, ms] of this.meshes) { const [cx, cz] = key.split(',').map(Number);
          if (this.dist(cx, cz) > this.range + 40) { for (const m of ms) { this.scene.remove(m); m.geometry.dispose(); } this.meshes.delete(key); w.dirty.add(key); } } }
      if (!w.dirty.size) return;
      const lim = Math.min(this.range, near), list = [];
      for (const key of w.dirty) { const [cx, cz] = key.split(',').map(Number), d = this.dist(cx, cz); if (d <= lim) list.push([d, key, cx, cz]); }
      list.sort((a, b) => a[0] - b[0]);
      for (const [, key, cx, cz] of list) {
        if (budget-- <= 0) break;
        w.dirty.delete(key);
        if (cx < 0 || cz < 0 || cx * w.chunk >= w.sx || cz * w.chunk >= w.sz) continue;
        this.build(cx, cz);
      }
      return;
    }
    for (const key of [...w.dirty]) {
      if (budget-- <= 0) break;
      w.dirty.delete(key);
      const [cx, cz] = key.split(',').map(Number);
      if (cx < 0 || cz < 0 || cx * w.chunk >= w.sx || cz * w.chunk >= w.sz) continue;
      this.build(cx, cz);
    }
  }
  build(cx, cz) {
    const w = this.world, c = w.chunk, sets = [{ p: [], n: [], u: [], col: [], i: [] }, { p: [], n: [], u: [], col: [], i: [] }];
    const occ = (x, y, z) => { const b = BLOCKS[w.get(x, y, z)]; return b && !b.see ? 1 : 0; };
    for (let y = 0; y < w.sy; y++) for (let z = cz * c; z < Math.min(w.sz, cz * c + c); z++) for (let x = cx * c; x < Math.min(w.sx, cx * c + c); x++) {
      const id = w.get(x, y, z); if (!id) continue;
      const b = BLOCKS[id]; if (b.hidden) continue;
      const S = b.see ? sets[1] : sets[0];
      for (let f = 0; f < 6; f++) {
        const F = FACES[f], [dx, dy, dz] = F.dir, nid = w.get(x + dx, y + dy, z + dz), nb = BLOCKS[nid];
        if (nb && (!nb.see || nid === id)) continue;
        if (!w.inside(x + dx, y + dy, z + dz) && w.edgeSolid && dy === 0) continue;
        const tile = b.tiles[F.dir[1] > 0 ? 0 : F.dir[1] < 0 ? 2 : 1];
        const base = S.p.length / 3, aos = [];
        for (const [px, py, pz, u, v] of F.c) {
          S.p.push(x + px, y + py, z + pz); S.n.push(dx, dy, dz); S.u.push(...this.uv(tile, u, v));
          let ao = 3;
          if (!b.see) {
            // the two axes along the face
            const ax = dx ? [[0, py ? 1 : -1, 0], [0, 0, pz ? 1 : -1]] : dy ? [[px ? 1 : -1, 0, 0], [0, 0, pz ? 1 : -1]] : [[px ? 1 : -1, 0, 0], [0, py ? 1 : -1, 0]];
            const ox = x + dx, oy = y + dy, oz = z + dz;
            const s1 = occ(ox + ax[0][0], oy + ax[0][1], oz + ax[0][2]), s2 = occ(ox + ax[1][0], oy + ax[1][1], oz + ax[1][2]);
            const cc = occ(ox + ax[0][0] + ax[1][0], oy + ax[0][1] + ax[1][1], oz + ax[0][2] + ax[1][2]);
            ao = s1 && s2 ? 0 : 3 - s1 - s2 - cc;
          }
          aos.push(ao);
          const k = AO[ao] * F.shade * (b.glow ? 1.7 : 1);
          S.col.push(k, k, k);
        }
        if (aos[0] + aos[3] > aos[1] + aos[2]) S.i.push(base, base + 1, base + 3, base, base + 3, base + 2);
        else S.i.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
      }
    }
    const key = cx + ',' + cz, old = this.meshes.get(key);
    if (old) for (const m of old) { this.scene.remove(m); m.geometry.dispose(); }
    const made = [];
    sets.forEach((S, k) => {
      if (!S.i.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(S.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(S.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(S.u, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(S.col, 3));
      g.setIndex(S.i); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, k ? this.clear : this.opaque); m.renderOrder = k; m.matrixAutoUpdate = false;
      this.scene.add(m); made.push(m);
    });
    this.meshes.set(key, made);
  }
}

// ---------------------------------------------------------------- assets
export async function loadAssets() {
  const tl = new THREE.TextureLoader(), gl = new GLTFLoader();
  const [atlas, kid, star, flag] = await Promise.all([
    tl.loadAsync('assets/atlas.webp?v=4'),
    gl.loadAsync('assets/kid.glb'), gl.loadAsync('assets/star.glb'), gl.loadAsync('assets/flag.glb'),
  ]);
  atlas.colorSpace = THREE.SRGBColorSpace; atlas.magFilter = THREE.LinearFilter; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.anisotropy = 4;
  return { atlas, kid: kid.scene, star: star.scene, flag: flag.scene };
}

export const OUTFITS = [
  { name: 'Pink', shirt: '#ff6fae', pants: '#4b4f8f', hair: '#5a3825' },
  { name: 'Purple', shirt: '#9b6bff', pants: '#2f3a63', hair: '#f2c14e' },
  { name: 'Teal', shirt: '#2fc7b4', pants: '#55407a', hair: '#1f1a2e' },
];
export function savedOutfit() { const n = +localStorage.getItem('playclub.play3d.outfit'); return n >= 0 && n < OUTFITS.length ? n : 0; }

// ---------------------------------------------------------------- character
// extra models for one game, from assets/m/<name>.glb
export async function loadModels(names) {
  const gl = new GLTFLoader(), out = {};
  await Promise.all(names.map(async n => { out[n] = (await gl.loadAsync('assets/m/' + n + '.glb')).scene; }));
  return out;
}
// tint every mesh whose material is called `matName` (clones the material)
export function tint(obj, matName, color) {
  obj.traverse(m => { if (m.isMesh && m.material.name === matName) { m.material = m.material.clone(); m.material.color.set(color).convertSRGBToLinear(); } });
}
// little burst of puffs, cleans itself up
export function poof(scene, pos, color = 0xffffff, n = 14) {
  const g = new THREE.SphereGeometry(0.12, 8, 6), parts = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, transparent: true }));
    m.position.copy(pos); const a = Math.random() * Math.PI * 2, u = Math.random();
    m.userData.v = new THREE.Vector3(Math.cos(a) * (1 + u * 2), 2 + Math.random() * 2.5, Math.sin(a) * (1 + u * 2));
    scene.add(m); parts.push(m);
  }
  let t = 0;
  const tick = () => {
    t += 1 / 60;
    for (const m of parts) { m.userData.v.y -= 9 / 60; m.position.addScaledVector(m.userData.v, 1 / 60); m.material.opacity = Math.max(0, 1 - t * 1.6); m.scale.setScalar(1 + t * 1.5); }
    if (t < 0.65) requestAnimationFrame(tick); else for (const m of parts) { scene.remove(m); m.material.dispose(); }
  };
  requestAnimationFrame(tick);
}
export class Character {
  constructor(template, outfit) {
    this.root = new THREE.Group();
    this.model = template.clone(true); this.root.add(this.model);
    this.parts = {};
    this.model.traverse(o => {
      if (['legL', 'legR', 'armL', 'armR', 'head', 'body'].includes(o.name)) { this.parts[o.name] = o; o.userData.y0 = o.position.y; }
      if (o.isMesh) { o.material = o.material.clone(); o.castShadow = false; }
    });
    this.setOutfit(outfit);
    // soft blob shadow under the player helps judge jumps
    const sg = new THREE.CircleGeometry(0.42, 24); sg.rotateX(-Math.PI / 2);
    this.shadow = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
    this.shadow.renderOrder = 2;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0;
    this.onGround = false; this.coyote = 0; this.jumpBuf = 0; this.phase = 0; this.ground = null; this.platform = null;
    this.hw = 0.3; this.h = 1.62;
  }
  setOutfit(i) {
    const o = OUTFITS[i] || OUTFITS[0];
    this.model.traverse(m => { if (m.isMesh) { const n = m.material.name; if (o[n]) m.material.color.set(o[n]).convertSRGBToLinear(); } });
  }
  swing() { this.swingT = 0.32; }
  animate(dt) {
    const sp = Math.hypot(this.vel.x, this.vel.z), P = this.parts;
    this.phase += dt * (4 + sp * 1.6);
    let swing = this.onGround ? Math.min(1, sp / 4) * Math.sin(this.phase) * 0.75 : 0;
    const air = this.onGround ? 0 : 1;
    if (P.legL) { P.legL.rotation.x = swing + air * 0.35; P.legR.rotation.x = -swing - air * 0.15; }
    if (P.armL) { P.armL.rotation.x = -swing * 0.9 - air * 2.4; P.armR.rotation.x = swing * 0.9 - air * 2.4; P.armL.rotation.z = -air * 0.2; P.armR.rotation.z = air * 0.2; }
    if (this.swingT > 0 && P.armR) { this.swingT -= dt; const k = Math.max(0, this.swingT) / 0.32; P.armR.rotation.x = -2.6 * Math.sin(k * Math.PI); }
    if (this.slide > 0 && P.body) { /* lean back for sliding */ }
    const bob = this.onGround ? Math.abs(Math.sin(this.phase)) * 0.03 * Math.min(1, sp / 4) : 0;
    for (const k of ['body', 'head', 'armL', 'armR']) if (P[k]) P[k].position.y = P[k].userData.y0 + bob;
    this.root.position.copy(this.pos);
    let d = this.yaw - this.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.root.rotation.y += d * Math.min(1, dt * 14);
  }
}

// ---------------------------------------------------------------- physics
function boxHitsWorld(w, minx, miny, minz, maxx, maxy, maxz) {
  for (let y = Math.floor(miny); y <= Math.floor(maxy - 1e-6); y++)
    for (let z = Math.floor(minz); z <= Math.floor(maxz - 1e-6); z++)
      for (let x = Math.floor(minx); x <= Math.floor(maxx - 1e-6); x++) if (w.solidAt(x, y, z)) return true;
  return false;
}
function boxHitsPlat(p, minx, miny, minz, maxx, maxy, maxz) {
  return maxx > p.min.x && minx < p.max.x && maxy > p.min.y && miny < p.max.y && maxz > p.min.z && minz < p.max.z;
}
export function stepCharacter(ch, w, plats, input, dt, ev) {
  const SPEED = input.run ? 6.2 : 5.2, G = 28;
  // carried by the platform we stand on
  if (ch.platform) ch.pos.add(ch.platform.delta);
  const want = new THREE.Vector3(input.x, 0, input.z).multiplyScalar(SPEED);
  const acc = ch.onGround ? 14 : 7;
  ch.vel.x += (want.x - ch.vel.x) * Math.min(1, dt * acc);
  ch.vel.z += (want.z - ch.vel.z) * Math.min(1, dt * acc);
  if (Math.hypot(want.x, want.z) > 0.3) ch.yaw = Math.atan2(want.x, want.z);
  ch.coyote = ch.onGround ? 0.12 : Math.max(0, ch.coyote - dt);
  ch.jumpBuf = input.jump ? 0.16 : Math.max(0, ch.jumpBuf - dt);
  if (ch.jumpBuf > 0 && ch.coyote > 0) { ch.vel.y = 10; ch.jumpBuf = 0; ch.coyote = 0; ch.onGround = false; ev.jump && ev.jump(); }
  ch.vel.y = Math.max(-30, ch.vel.y - G * dt);
  const hw = ch.hw, h = ch.h;
  const hit = (px, py, pz) => {
    const a = [px - hw, py, pz - hw, px + hw, py + h, pz + hw];
    if (boxHitsWorld(w, ...a)) return true;
    for (const p of plats) if (boxHitsPlat(p, ...a)) return p;
    return false;
  };
  let blockedH = false;
  for (const axis of ['x', 'z']) {
    const step = ch.vel[axis] * dt; if (!step) continue;
    const n = ch.pos.clone(); n[axis] += step;
    if (hit(n.x, n.y, n.z)) {
      blockedH = true;
      // slide to the edge in small steps
      let lo = 0, hi = 1;
      for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2, t = ch.pos.clone(); t[axis] += step * m; if (hit(t.x, t.y, t.z)) hi = m; else lo = m; }
      ch.pos[axis] += step * lo; ch.vel[axis] = 0;
    } else ch.pos[axis] = n[axis];
  }
  // auto-jump up one block when walking into it
  if (blockedH && ch.onGround && Math.hypot(want.x, want.z) > 0.5) {
    const fx = ch.pos.x + Math.sin(ch.yaw) * 0.5, fz = ch.pos.z + Math.cos(ch.yaw) * 0.5, fy = Math.floor(ch.pos.y + 0.05);
    if (w.solidAt(Math.floor(fx), fy, Math.floor(fz)) && !w.solidAt(Math.floor(fx), fy + 1, Math.floor(fz)) && !w.solidAt(Math.floor(fx), fy + 2, Math.floor(fz)) && !w.solidAt(Math.floor(ch.pos.x), fy + 2, Math.floor(ch.pos.z)))
      { ch.vel.y = 8.3; ch.onGround = false; }
  }
  const dy = ch.vel.y * dt, ny = ch.pos.y + dy;
  const yh = hit(ch.pos.x, ny, ch.pos.z);
  ch.platform = null;
  if (yh) {
    if (dy < 0) {
      // land on the top of whatever we hit
      let lo = 0, hi = 1; for (let i = 0; i < 8; i++) { const m = (lo + hi) / 2; if (hit(ch.pos.x, ch.pos.y + dy * m, ch.pos.z)) hi = m; else lo = m; }
      ch.pos.y += dy * lo;
      if (yh !== true && yh.min) { ch.pos.y = yh.max.y; ch.platform = yh; }
      else { const fy = Math.round(ch.pos.y); if (Math.abs(ch.pos.y - fy) < 0.06) ch.pos.y = fy; }
      if (!ch.onGround && ch.vel.y < -6) ev.land && ev.land();
      ch.onGround = true; ch.vel.y = 0;
    } else { ch.vel.y = 0; }
  } else { ch.pos.y = ny; ch.onGround = false; }
  // what are we standing on / touching?
  if (ch.onGround && !ch.platform) {
    const under = new Set();
    for (const [ox, oz] of [[-hw + 0.05, -hw + 0.05], [hw - 0.05, -hw + 0.05], [-hw + 0.05, hw - 0.05], [hw - 0.05, hw - 0.05], [0, 0]]) {
      const id = w.get(Math.floor(ch.pos.x + ox), Math.floor(ch.pos.y - 0.05), Math.floor(ch.pos.z + oz)); if (id) under.add(id);
    }
    for (const id of under) {
      const b = BLOCKS[id];
      if (b.bounce) { ch.vel.y = 17; ch.onGround = false; ev.bounce && ev.bounce(); }
      if (b.checkpoint) ev.checkpoint && ev.checkpoint(Math.floor(ch.pos.x), Math.floor(ch.pos.y), Math.floor(ch.pos.z));
      if (b.finish) ev.finish && ev.finish();
      if (b.hazard) ev.hazard && ev.hazard();
    }
  }
  // lava or water we are inside
  for (let y = Math.floor(ch.pos.y); y <= Math.floor(ch.pos.y + 1); y++) {
    const b = BLOCKS[w.get(Math.floor(ch.pos.x), y, Math.floor(ch.pos.z))];
    if (b && b.hazard) ev.hazard && ev.hazard();
  }
  if (ch.pos.y < -12) ev.fall && ev.fall();
}

export function placeShadow(ch, w, plats) {
  let top = null;
  const x = Math.floor(ch.pos.x), z = Math.floor(ch.pos.z);
  for (let y = Math.floor(ch.pos.y + 0.01); y >= Math.max(0, Math.floor(ch.pos.y) - 14); y--) if (w.solidAt(x, y, z) && y + 1 <= ch.pos.y + 0.02) { top = y + 1; break; }
  for (const p of plats) if (ch.pos.x > p.min.x && ch.pos.x < p.max.x && ch.pos.z > p.min.z && ch.pos.z < p.max.z && p.max.y <= ch.pos.y + 0.02 && (top === null || p.max.y > top)) top = p.max.y;
  if (top === null) { ch.shadow.visible = false; return; }
  ch.shadow.visible = true; ch.shadow.position.set(ch.pos.x, top + 0.02, ch.pos.z);
  const k = Math.max(0.35, 1 - (ch.pos.y - top) / 8); ch.shadow.scale.setScalar(k); ch.shadow.material.opacity = 0.3 * k;
}

// ---------------------------------------------------------------- stage: renderer, sky, lights
export function makeStage(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: !IS_TOUCH || devicePixelRatio < 2, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, IS_TOUCH ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 300);
  const sky = new THREE.Color('#8fd3ff');
  scene.fog = new THREE.Fog(sky, 40, 110);
  // gradient sky dome
  const sg = new THREE.SphereGeometry(200, 24, 12), cols = [];
  const top = new THREE.Color('#3d8fe6'), hor = new THREE.Color('#bfe8ff');
  for (let i = 0; i < sg.attributes.position.count; i++) { const y = sg.attributes.position.getY(i) / 200; const c = hor.clone().lerp(top, Math.max(0, y) ** 0.6); cols.push(c.r, c.g, c.b); }
  sg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const dome = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  dome.renderOrder = -1; scene.add(dome);
  scene.add(new THREE.HemisphereLight(0xeaf6ff, 0xb9a77f, 2.3));
  const sun = new THREE.DirectionalLight(0xfff3dc, 2.0); sun.position.set(30, 50, 20); scene.add(sun);
  const resize = () => {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h, false); renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
    camera.aspect = w / h; camera.fov = w < h ? 72 : 60; camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize); resize();
  return { renderer, scene, camera, dome, resize };
}

// ---------------------------------------------------------------- follow camera
export class FollowCam {
  constructor(camera) { this.cam = camera; this.yaw = Math.PI; this.pitch = 0.42; this.dist = IS_TOUCH ? 7.5 : 7; this.lastTouch = -10; this.target = new THREE.Vector3(); }
  update(ch, w, dt, now) {
    const sp = Math.hypot(ch.vel.x, ch.vel.z);
    if (sp > 1 && now - this.lastTouch > 1.6) {
      const want = ch.yaw + Math.PI; let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) < 2.6) this.yaw += d * Math.min(1, dt * 1.6);
    }
    this.target.lerp(new THREE.Vector3(ch.pos.x, ch.pos.y + 1.25, ch.pos.z), Math.min(1, dt * 12));
    const dir = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    let d = this.dist;
    const hit = w.raycast(this.target, dir, d, id => id && BLOCKS[id].solid && !BLOCKS[id].see);
    if (hit) d = Math.max(1.2, hit.t - 0.25);
    this.cam.position.copy(this.target).addScaledVector(dir, d);
    this.cam.lookAt(this.target);
  }
  moveVector(ix, iy) {
    const f = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), r = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const v = f.multiplyScalar(iy).add(r.multiplyScalar(ix)); if (v.length() > 1) v.normalize(); return v;
  }
}

// ---------------------------------------------------------------- input (keyboard, mouse, touch)
export class Input {
  constructor(el, ui, cam, { onTap } = {}) {
    this.el = el; this.cam = cam; this.onTap = onTap; this.keys = new Set(); this.stick = { x: 0, y: 0, id: null };
    this.jumpHeld = false; this.jumpPressed = false; this.touch = IS_TOUCH;
    this.drags = new Map();
    addEventListener('keydown', e => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.key === ' ' && !e.repeat) this.jumpPressed = true;
      this.keys.add(e.key.toLowerCase());
    });
    addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => { this.keys.clear(); this.stick.x = this.stick.y = 0; this.stick.id = null; ui.knob.parentNode.classList.remove('on'); });
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('wheel', e => { e.preventDefault(); cam.dist = Math.max(3.5, Math.min(15, cam.dist * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });
    // touch joystick (left part of the screen) and camera drags / taps (everywhere else)
    const base = ui.knob.parentNode, R = 56;
    el.addEventListener('pointerdown', e => {
      el.setPointerCapture?.(e.pointerId);
      const rect = el.getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top;
      if (e.pointerType === 'touch' && this.stick.id === null && x < rect.width * 0.42 && y > rect.height * 0.28 && !this.buildOnly) {
        this.stick.id = e.pointerId; this.stick.ox = e.clientX; this.stick.oy = e.clientY;
        base.style.left = x + 'px'; base.style.top = y + 'px'; base.classList.add('on'); ui.knob.style.transform = 'translate(-50%,-50%)';
        return;
      }
      this.drags.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: e.timeStamp, moved: false, button: e.button });
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId === this.stick.id) {
        let dx = e.clientX - this.stick.ox, dy = e.clientY - this.stick.oy; const l = Math.hypot(dx, dy);
        if (l > R) { dx *= R / l; dy *= R / l; }
        this.stick.x = dx / R; this.stick.y = -dy / R;
        ui.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        return;
      }
      const d = this.drags.get(e.pointerId); if (!d) return;
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 9) d.moved = true;
      if (d.moved) {
        cam.yaw -= (e.clientX - d.x) * 0.0075; cam.pitch = Math.max(0.05, Math.min(1.25, cam.pitch + (e.clientY - d.y) * 0.005));
        cam.lastTouch = performance.now() / 1000;
      }
      d.x = e.clientX; d.y = e.clientY;
    });
    const end = e => {
      if (e.pointerId === this.stick.id) { this.stick.id = null; this.stick.x = this.stick.y = 0; base.classList.remove('on'); return; }
      const d = this.drags.get(e.pointerId); if (!d) return; this.drags.delete(e.pointerId);
      if (e.type === 'pointerup' && !d.moved && e.timeStamp - d.t < 450 && this.onTap) this.onTap(e.clientX, e.clientY, d.button === 2 ? 'alt' : 'main');
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    const jb = ui.jump;
    const down = e => { e.preventDefault(); e.stopPropagation(); this.jumpHeld = true; this.jumpPressed = true; jb.classList.add('down'); };
    const up = e => { e.preventDefault(); this.jumpHeld = false; jb.classList.remove('down'); };
    jb.addEventListener('pointerdown', down); jb.addEventListener('pointerup', up); jb.addEventListener('pointercancel', up); jb.addEventListener('pointerleave', up);
  }
  read() {
    const k = this.keys;
    let x = (k.has('arrowright') || k.has('d') ? 1 : 0) - (k.has('arrowleft') || k.has('a') ? 1 : 0);
    let y = (k.has('arrowup') || k.has('w') ? 1 : 0) - (k.has('arrowdown') || k.has('s') ? 1 : 0);
    if (this.stick.id !== null) { x = this.stick.x; y = this.stick.y; if (Math.hypot(x, y) < 0.18) x = y = 0; }
    const jump = this.jumpPressed || (k.has(' ') && false);
    this.jumpPressed = false;
    return { x, y, jump };
  }
}

// ---------------------------------------------------------------- tiny sound effects
let actx = null;
export const sound = {
  muted: localStorage.getItem('playclub.play3d.mute') === '1',
  toggle() { this.muted = !this.muted; localStorage.setItem('playclub.play3d.mute', this.muted ? '1' : '0'); return this.muted; },
  play(kind) {
    if (this.muted) return;
    try {
      try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch {} // iPhone silent switch
      if (!actx || actx.state === 'closed') actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state !== 'running') actx.resume(); // also wakes sound that a phone "interrupted" in the background
      const t = actx.currentTime, g = actx.createGain(); g.connect(actx.destination);
      const tone = (f0, f1, dur, type = 'sine', vol = 0.18, at = 0) => {
        const o = actx.createOscillator(), gg = actx.createGain(); o.type = type; o.connect(gg); gg.connect(g);
        o.frequency.setValueAtTime(f0, t + at); o.frequency.exponentialRampToValueAtTime(f1, t + at + dur);
        gg.gain.setValueAtTime(vol, t + at); gg.gain.exponentialRampToValueAtTime(0.001, t + at + dur); o.start(t + at); o.stop(t + at + dur + 0.02);
      };
      if (kind === 'jump') tone(320, 640, 0.16, 'triangle', 0.12);
      if (kind === 'bounce') tone(260, 900, 0.3, 'triangle', 0.15);
      if (kind === 'coin') { tone(880, 880, 0.08, 'square', 0.08); tone(1320, 1320, 0.16, 'square', 0.08, 0.08); }
      if (kind === 'place') tone(180, 90, 0.08, 'square', 0.12);
      if (kind === 'break') tone(140, 60, 0.12, 'sawtooth', 0.1);
      if (kind === 'fall') tone(500, 120, 0.4, 'triangle', 0.12);
      if (kind === 'check') { tone(660, 660, 0.1, 'triangle', 0.12); tone(990, 990, 0.18, 'triangle', 0.12, 0.1); }
      if (kind === 'bonk') { tone(520, 220, 0.12, 'square', 0.12); tone(260, 180, 0.1, 'triangle', 0.14); }
      if (kind === 'poof') { tone(700, 1400, 0.18, 'triangle', 0.12); tone(1050, 2100, 0.2, 'sine', 0.1, 0.08); }
      if (kind === 'oof') tone(300, 150, 0.22, 'triangle', 0.14);
      if (kind === 'hatch') { tone(600, 900, 0.1, 'triangle', 0.12); tone(900, 1350, 0.12, 'triangle', 0.12, 0.1); tone(1200, 1800, 0.2, 'sine', 0.1, 0.22); }
      if (kind === 'swoosh') tone(900, 300, 0.12, 'sine', 0.08);
      if (kind === 'piano') { const P = [523, 587, 659, 784, 880, 1047]; let i = Math.floor(Math.random() * 3); for (let k = 0; k < 5; k++) { tone(P[i], P[i], 0.38, 'triangle', 0.12, k * 0.17); i = Math.max(0, Math.min(5, i + [-1, 1, 1, 2, -2][Math.floor(Math.random() * 5)])); } }
      if (kind === 'dance') [523, 659, 784, 659, 523, 659, 784, 1047, 880, 784, 659, 784].forEach((f, i) => { tone(f, f, 0.18, 'square', 0.06, i * 0.2); if (i % 2 === 0) tone(f / 2, f / 2, 0.15, 'triangle', 0.1, i * 0.2); });
      if (kind === 'win') [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.13, i * 0.12));
    } catch {}
  },
};

export { IS_TOUCH };
