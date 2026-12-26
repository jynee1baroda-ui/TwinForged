/**
 * Twinforge Arena — Client-Side Integrity & Player Safety Utilities
 * Provides cryptographic IDs, strict input filtering, tamper-evident save
 * checksums, and safe JSON sanitization without external trackers.
 */

const PROFILE_KEY = 'twinforge_profile_v1';
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_PATTERN = /^TF-([A-Z0-9]{4}|[A-Z0-9]{8})$/;
export const MAX_SQUAD_CODE_LENGTH = 4096;

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const BLOCKED_TERMS = [
  'script',
  'javascript',
  'onerror',
  'onload',
  'alert(',
  'eval(',
  'document.',
  'window.',
  'fuck',
  'shit',
  'bitch',
  'asshole',
];

export function secureRandomCode(length = 4, alphabet = ROOM_CHARS): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function isValidRoomCode(code: string): boolean {
  return ROOM_CODE_PATTERN.test(code.trim().toUpperCase());
}

export function containsUnsafeText(input: string): boolean {
  const lower = input.toLowerCase();
  if (/[<>]/.test(input)) return true;
  if (/[\u0000-\u001f\u007f]/.test(input)) return true;
  return BLOCKED_TERMS.some((term) => lower.includes(term));
}

export function sanitizeDisplayName(input: string, fallback = 'Player'): string {
  if (typeof input !== 'string') return fallback;
  const cleaned = input
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20);
  if (!cleaned || containsUnsafeText(cleaned)) return fallback;
  return cleaned;
}

export function stripUnsafeKeys<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUnsafeKeys(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (UNSAFE_KEYS.has(k)) continue;
      out[k] = stripUnsafeKeys(v);
    }
    return out as T;
  }
  return value;
}

export function computeIntegrityHash(payload: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < payload.length; i++) {
    const c = payload.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function verifyIntegrityHash(payload: string, expected?: string): boolean {
  if (!expected || typeof expected !== 'string') return false;
  return computeIntegrityHash(payload) === expected;
}

export interface PlayerSafetyProfile {
  displayName: string;
  strictFilter: boolean;
  confirmNewRun: boolean;
}

const DEFAULT_PROFILE: PlayerSafetyProfile = {
  displayName: 'Host Player',
  strictFilter: true,
  confirmNewRun: true,
};

export function loadPlayerProfile(): PlayerSafetyProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE };
    const parsed = stripUnsafeKeys(JSON.parse(raw)) as Partial<PlayerSafetyProfile>;
    return {
      displayName: sanitizeDisplayName(parsed.displayName ?? '', DEFAULT_PROFILE.displayName),
      strictFilter: parsed.strictFilter !== false,
      confirmNewRun: parsed.confirmNewRun !== false,
    };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function savePlayerProfile(profile: Partial<PlayerSafetyProfile>): PlayerSafetyProfile {
  const current = loadPlayerProfile();
  const next: PlayerSafetyProfile = {
    displayName: sanitizeDisplayName(profile.displayName ?? current.displayName, DEFAULT_PROFILE.displayName),
    strictFilter: profile.strictFilter ?? current.strictFilter,
    confirmNewRun: profile.confirmNewRun ?? current.confirmNewRun,
  };
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function isBase64Safe(input: string): boolean {
  return /^[A-Za-z0-9+/=]+$/.test(input) && input.length <= MAX_SQUAD_CODE_LENGTH;
}

export function isSafeSquadCodeFormat(input: string): boolean {
  if (typeof input !== 'string') return false;
  const trimmed = input.trim();
  if (trimmed.length < 12 || trimmed.length > MAX_SQUAD_CODE_LENGTH) return false;
  if (!trimmed.startsWith('CH1:') && !trimmed.startsWith('BC1:')) return false;
  return isBase64Safe(trimmed.slice(4));
}

export interface IntegrityCheckReport {
  checkedAt: string;
  saveSlotsChecked: number;
  verifiedSlots: number;
  unverifiedSlots: number;
  corruptedKeys: string[];
  recordsValid: boolean;
  roomCodeValid: boolean;
}
