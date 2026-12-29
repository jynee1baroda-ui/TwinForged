import crypto from 'crypto';
import http from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import {
  CHAMP_BY_ID,
  ITEMS,
  generateAiArmy,
  getStageBaseDamage,
  getUnitDamageValue,
} from '../src/games/crownHex/data';
import { ItemId, OwnedUnit, StarRank } from '../src/games/crownHex/types';
import {
  AI_ENEMY_PAIRS,
  AI_PARTNER_NAMES,
  COOP_INITIAL_TEAM_HP,
  COOP_PREP_SECONDS,
  COOP_TARGET_ROUND,
  CoopChatPing,
  CoopClientMessage,
  CoopLiveRoomState,
  CoopPlayerState,
  CoopServerMessage,
  CoopSlot,
  HALF_BOARD_COLS,
  generateAiPartnerUnits,
  mapLocalUnitsToDoubleBoard,
} from '../src/lib/coopProtocol';

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_RE = /^TF-([A-Z0-9]{4}|[A-Z0-9]{8})$/;
const MAX_LIVE_ROOMS = 250;
const LIVE_ROOM_TTL_MS = 6 * 60 * 60 * 1000;

interface ClientMeta {
  ws: WebSocket;
  roomCode: string | null;
  slot: CoopSlot | null;
  sessionId: string | null;
  msgCount: number;
  msgWindowStart: number;
}

interface LiveRoomRecord {
  state: CoopLiveRoomState;
  clients: Set<ClientMeta>;
  advanceTimer: NodeJS.Timeout | null;
  prepTimer: NodeJS.Timeout | null;
  healGiftUsedRound: Record<CoopSlot, number>;
  goldGiftSentByRound: Record<CoopSlot, { round: number; amount: number }>;
}

const liveRooms = new Map<string, LiveRoomRecord>();

export function findLiveWsRoomSummary(codeRaw: string): {
  code: string;
  hostName: string;
  guestName: string | null;
  game: 'crown-hex';
  isLive2v2: true;
  phase: CoopLiveRoomState['phase'];
} | null {
  const code = codeRaw.trim().toUpperCase();
  const rec = liveRooms.get(code);
  if (!rec) return null;
  return {
    code: rec.state.code,
    hostName: rec.state.host.name,
    guestName: rec.state.guest?.name ?? null,
    game: 'crown-hex',
    isLive2v2: true,
    phase: rec.state.phase,
  };
}

export function getLiveWsRoomCount(): number {
  return liveRooms.size;
}

function cleanName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20);
  return cleaned.length > 0 ? cleaned : fallback;
}

function cleanPingText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

function makeRoomCode(preferred?: string): string {
  if (preferred && ROOM_CODE_RE.test(preferred.toUpperCase()) && !liveRooms.has(preferred.toUpperCase())) {
    return preferred.toUpperCase();
  }
  for (let i = 0; i < 40; i++) {
    let suffix = '';
    for (let j = 0; j < 8; j++) {
      suffix += ROOM_CHARS[crypto.randomInt(0, ROOM_CHARS.length)];
    }
    const code = `TF-${suffix}`;
    if (!liveRooms.has(code)) return code;
  }
  return `TF-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function sanitizeUnits(rawUnits: unknown): OwnedUnit[] {
  if (!Array.isArray(rawUnits)) return [];
  const out: OwnedUnit[] = [];
  const occupied = new Set<string>();
  for (let i = 0; i < Math.min(16, rawUnits.length); i++) {
    const u = rawUnits[i] as Partial<OwnedUnit> | null;
    if (!u || typeof u !== 'object' || typeof u.defId !== 'string') continue;
    const def = CHAMP_BY_ID[u.defId];
    if (!def || def.isCreep) continue;
    if (!u.boardPos || typeof u.boardPos.row !== 'number' || typeof u.boardPos.col !== 'number') continue;
    const row = Math.max(3, Math.min(5, Math.floor(u.boardPos.row)));
    const col = Math.max(0, Math.min(HALF_BOARD_COLS - 1, Math.floor(u.boardPos.col)));
    const key = `${row},${col}`;
    if (occupied.has(key)) continue;
    occupied.add(key);

    const starRaw = Number(u.star);
    const star: StarRank = starRaw >= 5 ? 5 : starRaw === 4 ? 4 : starRaw === 3 ? 3 : starRaw === 2 ? 2 : 1;
    const items: ItemId[] = Array.isArray(u.items)
      ? u.items.filter((id): id is ItemId => typeof id === 'string' && Object.prototype.hasOwnProperty.call(ITEMS, id)).slice(0, 8)
      : [];
    const itemStars = Array.isArray(u.itemStars)
      ? u.itemStars.slice(0, items.length).map((s) => Math.max(1, Math.min(5, Math.floor(Number(s) || 1))))
      : undefined;

    out.push({
      uid: typeof u.uid === 'string' ? u.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) : `u_${i}`,
      defId: def.id,
      star,
      items,
      itemStars,
      boardPos: { row, col },
      benchSlot: null,
    });
  }
  return out;
}

function sanitizeAugments(rawAugs: unknown): string[] {
  if (!Array.isArray(rawAugs)) return [];
  return rawAugs
    .filter((a): a is string => typeof a === 'string' && /^[a-z0-9_]{1,40}$/.test(a))
    .slice(0, 12);
}

function buildWavesForRound(round: number, code: string): { left: OwnedUnit[]; right: OwnedUnit[]; names: [string, string] } {
  const seedBase = crypto.createHash('sha256').update(`${code}:${round}`).digest().readUInt16BE(0);
  // Co-op AI duo: slightly moderated individually so 2 players fighting 2 armies feels epic & fair.
  const aiLevelLeft = Math.max(1, round);
  const aiLevelRight = Math.max(1, round);
  const left = generateAiArmy(aiLevelLeft, (seedBase % 17) + 1);
  const right = generateAiArmy(aiLevelRight, ((seedBase + 7) % 17) + 2);
  const pair = AI_ENEMY_PAIRS[(round - 1 + seedBase) % AI_ENEMY_PAIRS.length];
  return { left, right, names: pair };
}

function pushFeed(state: CoopLiveRoomState, entry: Omit<CoopChatPing, 'id' | 'at'>) {
  state.feed.push({
    ...entry,
    id: `f_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    at: Date.now(),
  });
  if (state.feed.length > 18) {
    state.feed = state.feed.slice(-18);
  }
}

function sendJson(ws: WebSocket, msg: CoopServerMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function toPublicRoomState(state: CoopLiveRoomState): CoopLiveRoomState {
  return {
    ...state,
    host: { ...state.host, sessionId: '' },
    guest: state.guest ? { ...state.guest, sessionId: '' } : null,
  };
}

function broadcastRoom(record: LiveRoomRecord) {
  record.state.updatedAt = Date.now();
  const publicState = toPublicRoomState(record.state);
  for (const client of record.clients) {
    if (client.slot) {
      sendJson(client.ws, {
        type: 'room:state',
        state: publicState,
        yourSlot: client.slot,
      });
    }
  }
}

function clearTimers(record: LiveRoomRecord) {
  if (record.prepTimer) {
    clearTimeout(record.prepTimer);
    record.prepTimer = null;
  }
  if (record.advanceTimer) {
    clearTimeout(record.advanceTimer);
    record.advanceTimer = null;
  }
}

function pruneLiveRooms() {
  const now = Date.now();
  for (const [code, rec] of liveRooms.entries()) {
    if (now - rec.state.updatedAt > LIVE_ROOM_TTL_MS && rec.clients.size === 0) {
      clearTimers(rec);
      liveRooms.delete(code);
    }
  }
  while (liveRooms.size > MAX_LIVE_ROOMS) {
    const first = liveRooms.keys().next().value;
    if (!first) break;
    const rec = liveRooms.get(first);
    if (rec) clearTimers(rec);
    liveRooms.delete(first);
  }
}

function startPrepRound(record: LiveRoomRecord, round: number) {
  clearTimers(record);
  const st = record.state;
  st.round = round;
  st.phase = 'prep';
  st.pausedForPartner = false;
  st.prepEndsAt = Date.now() + COOP_PREP_SECONDS * 1000;
  st.combatStartedAt = null;
  st.host.ready = false;
  st.host.combatReportedRound = 0;

  const waves = buildWavesForRound(round, st.code);
  st.aiWaveLeft = waves.left;
  st.aiWaveRight = waves.right;
  st.aiNames = waves.names;

  if (st.guest) {
    st.guest.combatReportedRound = 0;
    if (st.guest.isAiPartner) {
      st.guest.boardUnits = generateAiPartnerUnits(round, (st.combatSeed + round * 3) % 19);
      st.guest.level = Math.min(18, Math.max(1, round));
      st.guest.ready = true;
    } else {
      st.guest.ready = false;
    }
  }

  // Update shared max team HP from both players' HP upgrades
  const hpBonus = (st.host.hpUpgrades || 0) * 15 + (st.guest?.hpUpgrades || 0) * 15;
  const targetMax = COOP_INITIAL_TEAM_HP + hpBonus;
  if (targetMax > st.maxTeamHp) {
    const diff = targetMax - st.maxTeamHp;
    st.maxTeamHp = targetMax;
    st.teamHp = Math.min(st.maxTeamHp, st.teamHp + diff);
  }

  record.prepTimer = setTimeout(() => {
    if (st.phase === 'prep') {
      startCombatPhase(record);
    }
  }, (COOP_PREP_SECONDS + 1) * 1000);

  broadcastRoom(record);
}

function startCombatPhase(record: LiveRoomRecord) {
  clearTimers(record);
  const st = record.state;
  if (st.phase !== 'prep') return;

  st.phase = 'combat';
  st.pausedForPartner = false;
  st.prepEndsAt = null;
  st.combatSeed = crypto.randomInt(1, 2_000_000_000);
  st.combatStartedAt = Date.now();

  const hostBoard = mapLocalUnitsToDoubleBoard(st.host.boardUnits, 'host');
  const guestBoard = st.guest ? mapLocalUnitsToDoubleBoard(st.guest.boardUnits, 'guest') : [];

  // Fallback starter guard if a player forgot to place any unit
  if (hostBoard.length === 0) {
    hostBoard.push({
      uid: `h_fallback_${st.round}`,
      defId: 'iron_guard',
      star: 1,
      items: [],
      boardPos: { row: 4, col: 2 },
      benchSlot: null,
    });
  }
  if (st.guest && guestBoard.length === 0) {
    guestBoard.push({
      uid: `g_fallback_${st.round}`,
      defId: 'oak_archer',
      star: 1,
      items: [],
      boardPos: { row: 5, col: 8 },
      benchSlot: null,
    });
  }

  st.lockedAllies = [...hostBoard, ...guestBoard];
  st.lockedAugments = [...st.host.augments, ...(st.guest?.augments ?? [])].slice(0, 12);

  pushFeed(st, {
    slot: 'host',
    name: 'Arena',
    text: `Round ${st.round}: Combined squad vs ${st.aiNames[0]} & ${st.aiNames[1]}!`,
    kind: 'system',
  });

  broadcastRoom(record);
}

function resolveCombatRound(
  record: LiveRoomRecord,
  report: Extract<CoopClientMessage, { type: 'combat:report' }>
) {
  const st = record.state;
  if (st.phase !== 'combat' || report.round !== st.round) return;

  clearTimers(record);
  const winner = report.winner === 'a' || report.winner === 'b' ? report.winner : 'draw';
  let damageTaken = 0;

  if (winner === 'b') {
    const base = getStageBaseDamage(st.round);
    const enemyDmg = Array.isArray(report.enemyDamageUnits)
      ? report.enemyDamageUnits.slice(0, 24).reduce((sum, u) => {
          const cost = Math.max(1, Math.min(4, Math.floor(Number(u.cost) || 1)));
          const starRaw = Number(u.star);
          const star: StarRank = starRaw >= 5 ? 5 : starRaw === 4 ? 4 : starRaw === 3 ? 3 : starRaw === 2 ? 2 : 1;
          return sum + getUnitDamageValue(cost, star);
        }, 0)
      : report.survivingEnemies * 2;
    // Scale slightly since two AI waves are combined against shared 120+ HP pool
    damageTaken = Math.max(2, Math.round((base + enemyDmg) * 0.72));
    st.teamHp = Math.max(0, st.teamHp - damageTaken);
    st.losses += 1;
    st.streak = st.streak < 0 ? st.streak - 1 : -1;
  } else if (winner === 'a') {
    st.wins += 1;
    st.streak = st.streak > 0 ? st.streak + 1 : 1;
  }

  // Slight milestone heal when clearing a ladder boss tier (Round 10, 20, ...)
  let healed = 0;
  if (winner === 'a' && st.round % 5 === 0 && st.teamHp < st.maxTeamHp) {
    healed = Math.min(st.maxTeamHp - st.teamHp, 12);
    st.teamHp += healed;
  }

  const streakBonus = Math.abs(st.streak) >= 5 ? 3 : Math.abs(st.streak) >= 3 ? 2 : Math.abs(st.streak) >= 2 ? 1 : 0;
  const goldAwarded = 5 + Math.min(4, Math.floor(st.round / 2)) + (winner === 'a' ? 2 : 0) + streakBonus;

  st.lastResult = {
    round: st.round,
    winner,
    survivingAllies: Math.max(0, Math.floor(report.survivingAllies)),
    survivingEnemies: Math.max(0, Math.floor(report.survivingEnemies)),
    damageTaken,
    teamHpAfter: st.teamHp,
    goldAwarded,
    streak: st.streak,
    healed,
    at: Date.now(),
  };

  if (st.teamHp <= 0) {
    st.phase = 'gameover';
    pushFeed(st, {
      slot: 'host',
      name: 'Arena',
      text: `Defeated on Round ${st.round}. Rematch to try a new duo build!`,
      kind: 'system',
    });
    broadcastRoom(record);
    return;
  }

  if (winner === 'a' && st.round === COOP_TARGET_ROUND && !st.endless) {
    st.phase = 'victory';
    pushFeed(st, {
      slot: 'host',
      name: 'Arena',
      text: `Victory! You cleared Round ${COOP_TARGET_ROUND} together! Continue Endless?`,
      kind: 'system',
    });
    broadcastRoom(record);
    return;
  }

  st.phase = 'result';
  pushFeed(st, {
    slot: 'host',
    name: 'Arena',
    text:
      winner === 'a'
        ? `Round ${st.round} WON! +${goldAwarded}g each${healed ? ` · +${healed} Team HP` : ''}.`
        : winner === 'draw'
        ? `Round ${st.round} draw! +${goldAwarded}g each.`
        : `Round ${st.round} lost (-${damageTaken} Team HP). +${goldAwarded}g each.`,
    kind: 'system',
  });
  broadcastRoom(record);

  record.advanceTimer = setTimeout(() => {
    if (st.phase === 'result') {
      startPrepRound(record, st.round + 1);
    }
  }, 4500);
}

function getPlayerBySlot(state: CoopLiveRoomState, slot: CoopSlot): CoopPlayerState | null {
  return slot === 'host' ? state.host : state.guest;
}

function createInitialPlayer(slot: CoopSlot, sessionId: string, name: string, isAiPartner = false): CoopPlayerState {
  return {
    slot,
    sessionId,
    name,
    connected: true,
    isAiPartner,
    ready: isAiPartner,
    gold: 10,
    level: 1,
    hpUpgrades: 0,
    boardUnits: isAiPartner ? generateAiPartnerUnits(1, 3) : [],
    augments: [],
    combatReportedRound: 0,
  };
}

export function attachCoopWebSocketServer(httpServer: http.Server): WebSocketServer {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/coop' });

  wss.on('connection', (ws) => {
    const meta: ClientMeta = {
      ws,
      roomCode: null,
      slot: null,
      sessionId: null,
      msgCount: 0,
      msgWindowStart: Date.now(),
    };

    const detachFromCurrentRoom = () => {
      if (!meta.roomCode) return;
      const rec = liveRooms.get(meta.roomCode);
      if (rec) {
        rec.clients.delete(meta);
        if (meta.slot) {
          const p = getPlayerBySlot(rec.state, meta.slot);
          if (p && !p.isAiPartner) {
            p.connected = false;
            broadcastRoom(rec);
          }
        }
      }
      meta.roomCode = null;
      meta.slot = null;
    };

    ws.on('message', (rawBuf) => {
      // Per-socket sliding-window rate limit to guard against spam/flooding
      const nowMs = Date.now();
      if (nowMs - meta.msgWindowStart > 5_000) {
        meta.msgWindowStart = nowMs;
        meta.msgCount = 0;
      }
      meta.msgCount += 1;
      if (meta.msgCount > 80) {
        if (meta.msgCount === 81) {
          sendJson(ws, { type: 'room:error', message: 'Sending messages too quickly — please pause briefly.' });
        }
        if (meta.msgCount > 250) {
          ws.close(1008, 'Rate limit exceeded');
        }
        return;
      }

      let msg: CoopClientMessage;
      try {
        const text = rawBuf.toString('utf8');
        if (text.length > 32_000) {
          sendJson(ws, { type: 'room:error', message: 'Message too large.' });
          return;
        }
        msg = JSON.parse(text) as CoopClientMessage;
      } catch {
        sendJson(ws, { type: 'room:error', message: 'Invalid JSON message.' });
        return;
      }

      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

      if (msg.type === 'ping') {
        sendJson(ws, { type: 'pong' });
        return;
      }

      if (msg.type === 'room:create') {
        pruneLiveRooms();
        detachFromCurrentRoom();
        const name = cleanName(msg.name, 'Host');
        const sessionId = typeof msg.sessionId === 'string' && msg.sessionId.length >= 6 ? msg.sessionId.slice(0, 64) : crypto.randomUUID();
        const preferred = typeof msg.preferredCode === 'string' ? msg.preferredCode.trim().toUpperCase() : undefined;

        // If preferred room already exists and this session is its host/guest, reconnect cleanly
        if (preferred && liveRooms.has(preferred)) {
          const existing = liveRooms.get(preferred)!;
          if (existing.state.host.sessionId === sessionId) {
            meta.roomCode = preferred;
            meta.slot = 'host';
            meta.sessionId = sessionId;
            existing.state.host.connected = true;
            existing.state.host.name = name;
            existing.clients.add(meta);
            broadcastRoom(existing);
            return;
          }
        }

        const code = makeRoomCode(preferred);
        const initialWaves = buildWavesForRound(1, code);
        const state: CoopLiveRoomState = {
          code,
          phase: 'lobby',
          round: 1,
          endless: false,
          teamHp: COOP_INITIAL_TEAM_HP,
          maxTeamHp: COOP_INITIAL_TEAM_HP,
          streak: 0,
          wins: 0,
          losses: 0,
          prepEndsAt: null,
          combatSeed: crypto.randomInt(1, 2_000_000_000),
          combatStartedAt: null,
          aiWaveLeft: initialWaves.left,
          aiWaveRight: initialWaves.right,
          lockedAllies: [],
          lockedAugments: [],
          aiNames: initialWaves.names,
          host: createInitialPlayer('host', sessionId, name),
          guest: null,
          lastResult: null,
          feed: [
            {
              id: `f_${Date.now()}`,
              slot: 'host',
              name: 'Arena',
              text: `${name} opened live double-board room ${code}. Share the code with a friend!`,
              kind: 'system',
              at: Date.now(),
            },
          ],
          updatedAt: Date.now(),
        };
        const record: LiveRoomRecord = {
          state,
          clients: new Set([meta]),
          advanceTimer: null,
          prepTimer: null,
          healGiftUsedRound: { host: 0, guest: 0 },
          goldGiftSentByRound: { host: { round: 0, amount: 0 }, guest: { round: 0, amount: 0 } },
        };
        liveRooms.set(code, record);
        meta.roomCode = code;
        meta.slot = 'host';
        meta.sessionId = sessionId;
        broadcastRoom(record);
        return;
      }

      if (msg.type === 'room:join') {
        pruneLiveRooms();
        const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
        if (!ROOM_CODE_RE.test(code)) {
          sendJson(ws, { type: 'room:error', message: 'Enter a valid room code like TF-4K9A7M2Q.' });
          return;
        }
        const record = liveRooms.get(code);
        if (!record) {
          sendJson(ws, { type: 'room:error', message: `Live room ${code} not found or expired.` });
          return;
        }
        const name = cleanName(msg.name, 'Friend');
        const sessionId = typeof msg.sessionId === 'string' && msg.sessionId.length >= 6 ? msg.sessionId.slice(0, 64) : crypto.randomUUID();
        detachFromCurrentRoom();

        // Reconnect existing host
        if (record.state.host.sessionId === sessionId) {
          record.state.host.connected = true;
          record.state.host.name = name;
          meta.roomCode = code;
          meta.slot = 'host';
          meta.sessionId = sessionId;
          record.clients.add(meta);
          broadcastRoom(record);
          return;
        }

        // Reconnect existing guest or take empty/AI seat
        if (!record.state.guest || record.state.guest.sessionId === sessionId || record.state.guest.isAiPartner) {
          if (!record.state.guest || record.state.guest.isAiPartner) {
            record.state.guest = createInitialPlayer('guest', sessionId, name, false);
            pushFeed(record.state, {
              slot: 'guest',
              name: 'Arena',
              text: `${name} joined the double board!`,
              kind: 'system',
            });
          } else {
            record.state.guest.connected = true;
            record.state.guest.name = name;
          }
          meta.roomCode = code;
          meta.slot = 'guest';
          meta.sessionId = sessionId;
          record.clients.add(meta);
          if (
            record.state.phase === 'prep' &&
            record.state.pausedForPartner &&
            record.state.host.connected &&
            record.state.guest?.connected
          ) {
            record.state.pausedForPartner = false;
            record.state.prepEndsAt = Date.now() + COOP_PREP_SECONDS * 1000;
            clearTimers(record);
            record.prepTimer = setTimeout(() => {
              if (record.state.phase === 'prep') startCombatPhase(record);
            }, (COOP_PREP_SECONDS + 1) * 1000);
          }
          broadcastRoom(record);
          return;
        }

        // If previous guest disconnected during lobby, allow takeover; otherwise room full
        if (!record.state.guest.connected) {
          record.state.guest.sessionId = sessionId;
          record.state.guest.name = name;
          record.state.guest.connected = true;
          meta.roomCode = code;
          meta.slot = 'guest';
          meta.sessionId = sessionId;
          record.clients.add(meta);
          pushFeed(record.state, {
            slot: 'guest',
            name: 'Arena',
            text: `${name} took the partner seat!`,
            kind: 'system',
          });
          broadcastRoom(record);
          return;
        }

        sendJson(ws, { type: 'room:error', message: `Room ${code} already has two players connected.` });
        return;
      }

      if (msg.type === 'room:restore') {
        pruneLiveRooms();
        const p = msg.payload;
        if (!p || typeof p !== 'object') {
          sendJson(ws, { type: 'room:error', message: 'Invalid room restore payload.' });
          return;
        }
        const code = typeof p.code === 'string' ? p.code.trim().toUpperCase() : '';
        if (!ROOM_CODE_RE.test(code)) {
          sendJson(ws, { type: 'room:error', message: 'Invalid room code format.' });
          return;
        }
        const slot: CoopSlot = p.slot === 'guest' ? 'guest' : 'host';
        const name = cleanName(p.name, slot === 'host' ? 'Host' : 'Friend');
        const sessionId =
          typeof p.sessionId === 'string' && p.sessionId.length >= 6
            ? p.sessionId.slice(0, 128)
            : crypto.randomUUID();
        detachFromCurrentRoom();

        const existing = liveRooms.get(code);
        if (existing) {
          if (slot === 'host') {
            if (existing.state.host.sessionId !== sessionId && existing.state.host.connected) {
              sendJson(ws, { type: 'room:error', message: `Host seat in ${code} is already active in another session.` });
              return;
            }
            if (existing.state.host.sessionId !== sessionId && existing.state.phase !== 'lobby') {
              sendJson(ws, { type: 'room:error', message: `Cannot restore ${code} without matching host session.` });
              return;
            }
            existing.state.host.sessionId = sessionId;
            existing.state.host.connected = true;
            existing.state.host.name = name;
          } else {
            if (
              existing.state.guest &&
              !existing.state.guest.isAiPartner &&
              existing.state.guest.sessionId !== sessionId &&
              existing.state.guest.connected
            ) {
              sendJson(ws, { type: 'room:error', message: `Guest seat in ${code} is already active in another session.` });
              return;
            }
            if (
              existing.state.guest &&
              !existing.state.guest.isAiPartner &&
              existing.state.guest.sessionId !== sessionId &&
              existing.state.phase !== 'lobby'
            ) {
              sendJson(ws, { type: 'room:error', message: `Cannot restore guest seat in ${code} without matching session.` });
              return;
            }
            if (!existing.state.guest) {
              existing.state.guest = createInitialPlayer('guest', sessionId, name, false);
            } else {
              existing.state.guest.sessionId = sessionId;
              existing.state.guest.connected = true;
              existing.state.guest.name = name;
              existing.state.guest.isAiPartner = false;
            }
          }
          meta.roomCode = code;
          meta.slot = slot;
          meta.sessionId = sessionId;
          existing.clients.add(meta);
          if (
            existing.state.phase === 'prep' &&
            existing.state.pausedForPartner &&
            existing.state.host.connected &&
            existing.state.guest?.connected
          ) {
            existing.state.pausedForPartner = false;
            existing.state.prepEndsAt = Date.now() + COOP_PREP_SECONDS * 1000;
            clearTimers(existing);
            existing.prepTimer = setTimeout(() => {
              if (existing.state.phase === 'prep') startCombatPhase(existing);
            }, (COOP_PREP_SECONDS + 1) * 1000);
            pushFeed(existing.state, {
              slot,
              name: 'Cloud',
              text: 'Both partners reconnected — prep timer resumed!',
              kind: 'system',
            });
          }
          broadcastRoom(existing);
          return;
        }

        const safeRound = Math.max(1, Math.min(200, Math.floor(Number(p.round) || 1)));
        const fallbackWaves = buildWavesForRound(safeRound, code);
        const safeLeft = Array.isArray(p.aiWaveLeft) && p.aiWaveLeft.length > 0 ? p.aiWaveLeft.slice(0, 16) : fallbackWaves.left;
        const safeRight = Array.isArray(p.aiWaveRight) && p.aiWaveRight.length > 0 ? p.aiWaveRight.slice(0, 16) : fallbackWaves.right;
        const safeHostId = typeof p.hostId === 'string' && p.hostId.length >= 4 ? p.hostId.slice(0, 128) : sessionId;
        const safeGuestId = typeof p.guestId === 'string' ? p.guestId.slice(0, 128) : '';
        const hostPlayer = createInitialPlayer('host', safeHostId, cleanName(p.hostName, 'Host'), false);
        hostPlayer.connected = slot === 'host';
        if (slot === 'host') hostPlayer.name = name;

        let guestPlayer: CoopPlayerState | null = null;
        if (p.isAiPartner) {
          guestPlayer = createInitialPlayer('guest', `ai_${Date.now()}`, cleanName(p.guestName, 'AI Partner'), true);
          guestPlayer.boardUnits = generateAiPartnerUnits(safeRound, safeRound % 17);
          guestPlayer.level = Math.min(18, safeRound);
          guestPlayer.ready = true;
        } else if (safeGuestId || slot === 'guest') {
          guestPlayer = createInitialPlayer('guest', safeGuestId || sessionId, cleanName(p.guestName, 'Friend'), false);
          guestPlayer.connected = slot === 'guest';
          if (slot === 'guest') guestPlayer.name = name;
        }

        const maxHp = Math.max(1, Math.min(1000, Math.floor(Number(p.maxTeamHp) || COOP_INITIAL_TEAM_HP)));
        const curHp = Math.max(1, Math.min(maxHp, Math.floor(Number(p.teamHp) || maxHp)));

        const waitingForHumanPartner = Boolean(
          guestPlayer && !guestPlayer.isAiPartner && !(hostPlayer.connected && guestPlayer.connected)
        );
        const state: CoopLiveRoomState = {
          code,
          phase: 'prep',
          round: safeRound,
          endless: Boolean(p.endless),
          teamHp: curHp,
          maxTeamHp: maxHp,
          streak: Math.max(-100, Math.min(100, Math.floor(Number(p.streak) || 0))),
          wins: Math.max(0, Math.min(200, Math.floor(Number(p.wins) || 0))),
          losses: Math.max(0, Math.min(200, Math.floor(Number(p.losses) || 0))),
          prepEndsAt: waitingForHumanPartner ? null : Date.now() + COOP_PREP_SECONDS * 1000,
          pausedForPartner: waitingForHumanPartner,
          combatSeed: Math.max(1, Math.floor(Number(p.combatSeed) || crypto.randomInt(1, 2_000_000_000))),
          combatStartedAt: null,
          aiWaveLeft: safeLeft,
          aiWaveRight: safeRight,
          lockedAllies: [],
          lockedAugments: [],
          aiNames: [
            cleanName(p.aiNames?.[0], fallbackWaves.names[0]),
            cleanName(p.aiNames?.[1], fallbackWaves.names[1]),
          ],
          host: hostPlayer,
          guest: guestPlayer,
          lastResult: null,
          feed: [
            {
              id: `f_${Date.now()}`,
              slot,
              name: 'Cloud',
              text: waitingForHumanPartner
                ? `${name} restored room ${code} (Round ${safeRound}) — paused until partner reconnects.`
                : `${name} restored saved room ${code} at Round ${safeRound}!`,
              kind: 'system',
              at: Date.now(),
            },
          ],
          updatedAt: Date.now(),
        };

        const record: LiveRoomRecord = {
          state,
          clients: new Set([meta]),
          advanceTimer: null,
          prepTimer: waitingForHumanPartner
            ? null
            : setTimeout(() => {
                if (state.phase === 'prep') startCombatPhase(record);
              }, (COOP_PREP_SECONDS + 1) * 1000),
          healGiftUsedRound: { host: 0, guest: 0 },
          goldGiftSentByRound: { host: { round: 0, amount: 0 }, guest: { round: 0, amount: 0 } },
        };
        liveRooms.set(code, record);
        meta.roomCode = code;
        meta.slot = slot;
        meta.sessionId = sessionId;
        broadcastRoom(record);
        return;
      }

      if (!meta.roomCode || !meta.slot) {
        sendJson(ws, { type: 'room:error', message: 'Not connected to a live room.' });
        return;
      }
      const record = liveRooms.get(meta.roomCode);
      if (!record) {
        sendJson(ws, { type: 'room:error', message: 'Room expired or closed.' });
        return;
      }
      const st = record.state;
      const actor = getPlayerBySlot(st, meta.slot);
      if (!actor) return;

      switch (msg.type) {
        case 'room:add_ai_partner': {
          if (meta.slot !== 'host') return;
          if (!st.guest || (!st.guest.connected && !st.guest.isAiPartner)) {
            const partnerName = AI_PARTNER_NAMES[crypto.randomInt(0, AI_PARTNER_NAMES.length)];
            st.guest = createInitialPlayer('guest', `ai_${Date.now()}`, partnerName, true);
            st.guest.boardUnits = generateAiPartnerUnits(st.round, crypto.randomInt(1, 17));
            st.guest.level = Math.min(18, Math.max(1, st.round));
            st.guest.ready = true;
            if (st.phase === 'prep' && (st.pausedForPartner || st.prepEndsAt === null)) {
              st.pausedForPartner = false;
              st.prepEndsAt = Date.now() + COOP_PREP_SECONDS * 1000;
              clearTimers(record);
              record.prepTimer = setTimeout(() => {
                if (st.phase === 'prep') startCombatPhase(record);
              }, (COOP_PREP_SECONDS + 1) * 1000);
            }
            pushFeed(st, {
              slot: 'guest',
              name: 'Arena',
              text: `${partnerName} (AI Partner) filled the right half of the board!`,
              kind: 'system',
            });
            broadcastRoom(record);
          }
          break;
        }

        case 'room:start': {
          if (meta.slot !== 'host') return;
          if (!st.guest) {
            sendJson(ws, { type: 'room:error', message: 'Wait for a friend to join — or add an AI Partner.' });
            return;
          }
          startPrepRound(record, 1);
          break;
        }

        case 'room:resume_timer': {
          if (meta.slot !== 'host' || st.phase !== 'prep') return;
          if (st.pausedForPartner || st.prepEndsAt === null) {
            st.pausedForPartner = false;
            st.prepEndsAt = Date.now() + COOP_PREP_SECONDS * 1000;
            clearTimers(record);
            record.prepTimer = setTimeout(() => {
              if (st.phase === 'prep') startCombatPhase(record);
            }, (COOP_PREP_SECONDS + 1) * 1000);
            pushFeed(st, {
              slot: 'host',
              name: 'Arena',
              text: `${actor.name} resumed the prep timer.`,
              kind: 'system',
            });
            broadcastRoom(record);
          }
          break;
        }

        case 'room:continue_endless': {
          if (meta.slot !== 'host' || st.phase !== 'victory') return;
          st.endless = true;
          st.teamHp = Math.min(st.maxTeamHp, st.teamHp + 25);
          pushFeed(st, {
            slot: 'host',
            name: 'Arena',
            text: 'Endless Ladder activated! +25 Team HP restored.',
            kind: 'system',
          });
          startPrepRound(record, st.round + 1);
          break;
        }

        case 'room:restart': {
          if (meta.slot !== 'host') return;
          st.endless = false;
          st.teamHp = COOP_INITIAL_TEAM_HP;
          st.maxTeamHp = COOP_INITIAL_TEAM_HP;
          st.streak = 0;
          st.wins = 0;
          st.losses = 0;
          st.lastResult = null;
          st.host.hpUpgrades = 0;
          st.host.boardUnits = [];
          st.host.augments = [];
          if (st.guest) {
            st.guest.hpUpgrades = 0;
            if (!st.guest.isAiPartner) {
              st.guest.boardUnits = [];
              st.guest.augments = [];
            }
          }
          record.healGiftUsedRound = { host: 0, guest: 0 };
          record.goldGiftSentByRound = { host: { round: 0, amount: 0 }, guest: { round: 0, amount: 0 } };
          startPrepRound(record, 1);
          break;
        }

        case 'board:sync': {
          if (st.phase !== 'prep' && st.phase !== 'lobby') return;
          actor.boardUnits = sanitizeUnits(msg.boardUnits);
          actor.gold = Math.max(0, Math.min(999, Math.floor(Number(msg.gold) || 0)));
          actor.level = Math.max(1, Math.min(18, Math.floor(Number(msg.level) || 1)));
          actor.augments = sanitizeAugments(msg.augments);
          if (typeof msg.hpUpgrades === 'number') {
            actor.hpUpgrades = Math.max(0, Math.min(10, Math.floor(msg.hpUpgrades)));
            const targetMax = COOP_INITIAL_TEAM_HP + (st.host.hpUpgrades || 0) * 15 + (st.guest?.hpUpgrades || 0) * 15;
            if (targetMax > st.maxTeamHp) {
              const delta = targetMax - st.maxTeamHp;
              st.maxTeamHp = targetMax;
              st.teamHp = Math.min(st.maxTeamHp, st.teamHp + delta);
            }
          }
          broadcastRoom(record);
          break;
        }

        case 'prep:ready': {
          if (st.phase !== 'prep') return;
          actor.ready = Boolean(msg.ready);
          if (st.host.ready && st.guest && st.guest.ready) {
            startCombatPhase(record);
          } else {
            broadcastRoom(record);
          }
          break;
        }

        case 'team:gift_gold': {
          if (st.phase !== 'prep') return;
          const amount = Math.max(1, Math.min(15, Math.floor(Number(msg.amount) || 5)));
          const prevGift = record.goldGiftSentByRound[meta.slot];
          const sentThisRound = prevGift.round === st.round ? prevGift.amount : 0;
          if (sentThisRound + amount > 15) {
            sendJson(ws, { type: 'room:error', message: 'You can send up to 15g per round.' });
            return;
          }
          const partnerSlot: CoopSlot = meta.slot === 'host' ? 'guest' : 'host';
          const partner = getPlayerBySlot(st, partnerSlot);
          if (!partner || partner.isAiPartner) {
            sendJson(ws, { type: 'room:error', message: 'You need a live friend connected to send gold.' });
            return;
          }
          if (actor.gold < amount) {
            sendJson(ws, { type: 'room:error', message: `Not enough gold to send ${amount}g.` });
            return;
          }
          actor.gold = Math.max(0, actor.gold - amount);
          record.goldGiftSentByRound[meta.slot] = { round: st.round, amount: sentThisRound + amount };
          pushFeed(st, {
            slot: meta.slot,
            name: actor.name,
            text: `Sent +${amount}g to ${partner.name}!`,
            kind: 'gift',
          });
          const giftId = `g_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
          for (const client of record.clients) {
            if (client.slot === partnerSlot) {
              sendJson(client.ws, {
                type: 'gift:received',
                fromName: actor.name,
                kind: 'gold',
                amount,
                id: giftId,
              });
            }
          }
          broadcastRoom(record);
          break;
        }

        case 'team:gift_heal': {
          if (record.healGiftUsedRound[meta.slot] === st.round) {
            sendJson(ws, { type: 'room:error', message: 'You already used Team Mend this round.' });
            return;
          }
          const amount = Math.max(4, Math.min(12, Math.floor(Number(msg.amount) || 8)));
          record.healGiftUsedRound[meta.slot] = st.round;
          const actual = Math.min(st.maxTeamHp - st.teamHp, amount);
          st.teamHp += actual;
          pushFeed(st, {
            slot: meta.slot,
            name: actor.name,
            text: `Cast Team Mend (+${actual} Team HP).`,
            kind: 'gift',
          });
          broadcastRoom(record);
          break;
        }

        case 'team:ping': {
          const text = cleanPingText(msg.text);
          if (!text) return;
          pushFeed(st, {
            slot: meta.slot,
            name: actor.name,
            text,
            kind: 'ping',
          });
          broadcastRoom(record);
          break;
        }

        case 'combat:report': {
          if (st.phase !== 'combat' || msg.round !== st.round) return;
          const elapsedCombatMs = st.combatStartedAt ? Date.now() - st.combatStartedAt : 0;
          if (elapsedCombatMs < 750) return;
          const maxAllies = Math.max(1, st.lockedAllies.length);
          const maxEnemies = Math.max(1, st.aiWaveLeft.length + st.aiWaveRight.length);
          actor.combatReportedRound = st.round;
          resolveCombatRound(record, {
            ...msg,
            survivingAllies: Math.max(0, Math.min(maxAllies, Math.floor(Number(msg.survivingAllies) || 0))),
            survivingEnemies: Math.max(0, Math.min(maxEnemies, Math.floor(Number(msg.survivingEnemies) || 0))),
          });
          break;
        }
      }
    });

    ws.on('close', () => {
      detachFromCurrentRoom();
    });
  });

  return wss;
}
