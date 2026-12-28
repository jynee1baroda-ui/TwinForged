import { ItemId } from '../games/crownHex/types';
import { RELIC_ITEMS } from '../games/crownHex/data';
import { DEFAULT_PREFERENCES, PlayerPreferences, normalizePreferences } from './preferences';
import { sanitizeDisplayName } from './integrity';
import { loadStats } from './storage';

export type MaterialId = 'blade' | 'mail' | 'rod' | 'bow' | 'essence';

export interface PlayerMaterials {
  blade: number;
  mail: number;
  rod: number;
  bow: number;
  essence: number;
}

export interface PlayerStatsCounters {
  crownHexWins: number;
  crownHexGames: number;
  crownHexBestRound: number;
  bannerClashWins: number;
  bannerClashGames: number;
  bannerClashBestTrophies: number;
  totalDamageDealt: number;
  totalItemsForged: number;
  totalBossesDefeated: number;
}

export interface PlayerProgression {
  displayName: string;
  avatarColor: string;
  xp: number;
  level: number;
  forgeXp: number;
  forgeLevel: number;
  forgePity: number;
  shards: number;
  materials: PlayerMaterials;
  unlockedTitles: string[];
  discoveredUnits: string[];
  discoveredItems: string[];
  completedQuests: string[];
  claimedMilestones: string[];
  achievements: string[];
  questProgress: Record<string, number>;
  stats: PlayerStatsCounters;
  preferences: PlayerPreferences;
  schemaVersion: number;
  saveVersion: number;
}

export const PROGRESSION_KEY = 'twinforge_progression_v2';
export const CURRENT_SCHEMA_VERSION = 2;
export const FORGE_PITY_THRESHOLD = 5;

export const MATERIAL_META: Record<
  MaterialId,
  { name: string; shortDesc: string; buyCost: number; sellValue: number; accent: string }
> = {
  blade: {
    name: 'Sunblade Ore',
    shortDesc: 'Attack-damage forging component (+15 AD). Combines into swords & lances.',
    buyCost: 35,
    sellValue: 18,
    accent: '#F59E0B',
  },
  mail: {
    name: 'Bastion Plate',
    shortDesc: 'Armor & durability component (+20 Armor). Essential for frontline tanks.',
    buyCost: 35,
    sellValue: 18,
    accent: '#60A5FA',
  },
  rod: {
    name: 'Arcane Prism',
    shortDesc: 'Spell-power component (+20% SP). Boosts abilities, shields & heals.',
    buyCost: 35,
    sellValue: 18,
    accent: '#C084FC',
  },
  bow: {
    name: 'Gale Sinew',
    shortDesc: 'Attack-speed component (+18% AS). Helps casters charge mana faster.',
    buyCost: 35,
    sellValue: 18,
    accent: '#34D399',
  },
  essence: {
    name: 'Forge Essence',
    shortDesc: 'Rare catalyst from elites, bosses, quests & pity chests. Used to forge Vault Relics.',
    buyCost: 75,
    sellValue: 40,
    accent: '#F5B742',
  },
};

export interface LevelMilestone {
  level: number;
  title: string;
  rewardText: string;
  shards: number;
  essence: number;
  unlockTitle?: string;
}

export interface RankTierInfo {
  name: string;
  badge: string;
  color: string;
  accentBg: string;
  minLevel: number;
}

export const RANK_TIERS: RankTierInfo[] = [
  { name: 'Timber Novice', badge: 'I', color: '#C7B08F', accentBg: 'rgba(199, 176, 143, 0.14)', minLevel: 1 },
  { name: 'Brass Recruit', badge: 'II', color: '#D9A86C', accentBg: 'rgba(217, 168, 108, 0.15)', minLevel: 3 },
  { name: 'Iron Tactician', badge: 'III', color: '#9CC7E8', accentBg: 'rgba(156, 199, 232, 0.16)', minLevel: 6 },
  { name: 'Amber Captain', badge: 'IV', color: '#F5C758', accentBg: 'rgba(245, 199, 88, 0.18)', minLevel: 10 },
  { name: 'Emerald Warden', badge: 'V', color: '#58E0AC', accentBg: 'rgba(88, 224, 172, 0.16)', minLevel: 15 },
  { name: 'Hearth Champion', badge: 'VI', color: '#FF9E66', accentBg: 'rgba(255, 158, 102, 0.18)', minLevel: 22 },
  { name: 'Oaken Sovereign', badge: 'VII', color: '#FFE49E', accentBg: 'rgba(255, 228, 158, 0.22)', minLevel: 30 },
];

export function getRankTier(level: number): RankTierInfo {
  let chosen = RANK_TIERS[0];
  for (const tier of RANK_TIERS) {
    if (level >= tier.minLevel) chosen = tier;
  }
  return chosen;
}

export const LEVEL_MILESTONES: LevelMilestone[] = [
  {
    level: 2,
    title: 'Apprentice Smith',
    rewardText: 'Unlocks Forge Pity Bar + 60 Shards',
    shards: 60,
    essence: 1,
    unlockTitle: 'Apprentice Smith',
  },
  {
    level: 3,
    title: 'Tactical Scout',
    rewardText: '+10% Bonus Material Drops + 80 Shards',
    shards: 80,
    essence: 1,
  },
  {
    level: 4,
    title: 'Linebreaker',
    rewardText: 'Material Exchange Discount (-10%) + 100 Shards',
    shards: 100,
    essence: 1,
    unlockTitle: 'Linebreaker',
  },
  {
    level: 5,
    title: 'Banner Captain',
    rewardText: '+15% XP from All Arena Runs + 120 Shards',
    shards: 120,
    essence: 2,
    unlockTitle: 'Banner Captain',
  },
  {
    level: 6,
    title: 'Hearth Regular',
    rewardText: 'Guildhall Seal Bonus + 140 Shards + 2 Essence',
    shards: 140,
    essence: 2,
  },
  {
    level: 7,
    title: 'Relic Hunter',
    rewardText: '+5% Natural Vault Relic Chance + 160 Shards',
    shards: 160,
    essence: 2,
    unlockTitle: 'Relic Hunter',
  },
  {
    level: 8,
    title: 'Timber Veteran',
    rewardText: 'High-Tier Cache + 190 Shards + 2 Essence',
    shards: 190,
    essence: 2,
  },
  {
    level: 10,
    title: 'Master Forgekeeper',
    rewardText: 'Master Crest + 250 Shards + 3 Essence',
    shards: 250,
    essence: 3,
    unlockTitle: 'Master Forgekeeper',
  },
  {
    level: 12,
    title: 'Iron Strategist',
    rewardText: 'War Table Stipend + 280 Shards + 3 Essence',
    shards: 280,
    essence: 3,
    unlockTitle: 'Iron Strategist',
  },
  {
    level: 15,
    title: 'Oaken Warden',
    rewardText: 'Warden Chest + 340 Shards + 4 Essence',
    shards: 340,
    essence: 4,
    unlockTitle: 'Oaken Warden',
  },
  {
    level: 18,
    title: 'Guild Vanguard',
    rewardText: 'Veteran Reserve + 390 Shards + 4 Essence',
    shards: 390,
    essence: 4,
  },
  {
    level: 20,
    title: 'Crownbearer',
    rewardText: 'Royal Treasury + 460 Shards + 5 Essence',
    shards: 460,
    essence: 5,
    unlockTitle: 'Crownbearer',
  },
  {
    level: 25,
    title: 'Hearth Legend',
    rewardText: 'Mythic Vault Cache + 600 Shards + 6 Essence',
    shards: 600,
    essence: 6,
    unlockTitle: 'Hearth Legend',
  },
  {
    level: 30,
    title: 'Grand Sovereign',
    rewardText: 'Sovereign Hoard + 850 Shards + 8 Essence',
    shards: 850,
    essence: 8,
    unlockTitle: 'Grand Sovereign',
  },
];

export interface QuestDef {
  id: string;
  title: string;
  description: string;
  metric:
    | keyof PlayerStatsCounters
    | 'discoveries'
    | 'matchesPlayed'
    | 'winsTotal'
    | 'accountLevel'
    | 'forgeLevel'
    | 'relicBlitzClears'
    | 'relicBlitzBestWave';
  goal: number;
  xpReward: number;
  shardReward: number;
  essenceReward: number;
  category: 'combat' | 'forge' | 'exploration' | 'mastery';
}

export const QUESTS: QuestDef[] = [
  {
    id: 'q_first_match',
    title: 'First Clash',
    description: 'Complete your first match in Crown Hex or Banner Clash.',
    metric: 'matchesPlayed',
    goal: 1,
    xpReward: 120,
    shardReward: 60,
    essenceReward: 1,
    category: 'combat',
  },
  {
    id: 'q_first_forge',
    title: 'Spark the Anvil',
    description: 'Forge 1 weapon or Vault Relic in the Forge.',
    metric: 'totalItemsForged',
    goal: 1,
    xpReward: 110,
    shardReward: 50,
    essenceReward: 1,
    category: 'forge',
  },
  {
    id: 'q_damage_1500',
    title: 'Heavy Hitter',
    description: 'Deal 1,500 cumulative combat damage across runs.',
    metric: 'totalDamageDealt',
    goal: 1500,
    xpReward: 160,
    shardReward: 75,
    essenceReward: 1,
    category: 'combat',
  },
  {
    id: 'q_discover_8',
    title: 'Field Researcher',
    description: 'Discover 8 unique heroes, beasts, or items.',
    metric: 'discoveries',
    goal: 8,
    xpReward: 150,
    shardReward: 70,
    essenceReward: 1,
    category: 'exploration',
  },
  {
    id: 'q_forge_5',
    title: 'Seasoned Armorer',
    description: 'Forge 5 weapons or relics at the Forge.',
    metric: 'totalItemsForged',
    goal: 5,
    xpReward: 220,
    shardReward: 110,
    essenceReward: 2,
    category: 'forge',
  },
  {
    id: 'q_win_3',
    title: 'Arena Contender',
    description: 'Earn 3 victories across any game mode.',
    metric: 'winsTotal',
    goal: 3,
    xpReward: 260,
    shardReward: 125,
    essenceReward: 2,
    category: 'mastery',
  },
  {
    id: 'q_boss_2',
    title: 'Siege Breaker',
    description: 'Clear 2 Boss Siege or War Gauntlet milestones.',
    metric: 'totalBossesDefeated',
    goal: 2,
    xpReward: 280,
    shardReward: 140,
    essenceReward: 2,
    category: 'mastery',
  },
  {
    id: 'q_discover_20',
    title: 'Grand Archivist',
    description: 'Discover 20 unique champions, beasts, or forged gear.',
    metric: 'discoveries',
    goal: 20,
    xpReward: 320,
    shardReward: 180,
    essenceReward: 3,
    category: 'exploration',
  },
  {
    id: 'q_blitz_clear',
    title: 'Anvil Trial',
    description: 'Defeat Wave 5 Sovereign to clear your first Relic Blitz run.',
    metric: 'relicBlitzClears',
    goal: 1,
    xpReward: 210,
    shardReward: 110,
    essenceReward: 2,
    category: 'combat',
  },
  {
    id: 'q_blitz_wave_8',
    title: 'Endless Temper',
    description: 'Reach Wave 8 or higher in Relic Blitz Endless Boss Rush.',
    metric: 'relicBlitzBestWave',
    goal: 8,
    xpReward: 340,
    shardReward: 185,
    essenceReward: 3,
    category: 'mastery',
  },
  {
    id: 'q_crown_win_3',
    title: 'Hex Strategist',
    description: 'Claim 3 victories in Crown Hex (Solo, Siege, or Ladder).',
    metric: 'crownHexWins',
    goal: 3,
    xpReward: 290,
    shardReward: 150,
    essenceReward: 2,
    category: 'combat',
  },
  {
    id: 'q_banner_win_3',
    title: 'Bridge Champion',
    description: 'Win 3 full runs on the Banner Clash bridge.',
    metric: 'bannerClashWins',
    goal: 3,
    xpReward: 280,
    shardReward: 145,
    essenceReward: 2,
    category: 'combat',
  },
  {
    id: 'q_round_10',
    title: 'Deep Campaigner',
    description: 'Reach Round 10 or higher in a Crown Hex run.',
    metric: 'crownHexBestRound',
    goal: 10,
    xpReward: 240,
    shardReward: 120,
    essenceReward: 2,
    category: 'exploration',
  },
  {
    id: 'q_damage_15000',
    title: 'Shattered Shields',
    description: 'Deal 15,000 cumulative combat damage across runs.',
    metric: 'totalDamageDealt',
    goal: 15000,
    xpReward: 360,
    shardReward: 190,
    essenceReward: 3,
    category: 'combat',
  },
  {
    id: 'q_forge_15',
    title: 'Masterwork Smith',
    description: 'Forge 15 weapons, armors, or relics at the Forge.',
    metric: 'totalItemsForged',
    goal: 15,
    xpReward: 380,
    shardReward: 200,
    essenceReward: 3,
    category: 'forge',
  },
  {
    id: 'q_forge_lv_5',
    title: 'Anvil Ascendant',
    description: 'Raise your Forge Mastery skill to Level 5.',
    metric: 'forgeLevel',
    goal: 5,
    xpReward: 350,
    shardReward: 185,
    essenceReward: 3,
    category: 'forge',
  },
  {
    id: 'q_level_10',
    title: 'Seasoned Commander',
    description: 'Reach Account Level 10 in the Twinforge Guildhall.',
    metric: 'accountLevel',
    goal: 10,
    xpReward: 420,
    shardReward: 240,
    essenceReward: 4,
    category: 'mastery',
  },
  {
    id: 'q_wins_10',
    title: 'Oaken Bannerlord',
    description: 'Earn 10 total arena victories across all modes.',
    metric: 'winsTotal',
    goal: 10,
    xpReward: 500,
    shardReward: 290,
    essenceReward: 4,
    category: 'mastery',
  },
];

export const DEFAULT_PROGRESSION: PlayerProgression = {
  displayName: 'Host Player',
  avatarColor: '#F5B742',
  xp: 0,
  level: 1,
  forgeXp: 0,
  forgeLevel: 1,
  forgePity: 0,
  shards: 90,
  materials: {
    blade: 2,
    mail: 2,
    rod: 1,
    bow: 1,
    essence: 1,
  },
  unlockedTitles: ['New Challenger'],
  discoveredUnits: [],
  discoveredItems: [],
  completedQuests: [],
  claimedMilestones: [],
  achievements: [],
  questProgress: {},
  stats: {
    crownHexWins: 0,
    crownHexGames: 0,
    crownHexBestRound: 0,
    bannerClashWins: 0,
    bannerClashGames: 0,
    bannerClashBestTrophies: 0,
    totalDamageDealt: 0,
    totalItemsForged: 0,
    totalBossesDefeated: 0,
  },
  preferences: { ...DEFAULT_PREFERENCES },
  schemaVersion: CURRENT_SCHEMA_VERSION,
  saveVersion: 1,
};

/** Rebalanced early/mid-game XP curve: fast early levels, smooth long-term progression. */
export function xpForNextLevel(level: number): number {
  const safe = Math.max(1, Math.floor(level));
  return Math.round(75 + (safe - 1) * 40 + Math.pow(safe - 1, 1.32) * 12);
}

export function forgeXpForNextLevel(forgeLevel: number): number {
  const safe = Math.max(1, Math.floor(forgeLevel));
  return Math.round(60 + (safe - 1) * 35);
}

export function getQuestMetricValue(prog: PlayerProgression, metric: QuestDef['metric']): number {
  if (metric === 'matchesPlayed') {
    return prog.stats.crownHexGames + prog.stats.bannerClashGames;
  }
  if (metric === 'winsTotal') {
    return prog.stats.crownHexWins + prog.stats.bannerClashWins;
  }
  if (metric === 'discoveries') {
    return prog.discoveredUnits.length + prog.discoveredItems.length;
  }
  if (metric === 'accountLevel') {
    return prog.level;
  }
  if (metric === 'forgeLevel') {
    return prog.forgeLevel;
  }
  if (metric === 'relicBlitzClears') {
    return loadStats().relicBlitzClears;
  }
  if (metric === 'relicBlitzBestWave') {
    return loadStats().relicBlitzBestWave;
  }
  return prog.stats[metric] ?? 0;
}

export function loadProgression(): PlayerProgression {
  try {
    const raw = localStorage.getItem(PROGRESSION_KEY);
    if (!raw) return cloneProgression(DEFAULT_PROGRESSION);
    const p = JSON.parse(raw) as Partial<PlayerProgression>;
    return normalizeProgression(p);
  } catch {
    return cloneProgression(DEFAULT_PROGRESSION);
  }
}

export function cloneProgression(p: PlayerProgression): PlayerProgression {
  return {
    ...p,
    materials: { ...p.materials },
    unlockedTitles: [...p.unlockedTitles],
    discoveredUnits: [...p.discoveredUnits],
    discoveredItems: [...p.discoveredItems],
    completedQuests: [...p.completedQuests],
    claimedMilestones: [...p.claimedMilestones],
    achievements: [...p.achievements],
    questProgress: { ...p.questProgress },
    stats: { ...p.stats },
    preferences: normalizePreferences(p.preferences),
  };
}

export function normalizeProgression(p: Partial<PlayerProgression>): PlayerProgression {
  const safeNum = (v: unknown, fallback = 0, min = 0, max = 10_000_000) => {
    const n = typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : fallback;
    return Math.max(min, Math.min(max, n));
  };
  const safeArr = (v: unknown, max: number) =>
    Array.isArray(v)
      ? Array.from(new Set(v.filter((x): x is string => typeof x === 'string'))).slice(0, max)
      : [];

  return {
    displayName: sanitizeDisplayName(p.displayName ?? '', DEFAULT_PROGRESSION.displayName),
    avatarColor:
      typeof p.avatarColor === 'string' && p.avatarColor.trim().length >= 1
        ? p.avatarColor.trim().slice(0, 24)
        : '#F5B742',
    xp: safeNum(p.xp, 0),
    level: safeNum(p.level, 1, 1, 200),
    forgeXp: safeNum(p.forgeXp, 0),
    forgeLevel: safeNum(p.forgeLevel, 1, 1, 100),
    forgePity: safeNum(p.forgePity, 0, 0, 20),
    shards: safeNum(p.shards, DEFAULT_PROGRESSION.shards),
    materials: {
      blade: safeNum(p.materials?.blade, DEFAULT_PROGRESSION.materials.blade, 0, 9999),
      mail: safeNum(p.materials?.mail, DEFAULT_PROGRESSION.materials.mail, 0, 9999),
      rod: safeNum(p.materials?.rod, DEFAULT_PROGRESSION.materials.rod, 0, 9999),
      bow: safeNum(p.materials?.bow, DEFAULT_PROGRESSION.materials.bow, 0, 9999),
      essence: safeNum(p.materials?.essence, DEFAULT_PROGRESSION.materials.essence, 0, 9999),
    },
    unlockedTitles:
      Array.isArray(p.unlockedTitles) && p.unlockedTitles.length > 0
        ? safeArr(p.unlockedTitles, 40)
        : ['New Challenger'],
    discoveredUnits: safeArr(p.discoveredUnits, 80),
    discoveredItems: safeArr(p.discoveredItems, 60),
    completedQuests: safeArr(p.completedQuests, 80),
    claimedMilestones: safeArr(p.claimedMilestones, 60),
    achievements: safeArr(p.achievements, 60),
    questProgress:
      p.questProgress && typeof p.questProgress === 'object' ? { ...p.questProgress } : {},
    stats: {
      crownHexWins: safeNum(p.stats?.crownHexWins, 0),
      crownHexGames: safeNum(p.stats?.crownHexGames, 0),
      crownHexBestRound: safeNum(p.stats?.crownHexBestRound, 0, 0, 200),
      bannerClashWins: safeNum(p.stats?.bannerClashWins, 0),
      bannerClashGames: safeNum(p.stats?.bannerClashGames, 0),
      bannerClashBestTrophies: safeNum(p.stats?.bannerClashBestTrophies, 0, 0, 50),
      totalDamageDealt: safeNum(p.stats?.totalDamageDealt, 0),
      totalItemsForged: safeNum(p.stats?.totalItemsForged, 0),
      totalBossesDefeated: safeNum(p.stats?.totalBossesDefeated, 0),
    },
    preferences: normalizePreferences(p.preferences),
    schemaVersion: CURRENT_SCHEMA_VERSION,
    saveVersion: safeNum(p.saveVersion, 1, 1),
  };
}

export function saveProgressionLocal(prog: PlayerProgression): PlayerProgression {
  const next = normalizeProgression({
    ...prog,
    saveVersion: Math.max(1, prog.saveVersion),
  });
  try {
    localStorage.setItem(PROGRESSION_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function applyXpGain(
  prog: PlayerProgression,
  amount: number
): { next: PlayerProgression; leveledUp: boolean; newLevel: number } {
  const next = cloneProgression(prog);
  const mult = next.level >= 5 ? 1.15 : 1;
  next.xp += Math.max(0, Math.round(amount * mult));
  let leveledUp = false;
  while (next.xp >= xpForNextLevel(next.level) && next.level < 200) {
    next.xp -= xpForNextLevel(next.level);
    next.level += 1;
    leveledUp = true;
    // Reward every level up immediately
    next.shards += 25 + next.level * 5;
    if (next.level % 2 === 0) {
      next.materials.essence += 1;
    }
  }
  next.saveVersion += 1;
  return { next, leveledUp, newLevel: next.level };
}

/**
 * Balanced drop calculation after combat/match rounds:
 * - Never floods every drop blindly; scales smoothly with round, difficulty, and boss tier.
 * - Grants first-time discovery bonus XP + Shards.
 */
export function calculateMatchRewards(params: {
  game: 'crown-hex' | 'banner-clash';
  mode: 'solo' | 'versus' | 'siege' | 'gauntlet' | 'ladder';
  won: boolean;
  roundReached: number;
  damageDealt: number;
  playerLevel: number;
}): {
  xp: number;
  shards: number;
  drops: Partial<PlayerMaterials>;
  bossCredit: number;
} {
  const isHighChallenge = params.mode === 'siege' || params.mode === 'gauntlet' || params.mode === 'ladder';
  const modeMult = params.mode === 'siege' || params.mode === 'gauntlet' ? 1.35 : params.mode === 'ladder' ? 1.3 : 1;
  const winBonus = params.won ? 150 : 60;
  const roundXp = Math.min(260, Math.max(25, params.roundReached * 28));
  const dmgXp = Math.min(90, Math.floor(params.damageDealt / 50));
  const xp = Math.round((winBonus + roundXp + dmgXp) * modeMult);

  const shards = Math.round((params.won ? 75 : 35) + params.roundReached * 9 * modeMult);
  const drops: Partial<PlayerMaterials> = {};
  const matPool: MaterialId[] = ['blade', 'mail', 'rod', 'bow'];
  const dropCount = params.won ? 2 : 1;
  for (let i = 0; i < dropCount; i++) {
    const pick = matPool[Math.floor(Math.random() * matPool.length)];
    drops[pick] = (drops[pick] ?? 0) + 1;
  }

  // Boss/high-round essence drop (fair rate boosted gently by player level)
  const essenceChance =
    isHighChallenge
      ? params.won
        ? 0.95
        : 0.45
      : params.won
        ? 0.65
        : 0.25 + Math.min(0.2, params.playerLevel * 0.02);
  if (Math.random() < essenceChance) {
    drops.essence = (drops.essence ?? 0) + (params.won && isHighChallenge ? 2 : 1);
  }

  const bossCredit = isHighChallenge && params.won ? 1 : 0;

  return { xp, shards, drops, bossCredit };
}

export function applyForgeAttempt(
  prog: PlayerProgression,
  costMaterials: Partial<PlayerMaterials>,
  targetRelicMode: boolean
): {
  ok: boolean;
  error?: string;
  next: PlayerProgression;
  forgedItemId?: ItemId;
  wasRelic: boolean;
  usedPity: boolean;
} {
  const next = cloneProgression(prog);
  for (const [k, qty] of Object.entries(costMaterials)) {
    const key = k as MaterialId;
    const needed = qty ?? 0;
    if ((next.materials[key] ?? 0) < needed) {
      return {
        ok: false,
        error: `Not enough ${MATERIAL_META[key].name} (need ${needed}).`,
        next: prog,
        wasRelic: false,
        usedPity: false,
      };
    }
  }
  for (const [k, qty] of Object.entries(costMaterials)) {
    const key = k as MaterialId;
    next.materials[key] = Math.max(0, (next.materials[key] ?? 0) - (qty ?? 0));
  }

  const pityReady = next.forgePity >= FORGE_PITY_THRESHOLD;
  const relicBonus = next.level >= 7 ? 0.05 : 0;
  const masteryBonus = Math.min(0.18, (next.forgeLevel - 1) * 0.03);
  const relicChance = targetRelicMode ? 0.36 + relicBonus + masteryBonus : 0.14 + relicBonus + masteryBonus;

  const isRelic = pityReady || Math.random() < relicChance;
  const usedPity = pityReady && isRelic;
  if (isRelic) {
    next.forgePity = 0;
  } else {
    next.forgePity = Math.min(FORGE_PITY_THRESHOLD, next.forgePity + 1);
  }

  const pool: ItemId[] = isRelic
    ? RELIC_ITEMS
    : [
        'sunblade',
        'aegis',
        'rabadon',
        'stormbow',
        'lifedrinker',
        'titan_plate',
        'zephyr_edge',
        'thorn_crown',
        'phantom_mail',
        'spell_surge',
      ];
  const forgedItemId = pool[Math.floor(Math.random() * pool.length)];

  next.stats.totalItemsForged += 1;
  next.forgeXp += isRelic ? 45 : 28;
  while (next.forgeXp >= forgeXpForNextLevel(next.forgeLevel) && next.forgeLevel < 100) {
    next.forgeXp -= forgeXpForNextLevel(next.forgeLevel);
    next.forgeLevel += 1;
    next.shards += 30;
  }

  if (!next.discoveredItems.includes(forgedItemId)) {
    next.discoveredItems = [...next.discoveredItems, forgedItemId].slice(0, 60);
    next.xp += 30;
    next.shards += 20;
  }
  const xpRes = applyXpGain(next, isRelic ? 55 : 30);
  return {
    ok: true,
    next: xpRes.next,
    forgedItemId,
    wasRelic: isRelic,
    usedPity,
  };
}

export function exchangeMaterial(
  prog: PlayerProgression,
  mode: 'buy' | 'sell',
  materialId: MaterialId
): { ok: boolean; error?: string; next: PlayerProgression } {
  const next = cloneProgression(prog);
  const meta = MATERIAL_META[materialId];
  const discount = next.level >= 4 ? 0.9 : 1;
  if (mode === 'sell') {
    if (next.materials[materialId] <= 0) {
      return { ok: false, error: `No ${meta.name} to trade.`, next: prog };
    }
    next.materials[materialId] -= 1;
    next.shards += meta.sellValue;
    next.saveVersion += 1;
    return { ok: true, next };
  }
  const cost = Math.round(meta.buyCost * discount);
  if (next.shards < cost) {
    return { ok: false, error: `Need ${cost} Shards to buy ${meta.name}.`, next: prog };
  }
  next.shards -= cost;
  next.materials[materialId] += 1;
  next.saveVersion += 1;
  return { ok: true, next };
}

export function applyDirectRecipeBuild(
  prog: PlayerProgression,
  recipeMats: [MaterialId, MaterialId],
  forgedItemId: ItemId
): {
  ok: boolean;
  error?: string;
  next: PlayerProgression;
} {
  const next = cloneProgression(prog);
  const neededCounts: Partial<Record<MaterialId, number>> = {};
  for (const m of recipeMats) {
    neededCounts[m] = (neededCounts[m] ?? 0) + 1;
  }
  for (const [m, need] of Object.entries(neededCounts) as [MaterialId, number][]) {
    if ((next.materials[m] ?? 0) < need) {
      return {
        ok: false,
        error: `Need ${need}× ${MATERIAL_META[m].name} to build this recipe.`,
        next: prog,
      };
    }
  }
  for (const [m, need] of Object.entries(neededCounts) as [MaterialId, number][]) {
    next.materials[m] = Math.max(0, (next.materials[m] ?? 0) - need);
  }
  next.stats.totalItemsForged += 1;
  next.forgeXp += 24;
  while (next.forgeXp >= forgeXpForNextLevel(next.forgeLevel) && next.forgeLevel < 100) {
    next.forgeXp -= forgeXpForNextLevel(next.forgeLevel);
    next.forgeLevel += 1;
    next.shards += 30;
  }
  if (!next.discoveredItems.includes(forgedItemId)) {
    next.discoveredItems = [...next.discoveredItems, forgedItemId].slice(0, 60);
    next.xp += 25;
    next.shards += 15;
  }
  const xpRes = applyXpGain(next, 25);
  return { ok: true, next: xpRes.next };
}
