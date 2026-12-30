import 'dotenv/config';
import crypto from 'crypto';
import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  attachCoopWebSocketServer,
  findLiveWsRoomSummary,
  getLiveWsRoomCount,
} from './server/coopWs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';

function resolveListenPort(): number {
  // Check CLI arguments for --port or -p (e.g. npm run dev --port 3000)
  for (let i = 0; i < process.argv.length; i++) {
    if ((process.argv[i] === '--port' || process.argv[i] === '-p') && process.argv[i + 1]) {
      const parsed = parseInt(process.argv[i + 1], 10);
      if (!Number.isNaN(parsed) && parsed > 0 && parsed !== 8080) {
        return parsed;
      }
    }
  }

  // Container supervisor specifies DEFAULT_APP_PORT=3000
  if (process.env.DEFAULT_APP_PORT) {
    const parsed = parseInt(process.env.DEFAULT_APP_PORT, 10);
    if (!Number.isNaN(parsed) && parsed > 0 && parsed !== 8080) {
      return parsed;
    }
  }

  if (process.env.APP_PORT) {
    const parsed = parseInt(process.env.APP_PORT, 10);
    if (!Number.isNaN(parsed) && parsed > 0 && parsed !== 8080) {
      return parsed;
    }
  }

  // Never bind to port 8080 as it is exclusively reserved for the Nginx ingress proxy
  if (
    process.env.PORT &&
    process.env.PORT !== '8080' &&
    process.env.PORT !== process.env.NGINX_PORT
  ) {
    const parsed = parseInt(process.env.PORT, 10);
    if (!Number.isNaN(parsed) && parsed > 0 && parsed !== 8080) {
      return parsed;
    }
  }

  // Default to required AI Studio dev server port 3000
  return 3000;
}

const PORT = resolveListenPort();

type ArenaGame = 'crown-hex' | 'banner-clash';

interface StoredRoom {
  code: string;
  hostName: string;
  game: ArenaGame;
  partnerMode: 'ai-ally' | 'local-friend' | 'online-pending';
  createdAt: number;
  updatedAt: number;
  squadCode: string | null;
  squadAuthor: string | null;
  guestName: string | null;
  guestSquadCode: string | null;
  guestSquadAuthor: string | null;
  hostToken: string;
  guestToken: string | null;
}

function toPublicRoom(room: StoredRoom) {
  const { hostToken: _h, guestToken: _g, ...pub } = room;
  return pub;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const ROOM_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_ROOMS = 500;
const MAX_RATE_BUCKETS = 2000;
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_RE = /^TF-([A-Z0-9]{4}|[A-Z0-9]{8})$/;
const SQUAD_CODE_RE = /^(CH1|BC1):[A-Za-z0-9+/=]{8,4096}$/;
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const BLOCKED_TERMS = ['script', 'javascript', 'onerror', 'onload', 'alert(', 'eval(', 'fuck', 'shit', 'bitch', 'asshole'];

const rooms = new Map<string, StoredRoom>();
const rateBuckets = new Map<string, RateBucket>();

function pruneRooms() {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - room.updatedAt > ROOM_TTL_MS) {
      rooms.delete(code);
    }
  }
  while (rooms.size > MAX_ROOMS) {
    const oldestKey = rooms.keys().next().value;
    if (!oldestKey) break;
    rooms.delete(oldestKey);
  }
}

function pruneRateBuckets() {
  const now = Date.now();
  for (const [key, bucket] of rateBuckets.entries()) {
    if (now > bucket.resetAt) rateBuckets.delete(key);
  }
  while (rateBuckets.size > MAX_RATE_BUCKETS) {
    const oldestKey = rateBuckets.keys().next().value;
    if (!oldestKey) break;
    rateBuckets.delete(oldestKey);
  }
}

function createRateLimiter(bucketName: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    pruneRateBuckets();
    const clientIp = String(req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
    const key = `${bucketName}:${clientIp}`;
    const now = Date.now();
    const existing = rateBuckets.get(key);
    if (!existing || now > existing.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (existing.count >= maxRequests) {
      res.setHeader('Retry-After', String(Math.ceil((existing.resetAt - now) / 1000)));
      res.status(429).json({ error: 'Too many requests. Please pause briefly and try again.' });
      return;
    }
    existing.count += 1;
    next();
  };
}

function makeRoomCode(): string {
  for (let attempt = 0; attempt < 30; attempt++) {
    let suffix = '';
    for (let i = 0; i < 8; i++) {
      suffix += ROOM_CHARS[crypto.randomInt(0, ROOM_CHARS.length)];
    }
    const candidate = `TF-${suffix}`;
    if (!rooms.has(candidate)) return candidate;
  }
  const fallbackHex = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `TF-${fallbackHex}`;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function hasUnsafeObjectKey(value: unknown, depth = 0): boolean {
  if (depth > 4) return true;
  if (Array.isArray(value)) {
    return value.some((item) => hasUnsafeObjectKey(item, depth + 1));
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (UNSAFE_KEYS.has(k) || hasUnsafeObjectKey(v, depth + 1)) return true;
    }
  }
  return false;
}

function cleanText(input: unknown, fallback: string, maxLen: number): string {
  if (typeof input !== 'string') return fallback;
  const trimmed = input
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
  if (trimmed.length === 0) return fallback;
  const lower = trimmed.toLowerCase();
  if (BLOCKED_TERMS.some((term) => lower.includes(term))) return fallback;
  return trimmed;
}

const VALID_BC_PERKS = new Set(['none', 'honey', 'garlic', 'meat', 'melon', 'chili', 'horn', 'pike']);

function parseNonNegativeSafeInt(value: unknown, max = 999): number | null {
  if (value === undefined || value === null) return 0;
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && value.trim() === '') return 0;
  const num = Number(value);
  if (!Number.isSafeInteger(num) || num < 0 || num > max) return null;
  return num;
}

function tokensEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyDecodedSquadPayload(rawSquad: string, expectedGame: ArenaGame): boolean {
  if (!SQUAD_CODE_RE.test(rawSquad)) return false;
  const prefix = rawSquad.slice(0, 3);
  if (expectedGame === 'crown-hex' && prefix !== 'CH1') return false;
  if (expectedGame === 'banner-clash' && prefix !== 'BC1') return false;
  try {
    const decoded = Buffer.from(rawSquad.slice(4), 'base64').toString('utf8');
    if (!decoded || decoded.length > 3500) return false;
    const parsed: unknown = JSON.parse(decoded);
    if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > 8) return false;
    if (hasUnsafeObjectKey(parsed)) return false;

    if (expectedGame === 'crown-hex') {
      for (const entry of parsed) {
        if (!Array.isArray(entry) || entry.length < 4 || typeof entry[0] !== 'string') return false;
        if (!/^[a-z0-9_]{2,40}$/.test(entry[0])) return false;
        if (typeof entry[1] !== 'number' || !Number.isInteger(entry[1]) || entry[1] < 1 || entry[1] > 5) return false;
        if (typeof entry[2] !== 'number' || !Number.isInteger(entry[2]) || entry[2] < 0 || entry[2] > 5) return false;
        if (typeof entry[3] !== 'number' || !Number.isInteger(entry[3]) || entry[3] < 0 || entry[3] > 5) return false;
        if (entry[4] !== undefined) {
          if (!Array.isArray(entry[4]) || entry[4].length > 3) return false;
          if (!entry[4].every((it) => typeof it === 'string' && /^[a-z0-9_]{2,32}$/.test(it))) return false;
        }
      }
      return true;
    }

    if (parsed.length > 5) return false;
    let hasUnit = false;
    for (const entry of parsed) {
      if (entry === null) continue;
      if (!Array.isArray(entry) || entry.length < 5 || typeof entry[0] !== 'string') return false;
      if (!/^[a-z0-9_]{2,40}$/.test(entry[0])) return false;
      if (typeof entry[1] !== 'number' || !Number.isInteger(entry[1]) || entry[1] < 1 || entry[1] > 50) return false;
      if (typeof entry[2] !== 'number' || !Number.isInteger(entry[2]) || entry[2] < 1 || entry[2] > 50) return false;
      if (typeof entry[3] !== 'number' || !Number.isInteger(entry[3]) || entry[3] < 0 || entry[3] > 5) return false;
      if (typeof entry[4] !== 'string' || !VALID_BC_PERKS.has(entry[4])) return false;
      hasUnit = true;
    }
    return hasUnit;
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '24kb', strict: true }));

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (isProduction) {
      res.setHeader(
        'Content-Security-Policy',
        [
          "default-src 'self'",
          "script-src 'self' https://apis.google.com https://www.gstatic.com",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' https://fonts.gstatic.com data:",
          "img-src 'self' data: blob: https://*.google.com https://*.googleusercontent.com https://*.gstatic.com",
          "connect-src 'self' ws: wss: https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://*.cloudfunctions.net https://apis.google.com https://www.gstatic.com",
          "frame-src 'self' https://*.firebaseapp.com https://*.google.com https://accounts.google.com https://apis.google.com",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join('; ')
      );
    }
    next();
  });

  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
      if (!isPlainObject(req.body)) {
        res.status(400).json({ error: 'Request body must be a JSON object.' });
        return;
      }
      if (hasUnsafeObjectKey(req.body)) {
        res.status(400).json({ error: 'Unsafe field detected in request payload.' });
        return;
      }
    }
    next();
  });

  const readLimiter = createRateLimiter('read', 120, 60_000);
  const createRoomLimiter = createRateLimiter('create_room', 20, 60_000);
  const squadPostLimiter = createRateLimiter('squad_post', 45, 60_000);

  app.get('/api/health', readLimiter, (_req: Request, res: Response) => {
    pruneRooms();
    res.json({
      status: 'ok',
      app: 'twinforge-arena',
      activeRooms: rooms.size,
      liveWsRooms: getLiveWsRoomCount(),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/security-status', readLimiter, (_req: Request, res: Response) => {
    res.json({
      status: 'protected',
      safeguards: {
        rateLimiting: true,
        strictInputValidation: true,
        squadFormatVerification: true,
        contentSecurityHeaders: true,
        cryptographicRoomCodes: true,
        zeroExternalTrackers: true,
      },
      roomTtlHours: Math.round(ROOM_TTL_MS / 3600000),
      maxRooms: MAX_ROOMS,
    });
  });

  app.get('/api/version', readLimiter, (_req: Request, res: Response) => {
    try {
      const versionPath = path.resolve(isProduction ? __dirname : process.cwd(), 'public', 'version.json');
      if (fs.existsSync(versionPath)) {
        const raw = fs.readFileSync(versionPath, 'utf8');
        res.type('application/json').send(raw);
        return;
      }
    } catch {}
    res.json({
      version: '1.2.0',
      buildNumber: 120,
      channel: 'stable',
      releaseDate: '2026-12-29',
      changelog: ['Twinforge Arena Desktop Launcher & Distribution System'],
    });
  });

  app.post('/api/rooms', createRoomLimiter, (req: Request, res: Response) => {
    pruneRooms();
    const gameRaw = req.body.game;
    const game: ArenaGame = gameRaw === 'banner-clash' ? 'banner-clash' : 'crown-hex';
    const partnerRaw = req.body.partnerMode;
    const partnerMode: StoredRoom['partnerMode'] =
      partnerRaw === 'local-friend' || partnerRaw === 'online-pending'
        ? partnerRaw
        : 'ai-ally';
    const hostName = cleanText(req.body.hostName, 'Host Player', 20);
    const preferred =
      typeof req.body.preferredCode === 'string' ? req.body.preferredCode.trim().toUpperCase() : '';
    const code =
      preferred && ROOM_CODE_RE.test(preferred) && !rooms.has(preferred) && !findLiveWsRoomSummary(preferred)
        ? preferred
        : makeRoomCode();
    const now = Date.now();
    const room: StoredRoom = {
      code,
      hostName,
      game,
      partnerMode,
      createdAt: now,
      updatedAt: now,
      squadCode: null,
      squadAuthor: null,
      guestName: null,
      guestSquadCode: null,
      guestSquadAuthor: null,
      hostToken: crypto.randomBytes(16).toString('hex'),
      guestToken: null,
    };
    rooms.set(code, room);
    res.status(201).json({ ...toPublicRoom(room), hostToken: room.hostToken });
  });

  app.post('/api/rooms/:code/join', squadPostLimiter, (req: Request, res: Response) => {
    pruneRooms();
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!ROOM_CODE_RE.test(code)) {
      res.status(400).json({ error: 'Invalid room code format.' });
      return;
    }
    const room = rooms.get(code);
    if (!room) {
      const liveWs = findLiveWsRoomSummary(code);
      if (liveWs) {
        const guestName = cleanText(req.body.guestName, 'Challenger Friend', 20);
        res.json({
          ok: true,
          code: liveWs.code,
          hostName: liveWs.hostName,
          guestName: liveWs.guestName ?? guestName,
          game: liveWs.game,
          isLive2v2: true,
        });
        return;
      }
      res.status(404).json({ error: 'Room not found or expired.' });
      return;
    }
    const providedGuestToken = String(req.headers['x-room-token'] ?? req.body.token ?? '');
    if (room.guestToken && (!providedGuestToken || !tokensEqual(providedGuestToken, room.guestToken))) {
      res.status(409).json({ error: 'A friend has already joined this room.' });
      return;
    }
    const guestName = cleanText(req.body.guestName, 'Challenger Friend', 20);
    room.guestName = guestName;
    if (!room.guestToken) {
      room.guestToken = crypto.randomBytes(16).toString('hex');
    }
    room.updatedAt = Date.now();
    res.json({
      ok: true,
      code: room.code,
      hostName: room.hostName,
      guestName: room.guestName,
      game: room.game,
      guestToken: room.guestToken,
    });
  });

  app.post('/api/rooms/:code/guest-squad', squadPostLimiter, (req: Request, res: Response) => {
    pruneRooms();
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!ROOM_CODE_RE.test(code)) {
      res.status(400).json({ error: 'Invalid room code format.' });
      return;
    }
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Room not found or expired.' });
      return;
    }
    const token = String(req.headers['x-room-token'] ?? req.body.token ?? '');
    if (!room.guestToken || !token || !tokensEqual(token, room.guestToken)) {
      res.status(403).json({ error: 'Valid room guest token required to post guest squad.' });
      return;
    }
    const rawSquad = typeof req.body.squadCode === 'string' ? req.body.squadCode.trim() : '';
    if (!verifyDecodedSquadPayload(rawSquad, room.game)) {
      res.status(400).json({ error: 'Invalid or mismatched squad code for this arena.' });
      return;
    }
    room.guestSquadCode = rawSquad;
    room.guestSquadAuthor = cleanText(req.body.author, room.guestName || 'Friend', 20);
    room.updatedAt = Date.now();
    res.json({ ok: true, code: room.code, guestSquadAuthor: room.guestSquadAuthor });
  });

  app.get('/api/rooms/:code', readLimiter, (req: Request, res: Response) => {
    pruneRooms();
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!ROOM_CODE_RE.test(code)) {
      res.status(400).json({ error: 'Invalid room code format.' });
      return;
    }
    const liveWs = findLiveWsRoomSummary(code);
    const room = rooms.get(code);
    if (!room && liveWs) {
      res.json({
        code: liveWs.code,
        hostName: liveWs.hostName,
        guestName: liveWs.guestName,
        game: liveWs.game,
        squadAuthor: null,
        guestSquadAuthor: null,
        isLive2v2: true,
        phase: liveWs.phase,
      });
      return;
    }
    if (!room) {
      res.status(404).json({ error: 'Room not found or expired.' });
      return;
    }
    if (liveWs) {
      res.json({
        ...toPublicRoom(room),
        hostName: liveWs.hostName || room.hostName,
        guestName: liveWs.guestName || room.guestName,
        isLive2v2: true,
        phase: liveWs.phase,
      });
      return;
    }
    res.json(toPublicRoom(room));
  });

  app.post('/api/rooms/:code/squad', squadPostLimiter, (req: Request, res: Response) => {
    pruneRooms();
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!ROOM_CODE_RE.test(code)) {
      res.status(400).json({ error: 'Invalid room code format.' });
      return;
    }
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Room not found or expired.' });
      return;
    }
    const token = String(req.headers['x-room-token'] ?? req.body.token ?? '');
    if (!token || !tokensEqual(token, room.hostToken)) {
      res.status(403).json({ error: 'Valid room host token required to post host squad.' });
      return;
    }
    const rawSquad = typeof req.body.squadCode === 'string' ? req.body.squadCode.trim() : '';
    if (!verifyDecodedSquadPayload(rawSquad, room.game)) {
      res.status(400).json({ error: 'Invalid or mismatched squad code for this arena.' });
      return;
    }
    room.squadCode = rawSquad;
    room.squadAuthor = cleanText(req.body.author, 'Challenger', 20);
    room.updatedAt = Date.now();
    res.json({ ok: true, code: room.code, author: room.squadAuthor });
  });

  app.get('/api/rooms/:code/squad', readLimiter, (req: Request, res: Response) => {
    pruneRooms();
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!ROOM_CODE_RE.test(code)) {
      res.status(400).json({ error: 'Invalid room code format.' });
      return;
    }
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Room not found or expired.' });
      return;
    }
    const role = typeof req.query.role === 'string' ? req.query.role : '';
    const pickGuest =
      role === 'host'
        ? Boolean(room.guestSquadCode)
        : role === 'guest'
        ? false
        : !room.squadCode && Boolean(room.guestSquadCode);
    const chosenCode = pickGuest ? room.guestSquadCode : room.squadCode;
    const chosenAuthor = pickGuest ? room.guestSquadAuthor : room.squadAuthor;
    if (!chosenCode) {
      res.status(404).json({
        error:
          role === 'host'
            ? 'Your friend has not posted a squad yet.'
            : role === 'guest'
            ? 'The host has not posted a squad yet.'
            : 'No squad posted in this room yet.',
      });
      return;
    }
    res.json({
      code: room.code,
      game: room.game,
      author: chosenAuthor,
      squadCode: chosenCode,
    });
  });

  app.post('/api/validate-forge', squadPostLimiter, (req: Request, res: Response) => {
    const relicMode = Boolean(req.body.relicMode);
    const materials = req.body.materials;
    if (!isPlainObject(materials)) {
      res.status(400).json({ ok: false, error: 'Invalid materials payload.' });
      return;
    }
    const reqBlade = parseNonNegativeSafeInt(materials.blade);
    const reqRod = parseNonNegativeSafeInt(materials.rod);
    const reqMail = parseNonNegativeSafeInt(materials.mail);
    const reqEssence = parseNonNegativeSafeInt(materials.essence);
    if (reqBlade === null || reqRod === null || reqMail === null || reqEssence === null) {
      res.status(400).json({ ok: false, error: 'Material quantities must be non-negative whole integers.' });
      return;
    }

    if (relicMode) {
      if (reqBlade < 1 || reqMail < 1 || reqEssence < 1) {
        res.status(400).json({ ok: false, error: 'Insufficient materials for Relic Forge (requires 1 Blade, 1 Mail, 1 Essence).' });
        return;
      }
    } else {
      if (reqBlade < 1 || reqRod < 1) {
        res.status(400).json({ ok: false, error: 'Insufficient materials for Standard Forge (requires 1 Blade, 1 Rod).' });
        return;
      }
    }
    res.json({ ok: true, verifiedAt: Date.now() });
  });

  const pvpQueue: Array<{ sessionId: string; name: string; game: string; queuedAt: number }> = [];
  const MAX_PVP_QUEUE = 500;

  app.post('/api/pvp/queue', createRoomLimiter, (req: Request, res: Response) => {
    const game = cleanText(req.body.game, 'crown-hex', 20);
    const name = cleanText(req.body.name, 'Challenger', 20);
    const sessionId = cleanText(req.body.sessionId, crypto.randomUUID(), 64);

    const now = Date.now();
    while (pvpQueue.length > 0 && now - pvpQueue[0].queuedAt > 30_000) {
      pvpQueue.shift();
    }

    const existingIdx = pvpQueue.findIndex((p) => p.sessionId === sessionId);
    if (existingIdx !== -1) {
      pvpQueue.splice(existingIdx, 1);
    }

    const partnerIdx = pvpQueue.findIndex((p) => p.game === game && p.sessionId !== sessionId);
    if (partnerIdx !== -1) {
      const partner = pvpQueue.splice(partnerIdx, 1)[0];
      const roomCode = `TF-PVP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      res.json({ matched: true, opponentName: partner.name, roomCode });
      return;
    }

    while (pvpQueue.length >= MAX_PVP_QUEUE) {
      pvpQueue.shift();
    }
    pvpQueue.push({ sessionId, name, game, queuedAt: now });
    const shadowNames = ['Shadow General Vex', 'Ironclad Baron', 'Gilded Archon', 'Dusk Vanguard', 'Obsidian Warden'];
    const oppName = shadowNames[crypto.randomInt(0, shadowNames.length)];
    const roomCode = `TF-PVP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    res.json({ matched: true, opponentName: oppName, roomCode });
  });

  const feedbackReports: Array<{
    ticketId: string;
    category: 'bug' | 'exploit' | 'balance' | 'feedback';
    title: string;
    details: string;
    version: string;
    createdAt: number;
  }> = [];

  app.post('/api/feedback', createRoomLimiter, (req: Request, res: Response) => {
    const rawCat = typeof req.body.category === 'string' ? req.body.category : 'bug';
    const category: 'bug' | 'exploit' | 'balance' | 'feedback' =
      rawCat === 'exploit' || rawCat === 'balance' || rawCat === 'feedback' ? rawCat : 'bug';
    const title = cleanText(req.body.title, '', 80);
    const rawDetails = typeof req.body.details === 'string' ? req.body.details : '';
    const details = rawDetails
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
      .trim()
      .slice(0, 1200);
    const version = cleanText(req.body.version, '1.0.0', 20);

    if (title.length < 3 || details.length < 8) {
      res.status(400).json({ error: 'Please include a short title and at least 8 characters describing the issue.' });
      return;
    }

    const ticketId = `TF-${category.slice(0, 3).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    feedbackReports.push({
      ticketId,
      category,
      title,
      details,
      version,
      createdAt: Date.now(),
    });
    while (feedbackReports.length > 120) {
      feedbackReports.shift();
    }

    res.json({ ok: true, ticketId, receivedAt: Date.now() });
  });

  app.use('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const httpServer = http.createServer(app);
  attachCoopWebSocketServer(httpServer);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const enableHmr = process.env.ENABLE_HMR === 'true' && process.env.DISABLE_HMR !== 'true';
    if (!enableHmr) {
      // Vite 8 still emits a port-24678 WebSocket connection from /@vite/client
      // even when hmr/ws are false in middleware mode. Serve a minimal shim
      // that preserves CSS injection and React Refresh helpers without a socket.
      app.get('/@vite/client', (_req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.type('application/javascript').send(`
const sheets = new Map();
export function updateStyle(id, content) {
  let style = sheets.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheets.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheets.get(id);
  if (style) {
    style.remove();
    sheets.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url.startsWith('.') && !url.startsWith('/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const hashIdx = url.indexOf('#');
  const qIdx = url.indexOf('?');
  const search = qIdx === -1 ? '' : url.slice(qIdx + 1, hashIdx === -1 ? undefined : hashIdx);
  const hash = hashIdx === -1 ? '' : url.slice(hashIdx);
  return pathname + '?' + queryToInject + (search ? '&' + search : '') + hash;
}
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: enableHmr ? { server: httpServer } : false,
        ws: enableHmr ? undefined : false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir =
      path.basename(__dirname) === 'dist'
        ? __dirname
        : path.resolve(__dirname, 'dist');
    const indexHtml = path.resolve(distDir, 'index.html');
    const isAllowedSrcAsset = (pathname: string) =>
      /^\/src\/assets\/[a-zA-Z0-9_./-]+\.(jpg|jpeg|png|webp|svg|gif|ico|woff2?)$/i.test(pathname) &&
      !pathname.includes('..');
    const isAllowedManifest = (pathname: string) =>
      pathname === '/manifest.json' || pathname === '/manifest.webmanifest';
    const isMissingStaticFileRequest = (pathname: string) =>
      /\.(js|mjs|css|jpg|jpeg|png|webp|svg|gif|ico|woff2?|json|map)$/i.test(pathname) ||
      /^\/(assets|src\/assets)(\/|$)/i.test(pathname);
    const isBlockedStaticPath = (pathname: string) =>
      /(^|\/)\./.test(pathname) ||
      pathname.includes('..') ||
      pathname.includes('\0') ||
      /^\/(server(\.js)?|scripts)(\/|$)/i.test(pathname) ||
      (/^\/src(\/|$)/i.test(pathname) && !isAllowedSrcAsset(pathname)) ||
      (/\.(ts|tsx|map|rules|md|lock|json|env|ya?ml|bak|sql)$/i.test(pathname) && !isAllowedManifest(pathname));
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (isBlockedStaticPath(req.path)) {
        res.status(404).send('Not found.');
        return;
      }
      next();
    });
    app.use(
      express.static(distDir, {
        dotfiles: 'ignore',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`) && !filePath.includes(`${path.sep}src${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          }
        },
      })
    );
    app.get('*', (req: Request, res: Response) => {
      let decodedPath = req.path;
      try {
        decodedPath = decodeURIComponent(req.path);
      } catch {
        res.status(400).send('Invalid request path.');
        return;
      }
      if (isBlockedStaticPath(decodedPath)) {
        res.status(404).send('Not found.');
        return;
      }
      const requested = path.resolve(distDir, '.' + decodedPath);
      if (requested.startsWith(distDir + path.sep) && fs.existsSync(requested) && fs.statSync(requested).isFile()) {
        res.sendFile(requested);
        return;
      }
      if (isMissingStaticFileRequest(decodedPath)) {
        res.status(404).send('Not found.');
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtml);
    });
  }

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Invalid JSON payload.' });
      return;
    }
    res.status(500).json({ error: 'Internal server error.' });
  });

  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`[server] Port ${PORT} busy, retrying in 1s...`);
      setTimeout(() => {
        try {
          httpServer.close();
        } catch {
          // ignore
        }
        httpServer.listen(PORT, '0.0.0.0', () => {
          console.log(`[server] Twinforge Arena listening on http://localhost:${PORT}`);
        });
      }, 1000);
    } else {
      console.error('[server] Fatal HTTP server error:', err);
      process.exit(1);
    }
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Twinforge Arena listening on http://localhost:${PORT}`);
  });

  const shutdown = () => {
    console.log('[server] Shutting down cleanly...');
    httpServer.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});