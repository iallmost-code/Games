// Pets shared by Egg Hunt and Block Builder: the list, their models, little pictures, and following.
import { THREE, loadModels, tint } from './engine.js?v=6';

export const PETS = [
  { id: 'bunny-white', kind: 'bunny', name: 'White Bunny', color: '#ffffff' },
  { id: 'bunny-pink', kind: 'bunny', name: 'Pink Bunny', color: '#ffc4dc' },
  { id: 'bunny-gray', kind: 'bunny', name: 'Gray Bunny', color: '#b9b9cc' },
  { id: 'chick-yellow', kind: 'chick', name: 'Sunny Chick', color: '#ffe066' },
  { id: 'chick-blue', kind: 'chick', name: 'Sky Chick', color: '#9fd8ff' },
  { id: 'chick-orange', kind: 'chick', name: 'Peach Chick', color: '#ffb36b' },
  { id: 'puppy-tan', kind: 'puppy', name: 'Tan Puppy', color: '#e3b27d' },
  { id: 'puppy-gray', kind: 'puppy', name: 'Silver Puppy', color: '#c9c9d6' },
  { id: 'puppy-cocoa', kind: 'puppy', name: 'Cocoa Puppy', color: '#9b6a48' },
  { id: 'frog-green', kind: 'frog', name: 'Lily Frog', color: '#6fd36f' },
  { id: 'frog-blue', kind: 'frog', name: 'Blue Frog', color: '#6cc8ff' },
  { id: 'frog-purple', kind: 'frog', name: 'Grape Frog', color: '#b48cff' },
  { id: 'kitten-ginger', kind: 'kitten', name: 'Ginger Kitty', color: '#ffb062' },
  { id: 'kitten-misty', kind: 'kitten', name: 'Misty Kitty', color: '#b9b9cc' },
  { id: 'kitten-snow', kind: 'kitten', name: 'Snowy Kitty', color: '#ffffff' },
  { id: 'piglet-pink', kind: 'piglet', name: 'Pinky Piglet', color: '#ffb3c8' },
  { id: 'piglet-peach', kind: 'piglet', name: 'Peach Piglet', color: '#ffcfa8' },
  { id: 'piglet-lilac', kind: 'piglet', name: 'Lilac Piglet', color: '#d9b8ff' },
  { id: 'hamster-honey', kind: 'hamster', name: 'Honey Hamster', color: '#f0c08a' },
  { id: 'hamster-snow', kind: 'hamster', name: 'Snowball Hamster', color: '#fbf7f2' },
  { id: 'hamster-cocoa', kind: 'hamster', name: 'Cocoa Hamster', color: '#b98a62' },
  { id: 'fox-red', kind: 'fox', name: 'Red Fox', color: '#ff8a3d' },
  { id: 'fox-arctic', kind: 'fox', name: 'Arctic Fox', color: '#eef2f6' },
  { id: 'fox-magic', kind: 'fox', name: 'Magic Fox', color: '#b48cff' },
  { id: 'turtle-leaf', kind: 'turtle', name: 'Leafy Turtle', color: '#5fbf6a' },
  { id: 'turtle-ocean', kind: 'turtle', name: 'Ocean Turtle', color: '#4fb4f0' },
  { id: 'turtle-bubble', kind: 'turtle', name: 'Bubblegum Turtle', color: '#ff9ec4' },
];
export const PET_MODELS = ['pet_bunny', 'pet_chick', 'pet_puppy', 'pet_frog', 'pet_kitten', 'pet_piglet', 'pet_hamster', 'pet_fox', 'pet_turtle'];
export async function loadPetModels() { return loadModels(PET_MODELS); }
export function petModel(models, pet) { const m = models['pet_' + pet.kind].clone(true); tint(m, 'coat', pet.color); return m; }

const pics = {}; let picR = null;
export function petPortrait(models, pet) {
  if (pics[pet.id] !== undefined) return pics[pet.id];
  try {
    picR = picR || new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    picR.setSize(128, 128); picR.outputColorSpace = THREE.SRGBColorSpace;
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0xb9a77f, 2.6)); const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(2, 3, 4); sc.add(sun);
    const m = petModel(models, pet); m.rotation.y = -0.5; sc.add(m);
    const box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).length();
    const cm = new THREE.PerspectiveCamera(30, 1, 0.01, 50); cm.position.set(c.x, c.y + size * 0.15, c.z + size * 1.9); cm.lookAt(c);
    picR.render(sc, cm); pics[pet.id] = picR.domElement.toDataURL();
  } catch { pics[pet.id] = ''; }
  return pics[pet.id];
}

// A line of pets that follows the player along the path they walked.
export class PetTrain {
  constructor(scene, surface) { this.scene = scene; this.surface = surface; this.list = []; this.trail = []; }
  add(m, pet, at) { if (at) m.position.copy(at); m.scale.setScalar(0.01); this.scene.add(m); this.list.push({ m, pet, grow: 0, hop: Math.random() * 6 }); }
  removeFirst() { const p = this.list.shift(); if (p) this.scene.remove(p.m); }
  clear() { while (this.list.length) this.removeFirst(); }
  update(dt, player) {
    const last = this.trail[0]; if (!last || last.distanceTo(player.pos) > 0.25) { this.trail.unshift(player.pos.clone()); if (this.trail.length > 200) this.trail.pop(); }
    this.list.forEach((pt, k) => {
      pt.grow = Math.min(1, pt.grow + dt * 3); pt.m.scale.setScalar(pt.grow * 1.25);
      const target = this.trail[Math.min(this.trail.length - 1, (k + 1) * 5)] || player.pos;
      const p = pt.m.position, d = new THREE.Vector3(target.x - p.x, 0, target.z - p.z), dist = d.length();
      if (dist > 12) { p.set(target.x, target.y, target.z); return; } // left far behind: hop back to you
      const moving = dist > 0.6;
      if (moving) { p.addScaledVector(d.normalize(), Math.min(dist, dt * Math.max(3, dist * 3.5))); pt.m.rotation.y = Math.atan2(d.x, d.z); pt.hop += dt * 10; }
      const s = this.surface(p.x, p.z); p.y += (s.y + (moving ? Math.abs(Math.sin(pt.hop)) * 0.22 : 0) - p.y) * Math.min(1, dt * 12);
    });
  }
}
