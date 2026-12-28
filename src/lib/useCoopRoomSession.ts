import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getStageBaseDamage, getUnitDamageValue } from '../games/crownHex/data';
import { ItemId, OwnedUnit, StarRank } from '../games/crownHex/types';
import {
  CloudCombatReport,
  CloudCoopPlayerSave,
  CloudCoopRoomSummary,
  joinCoopRoomViaCloud,
  loadMyCoopPlayerSave,
  saveCoopPlayerToCloud,
  saveCoopRoomToCloud,
  subscribeCoopRoomAndPlayers,
} from './coopPersistence';
import {
  AI_PARTNER_NAMES,
  COOP_INITIAL_TEAM_HP,
  COOP_PREP_SECONDS,
  COOP_TARGET_ROUND,
  CoopChatPing,
  CoopClientMessage,
  CoopLiveRoomState,
  CoopPlayerState,
  CoopRestorePayload,
  CoopRoundResult,
  CoopSlot,
  buildCoopWavesForRound,
  generateAiPartnerUnits,
  mapLocalUnitsToDoubleBoard,
  sanitizeCoopUnits,
} from './coopProtocol';
import { SocketStatus, useCoopSocket } from './useCoopSocket';

export interface LocalCoopSnapshot {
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

export interface UseCoopRoomSessionOptions {
  user: { uid: string; emailVerified: boolean; displayName: string | null } | null;
  launch:
    | { kind: 'create'; name: string; code?: string }
    | { kind: 'join'; code: string; name: string }
    | { kind: 'restore'; name: string; room: CloudCoopRoomSummary };
  socketAction:
    | { kind: 'create'; name: string; preferredCode?: string }
    | { kind: 'join'; code: string; name: string }
    | { kind: 'restore'; payload: CoopRestorePayload };
  getLocalPlayerState: () => LocalCoopSnapshot;
  onGiftReceived?: (gift: { fromName: string; kind: 'gold' | 'heal'; amount: number }) => void;
}

function makeFeedEntry(
  slot: CoopSlot,
  name: string,
  text: string,
  kind: CoopChatPing['kind'] = 'system'
): CoopChatPing {
  return {
    id: `f_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    slot,
    name: name.slice(0, 24),
    text: text.slice(0, 120),
    kind,
    at: Date.now(),
  };
}

function buildLiveRoomFromCloud(
  room: CloudCoopRoomSummary,
  players: CloudCoopPlayerSave[],
  localSlot: CoopSlot | null,
  localState: LocalCoopSnapshot,
  localReady: boolean
): CoopLiveRoomState {
  const hostDoc = players.find((p) => p.ownerId === room.hostId || p.slot === 'host') ?? null;
  const guestDoc =
    room.guestId !== ''
      ? players.find((p) => p.ownerId === room.guestId || p.slot === 'guest') ?? null
      : null;

  const hostBoardUnits = (
    localSlot === 'host' ? localState.units : hostDoc?.units ?? []
  ).filter((u) => u.boardPos !== null);

  const host: CoopPlayerState = {
    slot: 'host',
    sessionId: '',
    name: hostDoc?.displayName || room.hostName || 'Host',
    connected: true,
    isAiPartner: false,
    ready: localSlot === 'host' ? localReady : Boolean(hostDoc?.ready),
    gold: localSlot === 'host' ? localState.gold : hostDoc?.gold ?? 10,
    level: localSlot === 'host' ? localState.level : hostDoc?.level ?? 1,
    hpUpgrades: localSlot === 'host' ? localState.hpUpgrades : hostDoc?.hpUpgrades ?? 0,
    boardUnits: hostBoardUnits,
    augments: localSlot === 'host' ? localState.augments : hostDoc?.augments ?? [],
    combatReportedRound: hostDoc?.combatReport?.round ?? 0,
  };

  let guest: CoopPlayerState | null = null;
  if (room.isAiPartner) {
    guest = {
      slot: 'guest',
      sessionId: '',
      name: room.guestName || 'AI Partner',
      connected: true,
      isAiPartner: true,
      ready: true,
      gold: 10,
      level: Math.min(18, Math.max(1, room.round)),
      hpUpgrades: 0,
      boardUnits: generateAiPartnerUnits(room.round, (room.combatSeed + room.round * 3) % 19),
      augments: [],
      combatReportedRound: 0,
    };
  } else if (room.guestId || localSlot === 'guest') {
    const guestBoardUnits = (
      localSlot === 'guest' ? localState.units : guestDoc?.units ?? []
    ).filter((u) => u.boardPos !== null);
    guest = {
      slot: 'guest',
      sessionId: '',
      name: guestDoc?.displayName || room.guestName || 'Friend',
      connected: true,
      isAiPartner: false,
      ready: localSlot === 'guest' ? localReady : Boolean(guestDoc?.ready),
      gold: localSlot === 'guest' ? localState.gold : guestDoc?.gold ?? 10,
      level: localSlot === 'guest' ? localState.level : guestDoc?.level ?? 1,
      hpUpgrades: localSlot === 'guest' ? localState.hpUpgrades : guestDoc?.hpUpgrades ?? 0,
      boardUnits: guestBoardUnits,
      augments: localSlot === 'guest' ? localState.augments : guestDoc?.augments ?? [],
      combatReportedRound: guestDoc?.combatReport?.round ?? 0,
    };
  }

  return {
    code: room.roomCode,
    phase: room.phase,
    round: room.round,
    endless: room.endless,
    teamHp: room.teamHp,
    maxTeamHp: room.maxTeamHp,
    streak: room.streak,
    wins: room.wins,
    losses: room.losses,
    prepEndsAt: room.prepEndsAt,
    pausedForPartner: room.pausedForPartner,
    combatSeed: room.combatSeed,
    combatStartedAt: null,
    aiWaveLeft: room.aiWaveLeft,
    aiWaveRight: room.aiWaveRight,
    lockedAllies: room.lockedAllies,
    lockedAugments: room.lockedAugments,
    aiNames: room.aiNames,
    host,
    guest,
    lastResult: room.lastResult,
    feed: room.feed,
    updatedAt: room.updatedAtMs,
  };
}

export function useCoopRoomSession({
  user,
  launch,
  socketAction,
  getLocalPlayerState,
  onGiftReceived,
}: UseCoopRoomSessionOptions) {
  const getLocalRef = useRef(getLocalPlayerState);
  getLocalRef.current = getLocalPlayerState;
  const giftCbRef = useRef(onGiftReceived);
  giftCbRef.current = onGiftReceived;

  const {
    status: wsStatus,
    roomState: wsRoomState,
    yourSlot: wsSlot,
    error: wsError,
    clearError: clearWsError,
    send: wsSend,
  } = useCoopSocket({
    sessionId: user?.uid,
    initialAction: socketAction,
    onGiftReceived,
  });

  const [transportMode, setTransportMode] = useState<'ws' | 'cloud'>('ws');
  const [cloudRoom, setCloudRoom] = useState<CloudCoopRoomSummary | null>(null);
  const [cloudPlayers, setCloudPlayers] = useState<CloudCoopPlayerSave[]>([]);
  const [cloudSlot, setCloudSlot] = useState<CoopSlot | null>(null);
  const [cloudLocalReady, setCloudLocalReady] = useState<boolean>(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudJoining, setCloudJoining] = useState<boolean>(false);

  const userUid = user?.uid ?? null;
  const userEmailVerified = Boolean(user?.emailVerified);
  const cloudLocalReadyRef = useRef<boolean>(cloudLocalReady);
  cloudLocalReadyRef.current = cloudLocalReady;

  const cloudRoomRef = useRef<CloudCoopRoomSummary | null>(null);
  cloudRoomRef.current = cloudRoom;
  const cloudPlayersRef = useRef<CloudCoopPlayerSave[]>([]);
  cloudPlayersRef.current = cloudPlayers;
  const cloudSlotRef = useRef<CoopSlot | null>(null);
  cloudSlotRef.current = cloudSlot;
  const transportModeRef = useRef<'ws' | 'cloud'>(transportMode);
  transportModeRef.current = transportMode;

  const boardSyncTimerRef = useRef<number | null>(null);
  const prepTimeoutRef = useRef<number | null>(null);
  const resultTimeoutRef = useRef<number | null>(null);
  const joinAttemptedRef = useRef<boolean>(false);
  const hostInitialPublishedRef = useRef<boolean>(false);
  const giftTotalSentRef = useRef<number>(0);
  const pingSeqRef = useRef<number>(0);
  const healUsedRoundRef = useRef<number>(0);
  const partnerGiftBaselineRef = useRef<number | null>(null);
  const guestHealProcessedRoundRef = useRef<number>(0);
  const guestPingProcessedSeqRef = useRef<number | null>(null);
  const combatStartedRoundRef = useRef<number>(0);
  const combatResolvedRoundRef = useRef<number>(0);
  const lastResetRoundRef = useRef<number>(0);
  const roundEnteredAtRef = useRef<number>(Date.now());
  const roundTrackingRef = useRef<number>(0);

  const clearCloudTimers = useCallback(() => {
    if (prepTimeoutRef.current) {
      window.clearTimeout(prepTimeoutRef.current);
      prepTimeoutRef.current = null;
    }
    if (resultTimeoutRef.current) {
      window.clearTimeout(resultTimeoutRef.current);
      resultTimeoutRef.current = null;
    }
  }, []);

  const persistPlayerNow = useCallback(
    async (
      code: string,
      slot: CoopSlot,
      overrides?: Partial<CloudCoopPlayerSave>
    ) => {
      if (!userUid || !userEmailVerified) return;
      const snap = getLocalRef.current();
      await saveCoopPlayerToCloud({
        ownerId: userUid,
        roomCode: code,
        slot,
        displayName: snap.displayName,
        gold: snap.gold,
        level: snap.level,
        xp: snap.xp,
        hpUpgrades: snap.hpUpgrades,
        units: snap.units,
        bagItems: snap.bagItems,
        augments: snap.augments,
        boonPickedRounds: snap.boonPickedRounds,
        ready: overrides?.ready ?? cloudLocalReadyRef.current,
        giftGoldSentTotal: giftTotalSentRef.current,
        healUsedRound: healUsedRoundRef.current,
        pingSeq: pingSeqRef.current,
        ...overrides,
      });
    },
    [userUid, userEmailVerified]
  );

  // Publish live room to Firestore immediately when Host creates/restores over WS
  // so a friend on any link or server instance can discover and join right away.
  useEffect(() => {
    if (transportMode !== 'ws' || !wsRoomState || !wsSlot || !user?.emailVerified) return;
    if (hostInitialPublishedRef.current) return;
    if (wsSlot === 'host' || launch.kind === 'restore') {
      hostInitialPublishedRef.current = true;
      void (async () => {
        try {
          await saveCoopRoomToCloud(wsRoomState, wsSlot);
          await persistPlayerNow(wsRoomState.code, wsSlot, { ready: wsRoomState.host.ready });
        } catch {
          // Non-fatal: periodic checkpoint retry handles transient errors
        }
      })();
    }
  }, [transportMode, wsRoomState, wsSlot, user, launch.kind, persistPlayerNow]);

  // Guest cloud join fallback if WebSocket join says not found or stalls across containers/URLs
  const triggerCloudJoin = useCallback(
    async (codeRaw: string) => {
      if (joinAttemptedRef.current || transportModeRef.current === 'cloud') return;
      joinAttemptedRef.current = true;
      setCloudJoining(true);
      setCloudError(null);
      try {
        const res = await joinCoopRoomViaCloud(codeRaw, launch.name);
        if (!res.ok) {
          setCloudError(
            `${res.error} Ask your friend to click Host Live 2v2 and stay in the co-op room.`
          );
          return;
        }
        clearWsError();
        setCloudSlot(res.slot);
        setCloudRoom(res.room);
        setCloudLocalReady(false);
        setTransportMode('cloud');
        const existingSave = await loadMyCoopPlayerSave(res.room.roomCode);
        if (existingSave) {
          await saveCoopPlayerToCloud({
            ...existingSave,
            displayName: launch.name || existingSave.displayName,
            ready: false,
          });
        } else {
          await persistPlayerNow(res.room.roomCode, res.slot, {
            ready: false,
            giftGoldSentTotal: 0,
            healUsedRound: 0,
            pingSeq: 0,
            pingText: '',
          });
        }
      } catch (err) {
        setCloudError(
          err instanceof Error
            ? err.message
            : `Could not connect to live room ${codeRaw}.`
        );
      } finally {
        setCloudJoining(false);
      }
    },
    [launch.name, clearWsError, persistPlayerNow]
  );

  // Trigger cloud fallback for Guest if WS returns room-not-found or takes >2s without roomState
  const launchJoinCode = launch.kind === 'join' ? launch.code : '';
  useEffect(() => {
    if (launch.kind !== 'join' || !launchJoinCode || wsRoomState || transportMode === 'cloud') return;
    if (wsError) {
      void triggerCloudJoin(launchJoinCode);
      return;
    }
    const timer = window.setTimeout(() => {
      if (!wsRoomState && transportModeRef.current !== 'cloud') {
        void triggerCloudJoin(launchJoinCode);
      }
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [launch.kind, launchJoinCode, wsRoomState, wsError, transportMode, triggerCloudJoin]);

  // Also fallback for Host/Restore if WebSocket cannot establish a connection within 2.5s
  useEffect(() => {
    if (launch.kind === 'join' || wsRoomState || transportMode === 'cloud') return;
    if (!user?.emailVerified) return;
    const timer = window.setTimeout(() => {
      if (wsRoomState || transportModeRef.current === 'cloud') return;
      const code =
        launch.kind === 'restore'
          ? launch.room.roomCode
          : launch.code && /^TF-([A-Z0-9]{4}|[A-Z0-9]{8})$/.test(launch.code.toUpperCase())
          ? launch.code.toUpperCase()
          : `TF-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
      const waves = buildCoopWavesForRound(
        launch.kind === 'restore' ? launch.room.round : 1,
        code
      );
      const local = getLocalRef.current();
      const baseSummary: CloudCoopRoomSummary =
        launch.kind === 'restore'
          ? launch.room
          : {
              roomCode: code,
              hostId: user.uid,
              hostName: local.displayName,
              guestId: '',
              guestName: '',
              isAiPartner: false,
              phase: 'lobby',
              round: 1,
              endless: false,
              teamHp: COOP_INITIAL_TEAM_HP,
              maxTeamHp: COOP_INITIAL_TEAM_HP,
              streak: 0,
              wins: 0,
              losses: 0,
              combatSeed: Math.floor(Math.random() * 1_900_000_000) + 1,
              aiNames: waves.names,
              aiWaveLeft: waves.left,
              aiWaveRight: waves.right,
              prepEndsAt: null,
              pausedForPartner: false,
              lockedAllies: [],
              lockedAugments: [],
              lastResult: null,
              feed: [makeFeedEntry('host', 'Arena', `${local.displayName} opened live double-board room ${code}!`)],
              updatedAtMs: Date.now(),
            };
      const slot: CoopSlot =
        launch.kind === 'restore' && launch.room.guestId === user.uid ? 'guest' : 'host';
      setCloudSlot(slot);
      setCloudRoom(baseSummary);
      setTransportMode('cloud');
      const liveSeed = buildLiveRoomFromCloud(baseSummary, [], slot, local, false);
      void saveCoopRoomToCloud(liveSeed, slot);
      void persistPlayerNow(code, slot, { ready: false });
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [launch, userUid, userEmailVerified, wsRoomState, transportMode, persistPlayerNow]);

  const wsRoomStateRef = useRef<CoopLiveRoomState | null>(null);
  wsRoomStateRef.current = wsRoomState;
  const hasWsRoom = Boolean(wsRoomState);

  // Subscribe to Firestore room + players whenever we have an active room code & verified user.
  // For Host on WS: detects when a real friend joins via Firestore across links/containers and upgrades smoothly to Cloud Sync!
  // For Cloud mode (Host or Guest): drives real-time 2v2 room + partner updates.
  const activeCode =
    cloudRoom?.roomCode ||
    wsRoomState?.code ||
    (launch.kind === 'restore' ? launch.room.roomCode : launch.code || '');

  useEffect(() => {
    if (!activeCode || !userUid || !userEmailVerified) return;
    if (!/^TF-([A-Z0-9]{4}|[A-Z0-9]{8})$/.test(activeCode.trim().toUpperCase())) return;
    // Wait until Host has published or Guest has joined
    if (transportMode === 'ws' && !hasWsRoom) return;

    const unsub = subscribeCoopRoomAndPlayers(activeCode, {
      onRoom: (summary) => {
        if (!summary) return;
        setCloudRoom(summary);
        const latestWs = wsRoomStateRef.current;

        // Host auto-promotion from WS -> Cloud Sync when a friend joins via Firestore from another link/instance
        if (
          transportModeRef.current === 'ws' &&
          wsSlot === 'host' &&
          summary.guestId !== '' &&
          summary.guestId !== userUid &&
          !summary.isAiPartner &&
          !(latestWs?.guest && latestWs.guest.connected)
        ) {
          const feedWithJoin =
            summary.feed.length > 0
              ? summary.feed
              : [
                  makeFeedEntry(
                    'guest',
                    'Arena',
                    `${summary.guestName || 'Your friend'} joined across links — Live Cloud Sync active!`
                  ),
                ];
          const syncedSummary: CloudCoopRoomSummary = {
            ...summary,
            phase: latestWs?.phase ?? summary.phase,
            round: latestWs?.round ?? summary.round,
            endless: latestWs?.endless ?? summary.endless,
            teamHp: latestWs?.teamHp ?? summary.teamHp,
            maxTeamHp: latestWs?.maxTeamHp ?? summary.maxTeamHp,
            aiWaveLeft: latestWs?.aiWaveLeft ?? summary.aiWaveLeft,
            aiWaveRight: latestWs?.aiWaveRight ?? summary.aiWaveRight,
            aiNames: latestWs?.aiNames ?? summary.aiNames,
            feed: feedWithJoin,
          };
          setCloudSlot('host');
          setCloudRoom(syncedSummary);
          setTransportMode('cloud');
          const local = getLocalRef.current();
          const liveRoom = buildLiveRoomFromCloud(syncedSummary, cloudPlayersRef.current, 'host', local, false);
          void saveCoopRoomToCloud(liveRoom, 'host');
          void persistPlayerNow(syncedSummary.roomCode, 'host', { ready: false });
        }
      },
      onPlayers: (players) => {
        setCloudPlayers(players);
      },
      onError: () => {
        // Non-fatal in background listener
      },
    });

    return () => unsub();
  }, [activeCode, userUid, userEmailVerified, transportMode, wsSlot, hasWsRoom, persistPlayerNow]);

  // Write local Cloud room update helper (host authoritative)
  const commitCloudRoom = useCallback(
    (nextRoom: CloudCoopRoomSummary) => {
      setCloudRoom(nextRoom);
      cloudRoomRef.current = nextRoom;
      const slot = cloudSlotRef.current ?? 'host';
      const local = getLocalRef.current();
      const live = buildLiveRoomFromCloud(
        nextRoom,
        cloudPlayersRef.current,
        slot,
        local,
        cloudLocalReadyRef.current
      );
      void saveCoopRoomToCloud(live, slot);
    },
    []
  );

  // Reset local ready flag whenever transitioning to combat or a new prep round in Cloud mode
  useEffect(() => {
    if (transportMode !== 'cloud' || !cloudRoom || !cloudSlot) return;
    if (cloudRoom.phase === 'prep' && roundTrackingRef.current !== cloudRoom.round) {
      roundTrackingRef.current = cloudRoom.round;
      roundEnteredAtRef.current = Date.now();
    }
    if (
      (cloudRoom.phase === 'combat' && lastResetRoundRef.current !== cloudRoom.round) ||
      (cloudRoom.phase === 'prep' && cloudRoom.round === 1 && lastResetRoundRef.current === 0)
    ) {
      if (cloudRoom.phase === 'combat') {
        lastResetRoundRef.current = cloudRoom.round;
      }
      if (cloudLocalReady) {
        setCloudLocalReady(false);
        void persistPlayerNow(cloudRoom.roomCode, cloudSlot, { ready: false });
      }
    }
  }, [transportMode, cloudRoom, cloudSlot, cloudLocalReady, persistPlayerNow]);

  // Partner Gift Gold & Host Processing of Guest Heal/Ping in Cloud Sync mode
  useEffect(() => {
    if (transportMode !== 'cloud' || !cloudRoom || !cloudSlot) return;
    const partnerSlot: CoopSlot = cloudSlot === 'host' ? 'guest' : 'host';
    const partnerId = partnerSlot === 'host' ? cloudRoom.hostId : cloudRoom.guestId;
    const partnerDoc =
      cloudPlayers.find((p) => (partnerId ? p.ownerId === partnerId : p.slot === partnerSlot)) ?? null;
    if (!partnerDoc) return;

    // 1. Cumulative Gift Gold delivery (safe idempotent delta)
    const curTotal = partnerDoc.giftGoldSentTotal ?? 0;
    if (partnerGiftBaselineRef.current === null) {
      partnerGiftBaselineRef.current = curTotal;
    } else if (curTotal > partnerGiftBaselineRef.current) {
      const delta = curTotal - partnerGiftBaselineRef.current;
      partnerGiftBaselineRef.current = curTotal;
      giftCbRef.current?.({
        fromName: partnerDoc.displayName || 'Partner',
        kind: 'gold',
        amount: delta,
      });
    }

    // 2. Host bridges Guest's Team Mend +8 & Chat Pings into room doc
    if (cloudSlot === 'host' && !cloudRoom.isAiPartner) {
      let roomDirty = false;
      const updated = { ...cloudRoom, feed: [...cloudRoom.feed] };

      if (
        (partnerDoc.healUsedRound ?? 0) === cloudRoom.round &&
        guestHealProcessedRoundRef.current !== cloudRoom.round
      ) {
        guestHealProcessedRoundRef.current = cloudRoom.round;
        const healAmt = Math.min(cloudRoom.maxTeamHp - cloudRoom.teamHp, 8);
        updated.teamHp = cloudRoom.teamHp + healAmt;
        updated.feed = [
          ...updated.feed,
          makeFeedEntry('guest', partnerDoc.displayName || 'Friend', `Cast Team Mend (+${healAmt} Team HP).`, 'gift'),
        ].slice(-18);
        roomDirty = true;
      }

      const pSeq = partnerDoc.pingSeq ?? 0;
      if (guestPingProcessedSeqRef.current === null) {
        guestPingProcessedSeqRef.current = pSeq;
      } else if (pSeq > guestPingProcessedSeqRef.current && partnerDoc.pingText) {
        guestPingProcessedSeqRef.current = pSeq;
        updated.feed = [
          ...updated.feed,
          makeFeedEntry('guest', partnerDoc.displayName || 'Friend', partnerDoc.pingText, 'ping'),
        ].slice(-18);
        roomDirty = true;
      }

      if (roomDirty) {
        commitCloudRoom(updated);
      }
    }
  }, [transportMode, cloudRoom, cloudSlot, cloudPlayers, commitCloudRoom]);

  // Host transition: Start Cloud Combat
  const startCloudCombat = useCallback(() => {
    const cur = cloudRoomRef.current;
    if (!cur || cur.phase !== 'prep') return;
    if (combatStartedRoundRef.current === cur.round) return;
    combatStartedRoundRef.current = cur.round;
    clearCloudTimers();

    const local = getLocalRef.current();
    const guestDoc =
      cloudPlayersRef.current.find((p) => p.ownerId === cur.guestId || p.slot === 'guest') ?? null;

    const hostUnits = sanitizeCoopUnits(local.units.filter((u) => u.boardPos !== null));
    const guestUnitsRaw = cur.isAiPartner
      ? generateAiPartnerUnits(cur.round, (cur.combatSeed + cur.round * 3) % 19)
      : sanitizeCoopUnits((guestDoc?.units ?? []).filter((u) => u.boardPos !== null));

    const hostBoard = mapLocalUnitsToDoubleBoard(hostUnits, 'host');
    const guestBoard =
      cur.guestId || cur.isAiPartner ? mapLocalUnitsToDoubleBoard(guestUnitsRaw, 'guest') : [];

    if (hostBoard.length === 0) {
      hostBoard.push({
        uid: `h_fallback_${cur.round}`,
        defId: 'iron_guard',
        star: 1,
        items: [],
        boardPos: { row: 4, col: 2 },
        benchSlot: null,
      });
    }
    if ((cur.guestId || cur.isAiPartner) && guestBoard.length === 0) {
      guestBoard.push({
        uid: `g_fallback_${cur.round}`,
        defId: 'oak_archer',
        star: 1,
        items: [],
        boardPos: { row: 5, col: 8 },
        benchSlot: null,
      });
    }

    const lockedAugments = [...local.augments, ...(guestDoc?.augments ?? [])].slice(0, 12);
    const seed = Math.floor(Math.random() * 1_900_000_000) + 1;

    setCloudLocalReady(false);
    if (cloudSlotRef.current) {
      void persistPlayerNow(cur.roomCode, cloudSlotRef.current, { ready: false });
    }

    commitCloudRoom({
      ...cur,
      phase: 'combat',
      prepEndsAt: null,
      pausedForPartner: false,
      combatSeed: seed,
      lockedAllies: [...hostBoard, ...guestBoard],
      lockedAugments,
      feed: [
        ...cur.feed,
        makeFeedEntry(
          'host',
          'Arena',
          `Round ${cur.round}: Combined squad vs ${cur.aiNames[0]} & ${cur.aiNames[1]}!`
        ),
      ].slice(-18),
    });
  }, [clearCloudTimers, commitCloudRoom, persistPlayerNow]);

  // Host transition: Start Cloud Prep Round
  const startCloudPrep = useCallback(
    (roundNum: number, customBase?: Partial<CloudCoopRoomSummary>) => {
      const cur = cloudRoomRef.current;
      if (!cur) return;
      clearCloudTimers();
      combatStartedRoundRef.current = 0;
      combatResolvedRoundRef.current = 0;
      roundEnteredAtRef.current = Date.now();

      const waves = buildCoopWavesForRound(roundNum, cur.roomCode);
      const local = getLocalRef.current();
      const guestDoc =
        cloudPlayersRef.current.find((p) => p.ownerId === cur.guestId || p.slot === 'guest') ?? null;

      const hpBonus = (local.hpUpgrades || 0) * 15 + (guestDoc?.hpUpgrades || 0) * 15;
      const baseMax = customBase?.maxTeamHp ?? cur.maxTeamHp;
      const baseHp = customBase?.teamHp ?? cur.teamHp;
      const targetMax = Math.max(baseMax, COOP_INITIAL_TEAM_HP + hpBonus);
      const nextHp =
        targetMax > baseMax ? Math.min(targetMax, baseHp + (targetMax - baseMax)) : baseHp;

      setCloudLocalReady(false);
      if (cloudSlotRef.current) {
        void persistPlayerNow(cur.roomCode, cloudSlotRef.current, { ready: false });
      }

      commitCloudRoom({
        ...cur,
        ...customBase,
        round: roundNum,
        phase: 'prep',
        pausedForPartner: false,
        prepEndsAt: Date.now() + COOP_PREP_SECONDS * 1000,
        maxTeamHp: targetMax,
        teamHp: nextHp,
        aiWaveLeft: waves.left,
        aiWaveRight: waves.right,
        aiNames: waves.names,
      });
    },
    [clearCloudTimers, commitCloudRoom, persistPlayerNow]
  );

  // Host watches Prep Ready flags & Prep Countdown in Cloud Sync mode
  useEffect(() => {
    if (transportMode !== 'cloud' || cloudSlot !== 'host' || !cloudRoom) return;
    if (cloudRoom.phase !== 'prep') {
      if (prepTimeoutRef.current) {
        window.clearTimeout(prepTimeoutRef.current);
        prepTimeoutRef.current = null;
      }
      return;
    }

    const guestDoc =
      cloudPlayers.find((p) => p.ownerId === cloudRoom.guestId || p.slot === 'guest') ?? null;
    const elapsedSinceRound = Date.now() - roundEnteredAtRef.current;
    const partnerReadyRaw = cloudRoom.isAiPartner || Boolean(guestDoc?.ready);

    if (cloudLocalReady && partnerReadyRaw) {
      if (cloudRoom.isAiPartner || elapsedSinceRound >= 900) {
        startCloudCombat();
        return;
      }
      const delayTimer = window.setTimeout(() => {
        startCloudCombat();
      }, 950 - elapsedSinceRound);
      return () => window.clearTimeout(delayTimer);
    }

    if (cloudRoom.prepEndsAt && !prepTimeoutRef.current) {
      const waitMs = Math.max(800, cloudRoom.prepEndsAt - Date.now() + 1000);
      prepTimeoutRef.current = window.setTimeout(() => {
        prepTimeoutRef.current = null;
        startCloudCombat();
      }, waitMs);
    }
  }, [transportMode, cloudSlot, cloudRoom, cloudPlayers, cloudLocalReady, startCloudCombat]);

  // Host Cloud Combat Resolver
  const resolveCloudCombat = useCallback(
    (report: CloudCombatReport) => {
      const cur = cloudRoomRef.current;
      if (!cur || cur.phase !== 'combat' || report.round !== cur.round) return;
      if (combatResolvedRoundRef.current === cur.round) return;
      combatResolvedRoundRef.current = cur.round;
      clearCloudTimers();

      const winner = report.winner === 'a' || report.winner === 'b' ? report.winner : 'draw';
      let damageTaken = 0;
      let nextHp = cur.teamHp;
      let nextWins = cur.wins;
      let nextLosses = cur.losses;
      let nextStreak = cur.streak;

      if (winner === 'b') {
        const base = getStageBaseDamage(cur.round);
        const enemyDmg = Array.isArray(report.enemyDamageUnits)
          ? report.enemyDamageUnits.slice(0, 24).reduce((sum, u) => {
              const cost = Math.max(1, Math.min(4, Math.floor(Number(u.cost) || 1)));
              const sRaw = Number(u.star);
              const star: StarRank = sRaw >= 5 ? 5 : sRaw === 4 ? 4 : sRaw === 3 ? 3 : sRaw === 2 ? 2 : 1;
              return sum + getUnitDamageValue(cost, star);
            }, 0)
          : report.survivingEnemies * 2;
        damageTaken = Math.max(2, Math.round((base + enemyDmg) * 0.72));
        nextHp = Math.max(0, nextHp - damageTaken);
        nextLosses += 1;
        nextStreak = nextStreak < 0 ? nextStreak - 1 : -1;
      } else if (winner === 'a') {
        nextWins += 1;
        nextStreak = nextStreak > 0 ? nextStreak + 1 : 1;
      }

      let healed = 0;
      if (winner === 'a' && cur.round % 5 === 0 && nextHp < cur.maxTeamHp) {
        healed = Math.min(cur.maxTeamHp - nextHp, 12);
        nextHp += healed;
      }

      const streakBonus =
        Math.abs(nextStreak) >= 5 ? 3 : Math.abs(nextStreak) >= 3 ? 2 : Math.abs(nextStreak) >= 2 ? 1 : 0;
      const goldAwarded =
        5 + Math.min(4, Math.floor(cur.round / 2)) + (winner === 'a' ? 2 : 0) + streakBonus;

      const resolvedWinner: 'a' | 'b' | 'draw' =
        winner === 'a' || winner === 'b' ? winner : 'draw';

      const lastResult: CoopRoundResult = {
        round: cur.round,
        winner: resolvedWinner,
        survivingAllies: Math.max(0, Math.floor(report.survivingAllies)),
        survivingEnemies: Math.max(0, Math.floor(report.survivingEnemies)),
        damageTaken,
        teamHpAfter: nextHp,
        goldAwarded,
        streak: nextStreak,
        healed,
        at: Date.now(),
      };

      if (nextHp <= 0) {
        commitCloudRoom({
          ...cur,
          teamHp: 0,
          wins: nextWins,
          losses: nextLosses,
          streak: nextStreak,
          lastResult,
          phase: 'gameover',
          feed: [
            ...cur.feed,
            makeFeedEntry('host', 'Arena', `Defeated on Round ${cur.round}. Rematch to try a new duo build!`),
          ].slice(-18),
        });
        return;
      }

      if (winner === 'a' && cur.round === COOP_TARGET_ROUND && !cur.endless) {
        commitCloudRoom({
          ...cur,
          teamHp: nextHp,
          wins: nextWins,
          losses: nextLosses,
          streak: nextStreak,
          lastResult,
          phase: 'victory',
          feed: [
            ...cur.feed,
            makeFeedEntry('host', 'Arena', `Victory! You cleared Round ${COOP_TARGET_ROUND} together!`),
          ].slice(-18),
        });
        return;
      }

      commitCloudRoom({
        ...cur,
        teamHp: nextHp,
        wins: nextWins,
        losses: nextLosses,
        streak: nextStreak,
        lastResult,
        phase: 'result',
        feed: [
          ...cur.feed,
          makeFeedEntry(
            'host',
            'Arena',
            winner === 'a'
              ? `Round ${cur.round} WON! +${goldAwarded}g each${healed ? ` · +${healed} Team HP` : ''}.`
              : winner === 'draw'
              ? `Round ${cur.round} draw! +${goldAwarded}g each.`
              : `Round ${cur.round} lost (-${damageTaken} Team HP). +${goldAwarded}g each.`
          ),
        ].slice(-18),
      });

      resultTimeoutRef.current = window.setTimeout(() => {
        resultTimeoutRef.current = null;
        const latest = cloudRoomRef.current;
        if (latest && latest.phase === 'result') {
          startCloudPrep(latest.round + 1);
        }
      }, 4500);
    },
    [clearCloudTimers, commitCloudRoom, startCloudPrep]
  );

  // If Guest finishes deterministic combat slightly before Host, Host still resolves cleanly
  useEffect(() => {
    if (transportMode !== 'cloud' || cloudSlot !== 'host' || !cloudRoom) return;
    if (cloudRoom.phase !== 'combat') return;
    const guestDoc =
      cloudPlayers.find((p) => p.ownerId === cloudRoom.guestId || p.slot === 'guest') ?? null;
    if (guestDoc?.combatReport && guestDoc.combatReport.round === cloudRoom.round) {
      resolveCloudCombat(guestDoc.combatReport);
    }
  }, [transportMode, cloudSlot, cloudRoom, cloudPlayers, resolveCloudCombat]);

  // Unified send dispatcher (WS primary, Cloud Sync when running cross-container/cross-URL)
  const send = useCallback(
    (msg: CoopClientMessage): boolean => {
      if (transportModeRef.current === 'ws') {
        return wsSend(msg);
      }
      const cur = cloudRoomRef.current;
      const slot = cloudSlotRef.current;
      if (!cur || !slot || !userEmailVerified) return false;
      const local = getLocalRef.current();

      switch (msg.type) {
        case 'board:sync': {
          if (boardSyncTimerRef.current) {
            window.clearTimeout(boardSyncTimerRef.current);
          }
          boardSyncTimerRef.current = window.setTimeout(() => {
            boardSyncTimerRef.current = null;
            void persistPlayerNow(cur.roomCode, slot);
          }, 320);
          return true;
        }

        case 'prep:ready': {
          const nextReady = Boolean(msg.ready);
          setCloudLocalReady(nextReady);
          if (boardSyncTimerRef.current) {
            window.clearTimeout(boardSyncTimerRef.current);
            boardSyncTimerRef.current = null;
          }
          void persistPlayerNow(cur.roomCode, slot, { ready: nextReady });
          return true;
        }

        case 'room:add_ai_partner': {
          if (slot !== 'host' || cur.guestId || cur.isAiPartner) return false;
          const aiName = AI_PARTNER_NAMES[Math.floor(Math.random() * AI_PARTNER_NAMES.length)];
          commitCloudRoom({
            ...cur,
            isAiPartner: true,
            guestName: aiName,
            feed: [
              ...cur.feed,
              makeFeedEntry('guest', 'Arena', `${aiName} (AI Partner) filled the right half of the board!`),
            ].slice(-18),
          });
          return true;
        }

        case 'room:start': {
          if (slot !== 'host' || (!cur.guestId && !cur.isAiPartner)) return false;
          startCloudPrep(1, {
            streak: 0,
            wins: 0,
            losses: 0,
            lastResult: null,
          });
          return true;
        }

        case 'room:continue_endless': {
          if (slot !== 'host' || cur.phase !== 'victory') return false;
          startCloudPrep(cur.round + 1, {
            endless: true,
            teamHp: Math.min(cur.maxTeamHp, cur.teamHp + 25),
            feed: [
              ...cur.feed,
              makeFeedEntry('host', 'Arena', 'Endless Ladder activated! +25 Team HP restored.'),
            ].slice(-18),
          });
          return true;
        }

        case 'room:restart': {
          if (slot !== 'host') return false;
          startCloudPrep(1, {
            endless: false,
            teamHp: COOP_INITIAL_TEAM_HP,
            maxTeamHp: COOP_INITIAL_TEAM_HP,
            streak: 0,
            wins: 0,
            losses: 0,
            lastResult: null,
          });
          return true;
        }

        case 'team:gift_gold': {
          const amount = Math.max(1, Math.min(15, Math.floor(Number(msg.amount) || 5)));
          giftTotalSentRef.current += amount;
          void persistPlayerNow(cur.roomCode, slot, {
            giftGoldSentTotal: giftTotalSentRef.current,
          });
          if (slot === 'host') {
            commitCloudRoom({
              ...cur,
              feed: [
                ...cur.feed,
                makeFeedEntry('host', local.displayName, `Sent +${amount}g to ${cur.guestName || 'partner'}!`, 'gift'),
              ].slice(-18),
            });
          }
          return true;
        }

        case 'team:gift_heal': {
          if (healUsedRoundRef.current === cur.round) return false;
          const amount = Math.max(4, Math.min(12, Math.floor(Number(msg.amount) || 8)));
          healUsedRoundRef.current = cur.round;
          void persistPlayerNow(cur.roomCode, slot, { healUsedRound: cur.round });
          if (slot === 'host') {
            const actual = Math.min(cur.maxTeamHp - cur.teamHp, amount);
            commitCloudRoom({
              ...cur,
              teamHp: cur.teamHp + actual,
              feed: [
                ...cur.feed,
                makeFeedEntry('host', local.displayName, `Cast Team Mend (+${actual} Team HP).`, 'gift'),
              ].slice(-18),
            });
          }
          return true;
        }

        case 'team:ping': {
          const text = msg.text.trim().slice(0, 60);
          if (!text) return false;
          pingSeqRef.current += 1;
          void persistPlayerNow(cur.roomCode, slot, {
            pingSeq: pingSeqRef.current,
            pingText: text,
          });
          if (slot === 'host') {
            commitCloudRoom({
              ...cur,
              feed: [
                ...cur.feed,
                makeFeedEntry('host', local.displayName, text, 'ping'),
              ].slice(-18),
            });
          }
          return true;
        }

        case 'combat:report': {
          const report: CloudCombatReport = {
            round: msg.round,
            winner: msg.winner,
            survivingAllies: msg.survivingAllies,
            survivingEnemies: msg.survivingEnemies,
            enemyDamageUnits: msg.enemyDamageUnits.slice(0, 24),
          };
          void persistPlayerNow(cur.roomCode, slot, { combatReport: report });
          if (slot === 'host') {
            resolveCloudCombat(report);
          }
          return true;
        }

        default:
          return false;
      }
    },
    [wsSend, userEmailVerified, persistPlayerNow, commitCloudRoom, startCloudPrep, resolveCloudCombat]
  );

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (boardSyncTimerRef.current) window.clearTimeout(boardSyncTimerRef.current);
      clearCloudTimers();
    };
  }, [clearCloudTimers]);

  const localSnap = getLocalPlayerState();
  const roomState = useMemo(() => {
    if (transportMode === 'cloud' && cloudRoom) {
      return buildLiveRoomFromCloud(cloudRoom, cloudPlayers, cloudSlot, localSnap, cloudLocalReady);
    }
    return wsRoomState;
  }, [transportMode, cloudRoom, cloudPlayers, cloudSlot, localSnap, cloudLocalReady, wsRoomState]);

  const effectiveSlot = transportMode === 'cloud' ? cloudSlot : wsSlot;
  const effectiveStatus: SocketStatus =
    transportMode === 'cloud'
      ? cloudRoom
        ? 'connected'
        : cloudJoining
        ? 'connecting'
        : 'disconnected'
      : cloudJoining
      ? 'connecting'
      : wsStatus;

  const effectiveError =
    transportMode === 'cloud'
      ? cloudError
      : cloudJoining
      ? null
      : cloudError ?? wsError;

  const clearError = useCallback(() => {
    setCloudError(null);
    clearWsError();
  }, [clearWsError]);

  return {
    status: effectiveStatus,
    transportMode,
    roomState,
    yourSlot: effectiveSlot,
    error: effectiveError,
    clearError,
    send,
  };
}
