import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  Check,
  Cloud,
  Coins,
  Copy,
  Crown,
  FastForward,
  Heart,
  Link2,
  Loader2,
  Lock,
  MessageSquare,
  Pause,
  Play,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Unlock,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import {
  CloudCoopRoomSummary,
  loadMyCoopPlayerSave,
  saveCoopPlayerToCloud,
  saveCoopRoomToCloud,
} from '../../lib/coopPersistence';
import { BoonTooltip } from '../../components/BoonTooltip';
import { ItemTooltip } from '../../components/ItemTooltip';
import { TraitTooltip } from '../../components/TraitTooltip';
import { BoonIcon, ItemIcon, TraitIcon, UnitEmblem } from '../../components/UnitArt';
import { ASSETS } from '../../lib/assets';
import { sfx } from '../../lib/audio';
import {
  COOP_TARGET_ROUND,
  CoopLiveRoomState,
  DOUBLE_BOARD_COLS,
  DOUBLE_BOARD_ROWS,
  HALF_BOARD_COLS,
  createSeededRng,
  getCombinedAiArmy,
} from '../../lib/coopProtocol';
import { useCoopSocket } from '../../lib/useCoopSocket';
import { initCombat, stepCombat } from './combat';
import {
  AUGMENTS,
  BENCH_SIZE,
  CHAMP_BY_ID,
  COMPONENT_ITEMS,
  CRAFTED_ITEMS,
  ITEMS,
  MAX_UNIT_ITEMS,
  MAX_UNIT_STAR,
  RELIC_ITEMS,
  TRAITS,
  XP_TO_NEXT_LEVEL,
  findRecipeResult,
  getActiveTraitCounts,
  getTraitTierIndex,
  getUnitAscendCost,
  rollShop,
} from './data';
import {
  AugmentDef,
  CombatSnapshot,
  ItemId,
  OwnedUnit,
  StarRank,
  TraitId,
} from './types';

export interface CoopLaunchConfig {
  kind: 'create' | 'join' | 'restore';
  name: string;
  code?: string;
  room?: CloudCoopRoomSummary;
}

interface CoopDoubleBoardGameProps {
  launch: CoopLaunchConfig;
  onExit: () => void;
}

const BOON_ROUNDS = new Set([1, 4, 7, 10, 14, 18]);
const QUICK_PINGS = ['Ready!', 'Need Tank', 'Going Carry', 'Save Gold', 'Nice Fight!'];
const COST_COLOR: Record<number, string> = {
  1: '#9BA8C7',
  2: '#36D399',
  3: '#5BA4F5',
  4: '#F5B742',
};

let uidCounter = 1;
const makeUid = () => `cw_${Date.now()}_${uidCounter++}`;

function getTeamCap(level: number, augments: string[]): number {
  const crownBonus = augments.filter((a) => a === 'crowns_favor').length;
  return Math.min(16, Math.max(1, level) + crownBonus);
}

function getSellValue(unit: OwnedUnit): number {
  const base = CHAMP_BY_ID[unit.defId]?.cost ?? 1;
  if (unit.star === 1) return base;
  if (unit.star === 2) return Math.max(2, base * 3 - 1);
  return base * (unit.star === 3 ? 6 : unit.star === 4 ? 10 : 15);
}

function getStarLabel(star: number): string {
  return star >= 4 ? `★${star}` : '★'.repeat(star);
}

function getEnemyOwnerTag(uid: string): 'ai1' | 'ai2' {
  return uid.includes('air_') ? 'ai2' : 'ai1';
}

function getAllyOwnerTag(uid: string): 'host' | 'guest' {
  return uid.includes('g_') ? 'guest' : 'host';
}

export const CoopDoubleBoardGame: React.FC<CoopDoubleBoardGameProps> = ({ launch, onExit }) => {
  const { user, recordMatchOutcome } = usePlayer();
  // Local economy & roster state (owned by this player's browser, board synced live to server)
  const [units, setUnits] = useState<OwnedUnit[]>([]);
  const [bench, setBench] = useState<(string | null)[]>(() => Array(BENCH_SIZE).fill(null));
  const [bagItems, setBagItems] = useState<ItemId[]>(() => ['blade', 'mail']);
  const [gold, setGold] = useState<number>(12);
  const [level, setLevel] = useState<number>(1);
  const [xp, setXp] = useState<number>(0);
  const [hpUpgrades, setHpUpgrades] = useState<number>(0);
  const [augments, setAugments] = useState<string[]>([]);
  const [shop, setShop] = useState<(string | null)[]>(() => rollShop(1, 5));
  const [shopLocked, setShopLocked] = useState<boolean>(false);
  const [dryRolls, setDryRolls] = useState<number>(0);

  // Selection & UI state
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [selectedBagIdx, setSelectedBagIdx] = useState<number | null>(null);
  const [boonChoices, setBoonChoices] = useState<AugmentDef[] | null>(null);
  const [boonPickedRounds, setBoonPickedRounds] = useState<number[]>([]);
  const [combatSnap, setCombatSnap] = useState<CombatSnapshot | null>(null);
  const [combatSpeed, setCombatSpeed] = useState<1 | 2>(1);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [toast, setToast] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [boardView, setBoardView] = useState<'full' | 'mine' | 'partner'>('full');
  const [coopRewardBanner, setCoopRewardBanner] = useState<{ xp: number; shards: number; leveledUp: boolean; newLevel: number } | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const cloudRestoredRef = useRef<boolean>(false);
  const lastSavedKeyRef = useRef<string>('');
  const matchDamageRef = useRef<number>(0);
  const rewardedMatchRef = useRef<boolean>(false);

  const combatRngRef = useRef<() => number>(Math.random);
  const combatTraitsRef = useRef<{
    a: ReturnType<typeof getActiveTraitCounts>;
    b: ReturnType<typeof getActiveTraitCounts>;
  } | null>(null);
  const combatSnapRef = useRef<CombatSnapshot | null>(null);
  combatSnapRef.current = combatSnap;
  const reportedRoundRef = useRef<number>(0);
  const lastRewardedResultRoundRef = useRef<number>(0);
  const lastPrepRoundRef = useRef<number>(0);
  const prevPhaseRef = useRef<string | null>(null);

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  const handleGiftReceived = useCallback(
    (gift: { fromName: string; kind: 'gold' | 'heal'; amount: number }) => {
      if (gift.kind === 'gold') {
        sfx.buy();
        setGold((g) => g + gift.amount);
        flashToast(`${gift.fromName} sent you +${gift.amount}g!`);
      }
    },
    [flashToast]
  );

  const socketAction = useMemo(() => {
    if (launch.kind === 'restore' && launch.room) {
      const r = launch.room;
      const mySlot = user?.uid && r.guestId === user.uid ? 'guest' : 'host';
      return {
        kind: 'restore' as const,
        payload: {
          code: r.roomCode,
          slot: mySlot as 'host' | 'guest',
          sessionId: user?.uid ?? 'guest',
          name: launch.name,
          hostId: r.hostId,
          hostName: r.hostName,
          guestId: r.guestId,
          guestName: r.guestName,
          isAiPartner: r.isAiPartner,
          round: r.round,
          endless: r.endless,
          teamHp: r.teamHp,
          maxTeamHp: r.maxTeamHp,
          streak: r.streak,
          wins: r.wins,
          losses: r.losses,
          combatSeed: r.combatSeed,
          aiNames: r.aiNames,
          aiWaveLeft: r.aiWaveLeft,
          aiWaveRight: r.aiWaveRight,
        },
      };
    }
    if (launch.kind === 'join' && launch.code) {
      return { kind: 'join' as const, code: launch.code, name: launch.name };
    }
    return { kind: 'create' as const, name: launch.name, preferredCode: launch.code };
  }, [launch, user?.uid]);

  const { status, roomState, yourSlot, error, clearError, send } = useCoopSocket({
    sessionId: user?.uid,
    initialAction: socketAction,
    onGiftReceived: handleGiftReceived,
  });

  // Hydrate saved units, bench, items, gold, level, XP, and boons from Firestore when resuming/joining
  useEffect(() => {
    if (!roomState || !yourSlot || !user || cloudRestoredRef.current) return;
    if (launch.kind !== 'restore' && launch.kind !== 'join') {
      cloudRestoredRef.current = true;
      return;
    }
    cloudRestoredRef.current = true;
    loadMyCoopPlayerSave(roomState.code)
      .then((saved) => {
        if (!saved) return;
        const nextUnits = saved.units ?? [];
        const nextBench: (string | null)[] = Array(BENCH_SIZE).fill(null);
        for (const u of nextUnits) {
          if (u.benchSlot !== null && u.benchSlot >= 0 && u.benchSlot < BENCH_SIZE) {
            nextBench[u.benchSlot] = u.uid;
          }
        }
        setUnits(nextUnits);
        setBench(nextBench);
        setBagItems(saved.bagItems ?? []);
        setGold(saved.gold);
        setLevel(saved.level);
        setXp(saved.xp);
        setHpUpgrades(saved.hpUpgrades);
        setAugments(saved.augments ?? []);
        setBoonPickedRounds(saved.boonPickedRounds ?? []);
        setShop(rollShop(saved.level, 5));
        lastPrepRoundRef.current = roomState.round;
        flashToast(`Restored your saved heroes & items (Round ${roomState.round}).`);
      })
      .catch(() => {
        // Keep fresh defaults if no prior save exists or read fails
      });
  }, [roomState, yourSlot, user, launch.kind, flashToast]);

  const persistCheckpoint = useCallback(
    async (manual = false) => {
      if (!roomState || !yourSlot || !user) return;
      setSaveState('saving');
      try {
        await saveCoopRoomToCloud(roomState, yourSlot);
        await saveCoopPlayerToCloud({
          ownerId: user.uid,
          roomCode: roomState.code,
          slot: yourSlot,
          displayName: launch.name,
          gold,
          level,
          xp,
          hpUpgrades,
          units,
          bagItems,
          augments,
          boonPickedRounds,
        });
        setSaveState('saved');
        if (manual) flashToast(`Saved room ${roomState.code} & your items to cloud.`);
      } catch {
        setSaveState('error');
        if (manual) flashToast('Could not save right now — will retry next round.');
      }
    },
    [
      roomState,
      yourSlot,
      user,
      launch.name,
      gold,
      level,
      xp,
      hpUpgrades,
      units,
      bagItems,
      augments,
      boonPickedRounds,
      flashToast,
    ]
  );

  // Auto-save to Firestore at safe checkpoints (lobby join, each prep round, victory, gameover)
  useEffect(() => {
    if (!roomState || !yourSlot || !user) return;
    if (roomState.phase === 'combat' || roomState.phase === 'result') return;
    const key = `${roomState.code}_${roomState.phase}_${roomState.round}_${roomState.guest ? 'g' : 'n'}_${roomState.teamHp}`;
    if (key === lastSavedKeyRef.current) return;
    lastSavedKeyRef.current = key;
    const timer = window.setTimeout(() => {
      void persistCheckpoint(false);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [roomState, yourSlot, user, persistCheckpoint]);

  const me = roomState && yourSlot ? (yourSlot === 'host' ? roomState.host : roomState.guest) : null;
  const partner = roomState && yourSlot ? (yourSlot === 'host' ? roomState.guest : roomState.host) : null;
  const isPrep = roomState?.phase === 'prep';
  const isCombat = roomState?.phase === 'combat';
  const myColOffset = yourSlot === 'guest' ? HALF_BOARD_COLS : 0;

  // Derived local board units & counts
  const myBoardUnits = useMemo(() => units.filter((u) => u.boardPos !== null), [units]);
  const teamCap = useMemo(() => getTeamCap(level, augments), [level, augments]);
  const myTraits = useMemo(() => getActiveTraitCounts(myBoardUnits), [myBoardUnits]);
  const activeTraitEntries = useMemo(() => {
    return (Object.keys(myTraits) as TraitId[])
      .map((id) => ({ id, count: myTraits[id], tier: getTraitTierIndex(id, myTraits[id]) }))
      .filter((t) => t.count > 0)
      .sort((a, b) => b.tier - a.tier || b.count - a.count);
  }, [myTraits]);

  // Countdown tick for prep timer
  useEffect(() => {
    if (!roomState?.prepEndsAt) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [roomState?.prepEndsAt]);

  // Sync local board changes straight to partner in real time
  useEffect(() => {
    if (!roomState || !yourSlot) return;
    if (roomState.phase === 'combat') return;
    send({
      type: 'board:sync',
      boardUnits: myBoardUnits.map((u) => ({ ...u })),
      gold,
      level,
      augments,
      hpUpgrades,
    });
  }, [myBoardUnits, gold, level, augments, hpUpgrades, roomState?.phase, roomState?.code, yourSlot, send]);

  // Handle round transitions: rewards, shop refresh, boon offers, and restart reset
  useEffect(() => {
    if (!roomState) return;
    const prevPhase = prevPhaseRef.current;
    prevPhaseRef.current = roomState.phase;

    // Reset local economy if host restarted back to Round 1 prep from victory/gameover
    if (
      roomState.phase === 'prep' &&
      roomState.round === 1 &&
      (prevPhase === 'victory' || prevPhase === 'gameover')
    ) {
      setUnits([]);
      setBench(Array(BENCH_SIZE).fill(null));
      setBagItems(['blade', 'mail']);
      setGold(12);
      setLevel(1);
      setXp(0);
      setHpUpgrades(0);
      setAugments([]);
      setShop(rollShop(1, 5));
      setShopLocked(false);
      setDryRolls(0);
      setBoonChoices(null);
      setBoonPickedRounds([]);
      setCombatSnap(null);
      setCoopRewardBanner(null);
      matchDamageRef.current = 0;
      rewardedMatchRef.current = false;
      lastRewardedResultRoundRef.current = 0;
      lastPrepRoundRef.current = 1;
      reportedRoundRef.current = 0;
      return;
    }

    // Record persistent co-op XP, Shards, and match history once per completed run
    if (
      (roomState.phase === 'victory' || roomState.phase === 'gameover') &&
      !rewardedMatchRef.current
    ) {
      rewardedMatchRef.current = true;
      const isWin = roomState.phase === 'victory';
      const squadSummary = units
        .filter((u) => u.boardPos !== null)
        .slice(0, 8)
        .map((u) => ({
          name: CHAMP_BY_ID[u.defId]?.name ?? u.defId,
          unitId: u.defId,
          levelOrStar: u.star,
          tier: CHAMP_BY_ID[u.defId]?.cost ?? 1,
        }));
      const outcome = recordMatchOutcome(
        {
          game: 'crown-hex',
          mode: 'siege',
          result: isWin ? 'win' : 'loss',
          roundReached: roomState.round,
          remainingHp: roomState.teamHp,
          damageDealtTotal: Math.round(matchDamageRef.current),
          winnerLabel: isWin ? '2v2 Co-op Victory' : '2v2 Co-op Defeat',
          squadSummary,
        },
        units.map((u) => u.defId),
        units.flatMap((u) => u.items)
      );
      setCoopRewardBanner(outcome);
    }

    // Grant round reward once when entering result/victory
    if (
      roomState.lastResult &&
      (roomState.phase === 'result' || roomState.phase === 'victory') &&
      roomState.lastResult.round > lastRewardedResultRoundRef.current
    ) {
      lastRewardedResultRoundRef.current = roomState.lastResult.round;
      const res = roomState.lastResult;
      const interest = Math.min(5, Math.floor(gold / 10));
      setGold((g) => g + res.goldAwarded + interest);

      // Grant passive XP (+2 per round) and handle auto-level up
      setXp((curXp) => {
        let nextXp = curXp + 2;
        setLevel((curLv) => {
          let lv = curLv;
          while (lv < 18) {
            const need = XP_TO_NEXT_LEVEL[lv] ?? 999;
            if (nextXp >= need) {
              nextXp -= need;
              lv += 1;
            } else {
              break;
            }
          }
          return lv;
        });
        return nextXp;
      });

      // Loot item every round (relics every 4th round!)
      if (res.round % 4 === 0) {
        const relic = RELIC_ITEMS[(res.round + roomState.combatSeed) % RELIC_ITEMS.length];
        setBagItems((prev) => (prev.length < 12 ? [...prev, relic] : prev));
        flashToast(`Relic drop: ${ITEMS[relic].name}!`);
      } else {
        const pool = res.round >= 6 ? CRAFTED_ITEMS : COMPONENT_ITEMS;
        const drop = pool[(res.round + roomState.combatSeed) % pool.length];
        setBagItems((prev) => (prev.length < 12 ? [...prev, drop] : prev));
      }
    }

    // On entering a new Prep round: clear combat snapshot, refresh unlocked shop, offer Boons
    if (roomState.phase === 'prep' && roomState.round > lastPrepRoundRef.current) {
      lastPrepRoundRef.current = roomState.round;
      setCombatSnap(null);
      reportedRoundRef.current = 0;

      if (!shopLocked) {
        const assistIds = units
          .filter((u) => u.star >= 2 && u.star < MAX_UNIT_STAR)
          .map((u) => u.defId);
        setShop(rollShop(level, 5, { boostDefIds: assistIds, dryRolls }));
      } else {
        setShopLocked(false);
      }

      if (BOON_ROUNDS.has(roomState.round) && !boonPickedRounds.includes(roomState.round)) {
        const seed = roomState.round * 31 + roomState.code.charCodeAt(3);
        const shuffled = [...AUGMENTS].sort(
          (a, b) =>
            ((a.id.charCodeAt(0) * 13 + seed) % 97) - ((b.id.charCodeAt(0) * 13 + seed) % 97)
        );
        setBoonChoices(shuffled.slice(0, 3));
      }
    }
  }, [roomState, gold, level, shopLocked, units, dryRolls, boonPickedRounds, flashToast, recordMatchOutcome]);

  // Initialize deterministic 12x6 combat whenever server switches to 'combat'
  useEffect(() => {
    if (!roomState || roomState.phase !== 'combat') return;
    if (combatSnapRef.current && reportedRoundRef.current === roomState.round) return;

    const rng = createSeededRng(roomState.combatSeed);
    combatRngRef.current = rng;
    const allies = roomState.lockedAllies;
    const enemies = getCombinedAiArmy(roomState);
    const tA = getActiveTraitCounts(allies);
    const tB = getActiveTraitCounts(enemies);
    combatTraitsRef.current = { a: tA, b: tB };

    const snap = initCombat(allies, enemies, roomState.lockedAugments, [], false, {
      boardCols: DOUBLE_BOARD_COLS,
      boardRows: DOUBLE_BOARD_ROWS,
      rng,
    });
    setCombatSnap(snap);
    setSelectedUid(null);
    setSelectedBagIdx(null);
    sfx.cast();
    // Only re-init when combatSeed/round changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomState?.phase, roomState?.round, roomState?.combatSeed]);

  // Deterministic combat tick loop
  useEffect(() => {
    if (!roomState || roomState.phase !== 'combat' || !combatSnap || combatSnap.winner) return;
    const traits = combatTraitsRef.current;
    if (!traits) return;

    const intervalMs = 60;
    const timer = window.setInterval(() => {
      const cur = combatSnapRef.current;
      if (!cur || cur.winner) return;
      const dt = (intervalMs / 1000) * combatSpeed;
      const { snapshot, soundEvents } = stepCombat(cur, dt, traits.a, traits.b, combatRngRef.current);
      if (soundEvents.includes('crit')) sfx.crit();
      else if (soundEvents.includes('cast')) sfx.cast();
      else if (soundEvents.includes('faint')) sfx.faint();

      setCombatSnap(snapshot);

      if (snapshot.winner && reportedRoundRef.current !== roomState.round) {
        reportedRoundRef.current = roomState.round;
        const myTag = yourSlot === 'guest' ? 'guest' : 'host';
        const waveDmg = snapshot.units
          .filter((u) => u.team === 'a' && getAllyOwnerTag(u.uid) === myTag)
          .reduce((acc, u) => acc + u.damageDealt, 0);
        matchDamageRef.current += waveDmg;
        const survivingEnemyUnits = snapshot.units
          .filter((u) => u.alive && u.team === 'b')
          .map((u) => ({ cost: CHAMP_BY_ID[u.defId]?.cost ?? 1, star: u.star }));
        send({
          type: 'combat:report',
          round: roomState.round,
          winner: snapshot.winner,
          survivingAllies: snapshot.survivingA,
          survivingEnemies: snapshot.survivingB,
          enemyDamageUnits: survivingEnemyUnits,
        });
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomState?.phase, roomState?.round, combatSpeed, Boolean(combatSnap?.winner), Boolean(combatSnap)]);

  // Auto-merge 3-of-a-kind up to ★3
  const applyAutoMerge = useCallback((nextUnits: OwnedUnit[], nextBench: (string | null)[]) => {
    let workingUnits = [...nextUnits];
    let workingBench = [...nextBench];
    let merged = true;
    while (merged) {
      merged = false;
      for (const star of [1, 2] as const) {
        const groups = new Map<string, OwnedUnit[]>();
        for (const u of workingUnits) {
          if (u.star === star) {
            const arr = groups.get(u.defId) ?? [];
            arr.push(u);
            groups.set(u.defId, arr);
          }
        }
        for (const [, group] of groups.entries()) {
          if (group.length >= 3) {
            // Prefer keeping a unit already on board
            const sorted = [...group].sort((a, b) => (b.boardPos ? 1 : 0) - (a.boardPos ? 1 : 0));
            const keeper = sorted[0];
            const consumedIds = new Set([sorted[1].uid, sorted[2].uid]);
            const mergedItems = [...keeper.items, ...sorted[1].items, ...sorted[2].items].slice(0, MAX_UNIT_ITEMS);
            const mergedItemStars = [
              ...(keeper.itemStars ?? keeper.items.map(() => 1)),
              ...(sorted[1].itemStars ?? sorted[1].items.map(() => 1)),
              ...(sorted[2].itemStars ?? sorted[2].items.map(() => 1)),
            ].slice(0, MAX_UNIT_ITEMS);
            const upgraded: OwnedUnit = {
              ...keeper,
              star: (keeper.star + 1) as StarRank,
              items: mergedItems,
              itemStars: mergedItemStars,
            };
            workingUnits = workingUnits
              .filter((u) => !consumedIds.has(u.uid))
              .map((u) => (u.uid === keeper.uid ? upgraded : u));
            workingBench = workingBench.map((id) => (id && consumedIds.has(id) ? null : id));
            sfx.merge();
            merged = true;
            break;
          }
        }
        if (merged) break;
      }
    }
    return { units: workingUnits, bench: workingBench };
  }, []);

  const handleBuyShop = (idx: number) => {
    if (!isPrep) return;
    const defId = shop[idx];
    if (!defId) return;
    const def = CHAMP_BY_ID[defId];
    if (!def) return;
    if (gold < def.cost) {
      sfx.error();
      flashToast('Not enough gold.');
      return;
    }

    // Check if buying triggers a 3-of-a-kind merge even with full bench
    const matching1Star = units.filter((u) => u.defId === defId && u.star === 1).length;
    const emptyBench = bench.findIndex((s) => s === null);
    if (emptyBench === -1 && matching1Star < 2) {
      sfx.error();
      flashToast('Bench is full! Place or sell a hero first.');
      return;
    }

    const newUnit: OwnedUnit = {
      uid: makeUid(),
      defId,
      star: 1,
      items: [],
      itemStars: [],
      boardPos: null,
      benchSlot: emptyBench >= 0 ? emptyBench : null,
    };

    // Auto-deploy to first empty local board tile if under team cap
    const boardCount = units.filter((u) => u.boardPos !== null).length;
    if (boardCount < teamCap) {
      const taken = new Set(units.filter((u) => u.boardPos !== null).map((u) => `${u.boardPos!.row},${u.boardPos!.col}`));
      for (const row of def.range === 1 ? [3, 4, 5] : [5, 4, 3]) {
        let placed = false;
        for (const col of [2, 3, 1, 4, 0, 5]) {
          if (!taken.has(`${row},${col}`)) {
            newUnit.boardPos = { row, col };
            newUnit.benchSlot = null;
            placed = true;
            break;
          }
        }
        if (placed) break;
      }
    }

    let nextBench = [...bench];
    if (newUnit.benchSlot !== null) {
      nextBench[newUnit.benchSlot] = newUnit.uid;
    }

    const merged = applyAutoMerge([...units, newUnit], nextBench);
    setUnits(merged.units);
    setBench(merged.bench);
    setGold((g) => g - def.cost);
    setDryRolls(0);
    setShop((prev) => prev.map((c, i) => (i === idx ? null : c)));
    sfx.buy();
  };

  const handleReroll = () => {
    if (!isPrep) return;
    if (gold < 2) {
      sfx.error();
      flashToast('Need 2g to reroll.');
      return;
    }
    const assistIds = units
      .filter((u) => u.star >= 2 && u.star < MAX_UNIT_STAR)
      .map((u) => u.defId);
    setGold((g) => g - 2);
    setDryRolls((d) => d + 1);
    setShop(rollShop(level, 5, { boostDefIds: assistIds, dryRolls: dryRolls + 1 }));
    sfx.click();
  };

  const handleBuyXp = () => {
    if (!isPrep || level >= 18) return;
    if (gold < 4) {
      sfx.error();
      flashToast('Need 4g to buy XP.');
      return;
    }
    setGold((g) => g - 4);
    let nextXp = xp + 4;
    let nextLv = level;
    while (nextLv < 18) {
      const need = XP_TO_NEXT_LEVEL[nextLv] ?? 999;
      if (nextXp >= need) {
        nextXp -= need;
        nextLv += 1;
        sfx.merge();
      } else {
        break;
      }
    }
    setXp(nextXp);
    setLevel(nextLv);
  };

  const handleBuyTeamHp = () => {
    if (!isPrep) return;
    if (gold < 6) {
      sfx.error();
      flashToast('Need 6g to upgrade Team HP (+15).');
      return;
    }
    setGold((g) => g - 6);
    setHpUpgrades((h) => h + 1);
    sfx.buy();
    flashToast('Upgraded Team HP +15!');
  };

  const selectedUnit = useMemo(() => units.find((u) => u.uid === selectedUid) ?? null, [units, selectedUid]);

  const ascendInfo = useMemo(() => {
    if (!selectedUnit || selectedUnit.star >= MAX_UNIT_STAR) return null;
    const def = CHAMP_BY_ID[selectedUnit.defId];
    if (!def) return null;
    const dup = units.find((u) => u.uid !== selectedUnit.uid && u.defId === selectedUnit.defId && u.star >= 1);
    const cost = getUnitAscendCost(def.cost, selectedUnit.star, Boolean(dup));
    return { cost, hasDup: Boolean(dup), dupUid: dup?.uid ?? null };
  }, [selectedUnit, units]);

  const handleAscendSelected = () => {
    if (!isPrep || !selectedUnit || !ascendInfo) return;
    if (gold < ascendInfo.cost) {
      sfx.error();
      flashToast(`Need ${ascendInfo.cost}g to ascend ${CHAMP_BY_ID[selectedUnit.defId]?.name}.`);
      return;
    }
    setGold((g) => g - ascendInfo.cost);
    setUnits((prev) =>
      prev
        .filter((u) => u.uid !== ascendInfo.dupUid)
        .map((u) => (u.uid === selectedUnit.uid ? { ...u, star: (u.star + 1) as StarRank } : u))
    );
    if (ascendInfo.dupUid) {
      setBench((prev) => prev.map((id) => (id === ascendInfo.dupUid ? null : id)));
    }
    sfx.merge();
    flashToast(
      `Ascended ${CHAMP_BY_ID[selectedUnit.defId]?.name} to ★${selectedUnit.star + 1}!`
    );
  };

  const handleSellSelected = () => {
    if (!isPrep || !selectedUnit) return;
    const val = getSellValue(selectedUnit);
    setGold((g) => g + val);
    setBagItems((prev) => [...prev, ...selectedUnit.items].slice(0, 12));
    setUnits((prev) => prev.filter((u) => u.uid !== selectedUnit.uid));
    setBench((prev) => prev.map((id) => (id === selectedUnit.uid ? null : id)));
    setSelectedUid(null);
    sfx.sell();
    flashToast(`Sold for +${val}g.`);
  };

  const equipItemToUnit = (unitUid: string, bagIdx: number) => {
    const itemId = bagItems[bagIdx];
    const target = units.find((u) => u.uid === unitUid);
    if (!itemId || !target) return;

    // Auto-combine if holding a matching component recipe
    if (ITEMS[itemId].isComponent) {
      const compIdx = target.items.findIndex((it) => Boolean(findRecipeResult(it, itemId)));
      if (compIdx >= 0) {
        const result = findRecipeResult(target.items[compIdx], itemId)!;
        const nextItems = [...target.items];
        const nextStars = target.itemStars ? [...target.itemStars] : target.items.map(() => 1);
        nextItems[compIdx] = result;
        nextStars[compIdx] = Math.min(5, (nextStars[compIdx] ?? 1) + 1);
        setUnits((prev) =>
          prev.map((u) => (u.uid === unitUid ? { ...u, items: nextItems, itemStars: nextStars } : u))
        );
        setBagItems((prev) => prev.filter((_, i) => i !== bagIdx));
        setSelectedBagIdx(null);
        sfx.merge();
        flashToast(`Forged ${ITEMS[result].name} on ${CHAMP_BY_ID[target.defId]?.name}!`);
        return;
      }
    }

    if (target.items.length >= MAX_UNIT_ITEMS) {
      sfx.error();
      flashToast(`Unit already holds ${MAX_UNIT_ITEMS} items.`);
      return;
    }

    setUnits((prev) =>
      prev.map((u) =>
        u.uid === unitUid
          ? {
              ...u,
              items: [...u.items, itemId],
              itemStars: [...(u.itemStars ?? u.items.map(() => 1)), 1],
            }
          : u
      )
    );
    setBagItems((prev) => prev.filter((_, i) => i !== bagIdx));
    setSelectedBagIdx(null);
    sfx.buy();
  };

  // Handle clicking any tile on the 12x6 board
  const handleBoardTileClick = (row: number, col: number) => {
    if (!isPrep || !yourSlot) return;
    const isMyHalf = col >= myColOffset && col < myColOffset + HALF_BOARD_COLS && row >= 3;
    if (!isMyHalf) return;
    const localCol = col - myColOffset;
    const occupant = units.find((u) => u.boardPos?.row === row && u.boardPos?.col === localCol);

    if (selectedBagIdx !== null && occupant) {
      equipItemToUnit(occupant.uid, selectedBagIdx);
      return;
    }

    if (!selectedUid) {
      if (occupant) {
        setSelectedUid(occupant.uid);
        sfx.click();
      }
      return;
    }

    if (occupant && occupant.uid === selectedUid) {
      setSelectedUid(null);
      return;
    }

    const moving = units.find((u) => u.uid === selectedUid);
    if (!moving) return;

    // Prevent exceeding team cap when moving from bench to empty tile
    if (!moving.boardPos && !occupant && myBoardUnits.length >= teamCap) {
      sfx.error();
      flashToast(`Team cap ${teamCap} reached — buy XP to deploy more!`);
      return;
    }

    const prevPos = moving.boardPos;
    const prevBench = moving.benchSlot;

    setUnits((prev) =>
      prev.map((u) => {
        if (u.uid === moving.uid) {
          return { ...u, boardPos: { row, col: localCol }, benchSlot: null };
        }
        if (occupant && u.uid === occupant.uid) {
          return { ...u, boardPos: prevPos, benchSlot: prevBench };
        }
        return u;
      })
    );
    setBench((prev) => {
      const next = [...prev];
      if (prevBench !== null) next[prevBench] = occupant ? occupant.uid : null;
      return next;
    });
    setSelectedUid(null);
    sfx.click();
  };

  const handleBenchClick = (slotIdx: number) => {
    if (!isPrep) return;
    const occUid = bench[slotIdx];
    if (selectedBagIdx !== null && occUid) {
      equipItemToUnit(occUid, selectedBagIdx);
      return;
    }
    if (!selectedUid) {
      if (occUid) {
        setSelectedUid(occUid);
        sfx.click();
      }
      return;
    }
    if (occUid === selectedUid) {
      setSelectedUid(null);
      return;
    }
    const moving = units.find((u) => u.uid === selectedUid);
    if (!moving) return;
    const occ = occUid ? units.find((u) => u.uid === occUid) ?? null : null;
    const prevPos = moving.boardPos;
    const prevBench = moving.benchSlot;

    setUnits((prev) =>
      prev.map((u) => {
        if (u.uid === moving.uid) return { ...u, boardPos: null, benchSlot: slotIdx };
        if (occ && u.uid === occ.uid) return { ...u, boardPos: prevPos, benchSlot: prevBench };
        return u;
      })
    );
    setBench((prev) => {
      const next = [...prev];
      next[slotIdx] = moving.uid;
      if (prevBench !== null) next[prevBench] = occ ? occ.uid : null;
      return next;
    });
    setSelectedUid(null);
    sfx.click();
  };

  const handlePickBoon = (aug: AugmentDef) => {
    if (!roomState) return;
    setAugments((prev) => [...prev, aug.id]);
    setBoonPickedRounds((prev) => [...prev, roomState.round]);
    setBoonChoices(null);
    if (aug.id === 'rich_get_richer') setGold((g) => g + 12);
    if (aug.id === 'golden_foundry') {
      const drop = CRAFTED_ITEMS[roomState.round % CRAFTED_ITEMS.length];
      setBagItems((prev) => (prev.length < 12 ? [...prev, drop] : prev));
    }
    sfx.merge();
    flashToast(`Boon chosen: ${aug.name}`);
  };

  const handleCopyCode = async () => {
    if (!roomState) return;
    try {
      await navigator.clipboard.writeText(roomState.code);
      setCopiedCode(true);
      sfx.buy();
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      flashToast('Select and copy the room code manually.');
    }
  };

  const handleCopyInviteLink = async () => {
    if (!roomState) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${roomState.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      sfx.buy();
      flashToast(`Copied invite link for ${roomState.code}!`);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      flashToast(`Share link: ${url}`);
    }
  };

  const handleSendGold = () => {
    if (gold < 5) {
      sfx.error();
      flashToast('Need at least 5g to send a gift.');
      return;
    }
    if (!partner || partner.isAiPartner) {
      flashToast('Sending gold requires a live friend in the room.');
      return;
    }
    setGold((g) => g - 5);
    send({ type: 'team:gift_gold', amount: 5 });
    sfx.buy();
    flashToast(`Sent 5g to ${partner.name}!`);
  };

  // Build map of units on the 12x6 double board during Prep
  const prepBoardMap = useMemo(() => {
    const map = new Map<
      string,
      { unit: OwnedUnit; owner: 'host' | 'guest' | 'ai1' | 'ai2'; isMine: boolean }
    >();
    if (!roomState) return map;

    for (const u of roomState.aiWaveLeft) {
      if (u.boardPos) map.set(`${u.boardPos.row},${u.boardPos.col}`, { unit: u, owner: 'ai1', isMine: false });
    }
    for (const u of roomState.aiWaveRight) {
      if (u.boardPos)
        map.set(`${u.boardPos.row},${u.boardPos.col + HALF_BOARD_COLS}`, {
          unit: u,
          owner: 'ai2',
          isMine: false,
        });
    }
    // Host units (left half)
    const hostUnits = yourSlot === 'host' ? myBoardUnits : roomState.host.boardUnits;
    for (const u of hostUnits) {
      if (u.boardPos)
        map.set(`${u.boardPos.row},${u.boardPos.col}`, {
          unit: u,
          owner: 'host',
          isMine: yourSlot === 'host',
        });
    }
    // Guest units (right half)
    const guestUnits =
      yourSlot === 'guest' ? myBoardUnits : roomState.guest?.boardUnits ?? [];
    for (const u of guestUnits) {
      if (u.boardPos)
        map.set(`${u.boardPos.row},${u.boardPos.col + HALF_BOARD_COLS}`, {
          unit: u,
          owner: 'guest',
          isMine: yourSlot === 'guest',
        });
    }
    return map;
  }, [roomState, yourSlot, myBoardUnits]);

  const combatUnitMap = useMemo(() => {
    const map = new Map<string, NonNullable<CombatSnapshot['units'][number]>>();
    if (!combatSnap) return map;
    for (const u of combatSnap.units) {
      if (u.alive) map.set(`${u.row},${u.col}`, u);
    }
    return map;
  }, [combatSnap]);

  const waveRecap = useMemo(() => {
    if (!combatSnap || !roomState) return null;
    const stats = {
      host: { damage: 0, heal: 0, kills: 0 },
      guest: { damage: 0, heal: 0, kills: 0 },
    };
    for (const u of combatSnap.units) {
      if (u.team !== 'a') continue;
      const side = getAllyOwnerTag(u.uid);
      stats[side].damage += Math.round(u.damageDealt);
      stats[side].heal += Math.round(u.healingDone);
      stats[side].kills += u.kills;
    }
    const maxDmg = Math.max(1, stats.host.damage, stats.guest.damage);
    return { ...stats, maxDmg };
  }, [combatSnap, roomState]);

  const visibleCols = useMemo(() => {
    if (boardView === 'mine') {
      return Array.from({ length: HALF_BOARD_COLS }, (_, i) => myColOffset + i);
    }
    if (boardView === 'partner') {
      const partnerOffset = myColOffset === 0 ? HALF_BOARD_COLS : 0;
      return Array.from({ length: HALF_BOARD_COLS }, (_, i) => partnerOffset + i);
    }
    return Array.from({ length: DOUBLE_BOARD_COLS }, (_, i) => i);
  }, [boardView, myColOffset]);

  const visibleStartCol = visibleCols[0] ?? 0;
  const visibleColCount = visibleCols.length;

  const prepSecondsLeft =
    roomState?.prepEndsAt ? Math.max(0, Math.ceil((roomState.prepEndsAt - nowMs) / 1000)) : null;

  // Loading / connecting screen
  if (!roomState) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center p-6">
        <div className="modal-frame rounded-2xl p-8 max-w-md w-full text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#F5B742]/15 border border-[#F5B742]/40 mx-auto flex items-center justify-center text-[#F5B742]">
            <Users size={22} />
          </div>
          <h2 className="font-display text-2xl font-bold text-[#F2EEE4]">
            {error ? 'Could Not Open Room' : 'Connecting Live Co-op...'}
          </h2>
          <p className="text-xs text-[#94A1BE]">
            {error ?? 'Opening your real-time 2v2 combined double board.'}
          </p>
          <button
            type="button"
            onClick={onExit}
            className="px-5 py-2.5 rounded-xl bg-[#1D2542] hover:bg-[#273259] border border-white/15 text-xs font-semibold text-[#F2EEE4] cursor-pointer"
          >
            Back to Lobby
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-[calc(100vh-3.5rem)] w-full pb-6">
      {/* Subtle atmospheric citadel backdrop */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <img
          src={roomState.round >= 8 ? ASSETS.bossArenaBg : ASSETS.coopArenaBg}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-[0.3]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#090C14]/82 via-[#0C101A]/78 to-[#07090F]/94" />
      </div>

      <div className="relative z-10 max-w-[1780px] mx-auto px-2 sm:px-4 pt-3 space-y-2.5">
        {/* Compact Top Bar */}
        <div className="panel-surface rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onExit}
              className="px-2.5 py-1.5 rounded-lg bg-[#1A2136] hover:bg-[#252E4A] border border-white/10 text-xs font-medium text-[#CBD4E6] inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft size={13} />
              Leave
            </button>
            <button
              type="button"
              onClick={handleCopyCode}
              className="px-2.5 py-1.5 rounded-lg bg-[#F5B742]/12 hover:bg-[#F5B742]/20 border border-[#F5B742]/40 text-xs font-mono font-bold text-[#F5B742] inline-flex items-center gap-1.5 cursor-pointer"
              title="Copy live room code"
            >
              <span>{roomState.code}</span>
              {copiedCode ? <Check size={12} className="text-[#36D399]" /> : <Copy size={12} />}
            </button>
            <button
              type="button"
              onClick={handleCopyInviteLink}
              className="px-2 py-1.5 rounded-lg bg-[#5BA4F5]/12 hover:bg-[#5BA4F5]/22 border border-[#5BA4F5]/40 text-[11px] font-semibold text-[#9ED0FF] inline-flex items-center gap-1 cursor-pointer"
              title="Copy one-click invite link"
            >
              {copiedLink ? <Check size={12} className="text-[#36D399]" /> : <Link2 size={12} />}
              <span className="hidden sm:inline">{copiedLink ? 'Link Copied' : 'Invite'}</span>
            </button>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                status === 'connected' ? 'text-[#7CECC2]' : 'text-[#FFA8A4]'
              }`}
            >
              {status === 'connected' ? <Wifi size={12} /> : <WifiOff size={12} />}
              {status === 'connected' ? 'Live' : status}
            </span>
            <button
              type="button"
              disabled={saveState === 'saving'}
              onClick={() => void persistCheckpoint(true)}
              className={`px-2 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-55 ${
                saveState === 'saved'
                  ? 'bg-[#36D399]/14 border-[#36D399]/40 text-[#7CECC2]'
                  : saveState === 'error'
                  ? 'bg-[#F2645D]/14 border-[#F2645D]/40 text-[#FFA8A4]'
                  : 'bg-[#1A2136] hover:bg-[#252E4A] border-white/12 text-[#CBD4E6]'
              }`}
              title="Save this co-op room, your heroes, and items to your Google account"
            >
              {saveState === 'saving' ? (
                <Loader2 size={11} className="animate-spin" />
              ) : (
                <Cloud size={11} />
              )}
              {saveState === 'saving' ? 'Saving...' : saveState === 'saved' ? 'Saved' : 'Save'}
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-xs font-semibold text-[#F2EEE4]">
              Round{' '}
              <span className="text-[#F5B742]">
                {roomState.round}
                {roomState.endless ? ' ∞' : `/${COOP_TARGET_ROUND}`}
              </span>
            </div>
            <div className="flex items-center gap-1.5 min-w-[140px]">
              <Heart size={13} className="text-[#36D399] shrink-0" />
              <div className="flex-1 h-2.5 rounded-full bg-[#0A0E18] border border-white/10 overflow-hidden">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${Math.max(0, Math.min(100, (roomState.teamHp / roomState.maxTeamHp) * 100))}%`,
                    background:
                      roomState.teamHp > roomState.maxTeamHp * 0.5
                        ? '#36D399'
                        : roomState.teamHp > roomState.maxTeamHp * 0.25
                        ? '#F5B742'
                        : '#F2645D',
                  }}
                />
              </div>
              <span className="text-[11px] font-mono font-bold text-[#F2EEE4] shrink-0">
                {roomState.teamHp}/{roomState.maxTeamHp}
              </span>
            </div>
            <span className="text-[11px] text-[#94A1BE] hidden sm:inline">
              {roomState.wins}W–{roomState.losses}L
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isPrep && roomState.pausedForPartner && (
              <div className="inline-flex items-center gap-1.5">
                <span className="px-2.5 py-1 rounded-lg bg-[#F5B742]/14 border border-[#F5B742]/45 text-[11px] font-semibold text-[#F5B742] inline-flex items-center gap-1">
                  <Pause size={11} />
                  Paused · Waiting on partner
                </span>
                {yourSlot === 'host' && (
                  <button
                    type="button"
                    onClick={() => send({ type: 'room:resume_timer' })}
                    className="px-2 py-1 rounded-lg bg-[#36D399]/16 hover:bg-[#36D399]/28 border border-[#36D399]/45 text-[11px] font-semibold text-[#7CECC2] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Play size={11} />
                    Resume
                  </button>
                )}
              </div>
            )}
            {isPrep && !roomState.pausedForPartner && prepSecondsLeft !== null && (
              <span className="px-2.5 py-1 rounded-lg bg-[#5BA4F5]/14 border border-[#5BA4F5]/40 text-xs font-mono font-bold text-[#9ED0FF]">
                PREP {prepSecondsLeft}s
              </span>
            )}
            {isCombat && (
              <>
                <span className="px-2.5 py-1 rounded-lg bg-[#F2645D]/14 border border-[#F2645D]/40 text-xs font-bold text-[#FFA8A4] inline-flex items-center gap-1">
                  <Swords size={12} />
                  LIVE 2v2
                </span>
                <button
                  type="button"
                  onClick={() => setCombatSpeed((s) => (s === 1 ? 2 : 1))}
                  className="px-2 py-1 rounded-lg bg-[#1A2136] border border-white/12 text-xs font-semibold text-[#F2EEE4] inline-flex items-center gap-1 cursor-pointer"
                >
                  <FastForward size={12} />
                  {combatSpeed}x
                </button>
              </>
            )}
          </div>
        </div>

        {/* Inline Error / Toast */}
        {(error || toast) && (
          <div
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center justify-between border ${
              error
                ? 'bg-[#F2645D]/14 border-[#F2645D]/40 text-[#FFA8A4]'
                : 'bg-[#36D399]/12 border-[#36D399]/40 text-[#7CECC2]'
            }`}
          >
            <span>{error ?? toast}</span>
            {error && (
              <button type="button" onClick={clearError} className="text-[11px] underline cursor-pointer">
                Dismiss
              </button>
            )}
          </div>
        )}

        {/* Waiting Room Lobby Card */}
        {roomState.phase === 'lobby' && (
          <div className="modal-frame rounded-2xl p-6 max-w-2xl mx-auto mt-6 space-y-5">
            <div className="text-center space-y-1">
              <h2 className="font-display text-3xl font-bold text-[#F2EEE4]">
                2v2 Double Board Lobby
              </h2>
              <p className="text-xs text-[#94A1BE]">
                Share this live code so your friend joins the exact same board on the same app link.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 py-3 px-4 rounded-xl bg-[#0B0F1A] border border-[#F5B742]/35">
              <span className="font-mono text-3xl font-bold tracking-[0.18em] text-[#F5B742]">
                {roomState.code}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="px-3 py-1.5 rounded-lg bg-[#F5B742]/18 hover:bg-[#F5B742]/28 border border-[#F5B742]/45 text-xs font-semibold text-[#F5B742] inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                {copiedCode ? 'Copied' : 'Copy Code'}
              </button>
              <button
                type="button"
                onClick={handleCopyInviteLink}
                className="px-3 py-1.5 rounded-lg bg-[#5BA4F5]/18 hover:bg-[#5BA4F5]/28 border border-[#5BA4F5]/45 text-xs font-semibold text-[#9ED0FF] inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedLink ? <Check size={14} className="text-[#36D399]" /> : <Link2 size={14} />}
                {copiedLink ? 'Invite Copied' : 'Copy Invite Link'}
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              {/* Host Slot */}
              <div className="panel-surface rounded-xl p-4 border border-[#F5B742]/40">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#F5B742]">
                  Left Half · Host
                </div>
                <div className="text-base font-bold text-[#F2EEE4] mt-1 flex items-center gap-2">
                  <Crown size={15} className="text-[#F5B742]" />
                  {roomState.host.name}
                  {yourSlot === 'host' && (
                    <span className="text-[10px] text-[#7CECC2] font-normal">(You)</span>
                  )}
                </div>
                <div className="text-[11px] text-[#7CECC2] mt-1">
                  {roomState.host.connected ? 'Connected' : 'Reconnecting...'}
                </div>
              </div>

              {/* Guest Slot */}
              <div className="panel-surface rounded-xl p-4 border border-[#5BA4F5]/40">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7CE8FF]">
                  Right Half · Partner
                </div>
                {roomState.guest ? (
                  <>
                    <div className="text-base font-bold text-[#F2EEE4] mt-1 flex items-center gap-2">
                      <Shield size={15} className="text-[#7CE8FF]" />
                      {roomState.guest.name}
                      {yourSlot === 'guest' && (
                        <span className="text-[10px] text-[#7CECC2] font-normal">(You)</span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#7CECC2] mt-1">
                      {roomState.guest.isAiPartner
                        ? 'AI Partner ready'
                        : roomState.guest.connected
                        ? 'Connected'
                        : 'Reconnecting...'}
                    </div>
                  </>
                ) : (
                  <div className="mt-2 space-y-2">
                    <div className="text-xs text-[#94A1BE]">Waiting for a friend to join...</div>
                    {yourSlot === 'host' && (
                      <button
                        type="button"
                        onClick={() => send({ type: 'room:add_ai_partner' })}
                        className="px-3 py-1.5 rounded-lg bg-[#1D2542] hover:bg-[#273259] border border-white/15 text-[11px] font-semibold text-[#F2EEE4] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <UserPlus size={12} />
                        Add AI Partner Instead
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {yourSlot === 'host' ? (
              <button
                type="button"
                disabled={!roomState.guest}
                onClick={() => send({ type: 'room:start' })}
                className="w-full py-3.5 rounded-xl retro-cta font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Swords size={16} />
                {roomState.guest
                  ? 'Start Live 2v2 Double Board'
                  : 'Waiting for Partner to Join...'}
              </button>
            ) : (
              <div className="text-center text-xs text-[#7CE8FF] py-2 font-medium">
                You&apos;re in! Waiting for {roomState.host.name} to start the match...
              </div>
            )}
          </div>
        )}

        {/* Main 12x6 Double Board Arena */}
        {roomState.phase !== 'lobby' && (
          <>
            {/* Player Headers Directly Above Left & Right Halves */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="px-3 py-1.5 rounded-lg bg-[#F5B742]/10 border border-[#F5B742]/30 flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-bold text-[#F5B742] truncate">
                    {roomState.host.name} {yourSlot === 'host' ? '(You)' : ''}
                  </span>
                  <span className="text-[11px] text-[#CBD4E6]">
                    Lv.{roomState.host.level} · {roomState.host.boardUnits.length}u
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] text-[#FFA8A4] hidden sm:inline">
                    vs {roomState.aiNames[0]}
                  </span>
                  {isPrep && (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        roomState.host.ready
                          ? 'bg-[#36D399]/20 text-[#7CECC2]'
                          : 'bg-white/10 text-[#94A1BE]'
                      }`}
                    >
                      {roomState.host.ready ? 'READY' : 'PREP'}
                    </span>
                  )}
                </div>
              </div>

              <div className="px-3 py-1.5 rounded-lg bg-[#5BA4F5]/10 border border-[#5BA4F5]/30 flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-bold text-[#7CE8FF] truncate">
                    {roomState.guest?.name ?? 'Partner'} {yourSlot === 'guest' ? '(You)' : ''}
                  </span>
                  <span className="text-[11px] text-[#CBD4E6]">
                    Lv.{roomState.guest?.level ?? 1} · {roomState.guest?.boardUnits.length ?? 0}u
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] text-[#FFA8A4] hidden sm:inline">
                    vs {roomState.aiNames[1]}
                  </span>
                  {isPrep && (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        roomState.guest?.ready
                          ? 'bg-[#36D399]/20 text-[#7CECC2]'
                          : 'bg-white/10 text-[#94A1BE]'
                      }`}
                    >
                      {roomState.guest?.ready ? 'READY' : 'PREP'}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Mobile-friendly Board View Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg bg-[#0C111E] border border-white/12 p-0.5 text-[11px] font-semibold">
                {(
                  [
                    { id: 'full', label: 'Full 12×6' },
                    { id: 'mine', label: 'My Half' },
                    { id: 'partner', label: partner ? partner.name.split(' ')[0] : 'Partner' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBoardView(opt.id)}
                    className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                      boardView === opt.id
                        ? 'bg-[#F5B742]/20 text-[#F5B742]'
                        : 'text-[#94A1BE] hover:text-[#F2EEE4]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {selectedUnit && (
                <div className="px-2.5 py-1 rounded-lg bg-[#131A2C] border border-white/12 text-[11px] text-[#CBD4E6] flex items-center gap-2">
                  <span className="font-bold text-[#F5B742]">
                    {CHAMP_BY_ID[selectedUnit.defId]?.name} {getStarLabel(selectedUnit.star)}
                  </span>
                  <span>
                    HP {Math.round((CHAMP_BY_ID[selectedUnit.defId]?.maxHp ?? 0) * Math.pow(1.65, selectedUnit.star - 1))}
                  </span>
                  <span>
                    ATK {Math.round((CHAMP_BY_ID[selectedUnit.defId]?.ad ?? 0) * Math.pow(1.5, selectedUnit.star - 1))}
                  </span>
                  <span className="hidden sm:inline text-[#94A1BE]">
                    Rng {CHAMP_BY_ID[selectedUnit.defId]?.range ?? 1}
                  </span>
                </div>
              )}
            </div>

            {/* 12×6 Combined Double Board */}
            <div className="relative rounded-2xl border border-white/15 bg-[#0C111E]/90 p-1.5 sm:p-2 overflow-x-auto shadow-[0_14px_38px_rgba(0,0,0,0.45)]">
              <div className={`${boardView === 'full' ? 'min-w-[680px]' : 'min-w-[300px]'} relative`}>
                {/* Vertical divider between left & right halves during prep */}
                {!isCombat && boardView === 'full' && (
                  <div
                    className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[2px] z-20"
                    style={{
                      background:
                        'linear-gradient(to bottom, rgba(242,100,93,0.45), rgba(245,183,66,0.55) 50%, rgba(124,232,255,0.55))',
                    }}
                  />
                )}
                {/* Horizontal midline separating AI vs Players */}
                <div
                  className="pointer-events-none absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[2px] z-10"
                  style={{
                    background:
                      'linear-gradient(to right, rgba(245,183,66,0.22), rgba(255,255,255,0.45), rgba(124,232,255,0.22))',
                  }}
                />

                <div className={`grid ${boardView === 'full' ? 'grid-cols-12' : 'grid-cols-6'} gap-1`}>
                  {Array.from({ length: DOUBLE_BOARD_ROWS }).map((_, r) =>
                    visibleCols.map((c) => {
                      const key = `${r},${c}`;
                      const isEnemyRow = r < 3;
                      const isHostSide = c < HALF_BOARD_COLS;
                      const isMyTile =
                        isPrep &&
                        !isEnemyRow &&
                        ((yourSlot === 'host' && isHostSide) || (yourSlot === 'guest' && !isHostSide));

                      const combatUnit = isCombat ? combatUnitMap.get(key) : null;
                      const prepEntry = !isCombat ? prepBoardMap.get(key) : null;
                      const isSelected = Boolean(prepEntry?.isMine && prepEntry.unit.uid === selectedUid);

                      // Combat visuals
                      const hpPct = combatUnit
                        ? Math.max(0, Math.min(100, (combatUnit.hp / combatUnit.maxHp) * 100))
                        : 0;
                      const manaPct = combatUnit
                        ? Math.max(0, Math.min(100, (combatUnit.mana / combatUnit.maxMana) * 100))
                        : 0;

                      const ringColor = combatUnit
                        ? combatUnit.team === 'b'
                          ? getEnemyOwnerTag(combatUnit.uid) === 'ai1'
                            ? '#F2645D'
                            : '#EC789C'
                          : getAllyOwnerTag(combatUnit.uid) === 'host'
                          ? '#F5B742'
                          : '#7CE8FF'
                        : prepEntry?.owner === 'host'
                        ? '#F5B742'
                        : prepEntry?.owner === 'guest'
                        ? '#7CE8FF'
                        : prepEntry?.owner === 'ai1'
                        ? '#F2645D'
                        : '#EC789C';

                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handleBoardTileClick(r, c)}
                          className={`relative aspect-[1/0.92] rounded-lg border board-tile-inlaid flex flex-col items-center justify-center transition-all select-none ${
                            isEnemyRow
                              ? 'bg-[#1B1320]/86 border-[#F2645D]/22'
                              : isHostSide
                              ? isMyTile
                                ? 'bg-[#1E1C29]/90 border-[#F5B742]/32 hover:border-[#F5B742]/80 cursor-pointer'
                                : 'bg-[#151824]/84 border-[#F5B742]/16'
                              : isMyTile
                              ? 'bg-[#142030]/90 border-[#7CE8FF]/32 hover:border-[#7CE8FF]/80 cursor-pointer'
                              : 'bg-[#131926]/84 border-[#7CE8FF]/16'
                          } ${isSelected ? 'ring-2 ring-[#36D399] z-20' : ''}`}
                        >
                          {/* Combat unit */}
                          {combatUnit && (
                            <div className="w-full h-full p-0.5 flex flex-col items-center justify-between">
                              <div className="w-full space-y-[1px]">
                                <div className="w-full h-1.5 rounded-full bg-black/70 overflow-hidden">
                                  <div
                                    className="h-full"
                                    style={{
                                      width: `${hpPct}%`,
                                      background: combatUnit.team === 'a' ? ringColor : '#F2645D',
                                    }}
                                  />
                                </div>
                                <div className="w-full h-1 rounded-full bg-black/60 overflow-hidden">
                                  <div
                                    className="h-full bg-[#5BA4F5]"
                                    style={{ width: `${manaPct}%` }}
                                  />
                                </div>
                              </div>
                              <div
                                className="rounded-full p-[1px]"
                                style={{ boxShadow: `0 0 0 2px ${ringColor}` }}
                              >
                                <UnitEmblem
                                  id={combatUnit.defId}
                                  accent={CHAMP_BY_ID[combatUnit.defId]?.accent ?? ringColor}
                                  size={30}
                                />
                              </div>
                              <div className="text-[9px] font-bold leading-none text-[#F2EEE4] truncate max-w-full">
                                <span style={{ color: '#F5C758' }}>{getStarLabel(combatUnit.star)}</span>
                              </div>
                            </div>
                          )}

                          {/* Prep unit */}
                          {!combatUnit && prepEntry && (
                            <div className="w-full h-full p-0.5 flex flex-col items-center justify-between">
                              <div className="text-[9px] font-bold text-[#F5C758] leading-none">
                                {getStarLabel(prepEntry.unit.star)}
                              </div>
                              <div
                                className="rounded-full p-[1px]"
                                style={{ boxShadow: `0 0 0 2px ${ringColor}` }}
                              >
                                <UnitEmblem
                                  id={prepEntry.unit.defId}
                                  accent={CHAMP_BY_ID[prepEntry.unit.defId]?.accent ?? ringColor}
                                  size={30}
                                />
                              </div>
                              <div className="flex items-center gap-[2px] min-h-[10px]">
                                {prepEntry.unit.items.slice(0, 4).map((it, i) => (
                                  <ItemIcon key={i} id={it} size={10} />
                                ))}
                              </div>
                            </div>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Floating damage/heal numbers during combat */}
                {isCombat && combatSnap && combatSnap.floats.length > 0 && (
                  <div className="pointer-events-none absolute inset-0 z-30">
                    {combatSnap.floats
                      .filter((f) => f.col >= visibleStartCol && f.col < visibleStartCol + visibleColCount)
                      .slice(-14)
                      .map((f) => (
                      <div
                        key={f.id}
                        className="absolute text-[11px] font-extrabold drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
                        style={{
                          left: `${((f.col - visibleStartCol + 0.5) / visibleColCount) * 100}%`,
                          top: `${((f.row + 0.2) / DOUBLE_BOARD_ROWS) * 100}%`,
                          transform: 'translate(-50%, -50%)',
                          color:
                            f.kind === 'heal'
                              ? '#7CECC2'
                              : f.kind === 'crit'
                              ? '#FFE066'
                              : f.kind === 'shield'
                              ? '#7CE8FF'
                              : '#FFA8A4',
                        }}
                      >
                        {f.text}
                      </div>
                    ))}
                  </div>
                )}

                {/* Result / Victory / Game Over Banner Overlay */}
                {(roomState.phase === 'result' ||
                  roomState.phase === 'victory' ||
                  roomState.phase === 'gameover') && (
                  <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-[2px] rounded-xl">
                    <div className="modal-frame rounded-2xl px-7 py-5 text-center space-y-3 max-w-md">
                      <div className="font-display text-3xl font-bold text-[#F2EEE4]">
                        {roomState.phase === 'victory'
                          ? 'Double Victory!'
                          : roomState.phase === 'gameover'
                          ? 'Defeated'
                          : roomState.lastResult?.winner === 'a'
                          ? `Round ${roomState.round} Won!`
                          : roomState.lastResult?.winner === 'draw'
                          ? `Round ${roomState.round} Draw`
                          : `Round ${roomState.round} Lost`}
                      </div>
                      {roomState.lastResult && (
                        <p className="text-xs text-[#CBD4E6]">
                          {roomState.lastResult.winner === 'b'
                            ? `-${roomState.lastResult.damageTaken} Team HP · `
                            : ''}
                          +{roomState.lastResult.goldAwarded}g each
                          {roomState.lastResult.healed > 0
                            ? ` · +${roomState.lastResult.healed} Team HP`
                            : ''}
                        </p>
                      )}
                      {waveRecap && (
                        <div className="rounded-xl bg-[#0B0F1A]/85 border border-white/10 p-3 space-y-2 text-left text-[11px]">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#94A1BE]">
                            Wave Recap · Damage / Healing / Kills
                          </div>
                          {(
                            [
                              { label: roomState.host.name, color: '#F5B742', data: waveRecap.host },
                              { label: roomState.guest?.name ?? 'Partner', color: '#7CE8FF', data: waveRecap.guest },
                            ] as const
                          ).map((row) => (
                            <div key={row.label} className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold truncate" style={{ color: row.color }}>
                                  {row.label}
                                </span>
                                <span className="font-mono text-[#CBD4E6] shrink-0">
                                  {row.data.damage.toLocaleString()} dmg · {row.data.heal.toLocaleString()} heal · {row.data.kills} KO
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{
                                    width: `${Math.max(4, (row.data.damage / waveRecap.maxDmg) * 100)}%`,
                                    background: row.color,
                                  }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      {coopRewardBanner && (roomState.phase === 'victory' || roomState.phase === 'gameover') && (
                        <div className="rounded-xl bg-[#36D399]/12 border border-[#36D399]/35 px-3 py-2 text-xs text-[#7CECC2] font-semibold">
                          +{coopRewardBanner.xp} XP · +{coopRewardBanner.shards} Shards saved
                          {coopRewardBanner.leveledUp ? ` · Level ${coopRewardBanner.newLevel}!` : ''}
                        </div>
                      )}
                      {roomState.phase === 'result' && (
                        <p className="text-[11px] text-[#94A1BE]">Next round starting in a moment...</p>
                      )}
                      {(roomState.phase === 'victory' || roomState.phase === 'gameover') &&
                        yourSlot === 'host' && (
                          <div className="flex items-center justify-center gap-2 pt-1">
                            {roomState.phase === 'victory' && (
                              <button
                                type="button"
                                onClick={() => send({ type: 'room:continue_endless' })}
                                className="px-4 py-2 rounded-xl retro-cta text-xs font-semibold cursor-pointer"
                              >
                                Continue Endless (+25 HP)
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => send({ type: 'room:restart' })}
                              className="px-4 py-2 rounded-xl bg-[#1D2542] hover:bg-[#273259] border border-white/15 text-xs font-semibold text-[#F2EEE4] cursor-pointer"
                            >
                              Rematch
                            </button>
                          </div>
                        )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Co-op Team Actions + Live Feed Strip */}
            <div className="panel-surface rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSendGold}
                  disabled={!partner || partner.isAiPartner || gold < 5}
                  className="px-2.5 py-1 rounded-lg bg-[#F5B742]/14 hover:bg-[#F5B742]/24 border border-[#F5B742]/40 text-[11px] font-semibold text-[#F5B742] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Coins size={12} />
                  Send 5g
                </button>
                <button
                  type="button"
                  onClick={() => send({ type: 'team:gift_heal', amount: 8 })}
                  className="px-2.5 py-1 rounded-lg bg-[#36D399]/14 hover:bg-[#36D399]/24 border border-[#36D399]/40 text-[11px] font-semibold text-[#7CECC2] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Heart size={12} />
                  Team Mend +8
                </button>
                <div className="hidden md:flex items-center gap-1 pl-1">
                  {QUICK_PINGS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => send({ type: 'team:ping', text: p })}
                      className="px-2 py-1 rounded-md bg-[#161C2E] hover:bg-[#222B45] border border-white/10 text-[10px] text-[#CBD4E6] cursor-pointer"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <div className="text-[11px] text-[#94A1BE] inline-flex items-center gap-1.5 max-w-[360px] truncate">
                <MessageSquare size={12} className="text-[#7CE8FF] shrink-0" />
                <span className="truncate">
                  {roomState.feed[roomState.feed.length - 1]?.text ?? 'Room live.'}
                </span>
              </div>
            </div>

            {/* Active Traits & Boon Strip */}
            <div className="flex flex-wrap items-center gap-1.5">
              {activeTraitEntries.map((t) => (
                <TraitTooltip
                  key={t.id}
                  trait={TRAITS[t.id]}
                  count={t.count}
                  ownedDefIds={myBoardUnits.map((u) => u.defId)}
                  className="inline-block"
                >
                  <div
                    className={`px-2 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-default ${
                      t.tier >= 0
                        ? 'bg-[#F5B742]/14 border-[#F5B742]/45 text-[#F2EEE4]'
                        : 'bg-[#141A2B] border-white/10 text-[#94A1BE]'
                    }`}
                  >
                    <TraitIcon id={t.id} color={TRAITS[t.id].color} size={13} />
                    <span>{TRAITS[t.id].name}</span>
                    <span className="font-mono text-[#F5B742]">{t.count}</span>
                  </div>
                </TraitTooltip>
              ))}
              {augments.map((augId, idx) => {
                const aug = AUGMENTS.find((a) => a.id === augId);
                if (!aug) return null;
                return (
                  <BoonTooltip key={`${augId}_${idx}`} augment={aug} className="inline-block">
                    <div className="px-2 py-1 rounded-lg bg-[#5BA4F5]/14 border border-[#5BA4F5]/40 text-[11px] font-semibold text-[#9ED0FF] inline-flex items-center gap-1.5 cursor-default">
                      <BoonIcon id={aug.id} tier={aug.tier} size={15} />
                      {aug.name}
                    </div>
                  </BoonTooltip>
                );
              })}
            </div>

            {/* Bench + Item Bag */}
            <div className="grid lg:grid-cols-[1fr_auto] gap-2">
              <div className="panel-surface rounded-xl p-2 flex items-center gap-1.5 overflow-x-auto">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94A1BE] px-1 shrink-0">
                  Bench
                </span>
                {bench.map((uid, idx) => {
                  const u = uid ? units.find((x) => x.uid === uid) : null;
                  const isSel = Boolean(u && u.uid === selectedUid);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleBenchClick(idx)}
                      className={`w-12 h-12 rounded-lg border shrink-0 flex flex-col items-center justify-center cursor-pointer transition-all ${
                        isSel
                          ? 'border-[#36D399] bg-[#36D399]/15'
                          : 'border-white/10 bg-[#0D121F] hover:border-white/25'
                      }`}
                    >
                      {u && (
                        <>
                          <UnitEmblem
                            id={u.defId}
                            accent={CHAMP_BY_ID[u.defId]?.accent ?? '#F5B742'}
                            size={28}
                          />
                          <span className="text-[8px] font-bold text-[#F5C758] leading-none">
                            {getStarLabel(u.star)}
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="panel-surface rounded-xl p-2 flex items-center gap-1.5 overflow-x-auto">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94A1BE] px-1 shrink-0">
                  Bag
                </span>
                {bagItems.length === 0 ? (
                  <span className="text-[11px] text-[#5F6E8E] px-2">Empty</span>
                ) : (
                  bagItems.map((it, idx) => (
                    <ItemTooltip key={`${it}_${idx}`} itemId={it} contextLabel="Click item, then hero">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBagIdx((cur) => (cur === idx ? null : idx));
                          sfx.click();
                        }}
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer ${
                          selectedBagIdx === idx
                            ? 'border-[#F5B742] bg-[#F5B742]/20'
                            : 'border-white/12 bg-[#0D121F] hover:border-white/30'
                        }`}
                      >
                        <ItemIcon id={it} size={20} />
                      </button>
                    </ItemTooltip>
                  ))
                )}
              </div>
            </div>

            {/* Bottom Controls & Shop */}
            <div className="panel-surface rounded-xl p-2.5 grid lg:grid-cols-[240px_1fr_160px] gap-2.5 items-stretch">
              {/* Economy Actions */}
              <div className="grid grid-cols-2 gap-1.5">
                <div className="col-span-2 flex items-center justify-between px-2 py-1 rounded-lg bg-[#0C101C] border border-white/10 text-xs">
                  <span className="font-bold text-[#F5B742] inline-flex items-center gap-1">
                    <Coins size={13} />
                    {gold}g
                  </span>
                  <span className="text-[#CBD4E6] font-medium">
                    Lv.{level} · {myBoardUnits.length}/{teamCap} units
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleBuyXp}
                  disabled={!isPrep}
                  className="px-2 py-1.5 rounded-lg bg-[#1A233A] hover:bg-[#243152] border border-white/12 text-[11px] font-semibold text-[#9ED0FF] cursor-pointer disabled:opacity-45"
                >
                  Buy XP (4g)
                </button>
                <button
                  type="button"
                  onClick={handleReroll}
                  disabled={!isPrep}
                  className="px-2 py-1.5 rounded-lg bg-[#1A233A] hover:bg-[#243152] border border-white/12 text-[11px] font-semibold text-[#F5B742] inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45"
                >
                  <RefreshCw size={11} />
                  Roll (2g)
                </button>
                <button
                  type="button"
                  onClick={handleBuyTeamHp}
                  disabled={!isPrep}
                  className="px-2 py-1.5 rounded-lg bg-[#36D399]/14 hover:bg-[#36D399]/24 border border-[#36D399]/40 text-[11px] font-semibold text-[#7CECC2] cursor-pointer disabled:opacity-45"
                >
                  +15 HP (6g)
                </button>
                <button
                  type="button"
                  onClick={() => setShopLocked((l) => !l)}
                  className="px-2 py-1.5 rounded-lg bg-[#1A233A] border border-white/12 text-[11px] font-semibold text-[#CBD4E6] inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  {shopLocked ? <Lock size={11} /> : <Unlock size={11} />}
                  {shopLocked ? 'Locked' : 'Lock'}
                </button>
                {selectedUnit && isPrep && (
                  <>
                    {ascendInfo && (
                      <button
                        type="button"
                        onClick={handleAscendSelected}
                        className="px-2 py-1.5 rounded-lg bg-[#F5B742]/20 hover:bg-[#F5B742]/30 border border-[#F5B742]/50 text-[11px] font-bold text-[#F5B742] inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <ArrowUpCircle size={12} />
                        ★{selectedUnit.star + 1} ({ascendInfo.cost}g)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSellSelected}
                      className={`px-2 py-1.5 rounded-lg bg-[#F2645D]/15 hover:bg-[#F2645D]/25 border border-[#F2645D]/40 text-[11px] font-semibold text-[#FFA8A4] inline-flex items-center justify-center gap-1 cursor-pointer ${
                        ascendInfo ? '' : 'col-span-2'
                      }`}
                    >
                      <Trash2 size={12} />
                      Sell (+{getSellValue(selectedUnit)}g)
                    </button>
                  </>
                )}
              </div>

              {/* Shop 5 Cards */}
              <div className="grid grid-cols-5 gap-1.5">
                {shop.map((defId, idx) => {
                  const def = defId ? CHAMP_BY_ID[defId] : null;
                  const canMerge = Boolean(
                    defId && units.some((u) => u.defId === defId && u.star === 1)
                  );
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={!def || !isPrep}
                      onClick={() => handleBuyShop(idx)}
                      className={`rounded-xl p-2 border flex flex-col items-center justify-between gap-1 text-center transition-all ${
                        def
                          ? 'bg-[#121829] hover:bg-[#1B243E] cursor-pointer'
                          : 'bg-[#0B0F1A]/60 border-white/5 opacity-40'
                      }`}
                      style={{
                        borderColor: def ? `${COST_COLOR[def.cost]}66` : undefined,
                      }}
                    >
                      {def && (
                        <>
                          <div className="w-full flex items-center justify-between text-[10px] font-bold">
                            <span style={{ color: COST_COLOR[def.cost] }}>{def.cost}g</span>
                            {canMerge && (
                              <span className="text-[#36D399] font-extrabold">+PAIR</span>
                            )}
                          </div>
                          <UnitEmblem id={def.id} accent={def.accent} size={34} />
                          <div className="text-[11px] font-semibold text-[#F2EEE4] truncate w-full">
                            {def.name}
                          </div>
                          <div className="text-[9px] text-[#94A1BE] truncate w-full">
                            {def.traits.map((t) => TRAITS[t].name).join(' · ')}
                          </div>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Big Ready Toggle */}
              <button
                type="button"
                disabled={!isPrep}
                onClick={() => send({ type: 'prep:ready', ready: !(me?.ready ?? false) })}
                className={`rounded-xl font-bold text-sm flex flex-col items-center justify-center gap-1 px-3 py-3 border transition-all cursor-pointer disabled:opacity-45 ${
                  me?.ready
                    ? 'bg-[#36D399]/20 border-[#36D399] text-[#7CECC2]'
                    : 'retro-cta border-transparent'
                }`}
              >
                {me?.ready ? <Check size={18} /> : <Swords size={18} />}
                <span>{isCombat ? 'Fighting...' : me?.ready ? 'Ready!' : 'Lock In'}</span>
                {isPrep && (
                  <span className="text-[10px] font-normal opacity-80">
                    {partner?.ready ? 'Starts now!' : `Waiting on ${partner?.name ?? 'friend'}`}
                  </span>
                )}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Boon Choice Modal */}
      {boonChoices && (
        <div className="fixed inset-0 z-50 overlay-scrim flex items-center justify-center p-4">
          <div className="modal-frame rounded-2xl p-6 max-w-2xl w-full space-y-4">
            <div className="text-center">
              <h3 className="font-display text-2xl font-bold text-[#F2EEE4]">
                Choose a Team Boon
              </h3>
              <p className="text-xs text-[#94A1BE] mt-1">
                Both partners&apos; boons combine together on the double board!
              </p>
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              {boonChoices.map((aug) => (
                <BoonTooltip key={aug.id} augment={aug}>
                  <button
                    type="button"
                    onClick={() => handlePickBoon(aug)}
                    className="w-full h-full panel-surface rounded-xl p-4 text-left border border-white/12 hover:border-[#F5B742] transition-all cursor-pointer space-y-2 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <BoonIcon id={aug.id} tier={aug.tier} size={36} className="shrink-0" />
                        <span className="text-[10px] uppercase font-bold tracking-wider text-[#F5C758]">
                          {aug.tier}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-[#F2EEE4]">{aug.name}</div>
                      <p className="text-[11px] text-[#94A1BE] leading-snug mt-1">{aug.description}</p>
                    </div>
                  </button>
                </BoonTooltip>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
