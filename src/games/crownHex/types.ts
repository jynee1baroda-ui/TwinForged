export type TraitId =
  | 'vanguard'
  | 'ranger'
  | 'arcanist'
  | 'brawler'
  | 'shadow'
  | 'wild'
  | 'guardian'
  | 'duelist'
  | 'titan'
  | 'mystic'
  | 'mender';

export type StarRank = 1 | 2 | 3 | 4 | 5;

export type ItemId =
  | 'blade'
  | 'mail'
  | 'rod'
  | 'bow'
  | 'sunblade'      // blade + blade
  | 'aegis'         // mail + mail
  | 'rabadon'       // rod + rod
  | 'stormbow'      // bow + bow
  | 'lifedrinker'   // blade + rod
  | 'titan_plate'   // blade + mail
  | 'zephyr_edge'   // blade + bow
  | 'thorn_crown'   // mail + rod
  | 'phantom_mail'  // mail + bow
  | 'spell_surge'   // rod + bow
  | 'starlight_lance' // vault relic
  | 'reaver_axe'      // vault relic
  | 'warden_banner'   // vault relic
  | 'phoenix_heart'   // vault relic
  | 'seraph_chalice'  // vault relic
  | 'eclipse_crown'   // vault relic
  | 'immortal_aegis'  // vault relic
  | 'chronos_hour';   // vault relic

export interface TraitDef {
  id: TraitId;
  name: string;
  color: string;
  thresholds: number[];
  summary: string;
  bonuses: string[];
}

export interface ItemDef {
  id: ItemId;
  name: string;
  isComponent: boolean;
  recipe?: [ItemId, ItemId];
  stats: {
    ad?: number;
    hp?: number;
    armor?: number;
    sp?: number;
    as?: number; // decimal bonus e.g. 0.25 = +25%
    crit?: number;
    startMana?: number;
    lifesteal?: number;
    thorns?: number;
  };
  shortText: string;
  color: string;
}

export interface ChampionDef {
  id: string;
  name: string;
  cost: 1 | 2 | 3 | 4;
  traits: TraitId[];
  maxHp: number;
  ad: number;
  as: number; // attacks per second
  range: number; // grid Manhattan distance
  armor: number;
  mr: number;
  maxMana: number;
  startMana: number;
  abilityName: string;
  abilityDesc: string;
  accent: string;
  isCreep?: boolean;
}

export interface OwnedUnit {
  uid: string;
  defId: string;
  star: StarRank;
  items: ItemId[];
  itemStars?: number[]; // 1..5 parallel to items (defaults to 1)
  boardPos: { row: number; col: number } | null; // rows 3..5 are player side
  benchSlot: number | null; // 0..9
}

export interface AugmentDef {
  id: string;
  name: string;
  description: string;
  tier: 'silver' | 'gold' | 'prismatic';
}

export interface CommanderState {
  id: string;
  name: string;
  isPlayer: boolean;
  isPlayer2?: boolean;
  hp: number;
  maxHp: number;
  gold: number;
  level: number;
  xp: number;
  streak: number; // positive win streak, negative loss streak
  wins: number;
  losses: number;
  eliminated: boolean;
  eliminatedRound?: number;
  units: OwnedUnit[];
  bench: (string | null)[]; // length BENCH_SIZE, stores OwnedUnit.uid
  items: ItemId[];
  itemStars?: number[]; // parallel to items (1..5, defaults to 1)
  shop: (string | null)[]; // length 5, stores ChampionDef.id
  shopLocked: boolean;
  freeRerolls: number;
  augments: string[];
  bonusTeamSize: number;
  hpUpgrades?: number;
  dryRolls?: number;
}

export interface CombatUnit {
  uid: string;
  defId: string;
  name: string;
  team: 'a' | 'b';
  star: StarRank;
  row: number;
  col: number;
  maxHp: number;
  hp: number;
  shield: number;
  ad: number;
  as: number;
  range: number;
  armor: number;
  mr: number;
  sp: number; // spell power multiplier, default 1
  critChance: number;
  lifesteal: number;
  thorns: number;
  mana: number;
  maxMana: number;
  traits: TraitId[];
  items: ItemId[];
  itemStars?: number[];
  attackCooldown: number;
  moveCooldown: number;
  stunTimer: number;
  hasteTimer: number;
  alive: boolean;
  accent: string;
  damageDealt: number;
  damageTaken: number;
  healingDone: number;
  casts: number;
  lastActionTick: number;
  lastActionType?: 'attack' | 'cast' | 'hurt' | 'heal';
  lastTargetPos?: { row: number; col: number };
  wildRegenTimer: number;
  isShadowLeaped: boolean;
  behaviorProfile: 'aggressive' | 'defensive' | 'protective' | 'opportunistic' | 'support';
  dodgeChance: number;
  tauntTimer: number;
  kills: number;
  shieldsGranted: number;
  evades: number;
}

export interface FloatingEvent {
  id: string;
  row: number;
  col: number;
  text: string;
  kind: 'dmg' | 'crit' | 'heal' | 'shield' | 'cast' | 'miss' | 'stun';
  ttl: number;
}

export interface ProjectileEvent {
  id: string;
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
  color: string;
  kind: 'arrow' | 'bolt' | 'beam' | 'orb';
  ttl: number;
}

export interface CombatSnapshot {
  units: CombatUnit[];
  elapsed: number; // seconds
  overtime: boolean;
  winner: 'a' | 'b' | 'draw' | null;
  log: string[];
  floats: FloatingEvent[];
  projectiles: ProjectileEvent[];
  castRings: { id: string; row: number; col: number; color: string; ttl: number }[];
  survivingA: number;
  survivingB: number;
  boardCols?: number;
  boardRows?: number;
}

export interface PlayerDamageBreakdown {
  loserTeam: 'a' | 'b' | 'draw';
  loserName: string;
  baseStageDamage: number;
  unitBreakdown: { name: string; star: StarRank; cost: number; damage: number }[];
  totalDamage: number;
  previousHp: number;
  newHp: number;
}

export interface RoundSummary {
  round: number;
  opponentName: string;
  isPvE: boolean;
  winner: 'a' | 'b' | 'draw';
  damageToPlayer: PlayerDamageBreakdown | null;
  goldEarned: { base: number; interest: number; streak: number; victory: number };
  lootDropped: ItemId[];
  healthGained?: {
    levelBonus: number;
    winBonus: number;
    pveBonus: number;
    coopBonus: number;
    total: number;
  };
  shrineAvailable?: boolean;
  outcomeAnalysis?: {
    headline: string;
    reasons: string[];
    nextStepTip: string;
    lossCategory?: string;
  };
  unitStats: {
    name: string;
    defId: string;
    team: 'a' | 'b';
    star: StarRank;
    damageDealt: number;
    damageTaken: number;
    healingDone: number;
    shieldsGranted: number;
    kills: number;
    evades: number;
    casts: number;
    alive: boolean;
    items: ItemId[];
    itemStars?: number[];
  }[];
  log: string[];
}
