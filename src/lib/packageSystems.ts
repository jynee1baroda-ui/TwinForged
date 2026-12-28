import {
  BOARD_SIZE,
  CHAMPIONS,
  CHAMP_BY_ID,
  CRAFTED_ITEMS,
  ITEMS,
  RELIC_ITEMS,
  TRAITS,
  computeAuthoritativeUnitStats,
  getTraitTierIndex,
} from '../games/crownHex/data';
import { CombatSnapshot, ItemId, OwnedUnit, StarRank, TraitId } from '../games/crownHex/types';

/* ------------------------------------------------------------------ */
/* 1. COMBAT BEHAVIOR PROFILES & UNIT SPECIALIZATION INSIGHTS         */
/* ------------------------------------------------------------------ */

export type BehaviorProfileId =
  | 'aggressive'
  | 'defensive'
  | 'protective'
  | 'opportunistic'
  | 'support';

export interface BehaviorProfileMeta {
  id: BehaviorProfileId;
  label: string;
  shortTag: string;
  color: string;
  summary: string;
  targetLogic: string;
}

export const BEHAVIOR_PROFILES: Record<BehaviorProfileId, BehaviorProfileMeta> = {
  protective: {
    id: 'protective',
    label: 'Protective',
    shortTag: 'PROT',
    color: '#6C9CE6',
    summary: 'Holds the front and shields or intercepts threats rushing vulnerable allies.',
    targetLogic: 'Prioritizes enemies closest to backline/injured allies.',
  },
  defensive: {
    id: 'defensive',
    label: 'Defensive',
    shortTag: 'DEF',
    color: '#82B9F5',
    summary: 'Anchors choke points with armor, self-sustain, and crowd control.',
    targetLogic: 'Targets clustered melee foes to maximize stuns and durability.',
  },
  aggressive: {
    id: 'aggressive',
    label: 'Aggressive',
    shortTag: 'AGG',
    color: '#F2645D',
    summary: 'Focuses sustained DPS or spell bursts onto the highest-output foes.',
    targetLogic: 'Targets high-threat carries in range and kites if flanked.',
  },
  opportunistic: {
    id: 'opportunistic',
    label: 'Opportunistic',
    shortTag: 'OPP',
    color: '#E5A93B',
    summary: 'Hunts wounded targets and backline carries with high-crit executions.',
    targetLogic: 'Locks onto lowest-HP or backline ranged opponents.',
  },
  support: {
    id: 'support',
    label: 'Support-Focused',
    shortTag: 'SUP',
    color: '#36D399',
    summary: 'Stays safely positioned to heal injured teammates and buff allied attack speed.',
    targetLogic: 'Prioritizes allies needing heals/haste while firing from range.',
  },
};

const UNIT_BEHAVIOR_MAP: Record<string, BehaviorProfileId> = {
  iron_guard: 'protective',
  bastion_paladin: 'protective',
  citadel_warden: 'protective',
  sun_titan: 'protective',
  runic_sentinel: 'protective',
  astral_valiant: 'protective',
  crimson_fencer: 'defensive',
  stone_bruiser: 'defensive',
  timber_colossus: 'defensive',
  frost_mage: 'defensive',
  thorn_druid: 'support',
  dawn_cleric: 'support',
  chrono_scholar: 'support',
  fenrir_alpha: 'support',
  alley_blade: 'opportunistic',
  viper_stalker: 'opportunistic',
  night_reaper: 'opportunistic',
  sky_valkyrie: 'opportunistic',
  oak_archer: 'aggressive',
  ember_initiate: 'aggressive',
  gale_marksman: 'aggressive',
  storm_caller: 'aggressive',
  void_arcanist: 'aggressive',
};

export function getUnitBehaviorProfile(defId: string): BehaviorProfileId {
  if (UNIT_BEHAVIOR_MAP[defId]) return UNIT_BEHAVIOR_MAP[defId];
  const def = CHAMP_BY_ID[defId];
  if (!def) return 'aggressive';
  if (def.traits.includes('shadow')) return 'opportunistic';
  if (def.traits.includes('vanguard')) return 'protective';
  if (def.traits.includes('brawler')) return 'defensive';
  return 'aggressive';
}

export interface UnitStrategicInsight {
  strengths: string[];
  weaknesses: string[];
  recommendedItems: { itemId: ItemId; reason: string }[];
}

export function getUnitStrategicInsight(defId: string): UnitStrategicInsight {
  const def = CHAMP_BY_ID[defId];
  if (!def) {
    return {
      strengths: ['Versatile combatant'],
      weaknesses: ['Relies on trait synergy'],
      recommendedItems: [],
    };
  }

  const profile = getUnitBehaviorProfile(defId);
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const recs: { itemId: ItemId; reason: string }[] = [];

  if (def.range === 1) {
    strengths.push('High durability on Row 4 frontline');
    weaknesses.push('Must walk into range; vulnerable to kiting & AoE slow');
  } else {
    strengths.push(`Attacks safely from ${def.range} tiles away`);
    weaknesses.push('Low base HP — needs tank coverage from Shadow/flankers');
  }

  if (def.traits.includes('vanguard') || def.traits.includes('brawler')) {
    strengths.push('Absorbs opening burst to protect backline carries');
  }
  if (def.traits.includes('shadow')) {
    strengths.push('Leaps directly onto enemy backliners at battle start');
    weaknesses.push('Can be focused quickly if isolated without sustain');
  }
  if (def.traits.includes('arcanist')) {
    strengths.push('High ability scaling with Spell Power & starting Mana');
  }
  if (def.traits.includes('ranger')) {
    strengths.push('Sustained DPS scales multiplicatively with Attack Speed');
  }
  if (profile === 'support') {
    strengths.push('Keeps frontline healthy & accelerates team cast tempo');
  }

  // Genuine mechanic-based item reasoning
  if (profile === 'protective' || profile === 'defensive') {
    recs.push({
      itemId: 'aegis',
      reason: 'Adds +55 Armor & +280 HP so this frontliner survives focus fire longer.',
    });
    recs.push({
      itemId: 'thorn_crown',
      reason: 'Reflects melee physical hits while boosting shield/stun ability scaling.',
    });
    recs.push({
      itemId: 'warden_banner',
      reason: 'Starts battle with +25 Mana to trigger defensive shields/CC early.',
    });
  } else if (profile === 'opportunistic') {
    recs.push({
      itemId: 'zephyr_edge',
      reason: 'Combines AD, AS, and Crit to finish off backline carries quickly.',
    });
    recs.push({
      itemId: 'lifedrinker',
      reason: '22% Lifesteal keeps flankers alive behind enemy lines.',
    });
    recs.push({
      itemId: 'reaver_axe',
      reason: 'High AD + HP + 18% Lifesteal prevents burst counter-kills.',
    });
  } else if (profile === 'support') {
    recs.push({
      itemId: 'spell_surge',
      reason: '+30 Start Mana & +35% AS lets heals/haste buff allies much earlier.',
    });
    recs.push({
      itemId: 'rabadon',
      reason: 'Direct +55% Spell Power dramatically scales heal & buff strength.',
    });
    recs.push({
      itemId: 'phantom_mail',
      reason: 'Extra armor, evasion, and attack speed guards against Shadow divers.',
    });
  } else if (def.traits.includes('arcanist')) {
    recs.push({
      itemId: 'rabadon',
      reason: 'Amplifies magic AoE/burst casts by +55% Spell Power.',
    });
    recs.push({
      itemId: 'spell_surge',
      reason: '+30 Start Mana triggers first cast almost immediately.',
    });
    recs.push({
      itemId: 'phoenix_heart',
      reason: 'High HP + SP + Reflect survives assassin dives while boosting spell damage.',
    });
  } else {
    recs.push({
      itemId: 'stormbow',
      reason: '+48% AS & +22% Crit charges abilities fast and boosts physical DPS + evasion.',
    });
    recs.push({
      itemId: 'sunblade',
      reason: '+42 flat AD multiplies every critical attack and AD-scaling volley.',
    });
    recs.push({
      itemId: 'starlight_lance',
      reason: 'Balanced AD, AS, and Crit spikes carry damage against armored tanks.',
    });
  }

  return {
    strengths: strengths.slice(0, 3),
    weaknesses: weaknesses.slice(0, 2),
    recommendedItems: recs,
  };
}

export function previewUnitStatsWithItems(
  defId: string,
  star: StarRank,
  items: ItemId[],
  itemStars?: number[]
): { hp: number; ad: number; armor: number; as: number; spPct: number; critPct: number; dodgePct: number } {
  const s = computeAuthoritativeUnitStats(defId, star, items, undefined, [], itemStars);
  return {
    hp: s.maxHp,
    ad: s.ad,
    armor: s.armor,
    as: s.as,
    spPct: Math.round(s.sp * 100),
    critPct: Math.round(s.critChance * 100),
    dodgePct: Math.round(s.dodgeChance * 100),
  };
}

/* ------------------------------------------------------------------ */
/* 2. AI OPPONENT ARCHETYPES & COMPETITIVE LADDER                     */
/* ------------------------------------------------------------------ */

export type AiArchetypeId =
  | 'bulwark'
  | 'swarm'
  | 'executioner'
  | 'arcanist'
  | 'tactician'
  | 'commander';

export interface AiArchetypeDef {
  id: AiArchetypeId;
  name: string;
  title: string;
  tier: 1 | 2 | 3 | 4 | 5 | 6;
  identity: string;
  introQuote: string;
  strategyDesc: string;
  counterTip: string;
  accent: string;
  rewardShards: number;
  rewardXp: number;
  rewardBadge: string;
}

export const AI_ARCHETYPES: AiArchetypeDef[] = [
  {
    id: 'bulwark',
    name: 'The Bulwark',
    title: 'Bastion Marshal',
    tier: 1,
    identity: 'Heavy defensive shield walls & sustain',
    introQuote: 'Strike my gates all day — your blades will dull before my shields crack.',
    strategyDesc: 'Stacks Vanguard & Brawler frontliners with Stone Aegis and Thorn Crown.',
    counterTip: 'Bring Spell Surge / Elder Cap Arcanists or Lifesteal to wear down armor.',
    accent: '#6C9CE6',
    rewardShards: 45,
    rewardXp: 75,
    rewardBadge: 'Gatebreaker',
  },
  {
    id: 'swarm',
    name: 'The Swarm',
    title: 'Packmaster',
    tier: 2,
    identity: 'Wide multi-unit board with Wild sustain',
    introQuote: 'One blade falls, five more lunge from the flank.',
    strategyDesc: 'Deploys extra Wild & Brawler skirmishers across every lane to overwhelm single-target setups.',
    counterTip: 'Use AoE stuns (Stone Bruiser / Frost Mage) and keep a solid Row 4 line.',
    accent: '#54C28E',
    rewardShards: 60,
    rewardXp: 95,
    rewardBadge: 'Swarm Queller',
  },
  {
    id: 'executioner',
    name: 'The Executioner',
    title: 'Crimson Edge',
    tier: 3,
    identity: 'High single-target Shadow & Ranger burst',
    introQuote: 'Leave one archer unguarded and the round is already over.',
    strategyDesc: 'Pairs Shadow backline leapers with crit-forged carries to snipe fragile DPS.',
    counterTip: 'Place a decoy Bruiser or tank on Row 6 corners and equip Warden Mail.',
    accent: '#F2645D',
    rewardShards: 75,
    rewardXp: 120,
    rewardBadge: 'Shadow Ward',
  },
  {
    id: 'arcanist',
    name: 'The Arcanist',
    title: 'Archmage Nyx',
    tier: 4,
    identity: 'Ability & magic AoE bombardment',
    introQuote: 'Steel cannot parry lightning and voidfire.',
    strategyDesc: 'Stacks Arcanist Spell Power & Start Mana to unleash synchronized spell volleys.',
    counterTip: 'Deploy Shadow flankers or Fenrir Alpha haste to interrupt casters before second cast.',
    accent: '#A882F5',
    rewardShards: 90,
    rewardXp: 150,
    rewardBadge: 'Spellbreaker',
  },
  {
    id: 'tactician',
    name: 'The Tactician',
    title: 'Grand Strategist',
    tier: 5,
    identity: 'Dynamically adapts layout to counter YOUR board',
    introQuote: 'I studied your formation before the horn blew. Your flank is already ours.',
    strategyDesc: 'Reads your active unit positions, mirrors your strongest carry column with tanks, and dives open lanes.',
    counterTip: 'Spread threats across both flanks and avoid stacking every carry in one corner.',
    accent: '#F5B742',
    rewardShards: 115,
    rewardXp: 185,
    rewardBadge: 'Outthinker',
  },
  {
    id: 'commander',
    name: 'The Commander',
    title: 'Apex Sovereign',
    tier: 6,
    identity: 'Balanced multi-synergy squad & Relics',
    introQuote: 'Every role covered, every synergy lit. Show me your finest craft.',
    strategyDesc: 'Combines Vanguard frontline, Thorn Druid healing, and Relic-equipped carries.',
    counterTip: 'Maximize 2+ traits, star upgrades (★2/★3), and forged Vault items on key carries.',
    accent: '#7CE8FF',
    rewardShards: 150,
    rewardXp: 240,
    rewardBadge: 'Apex Victor',
  },
];

export const AI_ARCHETYPE_BY_ID: Record<AiArchetypeId, AiArchetypeDef> = AI_ARCHETYPES.reduce(
  (acc, a) => {
    acc[a.id] = a;
    return acc;
  },
  {} as Record<AiArchetypeId, AiArchetypeDef>
);

const RIVAL_ARCHETYPE_MAP: Record<string, AiArchetypeId> = {
  'Marshal Torin': 'bulwark',
  'Warden Kael': 'bulwark',
  'Captain Bram': 'swarm',
  'Sable Mire': 'executioner',
  'Magister Nyx': 'arcanist',
  'Lady Vesper': 'tactician',
  'Duchess Orla': 'commander',
};

export function getRivalArchetype(name: string): AiArchetypeDef {
  const id = RIVAL_ARCHETYPE_MAP[name] ?? 'commander';
  return AI_ARCHETYPE_BY_ID[id];
}

export function generateArchetypeArmy(
  archetypeId: AiArchetypeId,
  scaleRound: number,
  playerBoardUnits: OwnedUnit[] = []
): OwnedUnit[] {
  const leadStar: StarRank =
    scaleRound >= 28 ? 5 : scaleRound >= 20 ? 4 : scaleRound >= 12 ? 3 : scaleRound >= 5 ? 2 : 1;
  const midStar: StarRank =
    scaleRound >= 30 ? 5 : scaleRound >= 22 ? 4 : scaleRound >= 14 ? 3 : scaleRound >= 6 ? 2 : 1;
  const subStar: StarRank =
    scaleRound >= 26 ? 3 : scaleRound >= 10 ? 2 : 1;
  const gearStar = scaleRound >= 28 ? 4 : scaleRound >= 22 ? 3 : scaleRound >= 15 ? 2 : 1;
  const targetCount =
    scaleRound <= 2
      ? 2
      : scaleRound <= 4
      ? 3
      : scaleRound <= 5
      ? 4
      : scaleRound <= 7
      ? 5
      : scaleRound <= 11
      ? 6
      : Math.min(13, 6 + Math.floor((scaleRound - 10) * 0.5));

  const mk = (
    idx: number,
    defId: string,
    row: number,
    col: number,
    star: StarRank,
    items: ItemId[] = []
  ): OwnedUnit => ({
    uid: `arch_${archetypeId}_${scaleRound}_${idx}`,
    defId,
    star,
    items,
    itemStars: gearStar > 1 && items.length > 0 ? items.map(() => gearStar) : undefined,
    boardPos: { row, col },
    benchSlot: null,
  });

  let units: OwnedUnit[];

  switch (archetypeId) {
    case 'bulwark': {
      units = [
        mk(0, 'iron_guard', 2, 1, leadStar, scaleRound >= 6 ? ['aegis'] : scaleRound >= 4 ? ['mail'] : []),
        mk(1, 'bastion_paladin', 2, 2, midStar, scaleRound >= 6 ? ['thorn_crown'] : []),
        mk(2, 'stone_bruiser', 2, 3, midStar, scaleRound >= 6 ? ['titan_plate'] : []),
        mk(3, 'oak_archer', 0, 1, midStar, scaleRound >= 6 ? ['bow'] : []),
        mk(4, 'gale_marksman', 0, 3, midStar, scaleRound >= 6 ? ['stormbow'] : ['bow']),
        mk(5, 'timber_colossus', 2, 4, subStar, scaleRound >= 10 ? ['aegis'] : []),
      ];
      if (scaleRound >= 9) units.push(mk(6, 'sun_titan', 1, 2, midStar, ['warden_banner']));
      break;
    }
    case 'swarm': {
      units = [
        mk(0, 'alley_blade', 2, 0, leadStar, scaleRound >= 6 ? ['zephyr_edge'] : scaleRound >= 4 ? ['blade'] : []),
        mk(1, 'viper_stalker', 2, 5, midStar, scaleRound >= 6 ? ['lifedrinker', 'blade'] : []),
        mk(2, 'fenrir_alpha', 2, 2, midStar, scaleRound >= 6 ? ['reaver_axe', 'bow'] : ['blade']),
        mk(3, 'oak_archer', 0, 1, leadStar, scaleRound >= 6 ? ['stormbow'] : ['bow']),
        mk(4, 'stone_bruiser', 2, 3, midStar, scaleRound >= 6 ? ['titan_plate', 'blade'] : ['mail']),
        mk(5, 'gale_marksman', 0, 4, subStar, scaleRound >= 10 ? ['stormbow'] : []),
      ];
      break;
    }
    case 'executioner': {
      units = [
        mk(0, 'stone_bruiser', 2, 2, leadStar, scaleRound >= 7 ? ['phantom_mail'] : ['mail']),
        mk(1, 'alley_blade', 1, 0, midStar, scaleRound >= 7 ? ['lifedrinker'] : ['blade']),
        mk(2, 'viper_stalker', 1, 5, subStar, scaleRound >= 7 ? ['zephyr_edge'] : []),
        mk(3, 'gale_marksman', 0, 2, midStar, scaleRound >= 7 ? ['starlight_lance'] : scaleRound >= 6 ? ['sunblade'] : ['bow']),
        mk(4, 'night_reaper', 1, 3, midStar, scaleRound >= 8 ? ['reaver_axe'] : []),
        mk(5, 'sky_valkyrie', 0, 4, subStar, scaleRound >= 10 ? ['stormbow'] : []),
      ];
      break;
    }
    case 'arcanist': {
      units = [
        mk(0, 'iron_guard', 2, 2, leadStar, scaleRound >= 6 ? ['aegis'] : ['mail']),
        mk(1, 'bastion_paladin', 2, 3, subStar, scaleRound >= 8 ? ['warden_banner'] : []),
        mk(2, 'ember_initiate', 0, 1, subStar, scaleRound >= 8 ? ['rod'] : []),
        mk(3, 'frost_mage', 0, 2, midStar, scaleRound >= 6 ? ['spell_surge'] : []),
        mk(4, 'storm_caller', 0, 4, subStar, scaleRound >= 7 ? ['rabadon'] : []),
        mk(5, 'void_arcanist', 0, 5, subStar, scaleRound >= 10 ? ['phoenix_heart'] : []),
      ];
      break;
    }
    case 'tactician': {
      const playerCarries = playerBoardUnits.filter((u) => (CHAMP_BY_ID[u.defId]?.range ?? 1) >= 2);
      const primaryCarry = playerCarries[0] ?? playerBoardUnits[0];
      const carryCol = primaryCarry?.boardPos?.col ?? 2;
      const mirrorTankCol = Math.min(BOARD_SIZE - 1, Math.max(0, carryCol));
      const flankCol = carryCol >= 3 ? 0 : 5;

      units = [
        mk(0, 'bastion_paladin', 2, mirrorTankCol, leadStar, scaleRound >= 6 ? ['aegis'] : ['mail']),
        mk(1, 'citadel_warden', 2, mirrorTankCol === 2 ? 3 : 2, subStar, scaleRound >= 7 ? ['phantom_mail'] : []),
        mk(2, 'viper_stalker', 1, flankCol, subStar, scaleRound >= 7 ? ['zephyr_edge'] : []),
        mk(3, 'frost_mage', 0, carryCol >= 3 ? 4 : 1, midStar, scaleRound >= 7 ? ['spell_surge'] : []),
        mk(4, 'gale_marksman', 0, mirrorTankCol, subStar, scaleRound >= 7 ? ['bow'] : []),
        mk(5, 'thorn_druid', 0, flankCol === 0 ? 1 : 4, subStar, scaleRound >= 9 ? ['rabadon'] : []),
      ];
      break;
    }
    case 'commander':
    default: {
      units = [
        mk(0, 'bastion_paladin', 2, 2, leadStar, scaleRound >= 6 ? ['aegis', 'thorn_crown'] : ['mail']),
        mk(1, 'stone_bruiser', 2, 3, midStar, scaleRound >= 6 ? ['titan_plate'] : []),
        mk(2, 'thorn_druid', 0, 1, midStar, scaleRound >= 6 ? ['spell_surge'] : []),
        mk(3, 'gale_marksman', 0, 3, leadStar, scaleRound >= 6 ? ['stormbow'] : ['bow']),
        mk(4, 'frost_mage', 0, 5, midStar, scaleRound >= 6 ? ['rabadon'] : []),
        mk(5, 'citadel_warden', 2, 1, subStar, scaleRound >= 8 ? ['phantom_mail'] : []),
      ];
      if (scaleRound >= 9) {
        units[0] = mk(0, 'sun_titan', 2, 2, leadStar, ['warden_banner']);
        units[3] = mk(3, 'sky_valkyrie', 0, 3, midStar, ['starlight_lance']);
      }
      break;
    }
  }

  const baseSquad = units.slice(0, Math.min(units.length, targetCount));

  if (targetCount > baseSquad.length) {
    const extraReinforcements: Array<[string, number, number, ItemId[]]> = [
      ['dawn_cleric', 1, 1, ['seraph_chalice']],
      ['astral_valiant', 2, 4, ['eclipse_crown']],
      ['runic_sentinel', 2, 0, ['immortal_aegis']],
      ['chrono_scholar', 0, 2, ['chronos_hour']],
      ['crimson_fencer', 1, 4, ['reaver_axe']],
      ['void_arcanist', 0, 0, ['rabadon', 'spell_surge']],
      ['sun_titan', 1, 2, ['warden_banner', 'aegis']],
      ['fenrir_alpha', 1, 5, ['stormbow', 'lifedrinker']],
      ['citadel_warden', 2, 5, ['titan_plate', 'thorn_crown']],
      ['sky_valkyrie', 0, 4, ['starlight_lance', 'eclipse_crown']],
    ];
    const needed = Math.min(extraReinforcements.length, targetCount - baseSquad.length);
    const used = new Set(baseSquad.map((u) => `${u.boardPos?.row},${u.boardPos?.col}`));
    for (let i = 0; i < needed; i++) {
      const [defId, prefR, prefC, items] = extraReinforcements[i];
      let r = prefR;
      let c = prefC;
      let guard = 0;
      while (used.has(`${r},${c}`) && guard < 18) {
        c = (c + 1) % BOARD_SIZE;
        if (guard % 6 === 5) r = (r + 1) % 3;
        guard++;
      }
      used.add(`${r},${c}`);
      baseSquad.push(mk(10 + i, defId, r, c, midStar, items));
    }
  }

  return baseSquad;
}

/* ------------------------------------------------------------------ */
/* 3. UNIT MASTERY TIERS & NON-PAY-TO-WIN REWARDS                     */
/* ------------------------------------------------------------------ */

export interface UnitMasteryStats {
  uses: number;
  wins: number;
  damageDealt: number;
  healingDone: number;
  shieldsGranted: number;
  kills: number;
  maxStar: StarRank;
}

export interface MasteryTierInfo {
  tier: number;
  label: string;
  color: string;
  badgeIcon: string;
  nextUsesTarget: number | null;
  score: number;
  cosmeticReward: string;
}

export function getUnitMasteryInfo(stats?: Partial<UnitMasteryStats>): MasteryTierInfo {
  const uses = stats?.uses ?? 0;
  const wins = stats?.wins ?? 0;
  const kills = stats?.kills ?? 0;
  const maxStar = stats?.maxStar ?? 1;
  const score = uses * 2 + wins * 4 + kills + (maxStar >= 4 ? 18 : maxStar === 3 ? 10 : maxStar === 2 ? 3 : 0);

  if (score >= 70) {
    return {
      tier: 4,
      label: 'Grandmaster',
      color: '#7CE8FF',
      badgeIcon: '✦',
      nextUsesTarget: null,
      score,
      cosmeticReward: 'Prismatic Crest & Hero Mastery Title',
    };
  }
  if (score >= 38) {
    return {
      tier: 3,
      label: 'Master',
      color: '#F5B742',
      badgeIcon: '★',
      nextUsesTarget: 70,
      score,
      cosmeticReward: 'Gilded Profile Frame Accent',
    };
  }
  if (score >= 16) {
    return {
      tier: 2,
      label: 'Veteran',
      color: '#36D399',
      badgeIcon: '▲',
      nextUsesTarget: 38,
      score,
      cosmeticReward: 'Emerald Mastery Badge',
    };
  }
  if (score >= 4) {
    return {
      tier: 1,
      label: 'Adept',
      color: '#5BA4F5',
      badgeIcon: '◆',
      nextUsesTarget: 16,
      score,
      cosmeticReward: 'Cobalt Novice Sigil',
    };
  }
  return {
    tier: 0,
    label: 'Initiate',
    color: '#9BA8C7',
    badgeIcon: '○',
    nextUsesTarget: 4,
    score,
    cosmeticReward: 'Deploy this hero in combat to build Mastery',
  };
}

/* ------------------------------------------------------------------ */
/* 4. EQUIPMENT LOADOUTS, CONFLICTS & COMBO SYNERGIES                 */
/* ------------------------------------------------------------------ */

export interface StrategyLoadoutPreset {
  id: string;
  name: string;
  strategy: 'frontline' | 'crit-carry' | 'spell-burst' | 'sustain';
  items: ItemId[];
  unitDefId?: string;
}

export function findEquippedItemConflicts(
  units: OwnedUnit[],
  itemId: ItemId,
  excludeUid?: string | null
): { uid: string; name: string }[] {
  const conflicts: { uid: string; name: string }[] = [];
  for (const u of units) {
    if (excludeUid && u.uid === excludeUid) continue;
    if (u.items.includes(itemId)) {
      conflicts.push({ uid: u.uid, name: CHAMP_BY_ID[u.defId]?.name ?? u.defId });
    }
  }
  return conflicts;
}

export function getEquipmentSetInteraction(items: ItemId[]): string | null {
  if (items.length < 2) return null;
  const has = (id: ItemId) => items.includes(id);
  if ((has('sunblade') || has('starlight_lance')) && (has('stormbow') || has('zephyr_edge'))) {
    return 'Combo: Rapid Crit Carry — attack speed multiplies flat AD & crit procs.';
  }
  if ((has('rabadon') || has('phoenix_heart')) && has('spell_surge')) {
    return 'Combo: Arcane Overdrive — early mana triggers rapid SP-boosted casts.';
  }
  if ((has('aegis') || has('warden_banner') || has('immortal_aegis')) && (has('thorn_crown') || has('titan_plate'))) {
    return 'Combo: Unbreakable Bastion — armor stacks reduce hits while thorns reflect physical dives.';
  }
  if ((has('lifedrinker') || has('seraph_chalice')) && has('reaver_axe')) {
    return 'Combo: Dual Drain (38% Lifesteal) — sustains flankers & healers through sustained duels.';
  }
  if (has('eclipse_crown') && (has('chronos_hour') || has('starlight_lance'))) {
    return 'Combo: Astral Hypercarry — rapid attack tempo & spell bursts shred late-ladder squads.';
  }
  return 'Multi-gear synergy active — combined stats stack multiplicatively in combat.';
}

/* ------------------------------------------------------------------ */
/* 5. BOARD THREAT, FLANKING & FORMATION EFFECTIVENESS                */
/* ------------------------------------------------------------------ */

export interface TileTacticalFlag {
  row: number;
  col: number;
  status: 'exposed' | 'flanked' | 'protected';
  reason: string;
}

export interface BoardTacticsSummary {
  effectivenessScore: number;
  flags: Record<string, TileTacticalFlag>;
  feedback: string[];
}

export function evaluateBoardTactics(
  allyUnits: OwnedUnit[],
  enemyUnits: OwnedUnit[]
): BoardTacticsSummary {
  const flags: Record<string, TileTacticalFlag> = {};
  const feedback: string[] = [];

  if (allyUnits.length === 0) {
    return {
      effectivenessScore: 0,
      flags,
      feedback: ['Deploy at least 1 unit onto Rows 4–6 to evaluate formation strength.'],
    };
  }

  let score = 68;
  const enemyShadows = enemyUnits.filter((e) => CHAMP_BY_ID[e.defId]?.traits.includes('shadow')).length;
  const frontlineTanks = allyUnits.filter((u) => {
    const def = CHAMP_BY_ID[u.defId];
    return def && def.range === 1 && (u.boardPos?.row ?? 5) <= 4;
  });

  if (frontlineTanks.length >= 2) score += 12;
  else if (frontlineTanks.length === 0 && allyUnits.length >= 2) {
    score -= 18;
    feedback.push('No Row 4 tank anchor — ranged allies will be rushed early.');
  }

  const sameRowCount = new Map<number, number>();
  for (const u of allyUnits) {
    if (!u.boardPos) continue;
    sameRowCount.set(u.boardPos.row, (sameRowCount.get(u.boardPos.row) ?? 0) + 1);
  }

  for (const u of allyUnits) {
    if (!u.boardPos) continue;
    const { row, col } = u.boardPos;
    const def = CHAMP_BY_ID[u.defId];
    if (!def) continue;
    const key = `${row},${col}`;

    if (def.range >= 2 && row === 3) {
      score -= 10;
      flags[key] = {
        row,
        col,
        status: 'exposed',
        reason: `${def.name} (Ranged) is standing on Row 4 frontline — pull to Row 5–6.`,
      };
    } else if (def.range >= 2 && enemyShadows > 0 && row === 5 && !allyUnits.some((a) => a.uid !== u.uid && a.boardPos && a.boardPos.row === 5 && Math.abs(a.boardPos.col - col) <= 1 && (CHAMP_BY_ID[a.defId]?.armor ?? 0) >= 32)) {
      score -= 6;
      flags[key] = {
        row,
        col,
        status: 'flanked',
        reason: `Open backline flank against ${enemyShadows} enemy Shadow diver(s).`,
      };
    } else if (def.range === 1 && row === 5 && allyUnits.length >= 2) {
      score -= 7;
      flags[key] = {
        row,
        col,
        status: 'exposed',
        reason: `${def.name} (Melee) is too far back on Row 6 and will lose attack tempo.`,
      };
    } else if (def.range === 1 && row === 3) {
      flags[key] = {
        row,
        col,
        status: 'protected',
        reason: `${def.name} anchors the Row 4 frontline.`,
      };
    }
  }

  const exposedCount = Object.values(flags).filter((f) => f.status !== 'protected').length;
  if (exposedCount === 0 && allyUnits.length >= 2) {
    score += 14;
    feedback.push('Clean frontline/backline spacing — carries are well screened.');
  } else {
    for (const f of Object.values(flags)) {
      if (f.status !== 'protected' && feedback.length < 3) {
        feedback.push(f.reason);
      }
    }
  }

  if (enemyUnits.some((e) => e.defId === 'frost_mage' || e.defId === 'void_arcanist') && allyUnits.length >= 3) {
    const colSpread = new Set(allyUnits.map((u) => u.boardPos?.col ?? 0)).size;
    if (colSpread <= 2) {
      score -= 8;
      feedback.push('Squad is tightly stacked — spread columns to reduce AoE freeze/void splash.');
    } else {
      score += 6;
    }
  }

  return {
    effectivenessScore: Math.max(15, Math.min(100, Math.round(score))),
    flags,
    feedback: feedback.slice(0, 3),
  };
}

/* ------------------------------------------------------------------ */
/* 6. ACHIEVEMENTS, COLLECTION & DAILY/WEEKLY STRATEGIC CHALLENGES    */
/* ------------------------------------------------------------------ */

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  category: 'combat' | 'mastery' | 'forge' | 'ladder' | 'collection';
  rewardShards: number;
  rewardXp: number;
  rewardTitle?: string;
}

export const ACHIEVEMENT_DEFS: AchievementDef[] = [
  {
    id: 'ach_first_win',
    title: 'Arena Blooded',
    description: 'Win your first full run in Crown Hex, Banner Clash, or AI Ladder.',
    category: 'combat',
    rewardShards: 60,
    rewardXp: 100,
    rewardTitle: 'Arena Challenger',
  },
  {
    id: 'ach_synergy_4',
    title: 'Harmony Tactician',
    description: 'Activate 3+ trait synergies simultaneously in a match.',
    category: 'combat',
    rewardShards: 85,
    rewardXp: 130,
  },
  {
    id: 'ach_crown_5',
    title: 'Hex Sovereign',
    description: 'Claim 5 full victories in Crown Hex.',
    category: 'combat',
    rewardShards: 160,
    rewardXp: 240,
    rewardTitle: 'Crown Victor',
  },
  {
    id: 'ach_banner_3',
    title: 'Bridge Keeper',
    description: 'Win 3 full marches across the Banner Clash bridge.',
    category: 'combat',
    rewardShards: 140,
    rewardXp: 210,
    rewardTitle: 'Bridge Warden',
  },
  {
    id: 'ach_blitz_clear',
    title: 'Forged in Fire',
    description: 'Clear Wave 5 Sovereign in Relic Blitz.',
    category: 'combat',
    rewardShards: 130,
    rewardXp: 200,
    rewardTitle: 'Blitz Survivor',
  },
  {
    id: 'ach_blitz_endless',
    title: 'Endless Delver',
    description: 'Push to Wave 8+ in Relic Blitz Endless Boss Rush.',
    category: 'combat',
    rewardShards: 220,
    rewardXp: 310,
    rewardTitle: 'Endless Delver',
  },
  {
    id: 'ach_wins_10',
    title: 'Oaken Veteran',
    description: 'Earn 10 total victories across Twinforge arenas.',
    category: 'combat',
    rewardShards: 210,
    rewardXp: 320,
    rewardTitle: 'Oaken Veteran',
  },
  {
    id: 'ach_wins_25',
    title: 'Warlord of Timber',
    description: 'Earn 25 total victories across Twinforge arenas.',
    category: 'combat',
    rewardShards: 400,
    rewardXp: 550,
    rewardTitle: 'Warlord of Timber',
  },
  {
    id: 'ach_siege_5',
    title: 'Siege Breaker',
    description: 'Conquer 5 Boss Siege or War Gauntlet victories.',
    category: 'combat',
    rewardShards: 240,
    rewardXp: 340,
    rewardTitle: 'Siege Veteran',
  },
  {
    id: 'ach_archetype_3',
    title: 'Tactical Adaptor',
    description: 'Defeat 3 distinct AI Archetype opponents on the Competitive Ladder.',
    category: 'ladder',
    rewardShards: 120,
    rewardXp: 180,
    rewardTitle: 'Ladder Tactician',
  },
  {
    id: 'ach_archetype_6',
    title: 'Sovereign of Six',
    description: 'Clear all 6 Competitive AI Archetypes including The Commander.',
    category: 'ladder',
    rewardShards: 260,
    rewardXp: 360,
    rewardTitle: 'Grand Strategist',
  },
  {
    id: 'ach_mastery_3',
    title: 'Dedicated Commander',
    description: 'Reach Veteran Mastery (Tier 2+) on 3 different heroes.',
    category: 'mastery',
    rewardShards: 110,
    rewardXp: 160,
    rewardTitle: 'Hero Mentor',
  },
  {
    id: 'ach_mastery_star3',
    title: 'Golden Ascension',
    description: 'Upgrade any champion to ★3 in Crown Hex.',
    category: 'mastery',
    rewardShards: 90,
    rewardXp: 140,
    rewardTitle: 'Starlight Ascendant',
  },
  {
    id: 'ach_quests_10',
    title: 'Oathkeeper',
    description: 'Claim 10 Guildhall Quests across combat, forge, and mastery.',
    category: 'mastery',
    rewardShards: 220,
    rewardXp: 300,
    rewardTitle: 'Oathkeeper',
  },
  {
    id: 'ach_dmg_30k',
    title: 'Tempest Bearer',
    description: 'Deal 30,000 cumulative damage across your career.',
    category: 'mastery',
    rewardShards: 190,
    rewardXp: 260,
  },
  {
    id: 'ach_forge_relic',
    title: 'Vaultkeeper',
    description: 'Discover or forge 2 or more Mythic Vault Relics.',
    category: 'forge',
    rewardShards: 130,
    rewardXp: 190,
    rewardTitle: 'Relic Forger',
  },
  {
    id: 'ach_forge_20',
    title: 'Master Armorer',
    description: 'Craft or forge 20 total items at the Twinforge anvil.',
    category: 'forge',
    rewardShards: 240,
    rewardXp: 330,
    rewardTitle: 'Master Armorer',
  },
  {
    id: 'ach_forge_lv5',
    title: 'Anvil Savant',
    description: 'Reach Forge Mastery Level 5.',
    category: 'forge',
    rewardShards: 200,
    rewardXp: 280,
    rewardTitle: 'Anvil Savant',
  },
  {
    id: 'ach_collection_60',
    title: 'Archivist of the Realm',
    description: 'Reach 60% combined Unit & Equipment Codex discovery.',
    category: 'collection',
    rewardShards: 150,
    rewardXp: 220,
    rewardTitle: 'Realm Archivist',
  },
  {
    id: 'ach_collection_80',
    title: 'Curator of Oaken',
    description: 'Reach 80% combined Unit, Relic, Archetype & Achievement completion.',
    category: 'collection',
    rewardShards: 320,
    rewardXp: 440,
    rewardTitle: 'Curator of Oaken',
  },
];

export interface StrategicChallengeDef {
  id: string;
  cadence: 'daily' | 'weekly';
  title: string;
  description: string;
  hint: string;
  counterKey: string;
  goal: number;
  rewardShards: number;
  rewardXp: number;
  rewardEssence: number;
}

export const STRATEGIC_CHALLENGES: StrategicChallengeDef[] = [
  {
    id: 'ch_daily_formation',
    cadence: 'daily',
    title: 'Tactical Driller',
    description: 'Run 2 simulations in the Formation Laboratory to test squad matchups.',
    hint: 'Open Formations → Formation Lab inside Crown Hex.',
    counterKey: 'formationTests',
    goal: 2,
    rewardShards: 55,
    rewardXp: 90,
    rewardEssence: 1,
  },
  {
    id: 'ch_daily_archetype',
    cadence: 'daily',
    title: 'Archetype Duelist',
    description: 'Win 3 combat rounds against any Competitive AI Archetype.',
    hint: 'Start Competitive AI Ladder in Crown Hex Setup.',
    counterKey: 'ladderRoundWins',
    goal: 3,
    rewardShards: 70,
    rewardXp: 110,
    rewardEssence: 1,
  },
  {
    id: 'ch_daily_forge',
    cadence: 'daily',
    title: 'Master Smithy',
    description: 'Forge or build 1 completed item in Forge & Vault or Stash.',
    hint: 'Combine 2 base items in Stash or craft in Forge & Vault.',
    counterKey: 'dailyForges',
    goal: 1,
    rewardShards: 50,
    rewardXp: 85,
    rewardEssence: 1,
  },
  {
    id: 'ch_weekly_synergy',
    cadence: 'weekly',
    title: 'Synergy Architect',
    description: 'Win 4 combat rounds with 3+ active Trait Synergies on board.',
    hint: 'Blend 2-cost dual-trait heroes like Iron Guard, Ember Initiate, or Bastion Paladin.',
    counterKey: 'multiSynergyWins',
    goal: 4,
    rewardShards: 140,
    rewardXp: 240,
    rewardEssence: 2,
  },
  {
    id: 'ch_weekly_limited_gear',
    cadence: 'weekly',
    title: 'Minimalist Tactician',
    description: 'Win 3 combat rounds using 2 or fewer total equipped items on your board.',
    hint: 'Rely on formation positioning and Trait Synergies to clear early/mid rounds.',
    counterKey: 'limitedGearWins',
    goal: 3,
    rewardShards: 160,
    rewardXp: 260,
    rewardEssence: 2,
  },
  {
    id: 'ch_weekly_star3',
    cadence: 'weekly',
    title: 'Three-Star Crown',
    description: 'Ascend a champion to ★3 or clear 2 Boss/Ladder tiers.',
    hint: 'Watch the green Pair and gold ★2! badges in the shop tray.',
    counterKey: 'weeklyAscensions',
    goal: 2,
    rewardShards: 185,
    rewardXp: 300,
    rewardEssence: 3,
  },
];

export function formatPlaytime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

export function computeCollectionBreakdown(params: {
  discoveredUnits: string[];
  discoveredItems: string[];
  unitMastery: Record<string, UnitMasteryStats>;
  defeatedArchetypes: string[];
  synergyUses: Record<string, number>;
  relicUses: Record<string, number>;
  savedFormationsCount: number;
  achievements: string[];
}) {
  const totalHeroes = CHAMPIONS.filter((c) => !c.isCreep).length;
  const unlockedHeroes = CHAMPIONS.filter(
    (c) => !c.isCreep && (params.discoveredUnits.includes(c.id) || (params.unitMastery[c.id]?.uses ?? 0) > 0)
  ).length;
  const masteredHeroes = CHAMPIONS.filter(
    (c) => !c.isCreep && getUnitMasteryInfo(params.unitMastery[c.id]).tier >= 2
  ).length;
  const totalGear = CRAFTED_ITEMS.length;
  const unlockedGear = CRAFTED_ITEMS.filter((id) => params.discoveredItems.includes(id)).length;
  const unlockedRelics = RELIC_ITEMS.filter(
    (id) => params.discoveredItems.includes(id) || (params.relicUses[id] ?? 0) > 0
  ).length;
  const usedSynergies = (Object.keys(TRAITS) as TraitId[]).filter(
    (t) => (params.synergyUses[t] ?? 0) > 0
  ).length;
  const defeatedArchCount = AI_ARCHETYPES.filter((a) =>
    params.defeatedArchetypes.includes(a.id)
  ).length;

  const totalItemsInRegistry =
    totalHeroes + totalGear + Object.keys(TRAITS).length + AI_ARCHETYPES.length + ACHIEVEMENT_DEFS.length;
  const completedCount =
    unlockedHeroes + unlockedGear + usedSynergies + defeatedArchCount + params.achievements.length;
  const overallPct = Math.min(100, Math.round((completedCount / Math.max(1, totalItemsInRegistry)) * 100));

  return {
    unlockedHeroes,
    totalHeroes,
    masteredHeroes,
    unlockedGear,
    totalGear,
    unlockedRelics,
    totalRelics: RELIC_ITEMS.length,
    usedSynergies,
    totalSynergies: Object.keys(TRAITS).length,
    defeatedArchCount,
    totalArchetypes: AI_ARCHETYPES.length,
    savedFormationsCount: params.savedFormationsCount,
    unlockedAchievements: params.achievements.length,
    totalAchievements: ACHIEVEMENT_DEFS.length,
    overallPct,
  };
}

/* ------------------------------------------------------------------ */
/* 7. POST-COMBAT EXPLANATION & PROGRESSIVE STAGE GUIDANCE            */
/* ------------------------------------------------------------------ */

export type LossCauseCategory =
  | 'Backline Burst'
  | 'Frontline Collapse'
  | 'Low Synergy'
  | 'Under-Geared'
  | 'Overtime Attrition';

export interface CombatOutcomeAnalysis {
  headline: string;
  reasons: string[];
  nextStepTip: string;
  lossCategory?: LossCauseCategory;
}

export function analyzeCombatOutcome(
  snap: CombatSnapshot,
  allyTraits?: Record<TraitId, number>
): CombatOutcomeAnalysis {
  const allies = snap.units.filter((u) => u.team === 'a');
  const enemies = snap.units.filter((u) => u.team === 'b');
  const won = snap.winner === 'a';

  const allyDmg = allies.reduce((s, u) => s + u.damageDealt, 0);
  const enemyDmg = enemies.reduce((s, u) => s + u.damageDealt, 0);
  const allySustain = allies.reduce((s, u) => s + u.healingDone + u.shieldsGranted, 0);
  const enemySustain = enemies.reduce((s, u) => s + u.healingDone + u.shieldsGranted, 0);
  const allyCasts = allies.reduce((s, u) => s + u.casts, 0);
  const allyItems = allies.reduce((s, u) => s + u.items.length, 0);
  const enemyItems = enemies.reduce((s, u) => s + u.items.length, 0);
  const activeSynergyCount = allyTraits
    ? (Object.keys(TRAITS) as TraitId[]).filter((t) => getTraitTierIndex(t, allyTraits[t]) >= 0).length
    : 0;

  const topAlly = [...allies].sort((a, b) => b.damageDealt - a.damageDealt)[0];
  const topEnemy = [...enemies].sort((a, b) => b.damageDealt - a.damageDealt)[0];
  const allyFront = allies.filter((u) => u.range === 1);
  const allyBackFallen = allies.filter((u) => u.range >= 2 && !u.alive);
  const enemyShadows = enemies.filter((u) => u.traits.includes('shadow') || u.isShadowLeaped);
  const allyFrontSoak = allyFront.reduce((s, u) => s + u.damageTaken + u.shieldsGranted, 0);
  const allyEvades = allies.reduce((s, u) => s + u.evades, 0);

  const reasons: string[] = [];

  if (won) {
    const headline =
      snap.survivingA >= Math.max(2, Math.ceil(allies.length * 0.65))
        ? 'Decisive Formation Victory'
        : snap.overtime
        ? 'Clutched Overtime Win'
        : 'Hard-Fought Round Victory';

    if (topAlly && topAlly.damageDealt > 0) {
      reasons.push(
        `${topAlly.name} (${'★'.repeat(topAlly.star)}) led damage with ${topAlly.damageDealt} DMG (${topAlly.kills} KO).`
      );
    }
    if (allyFrontSoak >= 550) {
      reasons.push(`Frontline absorbed ${allyFrontSoak} damage/shields so ranged carries fired freely.`);
    } else if (allySustain >= 300) {
      reasons.push(`Team sustain restored or shielded ${allySustain} effective HP across ${allyCasts} ability casts.`);
    } else if (allyEvades >= 2) {
      reasons.push(`Evade gear & Shadow agility dodged ${allyEvades} incoming attacks.`);
    }
    if (reasons.length < 2) {
      reasons.push(`Out-traded enemy squad ${allyDmg} DMG vs ${enemyDmg} DMG in ${snap.elapsed.toFixed(1)}s.`);
    }

    const nextStepTip =
      allyItems === 0
        ? 'Tip: Equip or forge base components in your Stash before combat to widen your edge.'
        : activeSynergyCount < 2
        ? 'Tip: Pair another dual-trait unit on Row 4–6 to activate a second Trait Synergy.'
        : 'Keep leveling to raise team cap or stack gold to 10/20/30g for interest income.';

    return { headline, reasons: reasons.slice(0, 3), nextStepTip };
  }

  // Defeat / Draw diagnostics
  let lossCategory: LossCauseCategory = 'Frontline Collapse';
  let headline = 'Formation Outlasted';
  let nextStepTip = 'Add a Vanguard or Brawler onto Row 4 and hold ranged units on Rows 5–6.';

  if (snap.overtime) {
    lossCategory = 'Overtime Attrition';
    headline = 'Overtime Attrition Loss';
    reasons.push(`Battle hit 30s+ overtime (${snap.elapsed.toFixed(1)}s); enemy sustain was ${enemySustain} vs your ${allySustain}.`);
    nextStepTip = 'Focus gear on your primary carry (Sunblade / Tempest Bow / Elder Cap) to finish tanks faster.';
  } else if (enemyShadows.length > 0 && allyBackFallen.length > 0) {
    lossCategory = 'Backline Burst';
    headline = 'Backline Sniped by Flankers';
    reasons.push(
      `Enemy Shadow assassins dove Row 6 and eliminated ${allyBackFallen.length} ranged carry(s).`
    );
    nextStepTip = 'Place a decoy Bruiser/Vanguard next to your carries on Row 6 or equip Warden Mail.';
  } else if (allyFront.length === 0 || (allyFrontSoak < 650 && allies.length >= 2)) {
    lossCategory = 'Frontline Collapse';
    headline = 'Frontline Broke Too Quickly';
    reasons.push(
      allyFront.length === 0
        ? 'No dedicated melee tank stood on Row 4 to intercept enemy advances.'
        : `Frontline fell after absorbing ${allyFrontSoak} dmg, exposing your backline early.`
    );
    nextStepTip = 'Position Vanguard/Brawler units on Row 4 center tiles and forge Stone Aegis or Titan Plate.';
  } else if (enemyItems > allyItems + 1) {
    lossCategory = 'Under-Geared';
    headline = 'Out-Scaled by Forged Gear';
    reasons.push(`Enemy carried ${enemyItems} forged item(s) vs your ${allyItems} equipped item(s).`);
    nextStepTip = 'Combine 2 base Stash items into an Artifact or equip forged items from your Armory tab.';
  } else if (activeSynergyCount < 2 && allies.length >= 3) {
    lossCategory = 'Low Synergy';
    headline = 'Missing Trait Synergies';
    reasons.push(`Only ${activeSynergyCount} Trait Synergy active — missing bonus armor, HP, or haste.`);
    nextStepTip = 'Look for Shop cards highlighting existing traits to hit (2) or (4) thresholds.';
  }

  if (topEnemy && topEnemy.damageDealt > 0) {
    reasons.push(
      `Threat Alert: ▼ ${topEnemy.name} (${'★'.repeat(topEnemy.star)}) dealt ${topEnemy.damageDealt} DMG (${topEnemy.kills} KO).`
    );
  }
  if (enemySustain > allySustain + 250) {
    reasons.push(`Enemy shields/heals (${enemySustain}) out-sustained yours (${allySustain}).`);
  }

  return {
    headline,
    reasons: reasons.slice(0, 3),
    nextStepTip,
    lossCategory,
  };
}

export interface StageGuidance {
  stageLabel: string;
  focusTitle: string;
  advice: string;
  goalMet: boolean;
}

export function getStageGuidance(params: {
  round: number;
  mode: string;
  boardUnits: OwnedUnit[];
  traitCounts: Record<TraitId, number>;
  gold: number;
  stashCount: number;
  maxTeamSize: number;
}): StageGuidance {
  const { round, boardUnits, traitCounts, gold, stashCount, maxTeamSize } = params;
  const activeCount = (Object.keys(TRAITS) as TraitId[]).filter(
    (t) => getTraitTierIndex(t, traitCounts[t]) >= 0
  ).length;
  const hasStar2 = boardUnits.some((u) => u.star >= 2);
  const equippedTotal = boardUnits.reduce((s, u) => s + u.items.length, 0);

  if (round <= 2) {
    return {
      stageLabel: 'Stage 1 · Beginner Basics',
      focusTitle: 'Fill Team Slots & Frontline',
      advice: `Place melee tanks on Row 4 and archers/mages on Rows 5–6 (${boardUnits.length}/${maxTeamSize} deployed).`,
      goalMet: boardUnits.length >= Math.min(2, maxTeamSize),
    };
  }
  if (round <= 4) {
    return {
      stageLabel: 'Stage 2 · Early Synergies & Forge',
      focusTitle: 'Activate First Trait & Forge Gear',
      advice:
        stashCount >= 2
          ? 'Combine 2 base items in Stash (or drag onto a unit) to forge an Artifact!'
          : 'Recruit matching Pair units in the Shop to ignite your first Trait Synergy.',
      goalMet: activeCount >= 1 && (equippedTotal >= 1 || stashCount < 2),
    };
  }
  if (round <= 7) {
    return {
      stageLabel: 'Stage 3 · Mid-Game Economy',
      focusTitle: 'Interest Income & ★2 Upgrades',
      advice: `Hold 10g/20g for bonus interest (+1g per 10g; now ${gold}g) while chasing ★2 core carries.`,
      goalMet: hasStar2 && (gold >= 10 || boardUnits.length >= 4),
    };
  }
  if (round <= 10) {
    return {
      stageLabel: 'Stage 4 · Advanced Positioning',
      focusTitle: 'Multi-Synergy & Counter Scouting',
      advice: 'Click Scout tab to inspect enemy Shadow divers and spread against Glacial Nova / Rift Meteor.',
      goalMet: activeCount >= 2 && equippedTotal >= 2,
    };
  }
  return {
    stageLabel: 'Stage 5 · Expert Endgame',
    focusTitle: 'Cap Level 7–8 & ★3 Ascension',
    advice: 'Push Commander Level for 4-cost carries, stack Vault Relics, and refine final tile matchups.',
    goalMet: activeCount >= 3 || boardUnits.some((u) => u.star === 3),
  };
}
