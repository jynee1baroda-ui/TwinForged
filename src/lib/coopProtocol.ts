import { CHAMP_BY_ID, ITEMS, generateAiArmy } from '../games/crownHex/data';
import { ItemId, OwnedUnit, StarRank } from '../games/crownHex/types';

export const DOUBLE_BOARD_COLS = 12;
export const DOUBLE_BOARD_ROWS = 6;
export const HALF_BOARD_COLS = 6;
export const COOP_INITIAL_TEAM_HP = 120;
export const COOP_TARGET_ROUND = 12;
export const COOP_PREP_SECONDS = 50;

export const AI_PARTNER_NAMES = ['Aegis Warden', 'Briar Vanguard', 'Solaris Tactician', 'Kael Forgeborn'];
export const AI_ENEMY_PAIRS: [string, string][] = [
  ['Iron Syndicate', 'Cinder Pack'],
  ['Frost Legion', 'Dusk Stalkers'],
  ['Gilded Guard', 'Thorn Covenant'],
  ['Storm Vanguard', 'Ash Conclave'],
  ['Obsidian Fist', 'Eclipse Choir'],
  ['Crownbreakers', 'Void Harbingers'],
];

export type CoopPhase = 'lobby' | 'prep' | 'combat' | 'result' | 'victory' | 'gameover';

export type CoopSlot = 'host' | 'guest';

export interface CoopChatPing {
  id: string;
  slot: CoopSlot;
  name: string;
  text: string;
  kind: 'ping' | 'gift' | 'system';
  at: number;
}

export interface CoopPlayerState {
  slot: CoopSlot;
  sessionId: string;
  name: string;
  connected: boolean;
  isAiPartner?: boolean;
  ready: boolean;
  gold: number;
  level: number;
  hpUpgrades: number;
  /** Units positioned in LOCAL half-board coordinates (rows 3..5, cols 0..5). */
  boardUnits: OwnedUnit[];
  augments: string[];
  combatReportedRound: number;
}

export interface CoopRoundResult {
  round: number;
  winner: 'a' | 'b' | 'draw';
  survivingAllies: number;
  survivingEnemies: number;
  damageTaken: number;
  teamHpAfter: number;
  goldAwarded: number;
  streak: number;
  healed: number;
  at: number;
}

export interface CoopLiveRoomState {
  code: string;
  phase: CoopPhase;
  round: number;
  endless: boolean;
  teamHp: number;
  maxTeamHp: number;
  streak: number;
  wins: number;
  losses: number;
  prepEndsAt: number | null;
  pausedForPartner?: boolean;
  combatSeed: number;
  combatStartedAt: number | null;
  /** Combined 12x6 AI enemy armies: left half (cols 0..5) + right half (cols 6..11). */
  aiWaveLeft: OwnedUnit[];
  aiWaveRight: OwnedUnit[];
  /** Snapshotted player armies locked when combat begins (in 12x6 coordinates). */
  lockedAllies: OwnedUnit[];
  lockedAugments: string[];
  aiNames: [string, string];
  host: CoopPlayerState;
  guest: CoopPlayerState | null;
  lastResult: CoopRoundResult | null;
  feed: CoopChatPing[];
  updatedAt: number;
}

export interface CoopRestorePayload {
  code: string;
  slot: CoopSlot;
  sessionId: string;
  name: string;
  hostId: string;
  hostName: string;
  guestId: string;
  guestName: string;
  isAiPartner: boolean;
  round: number;
  endless: boolean;
  teamHp: number;
  maxTeamHp: number;
  streak: number;
  wins: number;
  losses: number;
  combatSeed: number;
  aiNames: [string, string];
  aiWaveLeft: OwnedUnit[];
  aiWaveRight: OwnedUnit[];
}

export type CoopClientMessage =
  | { type: 'room:create'; name: string; sessionId: string; preferredCode?: string }
  | { type: 'room:join'; code: string; name: string; sessionId: string }
  | { type: 'room:restore'; payload: CoopRestorePayload }
  | { type: 'room:add_ai_partner' }
  | { type: 'room:start' }
  | { type: 'room:resume_timer' }
  | { type: 'room:continue_endless' }
  | { type: 'room:restart' }
  | { type: 'board:sync'; boardUnits: OwnedUnit[]; gold: number; level: number; augments: string[]; hpUpgrades?: number }
  | { type: 'prep:ready'; ready: boolean }
  | { type: 'team:gift_gold'; amount: number }
  | { type: 'team:gift_heal'; amount: number }
  | { type: 'team:ping'; text: string }
  | { type: 'combat:report'; round: number; winner: 'a' | 'b' | 'draw'; survivingAllies: number; survivingEnemies: number; enemyDamageUnits: { cost: number; star: number }[] }
  | { type: 'ping' };

export type CoopServerMessage =
  | { type: 'room:state'; state: CoopLiveRoomState; yourSlot: CoopSlot }
  | { type: 'room:error'; message: string }
  | { type: 'gift:received'; fromName: string; kind: 'gold' | 'heal'; amount: number; id: string }
  | { type: 'pong' };

/**
 * Deterministic PRNG (Mulberry32) so both clients render the exact same combat tick-for-tick.
 */
export function createSeededRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeedString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function buildCoopWavesForRound(
  round: number,
  code: string
): { left: OwnedUnit[]; right: OwnedUnit[]; names: [string, string] } {
  const seedBase = hashSeedString(`${code}:${round}`) & 0xffff;
  const aiLevelLeft = Math.max(1, round);
  const aiLevelRight = Math.max(1, round);
  const left = generateAiArmy(aiLevelLeft, (seedBase % 17) + 1);
  const right = generateAiArmy(aiLevelRight, ((seedBase + 7) % 17) + 2);
  const pair = AI_ENEMY_PAIRS[(round - 1 + seedBase) % AI_ENEMY_PAIRS.length];
  return { left, right, names: pair };
}

export function generateAiPartnerUnits(round: number, seed: number): OwnedUnit[] {
  const raw = generateAiArmy(Math.max(1, round), seed);
  return raw.map((u, idx) => ({
    ...u,
    uid: `partner_${round}_${idx}`,
    boardPos: u.boardPos
      ? { row: Math.max(3, Math.min(5, 5 - u.boardPos.row)), col: Math.max(0, Math.min(5, u.boardPos.col)) }
      : { row: 4, col: idx % 6 },
  }));
}

export function sanitizeCoopUnits(rawUnits: unknown): OwnedUnit[] {
  if (!Array.isArray(rawUnits)) return [];
  const out: OwnedUnit[] = [];
  const occupied = new Set<string>();
  for (let i = 0; i < Math.min(16, rawUnits.length); i++) {
    const u = rawUnits[i] as Partial<OwnedUnit> | null;
    if (!u || typeof u !== 'object' || typeof u.defId !== 'string') continue;
    const def = CHAMP_BY_ID[u.defId];
    if (!def || def.isCreep) continue;
    if (!u.boardPos || typeof u.boardPos.row !== 'number' || typeof u.boardPos.col !== 'number') continue;
    const row = Math.max(3, Math.min(5, Math.floor(u.boardPos.row)));
    const col = Math.max(0, Math.min(HALF_BOARD_COLS - 1, Math.floor(u.boardPos.col)));
    const key = `${row},${col}`;
    if (occupied.has(key)) continue;
    occupied.add(key);

    const starRaw = Number(u.star);
    const star: StarRank = starRaw >= 5 ? 5 : starRaw === 4 ? 4 : starRaw === 3 ? 3 : starRaw === 2 ? 2 : 1;
    const items: ItemId[] = Array.isArray(u.items)
      ? u.items.filter((id): id is ItemId => typeof id === 'string' && Object.prototype.hasOwnProperty.call(ITEMS, id)).slice(0, 8)
      : [];
    const itemStars = Array.isArray(u.itemStars)
      ? u.itemStars.slice(0, items.length).map((s) => Math.max(1, Math.min(5, Math.floor(Number(s) || 1))))
      : undefined;

    out.push({
      uid: typeof u.uid === 'string' ? u.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) : `u_${i}`,
      defId: def.id,
      star,
      items,
      itemStars,
      boardPos: { row, col },
      benchSlot: null,
    });
  }
  return out;
}

export function getCombinedAiArmy(state: CoopLiveRoomState): OwnedUnit[] {
  const left = state.aiWaveLeft.map((u) => ({
    ...u,
    uid: `ail_${u.uid}`,
    boardPos: u.boardPos ? { row: u.boardPos.row, col: u.boardPos.col } : { row: 1, col: 2 },
  }));
  const right = state.aiWaveRight.map((u) => ({
    ...u,
    uid: `air_${u.uid}`,
    boardPos: u.boardPos
      ? { row: u.boardPos.row, col: Math.min(DOUBLE_BOARD_COLS - 1, u.boardPos.col + HALF_BOARD_COLS) }
      : { row: 1, col: 8 },
  }));
  return [...left, ...right];
}

export function mapLocalUnitsToDoubleBoard(units: OwnedUnit[], slot: CoopSlot): OwnedUnit[] {
  const colOffset = slot === 'host' ? 0 : HALF_BOARD_COLS;
  const prefix = slot === 'host' ? 'h_' : 'g_';
  return units
    .filter((u) => u.boardPos !== null)
    .map((u) => ({
      ...u,
      uid: u.uid.startsWith(prefix) ? u.uid : `${prefix}${u.uid}`,
      boardPos: {
        row: Math.max(3, Math.min(DOUBLE_BOARD_ROWS - 1, u.boardPos!.row)),
        col: Math.max(colOffset, Math.min(colOffset + HALF_BOARD_COLS - 1, u.boardPos!.col + colOffset)),
      },
    }));
}

