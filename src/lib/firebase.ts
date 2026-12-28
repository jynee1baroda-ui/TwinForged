import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function formatGoogleSignInError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  const msg = error instanceof Error ? error.message : String(error ?? '');
  const tag = code || msg;
  const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';

  if (tag.includes('auth/unauthorized-domain')) {
    return `Google Sign-In is not yet authorized for "${host}". Ask the host to add it under Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (tag.includes('auth/popup-blocked')) {
    return 'Your browser blocked the Google sign-in popup. Allow popups for this site and click again.';
  }
  if (tag.includes('auth/popup-closed-by-user')) {
    return 'Sign-in window was closed before completing. Click below whenever you’re ready.';
  }
  if (tag.includes('auth/cancelled-popup-request')) {
    return 'Another sign-in popup was already open. Please try again.';
  }
  if (tag.includes('auth/operation-not-allowed')) {
    return 'Google Sign-In provider is disabled in Firebase Console. Enable Google under Authentication → Sign-in method.';
  }
  if (tag.includes('auth/network-request-failed')) {
    return 'Network error contacting Google sign-in. Check your connection or ad blocker and retry.';
  }
  if (tag.includes('auth/web-storage-unsupported')) {
    return 'Your browser is blocking storage/cookies needed for Google Sign-In. Try enabling third-party cookies or opening in a standard tab.';
  }
  if (tag.includes('auth/internal-error')) {
    return `Google Sign-In hit an internal error (${code || 'unknown'}). Please refresh and try again.`;
  }
  return `Could not complete Google sign-in${code ? ` (${code})` : ''}. Please try again.`;
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export { onAuthStateChanged };
export type { User };
