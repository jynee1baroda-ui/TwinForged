import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ItemId, OwnedUnit, StarRank } from '../games/crownHex/types';
import {
  CoopChatPing,
  CoopLiveRoomState,
  CoopPhase,
  CoopRoundResult,
  CoopSlot,
} from './coopProtocol';
import { OperationType, auth, db, handleFirestoreError } from './firebase';

export interface CloudCoopRoomSummary {
  roomCode: string;
  hostId: string;
  hostName: string;
  guestId: string;
  guestName: string;
  isAiPartner: boolean;
  phase: CoopPhase;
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
  prepEndsAt: number | null;
  pausedForPartner: boolean;
  lockedAllies: OwnedUnit[];
  lockedAugments: string[];
  lastResult: CoopRoundResult | null;
  feed: CoopChatPing[];
  updatedAtMs: number;
}

export interface CloudCombatReport {
  round: number;
  winner: 'a' | 'b' | 'draw';
  survivingAllies: number;
  survivingEnemies: number;
  enemyDamageUnits: { cost: number; star: number }[];
}

export interface CloudCoopPlayerSave {
  ownerId: string;
  roomCode: string;
  slot: CoopSlot;
  displayName: string;
  gold: number;
  level: number;
  xp: number;
  hpUpgrades: number;
  units: OwnedUnit[];
  bagItems: ItemId[];
  augments: string[];
  boonPickedRounds: number[];
  ready?: boolean;
  giftGoldSentTotal?: number;
  healUsedRound?: number;
  pingSeq?: number;
  pingText?: string;
  combatReport?: CloudCombatReport | null;
  updatedAtMs?: number;
}

function sanitizeUnitForFirestore(u: OwnedUnit): Record<string, unknown> {
  return {
    uid: String(u.uid || 'u').slice(0, 48),
    defId: String(u.defId || 'iron_guard').slice(0, 40),
    star: Math.max(1, Math.min(5, Math.floor(Number(u.star) || 1))) as StarRank,
    items: (Array.isArray(u.items) ? u.items : []).slice(0, 8).map(String),
    itemStars: (Array.isArray(u.itemStars) ? u.itemStars : u.items.map(() => 1))
      .slice(0, 8)
      .map((s) => Math.max(1, Math.min(5, Math.floor(Number(s) || 1)))),
    boardPos: u.boardPos
      ? {
          row: Math.max(0, Math.min(5, Math.floor(u.boardPos.row))),
          col: Math.max(0, Math.min(11, Math.floor(u.boardPos.col))),
        }
      : null,
    benchSlot:
      typeof u.benchSlot === 'number' && Number.isFinite(u.benchSlot)
        ? Math.max(0, Math.min(9, Math.floor(u.benchSlot)))
        : null,
  };
}

function sanitizeFeedForFirestore(feed: CoopChatPing[]): Record<string, unknown>[] {
  return feed.slice(-18).map((item) => ({
    id: String(item.id || 'f').slice(0, 32),
    slot: item.slot === 'guest' ? 'guest' : 'host',
    name: String(item.name || 'Arena').slice(0, 24),
    text: String(item.text || '').slice(0, 120),
    kind: item.kind === 'gift' || item.kind === 'ping' ? item.kind : 'system',
    at: Number(item.at) || Date.now(),
  }));
}

function sanitizeResultForFirestore(res: CoopRoundResult): Record<string, unknown> {
  return {
    round: Math.max(1, Math.floor(res.round)),
    winner: res.winner === 'a' || res.winner === 'b' ? res.winner : 'draw',
    survivingAllies: Math.max(0, Math.floor(res.survivingAllies)),
    survivingEnemies: Math.max(0, Math.floor(res.survivingEnemies)),
    damageTaken: Math.max(0, Math.floor(res.damageTaken)),
    teamHpAfter: Math.max(0, Math.floor(res.teamHpAfter)),
    goldAwarded: Math.max(0, Math.floor(res.goldAwarded)),
    streak: Math.floor(res.streak),
    healed: Math.max(0, Math.floor(res.healed)),
    at: Number(res.at) || Date.now(),
  };
}

function parseTimestampMs(val: unknown): number {
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function cleanDisplayName(raw: string, fallback: string): string {
  const cleaned = raw.trim().slice(0, 24);
  return cleaned.length > 0 ? cleaned : fallback;
}

function parseRoomSnapshot(codeFallback: string, d: Record<string, unknown>): CloudCoopRoomSummary {
  const rawPrepEnds = typeof d.prepEndsAt === 'number' && d.prepEndsAt > 0 ? d.prepEndsAt : null;
  const rawRes = d.lastResult && typeof d.lastResult === 'object' ? (d.lastResult as Record<string, unknown>) : null;
  const lastResult: CoopRoundResult | null = rawRes
    ? {
        round: Number(rawRes.round) || 1,
        winner: rawRes.winner === 'a' || rawRes.winner === 'b' ? rawRes.winner : 'draw',
        survivingAllies: Number(rawRes.survivingAllies) || 0,
        survivingEnemies: Number(rawRes.survivingEnemies) || 0,
        damageTaken: Number(rawRes.damageTaken) || 0,
        teamHpAfter: Number(rawRes.teamHpAfter) || 0,
        goldAwarded: Number(rawRes.goldAwarded) || 0,
        streak: Number(rawRes.streak) || 0,
        healed: Number(rawRes.healed) || 0,
        at: Number(rawRes.at) || Date.now(),
      }
    : null;

  const aiNamesRaw = Array.isArray(d.aiNames) ? d.aiNames : [];
  return {
    roomCode: String(d.roomCode || codeFallback),
    hostId: String(d.hostId || ''),
    hostName: String(d.hostName || 'Host'),
    guestId: String(d.guestId || ''),
    guestName: String(d.guestName || ''),
    isAiPartner: Boolean(d.isAiPartner),
    phase: (d.phase as CoopPhase) || 'prep',
    round: Number(d.round) || 1,
    endless: Boolean(d.endless),
    teamHp: typeof d.teamHp === 'number' ? d.teamHp : 120,
    maxTeamHp: typeof d.maxTeamHp === 'number' && d.maxTeamHp > 0 ? d.maxTeamHp : 120,
    streak: Number(d.streak) || 0,
    wins: Number(d.wins) || 0,
    losses: Number(d.losses) || 0,
    combatSeed: Number(d.combatSeed) || 12345,
    aiNames: [
      String(aiNamesRaw[0] || 'AI Legion 1'),
      String(aiNamesRaw[1] || 'AI Legion 2'),
    ],
    aiWaveLeft: (Array.isArray(d.aiWaveLeft) ? d.aiWaveLeft : []) as OwnedUnit[],
    aiWaveRight: (Array.isArray(d.aiWaveRight) ? d.aiWaveRight : []) as OwnedUnit[],
    prepEndsAt: rawPrepEnds,
    pausedForPartner: Boolean(d.pausedForPartner),
    lockedAllies: (Array.isArray(d.lockedAllies) ? d.lockedAllies : []) as OwnedUnit[],
    lockedAugments: (Array.isArray(d.lockedAugments) ? d.lockedAugments : []) as string[],
    lastResult,
    feed: (Array.isArray(d.feed) ? d.feed : []) as CoopChatPing[],
    updatedAtMs: parseTimestampMs(d.updatedAt),
  };
}

function parsePlayerSnapshot(
  codeFallback: string,
  uidFallback: string,
  d: Record<string, unknown>
): CloudCoopPlayerSave {
  const rawReport =
    d.combatReport && typeof d.combatReport === 'object'
      ? (d.combatReport as Record<string, unknown>)
      : null;
  const combatReport: CloudCombatReport | null = rawReport
    ? {
        round: Number(rawReport.round) || 0,
        winner: rawReport.winner === 'a' || rawReport.winner === 'b' ? rawReport.winner : 'draw',
        survivingAllies: Number(rawReport.survivingAllies) || 0,
        survivingEnemies: Number(rawReport.survivingEnemies) || 0,
        enemyDamageUnits: Array.isArray(rawReport.enemyDamageUnits)
          ? (rawReport.enemyDamageUnits as { cost: number; star: number }[])
          : [],
      }
    : null;

  return {
    ownerId: String(d.ownerId || uidFallback),
    roomCode: String(d.roomCode || codeFallback),
    slot: d.slot === 'guest' ? 'guest' : 'host',
    displayName: String(d.displayName || 'Player'),
    gold: typeof d.gold === 'number' ? d.gold : 10,
    level: Number(d.level) || 1,
    xp: Number(d.xp) || 0,
    hpUpgrades: Number(d.hpUpgrades) || 0,
    units: (Array.isArray(d.units) ? d.units : []) as OwnedUnit[],
    bagItems: (Array.isArray(d.bagItems) ? d.bagItems : []) as ItemId[],
    augments: (Array.isArray(d.augments) ? d.augments : []) as string[],
    boonPickedRounds: (Array.isArray(d.boonPickedRounds) ? d.boonPickedRounds : []) as number[],
    ready: Boolean(d.ready),
    giftGoldSentTotal: Number(d.giftGoldSentTotal) || 0,
    healUsedRound: Number(d.healUsedRound) || 0,
    pingSeq: Number(d.pingSeq) || 0,
    pingText: typeof d.pingText === 'string' ? d.pingText : '',
    combatReport,
    updatedAtMs: parseTimestampMs(d.updatedAt),
  };
}

export async function saveCoopRoomToCloud(
  state: CoopLiveRoomState,
  yourSlot: CoopSlot
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const code = state.code.trim().toUpperCase();
  const path = `coopRooms/${code}`;
  const ref = doc(db, 'coopRooms', code);

  try {
    const existing = await getDoc(ref);
    const guestName = state.guest?.name ? cleanDisplayName(state.guest.name, '') : '';
    const isAiPartner = Boolean(state.guest?.isAiPartner);
    const aiNames = [
      String(state.aiNames[0] || 'AI Legion 1').slice(0, 24),
      String(state.aiNames[1] || 'AI Legion 2').slice(0, 24),
    ];
    const sharedPatch: Record<string, unknown> = {
      hostName: cleanDisplayName(state.host.name, 'Host'),
      guestName: guestName.slice(0, 24),
      isAiPartner,
      phase: state.phase,
      round: Math.max(1, Math.min(200, Math.floor(state.round))),
      endless: Boolean(state.endless),
      teamHp: Math.max(0, Math.min(1000, Math.floor(state.teamHp))),
      maxTeamHp: Math.max(1, Math.min(1000, Math.floor(state.maxTeamHp))),
      streak: Math.max(-100, Math.min(100, Math.floor(state.streak))),
      wins: Math.max(0, Math.min(200, Math.floor(state.wins))),
      losses: Math.max(0, Math.min(200, Math.floor(state.losses))),
      combatSeed: Math.max(0, Math.floor(state.combatSeed || 0)),
      aiNames,
      aiWaveLeft: state.aiWaveLeft.slice(0, 16).map(sanitizeUnitForFirestore),
      aiWaveRight: state.aiWaveRight.slice(0, 16).map(sanitizeUnitForFirestore),
      prepEndsAt: state.prepEndsAt && state.prepEndsAt > 0 ? Math.floor(state.prepEndsAt) : 0,
      pausedForPartner: Boolean(state.pausedForPartner),
      lockedAllies: state.lockedAllies.slice(0, 32).map(sanitizeUnitForFirestore),
      lockedAugments: state.lockedAugments.slice(0, 16).map(String),
      feed: sanitizeFeedForFirestore(state.feed),
      updatedAt: serverTimestamp(),
    };
    if (state.lastResult) {
      sharedPatch.lastResult = sanitizeResultForFirestore(state.lastResult);
    }

    if (!existing.exists()) {
      if (yourSlot !== 'host') return;
      await setDoc(ref, {
        roomCode: code,
        hostId: user.uid,
        guestId: '',
        ...sharedPatch,
        createdAt: serverTimestamp(),
      });
      return;
    }

    const data = existing.data();
    const isHost = data.hostId === user.uid;
    const isGuest = data.guestId === user.uid;

    if (!isHost && !isGuest) {
      if (data.guestId === '' && yourSlot === 'guest') {
        await updateDoc(ref, {
          guestId: user.uid,
          guestName: cleanDisplayName(state.guest?.name || user.displayName || 'Friend', 'Friend'),
          isAiPartner: false,
          updatedAt: serverTimestamp(),
        });
      }
      return;
    }

    // Preserve a real cloud-joined guest if local host snapshot still didn't have their name
    const existingGuestId = String(data.guestId || '');
    if (existingGuestId && !sharedPatch.guestName && typeof data.guestName === 'string' && data.guestName) {
      sharedPatch.guestName = data.guestName;
      sharedPatch.isAiPartner = Boolean(data.isAiPartner);
    }

    await updateDoc(ref, {
      ...sharedPatch,
      guestId: existingGuestId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCoopPlayerToCloud(save: CloudCoopPlayerSave): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || save.ownerId !== user.uid) return;
  const code = save.roomCode.trim().toUpperCase();
  const path = `coopRooms/${code}/players/${user.uid}`;
  const ref = doc(db, 'coopRooms', code, 'players', user.uid);

  try {
    const existing = await getDoc(ref);
    const payload: Record<string, unknown> = {
      displayName: cleanDisplayName(save.displayName, 'Player'),
      gold: Math.max(0, Math.min(9999, Math.floor(save.gold))),
      level: Math.max(1, Math.min(18, Math.floor(save.level))),
      xp: Math.max(0, Math.min(999, Math.floor(save.xp))),
      hpUpgrades: Math.max(0, Math.min(20, Math.floor(save.hpUpgrades))),
      units: save.units.slice(0, 32).map(sanitizeUnitForFirestore),
      bagItems: save.bagItems.slice(0, 16).map(String),
      augments: save.augments.slice(0, 16).map(String),
      boonPickedRounds: save.boonPickedRounds.slice(0, 16).map((n) => Math.max(1, Math.floor(n))),
      updatedAt: serverTimestamp(),
    };
    if (typeof save.ready === 'boolean') payload.ready = save.ready;
    if (typeof save.giftGoldSentTotal === 'number') {
      payload.giftGoldSentTotal = Math.max(0, Math.min(10000, Math.floor(save.giftGoldSentTotal)));
    }
    if (typeof save.healUsedRound === 'number') {
      payload.healUsedRound = Math.max(0, Math.min(200, Math.floor(save.healUsedRound)));
    }
    if (typeof save.pingSeq === 'number') {
      payload.pingSeq = Math.max(0, Math.min(100000, Math.floor(save.pingSeq)));
    }
    if (typeof save.pingText === 'string') {
      payload.pingText = save.pingText.slice(0, 60);
    }
    if (save.combatReport) {
      payload.combatReport = save.combatReport;
    }

    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: user.uid,
        roomCode: code,
        slot: save.slot,
        ...payload,
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCoopRoomFromCloud(
  roomCode: string
): Promise<CloudCoopRoomSummary | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;
  const code = roomCode.trim().toUpperCase();
  if (!/^TF-([A-Z0-9]{4}|[A-Z0-9]{8})$/.test(code)) return null;
  const path = `coopRooms/${code}`;
  try {
    const snap = await getDoc(doc(db, 'coopRooms', code));
    if (!snap.exists()) return null;
    return parseRoomSnapshot(code, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function joinCoopRoomViaCloud(
  roomCode: string,
  guestNameRaw: string
): Promise<
  | { ok: true; slot: CoopSlot; room: CloudCoopRoomSummary }
  | { ok: false; error: string }
> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return { ok: false, error: 'Please sign in with Google to join live rooms across devices.' };
  }
  const code = roomCode.trim().toUpperCase();
  if (!/^TF-([A-Z0-9]{4}|[A-Z0-9]{8})$/.test(code)) {
    return { ok: false, error: 'Enter a valid code like TF-4K9A7M2Q.' };
  }
  const path = `coopRooms/${code}`;
  const ref = doc(db, 'coopRooms', code);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { ok: false, error: `Live room ${code} not found or expired.` };
    }
    const parsed = parseRoomSnapshot(code, snap.data() as Record<string, unknown>);
    const cleanGuest = cleanDisplayName(guestNameRaw, user.displayName || 'Friend');

    if (parsed.hostId === user.uid) {
      return { ok: true, slot: 'host', room: parsed };
    }
    if (parsed.guestId === user.uid) {
      return { ok: true, slot: 'guest', room: parsed };
    }
    if (parsed.guestId === '') {
      await updateDoc(ref, {
        guestId: user.uid,
        guestName: cleanGuest,
        isAiPartner: false,
        updatedAt: serverTimestamp(),
      });
      return {
        ok: true,
        slot: 'guest',
        room: {
          ...parsed,
          guestId: user.uid,
          guestName: cleanGuest,
          isAiPartner: false,
        },
      };
    }
    return { ok: false, error: `Room ${code} already has two players joined.` };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeCoopRoomAndPlayers(
  roomCode: string,
  callbacks: {
    onRoom: (room: CloudCoopRoomSummary | null) => void;
    onPlayers: (players: CloudCoopPlayerSave[]) => void;
    onError?: (err: unknown) => void;
  }
): () => void {
  const user = auth.currentUser;
  const code = roomCode.trim().toUpperCase();
  if (!user || !user.emailVerified || !/^TF-([A-Z0-9]{4}|[A-Z0-9]{8})$/.test(code)) {
    return () => {};
  }

  const unsubRoom = onSnapshot(
    doc(db, 'coopRooms', code),
    (snap) => {
      if (!snap.exists()) {
        callbacks.onRoom(null);
        return;
      }
      callbacks.onRoom(parseRoomSnapshot(code, snap.data() as Record<string, unknown>));
    },
    (err) => callbacks.onError?.(err)
  );

  const unsubPlayers = onSnapshot(
    collection(db, 'coopRooms', code, 'players'),
    (snap) => {
      const list: CloudCoopPlayerSave[] = [];
      snap.forEach((docSnap) => {
        list.push(parsePlayerSnapshot(code, docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      callbacks.onPlayers(list);
    },
    (err) => callbacks.onError?.(err)
  );

  return () => {
    unsubRoom();
    unsubPlayers();
  };
}

export async function loadMyCoopPlayerSave(
  roomCode: string
): Promise<CloudCoopPlayerSave | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;
  const code = roomCode.trim().toUpperCase();
  const path = `coopRooms/${code}/players/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'coopRooms', code, 'players', user.uid));
    if (!snap.exists()) return null;
    return parsePlayerSnapshot(code, user.uid, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function listMySavedCoopRooms(): Promise<CloudCoopRoomSummary[]> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return [];
  const path = 'coopRooms';
  try {
    const [hostSnap, guestSnap] = await Promise.all([
      getDocs(query(collection(db, 'coopRooms'), where('hostId', '==', user.uid), limit(10))),
      getDocs(query(collection(db, 'coopRooms'), where('guestId', '==', user.uid), limit(10))),
    ]);
    const map = new Map<string, CloudCoopRoomSummary>();
    for (const snap of [hostSnap, guestSnap]) {
      snap.forEach((docSnap) => {
        const parsed = parseRoomSnapshot(docSnap.id, docSnap.data() as Record<string, unknown>);
        map.set(parsed.roomCode, parsed);
      });
    }
    return [...map.values()].sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteCoopRoomFromCloud(roomCode: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const code = roomCode.trim().toUpperCase();
  const path = `coopRooms/${code}`;
  try {
    await deleteDoc(doc(db, 'coopRooms', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
