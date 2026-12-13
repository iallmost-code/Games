import { THREE, makeStage, loadAssets, Character, FollowCam, Input, sound, savedOutfit, placeShadow, IS_TOUCH } from './engine.js?v=4';

const params = new URLSearchParams(location.search);
const GAMES = { blocks: './blocks.js?v=6', obby: './obby.js?v=4', dash: './dash.js?v=3', eggs: './eggs.js?v=4', care: './care.js?v=1' };
const which = GAMES[params.get('game')] ? params.get('game') : 'blocks';
document.body.dataset.game = which;
if (IS_TOUCH) document.body.classList.add('touch');
const $ = id => document.getElementById(id);

// Opened inside Play Club (in-page, so full screen stays on): Back closes this frame instead of loading a new page.
const EMBED = params.has('embed') && window.parent !== window;
const goHome = () => { if (EMBED) parent.postMessage({ playclub: 'close' }, location.origin); else location.href = '../index.html?go=adventure'; };
window.p3dHome = goHome;
$('back').onclick = goHome;
const topDoc = () => { try { return EMBED ? parent.document : document; } catch { return document; } };
const fullBtn = $('full');
const showFull = () => { fullBtn.textContent = topDoc().fullscreenElement ? '🗗' : '⛶'; };
fullBtn.onclick = () => { const d = topDoc(); if (d.fullscreenElement) d.exitFullscreen?.(); else d.documentElement.requestFullscreen?.().catch(() => {}); };
topDoc().addEventListener('fullscreenchange', showFull); showFull();
if (!topDoc().documentElement.requestFullscreen) fullBtn.style.display = 'none';
const muteBtn = $('mute');
const showMute = () => { muteBtn.textContent = sound.muted ? '🔇' : '🔊'; };
showMute(); muteBtn.onclick = () => { sound.toggle(); showMute(); };

let toastTimer = 0;
export function toast(text, ms = 1600) {
  const t = $('toast'); t.textContent = text; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

function hasWebGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
async function boot() {
  window.p3dStarted = true;
  if (!hasWebGL()) { window.p3dFail('This game needs 3D graphics, and this browser has them turned off.', 'Try it in Chrome or Safari, or turn on hardware acceleration in the browser settings.'); return; }
  const stage = makeStage($('view'));
  let assets;
  try { assets = await loadAssets(); }
  catch (e) { window.p3dFail('The world could not load.', 'Check the internet connection, then try again.'); return; }
  const player = new Character(assets.kid, savedOutfit());
  stage.scene.add(player.root, player.shadow);
  const cam = new FollowCam(stage.camera);
  const ctx = { THREE, stage, assets, player, cam, toast, sound, $, paused: true, plats: [] };
  const input = new Input(stage.renderer.domElement, { knob: $('knob'), jump: $('jump') }, cam, { onTap: (x, y, b) => game.onTap && game.onTap(x, y, b) });
  ctx.input = input;
  const mod = await import(GAMES[which]);
  const game = await mod.createGame(ctx);
  $('loading').remove();
  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    game.update(dt, now / 1000);
    if (!game.ownCamera) {
      if (!ctx.paused) placeShadow(player, game.world, ctx.plats);
      player.animate(dt);
      game.afterAnimate && game.afterAnimate(dt);
      cam.update(player, game.world, dt, now / 1000);
    }
    stage.dome.position.copy(stage.camera.position);
    stage.renderer.render(stage.scene, stage.camera);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  window.__play3d = { ctx, game };
}
boot().catch(e => { console.error(e); window.p3dFail('Something went wrong starting the world.', String(e && e.message || e).slice(0, 120)); });
