// Block types. Tile names match the Blender-rendered atlas (assets/atlas.webp).
export const TILES = ['grass_top', 'grass_side', 'dirt', 'stone', 'sand', 'planks', 'log_side', 'log_top', 'leaves', 'glass', 'brick', 'water', 'pink', 'purple', 'sky', 'yellow', 'white', 'orange', 'mint', 'red', 'lava', 'bounce', 'checkpoint', 'finish', 'snow', 'dark', 'gold', 'cloud', 'gemore',
  'snow_side', 'ice', 'cactus_side', 'cactus_top', 'coalore', 'ironore', 'goldore', 'sandstone', 'cobble', 'hay', 'crystal', 'lantern', 'iron',
  'stonebrick', 'mossybrick', 'darkplanks', 'birchplanks', 'shingle', 'quartz', 'rainbow', 'candy', 'melon_side', 'melon_top', 'jack_face', 'pumpkin_top', 'pinkglass', 'blueglass', 'green', 'blue', 'floortile'];
export const ATLAS = { cols: 8, rows: 8, tile: 128, pad: 8 };
const T = n => TILES.indexOf(n);

// faces: [top, side, bottom]
const defs = [
  null,
  { name: 'Grass', key: 'grass', faces: ['grass_top', 'grass_side', 'dirt'] },
  { name: 'Dirt', key: 'dirt', faces: ['dirt'] },
  { name: 'Stone', key: 'stone', faces: ['stone'] },
  { name: 'Sand', key: 'sand', faces: ['sand'] },
  { name: 'Planks', key: 'planks', faces: ['planks'] },
  { name: 'Log', key: 'log', faces: ['log_top', 'log_side', 'log_top'] },
  { name: 'Leaves', key: 'leaves', faces: ['leaves'] },
  { name: 'Glass', key: 'glass', faces: ['glass'], see: true },
  { name: 'Brick', key: 'brick', faces: ['brick'] },
  { name: 'Water', key: 'water', faces: ['water'], see: true, liquid: true },
  { name: 'Pink', key: 'pink', faces: ['pink'] },
  { name: 'Purple', key: 'purple', faces: ['purple'] },
  { name: 'Sky blue', key: 'sky', faces: ['sky'] },
  { name: 'Yellow', key: 'yellow', faces: ['yellow'] },
  { name: 'White', key: 'white', faces: ['white'] },
  { name: 'Orange', key: 'orange', faces: ['orange'] },
  { name: 'Mint', key: 'mint', faces: ['mint'] },
  { name: 'Red', key: 'red', faces: ['red'] },
  { name: 'Lava', key: 'lava', faces: ['lava'], hazard: true, glow: true },
  { name: 'Bounce pad', key: 'bounce', faces: ['bounce', 'pink', 'pink'], bounce: true },
  { name: 'Checkpoint', key: 'checkpoint', faces: ['checkpoint', 'mint', 'mint'], checkpoint: true },
  { name: 'Finish', key: 'finish', faces: ['finish', 'white', 'white'], finish: true },
  { name: 'Snow', key: 'snow', faces: ['snow'] },
  { name: 'Night', key: 'dark', faces: ['dark'] },
  { name: 'Gold', key: 'gold', faces: ['gold'] },
  { name: 'Cloud', key: 'cloud', faces: ['cloud'] },
  { name: 'Gem rock', key: 'gemore', faces: ['gemore'] },
  // invisible solid cell under furniture (the furniture model is drawn instead)
  { name: 'Furniture', key: 'prop', faces: ['white'], see: true, hidden: true },
  { name: 'Snowy grass', key: 'snowgrass', faces: ['snow', 'snow_side', 'dirt'] },
  { name: 'Ice', key: 'ice', faces: ['ice'] },
  { name: 'Cactus', key: 'cactus', faces: ['cactus_top', 'cactus_side', 'cactus_top'] },
  { name: 'Coal rock', key: 'coalore', faces: ['coalore'] },
  { name: 'Iron rock', key: 'ironore', faces: ['ironore'] },
  { name: 'Gold rock', key: 'goldore', faces: ['goldore'] },
  { name: 'Sandstone', key: 'sandstone', faces: ['sandstone'] },
  { name: 'Cobblestone', key: 'cobble', faces: ['cobble'] },
  { name: 'Hay', key: 'hay', faces: ['hay'] },
  { name: 'Crystal', key: 'crystal', faces: ['crystal'], glow: true },
  { name: 'Lantern', key: 'lantern', faces: ['lantern'], glow: true },
  { name: 'Iron', key: 'iron', faces: ['iron'] },
  { name: 'Stone bricks', key: 'stonebrick', faces: ['stonebrick'] },
  { name: 'Mossy bricks', key: 'mossybrick', faces: ['mossybrick'] },
  { name: 'Dark planks', key: 'darkplanks', faces: ['darkplanks'] },
  { name: 'Light planks', key: 'birchplanks', faces: ['birchplanks'] },
  { name: 'Roof tiles', key: 'shingle', faces: ['shingle'] },
  { name: 'Marble', key: 'quartz', faces: ['quartz'] },
  { name: 'Rainbow', key: 'rainbow', faces: ['rainbow'] },
  { name: 'Candy cane', key: 'candy', faces: ['candy'] },
  { name: 'Melon', key: 'melon', faces: ['melon_top', 'melon_side', 'melon_top'] },
  { name: 'Pumpkin lantern', key: 'jack', faces: ['pumpkin_top', 'jack_face', 'pumpkin_top'], glow: true },
  { name: 'Pink glass', key: 'pinkglass', faces: ['pinkglass'], see: true },
  { name: 'Blue glass', key: 'blueglass', faces: ['blueglass'], see: true },
  { name: 'Green', key: 'green', faces: ['green'] },
  { name: 'Blue', key: 'blue', faces: ['blue'] },
  { name: 'Floor tiles', key: 'floortile', faces: ['floortile'] },
];
export const B = {};
export const BLOCKS = defs.map((d, id) => {
  if (!d) return null;
  const f = d.faces.length === 1 ? [d.faces[0], d.faces[0], d.faces[0]] : d.faces;
  const out = { id, ...d, tiles: f.map(T), solid: !d.liquid, see: !!d.see };
  B[d.key] = id;
  return out;
});
// Blocks the builder offers, in hotbar order (icons rendered in Blender).
export const BUILDABLE = ['grass', 'dirt', 'stone', 'planks', 'log', 'leaves', 'glass', 'brick', 'sand', 'pink', 'purple', 'sky', 'yellow', 'white', 'orange', 'mint', 'red', 'snow', 'dark', 'gold', 'snowgrass', 'ice', 'cactus', 'sandstone', 'cobble', 'hay',
  'stonebrick', 'mossybrick', 'darkplanks', 'birchplanks', 'shingle', 'quartz', 'floortile', 'pinkglass', 'blueglass', 'green', 'blue', 'rainbow', 'candy', 'melon', 'jack', 'bounce'];
// Blocks you get by trading with the villagers
export const SPECIAL = ['crystal', 'lantern', 'iron'];
// Blocks that come with the world (not built by the kids)
export const NATURAL = ['grass', 'dirt', 'stone', 'sand', 'log', 'leaves', 'water', 'snow', 'cloud', 'gemore', 'snowgrass', 'ice', 'cactus', 'coalore', 'ironore', 'goldore', 'sandstone'];
