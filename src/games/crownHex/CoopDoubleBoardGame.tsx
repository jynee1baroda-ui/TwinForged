import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  ArrowUpDown,
  Check,
  Cloud,
  Coins,
  Copy,
  Crown,
  Eye,
  FastForward,
  Flame,
  Hammer,
  Heart,
  HelpCircle,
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
  X,
} from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import {
  CloudCoopRoomSummary,
  loadMyCoopPlayerSave,
  saveCoopPlayerToCloud,
  saveCoopRoomToCloud,
} from '../../lib/coopPersistence';
import { BoonTooltip } from '../../components/BoonTooltip';
import {
  CombatBreakdownModal,
  CombatUnitBreakdownData,
} from '../../components/CombatBreakdownPanel';
import { ItemTooltip } from '../../components/ItemTooltip';
import { TraitTooltip } from '../../components/TraitTooltip';
import { BoonIcon, ItemIcon, TraitIcon, UnitEmblem } from '../../components/UnitArt';
import { CrownHexLoadoutTooltip } from '../../components/UnitEquipmentTooltip';
import { BoardThemeBackdrop } from '../../components/BoardThemeBackdrop';
import { CosmeticPaletteButton } from '../../components/CosmeticSwitcherModal';
import { ChampionPedestal, VictoryStampBanner } from '../../components/VictoryStampBanner';
import { ASSETS } from '../../lib/assets';
import { sfx } from '../../lib/audio';
import { getBoardTheme } from '../../lib/cosmetics';
import { getChampionRole, getRoleShortTag } from '../../lib/autobattlerQol';
import { previewUnitStatsWithItems } from '../../lib/packageSystems';
import {
  COOP_TARGET_ROUND,
  DOUBLE_BOARD_COLS,
  DOUBLE_BOARD_ROWS,
  HALF_BOARD_COLS,
  createSeededRng,
  getCombinedAiArmy,
} from '../../lib/coopProtocol';
import { useCoopRoomSession } from '../../lib/useCoopRoomSession';
import { initCombat, stepCombat } from './combat';
import {
  AUGMENTS,
  BENCH_SIZE,
  BOARD_SIZE,
  CHAMP_BY_ID,
  COMPONENT_ITEMS,
  CRAFTED_ITEMS,
  ITEMS,
  MAX_COMMANDER_LEVEL,
  MAX_ITEM_STAR,
  MAX_UNIT_ITEMS,
  MAX_UNIT_STAR,
  RELIC_ITEMS,
  SHOP_ODDS,
  TRAITS,
  XP_TO_NEXT_LEVEL,
  findRecipeResult,
  getActiveTraitCounts,
  getHpFortifyCost,
  getItemUpgradeCost,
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
const QUICK_PINGS = [
  'Ready up!',
  'Move tank front',
  'Need healing',
  'Sending gold',
  'Going Carry',
  'Save Gold',
  'Nice Fight!',
];
const STAR_COLORS: Record<number, string> = {
  1: '#C5CAD4',
  2: '#7CB8F5',
  3: '#F0BC5A',
  4: '#C084FC',
  5: '#7CE8FF',
};
const COST_COLOR: Record<number, string> = {
  1: '#9BA8C7',
  2: '#36D399',
  3: '#5BA4F5',
  4: '#F5B742',
};

let uidCounter = 1;
const makeUid = () => `cw_${Date.now()}_${uidCounter++}`;

function getTeamCap(level: number, augments: string[]): number {
  const crownBonus =
    augments.filter((a) => a === 'crown_boon' || a === 'tactician_scroll').length +
    augments.filter((a) => a === 'grand_legion').length * 2;
  return Math.min(18, Math.max(1, level) + crownBonus);
}

function getSellValueLocal(unit: OwnedUnit): number {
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

function getUnitItemStars(u: OwnedUnit): number[] {
  return u.items.map((_, i) => u.itemStars?.[i] ?? 1);
}

function findAscendDuplicate(units: OwnedUnit[], target: OwnedUnit): OwnedUnit | undefined {
  const candidates = units.filter(
    (u) =>
      u.uid !== target.uid &&
      u.defId === target.defId &&
      ((!u.boardPos && u.star <= target.star) || u.star === 1)
  );
  if (candidates.length === 0) return undefined;
  return candidates.sort((a, b) => {
    const aBench = a.boardPos ? 1 : 0;
    const bBench = b.boardPos ? 1 : 0;
    if (aBench !== bBench) return aBench - bBench;
    if (a.star !== b.star) return a.star - b.star;
    return a.items.length - b.items.length;
  })[0];
}

function applyXpGain(curLevel: number, curXp: number, amount: number): { level: number; xp: number } {
  let lv = curLevel;
  let xp = curXp + amount;
  while (lv < MAX_COMMANDER_LEVEL) {
    const need = XP_TO_NEXT_LEVEL[lv] ?? 999;
    if (xp >= need) {
      xp -= need;
      lv += 1;
    } else {
      break;
    }
  }
  if (lv >= MAX_COMMANDER_LEVEL) xp = 0;
  return { level: lv, xp };
}

export const CoopDoubleBoardGame: React.FC<CoopDoubleBoardGameProps> = ({ launch, onExit }) => {
  const { user, preferences, recordMatchOutcome } = usePlayer();
  const equippedCosmetics = preferences.qol.equippedCosmetics;
  const boardTheme = getBoardTheme(equippedCosmetics?.boardTheme);

  // Local economy & roster state (owned by this player, synced live to room)
  const [units, setUnits] = useState<OwnedUnit[]>([]);
  const [bench, setBench] = useState<(string | null)[]>(() => Array(BENCH_SIZE).fill(null));
  const [bagItems, setBagItems] = useState<ItemId[]>(() => ['blade', 'mail']);
  const [bagItemStars, setBagItemStars] = useState<number[]>(() => [1, 1]);
  const [gold, setGold] = useState<number>(12);
  const [level, setLevel] = useState<number>(1);
  const [xp, setXp] = useState<number>(0);
  const [hpUpgrades, setHpUpgrades] = useState<number>(0);
  const [augments, setAugments] = useState<string[]>([]);
  const [shop, setShop] = useState<(string | null)[]>(() => rollShop(1, 5));
  const [shopLocked, setShopLocked] = useState<boolean>(false);
  const [dryRolls, setDryRolls] = useState<number>(0);
  const [freeRerolls, setFreeRerolls] = useState<number>(0);

  // Familiar Crown Hex selection, drag-and-drop & UI state
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [inspectDefId, setInspectDefId] = useState<string | null>(null);
  const [selectedBagIdx, setSelectedBagIdx] = useState<number | null>(null);
  const [stashSort, setStashSort] = useState<'default' | 'star' | 'rarity'>('default');
  const [stashForgeOnly, setStashForgeOnly] = useState<boolean>(false);
  const [rightTab, setRightTab] = useState<'team' | 'partner' | 'damage' | 'feed'>('team');
  const [hoveredUnitUid, setHoveredUnitUid] = useState<string | null>(null);
  const [breakdownUnit, setBreakdownUnit] = useState<CombatUnitBreakdownData | null>(null);
  const [showHelpModal, setShowHelpModal] = useState<boolean>(false);

  const [boonChoices, setBoonChoices] = useState<AugmentDef[] | null>(null);
  const [boonPickedRounds, setBoonPickedRounds] = useState<number[]>([]);
  const [combatSnap, setCombatSnap] = useState<CombatSnapshot | null>(null);
  const [combatSpeed, setCombatSpeed] = useState<1 | 2>(1);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [toast, setToast] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // Default prep view is 'mine' (familiar 6x6 Crown Hex layout); auto-expands to 12x6 during combat!
  const [boardView, setBoardView] = useState<'mine' | 'partner' | 'full'>('mine');

  const [coopRewardBanner, setCoopRewardBanner] = useState<{
    xp: number;
    shards: number;
    leveledUp: boolean;
    newLevel: number;
  } | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [lastSavedRound, setLastSavedRound] = useState<number | null>(null);

  const dragUnitRef = useRef<string | null>(null);
  const dragBagIdxRef = useRef<number | null>(null);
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
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3000);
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

  const getLocalPlayerState = useCallback(
    () => ({
      displayName: launch.name,
      gold,
      level,
      xp,
      hpUpgrades,
      units,
      bagItems,
      augments,
      boonPickedRounds,
    }),
    [launch.name, gold, level, xp, hpUpgrades, units, bagItems, augments, boonPickedRounds]
  );

  const normalizedLaunch = useMemo(() => {
    if (launch.kind === 'restore' && launch.room) {
      return { kind: 'restore' as const, name: launch.name, room: launch.room };
    }
    if (launch.kind === 'join' && launch.code) {
      return { kind: 'join' as const, name: launch.name, code: launch.code };
    }
    return { kind: 'create' as const, name: launch.name, code: launch.code };
  }, [launch]);

  const sessionUser = useMemo(
    () =>
      user
        ? { uid: user.uid, emailVerified: user.emailVerified, displayName: user.displayName }
        : null,
    [user?.uid, user?.emailVerified, user?.displayName]
  );

  const { status, transportMode, roomState, yourSlot, error, clearError, send } = useCoopRoomSession({
    user: sessionUser,
    launch: normalizedLaunch,
    socketAction,
    getLocalPlayerState,
    onGiftReceived: handleGiftReceived,
  });

  const coopMusicPhase = roomState?.phase ?? 'lobby';
  const coopMusicRound = roomState?.round ?? 1;

  useEffect(() => {
    if (coopMusicPhase === 'combat') {
      sfx.setMusicScene(coopMusicRound >= 8 ? 'boss' : 'combat');
    } else if (coopMusicPhase === 'prep' || coopMusicPhase === 'result') {
      sfx.setMusicScene('prep');
    } else {
      sfx.setMusicScene('hearth');
    }
  }, [coopMusicPhase, coopMusicRound]);

  useEffect(() => () => {
    sfx.setMusicScene('hearth');
  }, []);

  // Hydrate saved units, bench, items, gold, level, XP, and boons from Firestore when resuming/rejoining
  useEffect(() => {
    if (!roomState || !yourSlot || !user || cloudRestoredRef.current) return;
    if (launch.kind !== 'restore' && launch.kind !== 'join') {
      cloudRestoredRef.current = true;
      return;
    }
    if (launch.kind === 'join' && roomState.phase === 'lobby' && roomState.round === 1) {
      cloudRestoredRef.current = true;
      return;
    }
    cloudRestoredRef.current = true;
    loadMyCoopPlayerSave(roomState.code)
      .then((saved) => {
        if (!saved) return;
        const hasProgress =
          (saved.units?.length ?? 0) > 0 || saved.level > 1 || roomState.round > 1;
        if (!hasProgress && roomState.round === 1) return;
        const nextUnits = saved.units ?? [];
        const nextBench: (string | null)[] = Array(BENCH_SIZE).fill(null);
        for (const u of nextUnits) {
          if (u.benchSlot !== null && u.benchSlot >= 0 && u.benchSlot < BENCH_SIZE) {
            nextBench[u.benchSlot] = u.uid;
          }
        }
        const restoredBag = saved.bagItems ?? [];
        setUnits(nextUnits);
        setBench(nextBench);
        setBagItems(restoredBag);
        setBagItemStars(restoredBag.map(() => 1));
        setGold(saved.gold);
        setLevel(saved.level);
        setXp(saved.xp);
        setHpUpgrades(saved.hpUpgrades);
        setAugments(saved.augments ?? []);
        setBoonPickedRounds(saved.boonPickedRounds ?? []);
        setShop(rollShop(saved.level, 5));
        lastPrepRoundRef.current = roomState.round;
        setLastSavedRound(roomState.round);
        setSaveState('saved');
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
        setLastSavedRound(roomState.round);
        if (manual) {
          flashToast(`Saved room ${roomState.code} (R${roomState.round}) to Saved Matches → 2v2 Co-op.`);
        }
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

  // Auto-save to Firestore at safe checkpoints in WebSocket mode (Cloud mode saves continuously)
  useEffect(() => {
    if (!roomState || !yourSlot || !user || transportMode === 'cloud') return;
    if (roomState.phase === 'combat' || roomState.phase === 'result') return;
    const key = `${roomState.code}_${roomState.phase}_${roomState.round}_${roomState.guest ? 'g' : 'n'}_${roomState.teamHp}`;
    if (key === lastSavedKeyRef.current) return;
    lastSavedKeyRef.current = key;
    const timer = window.setTimeout(() => {
      void persistCheckpoint(false);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [roomState, yourSlot, user, transportMode, persistCheckpoint]);

  const me = roomState && yourSlot ? (yourSlot === 'host' ? roomState.host : roomState.guest) : null;
  const partner = roomState && yourSlot ? (yourSlot === 'host' ? roomState.guest : roomState.host) : null;
  const isPrep = roomState?.phase === 'prep';
  const isCombat = roomState?.phase === 'combat';
  const isSimpleHud = preferences.cognitive.simplifiedUi;
  const prevPartnerReadyRef = useRef<boolean>(false);

  useEffect(() => {
    const isNowReady = Boolean(partner && !partner.isAiPartner && partner.ready);
    if (isNowReady && !prevPartnerReadyRef.current) {
      sfx.readyPing();
    }
    prevPartnerReadyRef.current = isNowReady;
  }, [partner]);

  const myColOffset = yourSlot === 'guest' ? HALF_BOARD_COLS : 0;
  const partnerColOffset = myColOffset === 0 ? HALF_BOARD_COLS : 0;

  // Derived local board units & counts
  const myBoardUnits = useMemo(() => units.filter((u) => u.boardPos !== null), [units]);
  const teamCap = useMemo(() => getTeamCap(level, augments), [level, augments]);
  const myTraits = useMemo(() => getActiveTraitCounts(myBoardUnits), [myBoardUnits]);
  const xpNeeded = XP_TO_NEXT_LEVEL[level] ?? 999;
  const shopOdds = SHOP_ODDS[Math.min(MAX_COMMANDER_LEVEL, Math.max(1, level))] ?? SHOP_ODDS[1];
  const fortifyCost = getHpFortifyCost(hpUpgrades);

  // Ready-to-ascend unit IDs (highlight ▲ on units you can afford to ★-up right now)
  const readyAscendIds = useMemo(() => {
    const ids = new Set<string>();
    for (const u of units) {
      if (u.star >= MAX_UNIT_STAR) continue;
      const def = CHAMP_BY_ID[u.defId];
      if (!def) continue;
      const dup = findAscendDuplicate(units, u);
      const cost = getUnitAscendCost(def.cost, u.star, Boolean(dup));
      if (gold >= cost) ids.add(u.uid);
    }
    return ids;
  }, [units, gold]);

  const bestAscend = useMemo(() => {
    const candidates = units
      .filter((u) => u.boardPos !== null && readyAscendIds.has(u.uid))
      .map((u) => {
        const def = CHAMP_BY_ID[u.defId];
        const dup = findAscendDuplicate(units, u);
        const cost = getUnitAscendCost(def?.cost ?? 1, u.star, Boolean(dup));
        return { unit: u, def, dup, cost };
      })
      .sort((a, b) => b.unit.star - a.unit.star || (b.def?.cost ?? 1) - (a.def?.cost ?? 1));
    return candidates[0] ?? null;
  }, [units, readyAscendIds]);

  // Countdown tick for prep timer
  useEffect(() => {
    if (!roomState?.prepEndsAt) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [roomState?.prepEndsAt]);

  const lastBoardSyncSigRef = useRef<string>('');

  // Sync local board changes straight to partner in real time (deduped + debounced)
  useEffect(() => {
    if (!roomState || !yourSlot) return;
    if (roomState.phase === 'lobby' || roomState.phase === 'combat') return;
    const payload = {
      type: 'board:sync' as const,
      boardUnits: myBoardUnits.map((u) => ({ ...u })),
      gold,
      level,
      augments,
      hpUpgrades,
    };
    const sig = `${roomState.code}:${roomState.round}:${roomState.phase}:${JSON.stringify(payload)}`;
    if (sig === lastBoardSyncSigRef.current) return;
    const timer = window.setTimeout(() => {
      if (send(payload)) {
        lastBoardSyncSigRef.current = sig;
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [myBoardUnits, gold, level, augments, hpUpgrades, roomState?.phase, roomState?.round, roomState?.code, yourSlot, send]);

  // Handle round transitions: auto-switch view between Mine (Prep) and Full 12x6 (Combat), rewards, shop, boons
  useEffect(() => {
    if (!roomState) return;
    const prevPhase = prevPhaseRef.current;
    prevPhaseRef.current = roomState.phase;

    if (roomState.phase === 'combat' && prevPhase !== 'combat') {
      setBoardView('full');
      setRightTab('damage');
    } else if (roomState.phase === 'prep' && prevPhase !== 'prep') {
      setBoardView('mine');
      setRightTab((cur) => (cur === 'damage' ? 'team' : cur));
    }

    // Reset local economy if host restarted back to Round 1 prep from victory/gameover
    if (
      roomState.phase === 'prep' &&
      roomState.round === 1 &&
      (prevPhase === 'victory' || prevPhase === 'gameover')
    ) {
      setUnits([]);
      setBench(Array(BENCH_SIZE).fill(null));
      setBagItems(['blade', 'mail']);
      setBagItemStars([1, 1]);
      setGold(12);
      setLevel(1);
      setXp(0);
      setHpUpgrades(0);
      setAugments([]);
      setShop(rollShop(1, 5));
      setShopLocked(false);
      setDryRolls(0);
      setFreeRerolls(0);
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

      // Grant passive XP (+4 per round matching Crown Hex)
      const appliedXp = applyXpGain(level, xp, 4);
      setLevel(appliedXp.level);
      setXp(appliedXp.xp);

      // Loot item every round (Mythic Relics every 4th round!)
      if (res.round % 4 === 0) {
        const relic = RELIC_ITEMS[(res.round + roomState.combatSeed) % RELIC_ITEMS.length];
        setBagItems((prev) => (prev.length < 14 ? [...prev, relic] : prev));
        setBagItemStars((prev) => (prev.length < 14 ? [...prev, 1] : prev));
        flashToast(`Mythic Relic drop: ${ITEMS[relic].name}! Click it in your Bag to equip.`);
      } else {
        const pool = res.round >= 6 ? CRAFTED_ITEMS : COMPONENT_ITEMS;
        const drop = pool[(res.round + roomState.combatSeed) % pool.length];
        setBagItems((prev) => (prev.length < 14 ? [...prev, drop] : prev));
        setBagItemStars((prev) => (prev.length < 14 ? [...prev, 1] : prev));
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
        const star1Pairs = units
          .filter((u) => u.star === 1)
          .map((u) => u.defId);
        setShop(
          rollShop(level, 5, {
            pairDefIds: Array.from(new Set([...star1Pairs, ...assistIds])),
            boostDefIds: assistIds,
            dryRolls,
          })
        );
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
  }, [roomState, gold, level, xp, shopLocked, units, dryRolls, boonPickedRounds, flashToast, recordMatchOutcome]);

  // Initialize deterministic 12x6 combat whenever room switches to 'combat'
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

  // Auto-merge 3-of-a-kind up to ★5
  const applyAutoMerge = useCallback((nextUnits: OwnedUnit[], nextBench: (string | null)[]) => {
    let workingUnits = [...nextUnits];
    let workingBench = [...nextBench];
    const mergedNames: string[] = [];
    let merged = true;
    while (merged) {
      merged = false;
      for (const star of [1, 2, 3, 4] as const) {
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
            const sorted = [...group].sort((a, b) => (b.boardPos ? 1 : 0) - (a.boardPos ? 1 : 0));
            const keeper = sorted[0];
            const consumedIds = new Set([sorted[1].uid, sorted[2].uid]);
            const mergedItems = [...keeper.items, ...sorted[1].items, ...sorted[2].items].slice(0, MAX_UNIT_ITEMS);
            const mergedItemStars = [
              ...getUnitItemStars(keeper),
              ...getUnitItemStars(sorted[1]),
              ...getUnitItemStars(sorted[2]),
            ].slice(0, MAX_UNIT_ITEMS);
            const nextStar = Math.min(MAX_UNIT_STAR, keeper.star + 1) as StarRank;
            const upgraded: OwnedUnit = {
              ...keeper,
              star: nextStar,
              items: mergedItems,
              itemStars: mergedItemStars,
            };
            workingUnits = workingUnits
              .filter((u) => !consumedIds.has(u.uid))
              .map((u) => (u.uid === keeper.uid ? upgraded : u));
            workingBench = workingBench.map((id) => (id && consumedIds.has(id) ? null : id));
            mergedNames.push(`${CHAMP_BY_ID[keeper.defId]?.name ?? keeper.defId} ★${nextStar}`);
            sfx.merge();
            merged = true;
            break;
          }
        }
        if (merged) break;
      }
    }
    return { units: workingUnits, bench: workingBench, mergedNames };
  }, []);

  const handleBuyShop = (idx: number) => {
    if (!isPrep) return;
    const defId = shop[idx];
    if (!defId) return;
    const def = CHAMP_BY_ID[defId];
    if (!def) return;
    if (gold < def.cost) {
      sfx.error();
      flashToast(`Need ${def.cost}g to recruit ${def.name}.`);
      return;
    }

    const matching1Star = units.filter((u) => u.defId === defId && u.star === 1).length;
    const emptyBench = bench.findIndex((s) => s === null);
    if (emptyBench === -1 && matching1Star < 2) {
      sfx.error();
      flashToast('Bench is full! Deploy or sell a hero first.');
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

    const nextBench = [...bench];
    if (newUnit.benchSlot !== null) {
      nextBench[newUnit.benchSlot] = newUnit.uid;
    }

    const merged = applyAutoMerge([...units, newUnit], nextBench);
    setUnits(merged.units);
    setBench(merged.bench);
    setGold((g) => g - def.cost);
    setDryRolls(0);
    setShop((prev) => prev.map((c, i) => (i === idx ? null : c)));
    setInspectDefId(defId);
    if (merged.mergedNames.length > 0) {
      flashToast(`Merged into ${merged.mergedNames.join(', ')}!`);
    } else {
      sfx.buy();
    }
  };

  const handleReroll = () => {
    if (!isPrep) return;
    if (freeRerolls <= 0 && gold < 2) {
      sfx.error();
      flashToast('Need 2g to reroll the shop.');
      return;
    }
    const assistIds = units.filter((u) => u.star >= 2 && u.star < MAX_UNIT_STAR).map((u) => u.defId);
    const pairIds = units.filter((u) => u.star === 1).map((u) => u.defId);
    if (freeRerolls > 0) {
      setFreeRerolls((r) => r - 1);
    } else {
      setGold((g) => g - 2);
    }
    setDryRolls((d) => d + 1);
    setShop(
      rollShop(level, 5, {
        pairDefIds: Array.from(new Set([...pairIds, ...assistIds])),
        boostDefIds: assistIds,
        dryRolls: dryRolls + 1,
      })
    );
    sfx.reroll();
  };

  const handleBuyXp = () => {
    if (!isPrep) return;
    if (level >= MAX_COMMANDER_LEVEL) {
      flashToast(`Already at maximum Level ${MAX_COMMANDER_LEVEL}.`);
      return;
    }
    if (gold < 4) {
      sfx.error();
      flashToast('Need 4g to buy +7 XP.');
      return;
    }
    setGold((g) => g - 4);
    const next = applyXpGain(level, xp, 7);
    if (next.level > level) {
      sfx.merge();
      flashToast(`Commander Level ${next.level}! You can now field ${getTeamCap(next.level, augments)} heroes.`);
    } else {
      sfx.buy();
    }
    setXp(next.xp);
    setLevel(next.level);
  };

  const handleBuyTeamHp = () => {
    if (!isPrep) return;
    if (gold < fortifyCost) {
      sfx.error();
      flashToast(`Need ${fortifyCost}g to upgrade Team HP (+15).`);
      return;
    }
    setGold((g) => g - fortifyCost);
    setHpUpgrades((h) => h + 1);
    sfx.heal();
    flashToast('Upgraded Team HP +15!');
  };

  const ascendUnit = (uid: string) => {
    if (!isPrep) return;
    const target = units.find((u) => u.uid === uid);
    if (!target) return;
    if (target.star >= MAX_UNIT_STAR) {
      flashToast(`${CHAMP_BY_ID[target.defId]?.name ?? 'Hero'} is already at ★${MAX_UNIT_STAR}!`);
      return;
    }
    const def = CHAMP_BY_ID[target.defId];
    const dup = findAscendDuplicate(units, target);
    const cost = getUnitAscendCost(def?.cost ?? 1, target.star, Boolean(dup));
    if (gold < cost) {
      sfx.error();
      flashToast(`Need ${cost}g to ascend ${def?.name ?? 'hero'} to ★${target.star + 1}.`);
      return;
    }
    setGold((g) => g - cost);
    const nextStar = Math.min(MAX_UNIT_STAR, target.star + 1) as StarRank;
    setUnits((prev) => {
      if (!dup) {
        return prev.map((u) => (u.uid === uid ? { ...u, star: nextStar } : u));
      }
      const dupStars = getUnitItemStars(dup);
      return prev
        .filter((u) => u.uid !== dup.uid)
        .map((u) => {
          if (u.uid !== uid) return u;
          const mergedItems = [...u.items];
          const mergedStars = [...getUnitItemStars(u)];
          dup.items.forEach((it, idx) => {
            if (mergedItems.length < MAX_UNIT_ITEMS) {
              mergedItems.push(it);
              mergedStars.push(dupStars[idx] ?? 1);
            }
          });
          return { ...u, star: nextStar, items: mergedItems, itemStars: mergedStars };
        });
    });
    if (dup) {
      setBench((prev) => prev.map((id) => (id === dup.uid ? null : id)));
    }
    sfx.merge();
    flashToast(
      `Ascended ${def?.name ?? 'Hero'} to ★${nextStar}!${dup ? ' (50% duplicate discount applied)' : ''}`
    );
  };

  const sellUnit = (uid: string) => {
    if (!isPrep) return;
    const target = units.find((u) => u.uid === uid);
    if (!target) return;
    const val = getSellValueLocal(target);
    const targetItemStars = getUnitItemStars(target);
    setGold((g) => g + val);
    setBagItems((prev) => [...prev, ...target.items].slice(0, 14));
    setBagItemStars((prev) => [...prev, ...targetItemStars].slice(0, 14));
    setUnits((prev) => prev.filter((u) => u.uid !== target.uid));
    setBench((prev) => prev.map((id) => (id === target.uid ? null : id)));
    if (selectedUid === target.uid) setSelectedUid(null);
    sfx.sell();
    flashToast(`Sold ${CHAMP_BY_ID[target.defId]?.name ?? 'hero'} for +${val}g.`);
  };

  // Equip or auto-combine from Bag onto any ally hero
  const equipBagItemToUnit = (bagIdx: number, unitUid: string) => {
    if (!isPrep) return;
    const itemId = bagItems[bagIdx];
    const target = units.find((u) => u.uid === unitUid);
    if (!itemId || !target) return;
    const incomingStar = bagItemStars[bagIdx] ?? 1;

    // Auto-forge if target holds a matching base component
    if (ITEMS[itemId]?.isComponent) {
      const compIdx = target.items.findIndex((it) => Boolean(findRecipeResult(it, itemId)));
      if (compIdx >= 0) {
        const result = findRecipeResult(target.items[compIdx], itemId)!;
        const nextItems = [...target.items];
        const nextStars = [...getUnitItemStars(target)];
        nextItems[compIdx] = result;
        nextStars[compIdx] = Math.max(nextStars[compIdx] ?? 1, incomingStar);
        setUnits((prev) =>
          prev.map((u) => (u.uid === unitUid ? { ...u, items: nextItems, itemStars: nextStars } : u))
        );
        setBagItems((prev) => prev.filter((_, i) => i !== bagIdx));
        setBagItemStars((prev) => prev.filter((_, i) => i !== bagIdx));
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
              itemStars: [...getUnitItemStars(u), incomingStar],
            }
          : u
      )
    );
    setBagItems((prev) => prev.filter((_, i) => i !== bagIdx));
    setBagItemStars((prev) => prev.filter((_, i) => i !== bagIdx));
    setSelectedBagIdx(null);
    if (RELIC_ITEMS.includes(itemId)) {
      sfx.relic();
      flashToast(`Equipped Relic ${ITEMS[itemId].name} onto ${CHAMP_BY_ID[target.defId]?.name}!`);
    } else {
      sfx.buy();
      flashToast(`Equipped ${ITEMS[itemId].name} onto ${CHAMP_BY_ID[target.defId]?.name}.`);
    }
  };

  // Fuse two items in the Bag (2 Base Components -> Forged Weapon, or 2 Forged Weapons -> Mythic Relic)
  const fuseBagItems = (idxA: number, idxB: number) => {
    if (!isPrep || idxA === idxB) return;
    const itemA = bagItems[idxA];
    const itemB = bagItems[idxB];
    if (!itemA || !itemB) return;
    let forged = findRecipeResult(itemA, itemB);
    let isRelicTransmute = false;
    if (
      !forged &&
      !ITEMS[itemA]?.isComponent &&
      !ITEMS[itemB]?.isComponent &&
      !RELIC_ITEMS.includes(itemA) &&
      !RELIC_ITEMS.includes(itemB)
    ) {
      const roundNum = roomState?.round ?? 1;
      forged = RELIC_ITEMS[(roundNum + idxA + idxB + bagItems.length) % RELIC_ITEMS.length];
      isRelicTransmute = true;
    }
    if (!forged) {
      sfx.error();
      flashToast('Those two items cannot combine.');
      return;
    }
    const forgedStar = Math.max(bagItemStars[idxA] ?? 1, bagItemStars[idxB] ?? 1);
    setBagItems((prev) => [forged!, ...prev.filter((_, i) => i !== idxA && i !== idxB)]);
    setBagItemStars((prev) => [forgedStar, ...prev.filter((_, i) => i !== idxA && i !== idxB)]);
    setSelectedBagIdx(0);
    if (isRelicTransmute) {
      sfx.relic();
      flashToast(`Transmuted into Mythic Relic: ${ITEMS[forged].name}! Click any hero to equip.`);
    } else {
      sfx.merge();
      flashToast(`Forged ${ITEMS[forged].name} in Bag! Click any hero to equip.`);
    }
  };

  const temperBagItem = (bagIdx: number) => {
    if (!isPrep) return;
    const itemId = bagItems[bagIdx];
    if (!itemId) return;
    const curStar = bagItemStars[bagIdx] ?? 1;
    if (curStar >= MAX_ITEM_STAR) {
      flashToast(`${ITEMS[itemId].name} is already ★${MAX_ITEM_STAR}!`);
      return;
    }
    const cost = getItemUpgradeCost(curStar);
    if (gold < cost) {
      sfx.error();
      flashToast(`Need ${cost}g to temper ${ITEMS[itemId].name} to ★${curStar + 1}.`);
      return;
    }
    setGold((g) => g - cost);
    setBagItemStars((prev) => prev.map((s, i) => (i === bagIdx ? curStar + 1 : s)));
    sfx.merge();
    flashToast(`Tempered ${ITEMS[itemId].name} to ★${curStar + 1}!`);
  };

  const temperEquippedItem = (uid: string, equipIdx: number) => {
    if (!isPrep) return;
    const unit = units.find((u) => u.uid === uid);
    if (!unit) return;
    const itemId = unit.items[equipIdx];
    if (!itemId) return;
    const uStars = getUnitItemStars(unit);
    const curStar = uStars[equipIdx] ?? 1;
    if (curStar >= MAX_ITEM_STAR) {
      flashToast(`${ITEMS[itemId].name} is already ★${MAX_ITEM_STAR}!`);
      return;
    }
    const cost = getItemUpgradeCost(curStar);
    if (gold < cost) {
      sfx.error();
      flashToast(`Need ${cost}g to temper ${ITEMS[itemId].name} to ★${curStar + 1}.`);
      return;
    }
    setGold((g) => g - cost);
    const nextStars = [...uStars];
    nextStars[equipIdx] = curStar + 1;
    setUnits((prev) => prev.map((u) => (u.uid === uid ? { ...u, itemStars: nextStars } : u)));
    sfx.merge();
    flashToast(`Tempered ${ITEMS[itemId].name} on ${CHAMP_BY_ID[unit.defId]?.name} to ★${curStar + 1}!`);
  };

  const unequipItem = (uid: string, equipIdx: number) => {
    if (!isPrep) return;
    const unit = units.find((u) => u.uid === uid);
    if (!unit) return;
    const itemId = unit.items[equipIdx];
    if (!itemId) return;
    const uStars = getUnitItemStars(unit);
    const star = uStars[equipIdx] ?? 1;
    setUnits((prev) =>
      prev.map((u) =>
        u.uid === uid
          ? {
              ...u,
              items: u.items.filter((_, i) => i !== equipIdx),
              itemStars: uStars.filter((_, i) => i !== equipIdx),
            }
          : u
      )
    );
    setBagItems((prev) => [itemId, ...prev].slice(0, 14));
    setBagItemStars((prev) => [star, ...prev].slice(0, 14));
    sfx.click();
    flashToast(`Moved ${ITEMS[itemId].name} back to Match Bag.`);
  };

  // Board & Bench Movement (Click AND Drag-and-Drop)
  const moveUnitToLocalTile = (uid: string, row: number, localCol: number) => {
    if (!isPrep || row < 3 || row >= BOARD_SIZE || localCol < 0 || localCol >= HALF_BOARD_COLS) return;
    const moving = units.find((u) => u.uid === uid);
    if (!moving) return;
    const occupant = units.find((u) => u.uid !== uid && u.boardPos?.row === row && u.boardPos?.col === localCol);

    if (!moving.boardPos && !occupant && myBoardUnits.length >= teamCap) {
      sfx.error();
      flashToast(`Board cap ${myBoardUnits.length}/${teamCap} reached — buy +7 XP (4g) to deploy more!`);
      return;
    }

    const prevPos = moving.boardPos;
    const prevBench = moving.benchSlot;

    setUnits((prev) =>
      prev.map((u) => {
        if (u.uid === moving.uid) return { ...u, boardPos: { row, col: localCol }, benchSlot: null };
        if (occupant && u.uid === occupant.uid) return { ...u, boardPos: prevPos, benchSlot: prevBench };
        return u;
      })
    );
    setBench((prev) => {
      const next = [...prev];
      if (prevBench !== null) next[prevBench] = occupant ? occupant.uid : null;
      return next;
    });
    setSelectedUid(null);
    sfx.woodPlace();
  };

  const moveUnitToBenchSlot = (uid: string, slotIdx: number) => {
    if (!isPrep) return;
    const moving = units.find((u) => u.uid === uid);
    if (!moving) return;
    const occUid = bench[slotIdx];
    if (occUid === uid) return;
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

  const quickDeployBenchUnit = (uid: string) => {
    if (!isPrep) return;
    const unit = units.find((u) => u.uid === uid);
    if (!unit || unit.boardPos !== null) return;
    if (myBoardUnits.length >= teamCap) {
      sfx.error();
      flashToast(`Board cap ${teamCap} reached — buy +7 XP (4g) to level up.`);
      return;
    }
    const def = CHAMP_BY_ID[unit.defId];
    const occupied = new Set(myBoardUnits.map((u) => `${u.boardPos!.row},${u.boardPos!.col}`));
    for (const r of def && def.range === 1 ? [3, 4, 5] : [5, 4, 3]) {
      for (const c of [2, 3, 1, 4, 0, 5]) {
        if (!occupied.has(`${r},${c}`)) {
          moveUnitToLocalTile(uid, r, c);
          return;
        }
      }
    }
  };

  const autoPlaceFormation = () => {
    if (!isPrep) return;
    const remaining = teamCap - myBoardUnits.length;
    if (remaining <= 0) {
      flashToast('Board is already at max team size.');
      return;
    }
    const benchUnits = units.filter((u) => u.boardPos === null);
    if (benchUnits.length === 0) {
      flashToast('No bench units available to deploy.');
      return;
    }
    const occupied = new Set(myBoardUnits.map((u) => `${u.boardPos!.row},${u.boardPos!.col}`));
    const placed = new Map<string, { row: number; col: number }>();
    for (const u of benchUnits.slice(0, remaining)) {
      const def = CHAMP_BY_ID[u.defId];
      for (const r of def && def.range === 1 ? [3, 4, 5] : [5, 4, 3]) {
        let done = false;
        for (const c of [2, 3, 1, 4, 0, 5]) {
          if (!occupied.has(`${r},${c}`)) {
            occupied.add(`${r},${c}`);
            placed.set(u.uid, { row: r, col: c });
            done = true;
            break;
          }
        }
        if (done) break;
      }
    }
    if (placed.size === 0) return;
    setBench((prev) => prev.map((id) => (id && placed.has(id) ? null : id)));
    setUnits((prev) =>
      prev.map((u) => (placed.has(u.uid) ? { ...u, boardPos: placed.get(u.uid)!, benchSlot: null } : u))
    );
    sfx.click();
    flashToast(`Auto-placed ${placed.size} champion(s) in formation!`);
  };

  const sortBench = () => {
    if (!isPrep) return;
    const benchUnits = units
      .filter((u) => u.boardPos === null)
      .sort((a, b) => {
        if (b.star !== a.star) return b.star - a.star;
        return (CHAMP_BY_ID[b.defId]?.cost ?? 1) - (CHAMP_BY_ID[a.defId]?.cost ?? 1);
      });
    if (benchUnits.length === 0) return;
    const nextBench: (string | null)[] = Array(BENCH_SIZE).fill(null);
    const slotMap = new Map<string, number>();
    benchUnits.forEach((u, i) => {
      if (i < BENCH_SIZE) {
        nextBench[i] = u.uid;
        slotMap.set(u.uid, i);
      }
    });
    setBench(nextBench);
    setUnits((prev) => prev.map((u) => (slotMap.has(u.uid) ? { ...u, benchSlot: slotMap.get(u.uid)! } : u)));
    sfx.click();
    flashToast('Sorted Bench by Star & Cost.');
  };

  const handleBoardTileClick = (row: number, globalCol: number) => {
    if (!isPrep || !yourSlot) return;
    const isMyHalf = globalCol >= myColOffset && globalCol < myColOffset + HALF_BOARD_COLS && row >= 3;
    const localCol = globalCol - myColOffset;
    const prepEntry = prepBoardMap.get(`${row},${globalCol}`);

    if (!isMyHalf) {
      if (prepEntry) {
        setInspectDefId(prepEntry.unit.defId);
        sfx.click();
      } else if (selectedUid) {
        flashToast('Place allies on Rows 4–6 of your own 6×6 lane.');
      }
      return;
    }

    const occupant = units.find((u) => u.boardPos?.row === row && u.boardPos?.col === localCol);

    if (selectedBagIdx !== null && occupant) {
      equipBagItemToUnit(selectedBagIdx, occupant.uid);
      setSelectedUid(occupant.uid);
      setInspectDefId(occupant.defId);
      return;
    }

    if (!selectedUid) {
      if (occupant) {
        setSelectedUid(occupant.uid);
        setInspectDefId(occupant.defId);
        sfx.click();
      }
      return;
    }

    if (occupant && occupant.uid === selectedUid) {
      setSelectedUid(null);
      return;
    }

    moveUnitToLocalTile(selectedUid, row, localCol);
  };

  const handleBenchClick = (slotIdx: number) => {
    if (!isPrep) return;
    const occUid = bench[slotIdx];
    const occUnit = occUid ? units.find((u) => u.uid === occUid) ?? null : null;
    if (selectedBagIdx !== null && occUnit) {
      equipBagItemToUnit(selectedBagIdx, occUnit.uid);
      setSelectedUid(occUnit.uid);
      setInspectDefId(occUnit.defId);
      return;
    }
    if (!selectedUid) {
      if (occUnit) {
        setSelectedUid(occUnit.uid);
        setInspectDefId(occUnit.defId);
        sfx.click();
      }
      return;
    }
    if (occUid === selectedUid) {
      setSelectedUid(null);
      return;
    }
    moveUnitToBenchSlot(selectedUid, slotIdx);
  };

  const handlePickBoon = (aug: AugmentDef) => {
    if (!roomState) return;
    setAugments((prev) => [...prev, aug.id]);
    setBoonPickedRounds((prev) => [...prev, roomState.round]);
    setBoonChoices(null);

    const addItemsToBag = (itemsToAdd: ItemId[], star = 1) => {
      setBagItems((prev) => [...prev, ...itemsToAdd].slice(0, 14));
      setBagItemStars((prev) => [...prev, ...itemsToAdd.map(() => star)].slice(0, 14));
    };

    switch (aug.id) {
      case 'grand_legion':
        setGold((g) => g + 10);
        break;
      case 'golden_vault':
        setGold((g) => g + 18);
        break;
      case 'royal_treasury':
        setGold((g) => g + 28);
        setFreeRerolls((r) => r + 4);
        break;
      case 'free_refresh':
        setFreeRerolls((r) => r + 6);
        setGold((g) => g + 6);
        break;
      case 'forged_anvil':
        addItemsToBag([
          COMPONENT_ITEMS[Math.floor(Math.random() * COMPONENT_ITEMS.length)],
          COMPONENT_ITEMS[Math.floor(Math.random() * COMPONENT_ITEMS.length)],
          CRAFTED_ITEMS[Math.floor(Math.random() * CRAFTED_ITEMS.length)],
        ]);
        break;
      case 'golden_foundry': {
        setBagItemStars((prev) => prev.map((s) => Math.min(MAX_ITEM_STAR, s + 1)));
        setUnits((prev) =>
          prev.map((u) =>
            u.items.length > 0
              ? { ...u, itemStars: getUnitItemStars(u).map((s) => Math.min(MAX_ITEM_STAR, s + 1)) }
              : u
          )
        );
        const relic = RELIC_ITEMS[roomState.round % RELIC_ITEMS.length];
        addItemsToBag([relic], 2);
        break;
      }
      case 'field_medic':
        send({ type: 'team:gift_heal', amount: 18 });
        break;
      case 'master_artifact':
        addItemsToBag([
          CRAFTED_ITEMS[Math.floor(Math.random() * CRAFTED_ITEMS.length)],
          RELIC_ITEMS[Math.floor(Math.random() * RELIC_ITEMS.length)],
        ]);
        break;
      case 'expedited_xp': {
        const next = applyXpGain(level, xp, 14);
        setLevel(next.level);
        setXp(next.xp);
        break;
      }
      case 'tactician_scroll': {
        const next = applyXpGain(level, xp, 12);
        setLevel(next.level);
        setXp(next.xp);
        break;
      }
      case 'endless_growth': {
        const next = applyXpGain(level, xp, 18);
        setLevel(next.level);
        setXp(next.xp);
        setGold((g) => g + 8);
        break;
      }
      case 'star_forger': {
        setUnits((prev) => {
          const target = [...prev]
            .filter((u) => u.star < MAX_UNIT_STAR)
            .sort((a, b) => (CHAMP_BY_ID[b.defId]?.cost ?? 1) - (CHAMP_BY_ID[a.defId]?.cost ?? 1))[0];
          if (!target) return prev;
          return prev.map((u) =>
            u.uid === target.uid ? { ...u, star: Math.min(MAX_UNIT_STAR, u.star + 1) as StarRank } : u
          );
        });
        setGold((g) => g + 6);
        break;
      }
      case 'relic_trove':
        addItemsToBag(
          [
            RELIC_ITEMS[Math.floor(Math.random() * RELIC_ITEMS.length)],
            RELIC_ITEMS[(Math.floor(Math.random() * RELIC_ITEMS.length) + 1) % RELIC_ITEMS.length],
          ],
          1
        );
        setGold((g) => g + 15);
        break;
      default:
        break;
    }

    sfx.merge();
    flashToast(`Team Boon active: ${aug.name}`);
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
      if (u.boardPos) {
        map.set(`${u.boardPos.row},${u.boardPos.col + HALF_BOARD_COLS}`, {
          unit: u,
          owner: 'ai2',
          isMine: false,
        });
      }
    }
    const hostUnits = yourSlot === 'host' ? myBoardUnits : roomState.host.boardUnits;
    for (const u of hostUnits) {
      if (u.boardPos) {
        map.set(`${u.boardPos.row},${u.boardPos.col}`, {
          unit: u,
          owner: 'host',
          isMine: yourSlot === 'host',
        });
      }
    }
    const guestUnits = yourSlot === 'guest' ? myBoardUnits : roomState.guest?.boardUnits ?? [];
    for (const u of guestUnits) {
      if (u.boardPos) {
        map.set(`${u.boardPos.row},${u.boardPos.col + HALF_BOARD_COLS}`, {
          unit: u,
          owner: 'guest',
          isMine: yourSlot === 'guest',
        });
      }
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
      return Array.from({ length: HALF_BOARD_COLS }, (_, i) => partnerColOffset + i);
    }
    return Array.from({ length: DOUBLE_BOARD_COLS }, (_, i) => i);
  }, [boardView, myColOffset, partnerColOffset]);

  const visibleStartCol = visibleCols[0] ?? 0;
  const visibleColCount = visibleCols.length;
  const prepSecondsLeft =
    roomState?.prepEndsAt ? Math.max(0, Math.ceil((roomState.prepEndsAt - nowMs) / 1000)) : null;

  const selectedUnit = useMemo(() => units.find((u) => u.uid === selectedUid) ?? null, [units, selectedUid]);
  const inspectedDefId = selectedUnit?.defId ?? inspectDefId;
  const inspectedChamp = inspectedDefId ? CHAMP_BY_ID[inspectedDefId] ?? null : null;
  const heldBagItemId = selectedBagIdx !== null ? bagItems[selectedBagIdx] ?? null : null;
  const heldBagItemStar = selectedBagIdx !== null ? bagItemStars[selectedBagIdx] ?? 1 : 1;

  // Live coach prompt strip above the board (identical feel to Crown Hex)
  const liveGuidePrompt = useMemo(() => {
    if (isCombat) {
      return '2v2 Battle in progress — click any champion to inspect live combat damage & healing.';
    }
    if (heldBagItemId) {
      return `Holding ${ITEMS[heldBagItemId]?.name ?? 'Gear'} ★${heldBagItemStar} — click or drag onto any ally hero to equip or fuse.`;
    }
    if (selectedUnit) {
      const def = CHAMP_BY_ID[selectedUnit.defId];
      return `${def?.name ?? 'Hero'} ★${selectedUnit.star} selected — click a green tile (Rows 4–6) to move, or use Inspector on the right to Ascend / Temper Gear.`;
    }
    if (myBoardUnits.length < teamCap && units.some((u) => !u.boardPos)) {
      return `Open slot on your 6×6 board (${myBoardUnits.length}/${teamCap}) — double-click a Bench hero or click Auto-Place.`;
    }
    const shopHasPair = shop.some(
      (id) => id && units.filter((u) => u.defId === id && u.star === 1).length >= 2
    );
    if (shopHasPair) {
      return 'Upgrade ready — click a glowing gold hero in the Shop below to fuse ★2!';
    }
    if (bestAscend) {
      return `Hero Ascension ready — click Ascend ★${bestAscend.unit.star + 1} (${bestAscend.cost}g) in Shop or Inspector!`;
    }
    if (myBoardUnits.length === 0) {
      return 'Draft heroes from the Shop below — melee Tanks go Row 4 (Front), Ranged/Mages go Rows 5–6 (Back).';
    }
    return 'Your 6×6 Lane · Put Tanks on Row 4 Front · Drag items from Match Bag onto any hero · Click Lock In when ready.';
  }, [isCombat, heldBagItemId, heldBagItemStar, selectedUnit, myBoardUnits.length, teamCap, units, shop, bestAscend]);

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

  const rarityRank = (id: ItemId) =>
    RELIC_ITEMS.includes(id) ? 3 : ITEMS[id]?.isComponent ? 1 : 2;
  const canMergeInBag = (a: ItemId, b: ItemId) =>
    Boolean(findRecipeResult(a, b)) ||
    (!ITEMS[a]?.isComponent &&
      !ITEMS[b]?.isComponent &&
      !RELIC_ITEMS.includes(a) &&
      !RELIC_ITEMS.includes(b));

  const bagDisplayEntries = bagItems
    .map((itemId, origIdx) => ({
      itemId,
      origIdx,
      iStar: bagItemStars[origIdx] ?? 1,
      forgeReady: bagItems.some(
        (otherId, otherIdx) => otherIdx !== origIdx && canMergeInBag(itemId, otherId)
      ),
    }))
    .filter((entry) => !stashForgeOnly || entry.forgeReady);

  if (stashSort === 'star') {
    bagDisplayEntries.sort((a, b) => b.iStar - a.iStar || rarityRank(b.itemId) - rarityRank(a.itemId));
  } else if (stashSort === 'rarity') {
    bagDisplayEntries.sort((a, b) => rarityRank(b.itemId) - rarityRank(a.itemId) || b.iStar - a.iStar);
  }

  const combatAllyDmgTotal = combatSnap
    ? combatSnap.units.filter((u) => u.team === 'a').reduce((a, b) => a + b.damageDealt, 0)
    : 0;
  const combatEnemyDmgTotal = combatSnap
    ? combatSnap.units.filter((u) => u.team === 'b').reduce((a, b) => a + b.damageDealt, 0)
    : 0;

  return (
    <div className="relative w-full max-w-[1620px] mx-auto px-2 sm:px-3 pt-1.5 pb-2 lg:h-[calc(100vh-3.5rem)] lg:overflow-hidden flex flex-col gap-1.5">
      {/* Subtle atmospheric citadel backdrop */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <img
          src={roomState.round >= 8 ? ASSETS.bossArenaBg : ASSETS.coopArenaBg}
          alt=""
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.style.opacity = '0';
          }}
          className="w-full h-full object-cover opacity-[0.28]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#090C14]/80 via-[#0C101A]/75 to-[#07090F]/92" />
      </div>

      {/* COMPACT HUD HEADER BAR */}
      <div className="relative z-10 panel-surface rounded-xl px-2.5 sm:px-3 py-1.5 shrink-0 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="p-1.5 rounded-lg bg-[#141A2E] border border-white/12 hover:border-[#F5B742]/60 text-[#F2EEE4] cursor-pointer shrink-0 transition-colors"
            aria-label="Back to lobby"
            title="Leave room (autosaved to Saved Matches → 2v2 Co-op)"
          >
            <ArrowLeft size={15} />
          </button>
          <img
            src={ASSETS.crestCrownHex}
            alt="Crown Hex 2v2 Co-op emblem"
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.style.opacity = '0';
            }}
            className="w-7 h-7 rounded-lg object-cover border border-[#F5B742]/45 shrink-0"
          />
          <button
            type="button"
            onClick={handleCopyCode}
            className="px-2 py-1 rounded-lg bg-[#F5B742]/12 hover:bg-[#F5B742]/20 border border-[#F5B742]/40 text-[11px] font-mono font-bold text-[#F5B742] inline-flex items-center gap-1 cursor-pointer tabular-nums"
            title="Copy live room code"
          >
            <span>{roomState.code}</span>
            {copiedCode ? <Check size={11} className="text-[#36D399]" /> : <Copy size={11} />}
          </button>
          <button
            type="button"
            onClick={handleCopyInviteLink}
            className="px-2 py-1 rounded-lg bg-[#5BA4F5]/12 hover:bg-[#5BA4F5]/22 border border-[#5BA4F5]/40 text-[11px] font-semibold text-[#9ED0FF] inline-flex items-center gap-1 cursor-pointer"
            title="Copy one-click invite link"
          >
            {copiedLink ? <Check size={11} className="text-[#36D399]" /> : <Link2 size={11} />}
            <span className="hidden sm:inline">{copiedLink ? 'Copied' : 'Invite'}</span>
          </button>
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-medium ${
              status === 'connected' ? 'text-[#7CECC2]' : 'text-[#FFA8A4]'
            }`}
            title={
              transportMode === 'cloud'
                ? 'Synced across links via Cloud Co-op'
                : 'Connected via real-time WebSocket'
            }
          >
            {status === 'connected' ? (
              transportMode === 'cloud' ? <Cloud size={12} /> : <Wifi size={12} />
            ) : (
              <WifiOff size={12} />
            )}
            <span className="hidden md:inline">
              {status === 'connected'
                ? transportMode === 'cloud'
                  ? 'Cloud Live'
                  : 'Live'
                : status}
            </span>
          </span>
        </div>

        {/* Center Status: Round · Team HP · Gold · Slots */}
        <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
          <div className="font-semibold text-[#F2EEE4]">
            Round{' '}
            <span className="text-[#F5B742]">
              {roomState.round}
              {roomState.endless ? ' ∞' : `/${COOP_TARGET_ROUND}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 min-w-[125px]">
            <Heart size={12} className="text-[#36D399] shrink-0" />
            <div className="flex-1 h-2 rounded-full bg-[#0A0E18] border border-white/10 overflow-hidden">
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

          <div className="font-mono text-[#F5B742] font-semibold inline-flex items-center gap-1">
            <Coins size={12} />
            {gold}g
          </div>

          <div className="font-mono text-[#CBD4E6]" title="Your deployed heroes / Board Cap">
            {myBoardUnits.length}/{teamCap} Slots
          </div>

          {isPrep && roomState.pausedForPartner && (
            <div className="inline-flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-[#F5B742] inline-flex items-center gap-1">
                <Pause size={11} />
                Paused
              </span>
              {yourSlot === 'host' && (
                <button
                  type="button"
                  onClick={() => send({ type: 'room:resume_timer' })}
                  className="px-2 py-0.5 rounded bg-[#36D399]/18 hover:bg-[#36D399]/28 border border-[#36D399]/45 text-[10px] font-semibold text-[#7CECC2] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Play size={10} />
                  Resume
                </button>
              )}
            </div>
          )}

          {isPrep && !roomState.pausedForPartner && prepSecondsLeft !== null && (
            <span className="px-2 py-0.5 rounded bg-[#5BA4F5]/14 border border-[#5BA4F5]/40 text-[11px] font-mono font-bold text-[#9ED0FF]">
              PREP {prepSecondsLeft}s
            </span>
          )}

          {isCombat && (
            <button
              type="button"
              onClick={() => setCombatSpeed((s) => (s === 1 ? 2 : 1))}
              className="px-2 py-0.5 rounded-lg bg-[#1A2136] hover:bg-[#252E4A] border border-white/12 text-[11px] font-semibold text-[#F2EEE4] inline-flex items-center gap-1 cursor-pointer"
            >
              <FastForward size={11} />
              {combatSpeed}x
            </button>
          )}
        </div>

        {/* Right Quick Controls: Style + Save Cloud + Help */}
        <div className="flex items-center gap-1.5 shrink-0">
          <CosmeticPaletteButton />
          <button
            type="button"
            disabled={saveState === 'saving'}
            onClick={() => void persistCheckpoint(true)}
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-55 ${
              saveState === 'saved'
                ? 'bg-[#36D399]/14 border-[#36D399]/40 text-[#7CECC2]'
                : saveState === 'error'
                ? 'bg-[#F2645D]/14 border-[#F2645D]/40 text-[#FFA8A4]'
                : 'bg-[#1A2136] hover:bg-[#252E4A] border-white/12 text-[#CBD4E6]'
            }`}
            title="Autosaves every round to Saved Matches → 2v2 Co-op. Click to save checkpoint right now."
          >
            {saveState === 'saving' ? (
              <Loader2 size={11} className="animate-spin" />
            ) : (
              <Cloud size={11} />
            )}
            <span>
              {saveState === 'saving'
                ? 'Saving...'
                : saveState === 'saved'
                ? lastSavedRound
                  ? `Saved R${lastSavedRound}`
                  : 'Saved'
                : 'Save Cloud'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              sfx.click();
              setShowHelpModal(true);
            }}
            className="px-2 py-1 rounded-lg bg-[#1A2136] hover:bg-[#252E4A] border border-white/12 text-[11px] font-semibold text-[#F5B742] inline-flex items-center gap-1 cursor-pointer"
            title="How Hero Leveling, Relics, and Saving work in Co-op"
          >
            <HelpCircle size={12} />
            <span className="hidden sm:inline">Guide</span>
          </button>
        </div>
      </div>

      {/* Partner Reconnecting Banner */}
      {partner && !partner.isAiPartner && !partner.connected && roomState.phase !== 'lobby' && (
        <div className="relative z-10 px-3.5 py-1.5 rounded-xl bg-[#3A2811]/90 border border-[#F5B742]/55 text-xs text-[#FFE0A3] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="inline-flex items-center gap-2 font-semibold">
            <WifiOff size={13} className="text-[#F5B742]" />
            <span>
              Partner <strong className="text-[#F5F1E8]">{partner.name}</strong> is reconnecting…
              {roomState.pausedForPartner ? ' Timer paused while waiting.' : ''}
            </span>
          </div>
          {yourSlot === 'host' && roomState.pausedForPartner && (
            <button
              type="button"
              onClick={() => send({ type: 'room:resume_timer' })}
              className="px-2.5 py-0.5 rounded bg-[#F5B742]/20 hover:bg-[#F5B742]/30 border border-[#F5B742]/50 text-[11px] font-semibold text-[#FFE0A3] cursor-pointer"
            >
              Resume Timer
            </button>
          )}
        </div>
      )}

      {/* Toast / Error */}
      {(error || toast) && (
        <div
          className={`relative z-10 px-3 py-1 rounded-lg text-xs font-medium flex items-center justify-between border shrink-0 ${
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

      {/* WAITING ROOM LOBBY */}
      {roomState.phase === 'lobby' && (
        <div className="relative z-10 modal-frame rounded-2xl p-6 max-w-2xl mx-auto mt-6 space-y-5 w-full">
          <div className="text-center space-y-1">
            <h2 className="font-display text-3xl font-bold text-[#F2EEE4]">
              2v2 Double Board Lobby
            </h2>
            <p className="text-xs text-[#94A1BE]">
              Build on your own familiar 6×6 Crown Hex board during prep, then clash together on the 12×6 arena.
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
            <div className="panel-surface rounded-xl p-4 border border-[#F5B742]/40">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#F5B742]">
                Left 6×6 Lane · Host
              </div>
              <div className="text-base font-bold text-[#F2EEE4] mt-1 flex items-center gap-2">
                <Crown size={15} className="text-[#F5B742]" />
                {roomState.host.name}
                {yourSlot === 'host' && <span className="text-[10px] text-[#7CECC2] font-normal">(You)</span>}
              </div>
              <div className="text-[11px] text-[#7CECC2] mt-1">
                {roomState.host.connected ? 'Connected' : 'Reconnecting...'}
              </div>
            </div>

            <div className="panel-surface rounded-xl p-4 border border-[#5BA4F5]/40">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7CE8FF]">
                Right 6×6 Lane · Partner
              </div>
              {roomState.guest ? (
                <>
                  <div className="text-base font-bold text-[#F2EEE4] mt-1 flex items-center gap-2">
                    <Shield size={15} className="text-[#7CE8FF]" />
                    {roomState.guest.name}
                    {yourSlot === 'guest' && <span className="text-[10px] text-[#7CECC2] font-normal">(You)</span>}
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
                      onClick={() => {
                        sfx.click();
                        clearError();
                        if (!send({ type: 'room:add_ai_partner' })) {
                          flashToast('Still connecting to the live room — please wait a second and click again.');
                        }
                      }}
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
              onClick={() => {
                sfx.buy();
                clearError();
                if (!send({ type: 'room:start' })) {
                  flashToast('Still connecting to the live room — please wait a second and click again.');
                }
              }}
              className="w-full py-3.5 rounded-xl retro-cta font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Swords size={16} />
              {roomState.guest ? 'Start Live 2v2 Co-op' : 'Waiting for Partner to Join...'}
            </button>
          ) : (
            <div className="text-center text-xs text-[#7CE8FF] py-2 font-medium">
              You&apos;re in! Waiting for {roomState.host.name} to start the match...
            </div>
          )}
        </div>
      )}

      {/* MAIN CROWN HEX 3-COLUMN ARENA WORKSPACE */}
      {roomState.phase !== 'lobby' && (
        <>
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-2 items-stretch lg:flex-1 lg:min-h-0 min-w-0">
            {/* LEFT COLUMN: Trait Synergies + Match Bag & Forge + Active Boons (Exact Crown Hex Layout) */}
            <aside className="lg:col-span-2 lg:h-full lg:min-h-0 min-w-0 flex flex-col gap-1.5 order-2 lg:order-1">
              {/* Trait Synergies */}
              <div className="panel-surface rounded-xl p-2 shrink-0">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-[11px] font-semibold text-[#ECE8DF]">Trait Synergies</h3>
                  <span className="text-[10px] text-[#9BA3B5]">Unique</span>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {(Object.keys(TRAITS) as TraitId[])
                    .map((id) => ({
                      trait: TRAITS[id],
                      count: myTraits[id],
                      tier: getTraitTierIndex(id, myTraits[id]),
                    }))
                    .sort((a, b) => b.tier - a.tier || b.count - a.count)
                    .map(({ trait, count, tier }) => (
                      <TraitTooltip
                        key={trait.id}
                        trait={trait}
                        count={count}
                        ownedDefIds={myBoardUnits.map((u) => u.defId)}
                      >
                        <div
                          tabIndex={0}
                          className={`flex items-center justify-between px-1.5 py-1 rounded-lg border text-[10px] transition-colors min-w-0 cursor-help focus:outline-none focus:border-[#E5A93B] ${
                            tier >= 1
                              ? 'bg-[#E5A93B]/14 border-[#E5A93B]/55 text-[#FFF4D6]'
                              : tier === 0
                              ? 'bg-[#202736]/90 border-[#42506A] text-[#ECE8DF]'
                              : 'bg-[#11141B]/50 border-white/5 text-[#7D869B]'
                          }`}
                        >
                          <div className="flex items-center gap-1 min-w-0">
                            <TraitIcon
                              id={trait.id}
                              size={12}
                              color={tier >= 0 ? trait.color : '#4F5A70'}
                              className="shrink-0"
                            />
                            <span className="font-medium truncate">{trait.name}</span>
                          </div>
                          <span className="font-mono tabular-nums text-[9px] shrink-0">
                            {count}/{trait.thresholds[0]}
                          </span>
                        </div>
                      </TraitTooltip>
                    ))}
                </div>
              </div>

              {/* Match Bag, Temper, Forge & Active Boons */}
              <div className="panel-surface rounded-xl p-2 lg:flex-1 lg:min-h-0 flex flex-col">
                <div className="flex items-center justify-between gap-1 mb-1 shrink-0">
                  <span className="text-[11px] font-semibold text-[#F5F1E8] inline-flex items-center gap-1.5">
                    <Hammer size={11} className="text-[#E7B04B]" />
                    Match Bag ({bagItems.length})
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {bagItems.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            sfx.click();
                            setStashSort((p) => (p === 'default' ? 'star' : p === 'star' ? 'rarity' : 'default'));
                          }}
                          className="px-1.5 py-0.5 rounded border border-white/10 bg-[#11141B]/70 text-[9px] font-mono text-[#9BA3B5] hover:text-[#ECE8DF] cursor-pointer"
                          title="Sort Match Bag"
                        >
                          {stashSort === 'star' ? '★↓' : stashSort === 'rarity' ? 'Tier' : 'Sort'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            sfx.click();
                            setStashForgeOnly((v) => !v);
                          }}
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-mono cursor-pointer ${
                            stashForgeOnly
                              ? 'bg-[#36D399]/18 border-[#36D399]/55 text-[#7CECC2]'
                              : 'bg-[#11141B]/70 border-white/10 text-[#9BA3B5] hover:text-[#ECE8DF]'
                          }`}
                          title="Filter forgeable pairs"
                        >
                          Fuse
                        </button>
                      </>
                    )}
                    {selectedBagIdx !== null && (
                      <button
                        type="button"
                        onClick={() => setSelectedBagIdx(null)}
                        className="text-[10px] text-[#F5B742] hover:underline cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>

                <div className="text-[10px] text-[#A8B1C2] mb-1.5 shrink-0">
                  {selectedBagIdx !== null
                    ? 'Click or drag onto a hero to equip!'
                    : 'Click or drag item → hero (2 Gear = Relic)'}
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-1.5">
                  {selectedBagIdx !== null && bagItems[selectedBagIdx] && (
                    <div className="flex items-center justify-between gap-1 px-2 py-1 rounded-lg bg-[#182132] border border-[#F5B742]/45 text-[10px]">
                      <span className="text-[#FFE8A3] truncate font-medium">
                        {ITEMS[bagItems[selectedBagIdx]]?.name} ★{bagItemStars[selectedBagIdx] ?? 1}
                      </span>
                      {(bagItemStars[selectedBagIdx] ?? 1) < MAX_ITEM_STAR && (
                        <button
                          type="button"
                          disabled={!isPrep}
                          onClick={() => temperBagItem(selectedBagIdx)}
                          className="px-1.5 py-0.5 rounded bg-[#E7B04B]/20 hover:bg-[#E7B04B]/35 border border-[#E7B04B]/60 text-[#FFE08A] font-mono font-semibold shrink-0 cursor-pointer disabled:opacity-40"
                        >
                          Temper ★{(bagItemStars[selectedBagIdx] ?? 1) + 1} (
                          {getItemUpgradeCost(bagItemStars[selectedBagIdx] ?? 1)}g)
                        </button>
                      )}
                    </div>
                  )}

                  {bagItems.length === 0 ? (
                    <div className="text-[11px] text-[#7D869B] py-3 px-2 text-center bg-[#11141B]/50 rounded-lg border border-dashed border-white/10">
                      Win rounds to collect gear — Mythic Relics drop every 4th round!
                    </div>
                  ) : bagDisplayEntries.length === 0 ? (
                    <div className="text-[11px] text-[#8C96AC] py-3 px-2 text-center bg-[#11141B]/50 rounded-lg border border-dashed border-white/10">
                      No forgeable pairs right now.{' '}
                      <button
                        type="button"
                        onClick={() => setStashForgeOnly(false)}
                        className="text-[#7CECC2] hover:underline cursor-pointer"
                      >
                        Show all
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5">
                      {bagDisplayEntries.map(({ itemId, origIdx: idx, iStar, forgeReady }) => {
                        const item = ITEMS[itemId];
                        if (!item) return null;
                        const isSel = selectedBagIdx === idx;
                        const isRelic = RELIC_ITEMS.includes(itemId);
                        const isForged = !item.isComponent && !isRelic;
                        const compareId =
                          selectedBagIdx !== null && selectedBagIdx !== idx ? bagItems[selectedBagIdx] : null;
                        const compareStar =
                          selectedBagIdx !== null && selectedBagIdx !== idx ? bagItemStars[selectedBagIdx] ?? 1 : 1;
                        return (
                          <ItemTooltip
                            key={`${itemId}_${idx}`}
                            itemId={item.id}
                            itemStar={iStar}
                            compareItemId={compareId}
                            compareItemStar={compareStar}
                            contextLabel={
                              isRelic
                                ? `Mythic Relic ★${iStar} · Click or drag to Hero`
                                : isForged
                                ? `Forged Gear ★${iStar} · Double-click to equip`
                                : `Base Part ★${iStar} · Fuse 2 or drag to Hero`
                            }
                          >
                            <button
                              type="button"
                              draggable={isPrep}
                              onDragStart={() => {
                                dragBagIdxRef.current = idx;
                                setSelectedBagIdx(idx);
                              }}
                              onClick={() => {
                                if (!isPrep) return;
                                sfx.click();
                                setSelectedBagIdx(isSel ? null : idx);
                              }}
                              onDoubleClick={() => {
                                if (!isPrep || !selectedUid) return;
                                equipBagItemToUnit(idx, selectedUid);
                              }}
                              className={`w-full p-1.5 rounded-lg text-left transition-all cursor-pointer border ${
                                isSel
                                  ? 'card-gilded border-[#F5B742]'
                                  : isRelic
                                  ? 'bg-[#101E2C]/90 border-[#7CE8FF]/55 hover:border-[#7CE8FF]'
                                  : forgeReady
                                  ? 'card-surface border-[#36D399]/40'
                                  : isForged
                                  ? 'card-surface border-[#F5B742]/35'
                                  : 'card-surface border-white/10'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <div className="flex items-center gap-1 min-w-0">
                                  <ItemIcon id={item.id} size={13} color={item.color} className="shrink-0" />
                                  <span className="text-[10.5px] font-semibold truncate text-[#ECE8DF]">
                                    {item.name}
                                  </span>
                                </div>
                                {iStar > 1 ? (
                                  <span
                                    className="text-[9px] font-mono font-bold shrink-0"
                                    style={{ color: STAR_COLORS[iStar] ?? '#7CE8FF' }}
                                  >
                                    ★{iStar}
                                  </span>
                                ) : forgeReady ? (
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#36D399] shrink-0" />
                                ) : null}
                              </div>
                              <div className="text-[9.5px] text-[#A6AEC0] mt-0.5 truncate">{item.shortText}</div>
                            </button>
                          </ItemTooltip>
                        );
                      })}
                    </div>
                  )}

                  {/* 1-Click Forge Recipes inside Bag */}
                  {selectedBagIdx !== null &&
                    bagItems[selectedBagIdx] &&
                    ITEMS[bagItems[selectedBagIdx]]?.isComponent && (
                      <div className="pt-1.5 border-t border-[#F5B742]/25 space-y-1">
                        <div className="text-[10px] font-semibold text-[#F5B742]">
                          Forge Weapon · click match to fuse:
                        </div>
                        <div className="space-y-1">
                          {COMPONENT_ITEMS.map((otherId) => {
                            const selId = bagItems[selectedBagIdx];
                            const resId = findRecipeResult(selId, otherId);
                            if (!resId) return null;
                            const resItem = ITEMS[resId];
                            const ownedOtherIdx = bagItems.findIndex(
                              (it, i) => it === otherId && i !== selectedBagIdx
                            );
                            const ownedOther = ownedOtherIdx !== -1;
                            return (
                              <button
                                key={otherId}
                                type="button"
                                disabled={!ownedOther || !isPrep}
                                onClick={() => ownedOther && fuseBagItems(selectedBagIdx, ownedOtherIdx)}
                                className={`w-full flex items-center justify-between gap-1 text-[10px] px-2 py-1 rounded-md border text-left transition-colors ${
                                  ownedOther
                                    ? 'bg-[#36D399]/14 hover:bg-[#36D399]/24 border-[#36D399]/50 text-[#ECE8DF] cursor-pointer'
                                    : 'bg-[#0B0E1A]/50 border-white/8 text-[#9BA8C7] opacity-70 cursor-default'
                                }`}
                              >
                                <span className="truncate">
                                  + {ITEMS[otherId].name.split(' ')[0]} →{' '}
                                  <strong className="text-[#F5B742]">{resItem.name}</strong>
                                </span>
                                <span className="inline-flex items-center gap-1 shrink-0">
                                  {ownedOther && <span className="text-[9px] text-[#52E5B0] font-semibold">Fuse</span>}
                                  <ItemIcon id={resId} size={12} color={resItem.color} />
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  {/* 1-Click Transmute 2 Forged Weapons -> Mythic Relic */}
                  {selectedBagIdx !== null &&
                    bagItems[selectedBagIdx] &&
                    !ITEMS[bagItems[selectedBagIdx]]?.isComponent &&
                    !RELIC_ITEMS.includes(bagItems[selectedBagIdx]) && (() => {
                      const partners = bagItems
                        .map((id, i) => ({ id, idx: i }))
                        .filter(
                          ({ id, idx }) =>
                            idx !== selectedBagIdx &&
                            !ITEMS[id]?.isComponent &&
                            !RELIC_ITEMS.includes(id)
                        );
                      if (partners.length === 0) return null;
                      return (
                        <div className="pt-1.5 border-t border-[#7CE8FF]/30 space-y-1">
                          <div className="text-[10px] font-semibold text-[#7CE8FF]">
                            Transmute 2 Weapons → Mythic Relic:
                          </div>
                          {partners.slice(0, 3).map(({ id, idx }) => (
                            <button
                              key={`${id}_${idx}`}
                              type="button"
                              disabled={!isPrep}
                              onClick={() => fuseBagItems(selectedBagIdx, idx)}
                              className="w-full flex items-center justify-between gap-1 text-[10px] px-2 py-1 rounded-md border bg-[#7CE8FF]/14 hover:bg-[#7CE8FF]/24 border-[#7CE8FF]/55 text-[#ECE8DF] text-left cursor-pointer"
                            >
                              <span className="truncate">
                                + {ITEMS[id]?.name} → <strong className="text-[#7CE8FF]">Relic</strong>
                              </span>
                              <span className="text-[9px] text-[#7CE8FF] font-semibold shrink-0">Forge</span>
                            </button>
                          ))}
                        </div>
                      );
                    })()}
                </div>

                {/* Active Team Boons */}
                {augments.length > 0 && (() => {
                  const grouped: { id: string; count: number }[] = [];
                  for (const aid of augments) {
                    const ex = grouped.find((g) => g.id === aid);
                    if (ex) ex.count += 1;
                    else grouped.push({ id: aid, count: 1 });
                  }
                  return (
                    <div className="mt-2 pt-2 border-t border-[#2C3446] shrink-0">
                      <div className="text-[10px] text-[#9BA3B5] mb-1">
                        Team Boons ({augments.length})
                      </div>
                      <div className="space-y-1 max-h-24 overflow-y-auto pr-0.5">
                        {grouped.map(({ id: aid, count }) => {
                          const aug = AUGMENTS.find((x) => x.id === aid);
                          if (!aug) return null;
                          const tierColor =
                            aug.tier === 'prismatic' ? '#7CE8FF' : aug.tier === 'gold' ? '#F0BC5A' : '#D2D8E4';
                          return (
                            <BoonTooltip key={aid} augment={aug} stacks={count}>
                              <div className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-md bg-[#0E131F]/80 border border-white/8 text-[10.5px] cursor-help">
                                <span className="inline-flex items-center gap-1.5 min-w-0">
                                  <BoonIcon id={aid} tier={aug.tier} size={14} className="shrink-0" />
                                  <span className="truncate font-medium" style={{ color: tierColor }}>
                                    {aug.name}
                                  </span>
                                </span>
                                {count > 1 && (
                                  <span className="font-mono text-[9px] font-bold text-[#FFE08A]">×{count}</span>
                                )}
                              </div>
                            </BoonTooltip>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </aside>

            {/* CENTER COLUMN: Contextual Guide + Board View Switcher + 6x6/12x6 Board + 10-Slot Bench */}
            <section className="lg:col-span-8 lg:h-full lg:min-h-0 min-w-0 flex flex-col gap-1.5 order-1 lg:order-2">
              {/* Contextual Guide & Board Switcher Strip */}
              <div className="panel-surface rounded-lg px-2.5 py-1 shrink-0 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-[#F5F1E8] font-medium truncate min-w-0 flex-1">
                  {liveGuidePrompt}
                </span>
                <div className="inline-flex items-center rounded-lg bg-[#0C111E] border border-white/12 p-0.5 text-[10.5px] font-semibold shrink-0">
                  {(
                    [
                      { id: 'mine', label: 'My 6×6' },
                      { id: 'partner', label: partner ? partner.name.split(' ')[0] : 'Partner' },
                      { id: 'full', label: 'Full 12×6' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setBoardView(opt.id);
                      }}
                      className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        boardView === opt.id
                          ? 'bg-[#F5B742]/22 text-[#F5B742]'
                          : 'text-[#94A1BE] hover:text-[#F2EEE4]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Board Frame */}
              <div className={`relative rounded-2xl overflow-hidden border border-[#343E4F] p-1.5 sm:p-2 lg:flex-1 lg:min-h-0 flex flex-col ${boardTheme.frameClass}`}>
                <BoardThemeBackdrop
                  themeId={boardTheme.id}
                  defaultBgUrl={roomState.round >= 8 ? ASSETS.bossArenaBg : ASSETS.crownHexArenaBg}
                  defaultAlt="2v2 Co-op double tactical board"
                  overlayClassName="bg-[#101318]/40"
                />

                {/* Top Lane Info Bar inside Board */}
                <div className="relative z-10 mb-1 shrink-0 flex items-center justify-between text-[11px] px-1 gap-2">
                  {isCombat && combatSnap ? (
                    <>
                      <div className="flex items-center gap-2 font-mono tabular-nums">
                        <span className="text-[#34A87F] font-semibold">
                          Team Allies: {combatSnap.survivingA}
                        </span>
                        <span className="text-[#6B768C]">vs</span>
                        <span className="text-[#D95353] font-semibold">
                          AI Legions: {combatSnap.survivingB}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-mono tabular-nums text-[#ECE8DF]">
                        {combatSnap.overtime && (
                          <span className="text-[#F0BC5A] inline-flex items-center gap-1 font-semibold">
                            <Flame size={12} /> Frenzy
                          </span>
                        )}
                        <span>{combatSnap.elapsed.toFixed(1)}s</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-[#F5B742] truncate">
                          {boardView === 'mine'
                            ? `Your 6×6 Arena vs ${roomState.aiNames[yourSlot === 'guest' ? 1 : 0]}`
                            : boardView === 'partner'
                            ? `${partner?.name ?? 'Partner'}'s 6×6 Lane vs ${
                                roomState.aiNames[yourSlot === 'guest' ? 0 : 1]
                              }`
                            : `${roomState.host.name} & ${roomState.guest?.name ?? 'Partner'} · 12×6 Combined`}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 text-[10px] shrink-0">
                        <span className="font-semibold text-[#7CECC2]">
                          {partner?.ready ? `${partner.name}: Ready` : `${partner?.name ?? 'Partner'}: Prepping`}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                {/* Container-Query Responsive Grid Wrapper (identical square proportions in 6x6!) */}
                <div className="relative z-10 w-full lg:flex-1 lg:min-h-0 flex items-center justify-center lg:[container-type:size]">
                  <div
                    className={`relative grid gap-1 sm:gap-1.5 mx-auto ${
                      boardView === 'full'
                        ? 'grid-cols-12 grid-rows-6 w-full max-w-[920px] aspect-[2/1] lg:max-w-none lg:w-[min(100cqw,calc(100cqh*2))] lg:h-[min(calc(100cqw/2),100cqh)]'
                        : 'grid-cols-6 grid-rows-6 w-full max-w-[440px] aspect-square lg:max-w-none lg:w-[min(100cqw,100cqh)] lg:h-[min(100cqw,100cqh)]'
                    }`}
                  >
                    {/* Vertical divider in Full 12x6 during Prep */}
                    {!isCombat && boardView === 'full' && (
                      <div
                        className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[2px] z-20"
                        style={{
                          background:
                            'linear-gradient(to bottom, rgba(242,100,93,0.45), rgba(245,183,66,0.55) 50%, rgba(124,232,255,0.55))',
                        }}
                      />
                    )}

                    {/* SVG Projectile Layer during Combat */}
                    {isCombat && combatSnap && combatSnap.projectiles.length > 0 && (
                      <svg
                        className="absolute inset-0 w-full h-full pointer-events-none z-30"
                        viewBox={`0 0 ${visibleColCount * 100} ${DOUBLE_BOARD_ROWS * 100}`}
                      >
                        {combatSnap.projectiles.map((p) => (
                          <line
                            key={p.id}
                            x1={(p.fromCol - visibleStartCol) * 100 + 50}
                            y1={p.fromRow * 100 + 50}
                            x2={(p.toCol - visibleStartCol) * 100 + 50}
                            y2={p.toRow * 100 + 50}
                            stroke={p.color}
                            strokeWidth={p.kind === 'beam' ? 5 : 3.5}
                            strokeLinecap="round"
                            strokeOpacity={Math.min(1, p.ttl * 3.5)}
                          />
                        ))}
                      </svg>
                    )}

                    {/* Cast Rings */}
                    {isCombat &&
                      combatSnap?.castRings
                        .filter((r) => r.col >= visibleStartCol && r.col < visibleStartCol + visibleColCount)
                        .map((ring) => (
                          <div
                            key={ring.id}
                            className="pointer-events-none absolute z-20 rounded-full border-2 anim-cast-pulse"
                            style={{
                              borderColor: ring.color,
                              width: `${100 / visibleColCount}%`,
                              height: `${100 / DOUBLE_BOARD_ROWS}%`,
                              left: `${((ring.col - visibleStartCol) / visibleColCount) * 100}%`,
                              top: `${(ring.row / DOUBLE_BOARD_ROWS) * 100}%`,
                            }}
                          />
                        ))}

                    {/* Floating Damage/Heal Numbers */}
                    {isCombat &&
                      combatSnap?.floats
                        .filter((fl) => fl.col >= visibleStartCol && fl.col < visibleStartCol + visibleColCount)
                        .slice(-16)
                        .map((fl) => (
                          <div
                            key={fl.id}
                            className={`pointer-events-none absolute z-40 font-mono font-bold text-[11px] sm:text-xs whitespace-nowrap anim-float-up drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                              fl.kind === 'crit'
                                ? 'text-[#FFD166] text-sm'
                                : fl.kind === 'heal'
                                ? 'text-[#52D9A2]'
                                : fl.kind === 'shield'
                                ? 'text-[#8EC5FC]'
                                : fl.kind === 'cast'
                                ? 'text-[#F6D58E]'
                                : fl.kind === 'miss'
                                ? 'text-[#7CE8FF]'
                                : fl.kind === 'stun'
                                ? 'text-[#C4B5FD]'
                                : 'text-[#ECE8DF]'
                            }`}
                            style={{
                              left: `${((fl.col - visibleStartCol + 0.5) / visibleColCount) * 100}%`,
                              top: `${((fl.row + 0.12) / DOUBLE_BOARD_ROWS) * 100}%`,
                            }}
                          >
                            {fl.text}
                          </div>
                        ))}

                    {/* Grid Tiles */}
                    {Array.from({ length: DOUBLE_BOARD_ROWS }).map((_, r) =>
                      visibleCols.map((c) => {
                        const key = `${r},${c}`;
                        const isEnemyRow = r < 3;
                        const isHostSide = c < HALF_BOARD_COLS;
                        const isMyHalf =
                          !isEnemyRow &&
                          ((yourSlot === 'host' && isHostSide) || (yourSlot === 'guest' && !isHostSide));
                        const localCol = c - myColOffset;

                        const combatUnit = isCombat ? combatUnitMap.get(key) : null;
                        const prepEntry = !isCombat ? prepBoardMap.get(key) : null;
                        const isSelected = Boolean(prepEntry?.isMine && prepEntry.unit.uid === selectedUid);

                        const hoveredUnit = hoveredUnitUid
                          ? units.find((u) => u.uid === hoveredUnitUid && u.boardPos) ?? null
                          : null;
                        const hoveredDef = hoveredUnit ? CHAMP_BY_ID[hoveredUnit.defId] : null;
                        const inHoverRange =
                          !isCombat &&
                          isMyHalf &&
                          hoveredUnit?.boardPos &&
                          hoveredDef &&
                          Math.abs(r - hoveredUnit.boardPos.row) +
                            Math.abs(localCol - hoveredUnit.boardPos.col) <=
                            hoveredDef.range &&
                          !(r === hoveredUnit.boardPos.row && localCol === hoveredUnit.boardPos.col);

                        const teamColor = combatUnit
                          ? combatUnit.team === 'b'
                            ? '#D95353'
                            : getAllyOwnerTag(combatUnit.uid) === (yourSlot ?? 'host')
                            ? '#34A87F'
                            : '#7CE8FF'
                          : prepEntry?.owner === 'host'
                          ? '#F5B742'
                          : prepEntry?.owner === 'guest'
                          ? '#7CE8FF'
                          : '#D95353';

                        return (
                          <div
                            key={key}
                            onMouseEnter={() => {
                              if (!isCombat && prepEntry?.isMine) setHoveredUnitUid(prepEntry.unit.uid);
                            }}
                            onMouseLeave={() => {
                              if (!isCombat) setHoveredUnitUid(null);
                            }}
                            onDragOver={(e) => {
                              if (isPrep && isMyHalf) e.preventDefault();
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              if (!isPrep || !isMyHalf) return;
                              if (dragBagIdxRef.current !== null && prepEntry?.isMine) {
                                equipBagItemToUnit(dragBagIdxRef.current, prepEntry.unit.uid);
                                setSelectedUid(prepEntry.unit.uid);
                                setInspectDefId(prepEntry.unit.defId);
                                dragBagIdxRef.current = null;
                                return;
                              }
                              if (dragUnitRef.current) {
                                moveUnitToLocalTile(dragUnitRef.current, r, localCol);
                                dragUnitRef.current = null;
                              }
                            }}
                            onClick={() => handleBoardTileClick(r, c)}
                            className={`relative rounded-xl border transition-all flex items-center justify-center backdrop-blur-[1px] select-none ${
                              !isEnemyRow
                                ? isSelected
                                  ? 'bg-[#E7B04B]/28 border-[#E7B04B] shadow-[0_0_16px_rgba(231,176,75,0.3)]'
                                  : selectedUid && !prepEntry && isMyHalf && isPrep
                                  ? 'bg-[#36D399]/18 border-[#36D399]/60 hover:bg-[#36D399]/30 cursor-pointer'
                                  : inHoverRange
                                  ? 'bg-[#5BA4F5]/18 border-[#5BA4F5]/65'
                                  : isMyHalf
                                  ? r === 3
                                    ? `bg-[#162329]/74 zone-ally-front border-[#34A87F]/45 hover:border-[#34A87F]/80 cursor-pointer ${boardTheme.allyTileClass}`
                                    : `bg-[#141A22]/70 border-[#465368]/38 hover:border-[#E7B04B]/60 cursor-pointer ${boardTheme.allyTileClass}`
                                  : 'bg-[#111722]/65 border-[#7CE8FF]/22'
                                : r === 2
                                ? 'bg-[#29181D]/62 zone-enemy-stripe'
                                : 'bg-[#21151B]/56 border-[#8C4552]/35'
                            }`}
                          >
                            {/* Subtle Row Labels on Empty Leftmost Column */}
                            {!isCombat &&
                              c === visibleStartCol &&
                              !prepEntry &&
                              (r === 2 || r === 3 || r === 4) && (
                                <span
                                  className={`pointer-events-none absolute top-1 left-1.5 text-[9px] font-medium opacity-75 ${
                                    r === 2
                                      ? 'text-[#E59E9E]'
                                      : r === 3
                                      ? 'text-[#6FE3B5]'
                                      : 'text-[#A8B1C2]'
                                  }`}
                                >
                                  {r === 2 ? 'Enemy' : r === 3 ? 'Front' : 'Back'}
                                </span>
                              )}

                            {/* Combat Unit */}
                            {combatUnit && (
                              <CrownHexLoadoutTooltip
                                defId={combatUnit.defId}
                                star={combatUnit.star}
                                items={combatUnit.items}
                                itemStars={combatUnit.itemStars}
                                teamLabel={combatUnit.team === 'a' ? 'Ally' : 'Enemy'}
                              >
                                <div
                                  onClick={() => {
                                    sfx.click();
                                    setBreakdownUnit({
                                      uid: combatUnit.uid,
                                      defId: combatUnit.defId,
                                      name: combatUnit.name,
                                      team: combatUnit.team,
                                      star: combatUnit.star,
                                      damageDealt: combatUnit.damageDealt,
                                      damageTaken: combatUnit.damageTaken,
                                      healingDone: combatUnit.healingDone,
                                      shieldsGranted: combatUnit.shieldsGranted,
                                      kills: combatUnit.kills,
                                      evades: combatUnit.evades,
                                      casts: combatUnit.casts,
                                      alive: combatUnit.alive,
                                      items: combatUnit.items,
                                      itemStars: combatUnit.itemStars,
                                    });
                                  }}
                                  className={`w-full h-full p-0.5 flex flex-col items-center justify-between overflow-hidden unit-move-smooth cursor-pointer ${
                                    combatUnit.lastActionType === 'hurt' &&
                                    combatSnap!.elapsed - combatUnit.lastActionTick < 0.28
                                      ? 'anim-hit-shake'
                                      : ''
                                  }`}
                                >
                                  <div className="w-full flex flex-col gap-[2px]">
                                    <div className="w-full h-1.5 bg-[#0C0F14] rounded-full overflow-hidden flex">
                                      <div
                                        className="h-full transition-all duration-150"
                                        style={{
                                          width: `${Math.max(0, (combatUnit.hp / combatUnit.maxHp) * 100)}%`,
                                          backgroundColor: teamColor,
                                        }}
                                      />
                                      {combatUnit.shield > 0 && (
                                        <div
                                          className="h-full bg-[#9CD0FF]"
                                          style={{
                                            width: `${Math.min(35, (combatUnit.shield / combatUnit.maxHp) * 100)}%`,
                                          }}
                                        />
                                      )}
                                    </div>
                                    <div className="w-full h-1 bg-[#0C0F14] rounded-full overflow-hidden">
                                      <div
                                        className="h-full bg-[#5B94DC] transition-all duration-100"
                                        style={{ width: `${Math.min(100, (combatUnit.mana / combatUnit.maxMana) * 100)}%` }}
                                      />
                                    </div>
                                  </div>
                                  <ChampionPedestal
                                    sealId={equippedCosmetics?.pedestalSeal}
                                    active={
                                      combatUnit.team === 'a' &&
                                      getAllyOwnerTag(combatUnit.uid) === (yourSlot ?? 'host')
                                    }
                                  >
                                    <UnitEmblem
                                      id={combatUnit.defId}
                                      accent={combatUnit.accent}
                                      size={boardView === 'full' ? 20 : 26}
                                      className="drop-shadow"
                                    />
                                  </ChampionPedestal>
                                  <div className="w-full flex items-center justify-center gap-0.5 leading-none min-h-[16px]">
                                    {combatUnit.items.length > 0 ? (
                                      <>
                                        {combatUnit.items.slice(0, 3).map((it, i) => {
                                          const itemDef = ITEMS[it];
                                          const isForged = itemDef && !itemDef.isComponent;
                                          return (
                                            <span
                                              key={i}
                                              className={`w-[15px] h-[15px] rounded-[4px] bg-[#0B0E1A]/95 flex items-center justify-center border ${
                                                isForged ? 'border-[#F5B742]/80' : 'border-white/30'
                                              }`}
                                            >
                                              {itemDef && <ItemIcon id={it} size={10} color={itemDef.color} />}
                                            </span>
                                          );
                                        })}
                                        {combatUnit.items.length > 3 && (
                                          <span className="text-[7px] font-mono text-[#7CE8FF]">
                                            +{combatUnit.items.length - 3}
                                          </span>
                                        )}
                                      </>
                                    ) : (
                                      <span className="text-[9px] font-mono" style={{ color: STAR_COLORS[combatUnit.star] }}>
                                        {getStarLabel(combatUnit.star)}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </CrownHexLoadoutTooltip>
                            )}

                            {/* Prep Unit (Your Ally, Partner Ally, or Enemy Wave) */}
                            {!combatUnit && prepEntry && (() => {
                              const def = CHAMP_BY_ID[prepEntry.unit.defId];
                              const roleMeta = getRoleShortTag(getChampionRole(prepEntry.unit.defId));
                              const isEnemy = prepEntry.owner === 'ai1' || prepEntry.owner === 'ai2';
                              return (
                                <CrownHexLoadoutTooltip
                                  defId={prepEntry.unit.defId}
                                  star={prepEntry.unit.star}
                                  items={prepEntry.unit.items}
                                  itemStars={prepEntry.unit.itemStars}
                                  teamLabel={isEnemy ? 'Enemy' : 'Ally'}
                                >
                                  <div
                                    draggable={isPrep && prepEntry.isMine}
                                    onDragStart={() => {
                                      if (!prepEntry.isMine) return;
                                      dragUnitRef.current = prepEntry.unit.uid;
                                      setSelectedUid(prepEntry.unit.uid);
                                      setInspectDefId(prepEntry.unit.defId);
                                    }}
                                    onDoubleClick={(e) => {
                                      e.stopPropagation();
                                      if (!isPrep || !prepEntry.isMine) return;
                                      const openSlot = bench.findIndex((b) => b === null);
                                      if (openSlot === -1) {
                                        flashToast(`Bench is full (${BENCH_SIZE}/${BENCH_SIZE}).`);
                                        return;
                                      }
                                      moveUnitToBenchSlot(prepEntry.unit.uid, openSlot);
                                    }}
                                    title={
                                      prepEntry.isMine
                                        ? 'Click to inspect/ascend, drag to reposition, or double-click to send to Bench'
                                        : def?.name
                                    }
                                    className={`relative w-full h-full p-0.5 flex flex-col items-center justify-between ${
                                      prepEntry.isMine && isPrep ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                                    }`}
                                  >
                                    {!isSimpleHud && !isEnemy && (
                                      <span
                                        className="absolute top-0.5 left-0.5 px-1 rounded text-[7.5px] font-mono font-bold leading-tight bg-[#0B0E1A]/85 border border-white/15"
                                        style={{ color: roleMeta.color }}
                                      >
                                        {roleMeta.tag}
                                      </span>
                                    )}
                                    {isPrep && prepEntry.isMine && readyAscendIds.has(prepEntry.unit.uid) && (
                                      <span
                                        className="absolute top-0.5 right-0.5 px-0.5 rounded bg-[#36D399]/25 border border-[#36D399]/60 text-[7.5px] font-mono font-bold leading-tight text-[#7CECC2]"
                                        title={`Ready to ascend to ★${prepEntry.unit.star + 1}!`}
                                      >
                                        ▲
                                      </span>
                                    )}
                                    <div
                                      className="text-[10px] font-mono leading-none font-bold"
                                      style={{
                                        color: isEnemy
                                          ? '#F28B82'
                                          : STAR_COLORS[prepEntry.unit.star] ?? '#F5B742',
                                      }}
                                    >
                                      {isEnemy ? '▼' : ''}
                                      {getStarLabel(prepEntry.unit.star)}
                                    </div>
                                    <ChampionPedestal
                                      sealId={equippedCosmetics?.pedestalSeal}
                                      active={prepEntry.isMine}
                                    >
                                      <UnitEmblem
                                        id={prepEntry.unit.defId}
                                        accent={def?.accent ?? teamColor}
                                        size={boardView === 'full' ? 20 : 26}
                                      />
                                    </ChampionPedestal>
                                    <div className="w-full flex items-center justify-center gap-0.5 min-h-[16px] overflow-hidden">
                                      {prepEntry.unit.items.length > 0 ? (
                                        <>
                                          {prepEntry.unit.items.slice(0, 3).map((it, i) => {
                                            const itemDef = ITEMS[it];
                                            const isRelic = RELIC_ITEMS.includes(it);
                                            const isForged = itemDef && !itemDef.isComponent;
                                            const iStar = prepEntry.unit.itemStars?.[i] ?? 1;
                                            return (
                                              <ItemTooltip
                                                key={i}
                                                itemId={it}
                                                itemStar={iStar}
                                                contextLabel={`${isRelic ? 'Relic' : isForged ? 'Forged' : 'Base'} ★${iStar}`}
                                              >
                                                <span
                                                  className={`w-[16px] h-[16px] rounded-[4px] bg-[#0B0E1A]/95 border flex items-center justify-center ${
                                                    isRelic
                                                      ? 'border-[#7CE8FF]'
                                                      : isForged
                                                      ? 'border-[#F5B742]'
                                                      : 'border-white/35'
                                                  }`}
                                                >
                                                  {itemDef && <ItemIcon id={it} size={10} color={itemDef.color} />}
                                                </span>
                                              </ItemTooltip>
                                            );
                                          })}
                                          {prepEntry.unit.items.length > 3 && (
                                            <span className="px-0.5 rounded bg-[#141A2E] border border-[#7CE8FF]/50 text-[7.5px] font-mono text-[#7CE8FF]">
                                              +{prepEntry.unit.items.length - 3}
                                            </span>
                                          )}
                                        </>
                                      ) : (
                                        <span className="text-[8px] text-[#B8C2D4] truncate max-w-full leading-none">
                                          {def?.name.split(' ')[0]}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </CrownHexLoadoutTooltip>
                              );
                            })()}
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Round Result / Victory / Game Over Banner Overlay */}
                  {(roomState.phase === 'result' ||
                    roomState.phase === 'victory' ||
                    roomState.phase === 'gameover') && (
                    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-[2px] rounded-xl p-3">
                      <div className="modal-frame rounded-2xl px-5 py-4 text-center flex flex-col max-h-full gap-2.5 max-w-md w-full">
                        <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2.5">
                          {roomState.phase === 'victory' && (
                            <VictoryStampBanner
                              stampId={equippedCosmetics?.victoryStamp}
                              size="md"
                              animateKey={`coop_vic_${roomState.round}`}
                              labelOverride="2V2 DOUBLE VICTORY"
                            />
                          )}
                          {roomState.phase === 'result' && roomState.lastResult?.winner === 'a' && (
                            <div className="flex justify-center">
                              <VictoryStampBanner
                                stampId={equippedCosmetics?.victoryStamp}
                                size="sm"
                                animateKey={`coop_rd_${roomState.round}`}
                                labelOverride={`ROUND ${roomState.round} CLEARED`}
                              />
                            </div>
                          )}
                          <div className="font-display text-2xl sm:text-3xl font-bold text-[#F2EEE4]">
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
                              +{roomState.lastResult.goldAwarded}g each (+4 XP)
                              {roomState.lastResult.healed > 0
                                ? ` · +${roomState.lastResult.healed} Team HP`
                                : ''}
                            </p>
                          )}
                          {waveRecap && (
                            <div className="rounded-xl bg-[#0B0F1A]/85 border border-white/10 p-2.5 space-y-1.5 text-left text-[11px]">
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
                                    <span className="font-mono text-[#CBD4E6] shrink-0 tabular-nums">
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
                            <div className="rounded-xl bg-[#36D399]/12 border border-[#36D399]/35 px-3 py-1.5 text-xs text-[#7CECC2] font-semibold">
                              +{coopRewardBanner.xp} XP · +{coopRewardBanner.shards} Shards saved
                              {coopRewardBanner.leveledUp ? ` · Level ${coopRewardBanner.newLevel}!` : ''}
                            </div>
                          )}
                          {roomState.phase === 'result' && (
                            <p className="text-[11px] text-[#94A1BE]">Next round starting in a moment...</p>
                          )}
                        </div>
                        {(roomState.phase === 'victory' || roomState.phase === 'gameover') && yourSlot === 'host' && (
                          <div className="shrink-0 pt-2 border-t border-white/10 flex items-center justify-center gap-2">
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

              {/* Reserve Bench (10 Slots — Exact Crown Hex Style) */}
              <div className="panel-surface rounded-xl px-2 py-1 shrink-0">
                <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5 mb-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-medium text-[#A8B1C2]">
                      Bench ({BENCH_SIZE}) <span className="hidden sm:inline text-[#7D869B]">· Double-click to deploy</span>
                    </span>
                    {isPrep && (
                      <button
                        type="button"
                        onClick={sortBench}
                        className="px-1.5 py-0.5 rounded bg-[#141820] hover:bg-[#202736] border border-white/10 text-[10px] text-[#D6D9E2] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowUpDown size={10} />
                        Sort
                      </button>
                    )}
                  </div>

                  {selectedUnit && isPrep && (
                    <div className="flex items-center gap-2 flex-wrap">
                      {selectedUnit.boardPos === null && (
                        <button
                          type="button"
                          onClick={() => quickDeployBenchUnit(selectedUnit.uid)}
                          className="text-[10px] text-[#52E5B0] hover:text-[#7CECC2] font-semibold cursor-pointer"
                        >
                          Deploy
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => sellUnit(selectedUnit.uid)}
                        className="text-[10px] text-[#E07A7A] hover:text-[#F5A0A0] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 size={11} />
                        Sell (+{getSellValueLocal(selectedUnit)}g)
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-5 sm:grid-cols-10 gap-1">
                  {bench.map((uid, slot) => {
                    const unit = uid ? units.find((u) => u.uid === uid) : null;
                    const def = unit ? CHAMP_BY_ID[unit.defId] : null;
                    const isSel = Boolean(unit && unit.uid === selectedUid);
                    return (
                      <button
                        key={slot}
                        type="button"
                        draggable={!!unit && isPrep}
                        onDragStart={() => {
                          if (unit) {
                            dragUnitRef.current = unit.uid;
                            setSelectedUid(unit.uid);
                            setInspectDefId(unit.defId);
                          }
                        }}
                        onDragOver={(e) => {
                          if (isPrep) e.preventDefault();
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (!isPrep) return;
                          if (dragBagIdxRef.current !== null && unit) {
                            equipBagItemToUnit(dragBagIdxRef.current, unit.uid);
                            setSelectedUid(unit.uid);
                            setInspectDefId(unit.defId);
                            dragBagIdxRef.current = null;
                            return;
                          }
                          if (dragUnitRef.current) {
                            moveUnitToBenchSlot(dragUnitRef.current, slot);
                            dragUnitRef.current = null;
                          }
                        }}
                        onClick={() => handleBenchClick(slot)}
                        onDoubleClick={() => {
                          if (isPrep && unit) quickDeployBenchUnit(unit.uid);
                        }}
                        className={`relative h-10 rounded-lg border flex flex-col items-center justify-center p-0.5 transition-all cursor-pointer ${
                          isSel ? 'bg-[#E7B04B]/20 border-[#E7B04B]' : 'bg-[#141820] border-[#2C3545] hover:border-[#4A5670]'
                        }`}
                        title={
                          def ? `${def.name} ★${unit?.star} (Double-click to deploy)` : `Bench Slot ${slot + 1}`
                        }
                      >
                        {unit && def ? (
                          <CrownHexLoadoutTooltip
                            defId={unit.defId}
                            star={unit.star}
                            items={unit.items}
                            itemStars={unit.itemStars}
                            teamLabel="Ally"
                            className="w-full h-full flex flex-col items-center justify-center"
                          >
                            {isPrep && readyAscendIds.has(unit.uid) && (
                              <span className="absolute top-0.5 right-0.5 text-[7px] font-mono font-bold text-[#7CECC2]">
                                ▲
                              </span>
                            )}
                            <span className="text-[8px] font-mono leading-none" style={{ color: STAR_COLORS[unit.star] }}>
                              {getStarLabel(unit.star)}
                            </span>
                            <UnitEmblem id={unit.defId} accent={def.accent} size={20} />
                            {unit.items.length > 0 && (
                              <div className="flex items-center gap-0.5">
                                {unit.items.slice(0, 3).map((it, i) => (
                                  <ItemIcon key={i} id={it} size={8} color={ITEMS[it]?.color ?? '#F5B742'} />
                                ))}
                              </div>
                            )}
                          </CrownHexLoadoutTooltip>
                        ) : (
                          <span className="text-[10px] text-[#3A4357] font-mono">{slot + 1}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* RIGHT COLUMN: Team / Partner Scout / Damage / Feed + Crown Hex Champion Inspector */}
            <aside className="lg:col-span-2 lg:h-full lg:min-h-0 min-w-0 flex flex-col gap-1.5 order-3">
              <div className="panel-surface rounded-xl p-2 lg:flex-1 lg:min-h-0 min-w-0 flex flex-col gap-1.5">
                <div className="grid grid-cols-4 gap-0.5 p-1 bg-[#141820] rounded-lg shrink-0">
                  {(
                    [
                      { id: 'team', label: 'Team' },
                      { id: 'partner', label: 'Ally' },
                      { id: 'damage', label: 'Dmg' },
                      { id: 'feed', label: 'Feed' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setRightTab(tab.id);
                      }}
                      className={`py-1.5 text-[10px] font-semibold rounded-md transition-colors cursor-pointer ${
                        rightTab === tab.id
                          ? 'bg-[#252D3F] text-[#E7B04B]'
                          : 'text-[#8C96AC] hover:text-[#F5F1E8]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {rightTab === 'team' && (
                  <div className="space-y-2 flex-1 min-h-0 overflow-y-auto pr-0.5 text-[11px]">
                    {/* Host Card */}
                    <div className="p-2 rounded-lg bg-[#141821] border border-[#F5B742]/35 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#F5B742] truncate">
                          {roomState.host.name} {yourSlot === 'host' ? '(You)' : ''}
                        </span>
                        <span className="font-mono text-[10px] text-[#CBD4E6]">
                          Lv.{roomState.host.level}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-[#94A1BE]">
                        <span>{roomState.host.boardUnits.length} deployed</span>
                        <span className={roomState.host.ready ? 'text-[#7CECC2] font-semibold' : ''}>
                          {roomState.host.ready ? 'Ready' : 'Prepping'}
                        </span>
                      </div>
                    </div>

                    {/* Partner Card */}
                    <div className="p-2 rounded-lg bg-[#141821] border border-[#7CE8FF]/35 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#7CE8FF] truncate">
                          {roomState.guest?.name ?? 'Waiting...'} {yourSlot === 'guest' ? '(You)' : ''}
                        </span>
                        <span className="font-mono text-[10px] text-[#CBD4E6]">
                          Lv.{roomState.guest?.level ?? 1}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-[#94A1BE]">
                        <span>{roomState.guest?.boardUnits.length ?? 0} deployed</span>
                        <span className={roomState.guest?.ready ? 'text-[#7CECC2] font-semibold' : ''}>
                          {roomState.guest?.ready ? 'Ready' : 'Prepping'}
                        </span>
                      </div>
                    </div>

                    {/* Co-op Actions */}
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={handleSendGold}
                        disabled={!partner || partner.isAiPartner || gold < 5}
                        className="py-1.5 px-2 rounded-lg bg-[#F5B742]/14 hover:bg-[#F5B742]/24 border border-[#F5B742]/40 text-[10.5px] font-semibold text-[#F5B742] inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <Coins size={11} />
                        Send 5g
                      </button>
                      <button
                        type="button"
                        onClick={() => send({ type: 'team:gift_heal', amount: 8 })}
                        className="py-1.5 px-2 rounded-lg bg-[#36D399]/14 hover:bg-[#36D399]/24 border border-[#36D399]/40 text-[10.5px] font-semibold text-[#7CECC2] inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Heart size={11} />
                        Mend +8
                      </button>
                    </div>

                    {/* Quick Co-op Pings */}
                    <div className="space-y-1 pt-1 border-t border-white/8">
                      <div className="text-[10px] text-[#9BA8C7]">Quick Co-op Pings</div>
                      <div className="flex flex-wrap gap-1">
                        {QUICK_PINGS.map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => send({ type: 'team:ping', text: p })}
                            className="px-2 py-0.5 rounded bg-[#161C2E] hover:bg-[#222B45] border border-white/10 text-[10px] text-[#CBD4E6] cursor-pointer"
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {rightTab === 'partner' && (
                  <div className="space-y-2 flex-1 min-h-0 overflow-y-auto pr-0.5 text-[11px]">
                    <div className="flex items-center justify-between text-[10px] font-semibold text-[#7CE8FF]">
                      <span className="inline-flex items-center gap-1 truncate">
                        <Eye size={11} />
                        {partner?.name ?? 'Partner'}&apos;s Board
                      </span>
                      <span className="font-mono text-[#9BA8C7]">
                        {partner?.boardUnits.length ?? 0} units
                      </span>
                    </div>

                    {/* Mini 6x3 Ally Formation Map */}
                    <div className="grid grid-cols-6 gap-1 p-1.5 rounded bg-[#080B14] border border-white/8">
                      {Array.from({ length: 18 }).map((_, idx) => {
                        const r = Math.floor(idx / 6) + 3;
                        const c = idx % 6;
                        const pu = (partner?.boardUnits ?? []).find(
                          (u) => u.boardPos?.row === r && u.boardPos?.col === c
                        );
                        const pd = pu ? CHAMP_BY_ID[pu.defId] : null;
                        return (
                          <div
                            key={idx}
                            className={`h-6 rounded border flex items-center justify-center ${
                              pu ? 'bg-[#122638] border-[#7CE8FF]/55' : 'bg-[#111524]/60 border-white/5'
                            }`}
                            title={pd ? `${pd.name} ★${pu!.star}` : undefined}
                          >
                            {pu && pd && <UnitEmblem id={pu.defId} accent={pd.accent} size={16} />}
                          </div>
                        );
                      })}
                    </div>

                    <div className="space-y-1">
                      {(partner?.boardUnits ?? []).map((pu) => {
                        const pd = CHAMP_BY_ID[pu.defId];
                        return (
                          <button
                            key={pu.uid}
                            type="button"
                            onClick={() => setInspectDefId(pu.defId)}
                            className="w-full p-1.5 rounded-lg bg-[#141821] hover:bg-[#1D2436] border border-white/8 flex items-center justify-between gap-2 text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <UnitEmblem id={pu.defId} accent={pd?.accent ?? '#7CE8FF'} size={18} />
                              <span className="text-[10px] font-semibold text-[#ECE8DF] truncate">
                                {pd?.name ?? pu.defId}{' '}
                                <span style={{ color: STAR_COLORS[pu.star] }}>{getStarLabel(pu.star)}</span>
                              </span>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              {pu.items.slice(0, 3).map((it, i) => (
                                <ItemIcon key={i} id={it} size={10} color={ITEMS[it]?.color ?? '#F5B742'} />
                              ))}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {rightTab === 'damage' && (
                  <div className="space-y-2 flex-1 min-h-0 overflow-y-auto pr-1">
                    {!combatSnap ? (
                      <div className="text-xs text-[#7D869B] py-6 text-center">
                        Start combat to inspect live damage &amp; healing.
                      </div>
                    ) : (
                      (() => {
                        const sorted = [...combatSnap.units].sort((a, b) => b.damageDealt - a.damageDealt);
                        const maxDmg = Math.max(1, sorted[0]?.damageDealt ?? 1);
                        return sorted.map((u) => (
                          <button
                            key={u.uid}
                            type="button"
                            onClick={() => {
                              sfx.click();
                              setBreakdownUnit({
                                uid: u.uid,
                                defId: u.defId,
                                name: u.name,
                                team: u.team,
                                star: u.star,
                                damageDealt: u.damageDealt,
                                damageTaken: u.damageTaken,
                                healingDone: u.healingDone,
                                shieldsGranted: u.shieldsGranted,
                                kills: u.kills,
                                evades: u.evades,
                                casts: u.casts,
                                alive: u.alive,
                                items: u.items,
                                itemStars: u.itemStars,
                              });
                            }}
                            className="w-full text-left space-y-1 p-1 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-[#ECE8DF] truncate">
                                {u.name}{' '}
                                <span style={{ color: STAR_COLORS[u.star] }}>{getStarLabel(u.star)}</span>
                              </span>
                              <span className="font-mono tabular-nums text-[#C5CAD4]">
                                {u.damageDealt}
                                {u.healingDone + u.shieldsGranted > 0 && (
                                  <span className="text-[#52D9A2] ml-1">+{u.healingDone + u.shieldsGranted}</span>
                                )}
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-[#11141B] rounded-full overflow-hidden">
                              <div
                                className="h-full transition-all duration-150"
                                style={{
                                  width: `${(u.damageDealt / maxDmg) * 100}%`,
                                  backgroundColor: u.team === 'a' ? '#34A87F' : '#D95353',
                                }}
                              />
                            </div>
                          </button>
                        ));
                      })()
                    )}
                  </div>
                )}

                {rightTab === 'feed' && (
                  <div className="space-y-1.5 flex-1 min-h-0 overflow-y-auto pr-1 text-[11px]">
                    {roomState.feed.length === 0 ? (
                      <div className="text-xs text-[#7D869B] py-6 text-center">No activity yet.</div>
                    ) : (
                      [...roomState.feed].reverse().map((entry) => (
                        <div
                          key={entry.id}
                          className="p-1.5 rounded-md bg-[#0B0E1A]/60 border-l-2 border-[#7CE8FF]/55 text-[#CBD4E6] leading-snug"
                        >
                          <span className="font-semibold text-[#F5B742]">{entry.name}:</span> {entry.text}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* CHAMPION INSPECTOR CARD (Exact Crown Hex Hero Leveling + Relic/Gear Tempering) */}
              {inspectedChamp && (() => {
                const matchingUnit =
                  selectedUnit?.defId === inspectedChamp.id ? selectedUnit : null;
                const currentStats = matchingUnit
                  ? previewUnitStatsWithItems(
                      matchingUnit.defId,
                      matchingUnit.star,
                      matchingUnit.items,
                      matchingUnit.itemStars
                    )
                  : null;
                const nextStats =
                  matchingUnit && heldBagItemId
                    ? previewUnitStatsWithItems(
                        matchingUnit.defId,
                        matchingUnit.star,
                        [...matchingUnit.items.slice(0, MAX_UNIT_ITEMS - 1), heldBagItemId],
                        [...getUnitItemStars(matchingUnit).slice(0, MAX_UNIT_ITEMS - 1), heldBagItemStar]
                      )
                    : null;
                const roleMeta = getRoleShortTag(getChampionRole(inspectedChamp.id));
                const matchingDup = matchingUnit ? findAscendDuplicate(units, matchingUnit) : null;
                const ascendCost = matchingUnit
                  ? getUnitAscendCost(inspectedChamp.cost, matchingUnit.star, Boolean(matchingDup))
                  : 0;
                return (
                  <div className="panel-surface rounded-xl px-3 py-2 space-y-1.5 text-[11px] shrink-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <UnitEmblem
                          id={inspectedChamp.id}
                          accent={inspectedChamp.accent}
                          size={28}
                          className="shrink-0 mt-0.5"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-[#F5F1E8] truncate">{inspectedChamp.name}</span>
                            {matchingUnit && (
                              <span
                                className="font-mono text-[10px] font-bold"
                                style={{ color: STAR_COLORS[matchingUnit.star] }}
                              >
                                ★{matchingUnit.star}
                              </span>
                            )}
                            <span className="text-[10px] font-medium" style={{ color: roleMeta.color }}>
                              {roleMeta.label}
                            </span>
                          </div>
                          <div className="text-[#A8B1C2] leading-snug line-clamp-2 text-[10px]">
                            <span className="text-[#E7B04B] font-medium">{inspectedChamp.abilityName}:</span>{' '}
                            {inspectedChamp.abilityDesc}
                          </div>
                          <div className="text-[10px] font-mono text-[#A8B1C2] mt-0.5 flex items-center gap-2.5 tabular-nums">
                            <span>HP {currentStats?.hp ?? inspectedChamp.maxHp}</span>
                            <span>ATK {currentStats?.ad ?? inspectedChamp.ad}</span>
                            <span>Rng {inspectedChamp.range}</span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedUid(null);
                          setInspectDefId(null);
                        }}
                        className="text-[#7D869B] hover:text-[#F5F1E8] p-0.5 cursor-pointer shrink-0"
                        aria-label="Close inspector"
                      >
                        <X size={13} />
                      </button>
                    </div>

                    {/* Prominent Hero Level-Up / Ascend Button */}
                    {isPrep && matchingUnit && matchingUnit.star < MAX_UNIT_STAR && (
                      <button
                        type="button"
                        onClick={() => ascendUnit(matchingUnit.uid)}
                        title={`Ascend ${inspectedChamp.name} to ★${matchingUnit.star + 1}${
                          matchingDup ? ' (50% discount from duplicate owned!)' : ''
                        }`}
                        className="w-full py-1 px-2 rounded-lg bg-[#E7B04B]/20 hover:bg-[#E7B04B]/32 border border-[#E7B04B]/60 text-[10.5px] font-mono font-bold text-[#FFE08A] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ArrowUpCircle size={12} />
                        Ascend ★{matchingUnit.star + 1} ({ascendCost}g){matchingDup ? ' · 50% OFF' : ''}
                      </button>
                    )}

                    {/* Equipped Gear & Relics (up to 8 slots, Temper ★1-★5 & Unequip) */}
                    {matchingUnit && (
                      <div className="pt-1 border-t border-white/8 space-y-1">
                        <div className="flex items-center justify-between text-[9px] text-[#9BA8C7] font-mono">
                          <span>Gear &amp; Relics ({matchingUnit.items.length}/{MAX_UNIT_ITEMS})</span>
                          {isPrep && matchingUnit.items.length > 0 && <span>↑ Temper · × Bag</span>}
                        </div>
                        {matchingUnit.items.length === 0 ? (
                          <div className="text-[10px] text-[#7D869B]">
                            Click any item in Match Bag, then click this hero to equip.
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {matchingUnit.items.map((itId, eqIdx) => {
                              const it = ITEMS[itId];
                              const iStar = getUnitItemStars(matchingUnit)[eqIdx] ?? 1;
                              const upCost = getItemUpgradeCost(iStar);
                              return (
                                <div
                                  key={`${itId}_${eqIdx}`}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0D1324] border border-white/12 text-[9px]"
                                >
                                  <ItemIcon id={itId} size={10} color={it?.color ?? '#F5B742'} />
                                  <span className="text-[#ECE8DF] max-w-[68px] truncate">
                                    {it?.name.split(' ')[0]}
                                  </span>
                                  <span
                                    className="font-mono font-bold"
                                    style={{ color: STAR_COLORS[iStar] ?? '#7CE8FF' }}
                                  >
                                    ★{iStar}
                                  </span>
                                  {isPrep && iStar < MAX_ITEM_STAR && (
                                    <button
                                      type="button"
                                      onClick={() => temperEquippedItem(matchingUnit.uid, eqIdx)}
                                      title={`Temper ${it?.name} to ★${iStar + 1} (${upCost}g)`}
                                      className="px-1 rounded bg-[#7CE8FF]/15 hover:bg-[#7CE8FF]/30 text-[#7CE8FF] font-mono font-bold cursor-pointer"
                                    >
                                      ↑{upCost}g
                                    </button>
                                  )}
                                  {isPrep && (
                                    <button
                                      type="button"
                                      onClick={() => unequipItem(matchingUnit.uid, eqIdx)}
                                      title={`Unequip ${it?.name} back to Match Bag`}
                                      className="text-[#9BA8C7] hover:text-[#FFA8A4] cursor-pointer px-0.5"
                                    >
                                      ×
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Stat Preview Delta when holding a Bag item */}
                    {currentStats && nextStats && heldBagItemId && (
                      <div className="rounded-lg bg-[#141820] border border-[#E7B04B]/35 px-2 py-1 text-[10px] font-mono space-y-0.5">
                        <div className="text-[#E7B04B] truncate">
                          If equipped: {ITEMS[heldBagItemId]?.name} ★{heldBagItemStar}
                        </div>
                        <div className="flex flex-wrap gap-x-2 text-[#52E5B0] tabular-nums">
                          {nextStats.hp > currentStats.hp && <span>+{nextStats.hp - currentStats.hp} HP</span>}
                          {nextStats.ad > currentStats.ad && <span>+{nextStats.ad - currentStats.ad} AD</span>}
                          {nextStats.armor > currentStats.armor && <span>+{nextStats.armor - currentStats.armor} Arm</span>}
                          {nextStats.as > currentStats.as && <span>+{(nextStats.as - currentStats.as).toFixed(2)} AS</span>}
                          {nextStats.spPct > currentStats.spPct && <span>+{nextStats.spPct - currentStats.spPct}% SP</span>}
                          {nextStats.critPct > currentStats.critPct && <span>+{nextStats.critPct - currentStats.critPct}% Crit</span>}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </aside>
          </div>

          {/* BOTTOM SHOP TRAY (Exact Crown Hex Structure + Ready Button) */}
          <div className="relative z-10 panel-surface rounded-xl p-1.5 sm:p-2 shrink-0 flex flex-col lg:flex-row gap-2 items-stretch">
            {/* Level / XP / Odds / Economy Controls */}
            <div className="lg:w-64 shrink-0 flex flex-col justify-between gap-1 bg-[#141820] border border-[#2C3545] rounded-xl p-2">
              <div>
                <div className="flex items-center justify-between text-xs mb-0.5">
                  <span className="font-semibold text-[#F5F1E8]">Level {level}</span>
                  <span className="font-mono text-[10px] text-[#A8B1C2] tabular-nums">
                    {level >= MAX_COMMANDER_LEVEL ? 'MAX (18)' : `${xp}/${xpNeeded} XP`}
                  </span>
                </div>
                <div className="w-full h-1 bg-[#0C0F14] rounded-full overflow-hidden mb-1">
                  <div
                    className="h-full bg-[#5B94DC] transition-all duration-200"
                    style={{ width: `${level >= MAX_COMMANDER_LEVEL ? 100 : (xp / xpNeeded) * 100}%` }}
                  />
                </div>
                <div
                  className="flex items-center justify-between text-[9px] font-mono text-[#A8B1C2] tabular-nums"
                  title="Shop roll odds by champion cost"
                >
                  <span className="text-[#C7CDD9]">1g:{shopOdds[0]}%</span>
                  <span className="text-[#5CC492]">2g:{shopOdds[1]}%</span>
                  <span className="text-[#72A7EC]">3g:{shopOdds[2]}%</span>
                  <span className="text-[#E7B04B]">4g:{shopOdds[3]}%</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={handleBuyXp}
                  disabled={!isPrep}
                  className="py-1 px-1 rounded-lg bg-[#1E2532] hover:bg-[#273040] disabled:opacity-40 border border-[#343E4F] text-[10px] font-medium text-[#F5F1E8] cursor-pointer"
                  title="Buy +7 Commander XP (+1 team board slot on level-up)"
                >
                  +7 XP (4g)
                </button>
                <button
                  type="button"
                  onClick={handleReroll}
                  disabled={!isPrep}
                  className="py-1 px-1 rounded-lg bg-[#E7B04B]/15 hover:bg-[#E7B04B]/25 disabled:opacity-40 border border-[#E7B04B]/45 text-[10px] font-semibold text-[#F6CA70] inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <RefreshCw size={10} />
                  {freeRerolls > 0 ? `Free (${freeRerolls})` : '2g'}
                </button>
                <button
                  type="button"
                  onClick={() => setShopLocked((l) => !l)}
                  disabled={!isPrep}
                  className={`py-1 px-1 rounded-lg border text-[10px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer ${
                    shopLocked
                      ? 'bg-[#5B94DC]/20 border-[#5B94DC] text-[#A8CBFA]'
                      : 'bg-[#1E2532] border-[#343E4F] text-[#F5F1E8] hover:bg-[#273040]'
                  }`}
                >
                  {shopLocked ? <Lock size={10} /> : <Unlock size={10} />}
                  {shopLocked ? 'Locked' : 'Lock'}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={handleBuyTeamHp}
                  disabled={!isPrep}
                  className="py-1 px-1 rounded-lg bg-[#1A332B] hover:bg-[#224439] disabled:opacity-40 border border-[#36D399]/45 text-[9.5px] font-semibold text-[#7CECC2] inline-flex items-center justify-center gap-0.5 cursor-pointer whitespace-nowrap"
                >
                  <Heart size={9} />
                  +15 HP ({fortifyCost}g)
                </button>
                <button
                  type="button"
                  onClick={() => bestAscend && ascendUnit(bestAscend.unit.uid)}
                  disabled={!isPrep || !bestAscend}
                  className={`py-1 px-1 rounded-lg border text-[9.5px] font-semibold inline-flex items-center justify-center gap-0.5 whitespace-nowrap ${
                    bestAscend
                      ? 'bg-[#E7B04B]/22 hover:bg-[#E7B04B]/35 border-[#E7B04B]/70 text-[#FFE8A3] cursor-pointer'
                      : 'bg-[#1C222D] border-white/10 text-[#7D869B] opacity-50 cursor-not-allowed'
                  }`}
                  title={
                    bestAscend
                      ? `Quick Ascend ${bestAscend.def?.name ?? 'Hero'} to ★${bestAscend.unit.star + 1} for ${bestAscend.cost}g`
                      : 'Click any hero to ascend ★2–★5 in the Inspector'
                  }
                >
                  <Sparkles size={9} />
                  {bestAscend ? `★${bestAscend.unit.star + 1} (${bestAscend.cost}g)` : 'Ascend'}
                </button>
                <button
                  type="button"
                  onClick={autoPlaceFormation}
                  disabled={!isPrep}
                  className="py-1 px-1 rounded-lg bg-[#1C222D] hover:bg-[#252D3B] disabled:opacity-40 border border-white/12 text-[9.5px] font-medium text-[#D6D9E2] cursor-pointer whitespace-nowrap"
                >
                  Auto-Place
                </button>
              </div>
            </div>

            {/* 5 Shop Cards (Exact Crown Hex Pair / ★2! / 50%↑ Cues) */}
            <div className="flex-1 min-w-0 grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {shop.map((defId, idx) => {
                if (!defId) {
                  return (
                    <div
                      key={idx}
                      className="rounded-xl border border-dashed border-white/10 bg-[#101318]/45 flex items-center justify-center text-xs text-[#6B768C] min-h-[76px]"
                    >
                      Sold
                    </div>
                  );
                }
                const def = CHAMP_BY_ID[defId];
                if (!def) return null;
                const ownedCount = units.filter((u) => u.defId === defId && u.star === 1).length;
                const hasAscendTarget = units.some(
                  (u) => u.defId === defId && u.star >= 2 && u.star < MAX_UNIT_STAR
                );
                const canAfford = gold >= def.cost;
                const roleKey = getChampionRole(def.id);
                const roleMeta = getRoleShortTag(roleKey);
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!isPrep}
                    onClick={() => handleBuyShop(idx)}
                    onMouseEnter={() => setInspectDefId(defId)}
                    className={`relative rounded-xl p-1.5 text-left transition-all flex flex-col justify-between min-h-[76px] min-w-0 cursor-pointer disabled:opacity-55 ${
                      ownedCount >= 2
                        ? 'card-gilded pair-highlight -translate-y-0.5'
                        : ownedCount === 1
                        ? 'card-surface border-[#36D399]/60 shadow-[0_0_16px_rgba(54,211,153,0.16)]'
                        : hasAscendTarget
                        ? 'card-surface border-[#7CE8FF]/55 shadow-[0_0_14px_rgba(124,232,255,0.14)]'
                        : canAfford
                        ? 'card-surface'
                        : 'card-surface opacity-60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <UnitEmblem id={def.id} accent={def.accent} size={30} />
                      <div className="flex flex-col items-end leading-tight">
                        <span
                          className="font-mono text-xs font-semibold tabular-nums"
                          style={{ color: COST_COLOR[def.cost] }}
                        >
                          {def.cost}g
                        </span>
                        <span className="text-[9px] font-medium" style={{ color: roleMeta.color }}>
                          {roleKey}
                        </span>
                      </div>
                    </div>

                    <div className="mt-1">
                      <div className="text-xs font-semibold text-[#F5F1E8] truncate flex items-center justify-between gap-1">
                        <span className="truncate">{def.name}</span>
                        {ownedCount >= 2 ? (
                          <span className="text-[10px] font-mono text-[#E7B04B] shrink-0">★2!</span>
                        ) : ownedCount === 1 ? (
                          <span className="text-[10px] font-mono text-[#68D3A8] shrink-0">Pair</span>
                        ) : hasAscendTarget ? (
                          <span className="text-[9px] font-mono text-[#7CE8FF] shrink-0">50%↑</span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-[#A8B1C2] mt-0.5">
                        {def.traits.map((t) => (
                          <span key={t} className="inline-flex items-center gap-1 truncate">
                            <TraitIcon id={t} size={10} color={TRAITS[t].color} />
                            {TRAITS[t].name}
                          </span>
                        ))}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Lock In / Ready Button */}
            <button
              type="button"
              disabled={!isPrep}
              onClick={() => send({ type: 'prep:ready', ready: !(me?.ready ?? false) })}
              className={`lg:w-40 shrink-0 rounded-xl font-bold text-sm flex flex-col items-center justify-center gap-1 px-3 py-2.5 border transition-all cursor-pointer disabled:opacity-45 ${
                me?.ready
                  ? 'bg-[#36D399]/20 border-[#36D399] text-[#7CECC2]'
                  : 'retro-cta border-transparent'
              }`}
            >
              {me?.ready ? <Check size={17} /> : <Swords size={17} />}
              <span>{isCombat ? 'Fighting...' : me?.ready ? 'Ready!' : 'Lock In'}</span>
              {isPrep && (
                <span className="text-[10px] font-normal opacity-85 text-center leading-tight">
                  {partner?.ready ? 'Starts now!' : `Waiting on ${partner?.name?.split(' ')[0] ?? 'friend'}`}
                </span>
              )}
            </button>
          </div>
        </>
      )}

      {/* Boon Choice Modal */}
      {boonChoices && (
        <div className="fixed inset-0 z-50 overlay-scrim flex items-center justify-center p-4">
          <div className="modal-frame rounded-2xl p-6 max-w-2xl w-full space-y-4">
            <div className="text-center">
              <h3 className="font-display text-2xl font-bold text-[#F2EEE4]">Choose a Team Boon</h3>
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

      {/* Combat Breakdown Modal */}
      {breakdownUnit && (
        <CombatBreakdownModal
          unit={breakdownUnit}
          teamTotalDamage={breakdownUnit.team === 'a' ? combatAllyDmgTotal : combatEnemyDmgTotal}
          onClose={() => setBreakdownUnit(null)}
        />
      )}

      {/* Quick Co-op Guide Popover */}
      {showHelpModal && (
        <div
          className="fixed inset-0 z-50 overlay-scrim flex items-center justify-center p-4"
          onClick={() => setShowHelpModal(false)}
        >
          <div
            className="modal-frame rounded-2xl p-6 max-w-lg w-full space-y-4 anim-toast-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-[#F2EEE4]">
                2v2 Co-op Quick Guide
              </h3>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="p-1.5 rounded-lg bg-[#141A2E] border border-white/10 text-[#9BA8C7] hover:text-[#F2EEE4] cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <div className="space-y-3 text-xs text-[#CBD4E6] leading-relaxed">
              <div className="p-3 rounded-xl bg-[#141A2E]/75 border border-white/10">
                <div className="font-semibold text-[#F5B742] mb-1">1. Leveling Up Heroes (★1 → ★5)</div>
                <p>
                  Buy 3 copies of the same hero to auto-merge them, OR click any hero on your board/bench and use the gold <strong>Ascend ★N+1</strong> button in the Inspector (right) or Shop (bottom). Duplicates you own give a 50% discount.
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#141A2E]/75 border border-white/10">
                <div className="font-semibold text-[#7CE8FF] mb-1">2. Equipping Relics &amp; Forging Gear</div>
                <p>
                  Click or drag any item from your <strong>Match Bag</strong> (left) onto any hero. Combine 2 Base Parts into a Forged Weapon, or 2 Forged Weapons into a <strong>Mythic Relic</strong>. Use <strong>Temper ↑</strong> inside the Inspector to upgrade gear up to ★5!
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#141A2E]/75 border border-white/10">
                <div className="font-semibold text-[#7CECC2] mb-1">3. Simplified 6×6 Prep &amp; Cloud Saves</div>
                <p>
                  Prep runs on your own familiar <strong>6×6</strong> Crown Hex board and expands to <strong>12×6</strong> when battle begins. Your room autosaves every round — leave anytime and resume together from <strong>Saved Matches → 2v2 Co-op</strong> or <strong>Play With a Friend</strong>.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowHelpModal(false)}
              className="w-full py-2.5 rounded-xl retro-cta text-xs font-semibold cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
