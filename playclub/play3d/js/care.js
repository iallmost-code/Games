// Pet Care: feed, bathe, dress up and play with the pets you hatched in Egg Hunt.
// Everything is a big button or a tap on the pet. Nothing bad ever happens to a pet.
import { THREE, loadModels, tint, poof } from './engine.js?v=6';
import { PETS, PET_MODELS, petModel, petPortrait } from './pets.js?v=5';

const BOOK_KEY = 'playclub.eggs.pets', CARE_KEY = 'playclub.care.v1';
const ACCS = [
  { id: 'party', name: 'Party hat', slot: 'head' }, { id: 'crown', name: 'Crown', slot: 'head' }, { id: 'flowers', name: 'Flower crown', slot: 'head' },
  { id: 'bow', name: 'Bow', slot: 'head' }, { id: 'tophat', name: 'Top hat', slot: 'head' }, { id: 'glasses', name: 'Sunglasses', slot: 'face' },
  { id: 'hearts', name: 'Heart glasses', slot: 'face' }, { id: 'scarf', name: 'Scarf', slot: 'neck' }, { id: 'bandana', name: 'Bandana', slot: 'neck' },
];
// where things sit on each kind of pet (model units, before the pet is scaled up)
const SPOTS = {
  bunny: { head: [0, 0.72, 0.12], face: [0, 0.57, 0.33], neck: [0, 0.37, 0.09], neckS: 1.05, faceS: 1 },
  chick: { head: [0, 0.6, 0], face: [0, 0.42, 0.27], neck: [0, 0.2, 0.02], neckS: 1.7, faceS: 1.1 },
  puppy: { head: [0, 0.72, 0.25], face: [0, 0.6, 0.45], neck: [0, 0.42, 0.12], neckS: 1.05, faceS: 0.95 },
  frog: { head: [0, 0.47, 0.06], face: [0, 0.43, 0.21], neck: [0, 0.24, 0.04], neckS: 1.85, faceS: 1.45 },
  kitten: { head: [0, 0.69, 0.16], face: [0, 0.55, 0.36], neck: [0, 0.36, 0.12], neckS: 1.0, faceS: 0.95 },
  piglet: { head: [0, 0.63, 0.22], face: [0, 0.5, 0.39], neck: [0, 0.33, 0.16], neckS: 1.15, faceS: 0.95 },
  hamster: { head: [0, 0.53, 0.04], face: [0, 0.38, 0.29], neck: [0, 0.24, 0.05], neckS: 1.45, faceS: 1.05 },
  fox: { head: [0, 0.71, 0.24], face: [0, 0.58, 0.44], neck: [0, 0.4, 0.14], neckS: 1.05, faceS: 0.95 },
  turtle: { head: [0, 0.31, 0.38], face: [0, 0.25, 0.5], neck: [0, 0.17, 0.33], neckS: 0.6, faceS: 0.55, headS: 0.6 },
};
const FOODS = [
  { id: 'carrot', icon: '🥕', name: 'Carrot', love: ['bunny'], c: '#ff8a2a' }, { id: 'seeds', icon: '🌻', name: 'Seeds', love: ['chick', 'hamster'], c: '#e8c050' },
  { id: 'bone', icon: '🦴', name: 'Bone biscuit', love: ['puppy'], c: '#f6e7c8' }, { id: 'bug', icon: '🐞', name: 'Bug snack', love: ['frog'], c: '#ff5f5f' },
  { id: 'fish', icon: '🐟', name: 'Fish', love: ['kitten'], c: '#8fb8d8' }, { id: 'berry', icon: '🍓', name: 'Berries', love: ['fox'], c: '#ff4f6f' },
  { id: 'lettuce', icon: '🥬', name: 'Lettuce', love: ['turtle'], c: '#7fd35f' }, { id: 'apple', icon: '🍎', name: 'Apple', love: ['piglet'], c: '#ff4f5f' },
  { id: 'cookie', icon: '🍪', name: 'Pet cookie', love: [], c: '#c98b5a' },
];
const ROOMS = [['#ffe6ef', '#ffd1e0'], ['#dff0ff', '#c6e2ff'], ['#e3fbe9', '#c9f2d6'], ['#fff6d6', '#ffe9a8'], ['#efe6ff', '#ddd0ff']];
const TRICKS = [{ id: 'fetch', icon: '⚽', name: 'Fetch' }, { id: 'spin', icon: '🌀', name: 'Spin' }, { id: 'jump', icon: '⬆️', name: 'Big jump' }, { id: 'dance', icon: '🎵', name: 'Dance' }, { id: 'roll', icon: '🔄', name: 'Roll over' }];
const clamp = v => Math.max(0, Math.min(100, v));

export async function createGame(ctx) {
  const { stage, player, toast, sound, $, input } = ctx;
  const { scene, camera, renderer } = stage;
  const models = await loadModels([...PET_MODELS, 'bowl', 'tub', 'toyball', 'petbed', 'couch', 'rug', 'lamp', 'flowerpot', 'bookshelf', ...ACCS.map(a => 'acc_' + a.id)]);
  input.buildOnly = true; player.root.visible = false; player.shadow.visible = false;
  $('title').textContent = 'Pet Care';
  scene.fog.near = 60; scene.fog.far = 200;

  // ---- a cozy room
  const room = new THREE.Group(); scene.add(room);
  const wood = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#d9a066' : '#cf9459'; g.fillRect(0, i * 32, 256, 32); g.fillStyle = 'rgba(90,50,20,.25)'; g.fillRect(0, i * 32, 256, 2); g.fillRect((i * 97) % 256, i * 32, 2, 32); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t; })();
  const paperC = document.createElement('canvas'); paperC.width = 128; paperC.height = 128;
  const paintRoom = ([a, b]) => { const g = paperC.getContext('2d'); g.fillStyle = a; g.fillRect(0, 0, 128, 128);
    g.fillStyle = b; for (let x = 0; x < 128; x += 32) g.fillRect(x, 0, 14, 128); g.font = '22px serif'; g.fillStyle = '#00000022'; g.fillText('✿', 2, 70); paper.needsUpdate = true; };
  const paper = (() => { const t = new THREE.CanvasTexture(paperC); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(8, 2); return t; })();
  paintRoom(ROOMS[0]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), new THREE.MeshLambertMaterial({ map: wood })); floor.rotation.x = -Math.PI / 2; room.add(floor);
  const wallM = new THREE.MeshLambertMaterial({ map: paper });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), wallM); back.position.set(0, 3, -5); room.add(back);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), wallM); w.position.set(s * 7, 3, 1); w.rotation.y = -s * Math.PI / 2; room.add(w); }
  const win = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), new THREE.MeshBasicMaterial({ color: 0xbfe8ff })); win.position.set(-2.5, 3.2, -4.98); room.add(win);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(3.3, 2.3, 0.08), new THREE.MeshLambertMaterial({ color: 0xffffff })); frame.position.set(-2.5, 3.2, -5.02); room.add(frame);
  const place = (k, x, z, ry = 0, s = 1) => { const m = models[k].clone(true); m.position.set(x, 0, z); m.rotation.y = ry; m.scale.setScalar(s); room.add(m); return m; };
  place('couch', 2.6, -4.2, 0, 1.1); place('bookshelf', 5.6, -4.3); place('lamp', 0.8, -4.3); place('flowerpot', -5.6, -4.2, 0, 1.2);
  const rug = place('rug', 0, 0.3, 0, 1.6);
  const tub = place('tub', -4.2, 0.5, 0, 1.4), bowl = place('bowl', 3.6, 1.4, 0, 1.3), bed = place('petbed', 4.4, -1.6, 0, 1.3), ball = place('toyball', -1.8, 2.6, 0, 1.3);
  const food = []; bowl.traverse(o => { if (o.isMesh && o.material.name === 'food') { o.material = o.material.clone(); food.push(o); } });
  const showFood = on => food.forEach(o => { o.visible = on; });
  showFood(false);

  // ---- which pets you have
  let book = {}; try { book = JSON.parse(localStorage.getItem(BOOK_KEY)) || {}; } catch {}
  let save = { pet: null, pets: {}, names: {}, room: 0 }; try { Object.assign(save, JSON.parse(localStorage.getItem(CARE_KEY)) || {}); } catch {}
  save.names = save.names || {}; paintRoom(ROOMS[save.room] || ROOMS[0]);
  // every pet can be looked after; the ones hatched in Egg Hunt come first
  const mine = () => [...PETS.filter(p => book[p.id]), ...PETS.filter(p => !book[p.id])];
  const nameOf = p => save.names[p.id] || p.name;
  const store = () => { try { localStorage.setItem(CARE_KEY, JSON.stringify(save)); } catch {} };
  const st = id => { const s = save.pets[id] || (save.pets[id] = { food: 60, clean: 60, happy: 60, wear: {}, t: Date.now() });
    // a little time passes while the game is closed (never below 15)
    const mins = (Date.now() - (s.t || Date.now())) / 60000; s.t = Date.now();
    s.food = Math.max(15, s.food - mins * 0.6); s.clean = Math.max(15, s.clean - mins * 0.4); s.happy = Math.max(15, s.happy - mins * 0.5); return s; };
  let pet = null, petM = null, home = new THREE.Vector3(0, 0, 0.6), stats = null, accM = {};
  const SCALE = 2.3;
  function wearOn() {
    for (const m of Object.values(accM)) petM.remove(m); accM = {};
    const sp = SPOTS[pet.kind];
    for (const [slot, id] of Object.entries(stats.wear)) {
      if (!id) continue; const m = models['acc_' + id].clone(true), at = sp[slot];
      m.position.set(at[0] + (id === 'bow' ? 0.1 : 0), at[1] - (id === 'flowers' ? 0.02 : 0), at[2]);
      if (slot === 'neck') m.scale.setScalar(sp.neckS); if (slot === 'face') m.scale.setScalar(sp.faceS); if (slot === 'head' && sp.headS) m.scale.setScalar(sp.headS);
      if (id === 'bow') m.rotation.z = -0.3;
      petM.add(m); accM[slot] = m;
    }
  }
  function choosePet(p) {
    if (petM) scene.remove(petM);
    pet = p; save.pet = p.id; stats = st(p.id); store();
    petM = petModel(models, p); petM.scale.setScalar(SCALE); petM.position.copy(home); petM.userData.kind = 'pet'; scene.add(petM);
    dirt = []; wearOn(); updateDirt(); drawStats(); idle();
  }
  // muddy spots show up when the pet needs a bath
  let dirt = [];
  const mudM = new THREE.MeshLambertMaterial({ color: 0x8a5a33 });
  function updateDirt() {
    const want = stats.clean < 35 ? 5 : stats.clean < 60 ? 2 : 0;
    while (dirt.length > want) petM.remove(dirt.pop());
    while (dirt.length < want) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), mudM); const a = Math.random() * Math.PI * 2;
      d.position.set(Math.cos(a) * 0.22, 0.18 + Math.random() * 0.3, Math.sin(a) * 0.2 + 0.05); d.scale.set(1, 0.5, 1); petM.add(d); dirt.push(d); }
  }

  // ---- the pet acts out little scenes
  let act = null; // { kind, t, ... }
  const camHome = { pos: new THREE.Vector3(0, 3.4, 7.2), look: new THREE.Vector3(0, 1.0, 0) };
  const camWant = { pos: camHome.pos.clone(), look: camHome.look.clone() }, camLook = camHome.look.clone();
  camera.position.copy(camHome.pos);
  function frameOn(x, z, near) { camWant.pos.set(x * 0.6, near ? 2.8 : 3.4, z + (near ? 4.6 : 7.2)); camWant.look.set(x, 0.9, z); }
  function idle() { act = null; frameOn(0, 0.6); }
  function walkTo(target, then) { act = { kind: 'walk', to: target.clone(), then }; }
  const bubbleEl = document.createElement('div'); bubbleEl.id = 'petsay'; $('game').append(bubbleEl);
  let sayT = 0; function say(t, ms = 2200) { bubbleEl.textContent = t; bubbleEl.classList.add('show'); sayT = ms / 1000; }

  // ---- stats bar
  const statsEl = $('stats');
  const bar = (ic, v, label) => `<div class="pill meter" aria-label="${label} ${Math.round(v)} out of 100">${ic}<span><i style="width:${Math.round(v)}%;background:${v < 35 ? '#ff7a8a' : v < 65 ? '#ffd34d' : '#5fd38a'}"></i></span></div>`;
  function drawStats() { statsEl.innerHTML = bar('🍖', stats.food, 'Tummy') + bar('🫧', stats.clean, 'Clean') + bar('💖', stats.happy, 'Happy'); }
  const boost = (k, n) => { stats[k] = clamp(stats[k] + n); stats.t = Date.now(); store(); drawStats(); };

  // ---- big action buttons
  const tools = $('tools'); tools.classList.add('care');
  tools.innerHTML = `<button type="button" class="act" data-a="feed">🍖<b>Feed</b></button><button type="button" class="act" data-a="bath">🛁<b>Bath</b></button><button type="button" class="act" data-a="brush">✨<b>Brush</b></button><button type="button" class="act" data-a="dress">🎀<b>Dress up</b></button><button type="button" class="act" data-a="play">⚽<b>Play</b></button><button type="button" class="act" data-a="nap">😴<b>Nap</b></button>`;
  tools.querySelectorAll('.act').forEach(b => b.onclick = () => { if (ctx.paused || (act && act.busy)) return; ({ feed: feedPanel, bath: startBath, brush: startBrush, dress: dressPanel, play: playPanel, nap: nap })[b.dataset.a](); });
  const actBtns = on => tools.querySelectorAll('.act').forEach(b => { b.disabled = !on; });

  function feedPanel() {
    ctx.paused = true; const p = $('panel'); p.hidden = false;
    p.innerHTML = `<div class="card"><h1>🍖 What's for dinner?</h1><p>Tap a food to fill the bowl.</p><div class="row foods"></div><div class="row"><button class="big soft" data-go type="button">Not now</button></div></div>`;
    const row = p.querySelector('.foods');
    for (const f of FOODS) { const b = document.createElement('button'); b.type = 'button'; b.className = 'course'; b.innerHTML = `<span style="font-size:42px">${f.icon}</span>${f.name}`;
      b.onclick = () => { p.hidden = true; ctx.paused = false; feed(f); }; row.append(b); }
    p.querySelector('[data-go]').onclick = () => { p.hidden = true; ctx.paused = false; };
  }
  function feed(f) {
    food.forEach(o => o.material.color.set(f.c || '#c98b5a'));
    showFood(true); sound.play('place'); actBtns(false); frameOn(bowl.position.x - 0.4, bowl.position.z, true);
    walkTo(new THREE.Vector3(bowl.position.x - 0.9, 0, bowl.position.z + 0.1), () => { act = { kind: 'eat', t: 0, f, busy: true }; });
  }
  function startBath() {
    actBtns(false); frameOn(tub.position.x, tub.position.z, true);
    walkTo(new THREE.Vector3(tub.position.x + 1.4, 0, tub.position.z), () => { act = { kind: 'hopin', t: 0, busy: true }; });
  }
  function dressPanel() {
    ctx.paused = true; const p = $('panel'); p.hidden = false;
    const draw = () => {
      p.innerHTML = `<div class="card"><h1>🎀 Dress up ${nameOf(pet)}</h1><p>Tap to put on. Tap again to take off.</p><div class="row accs"></div><div class="row"><button class="big" data-go type="button">All done!</button></div></div>`;
      const row = p.querySelector('.accs');
      for (const a of ACCS) { const on = stats.wear[a.slot] === a.id, b = document.createElement('button'); b.type = 'button'; b.className = 'course' + (on ? ' on' : '');
        b.innerHTML = `<img src="assets/icons/acc_${a.id}.png" alt="" style="width:64px;height:64px">${a.name}${on ? ' ✓' : ''}`;
        b.onclick = () => { stats.wear[a.slot] = on ? null : a.id; store(); wearOn(); sound.play(on ? 'place' : 'check'); if (!on) poof(scene, petM.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xffc2e0, 8); draw(); };
        row.append(b); }
      p.querySelector('[data-go]').onclick = () => { p.hidden = true; ctx.paused = false; boost('happy', 10); say('I look amazing! ✨'); hop(); };
    };
    draw(); frameOn(0, 0.6, true);
  }
  function playPanel() {
    ctx.paused = true; const p = $('panel'); p.hidden = false;
    p.innerHTML = `<div class="card"><h1>⚽ Let's play!</h1><p>Pick a game or a trick.</p><div class="row foods"></div><div class="row"><button class="big soft" data-go type="button">Not now</button></div></div>`;
    const row = p.querySelector('.foods');
    for (const t of TRICKS) { const b = document.createElement('button'); b.type = 'button'; b.className = 'course'; b.dataset.t = t.id; b.innerHTML = `<span style="font-size:42px">${t.icon}</span>${t.name}`;
      b.onclick = () => { p.hidden = true; ctx.paused = false; t.id === 'fetch' ? playBall() : trick(t.id); }; row.append(b); }
    p.querySelector('[data-go]').onclick = () => { p.hidden = true; ctx.paused = false; };
  }
  function trick(kind) { actBtns(false); frameOn(0, 0.6, true); act = { kind: 'trick', trick: kind, t: 0, busy: true }; if (kind === 'dance') sound.play('dance'); else sound.play('swoosh'); }
  function startBrush() { actBtns(false); frameOn(0, 0.6, true); act = { kind: 'brush', t: 0, busy: true }; rubbed = 0; say('Rub me with your finger to brush my fur! ✨', 3000); }
  function playBall() {
    actBtns(false); const to = new THREE.Vector3(-3 + Math.random() * 6, 0, -2.4 + Math.random() * 1.5);
    act = { kind: 'throw', t: 0, from: new THREE.Vector3(0, 1.6, 4), to, busy: true }; sound.play('swoosh');
  }
  function nap() {
    actBtns(false); frameOn(bed.position.x, bed.position.z, true);
    walkTo(new THREE.Vector3(bed.position.x, 0.12, bed.position.z), () => { act = { kind: 'sleep', t: 0, busy: true }; say('Z z z…', 3000); });
  }
  let hopT = 0; function hop() { hopT = 0.5; sound.play('jump'); }
  function heartsUp(n = 3) { for (let i = 0; i < n; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTex, transparent: true, depthWrite: false })); sp.scale.setScalar(0.5);
    sp.position.copy(petM.position).add(new THREE.Vector3((i - 1) * 0.4, 1.6 + i * 0.1, 0)); sp.userData.vy = 1 + i * 0.3; sp.userData.life = 1; scene.add(sp); floaters.push(sp); } }
  const heartTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.font = '52px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('💖', 32, 36); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const floaters = [];

  // ---- bath: rub the pet to make bubbles, then rinse
  const bubbles = [], bubbleG = new THREE.SphereGeometry(0.1, 12, 8), bubbleM = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, emissive: 0x99ccff, emissiveIntensity: 0.15 });
  let rubbing = false, rubbed = 0; const rinseBtn = document.createElement('button'); rinseBtn.id = 'rinse'; rinseBtn.className = 'big'; rinseBtn.type = 'button'; rinseBtn.textContent = '🚿 Rinse'; rinseBtn.hidden = true; $('game').append(rinseBtn);
  const ray = new THREE.Raycaster();
  function rubAt(cx, cy) {
    if (!act || (act.kind !== 'bathe' && act.kind !== 'brush')) return;
    const r = renderer.domElement.getBoundingClientRect(); ray.setFromCamera({ x: ((cx - r.left) / r.width) * 2 - 1, y: -((cy - r.top) / r.height) * 2 + 1 }, camera);
    const hit = ray.intersectObject(petM, true)[0]; if (!hit) return;
    if (act.kind === 'brush') {
      rubbed += 1; if (rubbed % 3 === 0) poof(scene, hit.point, [0xfff3a0, 0xffc2e0, 0xc2e8ff][rubbed % 3], 4);
      if (rubbed % 6 === 0) { boost('happy', 3); boost('clean', 2); sound.play('coin'); }
      if (rubbed === 15) say('Ooh, that feels nice!');
      if (rubbed >= 30) { act = null; boost('happy', 12); heartsUp(4); hop(); say(['So soft and fluffy! ✨', 'I feel so pretty!', 'Thank you! 💖'][Math.floor(Math.random() * 3)]); sound.play('win'); idle(); actBtns(true); }
      return;
    }
    rubbed += 1; if (bubbles.length < 60 && rubbed % 2 === 0) { const b = new THREE.Mesh(bubbleG, bubbleM); b.position.copy(hit.point); b.scale.setScalar(0.5 + Math.random() * 0.9); b.userData.t = 0; scene.add(b); bubbles.push(b); }
    if (rubbed % 6 === 0) { boost('clean', 4); sound.play('coin'); }
    if (rubbed === 24) say('Hee hee, that tickles!'); if (rubbed === 30) { rinseBtn.hidden = false; }
  }
  const cv = renderer.domElement;
  cv.addEventListener('pointerdown', e => { rubbing = true; rubAt(e.clientX, e.clientY); });
  addEventListener('pointerup', () => { rubbing = false; });
  cv.addEventListener('pointermove', e => { if (rubbing) rubAt(e.clientX, e.clientY); });
  rinseBtn.onclick = () => { rinseBtn.hidden = true; for (const b of bubbles) scene.remove(b); bubbles.length = 0;
    poof(scene, petM.position.clone().add(new THREE.Vector3(0, 1, 0)), 0x8fd8ff, 20); sound.play('bounce'); boost('clean', 100); boost('happy', 8); updateDirt();
    act = { kind: 'hopout', t: 0, busy: true }; say('Squeaky clean! ✨'); };

  // ---- tapping the pet: a pat on the head
  ctx.game_onTap = null;
  function onTap(cx, cy) {
    if (ctx.paused || (act && (act.kind === 'bathe' || act.kind === 'brush'))) return;
    const r = cv.getBoundingClientRect(); ray.setFromCamera({ x: ((cx - r.left) / r.width) * 2 - 1, y: -((cy - r.top) / r.height) * 2 + 1 }, camera);
    if (ray.intersectObject(petM, true)[0]) { hop(); heartsUp(3); boost('happy', 4); if (Math.random() < 0.4) say(['I love you!', 'More pats please!', 'Best friend ever!', 'Hee hee!', `I'm ${nameOf(pet)}!`][Math.floor(Math.random() * 5)]); }
    else if (ray.intersectObject(ball, true)[0] && !act) playBall();
  }

  // ---- start panel: pick a pet
  function petPicker(first) {
    ctx.paused = true; const p = $('panel'); p.hidden = false; const list = mine(), has = PETS.some(pp => book[pp.id]);
    p.innerHTML = `<div class="card"><h1>🐾 Pet Care</h1><p>${has ? 'Who do you want to take care of today?' : 'Pick a pet to look after! Pets you hatch in Egg Hunt show up first.'}</p><div class="pets book"></div>
      ${first ? '' : `<h3 class="ph">Your room</h3><div class="row rooms"></div><div class="row"><button class="big soft" data-name type="button">✏️ Name ${nameOf(pet)}</button><button class="big" data-go type="button">Close</button></div>`}</div>`;
    const box = p.querySelector('.pets');
    for (const pt of list) { const b = document.createElement('button'); b.type = 'button'; b.className = 'pet choose' + (pet && pet.id === pt.id ? ' on' : '');
      b.innerHTML = `<img alt="" src="${petPortrait(models, pt)}"><span>${nameOf(pt)}${book[pt.id] ? ' ⭐' : ''}</span>`; b.onclick = () => { p.hidden = true; ctx.paused = false; choosePet(pt); say(`Hi! I'm ${nameOf(pt)}!`); sound.play('check'); }; box.append(b); }
    const rooms = p.querySelector('.rooms');
    if (rooms) ROOMS.forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'swatch' + ((save.room || 0) === i ? ' on' : ''); b.style.background = `linear-gradient(90deg,${c[0]} 50%,${c[1]} 50%)`; b.setAttribute('aria-label', 'Room color ' + (i + 1));
      b.onclick = () => { save.room = i; store(); paintRoom(c); sound.play('place'); rooms.querySelectorAll('.swatch').forEach((x, k) => x.classList.toggle('on', k === i)); }; rooms.append(b); });
    const nm = p.querySelector('[data-name]'); if (nm) nm.onclick = () => namePanel();
    const g = p.querySelector('[data-go]'); if (g) g.onclick = () => { p.hidden = true; ctx.paused = false; };
  }
  function namePanel() {
    ctx.paused = true; const p = $('panel'); p.hidden = false;
    p.innerHTML = `<div class="card"><h1>✏️ Give your pet a name</h1><p>Type a name, then tap Save.</p><input class="petname" maxlength="14" autocomplete="off" aria-label="Pet name"><div class="row"><button class="big" data-save type="button">Save</button><button class="big soft" data-go type="button">Cancel</button></div></div>`;
    const inp = p.querySelector('input'); inp.value = nameOf(pet); setTimeout(() => { inp.focus(); inp.select(); }, 50);
    const done = () => { const v = inp.value.trim().slice(0, 14); if (v) save.names[pet.id] = v; else delete save.names[pet.id]; store(); p.hidden = true; ctx.paused = false; hop(); heartsUp(3); say(`I love my name! I'm ${nameOf(pet)}!`); sound.play('check'); };
    p.querySelector('[data-save]').onclick = done; inp.onkeydown = e => { if (e.key === 'Enter') done(); e.stopPropagation(); };
    p.querySelector('[data-go]').onclick = () => { p.hidden = true; ctx.paused = false; };
  }
  const swap = document.createElement('button'); swap.className = 'pill'; swap.type = 'button'; swap.id = 'b-swap'; swap.textContent = '🐾 Pets'; swap.onclick = () => petPicker(false);
  $('hud').insertBefore(swap, $('full'));
  const last = PETS.find(p => p.id === save.pet);
  choosePet(last || mine()[0]);
  if (!last) petPicker(true); else { ctx.paused = false; say(`Welcome back! ${needText()}`, 2600); }
  function needText() { const s = stats; return s.food < 45 ? 'I am hungry! 🍖' : s.clean < 45 ? 'I need a bath! 🛁' : s.happy < 45 ? 'Play with me! ⚽' : 'I feel great! 💖'; }

  // ---- every frame
  let needT = 25, carry = false;
  return {
    ownCamera: true, onTap,
    get pet() { return pet; }, get stats() { return stats; }, get act() { return act && act.kind; }, feed: f => feed(FOODS.find(x => x.id === f) || FOODS[0]), startBath, startBrush, trick, playPanel, rubAt, playBall, nap, dressPanel, choosePet, namePanel, petPicker, get save() { return save; },
    update(dt, now) {
      // camera glides to where the action is
      camera.position.lerp(camWant.pos, Math.min(1, dt * 3)); camLook.lerp(camWant.look, Math.min(1, dt * 3)); camera.lookAt(camLook);
      if (sayT > 0 && (sayT -= dt) <= 0) bubbleEl.classList.remove('show');
      if (bubbleEl.classList.contains('show') && petM) { const v = petM.position.clone().add(new THREE.Vector3(0, 2.2, 0)).project(camera); bubbleEl.style.left = ((v.x + 1) / 2 * innerWidth) + 'px'; bubbleEl.style.top = ((1 - v.y) / 2 * innerHeight) + 'px'; }
      for (const f of [...floaters]) { f.position.y += f.userData.vy * dt; f.userData.life -= dt; f.material.opacity = Math.max(0, f.userData.life); if (f.userData.life <= 0) { scene.remove(f); floaters.splice(floaters.indexOf(f), 1); } }
      for (const b of bubbles) { b.userData.t += dt; b.position.y += Math.sin(b.userData.t * 3 + b.id) * 0.002; }
      if (!petM) return;
      const P = petM.position; let bounce = 0;
      if (hopT > 0) { hopT -= dt; bounce = Math.sin((0.5 - hopT) / 0.5 * Math.PI) * 0.6; }
      if (act && act.kind === 'walk') {
        const d = act.to.clone().sub(P); d.y = 0; const dist = d.length();
        if (dist < 0.08) { P.x = act.to.x; P.z = act.to.z; P.y = act.to.y; const t = act.then; act = null; t && t(); }
        else { P.addScaledVector(d.normalize(), Math.min(dist, dt * 2.6)); petM.rotation.y = Math.atan2(d.x, d.z); bounce = Math.abs(Math.sin(now * 12)) * 0.18; }
        if (carry) ball.position.set(P.x + Math.sin(petM.rotation.y) * 0.55, 0.5, P.z + Math.cos(petM.rotation.y) * 0.55);
      } else if (act && act.kind === 'eat') {
        act.t += dt; petM.rotation.y = Math.PI / 2; bounce = Math.abs(Math.sin(act.t * 10)) * 0.08; petM.rotation.x = 0.25 + Math.sin(act.t * 10) * 0.08;
        if (act.t > 0.4 && Math.floor(act.t * 3) !== Math.floor((act.t - dt) * 3)) sound.play('place');
        if (act.t > 2.6) { petM.rotation.x = 0; showFood(false); const fav = act.f.love.includes(pet.kind); boost('food', fav ? 45 : 30); boost('happy', fav ? 12 : 5); heartsUp(fav ? 4 : 2); say(fav ? `Yum! ${act.f.icon} is my favorite!` : 'Mmm, thank you!'); sound.play('win'); walkTo(home, () => { idle(); actBtns(true); }); }
      } else if (act && act.kind === 'hopin') {
        act.t += dt; const k = Math.min(1, act.t / 0.7), from = new THREE.Vector3(tub.position.x + 1.4, 0, tub.position.z), to = new THREE.Vector3(tub.position.x, 0.35, tub.position.z);
        P.lerpVectors(from, to, k); P.y += Math.sin(k * Math.PI) * 1.2; petM.rotation.y = -Math.PI / 2;
        if (k >= 1) { act = { kind: 'bathe', t: 0, busy: true }; rubbed = 0; petM.rotation.y = 0; say('Rub me with your finger to make bubbles! 🫧', 3000); sound.play('bounce'); }
      } else if (act && act.kind === 'bathe') {
        P.y = 0.35 + Math.sin(now * 2) * 0.03;
      } else if (act && act.kind === 'hopout') {
        act.t += dt; const k = Math.min(1, act.t / 0.7), from = new THREE.Vector3(tub.position.x, 0.35, tub.position.z), to = new THREE.Vector3(tub.position.x + 1.4, 0, tub.position.z);
        P.lerpVectors(from, to, k); P.y += Math.sin(k * Math.PI) * 1.2; petM.rotation.y = Math.PI / 2 + Math.sin(now * 30) * 0.15 * (1 - k);
        if (k >= 1) { act = null; walkTo(home, () => { idle(); actBtns(true); }); }
      } else if (act && act.kind === 'throw') {
        act.t += dt; const k = Math.min(1, act.t / 0.9); ball.position.lerpVectors(act.from, act.to, k); ball.position.y = act.from.y * (1 - k) + Math.sin(k * Math.PI) * 2.2;
        if (k >= 1) { ball.position.y = 0; const to = act.to.clone(); frameOn(to.x, to.z); walkTo(to, () => { act = { kind: 'fetch', t: 0, busy: true }; }); act.busy = true; }
      } else if (act && act.kind === 'fetch') {
        act.t += dt; ball.position.set(P.x + Math.sin(petM.rotation.y) * 0.55, 0.5, P.z + Math.cos(petM.rotation.y) * 0.55);
        if (act.t > 0.2 && !act.back) { act.back = true; walkTo(home.clone().add(new THREE.Vector3(0, 0, 0.6)), () => { carry = false; ball.position.set(-1.8, 0, 2.6); boost('happy', 18); heartsUp(3); hop(); say(['Again! Again!', 'I got it!', 'That was fun!'][Math.floor(Math.random() * 3)]); idle(); actBtns(true); }); act.busy = true; carry = true; }
      } else if (act && act.kind === 'brush') {
        petM.rotation.y = Math.sin(now * 1.5) * 0.15;
      } else if (act && act.kind === 'trick') {
        act.t += dt; const t = act.t, k = act.trick; let len = 1.6;
        if (k === 'spin') { petM.rotation.y = t / 1.2 * Math.PI * 4; bounce = Math.abs(Math.sin(t * 6)) * 0.15; len = 1.2; }
        if (k === 'jump') { len = 1.5; const j = (t % 0.75) / 0.75; bounce = Math.sin(j * Math.PI) * 1.4; petM.rotation.x = Math.sin(j * Math.PI * 2) * 0.3; if (Math.floor(t / 0.75) !== Math.floor((t - dt) / 0.75)) sound.play('jump'); }
        if (k === 'dance') { len = 2.6; petM.rotation.y = Math.sin(t * 6) * 0.7; petM.rotation.z = Math.sin(t * 6) * 0.2; bounce = Math.abs(Math.sin(t * 6)) * 0.3; if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) poof(scene, P.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.5, 2, 0)), [0xff8fc0, 0xffd166, 0x8fd8ff][Math.floor(t * 2) % 3], 4); }
        if (k === 'roll') { len = 1.2; petM.rotation.z = Math.min(1, t / 1.0) * Math.PI * 2; bounce = Math.sin(Math.min(1, t) * Math.PI) * 0.35; }
        if (t > len) { petM.rotation.set(0, 0, 0); act = null; boost('happy', 12); heartsUp(3); say(['Ta-da! 🎉', 'Did you see that?', 'I am so good at this!', 'Again? Again!'][Math.floor(Math.random() * 4)]); sound.play('win'); idle(); actBtns(true); }
      } else if (act && act.kind === 'sleep') {
        act.t += dt; petM.rotation.y = 0; petM.scale.y = SCALE * (1 + Math.sin(act.t * 2) * 0.03);
        if (act.t > 4) { petM.scale.setScalar(SCALE); boost('happy', 10); say('What a nice nap! 😊'); sound.play('check'); walkTo(home, () => { idle(); actBtns(true); }); }
      } else if (!act) {
        // idle: look around, little bounces
        petM.rotation.y = Math.sin(now * 0.6) * 0.5; bounce += Math.abs(Math.sin(now * 2)) * 0.03;
        if ((needT -= dt) <= 0) { needT = 30; if (stats.food < 45 || stats.clean < 45 || stats.happy < 45) say(needText(), 2600); }
      }
      if (!act || (act.kind !== 'hopin' && act.kind !== 'hopout' && act.kind !== 'bathe')) P.y = (act && act.to ? act.to.y : act && act.kind === 'sleep' ? 0.12 : 0) + bounce;
      if (Math.floor(now) % 5 === 0 && Math.floor(now - dt) % 5 !== 0) updateDirt();
    },
  };
}
