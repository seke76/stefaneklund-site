import type { Material, Product } from './types.ts'

/**
 * The whole material tree. Rules the engine relies on (checked by materials.test.ts):
 * - only materials of the same tier react, and the product is always one tier up;
 * - every material has a fusion (two of the same), so nothing is a dead end;
 * - every material can be made, and every path leads to the Philosopher's Stone.
 */

const M = (id: string, name: string, tier: number, icon: string, color: string, lore: string): Material => ({
  id, name, tier, icon, color, lore,
})

export const MATERIALS: Material[] = [
  // Tier 1 – the four elements. The only ones that appear by themselves.
  M('water', 'Vatten', 1, '💧', '#3aa0ff', 'Kallt och vått. Släcker elden.'),
  M('fire', 'Eld', 1, '🔥', '#ff6a2a', 'Varmt och torrt. Vägrar möta vattnet.'),
  M('earth', 'Jord', 1, '🪨', '#b08850', 'Kallt och torrt. Står emot luften.'),
  M('air', 'Luft', 1, '💨', '#9fe3e0', 'Varmt och vått. Flyr jorden.'),

  // Tier 2 – greater elements (fusions) and the first compounds.
  M('sea', 'Hav', 2, '🌊', '#2b7fe0', 'Vatten som fått djup.'),
  M('inferno', 'Inferno', 2, '☄️', '#ff4a1c', 'Eld som inte längre går att släcka.'),
  M('mountain', 'Berg', 2, '⛰️', '#9c8a6e', 'Jord som rest sig.'),
  M('gale', 'Storm', 2, '🌪️', '#7fd3e8', 'Luft som fått vilja.'),
  M('clay', 'Lera', 2, '🧱', '#c0784a', 'Vatten och jord. Formbar.'),
  M('mist', 'Dimma', 2, '🌫️', '#b9c6d6', 'Vatten och luft. Döljer vägen.'),
  M('magma', 'Magma', 2, '🌋', '#ff5a1f', 'Eld och jord. Smält sten.'),
  M('lightning', 'Blixt', 2, '⚡', '#ffd84a', 'Eld och luft. Ett ögonblick av kraft.'),

  // Tier 3
  M('steam', 'Ånga', 3, '♨️', '#d9e2ec', 'När motsatser är starka nog förenas de.'),
  M('crystal', 'Kristall', 3, '💎', '#7ae0ff', 'Berg och vind, pressat till klarhet.'),
  M('ceramic', 'Keramik', 3, '🏺', '#d98c5f', 'Lera som mött elden.'),
  M('obsidian', 'Obsidian', 3, '🖤', '#7a5cff', 'Lava som kylts i ett andetag.'),
  M('ice', 'Is', 3, '❄️', '#bfe8ff', 'Det kalla, samlat.'),
  M('aether', 'Eter', 3, '✨', '#e7c6ff', 'Det femte elementet. Det som fyller himlen.'),

  // Tier 4
  M('elixir', 'Elixir', 4, '🧪', '#5dffb0', 'Livets vatten, destillerat.'),
  M('prism', 'Prisma', 4, '🔮', '#c28bff', 'Bryter ljuset i alla dess delar.'),
  M('gold', 'Guld', 4, '🪙', '#ffcc33', 'Den ädla metallen. Alkemistens första dröm.'),
  M('silver', 'Silver', 4, '🥈', '#dfe6ee', 'Månens metall.'),

  // Tier 5 – the tria prima.
  M('salt', 'Salt', 5, '🧂', '#f2efe6', 'Kroppen. Det som består.'),
  M('sulphur', 'Svavel', 5, '🌕', '#ffb020', 'Själen. Det som brinner.'),
  M('mercury', 'Kvicksilver', 5, '☿️', '#c9d3e0', 'Anden. Det som flyter.'),

  // Tier 6 – the last two stages of the Great Work.
  M('albedo', 'Vit tinktur', 6, '🤍', '#ffffff', 'Albedo. Allt är renat.'),
  M('rubedo', 'Röd tinktur', 6, '❤️‍🔥', '#ff2a4a', 'Rubedo. Allt är fullbordat.'),

  // Tier 7 – the goal.
  M('stone', 'De vises sten', 7, '🔴', '#ff3355', 'Det stora verket. Två stenar löses upp i ljus.'),
]

/** Two of the same material. */
export const FUSIONS: Record<string, Product> = {
  water: 'sea', fire: 'inferno', earth: 'mountain', air: 'gale',

  sea: 'ice', inferno: 'obsidian', mountain: 'crystal', gale: 'aether',
  clay: 'ceramic', mist: 'ice', magma: 'obsidian', lightning: 'aether',

  steam: 'elixir', crystal: 'prism', ceramic: 'silver', obsidian: 'gold', ice: 'silver', aether: 'prism',

  elixir: 'mercury', prism: 'salt', gold: 'sulphur', silver: 'salt',

  salt: 'albedo', mercury: 'albedo', sulphur: 'rubedo',

  albedo: 'stone', rubedo: 'stone',

  stone: 'vanish',
}

/** Two different materials (symmetric). Pairs not listed don't react: the tiles block each other. */
export const RECIPES: [string, string, Product][] = [
  // Tier 1. Opposites (water–fire, earth–air) don't react.
  ['water', 'earth', 'clay'],
  ['water', 'air', 'mist'],
  ['fire', 'earth', 'magma'],
  ['fire', 'air', 'lightning'],

  // Tier 2. The strong opposites finally unite. Only 6 of 28 pairs react: that is the
  // difficulty knob (see the README: more recipes made the game far too easy in simulation).
  ['sea', 'inferno', 'steam'],
  ['mountain', 'gale', 'crystal'],
  ['clay', 'inferno', 'ceramic'],
  ['magma', 'sea', 'obsidian'],
  ['lightning', 'gale', 'aether'],
  ['mist', 'gale', 'aether'],

  // Tier 3
  ['steam', 'ice', 'elixir'],
  ['crystal', 'aether', 'prism'],
  ['ceramic', 'obsidian', 'gold'],
  ['ice', 'ceramic', 'silver'],

  // Tier 4
  ['elixir', 'silver', 'mercury'],
  ['gold', 'prism', 'sulphur'],

  // Tier 5
  ['salt', 'mercury', 'albedo'],
  ['sulphur', 'mercury', 'rubedo'],

  // Tier 6
  ['albedo', 'rubedo', 'stone'],
]

/** Which elements appear after a move, and how often. */
export const SPAWN: [string, number][] = [
  ['water', 1],
  ['fire', 1],
  ['earth', 1],
  ['air', 1],
]
