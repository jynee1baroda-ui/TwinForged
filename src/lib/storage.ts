import { BcPackId, BcPlayerState } from '../games/bannerClash/types';
import { CommanderState, OwnedUnit } from '../games/crownHex/types';
import {
  IntegrityCheckReport,
  computeIntegrityHash,
  isValidRoomCode,
  sanitizeDisplayName,
  secureRandomCode,
  stripUnsafeKeys,
  verifyIntegrityHash,
} from './integrity';

export interface MatchRecord {
  id: string;
  game: 'crown-hex' | 'banner-clash';
  mode: 'solo' | 'versus' | 'siege' | 'gauntlet' | 'ladder';
  date: string;
  result: 'win' | 'loss' | 'p1-win' | 'p2-win';
  placement?: number;
  roundReached: number;
  trophies?: number;
  remainingHp?: number;
  damageDealtTotal?: number;
  squadSummary: { name: string; unitId: string; levelOrStar: number; tier: number }[];
  winnerLabel: string;
}

export interface PersistentStats {
  matches: MatchRecord[];
  crownHexWins: number;
  crownHexGames: number;
  crownHexBestRound: number;
  bannerClashWins: number;
  bannerClashGames: number;
  bannerClashBestTrophies: number;
  relicBlitzBestWave: number;
  relicBlitzRuns: number;
  relicBlitzClears: number;
  integrityHash?: string;
}

export interface CrownHexSaveData {
  game: 'crown-hex';
  runId?: string;
  mode: 'solo' | 'versus' | 'siege' | 'ladder';
  difficulty: 'standard' | 'turbo' | 'veteran' | 'practice';
  usePrepTimer: boolean;
  round: number;
  activePlayerIdx: 0 | 1;
  commanders: CommanderState[];
  currentOpponentId: string;
  enemyPreview: OwnedUnit[];
}

export interface BannerClashSaveData {
  game: 'banner-clash';
  runId?: string;
  mode: 'solo' | 'versus' | 'gauntlet';
  difficulty: 'standard' | 'turbo' | 'veteran';
  pack: BcPackId;
  healthRule: 'hearts' | 'hp';
  turn: number;
  activeIdx: 0 | 1;
  players: BcPlayerState[];
}

export interface SaveSlotEntry {
  slotId: string;
  label: string;
  game: 'crown-hex' | 'banner-clash';
  savedAt: string;
  summary: string;
  isAutosave?: boolean;
  isArchive?: boolean;
  integrityHash?: string;
  data: CrownHexSaveData | BannerClashSaveData;
}

const STORAGE_KEY = 'twinforge_records_v1';
const SAVES_KEY = 'twinforge_saves_v1';
const DYNAMIC_SLOT_PATTERN = /^(auto|auto_crown-hex|auto_banner-clash|slot_[0-9]{1,8}|run_[a-zA-Z0-9_-]{3,48})$/;

export function isAllowedSlotId(slotId: string): boolean {
  return typeof slotId === 'string' && DYNAMIC_SLOT_PATTERN.test(slotId);
}

export function generateRunId(): string {
  return `${Date.now().toString(36)}_${secureRandomCode(5).toLowerCase()}`;
}

export function getAutosaveSlotId(game: 'crown-hex' | 'banner-clash'): string {
  return game === 'crown-hex' ? 'auto_crown-hex' : 'auto_banner-clash';
}

const DEFAULT_STATS: PersistentStats = {
  matches: [],
  crownHexWins: 0,
  crownHexGames: 0,
  crownHexBestRound: 0,
  bannerClashWins: 0,
  bannerClashGames: 0,
  bannerClashBestTrophies: 0,
  relicBlitzBestWave: 0,
  relicBlitzRuns: 0,
  relicBlitzClears: 0,
};

function statsPayloadHash(s: Omit<PersistentStats, 'integrityHash'>): string {
  return computeIntegrityHash(
    JSON.stringify({
      matches: s.matches,
      crownHexWins: s.crownHexWins,
      crownHexGames: s.crownHexGames,
      crownHexBestRound: s.crownHexBestRound,
      bannerClashWins: s.bannerClashWins,
      bannerClashGames: s.bannerClashGames,
      bannerClashBestTrophies: s.bannerClashBestTrophies,
      relicBlitzBestWave: s.relicBlitzBestWave,
      relicBlitzRuns: s.relicBlitzRuns,
      relicBlitzClears: s.relicBlitzClears,
    })
  );
}

function safeInt(v: unknown, min = 0, max = 9999): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : min;
  return Math.max(min, Math.min(max, n));
}

export function loadStats(): PersistentStats {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw || raw.length > 150_000) return { ...DEFAULT_STATS, matches: [] };
    const parsed = stripUnsafeKeys(JSON.parse(raw)) as Partial<PersistentStats>;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_STATS, matches: [] };
    return {
      matches: Array.isArray(parsed.matches) ? parsed.matches.slice(0, 40) : [],
      crownHexWins: safeInt(parsed.crownHexWins),
      crownHexGames: safeInt(parsed.crownHexGames),
      crownHexBestRound: safeInt(parsed.crownHexBestRound, 0, 99),
      bannerClashWins: safeInt(parsed.bannerClashWins),
      bannerClashGames: safeInt(parsed.bannerClashGames),
      bannerClashBestTrophies: safeInt(parsed.bannerClashBestTrophies, 0, 50),
      relicBlitzBestWave: safeInt(parsed.relicBlitzBestWave, 0, 200),
      relicBlitzRuns: safeInt(parsed.relicBlitzRuns),
      relicBlitzClears: safeInt(parsed.relicBlitzClears),
      integrityHash: typeof parsed.integrityHash === 'string' ? parsed.integrityHash : undefined,
    };
  } catch {
    return { ...DEFAULT_STATS, matches: [] };
  }
}

export function saveMatchRecord(record: Omit<MatchRecord, 'id' | 'date'>): PersistentStats {
  const current = loadStats();
  const cleanRecord: MatchRecord = {
    ...record,
    winnerLabel: sanitizeDisplayName(record.winnerLabel, 'Winner'),
    squadSummary: Array.isArray(record.squadSummary)
      ? record.squadSummary.slice(0, 8).map((s) => ({
          name: sanitizeDisplayName(s.name, 'Unit'),
          unitId: typeof s.unitId === 'string' ? s.unitId.slice(0, 32) : 'unit',
          levelOrStar: safeInt(s.levelOrStar, 1, 3),
          tier: safeInt(s.tier, 1, 4),
        }))
      : [],
    id: `${Date.now()}_${secureRandomCode(5)}`,
    date: new Date().toISOString(),
  };

  const base: Omit<PersistentStats, 'integrityHash'> = {
    matches: [cleanRecord, ...current.matches].slice(0, 40),
    crownHexWins: current.crownHexWins,
    crownHexGames: current.crownHexGames,
    crownHexBestRound: current.crownHexBestRound,
    bannerClashWins: current.bannerClashWins,
    bannerClashGames: current.bannerClashGames,
    bannerClashBestTrophies: current.bannerClashBestTrophies,
    relicBlitzBestWave: current.relicBlitzBestWave,
    relicBlitzRuns: current.relicBlitzRuns,
    relicBlitzClears: current.relicBlitzClears,
  };

  if (cleanRecord.game === 'crown-hex') {
    base.crownHexGames += 1;
    if (cleanRecord.result === 'win') base.crownHexWins += 1;
    if (cleanRecord.roundReached > base.crownHexBestRound) {
      base.crownHexBestRound = cleanRecord.roundReached;
    }
  } else {
    base.bannerClashGames += 1;
    if (cleanRecord.result === 'win') base.bannerClashWins += 1;
    if ((cleanRecord.trophies ?? 0) > base.bannerClashBestTrophies) {
      base.bannerClashBestTrophies = cleanRecord.trophies ?? 0;
    }
  }

  const next: PersistentStats = {
    ...base,
    integrityHash: statsPayloadHash(base),
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function recordRelicBlitzProgress(
  waveReached: number,
  cleared: boolean,
  countAsNewRun = false
): PersistentStats {
  const current = loadStats();
  const safeWave = safeInt(waveReached, 1, 200);
  const base: Omit<PersistentStats, 'integrityHash'> = {
    matches: current.matches,
    crownHexWins: current.crownHexWins,
    crownHexGames: current.crownHexGames,
    crownHexBestRound: current.crownHexBestRound,
    bannerClashWins: current.bannerClashWins,
    bannerClashGames: current.bannerClashGames,
    bannerClashBestTrophies: current.bannerClashBestTrophies,
    relicBlitzBestWave: Math.max(current.relicBlitzBestWave, safeWave),
    relicBlitzRuns: current.relicBlitzRuns + (countAsNewRun ? 1 : 0),
    relicBlitzClears: current.relicBlitzClears + (cleared ? 1 : 0),
  };
  const next: PersistentStats = {
    ...base,
    integrityHash: statsPayloadHash(base),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function clearStats(): PersistentStats {
  const empty: PersistentStats = { ...DEFAULT_STATS, matches: [] };
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return empty;
}

function buildSaveSummary(data: CrownHexSaveData | BannerClashSaveData): string {
  if (data.game === 'crown-hex') {
    const p1 = data.commanders[0];
    const modeLbl =
      data.mode === 'versus'
        ? '2P Duel'
        : data.mode === 'siege'
          ? 'Boss Siege'
          : data.mode === 'ladder'
            ? 'AI Ladder'
            : 'Solo';
    return `Round ${data.round} · ${p1?.hp ?? 100} HP · ${p1?.gold ?? 0}g · ${modeLbl}`;
  }
  const p1 = data.players[0];
  const healthTxt = data.healthRule === 'hp' ? `${p1?.hp ?? 50} HP` : `${p1?.hearts ?? 5}♥`;
  const modeLbl = data.mode === 'versus' ? '2P Duel' : data.mode === 'gauntlet' ? 'Gauntlet' : 'Solo';
  return `Turn ${data.turn} · ${p1?.trophies ?? 0} 🏆 · ${healthTxt} · ${modeLbl}`;
}

function isValidSaveEntry(entry: unknown): entry is SaveSlotEntry {
  if (!entry || typeof entry !== 'object') return false;
  const e = entry as Partial<SaveSlotEntry>;
  if (!e.slotId || !isAllowedSlotId(e.slotId)) return false;
  if (e.game !== 'crown-hex' && e.game !== 'banner-clash') return false;
  if (!e.data || typeof e.data !== 'object') return false;
  if (e.game === 'crown-hex') {
    const d = e.data as Partial<CrownHexSaveData>;
    return d.game === 'crown-hex' && Array.isArray(d.commanders) && d.commanders.length > 0;
  }
  const d = e.data as Partial<BannerClashSaveData>;
  return d.game === 'banner-clash' && Array.isArray(d.players) && d.players.length > 0;
}

function persistAllSaves(all: Record<string, SaveSlotEntry>): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(SAVES_KEY, JSON.stringify(all));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Browser storage is full. No existing saves were deleted — delete an old save you no longer need and try again.',
    };
  }
}

export function loadAllSaveSlots(): Record<string, SaveSlotEntry> {
  try {
    const raw = localStorage.getItem(SAVES_KEY);
    if (!raw) return {};
    const parsed = stripUnsafeKeys(JSON.parse(raw)) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const safe: Record<string, SaveSlotEntry> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (isAllowedSlotId(k) && isValidSaveEntry(v)) {
        const isAuto = k === 'auto' || k === 'auto_crown-hex' || k === 'auto_banner-clash';
        const isArch = k.startsWith('run_');
        safe[k] = {
          ...v,
          isAutosave: v.isAutosave ?? isAuto,
          isArchive: v.isArchive ?? isArch,
        };
      }
    }
    return safe;
  } catch {
    return {};
  }
}

export function sortSaveSlots(slots: Record<string, SaveSlotEntry>): SaveSlotEntry[] {
  return Object.values(slots).sort((a, b) => {
    const rank = (e: SaveSlotEntry) => (e.isAutosave ? 0 : e.isArchive ? 2 : 1);
    const rDiff = rank(a) - rank(b);
    if (rDiff !== 0) return rDiff;
    return new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime();
  });
}

function buildNextManualSlotId(all: Record<string, SaveSlotEntry>): string {
  let maxNum = 0;
  for (const key of Object.keys(all)) {
    const m = /^slot_(\d+)$/.exec(key);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `slot_${maxNum + 1}`;
}

export function writeSaveSlotSafe(
  slotId: string,
  label: string,
  data: CrownHexSaveData | BannerClashSaveData,
  opts?: { isAutosave?: boolean; isArchive?: boolean }
): { ok: boolean; error?: string; slotId: string; slots: Record<string, SaveSlotEntry> } {
  const all = loadAllSaveSlots();
  const safeSlot = isAllowedSlotId(slotId) ? slotId : buildNextManualSlotId(all);
  const cleanData = stripUnsafeKeys(data);
  const integrityHash = computeIntegrityHash(JSON.stringify(cleanData));
  const summary = buildSaveSummary(cleanData);

  const nextAll: Record<string, SaveSlotEntry> = {
    ...all,
    [safeSlot]: {
      slotId: safeSlot,
      label: sanitizeDisplayName(label, safeSlot),
      game: data.game,
      savedAt: new Date().toISOString(),
      summary,
      isAutosave: opts?.isAutosave ?? (safeSlot === 'auto' || safeSlot.startsWith('auto_')),
      isArchive: opts?.isArchive ?? safeSlot.startsWith('run_'),
      integrityHash,
      data: cleanData,
    },
  };

  const res = persistAllSaves(nextAll);
  if (!res.ok) {
    return { ok: false, error: res.error, slotId: safeSlot, slots: all };
  }
  return { ok: true, slotId: safeSlot, slots: nextAll };
}

export function writeSaveSlot(
  slotId: string,
  label: string,
  data: CrownHexSaveData | BannerClashSaveData
): Record<string, SaveSlotEntry> {
  return writeSaveSlotSafe(slotId, label, data).slots;
}

export function createManualSave(
  label: string,
  data: CrownHexSaveData | BannerClashSaveData
): { ok: boolean; error?: string; slotId: string; label: string; slots: Record<string, SaveSlotEntry> } {
  const all = loadAllSaveSlots();
  const slotId = buildNextManualSlotId(all);
  const num = slotId.replace('slot_', '');
  const defaultLabel = `${data.game === 'crown-hex' ? 'Crown Hex' : 'Banner Clash'} Save ${num}`;
  const cleanLabel = sanitizeDisplayName(label, defaultLabel);
  const res = writeSaveSlotSafe(slotId, cleanLabel, data, { isAutosave: false, isArchive: false });
  return { ...res, label: cleanLabel };
}

function isSameArchivedRun(all: Record<string, SaveSlotEntry>, entry: SaveSlotEntry): boolean {
  const runId = entry.data.runId;
  if (!runId) return false;
  return Object.values(all).some(
    (s) => s.isArchive && s.game === entry.game && s.data.runId === runId
  );
}

/**
 * Preserves any existing autosave data into a dedicated archive slot before
 * a brand-new run takes over the autosave slot. Ensures starting a new game
 * never deletes or overwrites an existing game with progress.
 */
export function archiveAutosaveIfDifferent(
  game: 'crown-hex' | 'banner-clash',
  nextRunId?: string
): boolean {
  const all = loadAllSaveSlots();
  const candidateKeys = [getAutosaveSlotId(game), 'auto'];
  let archivedAny = false;

  for (const key of candidateKeys) {
    const existing = all[key];
    if (!existing || existing.game !== game) continue;
    if (nextRunId && existing.data.runId && existing.data.runId === nextRunId) continue;
    if (isSameArchivedRun(all, existing)) continue;

    // Avoid archiving a brand-new untouched Turn/Round 1 duplicate if the same runId wasn't set
    const gameLabel = game === 'crown-hex' ? 'Crown Hex' : 'Banner Clash';
    const progressTag =
      existing.data.game === 'crown-hex'
        ? `R${existing.data.round}`
        : `T${existing.data.turn}`;
    const archiveId = `run_${game}_${Date.now().toString(36)}_${secureRandomCode(4).toLowerCase()}`;
    const cleanData = stripUnsafeKeys(existing.data);
    all[archiveId] = {
      slotId: archiveId,
      label: `${gameLabel} ${progressTag}`,
      game,
      savedAt: existing.savedAt,
      summary: existing.summary,
      isAutosave: false,
      isArchive: true,
      integrityHash: existing.integrityHash ?? computeIntegrityHash(JSON.stringify(cleanData)),
      data: cleanData,
    };
    // Remove legacy shared key only AFTER safely copying it into the archive
    if (key === 'auto') {
      delete all[key];
    }
    archivedAny = true;
  }

  if (archivedAny) {
    persistAllSaves(all);
  }
  return archivedAny;
}

export function writeAutosave(
  data: CrownHexSaveData | BannerClashSaveData
): { ok: boolean; error?: string; slots: Record<string, SaveSlotEntry> } {
  const autoKey = getAutosaveSlotId(data.game);
  const current = loadAllSaveSlots();
  const existing = current[autoKey];
  if (
    existing &&
    data.runId &&
    existing.data.runId &&
    existing.data.runId !== data.runId
  ) {
    archiveAutosaveIfDifferent(data.game, data.runId);
  }
  const label = data.game === 'crown-hex' ? 'Crown Hex Autosave' : 'Banner Clash Autosave';
  const res = writeSaveSlotSafe(autoKey, label, data, { isAutosave: true, isArchive: false });
  return { ok: res.ok, error: res.error, slots: res.slots };
}

export function deleteSaveSlot(slotId: string): Record<string, SaveSlotEntry> {
  const all = loadAllSaveSlots();
  if (isAllowedSlotId(slotId)) {
    delete all[slotId];
  }
  persistAllSaves(all);
  return all;
}

export function runStorageIntegrityCheck(): IntegrityCheckReport {
  const slots = loadAllSaveSlots();
  let verifiedSlots = 0;
  let unverifiedSlots = 0;
  const corruptedKeys: string[] = [];

  for (const [k, entry] of Object.entries(slots)) {
    if (!entry.integrityHash) {
      unverifiedSlots += 1;
      continue;
    }
    const ok = verifyIntegrityHash(JSON.stringify(entry.data), entry.integrityHash);
    if (ok) verifiedSlots += 1;
    else corruptedKeys.push(k);
  }

  const stats = loadStats();
  let recordsValid = true;
  if (stats.integrityHash) {
    const { integrityHash, ...rest } = stats;
    recordsValid = verifyIntegrityHash(JSON.stringify(rest), integrityHash);
  }

  let roomCodeValid = true;
  try {
    const rawRoom = localStorage.getItem('twinforge_coop_room_v1');
    if (rawRoom) {
      const parsed = stripUnsafeKeys(JSON.parse(rawRoom)) as { roomCode?: string };
      roomCodeValid = typeof parsed.roomCode === 'string' && isValidRoomCode(parsed.roomCode);
    }
  } catch {
    roomCodeValid = false;
  }

  return {
    checkedAt: new Date().toISOString(),
    saveSlotsChecked: Object.keys(slots).length,
    verifiedSlots,
    unverifiedSlots,
    corruptedKeys,
    recordsValid,
    roomCodeValid,
  };
}

export function repairCorruptedSlots(keys: string[]): void {
  const all = loadAllSaveSlots();
  for (const k of keys) {
    if (isAllowedSlotId(k)) delete all[k];
  }
  persistAllSaves(all);
}

/**
 * Clears cached player saves and match history when switching to a different
 * signed-in account on the same browser so Player B never sees Player A's cache.
 */
export function clearLocalPlayerCache(): void {
  try {
    localStorage.removeItem(SAVES_KEY);
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getAutosaveEntry(game: 'crown-hex' | 'banner-clash'): SaveSlotEntry | null {
  const all = loadAllSaveSlots();
  return all[getAutosaveSlotId(game)] ?? null;
}

