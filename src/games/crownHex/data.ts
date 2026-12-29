import { AugmentDef, ChampionDef, ItemDef, ItemId, OwnedUnit, StarRank, TraitDef, TraitId } from './types';

export const BOARD_SIZE = 6; // 6x6 grid (enemy: rows 0..2, player: rows 3..5)
export const BENCH_SIZE = 10;
export const MAX_BOARD_SLOTS = 18; // Full 3x6 player half
export const MAX_UNIT_ITEMS = 8; // Up to 8 upgrades/items per champion
export const MAX_UNIT_STAR = 5;
export const MAX_ITEM_STAR = 5;
export const MAX_COMMANDER_LEVEL = 18;

export const TRAITS: Record<TraitId, TraitDef> = {
  vanguard: {
    id: 'vanguard',
    name: 'Vanguard',
    color: '#6C9CE6',
    thresholds: [2, 4, 6],
    summary: 'Bonus armor and a starting battle shield.',
    bonuses: ['(2) +28 Armor, +140 Shield', '(4) +65 Armor, +320 Shield', '(6) +120 Armor, +650 Shield'],
  },
  ranger: {
    id: 'ranger',
    name: 'Ranger',
    color: '#54C28E',
    thresholds: [2, 4, 6],
    summary: 'Faster attack speed and crit across your squad.',
    bonuses: ['(2) +30% Attack Speed', '(4) +70% Attack Speed', '(6) +125% AS & +25% Crit'],
  },
  arcanist: {
    id: 'arcanist',
    name: 'Arcanist',
    color: '#A882F5',
    thresholds: [2, 4, 6],
    summary: 'Amplifies ability power and starting mana.',
    bonuses: ['(2) +30% SP, +15 Mana', '(4) +75% SP, +35 Mana', '(6) +140% SP, +60 Mana'],
  },
  brawler: {
    id: 'brawler',
    name: 'Brawler',
    color: '#E59457',
    thresholds: [2, 4, 6],
    summary: 'Massive maximum health and heavy melee strikes.',
    bonuses: ['(2) +240 Max HP', '(4) +580 Max HP', '(6) +1150 Max HP & +45 AD'],
  },
  shadow: {
    id: 'shadow',
    name: 'Shadow',
    color: '#E06C75',
    thresholds: [2, 3, 5],
    summary: 'Leaps to the backline at battle start (+8% innate Evade) and crits hard.',
    bonuses: ['(2) +25% Crit · +6% Evade', '(3) +50% Crit · +12% Evade', '(5) +75% Crit · +22% Evade · +35 AD'],
  },
  wild: {
    id: 'wild',
    name: 'Wild',
    color: '#C7C95B',
    thresholds: [2, 3, 5],
    summary: 'Regenerates HP every 2 seconds and gains AD.',
    bonuses: ['(2) +18 AD, +35 HP/2s', '(3) +40 AD, +85 HP/2s', '(5) +85 AD, +175 HP/2s'],
  },
  guardian: {
    id: 'guardian',
    name: 'Warden',
    color: '#4FD1C5',
    thresholds: [2, 4],
    summary: 'Bolsters magic resistance and grants a starting protective barrier.',
    bonuses: ['(2) +22 MR, +160 Shield', '(4) +50 MR, +380 Shield'],
  },
  duelist: {
    id: 'duelist',
    name: 'Duelist',
    color: '#F28B66',
    thresholds: [2, 4],
    summary: 'Gains rapid strike tempo and life-draining blades.',
    bonuses: ['(2) +20% Attack Speed, 14% Lifesteal', '(4) +45% Attack Speed, 28% Lifesteal'],
  },
  titan: {
    id: 'titan',
    name: 'Colossus',
    color: '#D6A85C',
    thresholds: [2, 3],
    summary: 'Reflects melee blows with thorns and fortifies maximum HP.',
    bonuses: ['(2) +220 HP, +16 Reflect', '(3) +540 HP, +36 Reflect'],
  },
  mystic: {
    id: 'mystic',
    name: 'Chrono',
    color: '#7CE8FF',
    thresholds: [2, 4],
    summary: 'Starts battles charged with mana and surges spell potency.',
    bonuses: ['(2) +20 Start Mana, +18% SP', '(4) +45 Start Mana, +45% SP'],
  },
  mender: {
    id: 'mender',
    name: 'Mender',
    color: '#6CF2BA',
    thresholds: [2, 4],
    summary: 'Amplifies team healing and pulses restorative energy every 3 seconds.',
    bonuses: ['(2) +18% Healing & +40 HP/3s ally pulse', '(4) +40% Healing, +95 HP/3s pulse & +140 Shield'],
  },
};

export const ITEMS: Record<ItemId, ItemDef> = {
  blade: {
    id: 'blade',
    name: 'Iron Blade',
    isComponent: true,
    stats: { ad: 14 },
    shortText: '+14 AD',
    color: '#D97C59',
  },
  mail: {
    id: 'mail',
    name: 'Chainmail',
    isComponent: true,
    stats: { armor: 22, hp: 90 },
    shortText: '+22 Armor · +90 HP',
    color: '#7EA2D6',
  },
  rod: {
    id: 'rod',
    name: 'Arcane Rod',
    isComponent: true,
    stats: { sp: 0.2, startMana: 15 },
    shortText: '+20% SP · +15 Mana',
    color: '#A882F5',
  },
  bow: {
    id: 'bow',
    name: 'Recurve Bow',
    isComponent: true,
    stats: { as: 0.18, crit: 0.1 },
    shortText: '+18% AS · +10% Crit',
    color: '#54C28E',
  },
  sunblade: {
    id: 'sunblade',
    name: 'Sunblade',
    isComponent: false,
    recipe: ['blade', 'blade'],
    stats: { ad: 42 },
    shortText: '+42 AD',
    color: '#F0B64D',
  },
  aegis: {
    id: 'aegis',
    name: 'Stone Aegis',
    isComponent: false,
    recipe: ['mail', 'mail'],
    stats: { armor: 55, hp: 280 },
    shortText: '+55 Armor · +280 HP',
    color: '#6CA0DC',
  },
  rabadon: {
    id: 'rabadon',
    name: 'Elder Cap',
    isComponent: false,
    recipe: ['rod', 'rod'],
    stats: { sp: 0.55, startMana: 25 },
    shortText: '+55% SP · +25 Mana',
    color: '#B58BF7',
  },
  stormbow: {
    id: 'stormbow',
    name: 'Tempest Bow',
    isComponent: false,
    recipe: ['bow', 'bow'],
    stats: { as: 0.48, crit: 0.22 },
    shortText: '+48% AS · +22% Crit · +8% Evade',
    color: '#46D196',
  },
  lifedrinker: {
    id: 'lifedrinker',
    name: 'Bloodreaver',
    isComponent: false,
    recipe: ['blade', 'rod'],
    stats: { ad: 22, sp: 0.25, lifesteal: 0.22 },
    shortText: '+22 AD · +25% SP · 22% Lifesteal',
    color: '#D95353',
  },
  titan_plate: {
    id: 'titan_plate',
    name: 'Titan Plate',
    isComponent: false,
    recipe: ['blade', 'mail'],
    stats: { ad: 18, armor: 30, hp: 210 },
    shortText: '+18 AD · +30 Armor · +210 HP',
    color: '#C79B63',
  },
  zephyr_edge: {
    id: 'zephyr_edge',
    name: 'Gale Edge',
    isComponent: false,
    recipe: ['blade', 'bow'],
    stats: { ad: 24, as: 0.25, crit: 0.18 },
    shortText: '+24 AD · +25% AS · +18% Crit · +7% Evade',
    color: '#E5A93B',
  },
  thorn_crown: {
    id: 'thorn_crown',
    name: 'Thorn Crown',
    isComponent: false,
    recipe: ['mail', 'rod'],
    stats: { armor: 32, hp: 160, sp: 0.25, thorns: 18 },
    shortText: '+32 Arm · +160 HP · Reflect 18',
    color: '#76B59C',
  },
  phantom_mail: {
    id: 'phantom_mail',
    name: 'Warden Mail',
    isComponent: false,
    recipe: ['mail', 'bow'],
    stats: { armor: 30, hp: 180, as: 0.22, crit: 0.12 },
    shortText: '+30 Arm · +180 HP · +22% AS · +12% Crit · +14% Evade',
    color: '#6BB0CF',
  },
  spell_surge: {
    id: 'spell_surge',
    name: 'Spell Surge',
    isComponent: false,
    recipe: ['rod', 'bow'],
    stats: { sp: 0.35, as: 0.25, startMana: 30 },
    shortText: '+35% SP · +25% AS · +30 Mana',
    color: '#8E9BF7',
  },
  starlight_lance: {
    id: 'starlight_lance',
    name: 'Starlight Lance',
    isComponent: false,
    stats: { ad: 34, as: 0.28, crit: 0.2 },
    shortText: '+34 AD · +28% AS · +20% Crit',
    color: '#7CE8FF',
  },
  reaver_axe: {
    id: 'reaver_axe',
    name: 'Reaver Axe',
    isComponent: false,
    stats: { ad: 38, hp: 220, lifesteal: 0.18 },
    shortText: '+38 AD · +220 HP · 18% Lifesteal',
    color: '#F26B5E',
  },
  warden_banner: {
    id: 'warden_banner',
    name: 'Warden Banner',
    isComponent: false,
    stats: { armor: 40, hp: 340, startMana: 25 },
    shortText: '+40 Arm · +340 HP · +25 Mana',
    color: '#F5C451',
  },
  phoenix_heart: {
    id: 'phoenix_heart',
    name: 'Phoenix Heart',
    isComponent: false,
    stats: { hp: 420, sp: 0.32, thorns: 22 },
    shortText: '+420 HP · +32% SP · Reflect 22',
    color: '#FF914D',
  },
  seraph_chalice: {
    id: 'seraph_chalice',
    name: 'Seraph Chalice',
    isComponent: false,
    stats: { hp: 280, sp: 0.35, startMana: 35, lifesteal: 0.2 },
    shortText: '+280 HP · +35% SP · +35 Mana · +25% Heal',
    color: '#6CF2BA',
  },
  eclipse_crown: {
    id: 'eclipse_crown',
    name: 'Eclipse Crown',
    isComponent: false,
    stats: { ad: 46, as: 0.3, crit: 0.24, sp: 0.3 },
    shortText: '+46 AD · +30% AS · +24% Crit · +30% SP',
    color: '#C084FC',
  },
  immortal_aegis: {
    id: 'immortal_aegis',
    name: 'Immortal Aegis',
    isComponent: false,
    stats: { armor: 65, hp: 540, thorns: 28 },
    shortText: '+65 Arm · +540 HP · Reflect 28',
    color: '#60A5FA',
  },
  chronos_hour: {
    id: 'chronos_hour',
    name: 'Chronos Hourglass',
    isComponent: false,
    stats: { as: 0.38, startMana: 45, ad: 24 },
    shortText: '+38% AS · +45 Mana · +24 AD',
    color: '#7CE8FF',
  },
};

export const COMPONENT_ITEMS: ItemId[] = ['blade', 'mail', 'rod', 'bow'];
export const RELIC_ITEMS: ItemId[] = [
  'starlight_lance',
  'reaver_axe',
  'warden_banner',
  'phoenix_heart',
  'seraph_chalice',
  'eclipse_crown',
  'immortal_aegis',
  'chronos_hour',
];
export const CRAFTED_ITEMS: ItemId[] = (Object.keys(ITEMS) as ItemId[]).filter((id) => !ITEMS[id].isComponent);

export function getItemStarMultiplier(star = 1): number {
  const s = Math.max(1, Math.min(MAX_ITEM_STAR, Math.round(star)));
  if (s === 2) return 1.45;
  if (s === 3) return 2.0;
  if (s === 4) return 2.75;
  if (s >= 5) return 3.75;
  return 1;
}

export function getItemUpgradeCost(currentStar = 1): number {
  if (currentStar <= 1) return 3;
  if (currentStar === 2) return 5;
  if (currentStar === 3) return 8;
  return 12;
}

export function getUnitAscendCost(unitCost: number, currentStar: StarRank, hasDuplicate = false): number {
  const base =
    currentStar === 1
      ? unitCost * 2
      : currentStar === 2
      ? unitCost * 4
      : currentStar === 3
      ? unitCost * 7
      : unitCost * 11;
  return hasDuplicate ? Math.max(1, Math.floor(base * 0.5)) : base;
}

export function findRecipeResult(a: ItemId, b: ItemId): ItemId | null {
  for (const item of Object.values(ITEMS)) {
    if (!item.recipe) continue;
    const [r1, r2] = item.recipe;
    if ((r1 === a && r2 === b) || (r1 === b && r2 === a)) {
      return item.id;
    }
  }
  return null;
}

export const CHAMPIONS: ChampionDef[] = [
  // 1-cost
  {
    id: 'iron_guard',
    name: 'Iron Guard',
    cost: 1,
    traits: ['vanguard', 'brawler', 'guardian'],
    maxHp: 640,
    ad: 44,
    as: 0.65,
    range: 1,
    armor: 36,
    mr: 25,
    maxMana: 65,
    startMana: 20,
    abilityName: 'Bulwark',
    abilityDesc: 'Gains a sturdy shield (220/360/620+) and taunts nearby foes.',
    accent: '#6C9CE6',
  },
  {
    id: 'oak_archer',
    name: 'Oak Archer',
    cost: 1,
    traits: ['ranger', 'wild'],
    maxHp: 460,
    ad: 52,
    as: 0.78,
    range: 4,
    armor: 18,
    mr: 20,
    maxMana: 60,
    startMana: 15,
    abilityName: 'Twin Shot',
    abilityDesc: 'Fires two piercing arrows at the target for 130% AD+ each.',
    accent: '#54C28E',
  },
  {
    id: 'ember_initiate',
    name: 'Ember Adept',
    cost: 1,
    traits: ['arcanist', 'mystic'],
    maxHp: 470,
    ad: 40,
    as: 0.7,
    range: 3,
    armor: 18,
    mr: 24,
    maxMana: 55,
    startMana: 20,
    abilityName: 'Cinder Bolt',
    abilityDesc: 'Blasts target with flame for 170/280/480+ magic damage.',
    accent: '#E07A5F',
  },
  {
    id: 'alley_blade',
    name: 'Alley Blade',
    cost: 1,
    traits: ['shadow', 'duelist'],
    maxHp: 490,
    ad: 58,
    as: 0.85,
    range: 1,
    armor: 20,
    mr: 20,
    maxMana: 50,
    startMana: 10,
    abilityName: 'Backstab',
    abilityDesc: 'Strikes critically for 220% AD and heals 12% max HP.',
    accent: '#E06C75',
  },
  {
    id: 'crimson_fencer',
    name: 'Crimson Fencer',
    cost: 1,
    traits: ['duelist', 'vanguard'],
    maxHp: 560,
    ad: 54,
    as: 0.82,
    range: 1,
    armor: 28,
    mr: 22,
    maxMana: 55,
    startMana: 15,
    abilityName: 'Riposte Lunge',
    abilityDesc: 'Strikes for 195% AD and raises a 150/260/460+ guard shield.',
    accent: '#F26B5E',
  },
  // 2-cost
  {
    id: 'stone_bruiser',
    name: 'Stone Bruiser',
    cost: 2,
    traits: ['brawler', 'vanguard', 'titan'],
    maxHp: 780,
    ad: 54,
    as: 0.62,
    range: 1,
    armor: 38,
    mr: 28,
    maxMana: 75,
    startMana: 25,
    abilityName: 'Seismic Slam',
    abilityDesc: 'Slams the ground dealing 145/240/430+ AoE damage and stunning 1.2s.',
    accent: '#E59457',
  },
  {
    id: 'thorn_druid',
    name: 'Thorn Druid',
    cost: 2,
    traits: ['wild', 'arcanist', 'mender'],
    maxHp: 560,
    ad: 46,
    as: 0.72,
    range: 3,
    armor: 22,
    mr: 30,
    maxMana: 65,
    startMana: 20,
    abilityName: 'Verdant Pulse',
    abilityDesc: 'Heals the 2 lowest-HP allies for 190/320/560+ HP.',
    accent: '#34A87F',
  },
  {
    id: 'dawn_cleric',
    name: 'Dawn Cleric',
    cost: 2,
    traits: ['mender', 'guardian'],
    maxHp: 600,
    ad: 48,
    as: 0.75,
    range: 3,
    armor: 26,
    mr: 32,
    maxMana: 60,
    startMana: 25,
    abilityName: 'Radiant Mend',
    abilityDesc: 'Heals 2 lowest-HP allies for 170/285/490+ and sears target for 125/210/360+ magic.',
    accent: '#6CF2BA',
  },
  {
    id: 'gale_marksman',
    name: 'Gale Ranger',
    cost: 2,
    traits: ['ranger', 'duelist'],
    maxHp: 520,
    ad: 62,
    as: 0.86,
    range: 4,
    armor: 20,
    mr: 20,
    maxMana: 70,
    startMana: 15,
    abilityName: 'Wind Flurry',
    abilityDesc: 'Grants +55% Attack Speed for 4s and fires a rapid 175% AD+ volley.',
    accent: '#5FC4B0',
  },
  {
    id: 'viper_stalker',
    name: 'Viper Stalker',
    cost: 2,
    traits: ['shadow', 'ranger', 'duelist'],
    maxHp: 540,
    ad: 66,
    as: 0.88,
    range: 2,
    armor: 22,
    mr: 22,
    maxMana: 60,
    startMana: 15,
    abilityName: 'Venom Fang',
    abilityDesc: 'Deals 210/340/590+ true-edged strike damage to target.',
    accent: '#9FD973',
  },
  {
    id: 'runic_sentinel',
    name: 'Runic Sentinel',
    cost: 2,
    traits: ['titan', 'guardian'],
    maxHp: 820,
    ad: 52,
    as: 0.64,
    range: 1,
    armor: 42,
    mr: 36,
    maxMana: 75,
    startMana: 25,
    abilityName: 'Runic Bastion',
    abilityDesc: 'Grants self & 2 allies +190/320/550+ shield and shocks adjacent foes.',
    accent: '#52E5B0',
  },
  // 3-cost
  {
    id: 'bastion_paladin',
    name: 'Bastion Knight',
    cost: 3,
    traits: ['vanguard', 'guardian'],
    maxHp: 900,
    ad: 64,
    as: 0.68,
    range: 1,
    armor: 46,
    mr: 36,
    maxMana: 80,
    startMana: 30,
    abilityName: 'Aegis Ward',
    abilityDesc: 'Shields self & nearest ally for 290/480/840+ and cleaves foes.',
    accent: '#F0BC5A',
  },
  {
    id: 'frost_mage',
    name: 'Frost Mage',
    cost: 3,
    traits: ['arcanist', 'mystic'],
    maxHp: 610,
    ad: 50,
    as: 0.72,
    range: 4,
    armor: 22,
    mr: 32,
    maxMana: 70,
    startMana: 25,
    abilityName: 'Glacial Nova',
    abilityDesc: 'Deals 210/350/610+ AoE magic damage and stuns enemies 1.4s.',
    accent: '#82B9F5',
  },
  {
    id: 'timber_colossus',
    name: 'Oak Colossus',
    cost: 3,
    traits: ['brawler', 'wild', 'mender'],
    maxHp: 980,
    ad: 68,
    as: 0.62,
    range: 1,
    armor: 40,
    mr: 35,
    maxMana: 85,
    startMana: 30,
    abilityName: 'Bark Surge',
    abilityDesc: 'Restores 260/440/760+ HP and deals 160/260/460+ AoE smash.',
    accent: '#5DB582',
  },
  {
    id: 'storm_caller',
    name: 'Storm Caller',
    cost: 3,
    traits: ['arcanist', 'ranger', 'mystic'],
    maxHp: 600,
    ad: 58,
    as: 0.8,
    range: 4,
    armor: 22,
    mr: 28,
    maxMana: 65,
    startMana: 20,
    abilityName: 'Chain Lightning',
    abilityDesc: 'Arcs lightning across up to 3 enemies for 195/320/560+ damage.',
    accent: '#F0C95A',
  },
  {
    id: 'citadel_warden',
    name: 'Citadel Warden',
    cost: 3,
    traits: ['vanguard', 'shadow', 'guardian'],
    maxHp: 880,
    ad: 74,
    as: 0.78,
    range: 1,
    armor: 44,
    mr: 32,
    maxMana: 70,
    startMana: 25,
    abilityName: 'Iron Judgment',
    abilityDesc: 'Strikes for 230% AD, stuns 1.2s, and raises a 260/420/740+ shield.',
    accent: '#F5B742',
  },
  {
    id: 'chrono_scholar',
    name: 'Chrono Scholar',
    cost: 3,
    traits: ['mystic', 'arcanist', 'mender'],
    maxHp: 620,
    ad: 52,
    as: 0.76,
    range: 4,
    armor: 24,
    mr: 34,
    maxMana: 60,
    startMana: 25,
    abilityName: 'Temporal Surge',
    abilityDesc: 'Hastens nearby allies for 3.5s and blasts target + neighbors for 205/340/600+.',
    accent: '#7CE8FF',
  },
  // 4-cost
  {
    id: 'night_reaper',
    name: 'Night Reaper',
    cost: 4,
    traits: ['shadow', 'brawler', 'duelist'],
    maxHp: 780,
    ad: 92,
    as: 0.94,
    range: 1,
    armor: 32,
    mr: 28,
    maxMana: 60,
    startMana: 20,
    abilityName: 'Execute Sweep',
    abilityDesc: 'Reaps nearby enemies for 260% AD (bonus dmg below 40% HP).',
    accent: '#E06C75',
  },
  {
    id: 'sun_titan',
    name: 'Sun Titan',
    cost: 4,
    traits: ['vanguard', 'brawler', 'titan'],
    maxHp: 1120,
    ad: 78,
    as: 0.72,
    range: 1,
    armor: 52,
    mr: 42,
    maxMana: 85,
    startMana: 30,
    abilityName: 'Solar Flare',
    abilityDesc: 'Radiates 260/430/760+ AoE damage and shields self for 380+.',
    accent: '#F5BA42',
  },
  {
    id: 'void_arcanist',
    name: 'Void Arcanist',
    cost: 4,
    traits: ['arcanist', 'shadow', 'mystic'],
    maxHp: 690,
    ad: 64,
    as: 0.78,
    range: 4,
    armor: 26,
    mr: 36,
    maxMana: 75,
    startMana: 35,
    abilityName: 'Rift Meteor',
    abilityDesc: 'Calls a meteor striking target + neighbors for 340/560/980+ magic.',
    accent: '#9B7BF0',
  },
  {
    id: 'fenrir_alpha',
    name: 'Alpha Wolf',
    cost: 4,
    traits: ['wild', 'ranger', 'duelist'],
    maxHp: 820,
    ad: 88,
    as: 0.95,
    range: 2,
    armor: 32,
    mr: 30,
    maxMana: 65,
    startMana: 20,
    abilityName: 'Pack Frenzy',
    abilityDesc: 'Grants +50% Attack Speed to self & nearby allies and bites hard.',
    accent: '#D9C06C',
  },
  {
    id: 'sky_valkyrie',
    name: 'Sky Valkyrie',
    cost: 4,
    traits: ['ranger', 'arcanist', 'mystic'],
    maxHp: 740,
    ad: 82,
    as: 0.92,
    range: 4,
    armor: 28,
    mr: 34,
    maxMana: 70,
    startMana: 30,
    abilityName: 'Starfall Volley',
    abilityDesc: 'Calls radiant bolts onto 3 enemies for 240/390/690+ and grants haste.',
    accent: '#7CE8FF',
  },
  {
    id: 'astral_valiant',
    name: 'Astral Sovereign',
    cost: 4,
    traits: ['guardian', 'duelist', 'vanguard'],
    maxHp: 1020,
    ad: 86,
    as: 0.86,
    range: 1,
    armor: 48,
    mr: 40,
    maxMana: 75,
    startMana: 30,
    abilityName: 'Crown Cleave',
    abilityDesc: 'Cleaves adjacent foes for 240% AD and shields self + allies for 240/400/700+.',
    accent: '#F5C758',
  },
];

export const CREEPS: ChampionDef[] = [
  {
    id: 'creep_goblin',
    name: 'Raider Scout',
    cost: 1,
    traits: [],
    maxHp: 300,
    ad: 28,
    as: 0.65,
    range: 1,
    armor: 14,
    mr: 14,
    maxMana: 100,
    startMana: 0,
    abilityName: 'Rusty Slash',
    abilityDesc: 'Basic neutral strike.',
    accent: '#85B87A',
    isCreep: true,
  },
  {
    id: 'creep_golem',
    name: 'Vault Golem',
    cost: 2,
    traits: [],
    maxHp: 780,
    ad: 52,
    as: 0.58,
    range: 1,
    armor: 34,
    mr: 28,
    maxMana: 90,
    startMana: 10,
    abilityName: 'Crag Smash',
    abilityDesc: 'Slams the front target.',
    accent: '#9AA5B8',
    isCreep: true,
  },
  {
    id: 'creep_dragon',
    name: 'Ash Drake',
    cost: 4,
    traits: [],
    maxHp: 1750,
    ad: 96,
    as: 0.72,
    range: 3,
    armor: 44,
    mr: 40,
    maxMana: 80,
    startMana: 25,
    abilityName: 'Cinder Breath',
    abilityDesc: 'Sears all enemies nearby for magic damage.',
    accent: '#E06C75',
    isCreep: true,
  },
  {
    id: 'creep_sovereign',
    name: 'Obsidian Sovereign',
    cost: 4,
    traits: [],
    maxHp: 2450,
    ad: 112,
    as: 0.78,
    range: 2,
    armor: 52,
    mr: 48,
    maxMana: 75,
    startMana: 30,
    abilityName: 'Citadel Collapse',
    abilityDesc: 'Shatters the battlefield for heavy AoE damage and gains a barrier.',
    accent: '#F5B742',
    isCreep: true,
  },
];

export const CHAMP_BY_ID: Record<string, ChampionDef> = Object.fromEntries(
  [...CHAMPIONS, ...CREEPS].map((c) => [c.id, c])
);

export const AUGMENTS: AugmentDef[] = [
  {
    id: 'crown_boon',
    name: 'Commander Banner',
    description: '+1 Maximum team size on your board immediately.',
    tier: 'gold',
  },
  {
    id: 'grand_legion',
    name: 'Grand Legion',
    description: '+2 Maximum team size on your board immediately and +10 gold.',
    tier: 'prismatic',
  },
  {
    id: 'golden_vault',
    name: 'Golden Vault',
    description: 'Gain 18 gold immediately to accelerate your economy.',
    tier: 'gold',
  },
  {
    id: 'royal_treasury',
    name: 'Royal Treasury',
    description: 'Gain 28 gold and +4 free shop rerolls immediately.',
    tier: 'prismatic',
  },
  {
    id: 'free_refresh',
    name: 'Merchant Charter',
    description: 'Gain 6 free shop rerolls and +6 gold.',
    tier: 'silver',
  },
  {
    id: 'forged_anvil',
    name: 'Forged Anvil',
    description: 'Receive 2 random base item components + 1 Forged Artifact right now.',
    tier: 'gold',
  },
  {
    id: 'golden_foundry',
    name: 'Mythic Foundry',
    description: 'Temper all Bag & equipped items +1 Star (up to ★5) and receive 1 Relic!',
    tier: 'prismatic',
  },
  {
    id: 'field_medic',
    name: 'Field Infirmary',
    description: 'Restore +22 Commander Health immediately (up to Max HP).',
    tier: 'silver',
  },
  {
    id: 'master_artifact',
    name: 'Relic Chest',
    description: 'Receive 1 completed forged Artifact + 1 Mythic Vault Relic.',
    tier: 'gold',
  },
  {
    id: 'expedited_xp',
    name: 'War College',
    description: 'Gain +14 XP toward your next Commander Level.',
    tier: 'silver',
  },
  {
    id: 'tactician_scroll',
    name: 'Strategist Tome',
    description: '+1 Team Size cap and +12 XP toward your next Commander Level.',
    tier: 'gold',
  },
  {
    id: 'endless_growth',
    name: 'Compound Wisdom',
    description: 'Gain +18 XP and +8 gold immediately.',
    tier: 'silver',
  },
  {
    id: 'star_forger',
    name: 'Astral Ascension',
    description: 'Immediately ascend your strongest hero by +1 Star (up to ★5) and +6g!',
    tier: 'prismatic',
  },
  {
    id: 'blood_oath',
    name: 'Vanguard Drills',
    description: 'All allies gain +12% Crit Chance and +140 starting Max HP.',
    tier: 'silver',
  },
  {
    id: 'arcana_well',
    name: 'Arcane Well',
    description: 'All allies start combat with +22 bonus Mana.',
    tier: 'silver',
  },
  {
    id: 'iron_bastion',
    name: 'Iron Bastion',
    description: 'All allies gain +32 Armor and start every battle with a +180 Shield.',
    tier: 'silver',
  },
  {
    id: 'shadow_cloak',
    name: 'Phantom Veil',
    description: 'All allies gain +12% Evade Chance and +14% Crit Chance.',
    tier: 'silver',
  },
  {
    id: 'vampiric_pact',
    name: 'Crimson Pact',
    description: 'All allies gain +18% Lifesteal and +15% Crit Chance.',
    tier: 'gold',
  },
  {
    id: 'thunder_tempo',
    name: 'Lightning Tempo',
    description: 'All allies gain +32% Attack Speed and +15 Start Mana.',
    tier: 'gold',
  },
  {
    id: 'synergy_heart',
    name: 'Harmony Core',
    description: 'All allies gain +240 Max HP, +24 AD, +25% SP, and +20 Start Mana.',
    tier: 'prismatic',
  },
  {
    id: 'sanctuary_vow',
    name: 'Sanctuary Vow',
    description: 'Gain +25 Max Commander HP permanently and restore +30 Commander HP immediately.',
    tier: 'gold',
  },
  {
    id: 'immortal_fountain',
    name: 'Lifeblood Fountain',
    description: 'Restore +50 Commander HP, +40 Max Commander HP, and +260 HP + 16% Lifesteal for allies.',
    tier: 'prismatic',
  },
  {
    id: 'relic_trove',
    name: 'Mythic Relic Vault',
    description: 'Receive 2 Mythic Vault Relics and +15 gold immediately.',
    tier: 'prismatic',
  },
  {
    id: 'titans_apotheosis',
    name: 'Apex Apotheosis',
    description: 'All allies gain +45 AD, +45% SP, and +420 Max HP for deep Ladder runs.',
    tier: 'prismatic',
  },
];

export const XP_TO_NEXT_LEVEL: Record<number, number> = {
  1: 2,
  2: 4,
  3: 6,
  4: 8,
  5: 12,
  6: 16,
  7: 20,
  8: 24,
  9: 28,
  10: 32,
  11: 36,
  12: 40,
  13: 44,
  14: 48,
  15: 52,
  16: 56,
  17: 60,
  18: 999,
};

// Shop odds by level: [tier1, tier2, tier3, tier4] summing to 100
export const SHOP_ODDS: Record<number, [number, number, number, number]> = {
  1: [100, 0, 0, 0],
  2: [80, 20, 0, 0],
  3: [65, 28, 7, 0],
  4: [50, 32, 16, 2],
  5: [36, 35, 22, 7],
  6: [24, 33, 29, 14],
  7: [16, 28, 34, 22],
  8: [16, 24, 32, 28],
  9: [13, 22, 32, 33],
  10: [10, 20, 32, 38],
  11: [10, 20, 31, 39],
  12: [9, 19, 31, 41],
  13: [9, 18, 31, 42],
  14: [9, 18, 30, 43],
  15: [8, 18, 30, 44],
  16: [8, 17, 30, 45],
  17: [8, 16, 30, 46],
  18: [8, 16, 30, 46],
};

export interface ShopAssistOptions {
  pairDefIds?: string[];
  boostDefIds?: string[];
  dryRolls?: number;
}

export function rollShop(level: number, count = 5, shopAssist?: ShopAssistOptions): string[] {
  const odds = SHOP_ODDS[Math.min(MAX_COMMANDER_LEVEL, Math.max(1, level))] || SHOP_ODDS[1];
  const byCost: Record<number, ChampionDef[]> = {
    1: CHAMPIONS.filter((c) => c.cost === 1),
    2: CHAMPIONS.filter((c) => c.cost === 2),
    3: CHAMPIONS.filter((c) => c.cost === 3),
    4: CHAMPIONS.filter((c) => c.cost === 4),
  };

  const eligibleBoost = (shopAssist?.boostDefIds ?? []).filter((id) => {
    const def = CHAMP_BY_ID[id];
    return def && !def.isCreep;
  });

  const results: string[] = [];
  for (let i = 0; i < count; i++) {
    // Soft ascension focus: during live runs with boostDefIds, give a gentle chance per slot
    // to offer an owned hero copy so climbing toward ★3–★5 feels steady across all levels.
    if (eligibleBoost.length > 0 && i > 0 && Math.random() < 0.2) {
      results.push(eligibleBoost[Math.floor(Math.random() * eligibleBoost.length)]);
      continue;
    }

    const r = Math.random() * 100;
    let cost = 1;
    if (r < odds[0]) cost = 1;
    else if (r < odds[0] + odds[1]) cost = 2;
    else if (r < odds[0] + odds[1] + odds[2]) cost = 3;
    else cost = 4;

    const pool = byCost[cost];
    const picked = pool[Math.floor(Math.random() * pool.length)];
    results.push(picked.id);
  }

  // Bad-luck streak protection: after 2 consecutive dry rolls, guarantee 1 eligible owned pair/upgrade copy
  if ((shopAssist?.dryRolls ?? 0) >= 2 && (shopAssist?.pairDefIds?.length ?? 0) > 0 && count > 0) {
    const eligiblePairs = shopAssist!.pairDefIds!.filter((id) => {
      const def = CHAMP_BY_ID[id];
      return def && !def.isCreep && odds[def.cost - 1] > 0;
    });
    const fallbackPairs =
      eligiblePairs.length > 0
        ? eligiblePairs
        : shopAssist!.pairDefIds!.filter((id) => {
            const def = CHAMP_BY_ID[id];
            return def && !def.isCreep;
          });
    if (fallbackPairs.length > 0 && !results.some((id) => fallbackPairs.includes(id))) {
      results[0] = fallbackPairs[Math.floor(Math.random() * fallbackPairs.length)];
    }
  }

  return results;
}

export function getSellValue(defId: string, star: StarRank): number {
  const cost = CHAMP_BY_ID[defId]?.cost ?? 1;
  if (star === 1) return cost;
  if (star === 2) return Math.max(2, cost * 3 - 1);
  if (star === 3) return Math.max(5, cost * 9 - 2);
  if (star === 4) return Math.max(10, cost * 16);
  return Math.max(18, cost * 26);
}

export function getActiveTraitCounts(units: { defId: string }[]): Record<TraitId, number> {
  const uniqueDefs = new Set(units.map((u) => u.defId));
  const counts: Record<TraitId, number> = {
    vanguard: 0,
    ranger: 0,
    arcanist: 0,
    brawler: 0,
    shadow: 0,
    wild: 0,
    guardian: 0,
    duelist: 0,
    titan: 0,
    mystic: 0,
    mender: 0,
  };
  for (const defId of uniqueDefs) {
    const def = CHAMP_BY_ID[defId];
    if (!def) continue;
    for (const t of def.traits) {
      counts[t] += 1;
    }
  }
  return counts;
}

export function getTraitTierIndex(traitId: TraitId, count: number): number {
  const thresholds = TRAITS[traitId].thresholds;
  let active = -1;
  for (let i = 0; i < thresholds.length; i++) {
    if (count >= thresholds[i]) active = i;
  }
  return active; // -1 inactive, 0 bronze, 1 gold, 2 prismatic
}

export function getUnitDamageValue(cost: number, star: StarRank): number {
  if (star === 1) return 1;
  if (star === 2) return cost >= 4 ? 3 : 2;
  if (star === 3) return cost >= 3 ? 4 : 3;
  if (star === 4) return 4;
  return 5;
}

export function getStageBaseDamage(round: number): number {
  if (round <= 2) return 1;
  if (round <= 4) return 2;
  if (round <= 7) return 3;
  if (round <= 11) return 4;
  return 5;
}

export function isPvERound(round: number): boolean {
  return round === 1 || round % 5 === 0;
}

export function getPvEWave(round: number): OwnedUnit[] {
  if (round === 1) {
    return [
      { uid: 'pve_1', defId: 'creep_goblin', star: 1, items: [], boardPos: { row: 1, col: 2 }, benchSlot: null },
      { uid: 'pve_2', defId: 'creep_goblin', star: 1, items: [], boardPos: { row: 1, col: 3 }, benchSlot: null },
    ];
  }
  if (round === 5) {
    return [
      { uid: 'pve_g1', defId: 'creep_golem', star: 1, items: ['mail'], boardPos: { row: 1, col: 2 }, benchSlot: null },
      { uid: 'pve_s1', defId: 'creep_goblin', star: 1, items: [], boardPos: { row: 0, col: 1 }, benchSlot: null },
      { uid: 'pve_s2', defId: 'creep_goblin', star: 1, items: [], boardPos: { row: 0, col: 4 }, benchSlot: null },
    ];
  }
  if (round >= 15) {
    const eliteStar: StarRank = round >= 25 ? 4 : 3;
    return [
      { uid: `pve_${round}_s`, defId: 'creep_sovereign', star: eliteStar, items: ['phoenix_heart', 'warden_banner'], itemStars: [2, 2], boardPos: { row: 0, col: 2 }, benchSlot: null },
      { uid: `pve_${round}_d`, defId: 'creep_dragon', star: 2, items: ['rabadon'], boardPos: { row: 0, col: 4 }, benchSlot: null },
      { uid: `pve_${round}_g1`, defId: 'creep_golem', star: 2, items: ['aegis'], boardPos: { row: 1, col: 1 }, benchSlot: null },
      { uid: `pve_${round}_g2`, defId: 'creep_golem', star: 2, items: ['titan_plate'], boardPos: { row: 1, col: 4 }, benchSlot: null },
    ];
  }
  return [
    { uid: 'pve_d1', defId: 'creep_dragon', star: 2, items: ['rabadon', 'aegis'], boardPos: { row: 0, col: 2 }, benchSlot: null },
    { uid: 'pve_d2', defId: 'creep_golem', star: 1, items: [], boardPos: { row: 1, col: 1 }, benchSlot: null },
    { uid: 'pve_d3', defId: 'creep_golem', star: 1, items: [], boardPos: { row: 1, col: 4 }, benchSlot: null },
  ];
}

export const BOSS_SIEGE_NAMES: Record<number, string> = {
  1: 'Iron Vanguard Gate',
  2: 'Twin Vault Golems',
  3: 'Shadow Stalker Ambush',
  4: 'Ash Drake Brood',
  5: 'Citadel War Council',
  6: 'Obsidian Sovereign',
  7: 'Runic Vanguard Legion',
  8: 'Tempest Chrono Sanctum',
  9: 'Crimson Duelist Ring',
  10: 'Elder Wyrm Roost',
  11: 'Astral Court',
  12: 'Eternal Sovereign',
};

export function getBossSiegeWave(round: number): OwnedUnit[] {
  if (round === 1) {
    return [
      { uid: 'bs_1', defId: 'creep_goblin', star: 1, items: [], boardPos: { row: 1, col: 2 }, benchSlot: null },
      { uid: 'bs_2', defId: 'creep_goblin', star: 1, items: [], boardPos: { row: 1, col: 3 }, benchSlot: null },
    ];
  }
  if (round === 2) {
    return [
      { uid: 'bs_2a', defId: 'creep_golem', star: 1, items: ['mail'], boardPos: { row: 1, col: 2 }, benchSlot: null },
      { uid: 'bs_2b', defId: 'creep_goblin', star: 1, items: ['blade'], boardPos: { row: 1, col: 4 }, benchSlot: null },
    ];
  }
  if (round === 3) {
    return [
      { uid: 'bs_3a', defId: 'citadel_warden', star: 1, items: ['mail'], boardPos: { row: 1, col: 2 }, benchSlot: null },
      { uid: 'bs_3b', defId: 'viper_stalker', star: 1, items: [], boardPos: { row: 0, col: 4 }, benchSlot: null },
      { uid: 'bs_3c', defId: 'alley_blade', star: 1, items: [], boardPos: { row: 0, col: 1 }, benchSlot: null },
    ];
  }
  if (round === 4) {
    return [
      { uid: 'bs_4a', defId: 'creep_dragon', star: 1, items: ['phoenix_heart'], boardPos: { row: 0, col: 2 }, benchSlot: null },
      { uid: 'bs_4b', defId: 'creep_golem', star: 1, items: ['aegis'], boardPos: { row: 1, col: 1 }, benchSlot: null },
      { uid: 'bs_4c', defId: 'creep_goblin', star: 2, items: [], boardPos: { row: 1, col: 4 }, benchSlot: null },
    ];
  }
  if (round === 5) {
    return [
      { uid: 'bs_5a', defId: 'sun_titan', star: 1, items: ['warden_banner'], boardPos: { row: 1, col: 2 }, benchSlot: null },
      { uid: 'bs_5b', defId: 'sky_valkyrie', star: 2, items: ['starlight_lance'], boardPos: { row: 0, col: 4 }, benchSlot: null },
      { uid: 'bs_5c', defId: 'void_arcanist', star: 1, items: ['spell_surge'], boardPos: { row: 0, col: 1 }, benchSlot: null },
    ];
  }
  if (round === 6) {
    return [
      { uid: 'bs_6a', defId: 'creep_sovereign', star: 2, items: ['phoenix_heart', 'warden_banner'], boardPos: { row: 0, col: 2 }, benchSlot: null },
      { uid: 'bs_6b', defId: 'citadel_warden', star: 1, items: ['reaver_axe'], boardPos: { row: 1, col: 1 }, benchSlot: null },
      { uid: 'bs_6c', defId: 'sky_valkyrie', star: 2, items: ['starlight_lance'], boardPos: { row: 0, col: 4 }, benchSlot: null },
    ];
  }
  if (round <= 9) {
    const s: StarRank = round >= 8 ? 3 : 2;
    return [
      { uid: `bs_${round}_1`, defId: 'runic_sentinel', star: s, items: ['aegis', 'thorn_crown'], itemStars: [2, 2], boardPos: { row: 2, col: 2 }, benchSlot: null },
      { uid: `bs_${round}_2`, defId: 'sun_titan', star: 2, items: ['warden_banner'], itemStars: [2], boardPos: { row: 2, col: 3 }, benchSlot: null },
      { uid: `bs_${round}_3`, defId: 'chrono_scholar', star: s, items: ['spell_surge', 'rabadon'], itemStars: [2, 1], boardPos: { row: 0, col: 1 }, benchSlot: null },
      { uid: `bs_${round}_4`, defId: 'astral_valiant', star: 2, items: ['reaver_axe', 'titan_plate'], boardPos: { row: 1, col: 4 }, benchSlot: null },
      { uid: `bs_${round}_5`, defId: 'sky_valkyrie', star: s, items: ['starlight_lance'], boardPos: { row: 0, col: 4 }, benchSlot: null },
    ];
  }
  const endlessDepth = Math.max(0, round - 12);
  const bumpStar = (base: number, stepDiv: number): StarRank =>
    Math.min(MAX_UNIT_STAR, base + Math.floor(endlessDepth / stepDiv)) as StarRank;
  const bumpItemStar = (base: number): number =>
    Math.min(MAX_ITEM_STAR, base + Math.floor(endlessDepth / 3));

  const wave: OwnedUnit[] = [
    {
      uid: `bs_${round}_1`,
      defId: 'creep_sovereign',
      star: bumpStar(round >= 12 ? 4 : 3, 3),
      items: ['phoenix_heart', 'warden_banner', 'aegis', ...(endlessDepth >= 4 ? (['immortal_aegis'] as ItemId[]) : [])],
      itemStars: [bumpItemStar(3), bumpItemStar(3), bumpItemStar(2), ...(endlessDepth >= 4 ? [bumpItemStar(2)] : [])],
      boardPos: { row: 1, col: 2 },
      benchSlot: null,
    },
    {
      uid: `bs_${round}_2`,
      defId: 'astral_valiant',
      star: bumpStar(3, 3),
      items: ['reaver_axe', 'sunblade', 'titan_plate'],
      itemStars: [bumpItemStar(3), bumpItemStar(2), bumpItemStar(2)],
      boardPos: { row: 2, col: 1 },
      benchSlot: null,
    },
    {
      uid: `bs_${round}_3`,
      defId: 'sun_titan',
      star: bumpStar(3, 3),
      items: ['warden_banner', 'thorn_crown'],
      itemStars: [bumpItemStar(3), bumpItemStar(2)],
      boardPos: { row: 2, col: 4 },
      benchSlot: null,
    },
    {
      uid: `bs_${round}_4`,
      defId: 'void_arcanist',
      star: bumpStar(3, 4),
      items: ['rabadon', 'spell_surge'],
      itemStars: [bumpItemStar(2), bumpItemStar(2)],
      boardPos: { row: 0, col: 0 },
      benchSlot: null,
    },
    {
      uid: `bs_${round}_5`,
      defId: 'sky_valkyrie',
      star: bumpStar(3, 4),
      items: ['starlight_lance', 'stormbow'],
      itemStars: [bumpItemStar(3), bumpItemStar(2)],
      boardPos: { row: 0, col: 5 },
      benchSlot: null,
    },
    {
      uid: `bs_${round}_6`,
      defId: 'chrono_scholar',
      star: bumpStar(3, 4),
      items: ['spell_surge'],
      itemStars: [bumpItemStar(2)],
      boardPos: { row: 0, col: 3 },
      benchSlot: null,
    },
  ];

  // Endless reinforcements for Wave 13+ (fills up to 12 units across the enemy 3×6 half)
  if (endlessDepth > 0) {
    const reinforcements: { defId: string; row: number; col: number; items: ItemId[] }[] = [
      { defId: 'dawn_cleric', row: 0, col: 2, items: ['seraph_chalice'] },
      { defId: 'night_reaper', row: 2, col: 2, items: ['eclipse_crown', 'lifedrinker'] },
      { defId: 'runic_sentinel', row: 2, col: 3, items: ['immortal_aegis'] },
      { defId: 'sun_titan', row: 2, col: 0, items: ['titan_plate'] },
      { defId: 'void_arcanist', row: 0, col: 1, items: ['chronos_hour'] },
      { defId: 'astral_valiant', row: 2, col: 5, items: ['starlight_lance'] },
    ];
    const extraCount = Math.min(reinforcements.length, Math.ceil(endlessDepth / 2));
    for (let i = 0; i < extraCount; i++) {
      const r = reinforcements[i];
      wave.push({
        uid: `bs_${round}_ext_${i}`,
        defId: r.defId,
        star: bumpStar(3, 3),
        items: r.items,
        itemStars: r.items.map(() => bumpItemStar(2)),
        boardPos: { row: r.row, col: r.col },
        benchSlot: null,
      });
    }
  }

  return wave;
}

export const RIVAL_NAMES = [
  'Lady Vesper',
  'Marshal Torin',
  'Sable Mire',
  'Warden Kael',
  'Duchess Orla',
  'Captain Bram',
  'Magister Nyx',
];

export interface AuthoritativeUnitStats {
  baseHp: number;
  baseAd: number;
  baseArmor: number;
  gearHp: number;
  gearAd: number;
  gearArmor: number;
  gearAs: number;
  gearSp: number;
  gearCrit: number;
  gearLifesteal: number;
  gearThorns: number;
  gearStartMana: number;
  gearDodge: number;
  maxHp: number;
  ad: number;
  as: number;
  armor: number;
  mr: number;
  sp: number;
  critChance: number;
  lifesteal: number;
  thorns: number;
  startMana: number;
  shield: number;
  dodgeChance: number;
}

export function getStarMultipliers(star: StarRank): { hpMult: number; adMult: number } {
  if (star === 2) return { hpMult: 1.8, adMult: 1.55 };
  if (star === 3) return { hpMult: 3.2, adMult: 2.35 };
  if (star === 4) return { hpMult: 5.2, adMult: 3.45 };
  if (star === 5) return { hpMult: 8.2, adMult: 5.1 };
  return { hpMult: 1, adMult: 1 };
}

export function computeAuthoritativeUnitStats(
  defId: string,
  star: StarRank,
  items: ItemId[],
  traitCounts?: Record<TraitId, number>,
  augments: string[] = [],
  itemStars?: number[]
): AuthoritativeUnitStats {
  const def = CHAMP_BY_ID[defId];
  if (!def) {
    return {
      baseHp: 0,
      baseAd: 0,
      baseArmor: 0,
      gearHp: 0,
      gearAd: 0,
      gearArmor: 0,
      gearAs: 0,
      gearSp: 0,
      gearCrit: 0,
      gearLifesteal: 0,
      gearThorns: 0,
      gearStartMana: 0,
      gearDodge: 0,
      maxHp: 0,
      ad: 0,
      as: 0,
      armor: 0,
      mr: 0,
      sp: 1,
      critChance: 0.12,
      lifesteal: 0,
      thorns: 0,
      startMana: 0,
      shield: 0,
      dodgeChance: 0,
    };
  }

  const { hpMult, adMult } = getStarMultipliers(star);
  const baseHp = Math.round(def.maxHp * hpMult);
  const baseAd = Math.round(def.ad * adMult);
  const baseArmor = def.armor;

  let gearHp = 0;
  let gearAd = 0;
  let gearArmor = 0;
  let gearAs = 0;
  let gearSp = 0;
  let gearCrit = 0;
  let gearLifesteal = 0;
  let gearThorns = 0;
  let gearStartMana = 0;
  let gearDodge = 0;

  for (let idx = 0; idx < items.length; idx++) {
    const itemId = items[idx];
    const item = ITEMS[itemId];
    if (!item) continue;
    const mult = getItemStarMultiplier(itemStars?.[idx] ?? 1);
    gearHp += Math.round((item.stats.hp ?? 0) * mult);
    gearAd += Math.round((item.stats.ad ?? 0) * mult);
    gearArmor += Math.round((item.stats.armor ?? 0) * mult);
    gearAs += (item.stats.as ?? 0) * mult;
    gearSp += (item.stats.sp ?? 0) * mult;
    gearCrit += (item.stats.crit ?? 0) * (1 + (mult - 1) * 0.45);
    gearLifesteal += (item.stats.lifesteal ?? 0) * (1 + (mult - 1) * 0.35);
    gearThorns += Math.round((item.stats.thorns ?? 0) * mult);
    gearStartMana += Math.round((item.stats.startMana ?? 0) * (1 + (mult - 1) * 0.4));
    if (itemId === 'phantom_mail') gearDodge += 0.14;
    if (itemId === 'stormbow') gearDodge += 0.08;
    if (itemId === 'zephyr_edge') gearDodge += 0.07;
  }

  let maxHp = baseHp + gearHp;
  let ad = baseAd + gearAd;
  let armor = baseArmor + gearArmor;
  let mr = def.mr;
  let as = def.as + def.as * gearAs;
  let sp = 1 + gearSp;
  let critChance = 0.12 + gearCrit;
  let lifesteal = gearLifesteal;
  let thorns = gearThorns;
  let startMana = def.startMana + gearStartMana;
  let shield = 0;
  let dodgeChance = (def.traits.includes('shadow') ? 0.08 : 0) + gearDodge;

  if (traitCounts) {
    const vTier = getTraitTierIndex('vanguard', traitCounts.vanguard);
    if (vTier === 0 && def.traits.includes('vanguard')) {
      armor += 28;
      shield += 140;
    } else if (vTier === 1 && def.traits.includes('vanguard')) {
      armor += 65;
      shield += 320;
    } else if (vTier >= 2 && def.traits.includes('vanguard')) {
      armor += 120;
      shield += 650;
    }

    const rTier = getTraitTierIndex('ranger', traitCounts.ranger);
    if (rTier === 0 && def.traits.includes('ranger')) as *= 1.3;
    else if (rTier === 1 && def.traits.includes('ranger')) as *= 1.7;
    else if (rTier >= 2 && def.traits.includes('ranger')) {
      as *= 2.25;
      critChance += 0.25;
    }

    const aTier = getTraitTierIndex('arcanist', traitCounts.arcanist);
    if (aTier === 0 && def.traits.includes('arcanist')) {
      sp += 0.3;
      startMana += 15;
    } else if (aTier === 1 && def.traits.includes('arcanist')) {
      sp += 0.75;
      startMana += 35;
    } else if (aTier >= 2 && def.traits.includes('arcanist')) {
      sp += 1.4;
      startMana += 60;
    }

    const bTier = getTraitTierIndex('brawler', traitCounts.brawler);
    if (bTier === 0 && def.traits.includes('brawler')) maxHp += 240;
    else if (bTier === 1 && def.traits.includes('brawler')) maxHp += 580;
    else if (bTier >= 2 && def.traits.includes('brawler')) {
      maxHp += 1150;
      ad += 45;
    }

    const shTier = getTraitTierIndex('shadow', traitCounts.shadow);
    if (shTier === 0 && def.traits.includes('shadow')) {
      critChance += 0.25;
      dodgeChance += 0.06;
    } else if (shTier === 1 && def.traits.includes('shadow')) {
      critChance += 0.5;
      dodgeChance += 0.12;
    } else if (shTier >= 2 && def.traits.includes('shadow')) {
      critChance += 0.75;
      dodgeChance += 0.22;
      ad += 35;
    }

    const wTier = getTraitTierIndex('wild', traitCounts.wild);
    if (wTier === 0 && def.traits.includes('wild')) ad += 18;
    else if (wTier === 1 && def.traits.includes('wild')) ad += 40;
    else if (wTier >= 2 && def.traits.includes('wild')) ad += 85;

    const gTier = getTraitTierIndex('guardian', traitCounts.guardian);
    if (gTier === 0) {
      mr += 22;
      shield += 160;
    } else if (gTier >= 1) {
      mr += 50;
      shield += 380;
    }

    const dTier = getTraitTierIndex('duelist', traitCounts.duelist);
    if (dTier === 0 && def.traits.includes('duelist')) {
      as *= 1.2;
      lifesteal += 0.14;
    } else if (dTier >= 1 && def.traits.includes('duelist')) {
      as *= 1.45;
      lifesteal += 0.28;
    }

    const tTier = getTraitTierIndex('titan', traitCounts.titan);
    if (tTier === 0 && def.traits.includes('titan')) {
      maxHp += 220;
      thorns += 16;
    } else if (tTier >= 1 && def.traits.includes('titan')) {
      maxHp += 540;
      thorns += 36;
    }

    const mTier = getTraitTierIndex('mystic', traitCounts.mystic);
    if (mTier === 0) {
      startMana += 20;
      sp += 0.18;
    } else if (mTier >= 1) {
      startMana += 45;
      sp += 0.45;
    }

    const mdTier = getTraitTierIndex('mender', traitCounts.mender);
    if (mdTier >= 1) {
      shield += 140;
    }

    const activeTraitCount = (Object.keys(traitCounts) as TraitId[]).filter(
      (k) => getTraitTierIndex(k, traitCounts[k]) >= 0
    ).length;
    if (activeTraitCount >= 3) {
      maxHp += 100 + (activeTraitCount >= 5 ? 160 : 0);
      sp += 0.1 + (activeTraitCount >= 5 ? 0.15 : 0);
      critChance += 0.08 + (activeTraitCount >= 5 ? 0.08 : 0);
    }
  }

  if (augments.includes('blood_oath')) {
    critChance += 0.12;
    maxHp += 140;
  }
  if (augments.includes('arcana_well')) {
    startMana += 22;
  }
  if (augments.includes('iron_bastion')) {
    armor += 32;
    shield += 180;
  }
  if (augments.includes('shadow_cloak')) {
    dodgeChance += 0.12;
    critChance += 0.14;
  }
  if (augments.includes('vampiric_pact')) {
    lifesteal += 0.18;
    critChance += 0.15;
  }
  if (augments.includes('thunder_tempo')) {
    as *= 1.32;
    startMana += 15;
  }
  if (augments.includes('synergy_heart')) {
    maxHp += 240;
    ad += 24;
    sp += 0.25;
    startMana += 20;
  }
  if (augments.includes('immortal_fountain')) {
    maxHp += 260;
    lifesteal += 0.16;
  }
  if (augments.includes('titans_apotheosis')) {
    maxHp += 420;
    ad += 45;
    sp += 0.45;
  }

  return {
    baseHp,
    baseAd,
    baseArmor,
    gearHp,
    gearAd,
    gearArmor,
    gearAs,
    gearSp,
    gearCrit,
    gearLifesteal,
    gearThorns,
    gearStartMana,
    gearDodge,
    maxHp,
    ad,
    as: Number(Math.min(3.5, as).toFixed(2)),
    armor,
    mr,
    sp,
    critChance: Math.min(0.95, critChance),
    lifesteal: Math.min(0.75, lifesteal),
    thorns,
    startMana,
    shield,
    dodgeChance: Math.min(0.55, dodgeChance),
  };
}

export function getHpFortifyCost(hpUpgrades = 0): number {
  return Math.min(15, 5 + Math.max(0, Math.floor(hpUpgrades / 2)) * 2);
}

export const LADDER_TIER_TITLES = [
  'Frontier Brackets',
  'Ascended Trials',
  'Sovereign Crucible',
  'Astral Pantheon',
  'Eternal Apex',
];

export function getLadderTierInfo(round: number): {
  tier: number;
  runInTier: number;
  tierTitle: string;
  isTierBoss: boolean;
} {
  const safeRound = Math.max(1, round);
  const tier = Math.floor((safeRound - 1) / 10) + 1;
  const runInTier = ((safeRound - 1) % 10) + 1;
  const tierTitle = LADDER_TIER_TITLES[Math.min(LADDER_TIER_TITLES.length - 1, tier - 1)];
  return {
    tier,
    runInTier,
    tierTitle,
    isTierBoss: runInTier === 10,
  };
}

export interface AiRoundBudget {
  teamSize: number;
  maxCost: number;
  star2Chance: number;
  star3Chance: number;
  itemBudget: number;
}

/** Fair, transparent AI recruitment & item budget matching normal player leveling pace */
export function getAiRoundBudget(round: number): AiRoundBudget {
  const teamSize =
    round <= 12
      ? Math.min(6, Math.max(2, Math.floor((round + 1) / 2) + 1))
      : Math.min(12, 6 + Math.floor((round - 11) / 2));
  const maxCost = round <= 2 ? 1 : round <= 4 ? 2 : round <= 7 ? 3 : 4;
  const star2Chance = round <= 4 ? 0 : round <= 7 ? 0.12 : round <= 11 ? 0.24 : 0.36;
  const star3Chance = round >= 14 ? Math.min(0.25, 0.06 + (round - 14) * 0.02) : 0;
  const itemBudget =
    round >= 24 ? 5 : round >= 18 ? 4 : round >= 13 ? 3 : round >= 9 ? 2 : round >= 6 ? 1 : 0;
  return { teamSize, maxCost, star2Chance, star3Chance, itemBudget };
}

export function generateAiArmy(round: number, seedIdx: number): OwnedUnit[] {
  const budget = getAiRoundBudget(round);
  const frontPool = CHAMPIONS.filter((c) => c.range === 1 && c.cost <= budget.maxCost);
  const backPool = CHAMPIONS.filter((c) => c.range > 1 && c.cost <= budget.maxCost);

  const usedPositions = new Set<string>();
  const units: OwnedUnit[] = [];

  for (let i = 0; i < budget.teamSize; i++) {
    const isFront = i < Math.ceil(budget.teamSize / 2);
    const pool = isFront && frontPool.length ? frontPool : backPool.length ? backPool : frontPool;
    const def = pool[(seedIdx * 7 + i * 3 + round * 5) % pool.length];

    let row = isFront ? 2 : 0;
    let col = (i + seedIdx) % BOARD_SIZE;
    let guard = 0;
    while (usedPositions.has(`${row},${col}`) && guard < 24) {
      col = (col + 1) % BOARD_SIZE;
      if (guard >= 6 && guard < 12) row = isFront ? 1 : 0;
      else if (guard >= 12) row = (row + 1) % 3;
      guard++;
    }
    usedPositions.add(`${row},${col}`);

    const roll = Math.random();
    const star: StarRank =
      round >= 30 && roll < 0.05
        ? 5
        : round >= 20 && roll < 0.08
        ? 4
        : roll < budget.star3Chance
        ? 3
        : roll < budget.star3Chance + budget.star2Chance
        ? 2
        : 1;

    const items: ItemId[] = [];
    const itemStars: number[] = [];
    if (i < budget.itemBudget) {
      items.push(CRAFTED_ITEMS[(seedIdx + round + i * 3) % CRAFTED_ITEMS.length]);
      itemStars.push(round >= 25 ? 3 : round >= 16 ? 2 : 1);
      if (round >= 20 && i < 2) {
        items.push(RELIC_ITEMS[(seedIdx + round + i) % RELIC_ITEMS.length]);
        itemStars.push(round >= 26 ? 3 : 2);
      }
    }

    units.push({
      uid: `ai_${seedIdx}_${round}_${i}`,
      defId: def.id,
      star,
      items,
      itemStars: itemStars.length > 0 ? itemStars : undefined,
      boardPos: { row, col },
      benchSlot: null,
    });
  }
  return units;
}
