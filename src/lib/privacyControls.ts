import { deleteUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from './firebase';
import { clearLocalPlayerCache, loadAllSaveSlots, loadStats } from './storage';
import { loadProgression } from './progression';
import { loadPreferences } from './preferences';

/**
 * Builds and downloads a privacy-safe JSON export of the player's gameplay data.
 * Intentionally excludes email addresses and raw internal authentication tokens.
 */
export async function exportGameplayDataJson(): Promise<{ saveCount: number; matchCount: number }> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required to export gameplay data.');

  let cloudSaves: unknown[] = [];
  let matches: unknown[] = [];
  let backupsCount = 0;

  try {
    const [savesSnap, matchesSnap, backupsSnap] = await Promise.all([
      getDocs(query(collection(db, 'users', user.uid, 'saves'), where('ownerId', '==', user.uid), limit(50))),
      getDocs(query(collection(db, 'users', user.uid, 'matches'), where('ownerId', '==', user.uid), limit(100))),
      getDocs(query(collection(db, 'users', user.uid, 'backups'), where('ownerId', '==', user.uid), limit(50))),
    ]);
    cloudSaves = savesSnap.docs.map((d) => {
      const { ownerId: _o, ...rest } = d.data();
      return { slotId: d.id, ...rest };
    });
    matches = matchesSnap.docs.map((d) => {
      const { ownerId: _o, ...rest } = d.data();
      return { matchId: d.id, ...rest };
    });
    backupsCount = backupsSnap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${user.uid}`);
  }

  const exportPayload = {
    app: 'Twinforge Arena',
    exportedAt: new Date().toISOString(),
    privacyNote: 'Gameplay-only export. No email address, passwords, or advertising identifiers are included.',
    progression: loadProgression(),
    preferences: loadPreferences(),
    localStats: loadStats(),
    localSaves: loadAllSaveSlots(),
    cloudSaves,
    matchHistory: matches,
    recoveryBackupCount: backupsCount,
  };

  const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `twinforge-gameplay-data-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  return { saveCount: cloudSaves.length, matchCount: matches.length };
}

/**
 * Deletes the signed-in player's Firestore profile, saves, backups, match history,
 * hosted/guest co-op records, and local browser caches.
 */
export async function deleteAllPlayerGameData(): Promise<{ deletedDocs: number }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Verified sign-in required to delete your saved game data.');
  }
  const uid = user.uid;
  let deletedDocs = 0;

  try {
    // 1. Delete subcollection documents (saves, backups, matches)
    for (const sub of ['saves', 'backups', 'matches'] as const) {
      const snap = await getDocs(
        query(collection(db, 'users', uid, sub), where('ownerId', '==', uid), limit(100))
      );
      for (const d of snap.docs) {
        await deleteDoc(doc(db, 'users', uid, sub, d.id));
        deletedDocs += 1;
      }
    }

    // 2. Delete hosted co-op rooms and player's own seat doc inside them
    const hostedRooms = await getDocs(
      query(collection(db, 'coopRooms'), where('hostId', '==', uid), limit(25))
    );
    for (const r of hostedRooms.docs) {
      try {
        await deleteDoc(doc(db, 'coopRooms', r.id, 'players', uid));
        deletedDocs += 1;
      } catch {
        // player seat doc may not exist
      }
      await deleteDoc(doc(db, 'coopRooms', r.id));
      deletedDocs += 1;
    }

    // 2b. Delete player's own seat doc from friends' co-op rooms where they joined as guest
    const guestRooms = await getDocs(
      query(collection(db, 'coopRooms'), where('guestId', '==', uid), limit(25))
    );
    for (const r of guestRooms.docs) {
      try {
        await deleteDoc(doc(db, 'coopRooms', r.id, 'players', uid));
        deletedDocs += 1;
      } catch {
        // guest seat doc may not exist
      }
    }

    // 3. Delete private marker and main profile
    for (const [sub, id] of [
      ['private', 'account'],
      ['profile', 'main'],
    ] as const) {
      try {
        await deleteDoc(doc(db, 'users', uid, sub, id));
        deletedDocs += 1;
      } catch {
        // doc may not exist yet
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }

  clearLocalPlayerCache();
  try {
    localStorage.removeItem('twinforge_coop_room_v1');
    sessionStorage.removeItem('twinforge_coop_session_id_v1');
  } catch {
    // ignore
  }
  return { deletedDocs };
}

/**
 * Optionally removes the player's Firebase Auth identity record after Firestore data is wiped.
 * Gracefully reports when Firebase requires a fresh login before deleting the auth record.
 */
export async function deleteAuthAccountIfRequested(): Promise<{ ok: boolean; needsRecentLogin?: boolean }> {
  const user = auth.currentUser;
  if (!user) return { ok: true };
  try {
    await deleteUser(user);
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('requires-recent-login')) {
      return { ok: false, needsRecentLogin: true };
    }
    return { ok: false };
  }
}
