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
  where,
} from 'firebase/firestore';
import {
  OperationType,
  User,
  db,
  handleFirestoreError,
} from './firebase';
import {
  CURRENT_SCHEMA_VERSION,
  PlayerProgression,
  cloneProgression,
  loadProgression,
  normalizeProgression,
  saveProgressionLocal,
} from './progression';
import {
  BannerClashSaveData,
  CrownHexSaveData,
  MatchRecord,
  SaveSlotEntry,
  loadAllSaveSlots,
  writeSaveSlotSafe,
} from './storage';
import { computeIntegrityHash, sanitizeDisplayName, stripUnsafeKeys } from './integrity';

export type CloudSyncState =
  | 'signed-out'
  | 'loading'
  | 'synced'
  | 'saving'
  | 'queued'
  | 'error';

export interface CloudBackupEntry {
  backupId: string;
  sourceSlotId: string;
  reason: 'new-game' | 'overwrite' | 'manual' | 'migration';
  label: string;
  game: 'crown-hex' | 'banner-clash';
  summary: string;
  saveVersion: number;
  savedAt: string;
  data: CrownHexSaveData | BannerClashSaveData;
}

interface QueuedOp {
  id: string;
  attempts: number;
  run: () => Promise<void>;
}

const MAX_RETRIES = 3;
const queue: QueuedOp[] = [];
let flushing = false;
let syncState: CloudSyncState = 'signed-out';
let lastSyncTime: string | null = null;
let lastSyncError: string | null = null;
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) fn();
}

export function subscribeCloudSync(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getCloudSyncSnapshot() {
  return {
    state: syncState,
    queuedCount: queue.length,
    lastSyncTime,
    lastSyncError,
  };
}

function setSyncState(next: CloudSyncState, err: string | null = null) {
  syncState = next;
  lastSyncError = err;
  if (next === 'synced') lastSyncTime = new Date().toISOString();
  notify();
}

function enqueue(id: string, run: () => Promise<void>) {
  // Replace duplicate pending write for same doc id so rapid updates batch cleanly
  const idx = queue.findIndex((q) => q.id === id);
  if (idx >= 0) queue.splice(idx, 1);
  queue.push({ id, attempts: 0, run });
  setSyncState(navigator.onLine ? 'saving' : 'queued');
  void flushQueue();
}

async function flushQueue() {
  if (flushing || queue.length === 0) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    setSyncState('queued');
    return;
  }
  flushing = true;
  while (queue.length > 0) {
    const job = queue[0];
    try {
      await job.run();
      queue.shift();
    } catch (error) {
      job.attempts += 1;
      if (job.attempts >= MAX_RETRIES) {
        queue.shift();
        setSyncState('error', error instanceof Error ? error.message : 'Sync failed');
      } else {
        setSyncState('queued');
        await new Promise((r) => setTimeout(r, 600 * job.attempts));
      }
    }
  }
  flushing = false;
  if (syncState !== 'error') {
    setSyncState('synced');
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    if (queue.length > 0) void flushQueue();
  });
}

function sanitizeForFirestore<T>(val: T): T {
  const stripped = stripUnsafeKeys(val);
  return JSON.parse(
    JSON.stringify(stripped, (_k, v) => (v === undefined ? null : v))
  ) as T;
}

function buildProfileDoc(
  uid: string,
  prog: PlayerProgression,
  isCreate: boolean
): Record<string, unknown> {
  const clean = normalizeProgression(prog);
  const base: Record<string, unknown> = {
    ownerId: uid,
    displayName: sanitizeDisplayName(clean.displayName, 'Player'),
    avatarColor: clean.avatarColor,
    xp: clean.xp,
    level: clean.level,
    forgeXp: clean.forgeXp,
    forgeLevel: clean.forgeLevel,
    forgePity: clean.forgePity,
    shards: clean.shards,
    materials: sanitizeForFirestore(clean.materials),
    unlockedTitles: clean.unlockedTitles.slice(0, 40),
    discoveredUnits: clean.discoveredUnits.slice(0, 80),
    discoveredItems: clean.discoveredItems.slice(0, 60),
    completedQuests: clean.completedQuests.slice(0, 80),
    claimedMilestones: clean.claimedMilestones.slice(0, 60),
    achievements: clean.achievements.slice(0, 60),
    questProgress: sanitizeForFirestore(clean.questProgress),
    stats: sanitizeForFirestore(clean.stats),
    preferences: sanitizeForFirestore(clean.preferences),
    schemaVersion: CURRENT_SCHEMA_VERSION,
    saveVersion: Math.max(1, clean.saveVersion),
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    base.createdAt = serverTimestamp();
  }
  return base;
}

/**
 * Ensures the signed-in player has an isolated Firestore profile and private account doc.
 * NEVER silently replaces an existing cloud profile with a fresh character.
 */
export async function syncOrBootstrapCloudProfile(
  user: User,
  allowLocalSeed = true
): Promise<{ profile: PlayerProgression; isNewAccount: boolean }> {
  setSyncState('loading');
  const profilePath = `users/${user.uid}/profile/main`;
  const privatePath = `users/${user.uid}/private/account`;
  try {
    const profileRef = doc(db, 'users', user.uid, 'profile', 'main');
    const snap = await getDoc(profileRef);

    // Ensure minimal account marker exists without storing email/PII
    const privateRef = doc(db, 'users', user.uid, 'private', 'account');
    const privSnap = await getDoc(privateRef);
    if (!privSnap.exists()) {
      await setDoc(privateRef, {
        ownerId: user.uid,
        email: '',
        provider: (user.providerData?.[0]?.providerId ?? 'google.com').slice(0, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (snap.exists()) {
      const remoteRaw = snap.data() as Partial<PlayerProgression>;
      const remote = normalizeProgression(remoteRaw);
      if (allowLocalSeed) {
        const local = loadProgression();
        // Preserve cloud progression as source of truth on returning sign-in
        const chosen =
          remote.saveVersion >= local.saveVersion || remote.level > local.level || remote.xp > local.xp
            ? remote
            : { ...local, saveVersion: Math.max(remote.saveVersion + 1, local.saveVersion) };
        saveProgressionLocal(chosen);
        setSyncState('synced');
        return { profile: chosen, isNewAccount: false };
      }
      saveProgressionLocal(remote);
      setSyncState('synced');
      return { profile: remote, isNewAccount: false };
    }

    // First-ever cloud profile: seed from local progression only if it belongs to this player/guest
    const localSeed = allowLocalSeed
      ? cloneProgression(loadProgression())
      : normalizeProgression({});
    if (user.displayName) {
      localSeed.displayName = sanitizeDisplayName(user.displayName, localSeed.displayName);
    }
    localSeed.saveVersion = 1;
    await setDoc(profileRef, buildProfileDoc(user.uid, localSeed, true));
    saveProgressionLocal(localSeed);
    setSyncState('synced');
    return { profile: localSeed, isNewAccount: true };
  } catch (error) {
    setSyncState('error', error instanceof Error ? error.message : 'Profile load failed');
    handleFirestoreError(
      error,
      OperationType.GET,
      `${profilePath} | ${privatePath}`
    );
  }
}

export function queueCloudProfileSave(user: User | null, prog: PlayerProgression) {
  saveProgressionLocal(prog);
  if (!user) return;
  const path = `users/${user.uid}/profile/main`;
  enqueue(`profile:${user.uid}`, async () => {
    try {
      const ref = doc(db, 'users', user.uid, 'profile', 'main');
      const existing = await getDoc(ref);
      const nextVersion = existing.exists()
        ? Math.max(prog.saveVersion, Number(existing.data()?.saveVersion ?? 1) + 1)
        : Math.max(1, prog.saveVersion);
      const payload = buildProfileDoc(
        user.uid,
        { ...prog, saveVersion: nextVersion },
        !existing.exists()
      );
      await setDoc(ref, payload, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  });
}

export async function loadCloudSavesIntoLocal(user: User): Promise<Record<string, SaveSlotEntry>> {
  const path = `users/${user.uid}/saves`;
  try {
    const q = query(
      collection(db, 'users', user.uid, 'saves'),
      where('ownerId', '==', user.uid),
      limit(60)
    );
    const snap = await getDocs(q);
    const merged = loadAllSaveSlots();
    for (const d of snap.docs) {
      const data = d.data() as {
        slotId?: string;
        label?: string;
        game?: 'crown-hex' | 'banner-clash';
        summary?: string;
        isAutosave?: boolean;
        isArchive?: boolean;
        integrityHash?: string;
        payload?: CrownHexSaveData | BannerClashSaveData;
        updatedAt?: { toDate?: () => Date };
      };
      if (!data.slotId || !data.payload || (data.game !== 'crown-hex' && data.game !== 'banner-clash')) {
        continue;
      }
      const remoteTime = data.updatedAt?.toDate?.()?.getTime?.() ?? Date.now();
      const existingLocal = merged[data.slotId];
      const localTime = existingLocal ? new Date(existingLocal.savedAt).getTime() : 0;
      if (!existingLocal || remoteTime >= localTime) {
        const cleanPayload = stripUnsafeKeys(data.payload);
        merged[data.slotId] = {
          slotId: data.slotId,
          label: sanitizeDisplayName(data.label ?? data.slotId, data.slotId),
          game: data.game,
          savedAt: new Date(remoteTime).toISOString(),
          summary: typeof data.summary === 'string' ? data.summary : '',
          isAutosave: !!data.isAutosave,
          isArchive: !!data.isArchive,
          integrityHash: data.integrityHash ?? computeIntegrityHash(JSON.stringify(cleanPayload)),
          data: cleanPayload,
        };
        writeSaveSlotSafe(data.slotId, merged[data.slotId].label, cleanPayload, {
          isAutosave: !!data.isAutosave,
          isArchive: !!data.isArchive,
        });
      }
    }
    setSyncState('synced');
    return merged;
  } catch (error) {
    setSyncState('error', error instanceof Error ? error.message : 'Save sync failed');
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function queueCloudSaveSlot(user: User | null, entry: SaveSlotEntry) {
  if (!user) return;
  const safeId = entry.slotId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'slot_1';
  const path = `users/${user.uid}/saves/${safeId}`;
  enqueue(`save:${user.uid}:${safeId}`, async () => {
    try {
      const ref = doc(db, 'users', user.uid, 'saves', safeId);
      const existing = await getDoc(ref);
      const nextVersion = existing.exists()
        ? Number(existing.data()?.saveVersion ?? 1) + 1
        : 1;
      const cleanPayload = sanitizeForFirestore(entry.data);
      const hash = entry.integrityHash ?? computeIntegrityHash(JSON.stringify(cleanPayload));
      const docData: Record<string, unknown> = {
        ownerId: user.uid,
        slotId: safeId,
        label: sanitizeDisplayName(entry.label, safeId).slice(0, 40),
        game: entry.game,
        summary: (entry.summary || '').slice(0, 160),
        isAutosave: !!entry.isAutosave,
        isArchive: !!entry.isArchive,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        saveVersion: nextVersion,
        integrityHash: hash.slice(0, 64),
        payload: cleanPayload,
        updatedAt: serverTimestamp(),
      };
      if (!existing.exists()) {
        docData.createdAt = serverTimestamp();
      }
      await setDoc(ref, docData, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  });
}

export function queueCloudDeleteSlot(user: User | null, slotId: string) {
  if (!user) return;
  const safeId = slotId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!safeId) return;
  const path = `users/${user.uid}/saves/${safeId}`;
  enqueue(`del:${user.uid}:${safeId}`, async () => {
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'saves', safeId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  });
}

export function queueCloudBackup(
  user: User | null,
  entry: SaveSlotEntry,
  reason: 'new-game' | 'overwrite' | 'manual' | 'migration'
) {
  if (!user) return;
  const backupId = `bk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `users/${user.uid}/backups/${backupId}`;
  enqueue(`backup:${backupId}`, async () => {
    try {
      const cleanPayload = sanitizeForFirestore(entry.data);
      const hash = entry.integrityHash ?? computeIntegrityHash(JSON.stringify(cleanPayload));
      await setDoc(doc(db, 'users', user.uid, 'backups', backupId), {
        ownerId: user.uid,
        sourceSlotId: entry.slotId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'auto',
        reason,
        label: sanitizeDisplayName(entry.label, 'Backup').slice(0, 40),
        game: entry.game,
        summary: (entry.summary || '').slice(0, 160),
        schemaVersion: CURRENT_SCHEMA_VERSION,
        saveVersion: 1,
        integrityHash: hash.slice(0, 64),
        payload: cleanPayload,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  });
}

export async function loadCloudBackups(user: User): Promise<CloudBackupEntry[]> {
  const path = `users/${user.uid}/backups`;
  try {
    const q = query(
      collection(db, 'users', user.uid, 'backups'),
      where('ownerId', '==', user.uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const raw = d.data() as {
          sourceSlotId?: string;
          reason?: CloudBackupEntry['reason'];
          label?: string;
          game?: 'crown-hex' | 'banner-clash';
          summary?: string;
          saveVersion?: number;
          payload?: CrownHexSaveData | BannerClashSaveData;
          createdAt?: { toDate?: () => Date };
        };
        if (!raw.payload || (raw.game !== 'crown-hex' && raw.game !== 'banner-clash')) return null;
        return {
          backupId: d.id,
          sourceSlotId: raw.sourceSlotId ?? 'auto',
          reason: raw.reason ?? 'manual',
          label: raw.label ?? 'Backup',
          game: raw.game,
          summary: raw.summary ?? '',
          saveVersion: raw.saveVersion ?? 1,
          savedAt: raw.createdAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
          data: stripUnsafeKeys(raw.payload),
        } satisfies CloudBackupEntry;
      })
      .filter((x): x is CloudBackupEntry => x !== null)
      .sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function clampMatchRecordForCloud(
  record: MatchRecord,
  xpEarned: number
) {
  const clampInt = (val: number | undefined, min: number, max: number, fallback = min) => {
    const n = Number.isFinite(val) ? Math.round(val as number) : fallback;
    return Math.max(min, Math.min(max, n));
  };
  const label = sanitizeDisplayName(record.winnerLabel, 'Match Result').slice(0, 40) || 'Match Result';
  return {
    game: record.game === 'banner-clash' ? ('banner-clash' as const) : ('crown-hex' as const),
    mode: record.mode,
    result: record.result,
    placement: clampInt(record.placement, 1, 16, 1),
    roundReached: clampInt(record.roundReached, 0, 200, 1),
    trophies: clampInt(record.trophies, 0, 50, 0),
    remainingHp: clampInt(record.remainingHp, 0, 500, 0),
    damageDealtTotal: clampInt(record.damageDealtTotal, 0, 1000000, 0),
    xpEarned: clampInt(xpEarned, 0, 100000, 0),
    winnerLabel: label,
    squadSummary: sanitizeForFirestore((record.squadSummary ?? []).slice(0, 8)),
  };
}

export function queueCloudMatchRecord(
  user: User | null,
  record: MatchRecord,
  xpEarned: number
) {
  if (!user) return;
  const matchId = `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `users/${user.uid}/matches/${matchId}`;
  const clamped = clampMatchRecordForCloud(record, xpEarned);
  enqueue(`match:${matchId}`, async () => {
    try {
      await setDoc(doc(db, 'users', user.uid, 'matches', matchId), {
        ownerId: user.uid,
        ...clamped,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  });
}

export function migrateAllLocalSavesToCloud(user: User): number {
  const all = Object.values(loadAllSaveSlots());
  for (const entry of all) {
    queueCloudSaveSlot(user, entry);
  }
  return all.length;
}
