// Block Builder's living world: villagers who trade, horses to ride, weather, and fires to warm up by.
import { THREE, tint, poof } from './engine.js?v=4';
import { B, BLOCKS } from './blocks-data.js?v=3';
import { biomeAt } from './outdoors.js?v=1';

export const JOBS = [
  { id: 'farmer', name: 'Fern', job: 'farmer', icon: '🌾', hat: 'hat_farmer', shirt: '#7fd36f', apron: '#fff6e0', hair: '#6b4226', skin: '#f1c7a1',
    hello: 'Hi there! I grow the crunchiest apples.', trades: [[{ carrot: 2 }, { apple: 1 }], [{ pumpkin: 1 }, { apple: 2 }], [{ berry: 2 }, { bread: 1 }]] },
  { id: 'baker', name: 'Bea', job: 'baker', icon: '🧁', hat: 'hat_baker', shirt: '#ff8fc0', apron: '#ffffff', hair: '#f0c35a', skin: '#ffd9bd',
    hello: 'Mmm, smell that? Fresh from my oven!', trades: [[{ carrot: 1, berry: 1 }, { cookie: 2 }], [{ pumpkin: 1, berry: 2 }, { cake: 1 }], [{ fish: 1 }, { bread: 1 }]] },
  { id: 'fisher', name: 'Finn', job: 'fisher', icon: '🎣', hat: 'hat_fisher', shirt: '#6cc8ff', apron: '#ffd166', hair: '#2b2b38', skin: '#c58c63',
    hello: 'Ahoy! Fish for gems, that is my deal.', trades: [[{ fish: 2 }, { gem: 1 }], [{ carrot: 3 }, { fish: 2 }], [{ gem: 1 }, { fish: 3 }]] },
  { id: 'builder', name: 'Bo', job: 'builder', icon: '🔨', hat: 'hat_builder', shirt: '#ff9b45', apron: '#8a5a3c', hair: '#4a2f18', skin: '#8d5a3b',
    hello: 'Bring me treasure from the caves and I will teach you special blocks!', trades: [[{ iron: 3 }, { unlock: 'iron' }], [{ gold: 2 }, { unlock: 'lantern' }], [{ gem: 2 }, { unlock: 'crystal' }], [{ coal: 4 }, { gem: 1 }]] },
  { id: 'stable', name: 'Sage', job: 'horse helper', icon: '🐴', hat: 'hat_stable', shirt: '#c98b5a', apron: '#5a3a22', hair: '#b04a2a', skin: '#f1c7a1',
    hello: 'The wild horses in my paddock love apples. Feed one and it is yours to ride!', trades: [[{ carrot: 2 }, { apple: 1 }], [{ berry: 2 }, { apple: 1 }]] },
  { id: 'gems', name: 'Goldie', job: 'gem keeper', icon: '💎', hat: 'hat_gem', shirt: '#b48cff', apron: '#ffd166', hair: '#2b2b38', skin: '#ffd9bd',
    hello: 'Ooh, sparkly things! Dig in the caves for coal, iron and gold.', trades: [[{ coal: 3 }, { gem: 1 }], [{ gold: 1 }, { gem: 2 }], [{ iron: 2 }, { gold: 1 }]] },
];
const HORSE_COLORS = ['#c98b5a', '#f4f1ec', '#3a3340', '#9b9bab', '#8a4a2a'];
const MANE_COLORS = ['#5a3a22', '#d9c7a8', '#1e1a24', '#ffffff', '#f0c35a'];
const HORSE_NAMES = ['Buttercup', 'Pepper', 'Clover', 'Maple', 'Daisy', 'Biscuit'];
const HORSES_KEY = 'playclub.blocks.horses', WEATHER_KEY = 'playclub.blocks.weather';
const WEATHERS = [['clear', 4], ['rain', 2.5], ['cold', 2], ['hot', 1.5]];

function nameTag(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.font = 'bold 30px system-ui, sans-serif'; const w = Math.min(250, g.measureText(text).width + 30);
  g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.roundRect((256 - w) / 2, 8, w, 48, 22); g.fill();
  g.fillStyle = '#45307a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 33);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(1.6, 0.4, 1); return s;
}

export function createLife(api) {
  const { ctx, models, world, SY, CLOUD } = api;
  const { stage, player, toast, sound, $ } = ctx;
  const scene = stage.scene;
  const parts = (root, names) => { const out = {}; root.traverse(o => { if (names.includes(o.name)) out[o.name] = o; }); return out; };
  const walkable = (x, z, fromY) => { const s = api.surfaceTop(x, z); const id = world.get(Math.floor(x), s - 1, Math.floor(z)); return { ok: id !== B.water && id !== B.ice && Math.abs(s - fromY) <= 1.05, y: s }; };

  // ---------------- villagers
  const villagers = [];
  function placeVillagers() {
    for (const v of villagers) scene.remove(v.root); villagers.length = 0;
    const vil = api.village; if (!vil) return;
    JOBS.forEach((j, i) => {
      const root = models.villager.clone(true);
      root.traverse(o => { if (o.isMesh) o.material = o.material.clone(); if (o.name.startsWith('hat_') && o.name !== j.hat) o.visible = false; });
      tint(root, 'shirt', j.shirt); tint(root, 'apron', j.apron); tint(root, 'hair', j.hair); tint(root, 'skin', j.skin);
      const a = i / JOBS.length * Math.PI * 2, x = vil.x + Math.cos(a) * 5, z = vil.z + Math.sin(a) * 5;
      root.position.set(x, api.surfaceTop(x, z), z); root.userData.kind = 'villager'; root.userData.job = j;
      const tag = nameTag(`${j.icon} ${j.name}`); tag.position.set(0, 2.35, 0); root.add(tag);
      scene.add(root);
      villagers.push({ root, j, dir: Math.random() * 6, t: Math.random() * 2, walk: 0, ph: Math.random() * 6, p: parts(root, ['armL', 'armR', 'legL', 'legR']), tag });
    });
  }
  function updateVillagers(dt) {
    const vil = api.village; if (!vil) return;
    for (const v of villagers) {
      const p = v.root.position, toP = new THREE.Vector3(player.pos.x - p.x, 0, player.pos.z - p.z), near = toP.length() < 3.2;
      v.t -= dt; if (v.t <= 0) { v.t = 2 + Math.random() * 3; v.walk = Math.random() < 0.55 ? 1.1 : 0; v.dir = Math.random() * Math.PI * 2; }
      let want = v.dir, speed = near ? 0 : v.walk;
      if (near) want = Math.atan2(toP.x, toP.z);
      if (speed) {
        const nx = p.x + Math.sin(want) * speed * dt, nz = p.z + Math.cos(want) * speed * dt, w = walkable(nx, nz, p.y);
        if (w.ok && Math.hypot(nx - vil.x, nz - vil.z) < vil.r) { p.x = nx; p.z = nz; } else v.t = 0;
      }
      let d = want - v.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); v.root.rotation.y += d * Math.min(1, dt * 5);
      p.y += (api.surfaceTop(p.x, p.z) - p.y) * Math.min(1, dt * 10);
      v.ph += dt * (speed ? 7 : 2); const sw = speed ? Math.sin(v.ph) * 0.6 : 0;
      if (v.p.legL) { v.p.legL.rotation.x = sw; v.p.legR.rotation.x = -sw; v.p.armL.rotation.x = -sw; v.p.armR.rotation.x = near ? -0.4 - Math.abs(Math.sin(v.ph * 2)) * 1.6 : sw; }
    }
  }
  const itemLine = o => Object.entries(o).map(([k, n]) => k === 'unlock' ? `${BLOCKS[B[n]].name} block` : `${n} ${api.ITEMS[k][0]}`).join(' + ');
  function tradePanel(j) {
    ctx.paused = true; const p = $('panel'); p.hidden = false; sound.play('check');
    const draw = () => {
      p.innerHTML = `<div class="card"><h1>${j.icon} ${j.name} the ${j.job}</h1><p>${j.hello}</p><div class="trades"></div>
        <div class="row"><button class="big soft" data-bag type="button">🎒 My bag</button><button class="big" data-go type="button">Bye!</button></div></div>`;
      const list = p.querySelector('.trades');
      for (const [give, get] of j.trades) {
        const done = get.unlock && api.unlocked.includes(get.unlock), can = !done && Object.entries(give).every(([k, n]) => (api.basket[k] || 0) >= n);
        const b = document.createElement('button'); b.type = 'button'; b.className = 'trade' + (can ? '' : ' cant');
        b.innerHTML = `<span class="give">${itemLine(give)}</span><span class="arrow">➜</span><span class="get">${get.unlock ? `<img src="assets/icons/${get.unlock}.png" alt=""> ${BLOCKS[B[get.unlock]].name} block` : itemLine(get)}</span>${done ? '<small>You have it ✓</small>' : ''}`;
        b.onclick = () => {
          if (done) { toast('You already have that one! Find it in ＋', 1500); return; }
          if (!can) { const need = Object.entries(give).filter(([k, n]) => (api.basket[k] || 0) < n).map(([k, n]) => `${n - (api.basket[k] || 0)} more ${api.ITEMS[k][0]}`); toast(`You need ${need.join(' and ')}`, 1700); return; }
          for (const [k, n] of Object.entries(give)) api.basket[k] -= n;
          if (get.unlock) { api.unlock(get.unlock); toast(`New block! ${BLOCKS[B[get.unlock]].name} is in your ＋ list ✨`, 2200); }
          else { for (const [k, n] of Object.entries(get)) api.addItem(k, n, true); toast(`Thanks! You got ${itemLine(get)}`, 1600); }
          api.saveBasket(); sound.play('win'); draw();
        };
        list.append(b);
      }
      p.querySelector('[data-go]').onclick = () => { p.hidden = true; ctx.paused = false; api.drawStats(); };
      p.querySelector('[data-bag]').onclick = () => api.bagPanel();
    };
    draw();
  }

  // ---------------- horses
  let horses = []; try { horses = JSON.parse(localStorage.getItem(HORSES_KEY)) || []; } catch { horses = []; }
  const horseObjs = new Map(); let riding = null, saveHT = 0;
  const saveHorses = () => { try { localStorage.setItem(HORSES_KEY, JSON.stringify(horses)); } catch {} };
  function horseMesh(h) {
    const m = models.horse.clone(true); m.traverse(o => { if (o.isMesh) o.material = o.material.clone(); });
    tint(m, 'coat', HORSE_COLORS[h.c % HORSE_COLORS.length]); tint(m, 'mane', MANE_COLORS[h.c % MANE_COLORS.length]);
    m.traverse(o => { if (o.isMesh && /^saddle|strap/.test(o.material.name)) o.visible = !!h.tame; });
    m.userData.kind = 'horse'; m.userData.horse = h;
    const tag = nameTag(h.tame ? `🐴 ${h.name}` : '🍎 Wild horse'); tag.position.set(0, 2.15, 0); m.add(tag);
    return m;
  }
  function placeHorses() {
    for (const o of horseObjs.values()) scene.remove(o.m); horseObjs.clear();
    for (const h of horses) { const m = horseMesh(h); m.position.set(h.x, h.y, h.z); m.rotation.y = h.r || 0; scene.add(m); horseObjs.set(h, { m, t: Math.random() * 3, dir: Math.random() * 6, walk: 0, ph: 0, p: parts(m, ['legFL', 'legFR', 'legBL', 'legBR', 'tail']) }); }
  }
  function addHorses(list) { horses.push(...list); saveHorses(); placeHorses(); }
  function tapHorse(h) {
    if (riding === h) { getOff(); return; }
    if (!h.tame) {
      if ((api.basket.apple || 0) > 0) {
        api.basket.apple--; api.saveBasket(); h.tame = true; saveHorses();
        const o = horseObjs.get(h); scene.remove(o.m); const m = horseMesh(h); m.position.copy(o.m.position); m.rotation.y = o.m.rotation.y; scene.add(m); o.m = m;
        api.hearts3(m.position); sound.play('win'); toast(`Crunch! ${h.name} is your friend now. Tap to ride! 🐴`, 2600); api.drawStats();
      } else toast('This horse is shy. Bring it an apple 🍎 (Fern and Sage trade apples)', 2600);
      return;
    }
    getOn(h);
  }
  const rideBtn = (() => { const b = document.createElement('button'); b.id = 'ride'; b.type = 'button'; b.className = 'pill'; b.textContent = '🐴 Get off'; b.hidden = true; b.onclick = () => getOff(); $('game').append(b); return b; })();
  function getOn(h) {
    if (riding) getOff();
    riding = h; const o = horseObjs.get(h); player.pos.set(o.m.position.x, o.m.position.y + 0.02, o.m.position.z); player.vel.set(0, 0, 0); player.yaw = o.m.rotation.y;
    rideBtn.hidden = false; sound.play('jump'); toast(`Giddy up, ${h.name}! Tap "Get off" to hop down.`, 2200);
  }
  function getOff() {
    if (!riding) return; const h = riding; riding = null; rideBtn.hidden = true;
    const o = horseObjs.get(h); h.x = o.m.position.x; h.y = o.m.position.y; h.z = o.m.position.z; h.r = o.m.rotation.y; h.ax = h.x; h.az = h.z; saveHorses();
    // hop off to the side, if there is room
    const sx = Math.cos(player.yaw) * 1.1, sz = -Math.sin(player.yaw) * 1.1;
    for (const k of [1, -1]) { const x = player.pos.x + sx * k, z = player.pos.z + sz * k, fy = Math.floor(player.pos.y + 0.1);
      if (!world.solidAt(Math.floor(x), fy, Math.floor(z)) && !world.solidAt(Math.floor(x), fy + 1, Math.floor(z))) { player.pos.x = x; player.pos.z = z; break; } }
    player.model.position.y = 0; sound.play('place');
  }
  function updateHorses(dt) {
    for (const [h, o] of horseObjs) {
      const m = o.m; let speed = 0;
      if (riding === h) {
        m.position.set(player.pos.x, player.pos.y, player.pos.z);
        let d = player.yaw - m.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); m.rotation.y += d * Math.min(1, dt * 10);
        speed = Math.hypot(player.vel.x, player.vel.z);
      } else {
        o.t -= dt; if (o.t <= 0) { o.t = 2 + Math.random() * 4; o.walk = Math.random() < 0.4 ? 0.9 : 0; o.dir = Math.random() * Math.PI * 2; }
        if (o.walk) {
          const p = m.position, nx = p.x + Math.sin(o.dir) * o.walk * dt, nz = p.z + Math.cos(o.dir) * o.walk * dt, w = walkable(nx, nz, p.y);
          const pd = h.pen, inPen = pd ? nx > pd[0] + 0.3 && nx < pd[2] + 0.7 && nz > pd[1] + 0.3 && nz < pd[3] + 0.7 : Math.hypot(nx - (h.ax ?? h.x), nz - (h.az ?? h.z)) < 3;
          if (w.ok && inPen) { p.x = nx; p.z = nz; speed = o.walk; } else o.t = 0;
          let d = o.dir - m.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); m.rotation.y += d * Math.min(1, dt * 3);
        }
        m.position.y += (api.surfaceTop(m.position.x, m.position.z) - m.position.y) * Math.min(1, dt * 10);
      }
      o.ph += dt * (2 + speed * 2.2); const sw = Math.min(1, speed / 3) * Math.sin(o.ph) * 0.7;
      if (o.p.legFL) { o.p.legFL.rotation.x = sw; o.p.legBR.rotation.x = sw; o.p.legFR.rotation.x = -sw; o.p.legBL.rotation.x = -sw; }
      if (o.p.tail) o.p.tail.rotation.z = Math.sin(o.ph * 0.7) * 0.25;
    }
    if (riding && (saveHT -= dt) <= 0) { saveHT = 8; const o = horseObjs.get(riding); riding.x = o.m.position.x; riding.y = o.m.position.y; riding.z = o.m.position.z; saveHorses(); }
  }
  function afterAnimate() {
    if (!riding) return;
    const P = player.parts; player.model.position.y = 0.72;
    if (P.legL) { P.legL.rotation.x = -1.2; P.legR.rotation.x = -1.2; P.legL.rotation.z = -0.35; P.legR.rotation.z = 0.35; }
    if (P.armL && !(player.swingT > 0)) { P.armL.rotation.x = -0.9; P.armR.rotation.x = -0.9; }
  }

  // ---------------- fires: campfires and fireplaces glow, flicker and keep you warm
  const fireLights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xff9a3c, 0, 12, 1.3); scene.add(l); return l; });
  let fireT = 0;
  const fires = () => api.props.filter(p => (p.k === 'campfire' || p.k === 'fireplace') && !p.off);
  const firePos = p => new THREE.Vector3(p.x + 0.5, p.y + 0.5, p.z + 0.5);
  function nearFire(r = 4.6) { for (const p of fires()) if (firePos(p).distanceTo(player.pos) < r) return p; return null; }
  function updateFires(dt, now) {
    if ((fireT -= dt) <= 0) { fireT = 0.5;
      const lit = fires().map(p => ({ p, d: firePos(p).distanceTo(player.pos) })).sort((a, b) => a.d - b.d).slice(0, 3);
      fireLights.forEach((l, i) => { const q = lit[i]; l.userData.on = !!q; if (q) l.position.set(q.p.x + 0.5, q.p.y + (q.p.k === 'fireplace' ? 0.6 : 1), q.p.z + 0.5 - (q.p.k === 'fireplace' ? 0 : 0)); });
    }
    fireLights.forEach((l, i) => { l.intensity = l.userData.on ? 3.2 + Math.sin(now * 13 + i * 2) * 0.5 + Math.sin(now * 7.3) * 0.3 : 0; });
    for (const p of api.props) if (p.k === 'campfire' || p.k === 'fireplace') {
      const m = api.propObjs.get(p); if (!m) continue;
      m.traverse(o => { if (o.isMesh && /^flame/.test(o.material.name)) { o.visible = !p.off; const k = 1 + Math.sin(now * 11 + o.id) * 0.12 + Math.sin(now * 17 + o.id * 3) * 0.06; o.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k)); } });
    }
  }
  function fireAction(p) { p.off = !p.off; sound.play(p.off ? 'poof' : 'swoosh'); api.saveProps(); if (!p.off) { poof(scene, firePos(p), 0xffb347, 10); toast(p.k === 'campfire' ? 'Cozy campfire! 🔥 Stand close to warm up.' : 'The fire is crackling! 🔥', 1600); } }

  // ---------------- weather: clear, rain, cold snaps and hot days, plus snowy and desert lands
  let weather = { kind: 'clear', left: 300 }; try { Object.assign(weather, JSON.parse(localStorage.getItem(WEATHER_KEY)) || {}); } catch {}
  const saveWeather = () => { try { localStorage.setItem(WEATHER_KEY, JSON.stringify(weather)); } catch {} };
  function nextWeather() {
    const tot = WEATHERS.reduce((a, w) => a + w[1], 0); let r = Math.random() * tot, k = 'clear';
    for (const [n, wgt] of WEATHERS) { if ((r -= wgt) <= 0) { k = n; break; } }
    if (k === weather.kind) k = 'clear';
    weather = { kind: k, left: 300 + Math.random() * 300 }; saveWeather();
    const msg = { clear: 'The sky is clear! ☀️', rain: 'It is raining! 🌧️ Crops grow twice as fast.', cold: 'Brr, a cold snap! ❄️ Find a campfire or the fireplace to stay warm.', hot: 'What a hot day! 🔥 Splash in water or rest in the shade.' }[k];
    toast(msg, 2600);
  }
  const here = () => { const b = biomeAt(player.pos.x, player.pos.z, world.sx); const k = weather.kind;
    if (b === 'snow') return k === 'hot' ? 'clear' : 'snow';
    if (b === 'desert') return k === 'rain' || k === 'cold' ? 'clear' : 'hot';
    return k === 'cold' ? 'snow' : k; };
  const covered = (x, y, z) => { const xi = Math.floor(x), zi = Math.floor(z); for (let yy = Math.floor(y) + 2; yy < Math.min(CLOUD, Math.floor(y) + 14); yy++) { const id = world.get(xi, yy, zi); if (id && id !== B.cloud && id !== B.water) return true; } return false; };
  // falling rain and snow around the camera
  const N = 900, rainGeo = new THREE.BufferGeometry(), rainPos = new Float32Array(N * 6);
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xbfdcff, transparent: true, opacity: 0.55, fog: false })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  const snowGeo = new THREE.BufferGeometry(), snowPos = new Float32Array(N * 3);
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const flake = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 15); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); const t = new THREE.CanvasTexture(c); return t; })();
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, map: flake, size: 0.13, transparent: true, opacity: 0.95, fog: false, depthWrite: false })); snow.frustumCulled = false; snow.visible = false; scene.add(snow);
  const drops = Array.from({ length: N }, () => ({ x: (Math.random() - 0.5) * 34, y: Math.random() * 20, z: (Math.random() - 0.5) * 34, s: Math.random() }));
  function updateParticles(dt, kind, now) {
    const c = player.pos, isRain = kind === 'rain', isSnow = kind === 'snow';
    rain.visible = isRain; snow.visible = isSnow; if (!isRain && !isSnow) return;
    for (let i = 0; i < N; i++) {
      const d = drops[i]; d.y -= dt * (isRain ? 16 + d.s * 6 : 1.6 + d.s); if (isSnow) d.x += Math.sin(now * 0.8 + i) * dt * 0.4;
      if (d.y < -4) { d.y = 16 + Math.random() * 4; d.x = (Math.random() - 0.5) * 34; d.z = (Math.random() - 0.5) * 34; }
      const X = c.x + d.x, Y = c.y + d.y, Z = c.z + d.z;
      if (isRain) { rainPos.set([X, Y, Z, X - 0.05, Y + 0.55, Z], i * 6); } else snowPos.set([X, Y, Z], i * 3);
    }
    (isRain ? rainGeo : snowGeo).attributes.position.needsUpdate = true;
  }
  // comfy: cold drains it, fires fill it back up. Nothing bad happens, it is only a nudge.
  let comfy = 100, nudgeT = 20, toastyT = 0, frost = document.createElement('div'); frost.id = 'frost'; $('game').append(frost);
  let cur = 'clear';
  function update(dt, now) {
    if ((weather.left -= dt) <= 0) nextWeather();
    cur = here();
    const roof = covered(player.pos.x, player.pos.y, player.pos.z);
    const wet = world.get(Math.floor(player.pos.x), Math.floor(player.pos.y), Math.floor(player.pos.z)) === B.water || world.get(Math.floor(player.pos.x), Math.floor(player.pos.y - 0.1), Math.floor(player.pos.z)) === B.water;
    const fire = nearFire(); const was = comfy;
    if (cur === 'snow') comfy += fire ? dt * 18 : -dt * (roof ? 0.35 : 1.1);
    else if (cur === 'hot') comfy += wet || roof ? dt * 12 : -dt * 0.9;
    else comfy += dt * 6;
    comfy = Math.max(0, Math.min(100, comfy));
    if (fire && cur === 'snow' && was < 95 && comfy >= 95 && now > toastyT) { toastyT = now + 30; toast('Toasty! 🔥 All warm now.', 1600); poof(scene, player.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0xffb347, 8); }
    if ((nudgeT -= dt) <= 0 && comfy < 40) { nudgeT = 45; toast(cur === 'snow' ? 'Brr! 🥶 Warm up by a campfire or the fireplace.' : 'Phew, so hot! 🥵 Splash in water or rest in the shade.', 2400); }
    frost.className = cur === 'hot' ? 'hot' : 'cold'; frost.style.opacity = comfy < 70 ? ((70 - comfy) / 70 * 0.85).toFixed(2) : '0';
    const pill = document.querySelector('#b-time .cf');
    const want = (cur === 'snow' || cur === 'hot') && comfy < 99;
    if (pill) { const t = want ? ' ' + (cur === 'snow' ? '🥶' : '🥵') + '▮'.repeat(Math.ceil(comfy / 25)) + '▯'.repeat(4 - Math.ceil(comfy / 25)) : ''; if (pill.textContent !== t) pill.textContent = t; }
    if (cur === 'rain') api.rainGrow(dt);
    updateParticles(dt, roof ? 'none' : cur, now);
    updateVillagers(dt); updateHorses(dt); updateFires(dt, now);
  }
  // darker skies for rain and snow, a warm glow on hot days
  function tintSky(hemi, fog, dome) {
    const k = cur === 'rain' ? 0.72 : cur === 'snow' ? 0.85 : 1;
    if (hemi) hemi.intensity *= k;
    if (cur === 'rain') { fog.color.lerp(new THREE.Color('#7d8aa0'), 0.55); dome.material.color.multiplyScalar(0.7); }
    if (cur === 'snow') { fog.color.lerp(new THREE.Color('#dfe9f3'), 0.4); }
    if (cur === 'hot') { fog.color.lerp(new THREE.Color('#ffd9a0'), 0.35); }
  }
  const icon = () => ({ rain: '🌧️', snow: '❄️', hot: '🔥' })[cur] || '';
  const tip = () => ({ rain: 'Rain! Crops grow twice as fast.', snow: 'Cold! Stay warm by a fire.', hot: 'Hot! Water and shade cool you off.' })[cur] || 'Clear skies.';

  placeVillagers(); placeHorses();
  return {
    update, afterAnimate, tintSky, icon, tip, fireAction, tapHorse, getOff, addHorses, placeVillagers, tradePanel,
    get riding() { return riding; }, get weather() { return weather; }, set weatherKind(k) { weather = { kind: k, left: 400 }; saveWeather(); }, get comfy() { return comfy; }, get cur() { return cur; },
    get villagers() { return villagers; }, get horses() { return horses; }, horseObjs,
    things() { return [...villagers.map(v => v.root), ...[...horseObjs.values()].map(o => o.m)]; },
    tapThing(root) {
      if (root.userData.kind === 'villager') { tradePanel(root.userData.job); return true; }
      if (root.userData.kind === 'horse') { tapHorse(root.userData.horse); return true; }
      return false;
    },
    reset() { try { horses = JSON.parse(localStorage.getItem(HORSES_KEY)) || []; } catch { horses = []; } riding = null; rideBtn.hidden = true; player.model.position.y = 0; placeHorses(); placeVillagers(); },
  };
}
export { HORSE_NAMES };
