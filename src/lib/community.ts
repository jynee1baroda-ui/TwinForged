import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, User, db, handleFirestoreError } from './firebase';
import { sanitizeDisplayName } from './integrity';

export type CommunityGameId = 'crown-hex' | 'banner-clash' | 'relic-blitz';

export interface LeaderboardEntry {
  ownerId: string;
  displayName: string;
  level: number;
  ladderTier: number;
  crownHexWins: number;
  bannerClashWins: number;
  relicBlitzBestWave: number;
  updatedAt?: string;
}

export interface SharedBuildEntry {
  id: string;
  ownerId: string;
  authorName: string;
  title: string;
  game: CommunityGameId;
  modeTag: string;
  squadCode: string;
  notes: string;
  votes: number;
  createdAt?: string;
}

function cleanText(raw: string, maxLen: number): string {
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function makeBuildId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `bld_${Date.now()}_${rand}`;
}

export async function fetchLeaderboard(
  sortField: 'ladderTier' | 'crownHexWins' | 'level' = 'ladderTier'
): Promise<LeaderboardEntry[]> {
  try {
    const q = query(
      collection(db, 'leaderboard'),
      orderBy(sortField, 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        ownerId: String(data.ownerId ?? d.id),
        displayName: String(data.displayName ?? 'Commander'),
        level: Number(data.level ?? 1),
        ladderTier: Number(data.ladderTier ?? 0),
        crownHexWins: Number(data.crownHexWins ?? 0),
        bannerClashWins: Number(data.bannerClashWins ?? 0),
        relicBlitzBestWave: Number(data.relicBlitzBestWave ?? 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'leaderboard');
  }
}

export async function syncMyLeaderboardEntry(
  user: User,
  entry: Omit<LeaderboardEntry, 'ownerId' | 'updatedAt'>
): Promise<void> {
  const ref = doc(db, 'leaderboard', user.uid);
  try {
    await setDoc(ref, {
      ownerId: user.uid,
      displayName: sanitizeDisplayName(entry.displayName || 'Commander'),
      level: Math.max(1, Math.min(200, Math.floor(entry.level || 1))),
      ladderTier: Math.max(0, Math.min(200, Math.floor(entry.ladderTier || 0))),
      crownHexWins: Math.max(0, Math.min(10000, Math.floor(entry.crownHexWins || 0))),
      bannerClashWins: Math.max(0, Math.min(10000, Math.floor(entry.bannerClashWins || 0))),
      relicBlitzBestWave: Math.max(0, Math.min(200, Math.floor(entry.relicBlitzBestWave || 0))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leaderboard/${user.uid}`);
  }
}

export async function fetchSharedBuilds(
  sortBy: 'votes' | 'updatedAt' = 'votes'
): Promise<SharedBuildEntry[]> {
  try {
    const q = query(
      collection(db, 'sharedBuilds'),
      orderBy(sortBy, 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const rawGame = String(data.game ?? 'crown-hex');
      const game: CommunityGameId =
        rawGame === 'banner-clash' || rawGame === 'relic-blitz' ? rawGame : 'crown-hex';
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? ''),
        authorName: String(data.authorName ?? 'Commander'),
        title: String(data.title ?? 'Untitled Build'),
        game,
        modeTag: String(data.modeTag ?? 'Standard'),
        squadCode: String(data.squadCode ?? ''),
        notes: String(data.notes ?? ''),
        votes: Number(data.votes ?? 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'sharedBuilds');
  }
}

export async function fetchMyVotedBuildIds(
  user: User,
  buildIds: string[]
): Promise<Set<string>> {
  const voted = new Set<string>();
  const checks = buildIds.slice(0, 25).map(async (id) => {
    try {
      const snap = await getDoc(doc(db, 'sharedBuilds', id, 'votes', user.uid));
      if (snap.exists()) voted.add(id);
    } catch {
      // Ignore individual lookup errors
    }
  });
  await Promise.all(checks);
  return voted;
}

export async function publishSharedBuild(
  user: User,
  input: {
    authorName: string;
    title: string;
    game: CommunityGameId;
    modeTag: string;
    squadCode: string;
    notes: string;
  }
): Promise<string> {
  const id = makeBuildId();
  const title = cleanText(input.title, 48);
  const modeTag = cleanText(input.modeTag || 'Standard', 24);
  const squadCode = cleanText(input.squadCode, 3600);
  const notes = cleanText(input.notes, 280);
  if (!title || !squadCode) {
    throw new Error('Title and squad code are required.');
  }
  const ref = doc(db, 'sharedBuilds', id);
  try {
    await setDoc(ref, {
      ownerId: user.uid,
      authorName: sanitizeDisplayName(input.authorName || 'Commander'),
      title,
      game: input.game,
      modeTag,
      squadCode,
      notes,
      votes: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `sharedBuilds/${id}`);
  }
}

export async function upvoteSharedBuild(user: User, buildId: string): Promise<void> {
  const buildRef = doc(db, 'sharedBuilds', buildId);
  const voteRef = doc(db, 'sharedBuilds', buildId, 'votes', user.uid);
  try {
    const batch = writeBatch(db);
    batch.set(voteRef, {
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });
    batch.update(buildRef, {
      votes: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `sharedBuilds/${buildId}`);
  }
}

export async function deleteSharedBuild(buildId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'sharedBuilds', buildId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `sharedBuilds/${buildId}`);
  }
}
