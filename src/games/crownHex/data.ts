import { AugmentDef, ChampionDef, ItemDef, ItemId, OwnedUnit, TraitDef, TraitId } from './types';

export const BOARD_SIZE = 6; // 6x6 grid (enemy: rows 0..2, player: rows 3..5)
export const BENCH_SIZE = 8;

export const TRAITS: Record<TraitId, TraitDef> = {
  vanguard: {
    id: 'vanguard',
    name: 'Vanguard',
    color: '#6C9CE6',
    thresholds: [2, 4],
    summary: 'Bonus armor and a starting battle shield.',
    bonuses: ['(2) +28 Armor, +140 Shield', '(4) +65 Armor, +320 Shield'],
  },
  ranger: {
    id: 'ranger',
    name: 'Ranger',
    color: '#54C28E',
    thresholds: [2, 4],
    summary: 'Faster attack speed across the squad.',
    bonuses: ['(2) +30% Attack Speed', '(4) +70% Attack Speed'],
  },
  arcanist: {
    id: 'arcanist',
    name: 'Arcanist',
    color: '#A882F5',
    thresholds: [2, 4],
    summary: 'Amplifies ability power and starting mana.',
    bonuses: ['(2) +30% Spell Power, +15 Mana', '(4) +75% Spell Power, +35 Mana'],
  },
  brawler: {
    id: 'brawler',
    name: 'Brawler',
    color: '#E59457',
    thresholds: [2, 4],
    summary: 'Massive maximum health bonus.',
    bonuses: ['(2) +240 Max HP', '(4) +580 Max HP'],
  },
  shadow: {
    id: 'shadow',
    name: 'Shadow',
    color: '#E06C75',
    thresholds: [2, 3],
    summary: 'Leaps to the backline at battle start (+8% innate Evade) and crits hard.',
    bonuses: ['(2) +25% Crit · +6% Evade', '(3) +50% Crit · +12% Evade'],
  },
  wild: {
    id: 'wild',
    name: 'Wild',
    color: '#C7C95B',
    thresholds: [2, 3],
    summary: 'Regenerates HP every 2 seconds and gains AD.',
    bonuses: ['(2) +18 AD, +35 HP/2s', '(3) +40 AD, +85 HP/2s'],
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
};

export const COMPONENT_ITEMS: ItemId[] = ['blade', 'mail', 'rod', 'bow'];
export const RELIC_ITEMS: ItemId[] = ['starlight_lance', 'reaver_axe', 'warden_banner', 'phoenix_heart'];
export const CRAFTED_ITEMS: ItemId[] = (Object.keys(ITEMS) as ItemId[]).filter((id) => !ITEMS[id].isComponent);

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
    traits: ['vanguard', 'brawler'],
    maxHp: 640,
    ad: 44,
    as: 0.65,
    range: 1,
    armor: 36,
    mr: 25,
    maxMana: 65,
    startMana: 20,
    abilityName: 'Bulwark',
    abilityDesc: 'Gains a sturdy shield (220/360/620) and taunts nearby foes.',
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
    abilityDesc: 'Fires two piercing arrows at the target for 165% AD each.',
    accent: '#54C28E',
  },
  {
    id: 'ember_initiate',
    name: 'Ember Adept',
    cost: 1,
    traits: ['arcanist'],
    maxHp: 470,
    ad: 40,
    as: 0.7,
    range: 3,
    armor: 18,
    mr: 24,
    maxMana: 55,
    startMana: 20,
    abilityName: 'Cinder Bolt',
    abilityDesc: 'Blasts target with flame for 170/280/480 magic damage.',
    accent: '#E07A5F',
  },
  {
    id: 'alley_blade',
    name: 'Alley Blade',
    cost: 1,
    traits: ['shadow'],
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
  // 2-cost
  {
    id: 'stone_bruiser',
    name: 'Stone Bruiser',
    cost: 2,
    traits: ['brawler', 'vanguard'],
    maxHp: 780,
    ad: 54,
    as: 0.62,
    range: 1,
    armor: 38,
    mr: 28,
    maxMana: 75,
    startMana: 25,
    abilityName: 'Seismic Slam',
    abilityDesc: 'Slams the ground dealing 145/240/430 AoE damage and stunning 1.2s.',
    accent: '#E59457',
  },
  {
    id: 'thorn_druid',
    name: 'Thorn Druid',
    cost: 2,
    traits: ['wild', 'arcanist'],
    maxHp: 560,
    ad: 46,
    as: 0.72,
    range: 3,
    armor: 22,
    mr: 30,
    maxMana: 65,
    startMana: 20,
    abilityName: 'Verdant Pulse',
    abilityDesc: 'Heals the 2 lowest-HP allies for 190/320/560 HP.',
    accent: '#34A87F',
  },
  {
    id: 'gale_marksman',
    name: 'Gale Ranger',
    cost: 2,
    traits: ['ranger'],
    maxHp: 520,
    ad: 62,
    as: 0.86,
    range: 4,
    armor: 20,
    mr: 20,
    maxMana: 70,
    startMana: 15,
    abilityName: 'Wind Flurry',
    abilityDesc: 'Grants +65% Attack Speed for 4s and fires a rapid volley.',
    accent: '#5FC4B0',
  },
  {
    id: 'viper_stalker',
    name: 'Viper Stalker',
    cost: 2,
    traits: ['shadow', 'ranger'],
    maxHp: 540,
    ad: 66,
    as: 0.88,
    range: 2,
    armor: 22,
    mr: 22,
    maxMana: 60,
    startMana: 15,
    abilityName: 'Venom Fang',
    abilityDesc: 'Deals 210/340/590 true-edged strike damage to target.',
    accent: '#9FD973',
  },
  // 3-cost
  {
    id: 'bastion_paladin',
    name: 'Bastion Knight',
    cost: 3,
    traits: ['vanguard'],
    maxHp: 900,
    ad: 64,
    as: 0.68,
    range: 1,
    armor: 46,
    mr: 36,
    maxMana: 80,
    startMana: 30,
    abilityName: 'Aegis Ward',
    abilityDesc: 'Shields self & nearest ally for 290/480/840 and cleaves foes.',
    accent: '#F0BC5A',
  },
  {
    id: 'frost_mage',
    name: 'Frost Mage',
    cost: 3,
    traits: ['arcanist'],
    maxHp: 610,
    ad: 50,
    as: 0.72,
    range: 4,
    armor: 22,
    mr: 32,
    maxMana: 70,
    startMana: 25,
    abilityName: 'Glacial Nova',
    abilityDesc: 'Deals 210/350/610 AoE magic damage and stuns enemies 1.4s.',
    accent: '#82B9F5',
  },
  {
    id: 'timber_colossus',
    name: 'Oak Colossus',
    cost: 3,
    traits: ['brawler', 'wild'],
    maxHp: 980,
    ad: 68,
    as: 0.62,
    range: 1,
    armor: 40,
    mr: 35,
    maxMana: 85,
    startMana: 30,
    abilityName: 'Bark Surge',
    abilityDesc: 'Restores 260/440/760 HP and deals 160/260/460 AoE smash.',
    accent: '#5DB582',
  },
  {
    id: 'storm_caller',
    name: 'Storm Caller',
    cost: 3,
    traits: ['arcanist', 'ranger'],
    maxHp: 600,
    ad: 58,
    as: 0.8,
    range: 4,
    armor: 22,
    mr: 28,
    maxMana: 65,
    startMana: 20,
    abilityName: 'Chain Lightning',
    abilityDesc: 'Arcs lightning across up to 3 enemies for 195/320/560 damage.',
    accent: '#F0C95A',
  },
  // 4-cost
  {
    id: 'night_reaper',
    name: 'Night Reaper',
    cost: 4,
    traits: ['shadow', 'brawler'],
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
    traits: ['vanguard', 'brawler'],
    maxHp: 1120,
    ad: 78,
    as: 0.72,
    range: 1,
    armor: 52,
    mr: 42,
    maxMana: 85,
    startMana: 30,
    abilityName: 'Solar Flare',
    abilityDesc: 'Radiates 260/430/760 AoE damage and shields self for 380.',
    accent: '#F5BA42',
  },
  {
    id: 'void_arcanist',
    name: 'Void Arcanist',
    cost: 4,
    traits: ['arcanist', 'shadow'],
    maxHp: 690,
    ad: 64,
    as: 0.78,
    range: 4,
    armor: 26,
    mr: 36,
    maxMana: 75,
    startMana: 35,
    abilityName: 'Rift Meteor',
    abilityDesc: 'Calls a meteor striking target + neighbors for 340/560/980 magic.',
    accent: '#9B7BF0',
  },
  {
    id: 'fenrir_alpha',
    name: 'Alpha Wolf',
    cost: 4,
    traits: ['wild', 'ranger'],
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
    id: 'citadel_warden',
    name: 'Citadel Warden',
    cost: 3,
    traits: ['vanguard', 'shadow'],
    maxHp: 880,
    ad: 74,
    as: 0.78,
    range: 1,
    armor: 44,
    mr: 32,
    maxMana: 70,
    startMana: 25,
    abilityName: 'Iron Judgment',
    abilityDesc: 'Strikes for 230% AD, stuns 1.2s, and raises a 260/420/740 shield.',
    accent: '#F5B742',
  },
  {
    id: 'sky_valkyrie',
    name: 'Sky Valkyrie',
    cost: 4,
    traits: ['ranger', 'arcanist'],
    maxHp: 740,
    ad: 82,
    as: 0.92,
    range: 4,
    armor: 28,
    mr: 34,
    maxMana: 70,
    startMana: 30,
    abilityName: 'Starfall Volley',
    abilityDesc: 'Calls radiant bolts onto 3 enemies for 240/390/690 and grants haste.',
    accent: '#7CE8FF',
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
    id: 'golden_vault',
    name: 'Golden Vault',
    description: 'Gain 16 gold immediately to accelerate your economy.',
    tier: 'gold',
  },
  {
    id: 'free_refresh',
    name: 'Merchant Charter',
    description: 'Gain 5 free shop rerolls and +4 gold.',
    tier: 'silver',
  },
  {
    id: 'forged_anvil',
    name: 'Forged Anvil',
    description: 'Receive 2 random base item components right now.',
    tier: 'gold',
  },
  {
    id: 'field_medic',
    name: 'Field Infirmary',
    description: 'Restore +18 Commander Health immediately (up to 100).',
    tier: 'silver',
  },
  {
    id: 'master_artifact',
    name: 'Relic Chest',
    description: 'Receive 1 completed forged Artifact item.',
    tier: 'gold',
  },
  {
    id: 'expedited_xp',
    name: 'War College',
    description: 'Gain +12 XP toward your next Commander Level.',
    tier: 'silver',
  },
  {
    id: 'blood_oath',
    name: 'Vanguard Drills',
    description: 'Gain +10% bonus Crit Chance and +120 starting HP for all units.',
    tier: 'silver',
  },
  {
    id: 'arcana_well',
    name: 'Arcane Well',
    description: 'All allies start combat with +20 bonus Mana.',
    tier: 'silver',
  },
];

export const XP_TO_NEXT_LEVEL: Record<number, number> = {
  1: 2,
  2: 4,
  3: 6,
  4: 8,
  5: 12,
  6: 18,
  7: 26,
  8: 36,
  9: 48,
  10: 999,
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
  8: [12, 22, 34, 32],
  9: [8, 18, 34, 40],
  10: [5, 15, 30, 50],
};

export interface ShopAssistOptions {
  pairDefIds?: string[];
  dryRolls?: number;
}

export function rollShop(level: number, count = 5, shopAssist?: ShopAssistOptions): string[] {
  const odds = SHOP_ODDS[Math.min(10, Math.max(1, level))] || SHOP_ODDS[1];
  const byCost: Record<number, ChampionDef[]> = {
    1: CHAMPIONS.filter((c) => c.cost === 1),
    2: CHAMPIONS.filter((c) => c.cost === 2),
    3: CHAMPIONS.filter((c) => c.cost === 3),
    4: CHAMPIONS.filter((c) => c.cost === 4),
  };

  const results: string[] = [];
  for (let i = 0; i < count; i++) {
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

  // Bad-luck streak protection: after 3 consecutive dry rolls, guarantee 1 eligible owned pair copy
  if ((shopAssist?.dryRolls ?? 0) >= 3 && (shopAssist?.pairDefIds?.length ?? 0) > 0 && count > 0) {
    const eligiblePairs = shopAssist!.pairDefIds!.filter((id) => {
      const def = CHAMP_BY_ID[id];
      return def && !def.isCreep && odds[def.cost - 1] > 0;
    });
    if (eligiblePairs.length > 0 && !results.some((id) => eligiblePairs.includes(id))) {
      results[0] = eligiblePairs[Math.floor(Math.random() * eligiblePairs.length)];
    }
  }

  return results;
}

export function getSellValue(defId: string, star: 1 | 2 | 3): number {
  const cost = CHAMP_BY_ID[defId]?.cost ?? 1;
  if (star === 1) return cost;
  if (star === 2) return Math.max(2, cost * 3 - 1);
  return Math.max(5, cost * 9 - 2);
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
  return active; // -1 inactive, 0 bronze, 1 gold
}

export function getUnitDamageValue(cost: number, star: 1 | 2 | 3): number {
  if (star === 1) return 1;
  if (star === 2) return cost >= 4 ? 3 : 2;
  return cost >= 3 ? 4 : 3;
}

export function getStageBaseDamage(round: number): number {
  if (round <= 2) return 1;
  if (round <= 4) return 2;
  if (round <= 6) return 3;
  if (round <= 9) return 4;
  return 5;
}

export function isPvERound(round: number): boolean {
  return round === 1 || round === 5 || round === 10;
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
  return [
    { uid: 'bs_6a', defId: 'creep_sovereign', star: 2, items: ['phoenix_heart', 'warden_banner'], boardPos: { row: 0, col: 2 }, benchSlot: null },
    { uid: 'bs_6b', defId: 'citadel_warden', star: 1, items: ['reaver_axe'], boardPos: { row: 1, col: 1 }, benchSlot: null },
    { uid: 'bs_6c', defId: 'sky_valkyrie', star: 2, items: ['starlight_lance'], boardPos: { row: 0, col: 4 }, benchSlot: null },
  ];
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

export function getStarMultipliers(star: 1 | 2 | 3): { hpMult: number; adMult: number } {
  if (star === 2) return { hpMult: 1.8, adMult: 1.55 };
  if (star === 3) return { hpMult: 3.2, adMult: 2.35 };
  return { hpMult: 1, adMult: 1 };
}

export function computeAuthoritativeUnitStats(
  defId: string,
  star: 1 | 2 | 3,
  items: ItemId[],
  traitCounts?: Record<TraitId, number>,
  augments: string[] = []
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

  for (const itemId of items) {
    const item = ITEMS[itemId];
    if (!item) continue;
    gearHp += item.stats.hp ?? 0;
    gearAd += item.stats.ad ?? 0;
    gearArmor += item.stats.armor ?? 0;
    gearAs += item.stats.as ?? 0;
    gearSp += item.stats.sp ?? 0;
    gearCrit += item.stats.crit ?? 0;
    gearLifesteal += item.stats.lifesteal ?? 0;
    gearThorns += item.stats.thorns ?? 0;
    gearStartMana += item.stats.startMana ?? 0;
    if (itemId === 'phantom_mail') gearDodge += 0.14;
    if (itemId === 'stormbow') gearDodge += 0.08;
    if (itemId === 'zephyr_edge') gearDodge += 0.07;
  }

  let maxHp = baseHp + gearHp;
  let ad = baseAd + gearAd;
  let armor = baseArmor + gearArmor;
  const mr = def.mr;
  let as = def.as + def.as * gearAs;
  let sp = 1 + gearSp;
  let critChance = 0.12 + gearCrit;
  const lifesteal = gearLifesteal;
  const thorns = gearThorns;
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
    }

    const rTier = getTraitTierIndex('ranger', traitCounts.ranger);
    if (rTier === 0 && def.traits.includes('ranger')) as *= 1.3;
    else if (rTier === 1 && def.traits.includes('ranger')) as *= 1.7;

    const aTier = getTraitTierIndex('arcanist', traitCounts.arcanist);
    if (aTier === 0 && def.traits.includes('arcanist')) {
      sp += 0.3;
      startMana += 15;
    } else if (aTier === 1 && def.traits.includes('arcanist')) {
      sp += 0.75;
      startMana += 35;
    }

    const bTier = getTraitTierIndex('brawler', traitCounts.brawler);
    if (bTier === 0 && def.traits.includes('brawler')) maxHp += 240;
    else if (bTier === 1 && def.traits.includes('brawler')) maxHp += 580;

    const shTier = getTraitTierIndex('shadow', traitCounts.shadow);
    if (shTier === 0 && def.traits.includes('shadow')) {
      critChance += 0.25;
      dodgeChance += 0.06;
    } else if (shTier === 1 && def.traits.includes('shadow')) {
      critChance += 0.5;
      dodgeChance += 0.12;
    }

    const wTier = getTraitTierIndex('wild', traitCounts.wild);
    if (wTier === 0 && def.traits.includes('wild')) ad += 18;
    else if (wTier === 1 && def.traits.includes('wild')) ad += 40;

    const activeTraitCount = (Object.keys(traitCounts) as TraitId[]).filter(
      (k) => getTraitTierIndex(k, traitCounts[k]) >= 0
    ).length;
    if (activeTraitCount >= 3) {
      maxHp += 100;
      sp += 0.1;
      critChance += 0.08;
    }
  }

  if (augments.includes('blood_oath')) {
    critChance += 0.1;
    maxHp += 120;
  }
  if (augments.includes('arcana_well')) {
    startMana += 20;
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
    as: Number(Math.min(2.6, as).toFixed(2)),
    armor,
    mr,
    sp,
    critChance: Math.min(0.9, critChance),
    lifesteal,
    thorns,
    startMana,
    shield,
    dodgeChance: Math.min(0.4, dodgeChance),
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
  const teamSize = Math.min(6, Math.max(2, Math.floor((round + 1) / 2) + 1));
  const maxCost = round <= 2 ? 1 : round <= 4 ? 2 : round <= 7 ? 3 : 4;
  const star2Chance = round <= 4 ? 0 : round <= 6 ? 0.12 : round <= 9 ? 0.28 : 0.45;
  const star3Chance = round >= 12 ? 0.08 : 0;
  const itemBudget = round >= 10 ? 2 : round >= 6 ? 1 : 0;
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
    while (usedPositions.has(`${row},${col}`) && guard < 20) {
      col = (col + 1) % BOARD_SIZE;
      if (guard > 6) row = isFront ? 1 : 0;
      guard++;
    }
    usedPositions.add(`${row},${col}`);

    const roll = Math.random();
    const star: 1 | 2 | 3 = roll < budget.star3Chance ? 3 : roll < budget.star3Chance + budget.star2Chance ? 2 : 1;

    const items: ItemId[] = [];
    if (i < budget.itemBudget) {
      items.push(CRAFTED_ITEMS[(seedIdx + round + i * 3) % CRAFTED_ITEMS.length]);
    }

    units.push({
      uid: `ai_${seedIdx}_${round}_${i}`,
      defId: def.id,
      star,
      items,
      boardPos: { row, col },
      benchSlot: null,
    });
  }
  return units;
}
