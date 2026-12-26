import { BC_UNIT_BY_ID } from '../games/bannerClash/data';
import { BcPerk, BcTeamUnit } from '../games/bannerClash/types';
import { CHAMP_BY_ID, ITEMS } from '../games/crownHex/data';
import { ItemId, OwnedUnit, StarRank } from '../games/crownHex/types';
import {
  MAX_SQUAD_CODE_LENGTH,
  isBase64Safe,
  isValidRoomCode,
  sanitizeDisplayName,
  secureRandomCode,
  stripUnsafeKeys,
} from './integrity';

export type CoopPartnerMode = 'ai-ally' | 'local-friend' | 'online-pending';

export interface CoopRoomState {
  roomCode: string;
  hostName: string;
  game: 'crown-hex' | 'banner-clash';
  partnerMode: CoopPartnerMode;
  ready: boolean;
  createdAt: string;
}

export type CoopEvent =
  | { type: 'ROOM_CREATED'; roomCode: string; game: 'crown-hex' | 'banner-clash' }
  | { type: 'PLAYER_READY'; ready: boolean }
  | { type: 'ARMY_SUBMITTED'; game: 'crown-hex' | 'banner-clash'; code: string }
  | { type: 'GIFT_SENT'; kind: 'gold' | 'heal' | 'item'; amount: number };

export interface CoopTransportAdapter {
  mode: 'local-ready' | 'online-connected';
  sendEvent: (event: CoopEvent) => void;
  subscribe: (handler: (event: CoopEvent) => void) => () => void;
}

const ROOM_STORAGE_KEY = 'twinforge_coop_room_v1';

const VALID_BC_PERKS = new Set<BcPerk>([
  'none',
  'honey',
  'garlic',
  'meat',
  'melon',
  'chili',
  'horn',
  'pike',
]);

export function generateRoomCode(): string {
  return `TF-${secureRandomCode(8)}`;
}

export function loadCoopRoom(): CoopRoomState | null {
  try {
    const raw = localStorage.getItem(ROOM_STORAGE_KEY);
    if (!raw || raw.length > 4096) return null;
    const parsed = stripUnsafeKeys(JSON.parse(raw)) as Partial<CoopRoomState>;
    if (!parsed || typeof parsed.roomCode !== 'string' || !isValidRoomCode(parsed.roomCode)) {
      return null;
    }
    const game = parsed.game === 'banner-clash' ? 'banner-clash' : 'crown-hex';
    const partnerMode: CoopPartnerMode =
      parsed.partnerMode === 'local-friend' || parsed.partnerMode === 'online-pending'
        ? parsed.partnerMode
        : 'ai-ally';
    return {
      roomCode: parsed.roomCode.toUpperCase(),
      hostName: sanitizeDisplayName(parsed.hostName ?? '', 'Host Player'),
      game,
      partnerMode,
      ready: Boolean(parsed.ready),
      createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveCoopRoom(room: CoopRoomState): CoopRoomState {
  const clean: CoopRoomState = {
    roomCode: isValidRoomCode(room.roomCode) ? room.roomCode.toUpperCase() : generateRoomCode(),
    hostName: sanitizeDisplayName(room.hostName, 'Host Player'),
    game: room.game === 'banner-clash' ? 'banner-clash' : 'crown-hex',
    partnerMode:
      room.partnerMode === 'local-friend' || room.partnerMode === 'online-pending'
        ? room.partnerMode
        : 'ai-ally',
    ready: Boolean(room.ready),
    createdAt: typeof room.createdAt === 'string' ? room.createdAt : new Date().toISOString(),
  };
  try {
    localStorage.setItem(ROOM_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // ignore quota errors
  }
  return clean;
}

export function clearCoopRoom(): void {
  try {
    localStorage.removeItem(ROOM_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function createLocalCoopAdapter(): CoopTransportAdapter {
  const listeners = new Set<(event: CoopEvent) => void>();
  return {
    mode: 'local-ready',
    sendEvent(event: CoopEvent) {
      listeners.forEach((fn) => fn(event));
    },
    subscribe(handler: (event: CoopEvent) => void) {
      listeners.add(handler);
      return () => listeners.delete(handler);
    },
  };
}

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin);
}

function fromBase64(b64: string): string {
  if (!isBase64Safe(b64)) {
    throw new Error('Unsafe base64 payload');
  }
  const bin = atob(b64);
  if (bin.length > MAX_SQUAD_CODE_LENGTH) {
    throw new Error('Payload too large');
  }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeCrownHexSquad(units: OwnedUnit[]): string {
  const compact = units
    .filter((u) => u.boardPos !== null && !!CHAMP_BY_ID[u.defId] && !CHAMP_BY_ID[u.defId].isCreep)
    .slice(0, 8)
    .map((u) => [
      u.defId,
      u.star,
      Math.max(0, Math.min(5, Math.floor(u.boardPos!.row))),
      Math.max(0, Math.min(5, Math.floor(u.boardPos!.col))),
      u.items.filter((it) => !!ITEMS[it]).slice(0, 3),
    ]);
  return `CH1:${toBase64(JSON.stringify(compact))}`;
}

export function decodeCrownHexSquad(code: string): OwnedUnit[] | null {
  try {
    const trimmed = code.trim();
    if (trimmed.length > MAX_SQUAD_CODE_LENGTH || !trimmed.startsWith('CH1:')) return null;
    const raw = stripUnsafeKeys(JSON.parse(fromBase64(trimmed.slice(4)))) as unknown;
    if (!Array.isArray(raw) || raw.length === 0) return null;
    const result: OwnedUnit[] = [];
    const seenPos = new Set<string>();
    for (let i = 0; i < Math.min(8, raw.length); i++) {
      const entry = raw[i];
      if (!Array.isArray(entry) || typeof entry[0] !== 'string') continue;
      const def = CHAMP_BY_ID[entry[0]];
      if (!def || def.isCreep) continue;
      const rawStar = Number(entry[1]);
      const star: StarRank = rawStar >= 5 ? 5 : rawStar === 4 ? 4 : rawStar === 3 ? 3 : rawStar === 2 ? 2 : 1;
      const origRow =
        typeof entry[2] === 'number' && Number.isFinite(entry[2])
          ? Math.max(0, Math.min(5, Math.floor(entry[2])))
          : 3;
      const mirroredRow = origRow >= 3 ? 5 - origRow : origRow;
      let col =
        typeof entry[3] === 'number' && Number.isFinite(entry[3])
          ? Math.max(0, Math.min(5, Math.floor(entry[3])))
          : i % 6;
      let guard = 0;
      while (seenPos.has(`${mirroredRow},${col}`) && guard < 6) {
        col = (col + 1) % 6;
        guard++;
      }
      seenPos.add(`${mirroredRow},${col}`);
      const items: ItemId[] = Array.isArray(entry[4])
        ? entry[4]
            .filter((x): x is ItemId => typeof x === 'string' && Object.prototype.hasOwnProperty.call(ITEMS, x))
            .slice(0, 3)
        : [];
      result.push({
        uid: `imp_${i}_${secureRandomCode(4)}`,
        defId: def.id,
        star,
        items,
        boardPos: { row: mirroredRow, col },
        benchSlot: null,
      });
    }
    return result.length > 0 ? result : null;
  } catch {
    return null;
  }
}

export function encodeBannerClashSquad(team: (BcTeamUnit | null)[]): string {
  const compact = team.slice(0, 5).map((u) =>
    u && BC_UNIT_BY_ID[u.defId]
      ? [
          u.defId,
          Math.max(1, Math.min(50, Math.floor(u.atk))),
          Math.max(1, Math.min(50, Math.floor(u.hp))),
          Math.max(0, Math.min(5, Math.floor(u.xp))),
          VALID_BC_PERKS.has(u.perk) ? u.perk : 'none',
        ]
      : null
  );
  return `BC1:${toBase64(JSON.stringify(compact))}`;
}

export function decodeBannerClashSquad(code: string): (BcTeamUnit | null)[] | null {
  try {
    const trimmed = code.trim();
    if (trimmed.length > MAX_SQUAD_CODE_LENGTH || !trimmed.startsWith('BC1:')) return null;
    const raw = stripUnsafeKeys(JSON.parse(fromBase64(trimmed.slice(4)))) as unknown;
    if (!Array.isArray(raw)) return null;
    const team: (BcTeamUnit | null)[] = Array(5).fill(null);
    let hasUnit = false;
    for (let i = 0; i < 5; i++) {
      const entry = raw[i];
      if (!Array.isArray(entry) || typeof entry[0] !== 'string') continue;
      const def = BC_UNIT_BY_ID[entry[0]];
      if (!def) continue;
      const rawPerk = typeof entry[4] === 'string' ? (entry[4] as BcPerk) : 'none';
      const perk: BcPerk = VALID_BC_PERKS.has(rawPerk) ? rawPerk : 'none';
      const atkRaw = typeof entry[1] === 'number' && Number.isFinite(entry[1]) ? Math.floor(entry[1]) : def.atk;
      const hpRaw = typeof entry[2] === 'number' && Number.isFinite(entry[2]) ? Math.floor(entry[2]) : def.hp;
      const xpRaw = typeof entry[3] === 'number' && Number.isFinite(entry[3]) ? Math.floor(entry[3]) : 0;
      team[i] = {
        uid: `bcimp_${i}_${secureRandomCode(4)}`,
        defId: def.id,
        atk: Math.max(1, Math.min(50, atkRaw)),
        hp: Math.max(1, Math.min(50, hpRaw)),
        xp: Math.max(0, Math.min(5, xpRaw)),
        perk,
        melonCharges: perk === 'melon' ? 1 : 0,
        tempAtk: 0,
        tempHp: 0,
      };
      hasUnit = true;
    }
    return hasUnit ? team : null;
  } catch {
    return null;
  }
}
