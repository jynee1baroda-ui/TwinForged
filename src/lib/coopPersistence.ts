import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ItemId, OwnedUnit, StarRank } from '../games/crownHex/types';
import { CoopLiveRoomState, CoopPhase, CoopSlot } from './coopProtocol';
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
  updatedAtMs: number;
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

function parseTimestampMs(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function cleanDisplayName(raw: string, fallback: string): string {
  const cleaned = raw.trim().slice(0, 24);
  return cleaned.length > 0 ? cleaned : fallback;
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
    const sharedPatch = {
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
      updatedAt: serverTimestamp(),
    };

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
      // Guest claiming an open seat for the first time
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

    await updateDoc(ref, {
      ...sharedPatch,
      guestId: String(data.guestId || ''),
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
    const payload = {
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
    const d = snap.data();
    return {
      roomCode: String(d.roomCode || code),
      hostId: String(d.hostId || ''),
      hostName: String(d.hostName || 'Host'),
      guestId: String(d.guestId || ''),
      guestName: String(d.guestName || ''),
      isAiPartner: Boolean(d.isAiPartner),
      phase: (d.phase as CoopPhase) || 'prep',
      round: Number(d.round) || 1,
      endless: Boolean(d.endless),
      teamHp: Number(d.teamHp) || 120,
      maxTeamHp: Number(d.maxTeamHp) || 120,
      streak: Number(d.streak) || 0,
      wins: Number(d.wins) || 0,
      losses: Number(d.losses) || 0,
      combatSeed: Number(d.combatSeed) || 12345,
      aiNames: [
        String(d.aiNames?.[0] || 'AI Legion 1'),
        String(d.aiNames?.[1] || 'AI Legion 2'),
      ],
      aiWaveLeft: (Array.isArray(d.aiWaveLeft) ? d.aiWaveLeft : []) as OwnedUnit[],
      aiWaveRight: (Array.isArray(d.aiWaveRight) ? d.aiWaveRight : []) as OwnedUnit[],
      updatedAtMs: parseTimestampMs(d.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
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
    const d = snap.data();
    return {
      ownerId: String(d.ownerId || user.uid),
      roomCode: String(d.roomCode || code),
      slot: d.slot === 'guest' ? 'guest' : 'host',
      displayName: String(d.displayName || 'Player'),
      gold: Number(d.gold) || 10,
      level: Number(d.level) || 1,
      xp: Number(d.xp) || 0,
      hpUpgrades: Number(d.hpUpgrades) || 0,
      units: (Array.isArray(d.units) ? d.units : []) as OwnedUnit[],
      bagItems: (Array.isArray(d.bagItems) ? d.bagItems : []) as ItemId[],
      augments: (Array.isArray(d.augments) ? d.augments : []) as string[],
      boonPickedRounds: (Array.isArray(d.boonPickedRounds) ? d.boonPickedRounds : []) as number[],
    };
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
        const d = docSnap.data();
        const code = String(d.roomCode || docSnap.id);
        map.set(code, {
          roomCode: code,
          hostId: String(d.hostId || ''),
          hostName: String(d.hostName || 'Host'),
          guestId: String(d.guestId || ''),
          guestName: String(d.guestName || ''),
          isAiPartner: Boolean(d.isAiPartner),
          phase: (d.phase as CoopPhase) || 'prep',
          round: Number(d.round) || 1,
          endless: Boolean(d.endless),
          teamHp: Number(d.teamHp) || 120,
          maxTeamHp: Number(d.maxTeamHp) || 120,
          streak: Number(d.streak) || 0,
          wins: Number(d.wins) || 0,
          losses: Number(d.losses) || 0,
          combatSeed: Number(d.combatSeed) || 12345,
          aiNames: [
            String(d.aiNames?.[0] || 'AI Legion 1'),
            String(d.aiNames?.[1] || 'AI Legion 2'),
          ],
          aiWaveLeft: (Array.isArray(d.aiWaveLeft) ? d.aiWaveLeft : []) as OwnedUnit[],
          aiWaveRight: (Array.isArray(d.aiWaveRight) ? d.aiWaveRight : []) as OwnedUnit[],
          updatedAtMs: parseTimestampMs(d.updatedAt),
        });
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
