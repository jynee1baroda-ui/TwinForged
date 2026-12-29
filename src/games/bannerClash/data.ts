import { BcFoodDef, BcFoodId, BcPackId, BcShopSlot, BcTeamUnit, BcUnitDef } from './types';

let bcUid = 0;
export const nextBcUid = () => `bc_${++bcUid}_${Math.random().toString(36).slice(2, 6)}`;

export const BC_UNITS: BcUnitDef[] = [
  // Tier 1 (Turn 1+)
  {
    id: 'bc_beetle',
    name: 'Iron Beetle',
    tier: 1,
    pack: 'both',
    atk: 2,
    hp: 3,
    trigger: 'Faint',
    abilityDesc: 'Give a random surviving ally +2/+1 (×Level).',
    accent: '#54C28E',
  },
  {
    id: 'bc_mouse',
    name: 'Field Mouse',
    tier: 1,
    pack: 'woodland',
    atk: 2,
    hp: 2,
    trigger: 'Sell',
    abilityDesc: 'Gain +1 bonus gold (×Level) when sold.',
    accent: '#B0AAA1',
  },
  {
    id: 'bc_cricket',
    name: 'Field Cricket',
    tier: 1,
    pack: 'both',
    atk: 1,
    hp: 2,
    trigger: 'Faint',
    abilityDesc: 'Summon a 1/1 (×Level) Honey Bee in its place.',
    accent: '#85C968',
  },
  {
    id: 'bc_fox',
    name: 'Scout Fox',
    tier: 1,
    pack: 'ironhaven',
    atk: 3,
    hp: 2,
    trigger: 'Buy',
    abilityDesc: 'Give the nearest ally ahead +1/+1 (×Level).',
    accent: '#E07A44',
  },

  // Tier 2 (Turn 3+)
  {
    id: 'bc_hedgehog',
    name: 'Spike Hog',
    tier: 2,
    pack: 'both',
    atk: 3,
    hp: 3,
    trigger: 'Faint',
    abilityDesc: 'Deal 2 damage (×Level) to ALL units on the bridge.',
    accent: '#B58969',
  },
  {
    id: 'bc_owl',
    name: 'Dusk Owl',
    tier: 2,
    pack: 'woodland',
    atk: 3,
    hp: 3,
    trigger: 'Start of Battle',
    abilityDesc: 'Snipe 1 random enemy for 3 damage (×Level).',
    accent: '#E5B45B',
  },
  {
    id: 'bc_turtle',
    name: 'Moss Turtle',
    tier: 2,
    pack: 'woodland',
    atk: 2,
    hp: 5,
    trigger: 'Faint',
    abilityDesc: 'Give the friend behind Garlic Armor (-2 dmg taken).',
    accent: '#4FB08B',
  },
  {
    id: 'bc_ram',
    name: 'Stone Ram',
    tier: 2,
    pack: 'ironhaven',
    atk: 3,
    hp: 4,
    trigger: 'Hurt',
    abilityDesc: 'Gain +1 Attack (×Level) whenever taking damage.',
    accent: '#8E99AD',
  },

  // Tier 3 (Turn 5+)
  {
    id: 'bc_badger',
    name: 'Badger Guard',
    tier: 3,
    pack: 'both',
    atk: 5,
    hp: 5,
    trigger: 'Hurt',
    abilityDesc: 'Give the friend behind +2/+2 (×Level) when hurt.',
    accent: '#CBD5E1',
  },
  {
    id: 'bc_stag',
    name: 'Stag Warden',
    tier: 3,
    pack: 'woodland',
    atk: 4,
    hp: 6,
    trigger: 'End of Turn',
    abilityDesc: 'Permanently grant the frontline ally +1/+2 (×Level).',
    accent: '#D4A35F',
  },
  {
    id: 'bc_knight',
    name: 'Bridge Knight',
    tier: 3,
    pack: 'ironhaven',
    atk: 5,
    hp: 6,
    trigger: 'Faint',
    abilityDesc: 'Summon a 3/3 (×Level) Squire with Garlic Armor.',
    accent: '#7EA2D6',
  },
  {
    id: 'bc_alchemist',
    name: 'Vial Alchemist',
    tier: 3,
    pack: 'ironhaven',
    atk: 3,
    hp: 5,
    trigger: 'Start of Battle',
    abilityDesc: 'Grant your 2 strongest allies +2 Attack (×Level).',
    accent: '#34A87F',
  },

  // Tier 4 (Turn 7+)
  {
    id: 'bc_boar',
    name: 'Tusk Boar',
    tier: 4,
    pack: 'both',
    atk: 7,
    hp: 6,
    trigger: 'Before Attack',
    abilityDesc: 'Gain +2/+2 (×Level) right before clashing.',
    accent: '#D98E7C',
  },
  {
    id: 'bc_eagle',
    name: 'Gale Eagle',
    tier: 4,
    pack: 'woodland',
    atk: 6,
    hp: 5,
    trigger: 'Start of Battle',
    abilityDesc: 'Snipe 2 enemies for 4 damage (×Level) each.',
    accent: '#82B9F5',
  },
  {
    id: 'bc_bear',
    name: 'Elder Bear',
    tier: 4,
    pack: 'ironhaven',
    atk: 6,
    hp: 9,
    trigger: 'Friend Summoned',
    abilityDesc: 'Give summoned allies +3/+3 (×Level) instantly.',
    accent: '#C98A68',
  },
  {
    id: 'bc_dragon',
    name: 'Ember Drake',
    tier: 4,
    pack: 'both',
    atk: 7,
    hp: 7,
    trigger: 'Before Attack',
    abilityDesc: 'Blast the enemy behind the target for 4 damage (×Level).',
    accent: '#E06C75',
  },
  {
    id: 'bc_paladin',
    name: 'Dawn Paladin',
    tier: 3,
    pack: 'ironhaven',
    atk: 4,
    hp: 6,
    trigger: 'Start of Battle',
    abilityDesc: 'Ward frontline with Garlic Armor at Lv1, or Iron Melon at Lv2+ (else +3/+3 ×Level).',
    accent: '#F5C451',
  },
  {
    id: 'bc_griffin',
    name: 'Storm Griffin',
    tier: 4,
    pack: 'woodland',
    atk: 7,
    hp: 5,
    trigger: 'Start of Battle',
    abilityDesc: 'Dive the strongest enemy for 5 damage (×Level).',
    accent: '#7CE8FF',
  },
];

export const BC_TOKENS: Record<string, BcUnitDef> = {
  tok_bee: {
    id: 'tok_bee',
    name: 'Honey Bee',
    tier: 1,
    pack: 'token',
    atk: 1,
    hp: 1,
    trigger: 'Token',
    abilityDesc: 'Summoned companion.',
    accent: '#E5A93B',
  },
  tok_squire: {
    id: 'tok_squire',
    name: 'Squire',
    tier: 2,
    pack: 'token',
    atk: 3,
    hp: 3,
    trigger: 'Token',
    abilityDesc: 'Summoned armored companion.',
    accent: '#8BA7CC',
  },
  tok_wolf: {
    id: 'tok_wolf',
    name: 'Wolf Pup',
    tier: 2,
    pack: 'token',
    atk: 2,
    hp: 2,
    trigger: 'Token',
    abilityDesc: 'Summoned pack mate.',
    accent: '#CBD5E1',
  },
};

export const BC_UNIT_BY_ID: Record<string, BcUnitDef> = Object.fromEntries(
  [...BC_UNITS, ...Object.values(BC_TOKENS)].map((u) => [u.id, u])
);

export const BC_FOODS: BcFoodDef[] = [
  {
    id: 'apple',
    name: 'Crisp Apple',
    cost: 3,
    minTier: 1,
    description: 'Give +1/+2 permanently.',
    color: '#D95353',
  },
  {
    id: 'honey',
    name: 'Wild Honey',
    cost: 3,
    minTier: 1,
    description: 'Summon a 1/1 Bee on Faint.',
    perk: 'honey',
    color: '#E5A93B',
  },
  {
    id: 'garlic',
    name: 'Garlic Ward',
    cost: 3,
    minTier: 2,
    description: 'Take 2 less damage from hits.',
    perk: 'garlic',
    color: '#9BA3B5',
  },
  {
    id: 'meat',
    name: 'Roast Meat',
    cost: 3,
    minTier: 2,
    description: 'Attacks deal +3 bonus damage.',
    perk: 'meat',
    color: '#C76953',
  },
  {
    id: 'pear',
    name: 'Golden Pear',
    cost: 3,
    minTier: 3,
    description: 'Give +2/+2 permanently.',
    color: '#C2CA5B',
  },
  {
    id: 'chili',
    name: 'Fire Chili',
    cost: 3,
    minTier: 3,
    description: 'Splash 5 damage to foe behind target.',
    perk: 'chili',
    color: '#E06040',
  },
  {
    id: 'melon',
    name: 'Iron Melon',
    cost: 3,
    minTier: 4,
    description: 'Absorb up to 20 damage from 1 hit.',
    perk: 'melon',
    color: '#34A87F',
  },
  {
    id: 'biscuit',
    name: 'XP Biscuit',
    cost: 3,
    minTier: 2,
    description: 'Give +1 XP toward next Level.',
    color: '#6C9CE6',
  },
  {
    id: 'tonic',
    name: 'Hearth Tonic',
    cost: 4,
    minTier: 2,
    description: 'Restore +5 HP (or +1 Heart) & grant +0/+1.',
    color: '#36D399',
  },
  {
    id: 'war_horn',
    name: 'War Horn',
    cost: 4,
    minTier: 2,
    description: 'Rally ALL allies +2/+1 at battle start.',
    perk: 'horn',
    color: '#F5B742',
  },
  {
    id: 'iron_pike',
    name: 'Iron Pike',
    cost: 4,
    minTier: 3,
    description: '+2 Attack & pierce 4 dmg to foe behind.',
    perk: 'pike',
    color: '#7CE8FF',
  },
  {
    id: 'elixir',
    name: 'Phoenix Vial',
    cost: 5,
    minTier: 3,
    description: 'Restore +8 HP (or +1 Heart) & grant +2/+2.',
    color: '#FF914D',
  },
];

export const BC_FOOD_BY_ID: Record<BcFoodId, BcFoodDef> = Object.fromEntries(
  BC_FOODS.map((f) => [f.id, f])
) as Record<BcFoodId, BcFoodDef>;

export function getUnlockedTier(turn: number): 1 | 2 | 3 | 4 {
  if (turn >= 7) return 4;
  if (turn >= 5) return 3;
  if (turn >= 3) return 2;
  return 1;
}

export function getShopUnitCount(turn: number): number {
  if (turn >= 5) return 5;
  if (turn >= 3) return 4;
  return 3;
}

export function rollBcShopUnits(
  turn: number,
  pack: BcPackId,
  existing: (BcShopSlot | null)[]
): (BcShopSlot | null)[] {
  const maxTier = getUnlockedTier(turn);
  const count = getShopUnitCount(turn);
  const pool = BC_UNITS.filter(
    (u) => u.tier <= maxTier && (u.pack === 'both' || u.pack === pack)
  );
  const next: (BcShopSlot | null)[] = [];
  for (let i = 0; i < Math.max(count, existing.length); i++) {
    if (existing[i]?.frozen) {
      next.push(existing[i]);
    } else if (i < count) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      next.push({
        uid: nextBcUid(),
        kind: 'unit',
        refId: pick.id,
        cost: 3,
        frozen: false,
      });
    }
  }
  return next;
}

export function rollBcShopFoods(
  turn: number,
  existing: (BcShopSlot | null)[]
): (BcShopSlot | null)[] {
  const maxTier = getUnlockedTier(turn);
  const pool = BC_FOODS.filter((f) => f.minTier <= maxTier);
  const count = 2;
  const next: (BcShopSlot | null)[] = [];
  for (let i = 0; i < count; i++) {
    if (existing[i]?.frozen) {
      next.push(existing[i]);
    } else {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      next.push({
        uid: nextBcUid(),
        kind: 'food',
        refId: pick.id,
        cost: pick.cost,
        frozen: false,
      });
    }
  }
  return next;
}

export function generateBcAiTeam(turn: number, pack: BcPackId): (BcTeamUnit | null)[] {
  const maxTier = getUnlockedTier(turn);
  const size = Math.min(5, turn === 1 ? 2 : turn <= 3 ? 3 : turn <= 5 ? 4 : 5);
  const pool = BC_UNITS.filter(
    (u) => u.tier <= maxTier && (u.pack === 'both' || u.pack === pack)
  );
  const team: (BcTeamUnit | null)[] = Array(5).fill(null);
  const perkPool: BcTeamUnit['perk'][] =
    turn <= 3 ? ['none', 'honey'] : turn <= 6 ? ['none', 'garlic', 'meat', 'honey'] : ['garlic', 'meat', 'chili', 'melon'];

  for (let i = 0; i < size; i++) {
    const def = pool[Math.floor(Math.random() * pool.length)];
    const bonusScale = Math.max(0, turn - 1);
    const atkBonus = Math.floor(Math.random() * (bonusScale * 0.65 + 1));
    const hpBonus = Math.floor(Math.random() * (bonusScale * 0.8 + 1));
    const xp = turn >= 9 ? 5 : turn >= 6 && Math.random() < 0.25 ? 2 : 0;
    const perk = turn >= 3 && Math.random() < 0.28 ? perkPool[Math.floor(Math.random() * perkPool.length)] : 'none';

    team[i] = {
      uid: nextBcUid(),
      defId: def.id,
      atk: Math.min(28, def.atk + atkBonus),
      hp: Math.min(32, def.hp + hpBonus),
      xp,
      perk,
      melonCharges: perk === 'melon' ? 1 : 0,
      tempAtk: 0,
      tempHp: 0,
    };
  }
  return team;
}

export const BC_GAUNTLET_TITLES: Record<number, string> = {
  1: 'Bridge Scouts',
  2: 'Iron Vanguard',
  3: 'Horned Pack',
  4: 'Alchemist Convoy',
  5: 'Pike Phalanx',
  6: 'Storm Roost',
  7: 'Sovereign Line',
};

export function generateBcGauntletTeam(stage: number, pack: BcPackId): (BcTeamUnit | null)[] {
  const base = generateBcAiTeam(Math.min(9, stage), pack);
  const elitePerks: BcTeamUnit['perk'][] = ['horn', 'pike', 'melon', 'chili', 'garlic'];
  for (let i = 0; i < base.length; i++) {
    const u = base[i];
    if (!u) continue;
    u.atk = Math.min(34, u.atk + Math.floor(stage * 0.45));
    u.hp = Math.min(38, u.hp + Math.floor(stage * 0.65));
    if (i === 0 || (stage >= 5 && i === 1)) {
      const p = elitePerks[(stage + i) % elitePerks.length];
      u.perk = p;
      u.melonCharges = p === 'melon' ? 1 : 0;
    }
  }
  if (stage >= 6 && base[0]) {
    base[0].defId = stage === 7 ? 'bc_dragon' : 'bc_griffin';
  }
  return base;
}
