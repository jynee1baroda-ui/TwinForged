import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowUpDown,
  ChevronRight,
  Coins,
  Compass,
  Eye,
  FastForward,
  Flame,
  FlaskConical,
  FolderOpen,
  Hammer,
  Heart,
  HelpCircle,
  Lock,
  Medal,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Undo2,
  Unlock,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import {
  BattleArmoryPanel,
  PostMatchBreakdown,
  TacticalAnalyzerPanel,
} from '../../components/AutobattlerPanels';
import { BattleRecapCard } from '../../components/BattleRecapCard';
import {
  CombatBreakdownModal,
  CombatUnitBreakdownData,
} from '../../components/CombatBreakdownPanel';
import { CoopModal } from '../../components/CoopModal';
import { FirstMatchCoach } from '../../components/FirstMatchCoach';
import { FormationLabModal, SavedFormationEntry } from '../../components/FormationLabModal';
import { QuickPlayGuide } from '../../components/QuickPlayGuide';
import { SaveLoadModal } from '../../components/SaveLoadModal';
import { BoonIcon, ItemIcon, TraitIcon, UnitEmblem } from '../../components/UnitArt';
import { BoonTooltip } from '../../components/BoonTooltip';
import { ItemTooltip } from '../../components/ItemTooltip';
import { TraitTooltip } from '../../components/TraitTooltip';
import { CrownHexLoadoutTooltip } from '../../components/UnitEquipmentTooltip';
import { BoardThemeBackdrop } from '../../components/BoardThemeBackdrop';
import { CosmeticPaletteButton } from '../../components/CosmeticSwitcherModal';
import { ChampionPedestal, VictoryStampBanner } from '../../components/VictoryStampBanner';
import { usePlayer } from '../../context/PlayerContext';
import { ASSETS } from '../../lib/assets';
import { sfx } from '../../lib/audio';
import { getBoardTheme } from '../../lib/cosmetics';
import {
  DailyChallengeInfo,
  isDailyChallengeCompleted,
  markDailyChallengeCompleted,
} from '../../lib/dailyChallenge';
import {
  RoundReplaySnapshot,
  analyzeCrownHexTeam,
  getArmoryItemCount,
  getChampionRole,
  getRoleShortTag,
  getSynergyBreakWarnings,
  saveMatchReplay,
  suggestOptimalFormation,
} from '../../lib/autobattlerQol';
import {
  AI_ARCHETYPES,
  AI_ARCHETYPE_BY_ID,
  AiArchetypeId,
  BEHAVIOR_PROFILES,
  evaluateBoardTactics,
  findEquippedItemConflicts,
  generateArchetypeArmy,
  getEquipmentSetInteraction,
  getRivalArchetype,
  getUnitBehaviorProfile,
  getUnitMasteryInfo,
  getUnitStrategicInsight,
  previewUnitStatsWithItems,
} from '../../lib/packageSystems';
import {
  decodeCrownHexSquad,
  encodeCrownHexSquad,
} from '../../lib/coop';
import {
  CrownHexSaveData,
  SaveSlotEntry,
  archiveAutosaveIfDifferent,
  generateRunId,
  saveMatchRecord,
  writeAutosave,
} from '../../lib/storage';
import { calculatePlayerDamage, initCombat, stepCombat } from './combat';
import {
  AUGMENTS,
  BENCH_SIZE,
  BOARD_SIZE,
  BOSS_SIEGE_NAMES,
  CHAMP_BY_ID,
  COMPONENT_ITEMS,
  CRAFTED_ITEMS,
  ITEMS,
  MAX_BOARD_SLOTS,
  MAX_COMMANDER_LEVEL,
  MAX_ITEM_STAR,
  MAX_UNIT_ITEMS,
  MAX_UNIT_STAR,
  RELIC_ITEMS,
  RIVAL_NAMES,
  SHOP_ODDS,
  TRAITS,
  XP_TO_NEXT_LEVEL,
  findRecipeResult,
  generateAiArmy,
  getActiveTraitCounts,
  getBossSiegeWave,
  getHpFortifyCost,
  getItemStarMultiplier,
  getItemUpgradeCost,
  getLadderTierInfo,
  getPvEWave,
  getSellValue,
  getTraitTierIndex,
  getUnitAscendCost,
  isPvERound,
  rollShop,
} from './data';
import {
  AugmentDef,
  CombatSnapshot,
  CommanderState,
  ItemId,
  OwnedUnit,
  RoundSummary,
  StarRank,
  TraitId,
} from './types';

import { CloudCoopRoomSummary } from '../../lib/coopPersistence';

interface CrownHexGameProps {
  onBackToLobby: () => void;
  autoStartMode?: 'solo' | 'versus' | 'siege' | 'ladder' | null;
  autoCoopAlly?: boolean;
  dailyChallenge?: DailyChallengeInfo | null;
  onlineDuelChallenge?: { roomCode: string; opponentName: string } | null;
  initialSave?: CrownHexSaveData | null;
  onLoadAnySave?: (entry: SaveSlotEntry) => void;
  onResumeCoopRoom?: (room: CloudCoopRoomSummary) => void;
  onOpenWorkshop?: () => void;
}

type Phase =
  | 'SETUP'
  | 'HANDOFF_P2'
  | 'AUGMENT'
  | 'PREP'
  | 'COMBAT'
  | 'ROUND_SUMMARY'
  | 'GAME_OVER';

let uidSeq = 0;
const nextUid = () => `u_${++uidSeq}_${Math.random().toString(36).slice(2, 6)}`;

const getStashItemStars = (cmd: CommanderState): number[] =>
  cmd.items.map((_, i) => cmd.itemStars?.[i] ?? 1);

const getUnitItemStars = (u: OwnedUnit): number[] =>
  u.items.map((_, i) => u.itemStars?.[i] ?? 1);

function createCommander(
  id: string,
  name: string,
  isPlayer: boolean,
  isPlayer2 = false,
  startingGold = 8,
  startingLevel = 2
): CommanderState {
  return {
    id,
    name,
    isPlayer,
    isPlayer2,
    hp: 100,
    maxHp: 100,
    hpUpgrades: 0,
    gold: startingGold,
    level: startingLevel,
    xp: 0,
    streak: 0,
    wins: 0,
    losses: 0,
    eliminated: false,
    units: [],
    bench: Array(BENCH_SIZE).fill(null),
    items: ['blade', 'mail'],
    itemStars: [1, 1],
    shop: rollShop(startingLevel),
    shopLocked: false,
    freeRerolls: 0,
    augments: [],
    bonusTeamSize: 0,
  };
}

function tryAutoMerge(units: OwnedUnit[], bench: (string | null)[]): {
  units: OwnedUnit[];
  bench: (string | null)[];
  mergedNames: string[];
} {
  let nextUnits = [...units];
  let nextBench = [...bench];
  const mergedNames: string[] = [];

  let didMerge = true;
  while (didMerge) {
    didMerge = false;
    const groups = new Map<string, OwnedUnit[]>();
    for (const u of nextUnits) {
      if (u.star >= MAX_UNIT_STAR) continue;
      const key = `${u.defId}_${u.star}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(u);
    }

    for (const [, group] of groups) {
      if (group.length >= 3) {
        // Prefer keeping a unit already on the board
        const sorted = [...group].sort((a, b) => {
          if (a.boardPos && !b.boardPos) return -1;
          if (!a.boardPos && b.boardPos) return 1;
          return 0;
        });
        const keep = sorted[0];
        const consumed = [sorted[1], sorted[2]];
        const combinedItems: ItemId[] = [...keep.items];
        const combinedStars: number[] = [...getUnitItemStars(keep)];
        for (const c of consumed) {
          const cStars = getUnitItemStars(c);
          c.items.forEach((it, idx) => {
            if (combinedItems.length < MAX_UNIT_ITEMS) {
              combinedItems.push(it);
              combinedStars.push(cStars[idx] ?? 1);
            }
          });
        }
        const upgradedStar = Math.min(MAX_UNIT_STAR, keep.star + 1) as StarRank;
        const consumedIds = new Set(consumed.map((c) => c.uid));

        nextUnits = nextUnits
          .filter((u) => !consumedIds.has(u.uid))
          .map((u) =>
            u.uid === keep.uid
              ? { ...u, star: upgradedStar, items: combinedItems, itemStars: combinedStars }
              : u
          );
        nextBench = nextBench.map((id) => (id && consumedIds.has(id) ? null : id));
        const def = CHAMP_BY_ID[keep.defId];
        mergedNames.push(`${def?.name ?? keep.defId} ★${upgradedStar}`);
        didMerge = true;
        break;
      }
    }
  }

  return { units: nextUnits, bench: nextBench, mergedNames };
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

function rollAssistedShop(cmd: CommanderState): { shop: string[]; dryRolls: number } {
  const star1Counts = new Map<string, number>();
  const boardUpgrades = new Set<string>();
  const allUpgrades = new Set<string>();

  for (const u of cmd.units) {
    if (u.star < MAX_UNIT_STAR) {
      allUpgrades.add(u.defId);
      if (u.boardPos) boardUpgrades.add(u.defId);
    }
    if (u.star === 1) {
      star1Counts.set(u.defId, (star1Counts.get(u.defId) ?? 0) + 1);
    }
  }

  const pairDefIds = Array.from(
    new Set([
      ...Array.from(star1Counts.entries())
        .filter(([, n]) => n >= 2)
        .map(([id]) => id),
      ...Array.from(boardUpgrades),
      ...Array.from(allUpgrades),
    ])
  );

  const boostDefIds = Array.from(
    new Set([
      ...Array.from(star1Counts.entries())
        .filter(([, n]) => n >= 1)
        .map(([id]) => id),
      ...Array.from(boardUpgrades),
    ])
  );

  const shop = rollShop(cmd.level, 5, {
    pairDefIds,
    boostDefIds,
    dryRolls: cmd.dryRolls ?? 0,
  });
  const hitUpgrade = shop.some((id) => allUpgrades.has(id));
  return { shop, dryRolls: hitUpgrade ? 0 : (cmd.dryRolls ?? 0) + 1 };
}

function addXpToCommander(cmd: CommanderState, amount: number): CommanderState {
  const startLevel = cmd.level;
  let { level, xp } = cmd;
  xp += amount;
  while (level < MAX_COMMANDER_LEVEL && xp >= (XP_TO_NEXT_LEVEL[level] ?? 999)) {
    xp -= XP_TO_NEXT_LEVEL[level];
    level += 1;
  }
  if (level >= MAX_COMMANDER_LEVEL) xp = 0;
  const levelsGained = Math.max(0, level - startLevel);
  // Modest HP + Max HP growth on each Commander level-up (+2 Max HP & +4 HP heal per level)
  const nextMaxHp = cmd.maxHp + levelsGained * 2;
  const levelHeal = levelsGained * 4;
  return {
    ...cmd,
    level,
    xp,
    maxHp: nextMaxHp,
    hp: levelHeal > 0 ? Math.min(nextMaxHp, cmd.hp + levelHeal) : cmd.hp,
  };
}

function pickRandomAugments(): AugmentDef[] {
  const pool = [...AUGMENTS];
  const chosen: AugmentDef[] = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    chosen.push(pool.splice(idx, 1)[0]);
  }
  return chosen;
}

const STAR_COLORS: Record<number, string> = {
  1: '#C5CAD4',
  2: '#7CB8F5',
  3: '#F0BC5A',
  4: '#C084FC',
  5: '#7CE8FF',
};

const COST_COLORS: Record<number, string> = {
  1: '#8D96A8',
  2: '#4AA87B',
  3: '#5B94DC',
  4: '#E5A93B',
};

interface UndoSnapshot {
  units: OwnedUnit[];
  bench: (string | null)[];
  items: ItemId[];
  itemStars: number[];
  armoryUsed?: ItemId;
}

type SavedFormationPreset = SavedFormationEntry;

const FORMATIONS_KEY = 'twinforge_formations_v1';

function loadSavedFormations(): SavedFormationPreset[] {
  try {
    const raw = localStorage.getItem(FORMATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
  } catch {
    return [];
  }
}

export const CrownHexGame: React.FC<CrownHexGameProps> = ({
  onBackToLobby,
  autoStartMode,
  autoCoopAlly = false,
  dailyChallenge = null,
  onlineDuelChallenge = null,
  initialSave,
  onLoadAnySave,
  onResumeCoopRoom,
}) => {
  const {
    preferences,
    updatePreferences,
    recordMatchOutcome,
    grantBonusShards,
    syncSaveSlot,
    consumeArmoryItem,
    refundArmoryItem,
    recordCombatMastery,
    completeLadderArchetype,
    incrementChallengeCounter,
    saveStrategyLoadout,
    toggleFavoriteUnitItem,
    recordFormationPerformance,
  } = usePlayer();
  const equippedCosmetics = preferences.qol.equippedCosmetics;
  const boardTheme = getBoardTheme(equippedCosmetics?.boardTheme);
  const [phase, setPhase] = useState<Phase>('SETUP');
  const [mode, setMode] = useState<'solo' | 'versus' | 'siege' | 'ladder'>(autoStartMode ?? 'solo');
  const [difficulty, setDifficulty] = useState<'standard' | 'turbo' | 'veteran' | 'practice'>('standard');
  const [coopAlly, setCoopAlly] = useState<boolean>(autoCoopAlly);
  const [showCoopModal, setShowCoopModal] = useState<boolean>(false);
  const [showQuickGuide, setShowQuickGuide] = useState<boolean>(false);
  const [shrineClaimed, setShrineClaimed] = useState<boolean>(false);
  const [usePrepTimer, setUsePrepTimer] = useState<boolean>(false);
  const [prepSeconds, setPrepSeconds] = useState<number>(35);
  const [saveModalMode, setSaveModalMode] = useState<'save' | 'load' | 'both' | null>(null);
  const [showNewGameConfirm, setShowNewGameConfirm] = useState<boolean>(false);

  const [round, setRound] = useState<number>(1);
  const [endlessMode, setEndlessMode] = useState<boolean>(false);

  useEffect(() => {
    if (phase === 'COMBAT') {
      sfx.setMusicScene(mode === 'siege' || round >= 8 ? 'boss' : 'combat');
    } else if (phase === 'PREP' || phase === 'AUGMENT' || phase === 'ROUND_SUMMARY' || phase === 'HANDOFF_P2') {
      sfx.setMusicScene('prep');
    } else {
      sfx.setMusicScene('hearth');
    }
  }, [phase, mode, round]);

  useEffect(() => () => {
    sfx.setMusicScene('hearth');
  }, []);
  const [activePlayerIdx, setActivePlayerIdx] = useState<0 | 1>(0);
  const [commanders, setCommanders] = useState<CommanderState[]>([]);
  const [currentOpponentId, setCurrentOpponentId] = useState<string>('pve');
  const [activeArchetypeId, setActiveArchetypeId] = useState<AiArchetypeId | null>(null);
  const [enemyPreview, setEnemyPreview] = useState<OwnedUnit[]>([]);

  const [selectedUnitUid, setSelectedUnitUid] = useState<string | null>(null);
  const [confirmSellUnitUid, setConfirmSellUnitUid] = useState<string | null>(null);
  const [selectedItemIdx, setSelectedItemIdx] = useState<number | null>(null);
  const [inspectUnitDefId, setInspectUnitDefId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [phaseBanner, setPhaseBanner] = useState<{
    title: string;
    subtitle: string;
    tone: 'combat' | 'prep' | 'merge' | 'relic';
  } | null>(null);
  const [forgeTab, setForgeTab] = useState<'stash' | 'armory'>('stash');
  const [stashSort, setStashSort] = useState<'default' | 'star' | 'rarity'>('default');
  const [stashForgeOnly, setStashForgeOnly] = useState<boolean>(false);
  const [rightTab, setRightTab] = useState<'standings' | 'scout' | 'coach' | 'damage' | 'log'>('standings');
  const [augmentChoices, setAugmentChoices] = useState<AugmentDef[]>([]);

  const [lockedUnitUids, setLockedUnitUids] = useState<Set<string>>(() => new Set());
  const [placementUndoStack, setPlacementUndoStack] = useState<UndoSnapshot[]>([]);
  const [previousFormation, setPreviousFormation] = useState<{ uid: string; row: number; col: number }[] | null>(null);
  const [savedFormations, setSavedFormations] = useState<SavedFormationPreset[]>(() => loadSavedFormations());
  const [showFormationMenu, setShowFormationMenu] = useState<boolean>(false);
  const [showFormationLab, setShowFormationLab] = useState<boolean>(false);
  const [activeFormationName, setActiveFormationName] = useState<string | null>(null);
  const [hoveredBoardUnitUid, setHoveredBoardUnitUid] = useState<string | null>(null);
  const [previewSuggested, setPreviewSuggested] = useState<boolean>(false);
  const [breakdownUnit, setBreakdownUnit] = useState<CombatUnitBreakdownData | null>(null);
  const [matchRewardsState, setMatchRewardsState] = useState<{
    xp: number;
    shards: number;
    unitsDeployed: number;
    synergiesActivated: number;
    damageDealt: number;
  } | null>(null);

  const [combatSnap, setCombatSnap] = useState<CombatSnapshot | null>(null);
  const [combatSpeed, setCombatSpeed] = useState<0.5 | 0.75 | 1 | 1.5 | 2>(preferences.combatSpeed);
  const [combatPaused, setCombatPaused] = useState<boolean>(false);
  const [roundSummary, setRoundSummary] = useState<RoundSummary | null>(null);
  const [gameOverInfo, setGameOverInfo] = useState<{
    title: string;
    subtitle: string;
    placement: number;
    won: boolean;
  } | null>(null);

  const dragUnitRef = useRef<string | null>(null);
  const dragItemIdxRef = useRef<number | null>(null);
  const roundReplaysRef = useRef<RoundReplaySnapshot[]>([]);
  const totalMatchDmgRef = useRef<number>(0);
  const combatTraitsRef = useRef<{
    a: ReturnType<typeof getActiveTraitCounts>;
    b: ReturnType<typeof getActiveTraitCounts>;
  } | null>(null);
  const resolvedRef = useRef<boolean>(false);
  const summaryTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setConfirmSellUnitUid(null);
  }, [phase, selectedUnitUid]);

  useEffect(() => {
    return () => {
      if (summaryTimerRef.current) window.clearTimeout(summaryTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    };
  }, []);

  const flashBanner = useCallback(
    (title: string, subtitle: string, tone: 'combat' | 'prep' | 'merge' | 'relic') => {
      setPhaseBanner({ title, subtitle, tone });
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = window.setTimeout(() => setPhaseBanner(null), 2000);
    },
    []
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const activeCommander = commanders[activePlayerIdx] ?? null;

  const prepareEnemyForRound = useCallback(
    (
      r: number,
      cmds: CommanderState[],
      curMode: 'solo' | 'versus' | 'siege' | 'ladder',
      diff: 'standard' | 'turbo' | 'veteran' | 'practice' = difficulty,
      allyBoard: OwnedUnit[] = []
    ) => {
      if (curMode === 'versus') {
        setCurrentOpponentId(cmds[1].id);
        setActiveArchetypeId(null);
        setEnemyPreview([]);
        return;
      }
      if (curMode === 'siege') {
        setCurrentOpponentId('pve');
        setActiveArchetypeId(null);
        if (r <= 12) {
          setEnemyPreview(getBossSiegeWave(r));
        } else {
          const endlessTier = Math.floor((r - 1) / 12);
          const base = getBossSiegeWave(((r - 1) % 6) + 7);
          setEnemyPreview(
            base.map((u) => ({
              ...u,
              star: Math.min(MAX_UNIT_STAR, u.star + endlessTier) as StarRank,
              itemStars: (u.itemStars ?? u.items.map(() => 1)).map((s) =>
                Math.min(MAX_ITEM_STAR, s + endlessTier)
              ),
            }))
          );
        }
        return;
      }
      if (curMode === 'ladder') {
        const tierInfo = getLadderTierInfo(r);
        const archIdx = tierInfo.isTierBoss
          ? AI_ARCHETYPES.length - 1
          : (tierInfo.runInTier - 1) % AI_ARCHETYPES.length;
        const arch = AI_ARCHETYPES[archIdx];
        setCurrentOpponentId(`arch_${arch.id}`);
        setActiveArchetypeId(arch.id);
        const diffAdj = diff === 'veteran' ? 2 : diff === 'practice' ? -1 : 0;
        const scaleR = Math.max(1, (tierInfo.tier - 1) * 10 + tierInfo.runInTier + diffAdj);
        setEnemyPreview(generateArchetypeArmy(arch.id, scaleR, allyBoard));
        return;
      }
      if (isPvERound(r) && !(onlineDuelChallenge && curMode === 'solo' && r === 1)) {
        setCurrentOpponentId('pve');
        setActiveArchetypeId(null);
        setEnemyPreview(getPvEWave(r));
        return;
      }
      const aliveRivals = cmds.filter((c) => !c.isPlayer && !c.eliminated);
      if (aliveRivals.length === 0) {
        setCurrentOpponentId('pve');
        setActiveArchetypeId(null);
        setEnemyPreview(getPvEWave(r >= 15 ? r : 10));
        return;
      }
      const opp = aliveRivals[(r - 1) % aliveRivals.length];
      setCurrentOpponentId(opp.id);
      const rivalArch = getRivalArchetype(opp.name);
      setActiveArchetypeId(rivalArch.id);
      const effectiveRound = diff === 'veteran' ? r + 1 : diff === 'practice' ? Math.max(1, r - 1) : r;
      const army =
        rivalArch.id === 'tactician' || r >= 4
          ? generateArchetypeArmy(rivalArch.id, effectiveRound, allyBoard)
          : generateAiArmy(effectiveRound, cmds.findIndex((c) => c.id === opp.id));
      setEnemyPreview(army);
    },
    [difficulty, onlineDuelChallenge]
  );

  const runIdRef = useRef<string>(generateRunId());

  const startNewMatch = useCallback(
    (
      selectedMode: 'solo' | 'versus' | 'siege' | 'ladder',
      selectedDifficulty: 'standard' | 'turbo' | 'veteran' | 'practice' = difficulty
    ) => {
      sfx.buy();
      const nextRunId = generateRunId();
      const archived = archiveAutosaveIfDifferent('crown-hex', nextRunId);
      runIdRef.current = nextRunId;
      setMode(selectedMode);
      setDifficulty(selectedDifficulty);
      setEndlessMode(false);
      const baseStartGold =
        selectedMode === 'siege' || selectedMode === 'ladder'
          ? 18
          : selectedDifficulty === 'turbo'
          ? 26
          : selectedDifficulty === 'practice'
          ? 28
          : 16;
      const startGold = baseStartGold + (dailyChallenge?.modifier.bonusGold ?? 0);
      const startLevel =
        selectedMode === 'siege' ||
        selectedMode === 'ladder' ||
        selectedDifficulty === 'turbo' ||
        selectedDifficulty === 'practice'
          ? 3
          : 2;
      const p1 = createCommander(
        'p1',
        selectedMode === 'versus' ? 'Player 1' : 'You',
        true,
        false,
        startGold,
        startLevel
      );
      if (dailyChallenge) {
        const hpDelta = dailyChallenge.modifier.bonusHp;
        if (hpDelta !== 0) {
          p1.maxHp = Math.max(40, p1.maxHp + hpDelta);
          p1.hp = Math.max(40, p1.hp + hpDelta);
        }
        if (dailyChallenge.modifier.freeRelic) {
          const dailyRelic = RELIC_ITEMS[dailyChallenge.seed % RELIC_ITEMS.length];
          if (dailyRelic) {
            p1.items = [...p1.items, dailyRelic];
            p1.itemStars = [...(p1.itemStars ?? []), 1];
          }
        }
      }
      const starter: OwnedUnit = {
        uid: nextUid(),
        defId: 'iron_guard',
        star: 1,
        items: [],
        itemStars: [],
        boardPos: { row: 3, col: 2 },
        benchSlot: null,
      };
      p1.units = [starter];

      const cmds: CommanderState[] = [p1];
      if (selectedMode === 'versus') {
        const p2 = createCommander('p2', 'Player 2', false, true, startGold, startLevel);
        p2.units = [
          {
            uid: nextUid(),
            defId: 'iron_guard',
            star: 1,
            items: [],
            itemStars: [],
            boardPos: { row: 3, col: 3 },
            benchSlot: null,
          },
        ];
        cmds.push(p2);
      } else if (selectedMode === 'ladder') {
        for (const arch of AI_ARCHETYPES) {
          cmds.push(createCommander(`arch_${arch.id}`, `${arch.name}`, false));
        }
      } else {
        for (let i = 0; i < 7; i++) {
          const rivalName =
            i === 0 && onlineDuelChallenge ? onlineDuelChallenge.opponentName : RIVAL_NAMES[i];
          cmds.push(createCommander(`ai_${i}`, rivalName, false));
        }
      }

      setCommanders(cmds);
      setRound(1);
      setActivePlayerIdx(0);
      setSelectedUnitUid(null);
      setSelectedItemIdx(null);
      setCombatSnap(null);
      setRoundSummary(null);
      setGameOverInfo(null);
      setMatchRewardsState(null);
      setBreakdownUnit(null);
      setLockedUnitUids(new Set());
      setPlacementUndoStack([]);
      setPreviousFormation(null);
      setActiveFormationName(null);
      setForgeTab('stash');
      setRightTab('standings');
      setPrepSeconds(35);
      setShowNewGameConfirm(false);
      roundReplaysRef.current = [];
      totalMatchDmgRef.current = 0;
      prepareEnemyForRound(1, cmds, selectedMode, selectedDifficulty, [starter]);
      setPhase('PREP');
      if (onlineDuelChallenge && selectedMode === 'solo') {
        flashBanner(
          `Online Duel · ${onlineDuelChallenge.roomCode}`,
          `Matched Opponent: ${onlineDuelChallenge.opponentName}`,
          'prep'
        );
      } else if (dailyChallenge) {
        flashBanner(
          `Daily Run · ${dailyChallenge.modifier.name}`,
          `${dailyChallenge.modifier.tagline} · +${dailyChallenge.modifier.bonusShards} Shard Bounty`,
          'prep'
        );
      } else if (selectedMode === 'ladder') {
        flashBanner('Ladder Tier 1 · Run 1/10', `${AI_ARCHETYPES[0].name} — ${AI_ARCHETYPES[0].identity}`, 'prep');
      } else if (archived) {
        showToast('Previous run safely archived in Saves');
      }
    },
    [dailyChallenge, difficulty, flashBanner, onlineDuelChallenge, prepareEnemyForRound, showToast]
  );

  const buildSaveData = useCallback((): CrownHexSaveData | null => {
    if (commanders.length === 0) return null;
    return {
      game: 'crown-hex',
      runId: runIdRef.current,
      mode,
      difficulty,
      usePrepTimer,
      round,
      activePlayerIdx,
      commanders,
      currentOpponentId,
      enemyPreview,
    };
  }, [activePlayerIdx, commanders, currentOpponentId, difficulty, enemyPreview, mode, round, usePrepTimer]);

  const handleLoadEntry = useCallback(
    (entry: SaveSlotEntry) => {
      if (entry.data.game === 'crown-hex') {
        const d = entry.data;
        runIdRef.current = d.runId ?? generateRunId();
        setMode(d.mode);
        setDifficulty(d.difficulty ?? 'standard');
        setUsePrepTimer(d.usePrepTimer);
        setRound(d.round);
        setActivePlayerIdx(d.activePlayerIdx);
        setCommanders(d.commanders);
        setCurrentOpponentId(d.currentOpponentId);
        setEnemyPreview(d.enemyPreview);
        setSelectedUnitUid(null);
        setSelectedItemIdx(null);
        setCombatSnap(null);
        setRoundSummary(null);
        setGameOverInfo(null);
        setPrepSeconds(35);
        setShowNewGameConfirm(false);
        setPhase('PREP');
        showToast(`Loaded ${entry.label} · Round ${d.round}`);
      } else if (onLoadAnySave) {
        onLoadAnySave(entry);
      }
    },
    [onLoadAnySave, showToast]
  );

  useEffect(() => {
    if (initialSave) {
      runIdRef.current = initialSave.runId ?? generateRunId();
      setMode(initialSave.mode);
      setDifficulty(initialSave.difficulty ?? 'standard');
      setUsePrepTimer(initialSave.usePrepTimer);
      setRound(initialSave.round);
      setActivePlayerIdx(initialSave.activePlayerIdx);
      setCommanders(initialSave.commanders);
      setCurrentOpponentId(initialSave.currentOpponentId);
      setEnemyPreview(initialSave.enemyPreview);
      setSelectedUnitUid(null);
      setSelectedItemIdx(null);
      setCombatSnap(null);
      setRoundSummary(null);
      setGameOverInfo(null);
      setPrepSeconds(35);
      setPhase('PREP');
      showToast(`Loaded saved match · Round ${initialSave.round}`);
      return;
    }
    if (autoStartMode) {
      startNewMatch(autoStartMode, 'standard');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase === 'PREP' && commanders.length > 0) {
      const data = buildSaveData();
      if (data) {
        const res = writeAutosave(data);
        const autoEntry = res.slots['auto_crown-hex'];
        if (autoEntry) syncSaveSlot(autoEntry);
      }
    }
  }, [phase, round, activePlayerIdx, commanders, buildSaveData, syncSaveSlot]);

  const updateActiveCommander = useCallback(
    (updater: (c: CommanderState) => CommanderState) => {
      setCommanders((prev) => prev.map((c, idx) => (idx === activePlayerIdx ? updater(c) : c)));
    },
    [activePlayerIdx]
  );

  const maxTeamSize = activeCommander
    ? Math.min(MAX_BOARD_SLOTS, activeCommander.level + activeCommander.bonusTeamSize)
    : 2;
  const boardUnits = useMemo(
    () => (activeCommander ? activeCommander.units.filter((u) => u.boardPos !== null) : []),
    [activeCommander]
  );
  const activeTraits = useMemo(() => getActiveTraitCounts(boardUnits), [boardUnits]);

  const teamAnalysis = useMemo(
    () =>
      activeCommander
        ? analyzeCrownHexTeam(activeCommander.units, activeCommander.shop, activeCommander.items, maxTeamSize)
        : null,
    [activeCommander, maxTeamSize]
  );

  const suggestedFormationMap = useMemo(
    () => suggestOptimalFormation(boardUnits, lockedUnitUids),
    [boardUnits, lockedUnitUids]
  );

  const boardTactics = useMemo(
    () => evaluateBoardTactics(boardUnits, enemyPreview),
    [boardUnits, enemyPreview]
  );

  const pushUndo = useCallback((cmd: CommanderState, armoryUsed?: ItemId) => {
    const snap: UndoSnapshot = {
      units: cmd.units.map((u) => ({
        ...u,
        items: [...u.items],
        itemStars: [...getUnitItemStars(u)],
        boardPos: u.boardPos ? { ...u.boardPos } : null,
      })),
      bench: [...cmd.bench],
      items: [...cmd.items],
      itemStars: [...getStashItemStars(cmd)],
      armoryUsed,
    };
    setPlacementUndoStack((prev) => [snap, ...prev].slice(0, 15));
  }, []);

  const undoLastAction = useCallback(() => {
    if (phase !== 'PREP' || !activeCommander || placementUndoStack.length === 0) return;
    const [top, ...rest] = placementUndoStack;
    sfx.click();
    updateActiveCommander((c) => ({
      ...c,
      units: top.units,
      bench: top.bench,
      items: top.items,
      itemStars: top.itemStars,
    }));
    if (top.armoryUsed) {
      refundArmoryItem(top.armoryUsed);
      showToast(`Undid action & returned ${ITEMS[top.armoryUsed]?.name ?? 'item'} to Vault.`);
    } else {
      showToast('Undid last board/item action.');
    }
    setPlacementUndoStack(rest);
    setSelectedUnitUid(null);
    setSelectedItemIdx(null);
  }, [phase, activeCommander, placementUndoStack, updateActiveCommander, refundArmoryItem, showToast]);

  const toggleLockUnit = useCallback(
    (uid: string) => {
      sfx.click();
      setLockedUnitUids((prev) => {
        const next = new Set(prev);
        if (next.has(uid)) {
          next.delete(uid);
          showToast('Unit unlocked.');
        } else {
          next.add(uid);
          showToast('Unit locked (protected from moves & selling).');
        }
        return next;
      });
    },
    [showToast]
  );

  // --- SHOP & ECONOMY ACTIONS ---
  const buyChampion = useCallback(
    (shopIndex: number) => {
      if (phase !== 'PREP' || !activeCommander) return;
      const defId = activeCommander.shop[shopIndex];
      if (!defId) return;
      const def = CHAMP_BY_ID[defId];
      if (!def) return;

      if (activeCommander.gold < def.cost) {
        const missing = def.cost - activeCommander.gold;
        sfx.error();
        showToast(`Need ${def.cost}g (+${missing}g more) to recruit ${def.name}.`);
        return;
      }

      // Check if buying triggers an instant 3-of-a-kind merge even with full bench
      const sameStar1 = activeCommander.units.filter((u) => u.defId === defId && u.star === 1);
      const emptyBenchIdx = activeCommander.bench.findIndex((x) => x === null);
      if (emptyBenchIdx === -1 && sameStar1.length < 2) {
        sfx.error();
        showToast('Bench full (8/8) — deploy or sell a hero, or recruit a 3-of-a-kind copy to merge.');
        return;
      }

      const newUnit: OwnedUnit = {
        uid: nextUid(),
        defId,
        star: 1,
        items: [],
        itemStars: [],
        boardPos: null,
        benchSlot: emptyBenchIdx === -1 ? null : emptyBenchIdx,
      };

      const nextBench = [...activeCommander.bench];
      if (emptyBenchIdx !== -1) nextBench[emptyBenchIdx] = newUnit.uid;
      const merged = tryAutoMerge([...activeCommander.units, newUnit], nextBench);

      const nextShop = [...activeCommander.shop];
      nextShop[shopIndex] = null;

      const hadUpgradeableMatch = activeCommander.units.some(
        (u) => u.defId === defId && u.star < MAX_UNIT_STAR
      );

      updateActiveCommander((c) => ({
        ...c,
        gold: c.gold - def.cost,
        units: merged.units,
        bench: merged.bench,
        shop: nextShop,
        dryRolls: hadUpgradeableMatch ? 0 : c.dryRolls ?? 0,
      }));

      if (merged.mergedNames.length > 0) {
        sfx.merge();
        const hasHighStar = merged.mergedNames.some(
          (n) => n.includes('★3') || n.includes('★4') || n.includes('★5')
        );
        if (hasHighStar) {
          incrementChallengeCounter('weeklyAscensions', 1);
        }
        const highestStarLabel = merged.mergedNames.some((n) => n.includes('★5'))
          ? '★5 Mythic Ascension!'
          : merged.mergedNames.some((n) => n.includes('★4'))
          ? '★4 Radiant Ascension!'
          : hasHighStar
          ? '★3 Golden Ascension!'
          : 'Champion Upgraded!';
        flashBanner(highestStarLabel, merged.mergedNames.join(', '), 'merge');
        showToast(`Upgraded ${merged.mergedNames.join(', ')}!`);
      } else {
        sfx.buy();
      }
    },
    [phase, activeCommander, updateActiveCommander, incrementChallengeCounter, flashBanner, showToast]
  );

  const rerollShop = useCallback(() => {
    if (phase !== 'PREP' || !activeCommander) return;
    if (activeCommander.freeRerolls > 0) {
      sfx.reroll();
      updateActiveCommander((c) => {
        const next = rollAssistedShop(c);
        return {
          ...c,
          freeRerolls: c.freeRerolls - 1,
          shop: next.shop,
          dryRolls: next.dryRolls,
        };
      });
      return;
    }
    const rerollCost = dailyChallenge?.modifier.rerollCost ?? 2;
    if (activeCommander.gold < rerollCost) {
      const missing = rerollCost - activeCommander.gold;
      sfx.error();
      showToast(`Need ${rerollCost}g (+${missing}g more) to reroll the shop.`);
      return;
    }
    sfx.reroll();
    updateActiveCommander((c) => {
      const next = rollAssistedShop(c);
      return {
        ...c,
        gold: c.gold - rerollCost,
        shop: next.shop,
        dryRolls: next.dryRolls,
      };
    });
  }, [phase, activeCommander, dailyChallenge, updateActiveCommander, showToast]);

  const buyXp = useCallback(() => {
    if (phase !== 'PREP' || !activeCommander) return;
    if (activeCommander.level >= MAX_COMMANDER_LEVEL) {
      showToast(`Already at maximum Level ${MAX_COMMANDER_LEVEL}.`);
      return;
    }
    if (activeCommander.gold < 4) {
      const missing = 4 - activeCommander.gold;
      sfx.error();
      showToast(`Need 4g (+${missing}g more) to buy +7 Commander XP.`);
      return;
    }
    sfx.buy();
    const beforeLv = activeCommander.level;
    const willLevel = activeCommander.xp + 7 >= (XP_TO_NEXT_LEVEL[beforeLv] ?? 999);
    updateActiveCommander((c) => addXpToCommander({ ...c, gold: c.gold - 4 }, 7));
    if (willLevel && beforeLv < MAX_COMMANDER_LEVEL) {
      showToast(`Leveled up to Lv.${beforeLv + 1}! +2 Max HP, +4 HP & +1 team slot.`);
    }
  }, [phase, activeCommander, updateActiveCommander, showToast]);

  const fortifyCommanderHp = useCallback(() => {
    if (phase !== 'PREP' || !activeCommander) return;
    const cost = getHpFortifyCost(activeCommander.hpUpgrades ?? 0);
    if (activeCommander.gold < cost) {
      const missing = cost - activeCommander.gold;
      sfx.error();
      showToast(`Need ${cost}g (+${missing}g more) to Fortify Commander HP.`);
      return;
    }
    sfx.heal();
    updateActiveCommander((c) => {
      const nextMax = c.maxHp + 15;
      return {
        ...c,
        gold: c.gold - cost,
        maxHp: nextMax,
        hp: Math.min(nextMax, c.hp + 15),
        hpUpgrades: (c.hpUpgrades ?? 0) + 1,
      };
    });
    showToast('Fortified Commander: +15 Max HP & +15 HP restored!');
  }, [phase, activeCommander, updateActiveCommander, showToast]);

  const ascendUnit = useCallback(
    (uid: string) => {
      if (phase !== 'PREP' || !activeCommander) return;
      const unit = activeCommander.units.find((u) => u.uid === uid);
      if (!unit) return;
      if (unit.star >= MAX_UNIT_STAR) {
        showToast(`${CHAMP_BY_ID[unit.defId]?.name ?? 'Hero'} is already at ★${MAX_UNIT_STAR}!`);
        return;
      }
      const def = CHAMP_BY_ID[unit.defId];
      const dup = findAscendDuplicate(activeCommander.units, unit);
      const cost = getUnitAscendCost(def?.cost ?? 1, unit.star, Boolean(dup));
      if (activeCommander.gold < cost) {
        const missing = cost - activeCommander.gold;
        sfx.error();
        showToast(`Need ${cost}g (+${missing}g more) to ascend ${def?.name ?? 'hero'} to ★${unit.star + 1}.`);
        return;
      }
      pushUndo(activeCommander);
      const nextStar = (unit.star + 1) as StarRank;
      updateActiveCommander((c) => {
        let nextUnits = c.units;
        let nextBench = c.bench;
        if (dup) {
          const dupStars = getUnitItemStars(dup);
          nextUnits = c.units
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
          nextBench = c.bench.map((id) => (id === dup.uid ? null : id));
        } else {
          nextUnits = c.units.map((u) => (u.uid === uid ? { ...u, star: nextStar } : u));
        }
        return { ...c, gold: c.gold - cost, units: nextUnits, bench: nextBench };
      });
      sfx.merge();
      if (nextStar >= 3) incrementChallengeCounter('weeklyAscensions', 1);
      flashBanner(`★${nextStar} Ascension!`, `${def?.name ?? 'Hero'} ascended to ★${nextStar}`, 'merge');
      showToast(`Ascended ${def?.name ?? 'Hero'} to ★${nextStar}!`);
    },
    [phase, activeCommander, pushUndo, updateActiveCommander, incrementChallengeCounter, flashBanner, showToast]
  );

  const autoPlaceFormation = useCallback(() => {
    if (phase !== 'PREP' || !activeCommander) return;
    const onBoard = activeCommander.units.filter((u) => u.boardPos !== null);
    const remainingSlots = maxTeamSize - onBoard.length;
    if (remainingSlots <= 0) {
      showToast('Board is already at max team size.');
      return;
    }
    const benchUnits = activeCommander.units.filter(
      (u) => u.boardPos === null && !lockedUnitUids.has(u.uid)
    );
    if (benchUnits.length === 0) {
      showToast('No unlocked bench units available to deploy.');
      return;
    }
    pushUndo(activeCommander);
    const occupied = new Set(onBoard.map((u) => `${u.boardPos!.row},${u.boardPos!.col}`));
    const placedUids = new Map<string, { row: number; col: number }>();

    for (const u of benchUnits.slice(0, remainingSlots)) {
      const def = CHAMP_BY_ID[u.defId];
      const preferRows = def && def.range === 1 ? [3, 4, 5] : [5, 4, 3];
      let chosen: { row: number; col: number } | null = null;
      for (const r of preferRows) {
        for (const c of [2, 3, 1, 4, 0, 5]) {
          if (!occupied.has(`${r},${c}`)) {
            chosen = { row: r, col: c };
            occupied.add(`${r},${c}`);
            break;
          }
        }
        if (chosen) break;
      }
      if (chosen) placedUids.set(u.uid, chosen);
    }

    if (placedUids.size === 0) return;
    sfx.click();
    updateActiveCommander((c) => ({
      ...c,
      bench: c.bench.map((id) => (id && placedUids.has(id) ? null : id)),
      units: c.units.map((u) => {
        const pos = placedUids.get(u.uid);
        return pos ? { ...u, boardPos: pos, benchSlot: null } : u;
      }),
    }));
    showToast(`Auto-deployed ${placedUids.size} champion(s) in formation!`);
  }, [activeCommander, maxTeamSize, phase, lockedUnitUids, pushUndo, showToast, updateActiveCommander]);

  const sortBench = useCallback(() => {
    if (phase !== 'PREP' || !activeCommander) return;
    const benchUnits = activeCommander.units
      .filter((u) => u.boardPos === null)
      .sort((a, b) => {
        if (b.star !== a.star) return b.star - a.star;
        const costDiff = (CHAMP_BY_ID[b.defId]?.cost ?? 1) - (CHAMP_BY_ID[a.defId]?.cost ?? 1);
        if (costDiff !== 0) return costDiff;
        return (CHAMP_BY_ID[a.defId]?.name ?? a.defId).localeCompare(
          CHAMP_BY_ID[b.defId]?.name ?? b.defId
        );
      });
    if (benchUnits.length === 0) return;
    pushUndo(activeCommander);
    sfx.click();
    const nextBench: (string | null)[] = Array(BENCH_SIZE).fill(null);
    const slotMap = new Map<string, number>();
    benchUnits.forEach((u, i) => {
      if (i < BENCH_SIZE) {
        nextBench[i] = u.uid;
        slotMap.set(u.uid, i);
      }
    });
    updateActiveCommander((c) => ({
      ...c,
      bench: nextBench,
      units: c.units.map((u) => (slotMap.has(u.uid) ? { ...u, benchSlot: slotMap.get(u.uid)! } : u)),
    }));
    showToast('Sorted Reserve Bench by Star & Cost.');
  }, [phase, activeCommander, pushUndo, updateActiveCommander, showToast]);

  const applySuggestedFormation = useCallback(() => {
    if (phase !== 'PREP' || !activeCommander) return;
    if (boardUnits.length === 0) {
      showToast('Deploy units to the board first.');
      return;
    }
    pushUndo(activeCommander);
    sfx.merge();
    updateActiveCommander((c) => ({
      ...c,
      units: c.units.map((u) => {
        const nextPos = suggestedFormationMap.get(u.uid);
        return nextPos && u.boardPos ? { ...u, boardPos: { ...nextPos } } : u;
      }),
    }));
    setPreviewSuggested(false);
    showToast('Applied Coach formation (Frontline tanks, Backline carries).');
  }, [phase, activeCommander, boardUnits.length, pushUndo, updateActiveCommander, suggestedFormationMap, showToast]);

  const restorePreviousFormation = useCallback(() => {
    if (phase !== 'PREP' || !activeCommander || !previousFormation) return;
    pushUndo(activeCommander);
    const posMap = new Map(previousFormation.map((e) => [e.uid, { row: e.row, col: e.col }]));
    const occupied = new Set<string>();
    for (const u of activeCommander.units) {
      if (lockedUnitUids.has(u.uid) && u.boardPos) {
        occupied.add(`${u.boardPos.row},${u.boardPos.col}`);
      }
    }
    sfx.click();
    updateActiveCommander((c) => ({
      ...c,
      units: c.units.map((u) => {
        if (lockedUnitUids.has(u.uid) || !u.boardPos) return u;
        const target = posMap.get(u.uid);
        if (target && !occupied.has(`${target.row},${target.col}`)) {
          occupied.add(`${target.row},${target.col}`);
          return { ...u, boardPos: target };
        }
        return u;
      }),
    }));
    showToast('Restored last combat formation.');
  }, [phase, activeCommander, previousFormation, pushUndo, lockedUnitUids, updateActiveCommander, showToast]);

  const saveNamedFormation = useCallback(
    (name: string) => {
      if (!activeCommander || boardUnits.length === 0) {
        showToast('Place at least 1 unit on board to save formation.');
        return;
      }
      const preset: SavedFormationPreset = {
        id: `fmt_${Date.now().toString(36)}`,
        name: name.trim() || `Round ${round} (${boardUnits.length} units)`,
        entries: boardUnits.map((u) => ({
          defId: u.defId,
          row: u.boardPos!.row,
          col: u.boardPos!.col,
        })),
      };
      const next = [preset, ...savedFormations].slice(0, 6);
      setSavedFormations(next);
      setActiveFormationName(preset.name);
      try {
        localStorage.setItem(FORMATIONS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      sfx.buy();
      showToast(`Saved formation preset: ${preset.name}`);
    },
    [activeCommander, boardUnits, round, savedFormations, showToast]
  );

  const saveCurrentFormationPreset = useCallback(() => {
    saveNamedFormation(`Round ${round} (${boardUnits.length} units)`);
  }, [boardUnits.length, round, saveNamedFormation]);

  const deleteSavedFormation = useCallback(
    (id: string) => {
      const next = savedFormations.filter((f) => f.id !== id);
      setSavedFormations(next);
      try {
        localStorage.setItem(FORMATIONS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      sfx.click();
    },
    [savedFormations]
  );

  const applyCoordinateMap = useCallback(
    (coordMap: Map<string, { row: number; col: number }>, label: string) => {
      if (phase !== 'PREP' || !activeCommander) return;
      pushUndo(activeCommander);
      sfx.merge();
      updateActiveCommander((c) => ({
        ...c,
        units: c.units.map((u) => {
          if (lockedUnitUids.has(u.uid) || !u.boardPos) return u;
          const nextPos = coordMap.get(u.uid);
          return nextPos ? { ...u, boardPos: { ...nextPos } } : u;
        }),
      }));
      setActiveFormationName(label);
      showToast(`Applied formation: ${label}`);
    },
    [phase, activeCommander, pushUndo, lockedUnitUids, updateActiveCommander, showToast]
  );

  const applyFormationPreset = useCallback(
    (preset: SavedFormationPreset) => {
      if (phase !== 'PREP' || !activeCommander) return;
      pushUndo(activeCommander);
      const occupied = new Set<string>();
      for (const u of activeCommander.units) {
        if (lockedUnitUids.has(u.uid) && u.boardPos) {
          occupied.add(`${u.boardPos.row},${u.boardPos.col}`);
        }
      }
      const nextPositions = new Map<string, { row: number; col: number }>();
      const unlockedBoard = activeCommander.units.filter((u) => u.boardPos && !lockedUnitUids.has(u.uid));
      for (const entry of preset.entries) {
        const key = `${entry.row},${entry.col}`;
        if (occupied.has(key)) continue;
        const match = unlockedBoard.find(
          (u) => u.defId === entry.defId && !nextPositions.has(u.uid)
        );
        if (match) {
          occupied.add(key);
          nextPositions.set(match.uid, { row: entry.row, col: entry.col });
        }
      }
      if (nextPositions.size === 0) {
        showToast('No matching unlocked board units for that preset.');
        return;
      }
      sfx.click();
      updateActiveCommander((c) => ({
        ...c,
        units: c.units.map((u) =>
          nextPositions.has(u.uid) ? { ...u, boardPos: nextPositions.get(u.uid)! } : u
        ),
      }));
      setActiveFormationName(preset.name);
      setShowFormationMenu(false);
      showToast(`Applied "${preset.name}" (${nextPositions.size} unit(s) aligned).`);
    },
    [phase, activeCommander, pushUndo, lockedUnitUids, updateActiveCommander, showToast]
  );

  const toggleLockShop = useCallback(() => {
    if (phase !== 'PREP' || !activeCommander) return;
    sfx.click();
    updateActiveCommander((c) => ({ ...c, shopLocked: !c.shopLocked }));
  }, [phase, activeCommander, updateActiveCommander]);

  const sellUnit = useCallback(
    (uid: string, confirmed = false) => {
      if (phase !== 'PREP' || !activeCommander) return;
      if (lockedUnitUids.has(uid)) {
        sfx.error();
        showToast('Unit is locked. Unlock before selling.');
        return;
      }
      const unit = activeCommander.units.find((u) => u.uid === uid);
      if (!unit) return;
      if ((unit.star >= 2 || unit.items.length > 0) && !confirmed) {
        sfx.click();
        setSelectedUnitUid(uid);
        setConfirmSellUnitUid(uid);
        return;
      }
      pushUndo(activeCommander);
      const val = getSellValue(unit.defId, unit.star);
      sfx.sell();
      updateActiveCommander((c) => ({
        ...c,
        gold: c.gold + val,
        units: c.units.filter((u) => u.uid !== uid),
        bench: c.bench.map((id) => (id === uid ? null : id)),
        items: [...c.items, ...unit.items],
        itemStars: [...getStashItemStars(c), ...getUnitItemStars(unit)],
      }));
      setConfirmSellUnitUid(null);
      setSelectedUnitUid(null);
      showToast(
        `Sold ${CHAMP_BY_ID[unit.defId]?.name ?? 'unit'} for ${val}g${
          unit.items.length > 0 ? ' (items returned to Stash).' : '.'
        }`
      );
    },
    [phase, activeCommander, lockedUnitUids, pushUndo, updateActiveCommander, showToast]
  );

  // --- MOVEMENT & ITEM EQUIPPING ---
  const moveUnitToTile = useCallback(
    (uid: string, row: number, col: number) => {
      if (phase !== 'PREP' || !activeCommander || row < 3 || row >= BOARD_SIZE) return;
      if (lockedUnitUids.has(uid)) {
        sfx.error();
        showToast('Unit is locked. Unlock it first to reposition.');
        return;
      }
      const moving = activeCommander.units.find((u) => u.uid === uid);
      if (!moving) return;

      const occupant = activeCommander.units.find(
        (u) => u.uid !== uid && u.boardPos?.row === row && u.boardPos?.col === col
      );
      if (occupant && lockedUnitUids.has(occupant.uid)) {
        sfx.error();
        showToast('Destination unit is locked and cannot be swapped.');
        return;
      }
      const currentBoardCount = activeCommander.units.filter((u) => u.boardPos !== null).length;

      if (!moving.boardPos && !occupant && currentBoardCount >= maxTeamSize) {
        sfx.error();
        showToast(`Board full (${currentBoardCount}/${maxTeamSize}). Buy XP to level up.`);
        return;
      }

      pushUndo(activeCommander);
      sfx.woodPlace();
      updateActiveCommander((c) => {
        const nextBench = [...c.bench];
        const nextUnits = c.units.map((u) => {
          if (u.uid === uid) {
            if (u.benchSlot !== null) nextBench[u.benchSlot] = occupant ? occupant.uid : null;
            return { ...u, boardPos: { row, col }, benchSlot: null };
          }
          if (occupant && u.uid === occupant.uid) {
            if (moving.boardPos) {
              return { ...u, boardPos: { ...moving.boardPos }, benchSlot: null };
            }
            return { ...u, boardPos: null, benchSlot: moving.benchSlot };
          }
          return u;
        });
        return { ...c, units: nextUnits, bench: nextBench };
      });
      setSelectedUnitUid(null);
    },
    [phase, activeCommander, lockedUnitUids, maxTeamSize, pushUndo, updateActiveCommander, showToast]
  );

  const moveUnitToBench = useCallback(
    (uid: string, slot: number) => {
      if (phase !== 'PREP' || !activeCommander) return;
      if (lockedUnitUids.has(uid)) {
        sfx.error();
        showToast('Unit is locked. Unlock it first to move.');
        return;
      }
      const moving = activeCommander.units.find((u) => u.uid === uid);
      if (!moving) return;
      const occUid = activeCommander.bench[slot];
      if (occUid === uid) return;
      if (occUid && lockedUnitUids.has(occUid)) {
        sfx.error();
        showToast('Target bench unit is locked.');
        return;
      }

      const broken = moving.boardPos && !occUid ? getSynergyBreakWarnings(boardUnits, uid) : [];
      pushUndo(activeCommander);
      sfx.click();
      updateActiveCommander((c) => {
        const nextBench = [...c.bench];
        const occUnit = occUid ? c.units.find((u) => u.uid === occUid) : null;
        if (moving.benchSlot !== null) nextBench[moving.benchSlot] = occUid;
        nextBench[slot] = uid;

        const nextUnits = c.units.map((u) => {
          if (u.uid === uid) return { ...u, boardPos: null, benchSlot: slot };
          if (occUnit && u.uid === occUnit.uid) {
            return moving.boardPos
              ? { ...u, boardPos: { ...moving.boardPos }, benchSlot: null }
              : { ...u, boardPos: null, benchSlot: moving.benchSlot };
          }
          return u;
        });
        return { ...c, units: nextUnits, bench: nextBench };
      });
      setSelectedUnitUid(null);
      if (broken.length > 0) {
        showToast(`Warning: Benching unit dropped ${broken.join(', ')}`);
      }
    },
    [phase, activeCommander, lockedUnitUids, boardUnits, pushUndo, updateActiveCommander, showToast]
  );

  const quickDeployBenchUnit = useCallback(
    (uid: string) => {
      if (phase !== 'PREP' || !activeCommander) return;
      const unit = activeCommander.units.find((u) => u.uid === uid);
      if (!unit || unit.boardPos !== null) return;
      const def = CHAMP_BY_ID[unit.defId];
      const occupied = new Set(boardUnits.map((u) => `${u.boardPos!.row},${u.boardPos!.col}`));
      const preferRows = def && def.range === 1 ? [3, 4, 5] : [5, 4, 3];
      for (const r of preferRows) {
        for (const c of [2, 3, 1, 4, 0, 5]) {
          if (!occupied.has(`${r},${c}`)) {
            moveUnitToTile(uid, r, c);
            return;
          }
        }
      }
    },
    [phase, activeCommander, boardUnits, moveUnitToTile]
  );

  const fuseStashComponents = useCallback(
    (idxA: number, idxB: number) => {
      if (phase !== 'PREP' || !activeCommander || idxA === idxB) return;
      const itemA = activeCommander.items[idxA];
      const itemB = activeCommander.items[idxB];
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
        const relicPool = RELIC_ITEMS.length > 0 ? RELIC_ITEMS : (['starlight_lance'] as ItemId[]);
        forged = relicPool[(round + idxA + idxB + activeCommander.items.length) % relicPool.length];
        isRelicTransmute = true;
      }
      if (!forged) {
        sfx.error();
        showToast('Those two items cannot combine.');
        return;
      }
      pushUndo(activeCommander);
      const curStars = getStashItemStars(activeCommander);
      const forgedStar = Math.max(curStars[idxA] ?? 1, curStars[idxB] ?? 1);
      const nextStash = activeCommander.items.filter((_, i) => i !== idxA && i !== idxB);
      const nextStars = curStars.filter((_, i) => i !== idxA && i !== idxB);
      nextStash.unshift(forged);
      nextStars.unshift(forgedStar);
      updateActiveCommander((c) => ({ ...c, items: nextStash, itemStars: nextStars }));
      setSelectedItemIdx(0);
      incrementChallengeCounter('dailyForges', 1);
      if (isRelicTransmute) {
        sfx.relic();
        flashBanner('Mythic Relic Forged!', ITEMS[forged].name, 'relic');
        showToast(`Transmuted into Mythic Relic: ${ITEMS[forged].name}! Click any hero to equip.`);
      } else {
        sfx.merge();
        flashBanner('Item Forged!', ITEMS[forged].name, 'merge');
        showToast(`Forged ${ITEMS[forged].name} in Bag! Click a hero to equip.`);
      }
    },
    [phase, activeCommander, round, pushUndo, updateActiveCommander, incrementChallengeCounter, flashBanner, showToast]
  );

  const upgradeStashItem = useCallback(
    (itemIdx: number) => {
      if (phase !== 'PREP' || !activeCommander) return;
      const itemId = activeCommander.items[itemIdx];
      if (!itemId) return;
      const stars = getStashItemStars(activeCommander);
      const curStar = stars[itemIdx] ?? 1;
      if (curStar >= MAX_ITEM_STAR) {
        showToast(`${ITEMS[itemId]?.name ?? 'Item'} is already at ★${MAX_ITEM_STAR}!`);
        return;
      }
      const cost = getItemUpgradeCost(curStar);
      if (activeCommander.gold < cost) {
        sfx.error();
        showToast(`Need ${cost}g to temper ${ITEMS[itemId]?.name ?? 'item'} to ★${curStar + 1}.`);
        return;
      }
      pushUndo(activeCommander);
      const nextStar = curStar + 1;
      const nextStars = [...stars];
      nextStars[itemIdx] = nextStar;
      updateActiveCommander((c) => ({ ...c, gold: c.gold - cost, itemStars: nextStars }));
      sfx.merge();
      flashBanner(`Gear Tempered ★${nextStar}!`, `${ITEMS[itemId]?.name ?? itemId} ★${nextStar}`, 'relic');
      showToast(`Tempered ${ITEMS[itemId]?.name ?? itemId} to ★${nextStar}!`);
    },
    [phase, activeCommander, pushUndo, updateActiveCommander, flashBanner, showToast]
  );

  const upgradeEquippedItem = useCallback(
    (uid: string, equipIdx: number) => {
      if (phase !== 'PREP' || !activeCommander) return;
      const unit = activeCommander.units.find((u) => u.uid === uid);
      if (!unit) return;
      const itemId = unit.items[equipIdx];
      if (!itemId) return;
      const uStars = getUnitItemStars(unit);
      const curStar = uStars[equipIdx] ?? 1;
      if (curStar >= MAX_ITEM_STAR) {
        showToast(`${ITEMS[itemId]?.name ?? 'Item'} is already ★${MAX_ITEM_STAR}!`);
        return;
      }
      const cost = getItemUpgradeCost(curStar);
      if (activeCommander.gold < cost) {
        sfx.error();
        showToast(`Need ${cost}g to temper ${ITEMS[itemId]?.name ?? 'item'} to ★${curStar + 1}.`);
        return;
      }
      pushUndo(activeCommander);
      const nextStar = curStar + 1;
      const nextStars = [...uStars];
      nextStars[equipIdx] = nextStar;
      updateActiveCommander((c) => ({
        ...c,
        gold: c.gold - cost,
        units: c.units.map((u) => (u.uid === uid ? { ...u, itemStars: nextStars } : u)),
      }));
      sfx.merge();
      flashBanner(`Gear Tempered ★${nextStar}!`, `${ITEMS[itemId]?.name ?? itemId} ★${nextStar}`, 'relic');
      showToast(`Tempered ${ITEMS[itemId]?.name ?? itemId} on ${CHAMP_BY_ID[unit.defId]?.name} to ★${nextStar}!`);
    },
    [phase, activeCommander, pushUndo, updateActiveCommander, flashBanner, showToast]
  );

  const unequipUnitItem = useCallback(
    (uid: string, equipIdx: number) => {
      if (phase !== 'PREP' || !activeCommander) return;
      const unit = activeCommander.units.find((u) => u.uid === uid);
      if (!unit) return;
      const itemId = unit.items[equipIdx];
      if (!itemId) return;
      pushUndo(activeCommander);
      const uStars = getUnitItemStars(unit);
      const star = uStars[equipIdx] ?? 1;
      const nextItems = unit.items.filter((_, i) => i !== equipIdx);
      const nextUnitStars = uStars.filter((_, i) => i !== equipIdx);
      updateActiveCommander((c) => ({
        ...c,
        items: [itemId, ...c.items],
        itemStars: [star, ...getStashItemStars(c)],
        units: c.units.map((u) =>
          u.uid === uid ? { ...u, items: nextItems, itemStars: nextUnitStars } : u
        ),
      }));
      sfx.click();
      showToast(`Unequipped ${ITEMS[itemId]?.name ?? itemId} back to Bag.`);
    },
    [phase, activeCommander, pushUndo, updateActiveCommander, showToast]
  );

  const equipItemOnUnit = useCallback(
    (itemIdx: number, uid: string) => {
      if (phase !== 'PREP' || !activeCommander) return;
      const itemId = activeCommander.items[itemIdx];
      const unit = activeCommander.units.find((u) => u.uid === uid);
      if (!itemId || !unit) return;

      const stashStars = getStashItemStars(activeCommander);
      const incomingStar = stashStars[itemIdx] ?? 1;
      const nextStash = activeCommander.items.filter((_, idx) => idx !== itemIdx);
      const nextStashStars = stashStars.filter((_, idx) => idx !== itemIdx);
      const nextItems = [...unit.items];
      const nextItemStars = [...getUnitItemStars(unit)];

      // Auto-forge if unit already holds a base component and we equip another base component
      let forgedName: string | null = null;
      if (ITEMS[itemId].isComponent) {
        const existingCompIdx = nextItems.findIndex((it) => ITEMS[it].isComponent);
        if (existingCompIdx !== -1) {
          const result = findRecipeResult(nextItems[existingCompIdx], itemId);
          if (result) {
            nextItems[existingCompIdx] = result;
            nextItemStars[existingCompIdx] = Math.max(nextItemStars[existingCompIdx] ?? 1, incomingStar);
            forgedName = ITEMS[result].name;
          } else if (nextItems.length < MAX_UNIT_ITEMS) {
            nextItems.push(itemId);
            nextItemStars.push(incomingStar);
          } else {
            sfx.error();
            showToast(`Unit already holds ${MAX_UNIT_ITEMS} items.`);
            return;
          }
        } else if (nextItems.length < MAX_UNIT_ITEMS) {
          nextItems.push(itemId);
          nextItemStars.push(incomingStar);
        } else {
          sfx.error();
          showToast(`Unit already holds ${MAX_UNIT_ITEMS} items.`);
          return;
        }
      } else {
        if (nextItems.length >= MAX_UNIT_ITEMS) {
          sfx.error();
          showToast(`Unit already holds ${MAX_UNIT_ITEMS} items.`);
          return;
        }
        nextItems.push(itemId);
        nextItemStars.push(incomingStar);
      }

      pushUndo(activeCommander);
      updateActiveCommander((c) => ({
        ...c,
        items: nextStash,
        itemStars: nextStashStars,
        units: c.units.map((u) =>
          u.uid === uid ? { ...u, items: nextItems, itemStars: nextItemStars } : u
        ),
      }));
      setSelectedItemIdx(null);
      if (forgedName) {
        sfx.merge();
        incrementChallengeCounter('dailyForges', 1);
        flashBanner('Auto-Forged Gear!', `${forgedName} on ${CHAMP_BY_ID[unit.defId]?.name}`, 'merge');
        showToast(`Forged ${forgedName} on ${CHAMP_BY_ID[unit.defId]?.name}!`);
      } else {
        sfx.buy();
        if (RELIC_ITEMS.includes(itemId)) {
          flashBanner('Relic Equipped!', ITEMS[itemId].name, 'relic');
        }
        showToast(`Equipped ${ITEMS[itemId].name}.`);
      }
    },
    [phase, activeCommander, pushUndo, updateActiveCommander, incrementChallengeCounter, flashBanner, showToast]
  );

  const pullArmoryItem = useCallback(
    (itemId: ItemId) => {
      if (phase !== 'PREP' || !activeCommander) return;
      const targetUnit = selectedUnitUid
        ? activeCommander.units.find((u) => u.uid === selectedUnitUid) ?? null
        : null;
      if (!consumeArmoryItem(itemId)) {
        sfx.error();
        showToast('Item unavailable in Vault Armory.');
        return;
      }
      pushUndo(activeCommander, itemId);
      if (targetUnit && targetUnit.items.length < MAX_UNIT_ITEMS) {
        sfx.merge();
        updateActiveCommander((c) => ({
          ...c,
          units: c.units.map((u) =>
            u.uid === targetUnit.uid
              ? {
                  ...u,
                  items: [...u.items, itemId],
                  itemStars: [...getUnitItemStars(u), 1],
                }
              : u
          ),
        }));
        showToast(
          `Equipped ${ITEMS[itemId]?.name ?? itemId} from Armory onto ${CHAMP_BY_ID[targetUnit.defId]?.name}!`
        );
      } else {
        sfx.buy();
        updateActiveCommander((c) => ({
          ...c,
          items: [itemId, ...c.items],
          itemStars: [1, ...getStashItemStars(c)],
        }));
        setForgeTab('stash');
        setSelectedItemIdx(0);
        flashBanner('Vault Relic Ready!', `${ITEMS[itemId]?.name ?? itemId} — Click any hero`, 'relic');
        showToast(`Holding ${ITEMS[itemId]?.name ?? itemId} in Match Bag — click any hero on Rows 4–6 to equip!`);
      }
    },
    [phase, activeCommander, selectedUnitUid, consumeArmoryItem, pushUndo, updateActiveCommander, flashBanner, showToast]
  );

  // --- COMBAT START & RESOLUTION ---
  const launchCombat = useCallback(() => {
    const p1 = commanders[0];
    if (!p1) return;

    // Auto-deploy bench units if player left board empty
    let cmdsCopy = [...commanders];
    const autoDeployIfEmpty = (cmd: CommanderState): CommanderState => {
      const onBoard = cmd.units.filter((u) => u.boardPos !== null);
      if (onBoard.length > 0 || cmd.units.length === 0) return cmd;
      const first = cmd.units[0];
      return {
        ...cmd,
        bench: cmd.bench.map((id) => (id === first.uid ? null : id)),
        units: cmd.units.map((u) =>
          u.uid === first.uid ? { ...u, boardPos: { row: 4, col: 2 }, benchSlot: null } : u
        ),
      };
    };

    cmdsCopy[0] = autoDeployIfEmpty(cmdsCopy[0]);
    if (mode === 'versus') {
      cmdsCopy[1] = autoDeployIfEmpty(cmdsCopy[1]);
    }
    setCommanders(cmdsCopy);

    const baseTeamA = cmdsCopy[0].units.filter((u) => u.boardPos !== null);
    setPreviousFormation(
      baseTeamA.map((u) => ({ uid: u.uid, row: u.boardPos!.row, col: u.boardPos!.col }))
    );
    const teamA = [...baseTeamA];
    // Co-op Ally sends a reinforcement hero on tough PvE boss waves (R5 & R10)
    if (coopAlly && mode === 'solo' && isPvERound(round) && round >= 5) {
      const occ = new Set(teamA.map((u) => `${u.boardPos!.row},${u.boardPos!.col}`));
      let rPos = { row: 4, col: 0 };
      for (const r of [4, 5, 3]) {
        for (let c = 0; c < BOARD_SIZE; c++) {
          if (!occ.has(`${r},${c}`)) {
            rPos = { row: r, col: c };
            occ.add(`${r},${c}`);
            break;
          }
        }
        if (rPos.row !== 4 || rPos.col !== 0) break;
      }
      teamA.push({
        uid: `coop_ally_${round}`,
        defId: round >= 10 ? 'sun_titan' : 'iron_guard',
        star: 2,
        items: round >= 10 ? ['aegis'] : [],
        boardPos: rPos,
        benchSlot: null,
      });
    }
    const teamB =
      mode === 'versus'
        ? cmdsCopy[1].units.filter((u) => u.boardPos !== null)
        : enemyPreview;

    const augA = cmdsCopy[0].augments;
    const augB = mode === 'versus' ? cmdsCopy[1].augments : [];

    combatTraitsRef.current = {
      a: getActiveTraitCounts(teamA),
      b: getActiveTraitCounts(teamB),
    };
    resolvedRef.current = false;

    const snap = initCombat(teamA, teamB, augA, augB, mode === 'versus');
    if (round === 1 && !preferences.dismissedHints.includes('ch_first_match_coach')) {
      updatePreferences({
        dismissedHints: [...preferences.dismissedHints, 'ch_first_match_coach'].slice(-30),
      });
    }
    setCombatSnap(snap);
    setCombatPaused(false);
    setSelectedUnitUid(null);
    setConfirmSellUnitUid(null);
    setSelectedItemIdx(null);
    setPlacementUndoStack([]);
    setRightTab('damage');
    setActivePlayerIdx(0);
    setPhase('COMBAT');
    const vsArch = activeArchetypeId ? AI_ARCHETYPE_BY_ID[activeArchetypeId] : null;
    flashBanner(
      'Combat Engaged',
      vsArch ? `Round ${round} · vs ${vsArch.name}` : `Round ${round} Resolution`,
      'combat'
    );
    sfx.cast();
  }, [commanders, mode, enemyPreview, coopAlly, round, activeArchetypeId, flashBanner, preferences.dismissedHints, updatePreferences]);

  const handleReadyClicked = useCallback(() => {
    if (mode === 'versus' && activePlayerIdx === 0) {
      sfx.click();
      setSelectedUnitUid(null);
      setSelectedItemIdx(null);
      setPhase('HANDOFF_P2');
      return;
    }
    launchCombat();
  }, [mode, activePlayerIdx, launchCombat]);

  // Prep timer countdown (optional)
  useEffect(() => {
    if (phase !== 'PREP' || !usePrepTimer) return;
    const timer = window.setInterval(() => {
      setPrepSeconds((s) => {
        if (s <= 1) {
          handleReadyClicked();
          return 35;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, usePrepTimer, handleReadyClicked]);

  // Keyboard shortcuts during PREP & COMBAT (user-remappable via Accessibility settings)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      const kb = preferences.motor.keybinds;
      const raw = e.key === ' ' ? ' ' : e.key.toLowerCase();
      if (raw === 'escape' && showNewGameConfirm) {
        setShowNewGameConfirm(false);
        return;
      }
      if (phase === 'COMBAT' && raw === kb.pause) {
        e.preventDefault();
        setCombatPaused((p) => !p);
        return;
      }
      if (phase !== 'PREP') return;
      if (raw === kb.roll.toLowerCase() || raw === 'd') rerollShop();
      else if (raw === kb.buyXp.toLowerCase()) buyXp();
      else if (raw === kb.lockShop.toLowerCase()) toggleLockShop();
      else if (raw === '1' || raw === '2' || raw === '3' || raw === '4' || raw === '5') {
        buyChampion(Number(raw) - 1);
      }
      else if (raw === 'e' && selectedUnitUid) sellUnit(selectedUnitUid);
      else if (raw === 'escape') {
        setSelectedUnitUid(null);
        setSelectedItemIdx(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, preferences.motor.keybinds, rerollShop, buyXp, toggleLockShop, buyChampion, sellUnit, selectedUnitUid, showNewGameConfirm]);

  // Combat Simulation Loop
  useEffect(() => {
    if (phase !== 'COMBAT' || !combatSnap || combatPaused || combatSnap.winner) return;

    const tickMs = 60;
    const id = window.setInterval(() => {
      setCombatSnap((prev) => {
        if (!prev || prev.winner || !combatTraitsRef.current) return prev;
        const dt = (tickMs / 1000) * combatSpeed;
        const { snapshot, soundEvents } = stepCombat(
          prev,
          dt,
          combatTraitsRef.current.a,
          combatTraitsRef.current.b
        );
        // Throttle sound bursts cleanly
        if (soundEvents.includes('crit')) sfx.crit();
        else if (soundEvents.includes('cast')) sfx.cast();
        else if (soundEvents.includes('faint')) sfx.faint();
        else if (soundEvents.includes('hit') && Math.random() < 0.35) sfx.hit();
        return snapshot;
      });
    }, tickMs);

    return () => window.clearInterval(id);
  }, [phase, combatPaused, combatSpeed, combatSnap?.winner]);

  // Resolve combat outcome & apply surviving-unit damage to losing player's HP
  useEffect(() => {
    if (phase !== 'COMBAT' || !combatSnap || !combatSnap.winner || resolvedRef.current) return;
    resolvedRef.current = true;

    const winner = combatSnap.winner;
    const pve = mode === 'siege' || (mode === 'solo' && isPvERound(round));
    const opponentName =
      mode === 'versus'
        ? 'Player 2'
        : mode === 'ladder' && activeArchetypeId
        ? AI_ARCHETYPE_BY_ID[activeArchetypeId].name
        : mode === 'siege'
        ? BOSS_SIEGE_NAMES[((round - 1) % 12) + 1] ?? 'Eternal Sovereign'
        : pve
        ? round === 1
          ? 'Raider Camp'
          : round === 5
          ? 'Vault Golems'
          : round >= 15
          ? 'Citadel Vanguard'
          : 'Ash Drake'
        : commanders.find((c) => c.id === currentOpponentId)?.name ?? 'Rival';

    const lootDropped: ItemId[] = [];
    if (mode === 'siege' && winner !== 'b') {
      if (round >= 2) {
        lootDropped.push(RELIC_ITEMS[(round - 2) % RELIC_ITEMS.length]);
      } else {
        lootDropped.push(COMPONENT_ITEMS[Math.floor(Math.random() * COMPONENT_ITEMS.length)]);
      }
      if (round >= 6 && round % 2 === 0) {
        lootDropped.push(COMPONENT_ITEMS[Math.floor(Math.random() * COMPONENT_ITEMS.length)]);
      }
    } else if (mode === 'ladder' && winner !== 'b') {
      lootDropped.push(COMPONENT_ITEMS[Math.floor(Math.random() * COMPONENT_ITEMS.length)]);
      if (round >= 4) lootDropped.push(COMPONENT_ITEMS[Math.floor(Math.random() * COMPONENT_ITEMS.length)]);
      if (round % 5 === 0) {
        lootDropped.push(RELIC_ITEMS[(Math.floor(round / 5) + round) % RELIC_ITEMS.length]);
      }
    } else if (pve && winner !== 'b') {
      lootDropped.push(COMPONENT_ITEMS[Math.floor(Math.random() * COMPONENT_ITEMS.length)]);
      if (round >= 5) lootDropped.push(COMPONENT_ITEMS[Math.floor(Math.random() * COMPONENT_ITEMS.length)]);
      if (round % 10 === 0) {
        lootDropped.push(RELIC_ITEMS[(Math.floor(round / 10) + round) % RELIC_ITEMS.length]);
      }
    } else if (!pve && (round % 3 === 0 || round >= 8)) {
      lootDropped.push(COMPONENT_ITEMS[Math.floor(Math.random() * COMPONENT_ITEMS.length)]);
    }

    let damageBreakdown = null;
    if (winner === 'b') {
      damageBreakdown = calculatePlayerDamage(
        combatSnap,
        round,
        'a',
        commanders[0].name,
        commanders[0].hp
      );
      sfx.roundLose();
    } else if (winner === 'a' && mode === 'versus') {
      damageBreakdown = calculatePlayerDamage(
        combatSnap,
        round,
        'b',
        commanders[1].name,
        commanders[1].hp
      );
      sfx.roundWin();
    } else {
      sfx.roundWin();
    }

    const computeIncome = (cmd: CommanderState, wonRound: boolean) => {
      const base = round <= 3 ? 9 : round >= 10 ? 10 : 8;
      const interest = Math.min(5, Math.floor(cmd.gold / 10));
      const newStreak = wonRound ? (cmd.streak > 0 ? cmd.streak + 1 : 1) : cmd.streak < 0 ? cmd.streak - 1 : -1;
      const absStreak = Math.abs(newStreak);
      const streakBonus = absStreak >= 5 ? 3 : absStreak >= 3 ? 2 : absStreak >= 2 ? 1 : 0;
      const defeatBonus = !wonRound && absStreak >= 2 ? 1 : 0;
      const victory = wonRound ? 2 : 0;
      return { base, interest, streak: streakBonus + defeatBonus, victory, newStreak };
    };

    const p1Income = computeIncome(commanders[0], winner === 'a');
    let p1HealthGained = { levelBonus: 0, winBonus: 0, pveBonus: 0, coopBonus: 0, total: 0 };
    const isTenRunMilestone = round % 10 === 0 && winner === 'a' && mode !== 'versus';
    const shrineAvailable = (pve || isTenRunMilestone || (mode === 'ladder' && round % 5 === 0)) && winner !== 'b';

    const nextCommanders = commanders.map((cmd, idx) => {
      if (idx === 0) {
        const lost = winner === 'b';
        const dmg = lost && damageBreakdown?.loserTeam === 'a' ? damageBreakdown.totalDamage : 0;
        const hpFloor = difficulty === 'practice' ? 1 : 0;
        const postDmgHp = Math.max(hpFloor, cmd.hp - dmg);
        const totalGold = p1Income.base + p1Income.interest + p1Income.streak + p1Income.victory;
        // Health gains: +2 HP on NPC win, +6 HP on PvE clear, +3 HP Co-op Ally, +20 HP & +10 Max HP every 10th run
        const winBonus = !lost && !pve && winner === 'a' && postDmgHp > 0 ? 2 : 0;
        const pveBonus = (pve && winner !== 'b' && postDmgHp > 0 ? 6 : 0) + (isTenRunMilestone && postDmgHp > 0 ? 20 : 0);
        const milestoneMaxHpBonus = isTenRunMilestone && postDmgHp > 0 ? 10 : 0;
        const coopHeal =
          coopAlly && mode === 'solo' && round % 2 === 0 && postDmgHp > 0 && postDmgHp < cmd.maxHp - 5
            ? 3
            : 0;
        const coopGold =
          coopAlly && mode === 'solo' && round % 2 === 0 && coopHeal === 0 ? 3 : 0;
        const beforeLevel = cmd.level;
        const upgradedMaxHp = cmd.maxHp + milestoneMaxHpBonus;
        const hpWithRoundHeal =
          postDmgHp > 0 ? Math.min(upgradedMaxHp, postDmgHp + winBonus + pveBonus + coopHeal) : 0;

        const p1Roll = cmd.shopLocked ? { shop: cmd.shop, dryRolls: cmd.dryRolls ?? 0 } : rollAssistedShop(cmd);
        const refreshed = addXpToCommander(
          {
            ...cmd,
            maxHp: upgradedMaxHp,
            hp: hpWithRoundHeal,
            eliminated: postDmgHp <= 0,
            eliminatedRound: postDmgHp <= 0 ? round : cmd.eliminatedRound,
            gold: cmd.gold + totalGold + coopGold,
            streak: p1Income.newStreak,
            wins: cmd.wins + (winner === 'a' ? 1 : 0),
            losses: cmd.losses + (lost ? 1 : 0),
            items: [...cmd.items, ...lootDropped],
            itemStars: [...getStashItemStars(cmd), ...lootDropped.map(() => 1)],
            shop: p1Roll.shop,
            dryRolls: p1Roll.dryRolls,
            shopLocked: false,
            freeRerolls: lost ? cmd.freeRerolls + 1 : cmd.freeRerolls,
          },
          4
        );
        const levelBonus = Math.max(0, refreshed.level - beforeLevel) * 4;
        const actualTotal = Math.max(0, refreshed.hp - postDmgHp);
        p1HealthGained = {
          levelBonus,
          winBonus,
          pveBonus,
          coopBonus: coopHeal,
          total: actualTotal,
        };
        return refreshed;
      }

      if (mode === 'versus' && idx === 1) {
        const lost = winner === 'a';
        const dmg = lost && damageBreakdown?.loserTeam === 'b' ? damageBreakdown.totalDamage : 0;
        const newHp = Math.max(0, cmd.hp - dmg);
        const inc = computeIncome(cmd, winner === 'b');
        const totalGold = inc.base + inc.interest + inc.streak + inc.victory;
        const p2Roll = cmd.shopLocked ? { shop: cmd.shop, dryRolls: cmd.dryRolls ?? 0 } : rollAssistedShop(cmd);
        return addXpToCommander(
          {
            ...cmd,
            hp: newHp,
            eliminated: newHp <= 0,
            eliminatedRound: newHp <= 0 ? round : cmd.eliminatedRound,
            gold: cmd.gold + totalGold,
            streak: inc.newStreak,
            wins: cmd.wins + (winner === 'b' ? 1 : 0),
            losses: cmd.losses + (lost ? 1 : 0),
            items: [...cmd.items, ...lootDropped],
            itemStars: [...getStashItemStars(cmd), ...lootDropped.map(() => 1)],
            shop: p2Roll.shop,
            dryRolls: p2Roll.dryRolls,
            shopLocked: false,
          },
          4
        );
      }

      // Simulate AI rivals fighting each other in Solo Lobby
      if (!cmd.eliminated && mode === 'solo') {
        const aiDmg = cmd.id === currentOpponentId && winner === 'a'
          ? Math.max(5, calculatePlayerDamage(combatSnap, round, 'b', cmd.name, cmd.hp).totalDamage)
          : Math.random() < 0.48
          ? 6 + Math.floor(Math.random() * (4 + round))
          : 0;
        const newHp = Math.max(0, cmd.hp - aiDmg);
        return {
          ...cmd,
          hp: newHp,
          eliminated: newHp <= 0,
          eliminatedRound: newHp <= 0 ? round : cmd.eliminatedRound,
          wins: cmd.wins + (aiDmg === 0 ? 1 : 0),
          losses: cmd.losses + (aiDmg > 0 ? 1 : 0),
        };
      }
      if (!cmd.eliminated && mode === 'ladder' && cmd.id === currentOpponentId && winner === 'a') {
        return {
          ...cmd,
          hp: 0,
          eliminated: true,
          eliminatedRound: round,
          losses: cmd.losses + 1,
        };
      }
      return cmd;
    });

    setCommanders(nextCommanders);
    setShrineClaimed(false);

    // Record per-unit Mastery telemetry, active synergies, Archetype clear & Formation stats
    const allyCombatUnits = combatSnap.units.filter((u) => u.team === 'a');
    const allyOwnedBoard = commanders[0]?.units.filter((u) => u.boardPos !== null) ?? [];
    const activeTraitIds = combatTraitsRef.current
      ? (Object.keys(TRAITS) as TraitId[]).filter(
          (t) => getTraitTierIndex(t, combatTraitsRef.current!.a[t]) >= 0
        )
      : [];
    const totalEquippedCount = allyOwnedBoard.reduce((s, u) => s + u.items.length, 0);
    recordCombatMastery({
      won: winner === 'a',
      units: allyCombatUnits.map((u) => ({
        defId: u.defId,
        star: u.star,
        damageDealt: u.damageDealt,
        healingDone: u.healingDone,
        shieldsGranted: u.shieldsGranted,
        kills: u.kills,
        items: u.items,
      })),
      activeTraits: activeTraitIds,
      archetypeId: activeArchetypeId,
      totalBoardItems: totalEquippedCount,
    });
    if (mode === 'ladder' && winner === 'a' && activeArchetypeId) {
      completeLadderArchetype(activeArchetypeId);
    }
    if (activeFormationName) {
      recordFormationPerformance(activeFormationName, winner === 'a');
    }

    const enemyCombatUnits = combatSnap.units.filter((u) => u.team === 'b');
    const allyMvp = [...allyCombatUnits].sort((a, b) => b.damageDealt - a.damageDealt)[0];
    const enemyMvp = [...enemyCombatUnits].sort((a, b) => b.damageDealt - a.damageDealt)[0];
    const hasFrontTank = allyOwnedBoard.some((u) => getChampionRole(u.defId) === 'Tank');
    const hasStarUpgrade = allyOwnedBoard.some((u) => u.star >= 2);
    const unequippedStash = commanders[0]?.items.length ?? 0;

    const outcomeAnalysis: RoundSummary['outcomeAnalysis'] =
      winner === 'a'
        ? {
            headline: allyMvp ? `${allyMvp.name} led your victory` : 'Your squad held the line',
            reasons: [
              `${combatSnap.survivingA} ally hero(es) survived in ${combatSnap.elapsed.toFixed(1)}s`,
              allyMvp
                ? `${allyMvp.name} (★${allyMvp.star}) dealt ${allyMvp.damageDealt} damage${
                    activeTraitIds.length > 0 ? ` with ${activeTraitIds.length} active synergy(s)` : ''
                  }`
                : 'Balanced damage across your lineup',
            ],
            nextStepTip:
              unequippedStash >= 2
                ? 'Tip: You still have items in your Stash—equip or fuse two base items on your carry.'
                : 'Tip: Hold gold for +10% interest thresholds (10g/20g/30g) or hunt matching pairs for ★2.',
          }
        : {
            headline: enemyMvp
              ? `${enemyMvp.name} broke through your squad`
              : winner === 'draw'
              ? 'Time expired in a stalemate'
              : 'Enemy squad outlasted yours',
            reasons: [
              `${combatSnap.survivingB} enemy unit(s) remained standing (${combatSnap.elapsed.toFixed(1)}s)`,
              enemyMvp
                ? `${enemyMvp.name} (★${enemyMvp.star}) dealt ${enemyMvp.damageDealt} damage to your team`
                : 'Your frontline fell before your backline could finish the fight',
            ],
            nextStepTip:
              unequippedStash >= 1
                ? 'Next step: Equip the item(s) sitting in your Stash onto a hero—even one item swings close fights.'
                : !hasFrontTank
                ? 'Next step: Put a Tank on Row 4 (Frontline) so enemy melee units do not rush your ranged heroes.'
                : !hasStarUpgrade && round >= 3
                ? 'Next step: Buy matching copies in the Shop (or Reroll for 2g) to fuse a ★2 hero upgrade.'
                : activeTraitIds.length === 0 && allyOwnedBoard.length >= 2
                ? 'Next step: Pair two heroes who share a trait (e.g. Vanguard or Arcanist) to unlock team bonuses.'
                : 'Next step: Check the Scout tab to see where enemy carries sit, then click Coach to optimize placement.',
          };

    const summary: RoundSummary = {
      round,
      opponentName,
      isPvE: pve,
      winner,
      damageToPlayer: damageBreakdown,
      goldEarned: {
        base: p1Income.base,
        interest: p1Income.interest,
        streak: p1Income.streak,
        victory: p1Income.victory,
      },
      lootDropped,
      healthGained: p1HealthGained.total > 0 ? p1HealthGained : undefined,
      shrineAvailable,
      outcomeAnalysis,
      unitStats: combatSnap.units.map((u) => ({
        name: u.name,
        defId: u.defId,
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
      })),
      log: combatSnap.log,
    };

    const roundAllyDmg = combatSnap.units
      .filter((u) => u.team === 'a')
      .reduce((s, u) => s + u.damageDealt, 0);
    totalMatchDmgRef.current += roundAllyDmg;
    const p1After = nextCommanders[0];
    roundReplaysRef.current = [
      ...roundReplaysRef.current,
      {
        round,
        opponentName,
        winner,
        hpAfter: p1After?.hp ?? 0,
        damageTaken: winner === 'b' ? (damageBreakdown?.totalDamage ?? 0) : 0,
        totalDamageDealt: roundAllyDmg,
        units: combatSnap.units.map((u) => ({
          name: u.name,
          defId: u.defId,
          team: u.team,
          star: u.star,
          row: Math.round(u.row),
          col: Math.round(u.col),
          damageDealt: u.damageDealt,
          healingDone: u.healingDone,
          alive: u.alive,
          items: u.items,
        })),
        highlights: combatSnap.log.slice(-6),
      },
    ].slice(0, 20);

    if (summaryTimerRef.current) window.clearTimeout(summaryTimerRef.current);
    summaryTimerRef.current = window.setTimeout(() => {
      setRoundSummary(summary);
      setPhase('ROUND_SUMMARY');
    }, 650);
  }, [
    combatSnap,
    phase,
    mode,
    round,
    commanders,
    currentOpponentId,
    coopAlly,
    difficulty,
    activeArchetypeId,
    activeFormationName,
    recordCombatMastery,
    completeLadderArchetype,
    recordFormationPerformance,
  ]);

  const advanceFromSummary = useCallback(() => {
    const p1 = commanders[0];
    const p2 = mode === 'versus' ? commanders[1] : null;
    const aliveAiCount = commanders.filter((c) => !c.isPlayer && !c.eliminated).length;

    const recordSquad = (cmd: CommanderState) =>
      cmd.units
        .filter((u) => u.boardPos !== null)
        .slice(0, 6)
        .map((u) => ({
          name: CHAMP_BY_ID[u.defId]?.name ?? u.defId,
          unitId: u.defId,
          levelOrStar: u.star,
          tier: CHAMP_BY_ID[u.defId]?.cost ?? 1,
        }));

    const finalizeReplayAndRewards = (
      rec: Parameters<typeof recordMatchOutcome>[0],
      cmdForSummary: CommanderState,
      resultLabel: string
    ) => {
      saveMatchRecord(rec);
      const outcome = recordMatchOutcome(
        rec,
        cmdForSummary.units.map((u) => u.defId),
        cmdForSummary.units.flatMap((u) => u.items)
      );
      const onBoard = cmdForSummary.units.filter((u) => u.boardPos !== null);
      const traitCounts = getActiveTraitCounts(onBoard);
      const activeSynCount = (Object.keys(TRAITS) as TraitId[]).filter(
        (t) => getTraitTierIndex(t, traitCounts[t]) >= 0
      ).length;
      let totalShardsEarned = outcome.shards;
      if (dailyChallenge && !isDailyChallengeCompleted(dailyChallenge.dateKey)) {
        markDailyChallengeCompleted(dailyChallenge.dateKey);
        grantBonusShards(
          dailyChallenge.modifier.bonusShards,
          `Daily Run Bounty · ${dailyChallenge.modifier.name}`
        );
        totalShardsEarned += dailyChallenge.modifier.bonusShards;
      }
      setMatchRewardsState({
        xp: outcome.xp,
        shards: totalShardsEarned,
        unitsDeployed: onBoard.length,
        synergiesActivated: activeSynCount,
        damageDealt: totalMatchDmgRef.current,
      });
      saveMatchReplay({
        id: runIdRef.current,
        game: 'crown-hex',
        mode,
        date: new Date().toISOString(),
        result: resultLabel,
        rounds: roundReplaysRef.current,
      });
    };

    if (mode === 'versus' && p2) {
      if (p1.hp <= 0 || p2.hp <= 0) {
        const p1Won = p1.hp >= p2.hp;
        const rec = {
          game: 'crown-hex' as const,
          mode: 'versus' as const,
          result: p1Won ? ('p1-win' as const) : ('p2-win' as const),
          roundReached: round,
          remainingHp: p1Won ? p1.hp : p2.hp,
          damageDealtTotal: totalMatchDmgRef.current,
          squadSummary: recordSquad(p1Won ? p1 : p2),
          winnerLabel: p1Won ? 'Player 1' : 'Player 2',
        };
        finalizeReplayAndRewards(rec, p1Won ? p1 : p2, p1Won ? 'P1 Win' : 'P2 Win');
        setGameOverInfo({
          title: p1Won ? 'Player 1 Wins the Duel' : 'Player 2 Wins the Duel',
          subtitle: `Final HP — P1: ${p1.hp} · P2: ${p2.hp} after ${round} rounds`,
          placement: 1,
          won: true,
        });
        setPhase('GAME_OVER');
        return;
      }
    } else {
      if (p1.hp <= 0) {
        const placement = aliveAiCount + 1;
        const rec = {
          game: 'crown-hex' as const,
          mode: mode === 'siege' ? ('siege' as const) : mode === 'ladder' ? ('ladder' as const) : ('solo' as const),
          result: 'loss' as const,
          placement,
          roundReached: round,
          remainingHp: 0,
          damageDealtTotal: totalMatchDmgRef.current,
          squadSummary: recordSquad(p1),
          winnerLabel: `#${placement} Finish`,
        };
        finalizeReplayAndRewards(rec, p1, `#${placement} Finish`);
        setGameOverInfo({
          title: `Eliminated · #${placement} Place`,
          subtitle: `Survived ${round} rounds with ${p1.wins} wins and ${p1.losses} losses.`,
          placement,
          won: false,
        });
        setPhase('GAME_OVER');
        return;
      }
      if (mode === 'siege' && !endlessMode && round >= 12 && p1.hp > 0) {
        const rec = {
          game: 'crown-hex' as const,
          mode: 'siege' as const,
          result: 'win' as const,
          placement: 1,
          roundReached: round,
          remainingHp: p1.hp,
          damageDealtTotal: totalMatchDmgRef.current,
          squadSummary: recordSquad(p1),
          winnerLabel: 'Boss Siege Cleared',
        };
        finalizeReplayAndRewards(rec, p1, 'Boss Siege Cleared');
        setGameOverInfo({
          title: 'Eternal Sovereign Vanquished!',
          subtitle: `Cleared all 12 Boss Siege waves with ${p1.hp}/${p1.maxHp} HP remaining!`,
          placement: 1,
          won: true,
        });
        setPhase('GAME_OVER');
        return;
      }
      if (mode === 'ladder' && !endlessMode && roundSummary?.winner === 'a' && round >= 10 && p1.hp > 0) {
        const rec = {
          game: 'crown-hex' as const,
          mode: 'ladder' as const,
          result: 'win' as const,
          placement: 1,
          roundReached: round,
          remainingHp: p1.hp,
          damageDealtTotal: totalMatchDmgRef.current,
          squadSummary: recordSquad(p1),
          winnerLabel: 'Ladder Tier 1 Champion',
        };
        finalizeReplayAndRewards(rec, p1, 'Ladder Tier 1 Champion');
        setGameOverInfo({
          title: 'Ladder Tier 1 Conquered!',
          subtitle: `Cleared 10 Tactical Gauntlet runs through Frontier Brackets with ${p1.hp}/${p1.maxHp} HP! Ready for Ladder Tier 2?`,
          placement: 1,
          won: true,
        });
        setPhase('GAME_OVER');
        return;
      }
      if (mode !== 'siege' && mode !== 'ladder' && !endlessMode && aliveAiCount === 0) {
        const rec = {
          game: 'crown-hex' as const,
          mode: 'solo' as const,
          result: 'win' as const,
          placement: 1,
          roundReached: round,
          remainingHp: p1.hp,
          damageDealtTotal: totalMatchDmgRef.current,
          squadSummary: recordSquad(p1),
          winnerLabel: 'Champion (#1)',
        };
        finalizeReplayAndRewards(rec, p1, 'Champion (#1)');
        setGameOverInfo({
          title: 'Victory · #1 Champion',
          subtitle: `Conquered all 7 rival commanders with ${p1.hp}/${p1.maxHp} HP remaining!`,
          placement: 1,
          won: true,
        });
        setPhase('GAME_OVER');
        return;
      }
    }

    const ladderWon = mode !== 'ladder' || roundSummary?.winner === 'a';
    const nextRound = ladderWon ? round + 1 : round;
    const enteringNewLadderTier = mode === 'ladder' && ladderWon && round % 10 === 0;
    let nextCmds = commanders;
    if (enteringNewLadderTier) {
      const nextTierInfo = getLadderTierInfo(nextRound);
      nextCmds = commanders.map((c, idx) =>
        idx === 0
          ? {
              ...c,
              maxHp: c.maxHp + 20,
              hp: Math.min(c.maxHp + 20, c.hp + 35),
              gold: c.gold + 10,
            }
          : { ...c, hp: 100, eliminated: false }
      );
      setCommanders(nextCmds);
      flashBanner(
        `Ladder Tier ${nextTierInfo.tier}: ${nextTierInfo.tierTitle}`,
        '+20 Max HP, +35 HP Restored & +10 Gold!',
        'relic'
      );
    }

    setRound(nextRound);
    setActivePlayerIdx(0);
    setRoundSummary(null);
    setCombatSnap(null);
    setPrepSeconds(35);
    setRightTab('standings');
    const allyBoard = (nextCmds[0] ?? p1).units.filter((u) => u.boardPos !== null);
    prepareEnemyForRound(nextRound, nextCmds, mode, difficulty, allyBoard);

    const shouldOfferBoon =
      ladderWon &&
      (nextRound === 2 ||
        nextRound === 5 ||
        nextRound === 8 ||
        nextRound === 10 ||
        (nextRound > 10 && nextRound % 3 === 0));

    if (shouldOfferBoon) {
      setAugmentChoices(pickRandomAugments());
      setPhase('AUGMENT');
    } else {
      setPhase('PREP');
      if (mode === 'ladder' && !enteringNewLadderTier) {
        const tierInfo = getLadderTierInfo(nextRound);
        const archIdx = tierInfo.isTierBoss
          ? AI_ARCHETYPES.length - 1
          : (tierInfo.runInTier - 1) % AI_ARCHETYPES.length;
        const nextArch = AI_ARCHETYPES[archIdx];
        flashBanner(
          ladderWon
            ? `Tier ${tierInfo.tier} · Run ${tierInfo.runInTier}/10: ${nextArch.name}`
            : `Rematch vs ${nextArch.name}`,
          nextArch.introQuote,
          'prep'
        );
      }
    }
  }, [commanders, mode, endlessMode, round, roundSummary?.winner, difficulty, dailyChallenge, grantBonusShards, prepareEnemyForRound, recordMatchOutcome, flashBanner]);

  const continueEndlessOrNextTier = useCallback(() => {
    const p1 = commanders[0];
    if (!p1) return;
    sfx.merge();
    setEndlessMode(true);
    const nextRound = round + 1;
    const tierInfo = getLadderTierInfo(nextRound);
    const boostedCmds = commanders.map((c, idx) =>
      idx === 0
        ? {
            ...c,
            maxHp: c.maxHp + 20,
            hp: Math.min(c.maxHp + 20, c.hp + 35),
            gold: c.gold + 12,
          }
        : { ...c, hp: 100, eliminated: false }
    );
    setCommanders(boostedCmds);
    setGameOverInfo(null);
    setRoundSummary(null);
    setCombatSnap(null);
    setRound(nextRound);
    setActivePlayerIdx(0);
    setPrepSeconds(35);
    const allyBoard = p1.units.filter((u) => u.boardPos !== null);
    prepareEnemyForRound(nextRound, boostedCmds, mode, difficulty, allyBoard);
    setAugmentChoices(pickRandomAugments());
    setPhase('AUGMENT');
    flashBanner(
      mode === 'ladder' ? `Ladder Tier ${tierInfo.tier}: ${tierInfo.tierTitle}` : 'Endless Horizon Unlocked!',
      '+20 Max HP, +35 HP Restored & Boon Draft!',
      'relic'
    );
  }, [commanders, round, mode, difficulty, prepareEnemyForRound, flashBanner]);

  const chooseAugment = useCallback(
    (aug: AugmentDef) => {
      sfx.merge();
      setCommanders((prev) =>
        prev.map((c, idx) => {
          if (idx !== activePlayerIdx) return c;
          let updated: CommanderState = { ...c, augments: [...c.augments, aug.id] };
          const curStars = getStashItemStars(updated);
          const pushItem = (id: ItemId, star = 1) => {
            updated.items = [...updated.items, id];
            updated.itemStars = [...getStashItemStars(updated), star];
          };
          updated.itemStars = curStars;

          switch (aug.id) {
            case 'crown_boon':
              updated.bonusTeamSize += 1;
              break;
            case 'grand_legion':
              updated.bonusTeamSize += 2;
              updated.gold += 10;
              break;
            case 'golden_vault':
              updated.gold += 18;
              break;
            case 'royal_treasury':
              updated.gold += 28;
              updated.freeRerolls += 4;
              break;
            case 'free_refresh':
              updated.freeRerolls += 6;
              updated.gold += 6;
              break;
            case 'forged_anvil':
              pushItem(COMPONENT_ITEMS[Math.floor(Math.random() * COMPONENT_ITEMS.length)]);
              pushItem(COMPONENT_ITEMS[Math.floor(Math.random() * COMPONENT_ITEMS.length)]);
              pushItem(CRAFTED_ITEMS[Math.floor(Math.random() * CRAFTED_ITEMS.length)]);
              break;
            case 'golden_foundry':
              updated.itemStars = getStashItemStars(updated).map((s) => Math.min(MAX_ITEM_STAR, s + 1));
              updated.units = updated.units.map((u) =>
                u.items.length > 0
                  ? {
                      ...u,
                      itemStars: getUnitItemStars(u).map((s) => Math.min(MAX_ITEM_STAR, s + 1)),
                    }
                  : u
              );
              pushItem(RELIC_ITEMS[Math.floor(Math.random() * RELIC_ITEMS.length)], 2);
              break;
            case 'field_medic':
              updated.hp = Math.min(updated.maxHp, updated.hp + 22);
              break;
            case 'master_artifact':
              pushItem(CRAFTED_ITEMS[Math.floor(Math.random() * CRAFTED_ITEMS.length)]);
              pushItem(RELIC_ITEMS[Math.floor(Math.random() * RELIC_ITEMS.length)]);
              break;
            case 'expedited_xp':
              updated = addXpToCommander(updated, 14);
              break;
            case 'tactician_scroll':
              updated.bonusTeamSize += 1;
              updated = addXpToCommander(updated, 12);
              break;
            case 'endless_growth':
              updated = addXpToCommander(updated, 18);
              updated.gold += 8;
              break;
            case 'star_forger': {
              const upgradeable = [...updated.units]
                .filter((u) => u.star < MAX_UNIT_STAR)
                .sort((a, b) => (CHAMP_BY_ID[b.defId]?.cost ?? 1) - (CHAMP_BY_ID[a.defId]?.cost ?? 1))[0];
              if (upgradeable) {
                updated.units = updated.units.map((u) =>
                  u.uid === upgradeable.uid
                    ? { ...u, star: Math.min(MAX_UNIT_STAR, u.star + 1) as StarRank }
                    : u
                );
              }
              updated.gold += 6;
              break;
            }
            case 'sanctuary_vow':
              updated.maxHp += 25;
              updated.hp = Math.min(updated.maxHp, updated.hp + 30);
              break;
            case 'immortal_fountain':
              updated.maxHp += 40;
              updated.hp = Math.min(updated.maxHp, updated.hp + 50);
              break;
            case 'relic_trove':
              pushItem(RELIC_ITEMS[Math.floor(Math.random() * RELIC_ITEMS.length)], 2);
              pushItem(RELIC_ITEMS[Math.floor(Math.random() * RELIC_ITEMS.length)], 1);
              updated.gold += 15;
              break;
            default:
              break;
          }
          return updated;
        })
      );
      showToast(`Selected ${aug.name}!`);

      if (mode === 'versus' && activePlayerIdx === 0) {
        setActivePlayerIdx(1);
        setAugmentChoices(pickRandomAugments());
        return;
      }
      setActivePlayerIdx(0);
      setPhase('PREP');
    },
    [activePlayerIdx, mode, showToast]
  );

  // --- SETUP SCREEN ---
  if (phase === 'SETUP') {
    return (
      <div className="max-w-[1720px] w-full mx-auto px-2.5 sm:px-4 py-4 space-y-4">
        {/* Compact Header Strip (Matches Relic Blitz) */}
        <div className="panel-surface rounded-xl px-3.5 py-2 shrink-0 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <button
              onClick={onBackToLobby}
              className="p-2 rounded-lg bg-[#141A2E] border border-white/12 hover:border-[#F5B742]/60 text-[#F2EEE4] cursor-pointer transition-colors"
              aria-label="Back to lobby"
              title="Back to Arena Lobby"
            >
              <ArrowLeft size={16} />
            </button>
            <img
              src={ASSETS.crestCrownHex}
              alt="Crown Hex emblem"
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.opacity = '0';
              }}
              className="w-9 h-9 rounded-lg object-cover border border-[#F5B742]/45 shrink-0"
            />
            <div>
              <h1 className="font-display text-xl font-bold text-[#F2EEE4] leading-none">
                Crown Hex
              </h1>
              <div className="text-[11px] text-[#9BA8C7] mt-0.5">
                6×6 Tactical Grid Auto Battler · 23 Champions · 22 Weapons &amp; Relics
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <CosmeticPaletteButton />
            <button
              onClick={() => {
                sfx.click();
                setShowQuickGuide(true);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#1C222D] hover:bg-[#252D3B] border border-[#E7B04B]/40 text-xs font-medium text-[#F2C76E] inline-flex items-center gap-1 cursor-pointer"
              title="Open Strategy Handbook (Traits, Recipes & AI Matchups)"
            >
              <HelpCircle size={13} />
              Handbook
            </button>
          </div>
        </div>

        <section className="card-surface rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 relative min-h-[300px] lg:min-h-[420px]">
            <img
              src={ASSETS.crownHexCard}
              alt="Crown Hex miniature champions on dark stone hex board"
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.opacity = '0';
              }}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D1120] via-[#0D1120]/45 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 space-y-3">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#F5B742]">6×6 Tactical Grid · Forge &amp; Star-Up Arena</div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F2EEE4]">
                  Command the Crown Board
                </h2>
                <p className="text-xs sm:text-sm text-[#C5CEE3] leading-relaxed">
                  Buy champions, stack 3 copies to Star Up, and forge glowing Weapons &amp; Mythic Relics across 6 rows.
                </p>
              </div>
              <div className="grid sm:grid-cols-3 gap-2 text-[11px]">
                <div className="p-2.5 rounded-xl bg-[#141A2E]/90 border border-[#36D399]/30 space-y-0.5">
                  <div className="font-semibold text-[#52E5B0]">1. Front &amp; Back</div>
                  <div className="text-[#C5CEE3] leading-snug">Tanks on Row 4 Frontline, Mages on Rows 5–6.</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#141A2E]/90 border border-[#F5B742]/30 space-y-0.5">
                  <div className="font-semibold text-[#F5B742]">2. 3 Copies Merge</div>
                  <div className="text-[#C5CEE3] leading-snug">Three ★1 heroes merge up to ★5 automatically.</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#141A2E]/90 border border-[#7CE8FF]/30 space-y-0.5">
                  <div className="font-semibold text-[#7CE8FF]">3. Forge Relics</div>
                  <div className="text-[#C5CEE3] leading-snug">2 Parts = Weapon · 2 Weapons = Mythic Relic.</div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#F2EEE4] mb-2.5">Match Mode</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <button
                    onClick={() => { sfx.click(); setMode('solo'); }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      mode === 'solo'
                        ? 'border-[#F5B742] bg-[#F5B742]/12 text-[#F2EEE4]'
                        : 'border-white/12 bg-[#141A2E]/90 text-[#9BA8C7] hover:border-[#F5B742]/50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-xs text-[#F2EEE4]">
                      <Trophy size={14} className="text-[#F5B742]" />
                      Solo Cup
                    </div>
                    <p className="text-[10px] text-[#9BA8C7] mt-1 leading-snug">
                      8-commander lobby &amp; PvE loot.
                    </p>
                  </button>

                  <button
                    onClick={() => { sfx.click(); setMode('ladder'); }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      mode === 'ladder'
                        ? 'border-[#7CE8FF] bg-[#7CE8FF]/12 text-[#F2EEE4]'
                        : 'border-white/12 bg-[#141A2E]/90 text-[#9BA8C7] hover:border-[#7CE8FF]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 font-semibold text-xs text-[#F2EEE4]">
                      <span className="inline-flex items-center gap-1">
                        <Medal size={14} className="text-[#7CE8FF]" />
                        AI Ladder
                      </span>
                    </div>
                    <p className="text-[10px] text-[#7CE8FF] mt-1 leading-snug font-mono">
                      10-Run Tiers · {preferences.qol.ladderClearedTier}/6
                    </p>
                  </button>

                  <button
                    onClick={() => { sfx.click(); setMode('siege'); }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      mode === 'siege'
                        ? 'border-[#FF914D] bg-[#FF914D]/12 text-[#F2EEE4]'
                        : 'border-white/12 bg-[#141A2E]/90 text-[#9BA8C7] hover:border-[#FF914D]/50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-xs text-[#F2EEE4]">
                      <Flame size={14} className="text-[#FF914D]" />
                      Boss Siege
                    </div>
                    <p className="text-[10px] text-[#9BA8C7] mt-1 leading-snug">
                      12 boss waves &amp; Vault Relics.
                    </p>
                  </button>

                  <button
                    onClick={() => { sfx.click(); setMode('versus'); }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      mode === 'versus'
                        ? 'border-[#F5B742] bg-[#F5B742]/12 text-[#F2EEE4]'
                        : 'border-white/12 bg-[#141A2E]/90 text-[#9BA8C7] hover:border-[#F5B742]/50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-xs text-[#F2EEE4]">
                      <Users size={14} className="text-[#F5B742]" />
                      2P Duel
                    </div>
                    <p className="text-[10px] text-[#9BA8C7] mt-1 leading-snug">
                      Local pass-and-play battle.
                    </p>
                  </button>
                </div>
                {mode === 'ladder' && (
                  <div className="mt-2.5 p-2.5 rounded-xl bg-[#141A2E]/90 border border-[#7CE8FF]/30 text-[11px] space-y-1">
                    <div className="font-semibold text-[#7CE8FF]">
                      AI Archetype Gauntlet (6 Strategists)
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[10px]">
                      {AI_ARCHETYPES.map((a) => {
                        const cleared = preferences.qol.defeatedArchetypes.includes(a.id);
                        return (
                          <span
                            key={a.id}
                            className={`px-1.5 py-0.5 rounded border ${
                              cleared
                                ? 'bg-[#36D399]/15 border-[#36D399]/45 text-[#7CECC2]'
                                : 'bg-[#0F1422] border-white/10 text-[#C5CEE3]'
                            }`}
                          >
                            {cleared ? '✓ ' : ''}
                            {a.tier}. {a.name}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-4 py-3 border-y border-white/10">
                <div>
                  <div className="text-sm font-medium text-[#F2EEE4]">Preparation Countdown</div>
                  <div className="text-xs text-[#9BA8C7]">
                    {usePrepTimer ? '35s timer automatically triggers combat' : 'Relaxed pacing — click Start Combat when ready'}
                  </div>
                </div>
                <button
                  onClick={() => { sfx.click(); setUsePrepTimer((v) => !v); }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    usePrepTimer
                      ? 'bg-[#F5B742] text-[#101318]'
                      : 'bg-[#141A2E] text-[#F2EEE4] border border-white/15 hover:border-[#F5B742]/50'
                  }`}
                >
                  {usePrepTimer ? 'Timer On (35s)' : 'Timer Off'}
                </button>
              </div>

              <div>
                <h2 className="font-display text-lg font-semibold text-[#F2EEE4] mb-2.5">
                  Match Difficulty &amp; Starting Gold
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(
                    [
                      { id: 'standard', label: 'Standard', desc: '16g · Lv.2 start' },
                      { id: 'turbo', label: 'Turbo Gold', desc: '26g · Lv.3 start' },
                      { id: 'practice', label: 'Practice', desc: '28g · Cannot KO' },
                      { id: 'veteran', label: 'Veteran AI', desc: 'Tougher AI bots' },
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => {
                        sfx.click();
                        setDifficulty(preset.id);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        difficulty === preset.id
                          ? 'border-[#F5B742] bg-[#F5B742]/12'
                          : 'border-white/12 bg-[#141A2E]/90 hover:border-[#F5B742]/50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#F2EEE4]">{preset.label}</div>
                      <div className="text-[11px] text-[#9BA8C7] mt-0.5">{preset.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {mode === 'solo' && (
                <div className="flex items-center justify-between gap-4 py-2.5 border-t border-white/10">
                  <div>
                    <div className="text-xs font-semibold text-[#F2EEE4]">Co-op Ally Assist</div>
                    <div className="text-[11px] text-[#9BA8C7]">
                      Supply gifts every 2 rounds &amp; allied reinforcement on PvE boss waves
                    </div>
                  </div>
                  <button
                    onClick={() => { sfx.click(); setCoopAlly((v) => !v); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                      coopAlly
                        ? 'bg-[#36D399]/18 border-[#36D399]/60 text-[#7CECC2]'
                        : 'bg-[#141A2E] border-white/12 text-[#C7D0E4]'
                    }`}
                  >
                    {coopAlly ? 'Ally On' : 'Ally Off'}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3 text-center pt-1 rounded-xl bg-[#141A2E]/70 border border-white/10 px-3 py-2">
                <div className="py-1">
                  <div className="font-mono text-lg font-semibold text-[#F5B742] tabular-nums">18</div>
                  <div className="text-[11px] text-[#9BA8C7]">Max Board Slots</div>
                </div>
                <div className="py-1 border-x border-white/10">
                  <div className="font-mono text-lg font-semibold text-[#7CE8FF] tabular-nums">23</div>
                  <div className="text-[11px] text-[#9BA8C7]">Champions</div>
                </div>
                <div className="py-1">
                  <div className="font-mono text-lg font-semibold text-[#36D399] tabular-nums">22</div>
                  <div className="text-[11px] text-[#9BA8C7]">Weapons &amp; Relics</div>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={() => startNewMatch(mode, difficulty)}
                className="flex-1 py-3.5 px-6 rounded-xl retro-cta font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Swords size={18} />
                Start {mode === 'siege' ? 'Boss Siege' : mode === 'ladder' ? 'AI Ladder' : mode === 'solo' ? 'Solo Tournament' : '2P Duel'}
              </button>
              <button
                onClick={() => {
                  sfx.click();
                  setSaveModalMode('load');
                }}
                className="py-3.5 px-5 rounded-xl bg-[#141A2E] hover:bg-[#1E2642] border border-white/15 hover:border-[#F5B742]/50 text-[#F2EEE4] font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
              >
                <FolderOpen size={16} className="text-[#F5B742]" />
                Load Save
              </button>
            </div>
          </div>
        </section>

        {saveModalMode && (
          <SaveLoadModal
            mode={saveModalMode}
            currentGameData={buildSaveData()}
            onLoadSlot={handleLoadEntry}
            onResumeCoopRoom={onResumeCoopRoom}
            onClose={() => setSaveModalMode(null)}
          />
        )}

        <QuickPlayGuide
          game="crown-hex"
          forceOpen={showQuickGuide}
          onClose={() => setShowQuickGuide(false)}
        />
      </div>
    );
  }

  // --- PRIVACY HANDOFF CURTAIN (2P) ---
  if (phase === 'HANDOFF_P2') {
    return (
      <div className="max-w-lg mx-auto px-6 py-20 text-center">
        <div className="modal-frame rounded-2xl p-10 space-y-6">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#E5A93B]/15 border border-[#E5A93B]/40 flex items-center justify-center shadow-[0_0_24px_rgba(229,169,59,0.2)]">
            <Shield size={28} className="text-[#E5A93B]" />
          </div>
          <div>
            <div className="text-xs text-[#C4A86B] font-medium mb-1">Round {round} · 2-Player Local Duel</div>
            <h2 className="font-display text-3xl font-semibold text-[#ECE8DF]">Pass to Player 2</h2>
            <p className="text-sm text-[#A6AEC0] mt-2 leading-relaxed">
              Player 1&apos;s formation is locked. Hand over the screen so Player 2 can draft and position secretly before combat resolves.
            </p>
          </div>
          <button
            onClick={() => {
              sfx.click();
              setActivePlayerIdx(1);
              setPrepSeconds(35);
              setPhase('PREP');
            }}
            className="w-full py-3.5 rounded-xl bg-gradient-to-b from-[#F0BC5A] to-[#D99B2B] hover:from-[#F7CA70] hover:to-[#E5A93B] text-[#11141B] font-semibold text-sm transition-all shadow-[0_6px_18px_rgba(229,169,59,0.28)] cursor-pointer"
          >
            Reveal Player 2 Board
          </button>
        </div>
      </div>
    );
  }

  // --- AUGMENT DRAFT ---
  if (phase === 'AUGMENT' && activeCommander) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14">
        <div className="text-center mb-8">
          <div className="text-xs text-[#C4A86B] font-medium mb-1">
            Round {round} · {activeCommander.name}
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#ECE8DF]">Choose a Tactical Boon</h2>
          <p className="text-sm text-[#A6AEC0] mt-1.5">Pick one permanent advantage for the rest of this match.</p>
        </div>

        <div className="grid sm:grid-cols-3 gap-5">
          {augmentChoices.map((aug) => (
            <button
              key={aug.id}
              onClick={() => chooseAugment(aug)}
              className={`group p-6 rounded-2xl text-left transition-all flex flex-col justify-between min-h-[215px] cursor-pointer hover:-translate-y-1 ${
                aug.tier === 'prismatic'
                  ? 'card-gilded border-[#7CE8FF]/65'
                  : aug.tier === 'gold'
                  ? 'card-gilded'
                  : 'card-surface'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-5">
                  <BoonIcon id={aug.id} tier={aug.tier} size={44} className="shrink-0" />
                  <span
                    className={`text-xs font-medium ${
                      aug.tier === 'prismatic' ? 'text-[#7CE8FF]' : 'text-[#C4A86B]'
                    }`}
                  >
                    {aug.tier === 'prismatic'
                      ? 'Prismatic Tier'
                      : aug.tier === 'gold'
                      ? 'Gold Tier'
                      : 'Silver Tier'}
                  </span>
                </div>
                <h3 className="font-display text-xl font-semibold text-[#ECE8DF] group-hover:text-[#F0BC5A] transition-colors">
                  {aug.name}
                </h3>
                <p className="text-sm text-[#A6AEC0] mt-2 leading-relaxed">{aug.description}</p>
              </div>
              <div className="mt-6 text-xs font-semibold text-[#E5A93B] flex items-center gap-1">
                Select Boon <ChevronRight size={14} />
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (!activeCommander) return null;

  const isCombatView = phase === 'COMBAT' && combatSnap !== null;
  const isSimpleHud = preferences.cognitive.simplifiedUi;
  const activeForgeTab = isSimpleHud ? 'stash' : forgeTab;
  const activeRightTab =
    isSimpleHud && (rightTab === 'scout' || rightTab === 'coach') ? 'standings' : rightTab;
  const odds = SHOP_ODDS[Math.min(MAX_COMMANDER_LEVEL, activeCommander.level)] ?? SHOP_ODDS[1];
  const xpNeeded = XP_TO_NEXT_LEVEL[activeCommander.level] ?? 999;
  const fortifyCost = getHpFortifyCost(activeCommander.hpUpgrades ?? 0);
  const goldInterest = Math.min(5, Math.floor(activeCommander.gold / 10));
  const readyAscends = boardUnits
    .filter((u) => u.star < MAX_UNIT_STAR)
    .map((u) => {
      const def = CHAMP_BY_ID[u.defId];
      const dup = findAscendDuplicate(activeCommander.units, u);
      const cost = getUnitAscendCost(def?.cost ?? 1, u.star, Boolean(dup));
      return { unit: u, def, dup: Boolean(dup), cost };
    })
    .filter((x) => activeCommander.gold >= x.cost)
    .sort((a, b) => {
      if (a.dup !== b.dup) return a.dup ? -1 : 1;
      return a.cost - b.cost;
    });
  const readyAscendIds = new Set(readyAscends.map((x) => x.unit.uid));
  const bestAscend = readyAscends[0] ?? null;
  const ladderTierInfo = mode === 'ladder' ? getLadderTierInfo(round) : null;
  const sortedStandings = [...commanders].sort((a, b) => {
    if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
    if (a.hp !== b.hp) return b.hp - a.hp;
    return b.wins - a.wins;
  });

  const nextOpponentLabel =
    mode === 'versus'
      ? 'Player 2'
      : mode === 'ladder' && activeArchetypeId && ladderTierInfo
      ? `${AI_ARCHETYPE_BY_ID[activeArchetypeId].name} (T${ladderTierInfo.tier} · ${ladderTierInfo.runInTier}/10)`
      : mode === 'siege'
      ? BOSS_SIEGE_NAMES[((round - 1) % 12) + 1] ?? 'Eternal Sovereign'
      : isPvERound(round)
      ? round === 1
        ? 'Raider Camp (PvE)'
        : round === 5
        ? 'Vault Golems (PvE)'
        : round >= 15
        ? 'Citadel Vanguard (PvE)'
        : 'Ash Drake (PvE)'
      : commanders.find((c) => c.id === currentOpponentId)?.name ?? 'Rival';

  const inspectedChamp = inspectUnitDefId ? CHAMP_BY_ID[inspectUnitDefId] : null;
  const selectedUnit = selectedUnitUid
    ? activeCommander.units.find((u) => u.uid === selectedUnitUid) ?? null
    : null;
  const heldStashItemId =
    selectedItemIdx !== null ? activeCommander.items[selectedItemIdx] ?? null : null;

  return (
    <div className="max-w-[1720px] w-full mx-auto px-2.5 sm:px-4 py-1.5 space-y-1.5 lg:h-[calc(100dvh-3.6rem)] lg:overflow-hidden lg:flex lg:flex-col lg:space-y-0 lg:gap-1.5">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[#202736] border border-[#E5A93B]/60 text-xs font-medium text-[#FFF6DC] shadow-xl anim-toast-in whitespace-nowrap">
          {toast}
        </div>
      )}

      {/* Phase / Merge / Relic Celebration Banner */}
      {phaseBanner && (
        <div
          className={`fixed top-28 left-1/2 -translate-x-1/2 z-40 px-5 py-2 rounded-xl border shadow-2xl pointer-events-none text-center anim-toast-in ${
            phaseBanner.tone === 'merge'
              ? 'bg-[#2A2010]/95 border-[#F5B742] text-[#FFE8A3]'
              : phaseBanner.tone === 'relic'
              ? 'bg-[#102633]/95 border-[#7CE8FF] text-[#C8F5FF]'
              : phaseBanner.tone === 'combat'
              ? 'bg-[#2A131A]/95 border-[#F2645D] text-[#FFD7D4]'
              : 'bg-[#141A2E]/95 border-[#5BA4F5] text-[#D8E8FF]'
          }`}
        >
          <div className="text-xs font-display font-bold uppercase tracking-wider">{phaseBanner.title}</div>
          <div className="text-[11px] opacity-90 max-w-xs truncate">{phaseBanner.subtitle}</div>
        </div>
      )}

      {/* Top Match HUD Bar */}
      <div className="panel-surface rounded-xl px-3 py-1.5 shrink-0 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 text-sm min-w-0">
          <button
            onClick={onBackToLobby}
            className="p-1.5 rounded-lg bg-[#141A2E] border border-white/12 hover:border-[#F5B742]/60 text-[#F2EEE4] cursor-pointer shrink-0 transition-colors"
            aria-label="Back to lobby"
            title="Back to Arena Lobby"
          >
            <ArrowLeft size={15} />
          </button>
          <img
            src={ASSETS.crestCrownHex}
            alt="Crown Hex emblem"
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.style.opacity = '0';
            }}
            className="w-8 h-8 rounded-lg object-cover border border-[#F5B742]/45 shrink-0"
          />
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-display font-semibold text-[#ECE8DF]">
              {ladderTierInfo ? `Tier ${ladderTierInfo.tier} · Run ${ladderTierInfo.runInTier}/10` : `Round ${round}`}
            </span>
            <span className="text-[#4B556B]">·</span>
            <span className="text-xs text-[#9BA3B5]">
              {phase === 'PREP'
                ? `${activeCommander.name} Prep`
                : phase === 'COMBAT'
                ? 'Combat Resolution'
                : phase === 'ROUND_SUMMARY'
                ? 'Round Summary'
                : 'Match Finished'}
            </span>
          </div>
          {onlineDuelChallenge && (
            <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#17283D] border border-[#5BA4F5]/45 text-[10px] font-mono font-semibold text-[#9ED0FF] shrink-0">
              Duel · {onlineDuelChallenge.roomCode}
            </span>
          )}
          <span className="hidden sm:inline text-[#4B556B]">·</span>
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#9BA3B5] truncate">
            <span>Next:</span>
            <span className="text-[#ECE8DF] font-medium truncate">{nextOpponentLabel}</span>
          </div>
        </div>

        {/* Player Health Meter & Actions */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#9BA3B5]">HP</span>
            <div className="w-20 sm:w-24 h-2 bg-[#11141B] rounded-full overflow-hidden border border-[#2C3446]">
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${Math.max(0, (activeCommander.hp / activeCommander.maxHp) * 100)}%`,
                  backgroundColor:
                    activeCommander.hp / activeCommander.maxHp > 0.55
                      ? '#34A87F'
                      : activeCommander.hp / activeCommander.maxHp > 0.25
                      ? '#E5A93B'
                      : '#D95353',
                }}
              />
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums text-[#ECE8DF]">
              {activeCommander.hp}/{activeCommander.maxHp}
            </span>
          </div>

          <div
            className="flex items-center gap-1 font-mono text-xs font-semibold text-[#F0BC5A] tabular-nums cursor-help"
            title={`Current gold (${activeCommander.gold}g) + ${goldInterest}g interest per round`}
          >
            <Coins size={14} />
            {activeCommander.gold}g
            <span className="text-[10px] text-[#68D3A8] font-normal">(+{goldInterest}g/rd)</span>
          </div>

          <div
            className="hidden md:flex items-center gap-1.5 font-mono text-xs text-[#D6D9E2] tabular-nums cursor-help"
            title="Deployed heroes on the board / Commander deploy cap (up to 18 full board). Buy XP to deploy more heroes."
          >
            Deployed {boardUnits.length}/{maxTeamSize}
          </div>

          {!isSimpleHud && phase === 'PREP' && (() => {
            const unitWeight = (u: OwnedUnit) => {
              const starW =
                u.star >= 5 ? 14.5 : u.star === 4 ? 9.5 : u.star === 3 ? 6 : u.star === 2 ? 2.8 : 1.2;
              const gearW = u.items.reduce(
                (gs, _, i) => gs + 0.9 * getItemStarMultiplier(u.itemStars?.[i] ?? 1),
                0
              );
              return (CHAMP_BY_ID[u.defId]?.cost ?? 1) * starW + gearW;
            };
            const pPower = boardUnits.reduce((sum, u) => sum + unitWeight(u), 0);
            const ePower = enemyPreview.reduce((sum, u) => sum + unitWeight(u), 0);
            if ((mode !== 'solo' && mode !== 'ladder') || ePower <= 0) return null;
            const advantage = pPower >= ePower * 1.1 ? 'Favored' : pPower >= ePower * 0.85 ? 'Even' : 'Danger';
            const advColor = advantage === 'Favored' ? '#52E5B0' : advantage === 'Even' ? '#FFCB63' : '#FF9E9E';
            return (
              <div
                className="hidden xl:flex items-center gap-1.5 font-mono text-[11px] tabular-nums px-2.5 py-1 rounded-lg bg-[#151A23]/90 border border-white/10 cursor-help"
                title="Estimated combat odds vs next opponent based on hero stars, cost, and equipped items."
              >
                <span className="text-[#A8B1C2]">Matchup:</span>
                <span className="font-semibold" style={{ color: advColor }}>
                  {advantage}
                </span>
              </div>
            );
          })()}

          {phase === 'PREP' && (
            <button
              onClick={handleReadyClicked}
              className="px-4 py-1.5 rounded-lg retro-cta text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
            >
              <Swords size={14} />
              {mode === 'versus' && activePlayerIdx === 0
                ? 'Lock P1 Board'
                : usePrepTimer
                ? `Start Combat (${prepSeconds}s)`
                : 'Start Combat'}
            </button>
          )}

          {phase === 'COMBAT' && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCombatPaused((p) => !p)}
                className="p-1.5 rounded-lg bg-[#1E2532] border border-[#343E4F] text-[#F5F1E8] hover:border-[#E7B04B] cursor-pointer"
                title={combatPaused ? 'Resume Combat' : 'Pause Combat'}
              >
                {combatPaused ? <Play size={14} /> : <Pause size={14} />}
              </button>
              <button
                onClick={() =>
                  setCombatSpeed((s) =>
                    s === 0.5 ? 0.75 : s === 0.75 ? 1 : s === 1 ? 1.5 : s === 1.5 ? 2 : 0.5
                  )
                }
                className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold border flex items-center gap-1 cursor-pointer ${
                  combatSpeed <= 0.75
                    ? 'bg-[#36D399]/18 text-[#7CECC2] border-[#36D399]/45'
                    : combatSpeed >= 1.5
                      ? 'bg-[#E7B04B] text-[#101318] border-[#E7B04B]'
                      : 'bg-[#1E2532] text-[#F5F1E8] border-white/12'
                }`}
                title="Cycle battle speed (0.5x Study Mode to 2x Fast)"
              >
                <FastForward size={13} />
                {combatSpeed}×
              </button>
            </div>
          )}

          <div className="flex items-center gap-1.5 pl-2 border-l border-white/10">
            <button
              onClick={() => {
                sfx.click();
                const next = !isSimpleHud;
                updatePreferences({
                  cognitive: { ...preferences.cognitive, simplifiedUi: next },
                });
                if (next && (rightTab === 'scout' || rightTab === 'coach')) {
                  setRightTab('standings');
                }
                if (next && forgeTab === 'armory') {
                  setForgeTab('stash');
                }
                showToast(
                  next
                    ? 'Simple HUD enabled — showing clean essentials'
                    : 'Full HUD enabled — Scout, Coach, Armory & Lab shown'
                );
              }}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                isSimpleHud
                  ? 'bg-[#36D399]/14 border-[#36D399]/45 text-[#7CECC2] hover:bg-[#36D399]/24'
                  : 'bg-[#E7B04B]/16 border-[#E7B04B]/50 text-[#F4C86A] hover:bg-[#E7B04B]/26'
              }`}
              title={
                isSimpleHud
                  ? 'Simple HUD active — click to unlock Scout, Coach, Armory & Formation Lab'
                  : 'Full HUD active — click to switch to clean Simple HUD'
              }
            >
              {isSimpleHud ? 'Simple HUD' : 'Full HUD'}
            </button>
            <CosmeticPaletteButton />
            <button
              onClick={() => {
                sfx.click();
                setShowQuickGuide(true);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#1C222D] hover:bg-[#252D3B] border border-[#E7B04B]/40 text-xs font-medium text-[#F2C76E] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              title="Open Strategy Handbook (Traits, Recipes & AI Matchups)"
            >
              <HelpCircle size={13} />
              <span className="hidden md:inline">Handbook</span>
            </button>
            {!isSimpleHud && (
              <button
                onClick={() => {
                  sfx.click();
                  setShowCoopModal(true);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-[#1C222D] hover:bg-[#252D3B] border border-white/12 text-xs font-medium text-[#F5F1E8] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                title="Co-op Hub & Squad Codes"
              >
                <Users size={13} className="text-[#36D399]" />
                <span className="hidden md:inline">Co-op</span>
              </button>
            )}
            <button
              onClick={() => {
                sfx.click();
                setSaveModalMode('save');
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#1C222D] hover:bg-[#252D3B] border border-white/12 text-xs font-medium text-[#F5F1E8] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              title="Save Game"
            >
              <Save size={13} className="text-[#E7B04B]" />
              <span className="hidden sm:inline">Save</span>
            </button>
            <button
              onClick={() => {
                sfx.click();
                setSaveModalMode('load');
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#1C222D] hover:bg-[#252D3B] border border-white/12 text-xs font-medium text-[#F5F1E8] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              title="Load Save"
            >
              <FolderOpen size={13} className="text-[#36D399]" />
              <span className="hidden sm:inline">Load</span>
            </button>
            <button
              onClick={() => {
                sfx.click();
                setShowNewGameConfirm(true);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#1C222D] hover:bg-[#252D3B] border border-white/12 text-xs font-medium text-[#F5F1E8] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              title="New Game"
            >
              <RotateCcw size={13} className="text-[#C7D0E4]" />
              <span className="hidden sm:inline">New</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main 3-Column Arena Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-stretch lg:flex-1 lg:min-h-0 min-w-0">
        {/* LEFT COLUMN: Trait Synergies + Item Stash */}
        <aside className="lg:col-span-2 lg:h-full lg:min-h-0 min-w-0 flex flex-col gap-1.5 order-2 lg:order-1">
          {/* Active Traits (compact 2-col grid) */}
          <div className="panel-surface rounded-xl p-2 shrink-0">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-[11px] font-semibold text-[#ECE8DF]">Trait Synergies</h3>
              <span className="text-[10px] text-[#9BA3B5]">Unique</span>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {(Object.keys(TRAITS) as TraitId[])
                .map((id) => ({ trait: TRAITS[id], count: activeTraits[id], tier: getTraitTierIndex(id, activeTraits[id]) }))
                .sort((a, b) => b.tier - a.tier || b.count - a.count)
                .map(({ trait, count, tier }) => (
                  <TraitTooltip
                    key={trait.id}
                    trait={trait}
                    count={count}
                    ownedDefIds={boardUnits.map((u) => u.defId)}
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

          {/* Item Inventory, Direct Stash Forge & Persistent Vault Armory */}
          <div className="panel-surface rounded-xl p-2 lg:flex-1 lg:min-h-0 flex flex-col">
            {isSimpleHud ? (
              <div className="flex items-center justify-between mb-1.5 shrink-0">
                <span className="text-[11px] font-semibold text-[#F5F1E8] inline-flex items-center gap-1.5">
                  <Sparkles size={11} className="text-[#E7B04B]" />
                  Match Bag ({activeCommander.items.length})
                </span>
                <span className="text-[10px] text-[#A8B1C2]">2 Parts = Gear · 2 Gear = Relic</span>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#141821] rounded-lg shrink-0 mb-2">
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setForgeTab('stash');
                  }}
                  className={`py-1 px-1.5 text-[10px] font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center justify-center gap-1 ${
                    activeForgeTab === 'stash' ? 'bg-[#252D3F] text-[#F5B742]' : 'text-[#8C96AC] hover:text-[#ECE8DF]'
                  }`}
                >
                  <Sparkles size={10} />
                  Match Bag ({activeCommander.items.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setForgeTab('armory');
                  }}
                  className={`py-1 px-1.5 text-[10px] font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center justify-center gap-1 ${
                    activeForgeTab === 'armory' ? 'bg-[#252D3F] text-[#52E5B0]' : 'text-[#8C96AC] hover:text-[#ECE8DF]'
                  }`}
                >
                  <Hammer size={10} />
                  Vault Relics ({getArmoryItemCount(preferences.qol.armory)})
                </button>
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
              {activeForgeTab === 'armory' ? (
                <BattleArmoryPanel
                  game="crown-hex"
                  canDeploy={phase === 'PREP'}
                  onSelectOrDeploy={pullArmoryItem}
                />
              ) : (
                <>
                  <div className="flex items-center justify-between gap-1 mb-1.5">
                    <span className="text-[10px] text-[#B8C4DA] truncate">
                      {selectedItemIdx !== null ? '1. Click hero on board to equip!' : 'Click item → click hero (2 Gear = Relic)'}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {activeCommander.items.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              sfx.click();
                              setStashSort((prev) =>
                                prev === 'default' ? 'star' : prev === 'star' ? 'rarity' : 'default'
                              );
                            }}
                            title="Sort Stash items by bag order, star rank, or rarity tier"
                            className={`px-1.5 py-0.5 rounded border text-[9px] font-mono cursor-pointer transition-colors ${
                              stashSort !== 'default'
                                ? 'bg-[#1D2542] border-[#F5B742]/50 text-[#FFE08A]'
                                : 'bg-[#11141B]/70 border-white/10 text-[#9BA3B5] hover:text-[#ECE8DF]'
                            }`}
                          >
                            {stashSort === 'star' ? '★↓' : stashSort === 'rarity' ? 'Tier' : 'Sort'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              sfx.click();
                              setStashForgeOnly((v) => !v);
                            }}
                            title="Show only base components that can fuse right now"
                            className={`px-1.5 py-0.5 rounded border text-[9px] font-mono cursor-pointer transition-colors ${
                              stashForgeOnly
                                ? 'bg-[#36D399]/18 border-[#36D399]/55 text-[#7CECC2]'
                                : 'bg-[#11141B]/70 border-white/10 text-[#9BA3B5] hover:text-[#ECE8DF]'
                            }`}
                          >
                            Fuse
                          </button>
                        </>
                      )}
                      {selectedItemIdx !== null && (
                        <button
                          type="button"
                          onClick={() => setSelectedItemIdx(null)}
                          className="text-[10px] text-[#F5B742] hover:underline cursor-pointer ml-0.5"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>

                  {activeCommander.items.length === 0 ? (
                    <div className="text-xs text-[#7D869B] py-3 px-2 text-center bg-[#11141B]/50 rounded-lg border border-dashed border-white/10">
                      {isSimpleHud ? (
                        <>Defeat PvE waves (R1, R5, R10) to collect gear. Equip up to 8 ★5 items per hero!</>
                      ) : (
                        <>Defeat PvE waves (R1, R5, R10) or open <strong className="text-[#52E5B0]">Armory</strong> above for forged gear.</>
                      )}
                    </div>
                  ) : (() => {
                    const stashStars = getStashItemStars(activeCommander);
                    const rarityRank = (id: ItemId) =>
                      RELIC_ITEMS.includes(id) ? 3 : ITEMS[id]?.isComponent ? 1 : 2;
                    const canMergeInBag = (a: ItemId, b: ItemId) =>
                      Boolean(findRecipeResult(a, b)) ||
                      (!ITEMS[a]?.isComponent &&
                        !ITEMS[b]?.isComponent &&
                        !RELIC_ITEMS.includes(a) &&
                        !RELIC_ITEMS.includes(b));
                    const displayEntries = activeCommander.items
                      .map((itemId, origIdx) => ({
                        itemId,
                        origIdx,
                        iStar: stashStars[origIdx] ?? 1,
                        forgeReady: activeCommander.items.some(
                          (otherId, otherIdx) =>
                            otherIdx !== origIdx && canMergeInBag(itemId, otherId)
                        ),
                      }))
                      .filter((entry) => !stashForgeOnly || entry.forgeReady);

                    if (stashSort === 'star') {
                      displayEntries.sort((a, b) => b.iStar - a.iStar || rarityRank(b.itemId) - rarityRank(a.itemId));
                    } else if (stashSort === 'rarity') {
                      displayEntries.sort((a, b) => rarityRank(b.itemId) - rarityRank(a.itemId) || b.iStar - a.iStar);
                    }

                    return (
                    <div className="space-y-1.5">
                      {selectedItemIdx !== null && activeCommander.items[selectedItemIdx] && (
                        <div className="flex items-center justify-between gap-1 px-2 py-1 rounded-lg bg-[#182132] border border-[#F5B742]/40 text-[10px]">
                          <span className="text-[#FFE8A3] truncate font-medium">
                            {ITEMS[activeCommander.items[selectedItemIdx]]?.name} ★
                            {stashStars[selectedItemIdx]}
                          </span>
                          {stashStars[selectedItemIdx] < MAX_ITEM_STAR && (
                            <button
                              type="button"
                              disabled={phase !== 'PREP'}
                              onClick={() => upgradeStashItem(selectedItemIdx)}
                              className="px-1.5 py-0.5 rounded bg-[#E7B04B]/20 hover:bg-[#E7B04B]/35 border border-[#E7B04B]/60 text-[#FFE08A] font-mono font-semibold shrink-0 cursor-pointer"
                            >
                              Temper ★{stashStars[selectedItemIdx] + 1} (
                              {getItemUpgradeCost(stashStars[selectedItemIdx])}g)
                            </button>
                          )}
                        </div>
                      )}
                      {displayEntries.length === 0 ? (
                        <div className="text-[11px] text-[#8C96AC] py-3 px-2 text-center bg-[#11141B]/50 rounded-lg border border-dashed border-white/10">
                          No forgeable base pairs right now.{' '}
                          <button
                            type="button"
                            onClick={() => setStashForgeOnly(false)}
                            className="text-[#7CECC2] hover:underline cursor-pointer"
                          >
                            Show all
                          </button>
                        </div>
                      ) : (
                      <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
                        {displayEntries.map(({ itemId, origIdx: idx, iStar, forgeReady }) => {
                          const item = ITEMS[itemId];
                          const isSel = selectedItemIdx === idx;
                          const compareId =
                            selectedItemIdx !== null && selectedItemIdx !== idx
                              ? activeCommander.items[selectedItemIdx]
                              : null;
                          const compareStar =
                            selectedItemIdx !== null && selectedItemIdx !== idx
                              ? stashStars[selectedItemIdx] ?? 1
                              : 1;
                          return (
                            <ItemTooltip
                              key={`${itemId}_${idx}`}
                              itemId={item.id}
                              itemStar={iStar}
                              compareItemId={compareId}
                              compareItemStar={compareStar}
                              contextLabel={isSel ? `Selected Gear · ★${iStar}` : `Owned ★${iStar} · Double-click to equip`}
                            >
                              <button
                                draggable={phase === 'PREP'}
                                onDragStart={() => {
                                  dragItemIdxRef.current = idx;
                                  setSelectedItemIdx(idx);
                                }}
                                onClick={() => {
                                  if (phase !== 'PREP') return;
                                  sfx.click();
                                  setSelectedItemIdx(isSel ? null : idx);
                                }}
                                onDoubleClick={() => {
                                  if (phase !== 'PREP' || !selectedUnitUid) return;
                                  equipItemOnUnit(idx, selectedUnitUid);
                                }}
                                className={`w-full p-2 rounded-lg text-left transition-all cursor-pointer ${
                                  isSel
                                    ? 'card-gilded'
                                    : forgeReady
                                    ? 'card-surface border-[#36D399]/35'
                                    : 'card-surface'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <ItemIcon id={item.id} size={14} color={item.color} className="shrink-0" />
                                    <span className="text-[11px] font-semibold truncate text-[#ECE8DF]">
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
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#36D399] shrink-0" title="Forgeable pair owned" />
                                  ) : null}
                                </div>
                                <div className="text-[10px] text-[#A6AEC0] mt-0.5 truncate">{item.shortText}</div>
                              </button>
                            </ItemTooltip>
                          );
                        })}
                      </div>
                      )}
                    </div>
                    );
                  })()}

                  {/* Live Forge Recipe Preview + 1-Click Stash Fusion & Relic Transmutation */}
                  {selectedItemIdx !== null &&
                    activeCommander.items[selectedItemIdx] &&
                    ITEMS[activeCommander.items[selectedItemIdx]]?.isComponent && (
                      <div className="mt-2 pt-2 border-t border-[#F5B742]/25 space-y-1">
                        <div className="text-[10px] font-semibold text-[#F5B742]">
                          Forge Weapon · click owned match to fuse:
                        </div>
                        <div className="space-y-1">
                          {COMPONENT_ITEMS.map((otherId) => {
                            const selId = activeCommander.items[selectedItemIdx];
                            const resId = findRecipeResult(selId, otherId);
                            if (!resId) return null;
                            const resItem = ITEMS[resId];
                            const ownedOtherIdx = activeCommander.items.findIndex(
                              (it, i) => it === otherId && i !== selectedItemIdx
                            );
                            const ownedOther = ownedOtherIdx !== -1;
                            return (
                              <button
                                key={otherId}
                                type="button"
                                disabled={!ownedOther || phase !== 'PREP'}
                                onClick={() => ownedOther && fuseStashComponents(selectedItemIdx, ownedOtherIdx)}
                                className={`w-full flex items-center justify-between gap-1.5 text-[10px] px-2 py-1 rounded-md border text-left transition-colors ${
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
                                  <ItemIcon id={resId} size={13} color={resItem.color} />
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  {selectedItemIdx !== null &&
                    activeCommander.items[selectedItemIdx] &&
                    !ITEMS[activeCommander.items[selectedItemIdx]]?.isComponent &&
                    !RELIC_ITEMS.includes(activeCommander.items[selectedItemIdx]) && (() => {
                      const partners = activeCommander.items
                        .map((id, i) => ({ id, idx: i }))
                        .filter(
                          ({ id, idx }) =>
                            idx !== selectedItemIdx &&
                            !ITEMS[id]?.isComponent &&
                            !RELIC_ITEMS.includes(id)
                        );
                      if (partners.length === 0) return null;
                      return (
                        <div className="mt-2 pt-2 border-t border-[#7CE8FF]/30 space-y-1">
                          <div className="text-[10px] font-semibold text-[#7CE8FF]">
                            Transmute 2 Weapons → Mythic Relic:
                          </div>
                          <div className="space-y-1">
                            {partners.slice(0, 3).map(({ id, idx }) => (
                              <button
                                key={`${id}_${idx}`}
                                type="button"
                                disabled={phase !== 'PREP'}
                                onClick={() => fuseStashComponents(selectedItemIdx, idx)}
                                className="w-full flex items-center justify-between gap-1.5 text-[10px] px-2 py-1 rounded-md border bg-[#7CE8FF]/14 hover:bg-[#7CE8FF]/24 border-[#7CE8FF]/55 text-[#ECE8DF] text-left transition-colors cursor-pointer"
                              >
                                <span className="truncate">
                                  + {ITEMS[id]?.name} →{' '}
                                  <strong className="text-[#7CE8FF]">Mythic Relic</strong>
                                </span>
                                <span className="text-[9px] text-[#7CE8FF] font-semibold shrink-0">
                                  Forge
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                </>
              )}
            </div>

            {activeCommander.augments.length > 0 && (() => {
              const groupedBoons: { id: string; count: number }[] = [];
              for (const aid of activeCommander.augments) {
                const existing = groupedBoons.find((b) => b.id === aid);
                if (existing) existing.count += 1;
                else groupedBoons.push({ id: aid, count: 1 });
              }
              return (
                <div className="mt-2 pt-2 border-t border-[#2C3446] shrink-0">
                  <div className="flex items-center justify-between text-[10px] text-[#9BA3B5] mb-1">
                    <span>Active Boons ({activeCommander.augments.length})</span>
                    <span className="text-[9px] text-[#7D869B]">Hover to inspect</span>
                  </div>
                  <div className="space-y-1 max-h-24 overflow-y-auto pr-0.5">
                    {groupedBoons.map(({ id: aid, count }) => {
                      const aug = AUGMENTS.find((x) => x.id === aid);
                      if (!aug) {
                        return (
                          <div key={aid} className="text-[11px] text-[#F0BC5A] truncate px-1.5 py-0.5">
                            • {aid}
                          </div>
                        );
                      }
                      const tierColor =
                        aug.tier === 'prismatic'
                          ? '#7CE8FF'
                          : aug.tier === 'gold'
                          ? '#F0BC5A'
                          : '#D2D8E4';
                      return (
                        <BoonTooltip key={aid} augment={aug} stacks={count}>
                          <div
                            tabIndex={0}
                            title={`${aug.name} (${aug.tier}): ${aug.description}`}
                            className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-md bg-[#0E131F]/80 hover:bg-[#192136] border border-white/8 hover:border-[#F0BC5A]/45 text-[11px] cursor-help transition-colors focus:outline-none focus:border-[#F0BC5A]"
                          >
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              <BoonIcon id={aid} tier={aug.tier} size={15} className="shrink-0" />
                              <span className="truncate font-medium" style={{ color: tierColor }}>
                                {aug.name}
                              </span>
                            </span>
                            {count > 1 && (
                              <span className="font-mono text-[9px] font-bold text-[#FFE08A] shrink-0">
                                ×{count}
                              </span>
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

        {/* CENTER COLUMN: 6x6 Tactical Board + Bench */}
        <section className="lg:col-span-8 lg:h-full lg:min-h-0 min-w-0 flex flex-col gap-1.5 order-1 lg:order-2">
          {phase === 'PREP' &&
            round === 1 &&
            mode !== 'versus' &&
            !preferences.dismissedHints.includes('ch_first_match_coach') && (
              <FirstMatchCoach
                totalOwnedUnits={activeCommander.units.length}
                deployedCount={boardUnits.length}
                stashItemCount={activeCommander.items.length}
                equippedItemCount={activeCommander.units.reduce((sum, u) => sum + u.items.length, 0)}
                onDismiss={() =>
                  updatePreferences({
                    dismissedHints: Array.from(
                      new Set([...preferences.dismissedHints, 'ch_first_match_coach'])
                    ).slice(-30),
                  })
                }
                onOpenGuide={() => setShowQuickGuide(true)}
              />
            )}
          {preferences.showBoardGuides && (() => {
            const hasBenchUnits = activeCommander.units.some((u) => !u.boardPos);
            const hasOpenSlot = boardUnits.length < maxTeamSize;
            const shopHasMerge = activeCommander.shop.some((id) => {
              if (!id) return false;
              const def = CHAMP_BY_ID[id];
              if (!def || activeCommander.gold < def.cost) return false;
              return activeCommander.units.filter((u) => u.defId === id && u.star === 1).length >= 2;
            });

            const livePrompt = isCombatView
              ? 'Battle in progress — watch damage & healing live, or click any hero for combat stats.'
              : heldStashItemId
              ? `Holding ${ITEMS[heldStashItemId]?.name ?? 'item'} — click any ally hero on the board or bench to equip it.`
              : selectedUnitUid
              ? 'Hero selected — click any green tile (Rows 4–6) to move or swap positions.'
              : hasOpenSlot && hasBenchUnits
              ? `Open board slot (${boardUnits.length}/${maxTeamSize}) — click a benched hero below or Auto-Place Squad.`
              : shopHasMerge
              ? 'Upgrade ready — click a glowing gold hero in the Shop below to fuse a ★2!'
              : boardUnits.length === 0
              ? 'Buy heroes from the Shop below — put Tanks on Row 4 and Ranged/Mages on Rows 5–6.'
              : 'Prep: Put Tanks on Row 4 (Frontline) · Ranged on Rows 5–6 (Backline) · Click any hero to inspect.';

            return (
              <div className="panel-surface rounded-lg px-2.5 py-1.5 shrink-0 flex flex-wrap items-center justify-between gap-2 text-[11px] leading-tight">
                <span className="text-[#F5F1E8] font-medium truncate">
                  {livePrompt}
                </span>
                <div className="hidden xl:flex items-center gap-2.5 text-[10px] shrink-0">
                  <span className="font-semibold" style={{ color: 'var(--color-team-enemy)' }}>
                    ▼ Enemy
                  </span>
                  <span className="font-semibold" style={{ color: 'var(--color-team-ally)' }}>
                    ▲ Row 4 Front
                  </span>
                  <span className="text-[#A8B1C2]">
                    Rows 5–6 Back
                  </span>
                </div>
              </div>
            );
          })()}
          {/* Board Frame (flexes cleanly to fit any viewport height without scrolling) */}
          <div className={`relative rounded-2xl overflow-hidden border border-[#343E4F] p-1.5 sm:p-2 lg:flex-1 lg:min-h-0 flex flex-col ${boardTheme.frameClass}`}>
            <BoardThemeBackdrop
              themeId={boardTheme.id}
              defaultBgUrl={mode === 'siege' || round >= 8 ? ASSETS.bossArenaBg : ASSETS.crownHexArenaBg}
              defaultAlt={mode === 'siege' ? 'Obsidian citadel boss chamber' : 'Dark basalt and jade war-room board'}
              overlayClassName="bg-[#101318]/36"
            />

            {/* Live Combat Header Strip */}
            {isCombatView && combatSnap && (
              <div className="relative z-10 mb-1 shrink-0 flex items-center justify-between text-[11px] px-1">
                <div className="flex items-center gap-2 font-mono tabular-nums">
                  <span className="text-[#34A87F] font-semibold">
                    {mode === 'versus' ? 'P1' : 'You'}: {combatSnap.survivingA}
                  </span>
                  <span className="text-[#6B768C]">vs</span>
                  <span className="text-[#D95353] font-semibold">
                    {mode === 'versus' ? 'P2' : 'Enemy'}: {combatSnap.survivingB}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono tabular-nums text-[#ECE8DF]">
                  {combatSnap.overtime && (
                    <span className="text-[#F0BC5A] flex items-center gap-1 font-semibold">
                      <Flame size={12} /> Frenzy
                    </span>
                  )}
                  <span>{combatSnap.elapsed.toFixed(1)}s</span>
                </div>
              </div>
            )}

            {/* Container-query square wrapper ensures exact 6x6 aspect ratio inside remaining height */}
            <div className="relative z-10 w-full lg:flex-1 lg:min-h-0 flex items-center justify-center lg:[container-type:size]">
              {/* 6x6 Grid Container */}
              <div className="relative grid grid-cols-6 grid-rows-6 gap-1 sm:gap-1.5 w-full max-w-[430px] aspect-square lg:max-w-none lg:w-[min(100cqw,100cqh)] lg:h-[min(100cqw,100cqh)] mx-auto">
              {/* SVG Projectile Layer during Combat */}
              {isCombatView && combatSnap && combatSnap.projectiles.length > 0 && (
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none z-30"
                  viewBox="0 0 600 600"
                >
                  {combatSnap.projectiles.map((p) => (
                    <line
                      key={p.id}
                      x1={p.fromCol * 100 + 50}
                      y1={p.fromRow * 100 + 50}
                      x2={p.toCol * 100 + 50}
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
              {isCombatView &&
                combatSnap?.castRings.map((ring) => (
                  <div
                    key={ring.id}
                    className="pointer-events-none absolute z-20 rounded-full border-2 anim-cast-pulse"
                    style={{
                      borderColor: ring.color,
                      width: `${100 / 6}%`,
                      height: `${100 / 6}%`,
                      left: `${(ring.col / 6) * 100}%`,
                      top: `${(ring.row / 6) * 100}%`,
                    }}
                  />
                ))}

              {/* Floating Damage/Heal Numbers */}
              {isCombatView &&
                combatSnap?.floats.map((fl) => (
                  <div
                    key={fl.id}
                    className={`pointer-events-none absolute z-40 font-mono font-bold text-[11px] sm:text-xs whitespace-nowrap anim-float-up drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] ${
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
                      left: `${((fl.col + 0.5) / 6) * 100}%`,
                      top: `${((fl.row + 0.12) / 6) * 100}%`,
                    }}
                  >
                    {fl.text}
                  </div>
                ))}

              {Array.from({ length: BOARD_SIZE * BOARD_SIZE }).map((_, idx) => {
                const row = Math.floor(idx / BOARD_SIZE);
                const col = idx % BOARD_SIZE;
                const isPlayerSide = row >= 3;

                // Determine unit occupying this tile
                const combatUnit = isCombatView
                  ? combatSnap!.units.find((u) => u.alive && u.row === row && u.col === col) ?? null
                  : null;
                const prepPlayerUnit =
                  !isCombatView && isPlayerSide
                    ? activeCommander.units.find((u) => u.boardPos?.row === row && u.boardPos?.col === col) ?? null
                    : null;
                const prepEnemyUnit =
                  !isCombatView && !isPlayerSide
                    ? enemyPreview.find((u) => u.boardPos?.row === row && u.boardPos?.col === col) ?? null
                    : null;

                const isSelectedTile = prepPlayerUnit && prepPlayerUnit.uid === selectedUnitUid;
                const hoveredUnitObj = hoveredBoardUnitUid
                  ? activeCommander.units.find((u) => u.uid === hoveredBoardUnitUid && u.boardPos) ??
                    enemyPreview.find((u) => u.uid === hoveredBoardUnitUid && u.boardPos) ??
                    null
                  : null;
                const hoveredDef = hoveredUnitObj ? CHAMP_BY_ID[hoveredUnitObj.defId] : null;
                const inHoverRange =
                  !isCombatView &&
                  hoveredUnitObj?.boardPos &&
                  hoveredDef &&
                  Math.abs(row - hoveredUnitObj.boardPos.row) +
                    Math.abs(col - hoveredUnitObj.boardPos.col) <=
                    hoveredDef.range &&
                  !(row === hoveredUnitObj.boardPos.row && col === hoveredUnitObj.boardPos.col);
                const isSuggestedDest =
                  !isCombatView &&
                  previewSuggested &&
                  Array.from(suggestedFormationMap.values()).some(
                    (p) => p.row === row && p.col === col
                  );

                return (
                  <div
                    key={idx}
                    onMouseEnter={() => {
                      if (!isCombatView) {
                        const u = prepPlayerUnit ?? prepEnemyUnit;
                        setHoveredBoardUnitUid(u ? u.uid : null);
                      }
                    }}
                    onMouseLeave={() => {
                      if (!isCombatView) setHoveredBoardUnitUid(null);
                    }}
                    onDragOver={(e) => {
                      if (phase === 'PREP' && isPlayerSide) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (phase !== 'PREP' || !isPlayerSide) return;
                      if (dragItemIdxRef.current !== null && prepPlayerUnit) {
                        equipItemOnUnit(dragItemIdxRef.current, prepPlayerUnit.uid);
                        dragItemIdxRef.current = null;
                        return;
                      }
                      if (dragUnitRef.current) {
                        moveUnitToTile(dragUnitRef.current, row, col);
                        dragUnitRef.current = null;
                      }
                    }}
                    onClick={() => {
                      if (phase !== 'PREP') return;
                      if (isPlayerSide) {
                        if (selectedItemIdx !== null && prepPlayerUnit) {
                          equipItemOnUnit(selectedItemIdx, prepPlayerUnit.uid);
                          return;
                        }
                        if (selectedUnitUid) {
                          if (prepPlayerUnit?.uid === selectedUnitUid) {
                            setSelectedUnitUid(null);
                          } else {
                            moveUnitToTile(selectedUnitUid, row, col);
                          }
                          return;
                        }
                        if (prepPlayerUnit) {
                          sfx.click();
                          setSelectedUnitUid(prepPlayerUnit.uid);
                          setInspectUnitDefId(prepPlayerUnit.defId);
                        }
                      } else if (prepEnemyUnit) {
                        setInspectUnitDefId(prepEnemyUnit.defId);
                      } else if (selectedUnitUid) {
                        showToast('Enemy half (Rows 1–3) is restricted — deploy on Rows 4–6.');
                      }
                    }}
                    className={`relative rounded-xl border transition-all flex items-center justify-center backdrop-blur-[1px] ${
                      isSuggestedDest
                        ? 'ring-2 ring-[#E7B04B] ring-inset bg-[#E7B04B]/20 border-[#E7B04B]'
                        : isPlayerSide
                        ? isSelectedTile
                          ? 'bg-[#E7B04B]/28 border-[#E7B04B] shadow-[0_0_16px_rgba(231,176,75,0.3)]'
                          : selectedUnitUid && !prepPlayerUnit && phase === 'PREP'
                          ? 'bg-[#36D399]/18 border-[#36D399]/60 hover:bg-[#36D399]/30 cursor-pointer'
                          : inHoverRange
                          ? 'bg-[#5BA4F5]/18 border-[#5BA4F5]/65'
                          : row === 3
                          ? `bg-[#162329]/72 zone-ally-front border-[#34A87F]/45 hover:border-[#34A87F]/80 ${boardTheme.allyTileClass}`
                          : `bg-[#141A22]/68 border-[#465368]/35 hover:border-[#E7B04B]/60 ${boardTheme.allyTileClass}`
                        : inHoverRange
                        ? 'bg-[#E7B04B]/18 border-[#E7B04B]/65'
                        : row === 2
                        ? 'bg-[#29181D]/62 zone-enemy-stripe'
                        : 'bg-[#21151B]/56 border-[#8C4552]/35'
                    }`}
                  >
                    {/* Subtle Corner Row Label on Empty Column-0 Tiles during Prep */}
                    {!isCombatView && col === 0 && !prepPlayerUnit && !prepEnemyUnit && (row === 2 || row === 3 || row === 4) && (
                      <span
                        className={`pointer-events-none absolute top-1 left-1.5 text-[9px] font-medium opacity-75 ${
                          row === 2
                            ? 'text-[#E59E9E]'
                            : row === 3
                            ? 'text-[#6FE3B5]'
                            : 'text-[#A8B1C2]'
                        }`}
                      >
                        {row === 2 ? 'Enemy' : row === 3 ? 'Front' : 'Back'}
                      </span>
                    )}

                    {/* Prep Tactical Exposure / Flank Indicator (Full HUD) */}
                    {!isSimpleHud && !isCombatView && isPlayerSide && prepPlayerUnit && (() => {
                      const tFlag = boardTactics.flags[`${row},${col}`];
                      if (!tFlag || tFlag.status === 'protected') return null;
                      return (
                        <span
                          className={`absolute bottom-0.5 right-0.5 z-20 px-1 rounded text-[8px] font-mono font-bold leading-tight border ${
                            tFlag.status === 'exposed'
                              ? 'bg-[#2E1318] border-[#F2645D] text-[#FFA8A4]'
                              : 'bg-[#2A2010] border-[#F5B742] text-[#FFE08A]'
                          }`}
                          title={tFlag.reason}
                        >
                          !
                        </span>
                      );
                    })()}

                    {/* Combat Unit Rendering (click opens detailed Combat Breakdown) */}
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
                          title="Click unit to inspect live combat breakdown"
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
                                  backgroundColor:
                                    combatUnit.team === 'a'
                                      ? 'var(--color-team-ally)'
                                      : 'var(--color-team-enemy)',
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
                            active={combatUnit.team === 'a'}
                          >
                            <UnitEmblem
                              id={combatUnit.defId}
                              accent={combatUnit.accent}
                              size={26}
                              className="drop-shadow"
                            />
                          </ChampionPedestal>
                          <div className="w-full flex items-center justify-center gap-0.5 leading-none min-h-[18px]">
                            {combatUnit.items.length > 0 ? (
                              <>
                                {combatUnit.items.slice(0, 3).map((it, i) => {
                                  const itemDef = ITEMS[it];
                                  const isForged = itemDef && !itemDef.isComponent;
                                  return (
                                    <span
                                      key={i}
                                      className={`w-[17px] h-[17px] rounded-[5px] bg-[#0B0E1A]/95 flex items-center justify-center border ${
                                        isForged ? 'border-[#F5B742]/80' : 'border-white/30'
                                      }`}
                                    >
                                      {itemDef && <ItemIcon id={it} size={11} color={itemDef.color} />}
                                    </span>
                                  );
                                })}
                                {combatUnit.items.length > 3 && (
                                  <span className="px-1 rounded bg-[#141A2E] border border-[#7CE8FF]/50 text-[8px] font-mono font-bold text-[#7CE8FF]">
                                    +{combatUnit.items.length - 3}
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="text-[9px] font-mono" style={{ color: STAR_COLORS[combatUnit.star] }}>
                                {combatUnit.star >= 4 ? `★${combatUnit.star}` : '★'.repeat(combatUnit.star)}
                              </span>
                            )}
                            {combatUnit.stunTimer > 0 && (
                              <span className="text-[8px] font-mono text-[#C4B5FD] ml-0.5">
                                STUN{Math.ceil(combatUnit.stunTimer)}
                              </span>
                            )}
                            {combatUnit.tauntTimer > 0 && (
                              <span className="text-[8px] font-mono text-[#FFCB63] ml-0.5">
                                TAUNT
                              </span>
                            )}
                            {combatUnit.hasteTimer > 0 && (
                              <span className="text-[8px] font-mono text-[#52E5B0] ml-0.5">
                                FAST
                              </span>
                            )}
                          </div>
                        </div>
                      </CrownHexLoadoutTooltip>
                    )}

                    {/* Prep Player Unit */}
                    {!isCombatView && prepPlayerUnit && (() => {
                      const def = CHAMP_BY_ID[prepPlayerUnit.defId];
                      const roleMeta = getRoleShortTag(getChampionRole(prepPlayerUnit.defId));
                      const isLocked = lockedUnitUids.has(prepPlayerUnit.uid);
                      return (
                        <CrownHexLoadoutTooltip
                          defId={prepPlayerUnit.defId}
                          star={prepPlayerUnit.star}
                          items={prepPlayerUnit.items}
                          itemStars={prepPlayerUnit.itemStars}
                          teamLabel="Ally"
                        >
                          <div
                            draggable={!isLocked}
                            onDragStart={() => {
                              if (isLocked) return;
                              dragUnitRef.current = prepPlayerUnit.uid;
                              setSelectedUnitUid(prepPlayerUnit.uid);
                            }}
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              if (phase !== 'PREP') return;
                              const openBenchSlot = activeCommander.bench.findIndex((b) => b === null);
                              if (openBenchSlot === -1) {
                                showToast(`Bench is full (${BENCH_SIZE}/${BENCH_SIZE}).`);
                                return;
                              }
                              moveUnitToBench(prepPlayerUnit.uid, openBenchSlot);
                            }}
                            title="Click to select, drag to reposition, or double-click to send to Bench"
                            className={`relative w-full h-full p-0.5 flex flex-col items-center justify-between ${
                              isLocked ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
                            }`}
                          >
                            {!isSimpleHud && (
                              <span
                                className="absolute top-0.5 left-0.5 px-1 rounded text-[8px] font-mono font-bold leading-tight bg-[#0B0E1A]/85 border border-white/15"
                                style={{ color: roleMeta.color }}
                                title={roleMeta.label}
                              >
                                {roleMeta.tag}
                              </span>
                            )}
                            {isLocked ? (
                              <span
                                className="absolute top-0.5 right-0.5 text-[#F5B742]"
                                title="Locked unit"
                              >
                                <Lock size={9} />
                              </span>
                            ) : phase === 'PREP' && readyAscendIds.has(prepPlayerUnit.uid) ? (
                              <span
                                className="absolute top-0.5 right-0.5 px-0.5 rounded bg-[#36D399]/25 border border-[#36D399]/60 text-[7px] font-mono font-bold leading-tight text-[#7CECC2]"
                                title={`Ready to ascend to ★${prepPlayerUnit.star + 1}!`}
                              >
                                ▲
                              </span>
                            ) : null}
                            <div
                              className="text-[10px] font-mono leading-none font-bold"
                              style={{ color: STAR_COLORS[prepPlayerUnit.star] }}
                            >
                              {prepPlayerUnit.star >= 4 ? `★${prepPlayerUnit.star}` : '★'.repeat(prepPlayerUnit.star)}
                            </div>
                            <ChampionPedestal sealId={equippedCosmetics?.pedestalSeal}>
                              <UnitEmblem id={prepPlayerUnit.defId} accent={def?.accent} size={26} />
                            </ChampionPedestal>
                            <div className="w-full flex items-center justify-center gap-0.5 min-h-[18px] overflow-hidden">
                              {prepPlayerUnit.items.slice(0, 3).map((it, i) => {
                                const itemDef = ITEMS[it];
                                const isRelic = RELIC_ITEMS.includes(it);
                                const isForged = itemDef && !itemDef.isComponent;
                                const iStar = getUnitItemStars(prepPlayerUnit)[i] ?? 1;
                                return (
                                  <ItemTooltip
                                    key={i}
                                    itemId={it}
                                    itemStar={iStar}
                                    contextLabel={
                                      isRelic
                                        ? `Relic ★${iStar} on ${def?.name ?? 'Ally'}`
                                        : isForged
                                        ? `Forged ★${iStar} on ${def?.name ?? 'Ally'}`
                                        : `Base ★${iStar} on ${def?.name ?? 'Ally'}`
                                    }
                                  >
                                    <span
                                      className={`w-[17px] h-[17px] rounded-[5px] bg-[#0B0E1A]/95 border flex items-center justify-center cursor-help transition-transform hover:scale-110 ${
                                        isRelic
                                          ? 'border-[#7CE8FF] shadow-[0_0_8px_rgba(124,232,255,0.4)]'
                                          : isForged
                                          ? 'border-[#F5B742] shadow-[0_0_6px_rgba(245,183,66,0.35)]'
                                          : 'border-white/35'
                                      }`}
                                    >
                                      {itemDef && <ItemIcon id={it} size={11} color={itemDef.color} />}
                                    </span>
                                  </ItemTooltip>
                                );
                              })}
                              {prepPlayerUnit.items.length > 3 && (
                                <span className="px-1 rounded bg-[#141A2E] border border-[#7CE8FF]/50 text-[8px] font-mono font-bold text-[#7CE8FF]">
                                  +{prepPlayerUnit.items.length - 3}
                                </span>
                              )}
                            </div>
                          </div>
                        </CrownHexLoadoutTooltip>
                      );
                    })()}

                    {/* Prep Enemy Unit Preview */}
                    {!isCombatView && prepEnemyUnit && (() => {
                      const def = CHAMP_BY_ID[prepEnemyUnit.defId];
                      return (
                        <CrownHexLoadoutTooltip
                          defId={prepEnemyUnit.defId}
                          star={prepEnemyUnit.star}
                          items={prepEnemyUnit.items}
                          itemStars={prepEnemyUnit.itemStars}
                          teamLabel="Enemy"
                        >
                          <div className="w-full h-full p-0.5 flex flex-col items-center justify-between opacity-95 overflow-hidden">
                            <div
                              className="text-[9px] font-mono leading-none font-bold"
                              style={{ color: 'var(--color-team-enemy)' }}
                            >
                              ▼{prepEnemyUnit.star >= 4 ? `★${prepEnemyUnit.star}` : '★'.repeat(prepEnemyUnit.star)}
                            </div>
                            <UnitEmblem id={prepEnemyUnit.defId} accent={def?.accent ?? '#D95353'} size={24} />
                            <div className="flex items-center justify-center gap-0.5 min-h-[18px] max-w-full overflow-hidden">
                              {prepEnemyUnit.items.length > 0 ? (
                                <>
                                  {prepEnemyUnit.items.slice(0, 3).map((it, i) => {
                                    const itemDef = ITEMS[it];
                                    const isRelic = RELIC_ITEMS.includes(it);
                                    const isForged = itemDef && !itemDef.isComponent;
                                    return (
                                      <ItemTooltip
                                        key={i}
                                        itemId={it}
                                        itemStar={prepEnemyUnit.itemStars?.[i] ?? 1}
                                        compareItemId={
                                          selectedItemIdx !== null ? activeCommander.items[selectedItemIdx] : null
                                        }
                                        compareItemStar={
                                          selectedItemIdx !== null
                                            ? getStashItemStars(activeCommander)[selectedItemIdx] ?? 1
                                            : 1
                                        }
                                        contextLabel={`Enemy ${def?.name ?? 'Unit'}`}
                                      >
                                        <span
                                          className={`w-[17px] h-[17px] rounded-[5px] bg-[#1A0E14]/95 border flex items-center justify-center cursor-help transition-transform hover:scale-110 ${
                                            isRelic
                                              ? 'border-[#7CE8FF]'
                                              : isForged
                                              ? 'border-[#F5B742]'
                                              : 'border-[#F26B5E]/60'
                                          }`}
                                        >
                                          {itemDef && <ItemIcon id={it} size={11} color={itemDef.color} />}
                                        </span>
                                      </ItemTooltip>
                                    );
                                  })}
                                  {prepEnemyUnit.items.length > 3 && (
                                    <span className="px-1 rounded bg-[#231018] border border-[#F26B5E]/50 text-[8px] font-mono font-bold text-[#FFA8A4]">
                                      +{prepEnemyUnit.items.length - 3}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <div className="text-[8px] text-[#E5A5A5] truncate max-w-full leading-none">
                                  {def?.name.split(' ')[0]}
                                </div>
                              )}
                            </div>
                          </div>
                        </CrownHexLoadoutTooltip>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
            </div>
          </div>

          {/* Reserve Bench (10 Slots) + Quick Board Controls */}
          <div className="panel-surface rounded-xl px-2 py-1 shrink-0 relative">
            <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5 mb-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-medium text-[#A8B1C2]">
                  Bench ({BENCH_SIZE}) <span className="hidden sm:inline text-[#7D869B]">· Double-click to deploy</span>
                </span>
                {phase === 'PREP' && (
                  <>
                    <button
                      type="button"
                      onClick={undoLastAction}
                      disabled={placementUndoStack.length === 0}
                      className="px-1.5 py-0.5 rounded bg-[#141820] hover:bg-[#202736] disabled:opacity-35 border border-white/10 text-[10px] text-[#D6D9E2] inline-flex items-center gap-1 cursor-pointer"
                      title="Undo last board/bench/item action"
                    >
                      <Undo2 size={10} />
                      Undo
                    </button>
                    <button
                      type="button"
                      onClick={sortBench}
                      className="px-1.5 py-0.5 rounded bg-[#141820] hover:bg-[#202736] border border-white/10 text-[10px] text-[#D6D9E2] inline-flex items-center gap-1 cursor-pointer"
                      title="Sort bench units by Star & Cost"
                    >
                      <ArrowUpDown size={10} />
                      Sort
                    </button>
                    {!isSimpleHud && (
                      <>
                        <button
                          type="button"
                          onClick={() => setShowFormationMenu((v) => !v)}
                          className={`px-1.5 py-0.5 rounded border text-[10px] inline-flex items-center gap-1 cursor-pointer ${
                            showFormationMenu
                              ? 'bg-[#E7B04B]/20 border-[#E7B04B] text-[#E7B04B]'
                              : 'bg-[#141820] hover:bg-[#202736] border-white/10 text-[#D6D9E2]'
                          }`}
                        >
                          <Wand2 size={10} />
                          Formations
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            sfx.click();
                            setShowFormationLab(true);
                          }}
                          className="px-1.5 py-0.5 rounded bg-[#161B24] hover:bg-[#1E2532] border border-[#5BA4F5]/45 text-[10px] text-[#8EC5FC] inline-flex items-center gap-1 cursor-pointer"
                          title="Open Formation Laboratory to test layouts against AI archetypes"
                        >
                          <FlaskConical size={10} />
                          Lab
                        </button>
                        {boardUnits.length > 0 && (
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                              boardTactics.effectivenessScore >= 75
                                ? 'bg-[#36D399]/12 border-[#36D399]/35 text-[#7CECC2]'
                                : boardTactics.effectivenessScore >= 55
                                ? 'bg-[#F5B742]/12 border-[#F5B742]/35 text-[#FFCB63]'
                                : 'bg-[#F2645D]/12 border-[#F2645D]/40 text-[#FFA8A4]'
                            }`}
                            title={boardTactics.feedback.join(' ')}
                          >
                            Fit {boardTactics.effectivenessScore}%
                          </span>
                        )}
                      </>
                    )}
                  </>
                )}
              </div>

              {selectedUnit && (() => {
                const breakWarn =
                  !isSimpleHud && selectedUnit.boardPos
                    ? getSynergyBreakWarnings(boardUnits, selectedUnit.uid)
                    : [];
                const isSelLocked = lockedUnitUids.has(selectedUnit.uid);
                return (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {breakWarn.length > 0 && (
                      <span
                        className="text-[9px] text-[#FFCB63] bg-[#F5B742]/12 border border-[#F5B742]/35 rounded px-1.5 py-0.5 inline-flex items-center gap-1"
                        title={`Moving off board breaks: ${breakWarn.join(', ')}`}
                      >
                        <AlertTriangle size={9} />
                        Breaks {breakWarn[0]}
                      </span>
                    )}
                    {selectedUnit.boardPos === null && (
                      <button
                        type="button"
                        onClick={() => quickDeployBenchUnit(selectedUnit.uid)}
                        className="text-[10px] text-[#52E5B0] hover:text-[#7CECC2] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        Deploy
                      </button>
                    )}
                    {!isSimpleHud && (
                      <button
                        type="button"
                        onClick={() => toggleLockUnit(selectedUnit.uid)}
                        className={`text-[10px] font-medium inline-flex items-center gap-0.5 cursor-pointer ${
                          isSelLocked ? 'text-[#F5B742]' : 'text-[#9BA8C7] hover:text-[#ECE8DF]'
                        }`}
                      >
                        {isSelLocked ? <Lock size={10} /> : <Unlock size={10} />}
                        {isSelLocked ? 'Locked' : 'Lock'}
                      </button>
                    )}
                    {confirmSellUnitUid === selectedUnit.uid ? (
                      <div className="inline-flex items-center gap-1.5 bg-[#2D181C] border border-[#F2645D]/55 rounded-md px-2 py-0.5 text-[10px]">
                        <span className="text-[#FFD1CE] font-semibold">
                          Sell ★{selectedUnit.star} (+{getSellValue(selectedUnit.defId, selectedUnit.star)}g)
                          {selectedUnit.items.length > 0 ? ' · Items → Stash' : ''}?
                        </span>
                        <button
                          type="button"
                          onClick={() => sellUnit(selectedUnit.uid, true)}
                          className="px-1.5 py-0.5 rounded bg-[#D95353] hover:bg-[#E76666] text-white font-bold cursor-pointer"
                        >
                          Sell
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            sfx.click();
                            setConfirmSellUnitUid(null);
                          }}
                          className="px-1.5 py-0.5 rounded bg-[#1A2234] hover:bg-[#242F46] text-[#D2D8E4] cursor-pointer"
                        >
                          Keep
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => sellUnit(selectedUnit.uid)}
                        className="text-[10px] text-[#E07A7A] hover:text-[#F5A0A0] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 size={11} />
                        Sell (+{getSellValue(selectedUnit.defId, selectedUnit.star)}g)
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>

            {showFormationMenu && phase === 'PREP' && (
              <div className="mb-1.5 p-2 rounded-lg bg-[#0D1324] border border-[#F5B742]/40 flex flex-wrap items-center gap-1.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => {
                    applySuggestedFormation();
                    setShowFormationMenu(false);
                  }}
                  className="px-2 py-1 rounded bg-[#1B2544] hover:bg-[#263560] border border-[#F5B742]/45 text-[#F5B742] font-semibold cursor-pointer"
                >
                  Apply Coach Layout
                </button>
                {previousFormation && (
                  <button
                    type="button"
                    onClick={() => {
                      restorePreviousFormation();
                      setShowFormationMenu(false);
                    }}
                    className="px-2 py-1 rounded bg-[#141A2E] hover:bg-[#1D2542] border border-white/15 text-[#ECE8DF] cursor-pointer"
                  >
                    Restore Last Round
                  </button>
                )}
                <button
                  type="button"
                  onClick={saveCurrentFormationPreset}
                  className="px-2 py-1 rounded bg-[#141A2E] hover:bg-[#1D2542] border border-[#36D399]/40 text-[#52E5B0] cursor-pointer"
                >
                  + Save Preset
                </button>
                {savedFormations.map((fp) => (
                  <button
                    key={fp.id}
                    type="button"
                    onClick={() => applyFormationPreset(fp)}
                    className="px-2 py-1 rounded bg-[#141A2E] hover:bg-[#1D2542] border border-white/12 text-[#C5CEE3] cursor-pointer"
                  >
                    {fp.name}
                  </button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1">
              {activeCommander.bench.map((uid, slot) => {
                const unit = uid ? activeCommander.units.find((u) => u.uid === uid) : null;
                const def = unit ? CHAMP_BY_ID[unit.defId] : null;
                const isSel = unit && unit.uid === selectedUnitUid;
                return (
                  <button
                    key={slot}
                    draggable={!!unit && phase === 'PREP'}
                    onDragStart={() => {
                      if (unit) {
                        dragUnitRef.current = unit.uid;
                        setSelectedUnitUid(unit.uid);
                      }
                    }}
                    onDragOver={(e) => {
                      if (phase === 'PREP') e.preventDefault();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (phase !== 'PREP') return;
                      if (dragItemIdxRef.current !== null && unit) {
                        equipItemOnUnit(dragItemIdxRef.current, unit.uid);
                        dragItemIdxRef.current = null;
                        return;
                      }
                      if (dragUnitRef.current) {
                        moveUnitToBench(dragUnitRef.current, slot);
                        dragUnitRef.current = null;
                      }
                    }}
                    onClick={() => {
                      if (phase !== 'PREP') return;
                      if (selectedItemIdx !== null && unit) {
                        equipItemOnUnit(selectedItemIdx, unit.uid);
                        return;
                      }
                      if (selectedUnitUid) {
                        if (unit?.uid === selectedUnitUid) {
                          setSelectedUnitUid(null);
                        } else {
                          moveUnitToBench(selectedUnitUid, slot);
                        }
                        return;
                      }
                      if (unit) {
                        sfx.click();
                        setSelectedUnitUid(unit.uid);
                        setInspectUnitDefId(unit.defId);
                      }
                    }}
                    onDoubleClick={() => {
                      if (phase === 'PREP' && unit) {
                        quickDeployBenchUnit(unit.uid);
                      }
                    }}
                    className={`h-10 rounded-lg border flex flex-col items-center justify-center p-0.5 transition-all cursor-pointer ${
                      isSel
                        ? 'bg-[#E7B04B]/20 border-[#E7B04B]'
                        : 'bg-[#141820] border-[#2C3545] hover:border-[#4A5670]'
                    }`}
                    title={
                      def
                        ? `${def.name} ★${unit?.star} (Double-click to deploy)`
                        : `Bench Slot ${slot + 1}`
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
                        <span
                          className="text-[8px] font-mono leading-none"
                          style={{ color: STAR_COLORS[unit.star] }}
                        >
                          {unit.star >= 4 ? `★${unit.star}` : '★'.repeat(unit.star)}
                        </span>
                        <UnitEmblem id={unit.defId} accent={def.accent} size={20} />
                        {unit.items.length > 0 && (
                          <div className="flex items-center gap-0.5">
                            {unit.items.slice(0, 3).map((it, i) => (
                              <ItemIcon key={i} id={it} size={9} color={ITEMS[it]?.color ?? '#F5B742'} />
                            ))}
                            {unit.items.length > 3 && (
                              <span className="text-[7px] font-mono text-[#7CE8FF]">+{unit.items.length - 3}</span>
                            )}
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

        {/* RIGHT COLUMN: Standings / Scout / Coach / Damage / Log + Inspector */}
        <aside className="lg:col-span-2 lg:h-full lg:min-h-0 min-w-0 flex flex-col gap-1.5 order-3">
          <div className="panel-surface rounded-xl p-2 lg:flex-1 lg:min-h-0 min-w-0 flex flex-col gap-1.5">
            <div
              className={`grid gap-0.5 p-1 bg-[#141820] rounded-lg shrink-0 ${
                isSimpleHud ? 'grid-cols-3' : 'grid-cols-5'
              }`}
            >
              {(isSimpleHud
                ? ([
                    { id: 'standings', label: 'HP' },
                    { id: 'damage', label: 'Dmg' },
                    { id: 'log', label: 'Log' },
                  ] as const)
                : ([
                    { id: 'standings', label: 'HP' },
                    { id: 'scout', label: 'Scout' },
                    { id: 'coach', label: 'Coach' },
                    { id: 'damage', label: 'Dmg' },
                    { id: 'log', label: 'Log' },
                  ] as const)
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => {
                    sfx.click();
                    setRightTab(tab.id);
                  }}
                  className={`py-1.5 text-[10px] font-semibold rounded-md transition-colors cursor-pointer ${
                    activeRightTab === tab.id
                      ? 'bg-[#252D3F] text-[#E7B04B]'
                      : 'text-[#8C96AC] hover:text-[#F5F1E8]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

          {activeRightTab === 'standings' && (
            <div className="space-y-1.5 overflow-y-auto pr-0.5 flex-1 min-h-0">
              {sortedStandings.map((cmd, idx) => (
                <div
                  key={cmd.id}
                  className={`p-1.5 rounded-lg border transition-colors ${
                    cmd.id === activeCommander.id
                      ? 'bg-[#202736] border-[#E5A93B]/60'
                      : cmd.eliminated
                      ? 'bg-[#141821]/50 border-transparent opacity-50'
                      : 'bg-[#141821] border-[#242B3B]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="font-medium text-[#ECE8DF] truncate">
                      {idx + 1}. {cmd.name}
                    </span>
                    <span className="font-mono text-[10px] tabular-nums text-[#C5CAD4]">
                      {cmd.eliminated ? 'OUT' : `${cmd.hp} HP`}
                    </span>
                  </div>
                  <div className="w-full h-1 bg-[#0E1117] rounded-full overflow-hidden">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${Math.max(0, (cmd.hp / cmd.maxHp) * 100)}%`,
                        backgroundColor:
                          cmd.hp > 55 ? '#34A87F' : cmd.hp > 25 ? '#E5A93B' : '#D95353',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeRightTab === 'scout' && (
            <div className="space-y-2 flex-1 min-h-0 overflow-y-auto pr-0.5 text-[11px]">
              <div className="rounded-lg bg-[#0D1324]/80 border border-white/10 p-2 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-semibold text-[#F5B742]">
                  <span className="inline-flex items-center gap-1 truncate">
                    <Eye size={11} />
                    {nextOpponentLabel}
                  </span>
                  <span className="font-mono text-[#9BA8C7]">{enemyPreview.length} units</span>
                </div>
                {activeArchetypeId && AI_ARCHETYPE_BY_ID[activeArchetypeId] && (
                  <div className="rounded bg-[#080B14] border border-white/8 p-1.5 text-[10px] space-y-0.5">
                    <div className="font-semibold" style={{ color: AI_ARCHETYPE_BY_ID[activeArchetypeId].accent }}>
                      {AI_ARCHETYPE_BY_ID[activeArchetypeId].identity}
                    </div>
                    <div className="text-[#9BA8C7] leading-snug">
                      Counter: {AI_ARCHETYPE_BY_ID[activeArchetypeId].counterTip}
                    </div>
                  </div>
                )}
                {enemyPreview.length === 0 ? (
                  <p className="text-[10px] text-[#9BA8C7] mt-1.5">
                    {mode === 'versus'
                      ? '2P Duel hides rival board positions until combat.'
                      : 'Scouting data appears when an opponent is matched.'}
                  </p>
                ) : (
                  <>
                    {/* Mini 6x3 Enemy Grid Map */}
                    <div className="grid grid-cols-6 gap-1 mt-2 p-1.5 rounded bg-[#080B14] border border-white/8">
                      {Array.from({ length: 18 }).map((_, cellIdx) => {
                        const r = Math.floor(cellIdx / 6);
                        const c = cellIdx % 6;
                        const eu = enemyPreview.find((u) => u.boardPos?.row === r && u.boardPos?.col === c);
                        const ed = eu ? CHAMP_BY_ID[eu.defId] : null;
                        return (
                          <div
                            key={cellIdx}
                            className={`h-6 rounded border flex items-center justify-center ${
                              eu ? 'bg-[#2A1926] border-[#F26B5E]/55' : 'bg-[#111524]/60 border-white/5'
                            }`}
                            title={ed ? `${ed.name} ★${eu!.star}` : undefined}
                          >
                            {eu && ed && <UnitEmblem id={eu.defId} accent={ed.accent} size={16} />}
                          </div>
                        );
                      })}
                    </div>

                    {/* Enemy Units & Items Breakdown */}
                    <div className="mt-2 space-y-1">
                      {enemyPreview.map((eu) => {
                        const ed = CHAMP_BY_ID[eu.defId];
                        return (
                          <button
                            key={eu.uid}
                            type="button"
                            onClick={() => setInspectUnitDefId(eu.defId)}
                            className="w-full p-1.5 rounded-lg bg-[#141821] hover:bg-[#1D2436] border border-white/8 flex items-center justify-between gap-2 text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <UnitEmblem id={eu.defId} accent={ed?.accent ?? '#D95353'} size={20} />
                              <div className="min-w-0">
                                <div className="text-[10px] font-semibold text-[#ECE8DF] truncate">
                                  {ed?.name ?? eu.defId}{' '}
                                  <span style={{ color: STAR_COLORS[eu.star] }}>
                                    {eu.star >= 4 ? `★${eu.star}` : '★'.repeat(eu.star)}
                                  </span>
                                </div>
                                <div className="text-[9px] text-[#9BA8C7] truncate">
                                  {ed?.traits.map((t) => TRAITS[t].name).join(' · ')}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              {eu.items.map((it, idx) => (
                                <ItemTooltip
                                  key={idx}
                                  itemId={it}
                                  itemStar={eu.itemStars?.[idx] ?? 1}
                                  contextLabel={`Enemy ${ed?.name}`}
                                >
                                  <span className="w-4 h-4 rounded bg-[#0B0E1A] border border-white/20 flex items-center justify-center">
                                    <ItemIcon id={it} size={10} color={ITEMS[it]?.color ?? '#F5B742'} />
                                  </span>
                                </ItemTooltip>
                              ))}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {activeRightTab === 'coach' && teamAnalysis && (
            <TacticalAnalyzerPanel
              analysis={teamAnalysis}
              canEdit={phase === 'PREP'}
              onApplySuggestedFormation={applySuggestedFormation}
              onPreviewSuggestedFormation={setPreviewSuggested}
            />
          )}

          {activeRightTab === 'damage' && (
            <div className="space-y-2 flex-1 min-h-0 overflow-y-auto pr-1">
              {!combatSnap ? (
                <div className="text-xs text-[#7D869B] py-6 text-center">
                  Start combat to inspect real-time damage &amp; healing.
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
                      title="Click for full unit combat breakdown"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#ECE8DF] truncate">
                          {u.name}{' '}
                          <span style={{ color: STAR_COLORS[u.star] }}>
                            {u.star >= 4 ? `★${u.star}` : '★'.repeat(u.star)}
                          </span>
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
                            backgroundColor:
                              u.team === 'a'
                                ? 'var(--color-team-ally)'
                                : 'var(--color-team-enemy)',
                          }}
                        />
                      </div>
                    </button>
                  ));
                })()
              )}
            </div>
          )}

          {activeRightTab === 'log' && (
            <div className="space-y-1.5 flex-1 min-h-0 overflow-y-auto pr-1 text-xs font-mono">
              <div className="text-[10px] font-sans text-[#9BA8C7] pb-1 border-b border-white/10">
                Readable Log · ▲ Ally · ▼ Enemy · Slow speed (0.5×) makes every hit easy to follow
              </div>
              {!combatSnap ? (
                <div className="text-[#7D869B] py-6 text-center font-sans text-xs">
                  Combat events will stream here during battle.
                </div>
              ) : (
                [...combatSnap.log].reverse().map((line, i) => (
                  <div
                    key={i}
                    className="text-[#E2E8F4] py-1.5 px-2 rounded-md bg-[#0B0E1A]/55 border-l-2 leading-snug"
                    style={{
                      borderLeftColor: line.includes('CRIT') || line.includes('cast')
                        ? 'var(--color-accent-main)'
                        : 'var(--color-team-ally)',
                    }}
                  >
                    {line}
                  </div>
                ))
              )}
            </div>
          )}
          </div>

          {/* Champion Inspector Card inside Right Sidebar with Behavior Profile, Mastery & Loadout Intelligence */}
          {inspectedChamp && (() => {
            const profile = BEHAVIOR_PROFILES[getUnitBehaviorProfile(inspectedChamp.id)];
            const mastery = getUnitMasteryInfo(preferences.qol.unitMastery[inspectedChamp.id]);
            const insight = getUnitStrategicInsight(inspectedChamp.id);
            const favUnitGear = preferences.qol.favoriteUnitItems[inspectedChamp.id] ?? [];
            const matchingUnit = selectedUnit?.defId === inspectedChamp.id ? selectedUnit : null;
            const currentStats = matchingUnit
              ? previewUnitStatsWithItems(
                  matchingUnit.defId,
                  matchingUnit.star,
                  matchingUnit.items,
                  matchingUnit.itemStars
                )
              : null;
            const heldItemStar =
              selectedItemIdx !== null ? getStashItemStars(activeCommander)[selectedItemIdx] ?? 1 : 1;
            const nextStats =
              matchingUnit && heldStashItemId
                ? previewUnitStatsWithItems(
                    matchingUnit.defId,
                    matchingUnit.star,
                    [...matchingUnit.items.slice(0, MAX_UNIT_ITEMS - 1), heldStashItemId],
                    [...getUnitItemStars(matchingUnit).slice(0, MAX_UNIT_ITEMS - 1), heldItemStar]
                  )
                : null;
            const conflictHolders =
              heldStashItemId && matchingUnit
                ? findEquippedItemConflicts(activeCommander.units, heldStashItemId, matchingUnit.uid)
                : [];
            const comboNote = matchingUnit
              ? getEquipmentSetInteraction(
                  heldStashItemId ? [...matchingUnit.items, heldStashItemId] : matchingUnit.items
                )
              : null;
            const roleMeta = getRoleShortTag(getChampionRole(inspectedChamp.id));
            const matchingDup = matchingUnit
              ? findAscendDuplicate(activeCommander.units, matchingUnit)
              : null;
            const ascendCost = matchingUnit
              ? getUnitAscendCost(inspectedChamp.cost, matchingUnit.star, Boolean(matchingDup))
              : 0;
            return (
              <div className="panel-surface rounded-xl px-3 py-2 space-y-1.5 text-[11px] shrink-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <UnitEmblem id={inspectedChamp.id} accent={inspectedChamp.accent} size={28} className="shrink-0 mt-0.5" />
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
                        {!isSimpleHud && (
                          <>
                            <span
                              className="text-[9px] font-mono font-bold px-1 rounded bg-[#0B0E1A]"
                              style={{ color: profile.color }}
                              title={profile.targetLogic}
                            >
                              {profile.shortTag}
                            </span>
                            <span
                              className="text-[9px] font-mono"
                              style={{ color: mastery.color }}
                              title={`Mastery: ${mastery.label}`}
                            >
                              {mastery.badgeIcon} {mastery.label}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="text-[#A8B1C2] leading-snug line-clamp-2 text-[10px]">
                        <span className="text-[#E7B04B] font-medium">{inspectedChamp.abilityName}:</span>{' '}
                        {inspectedChamp.abilityDesc}
                      </div>
                      {isSimpleHud && (
                        <div className="text-[10px] font-mono text-[#A8B1C2] mt-1 flex items-center gap-2.5 tabular-nums">
                          <span>HP {currentStats?.hp ?? inspectedChamp.maxHp}</span>
                          <span>ATK {currentStats?.ad ?? inspectedChamp.ad}</span>
                          <span>Range {inspectedChamp.range}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {phase === 'PREP' && matchingUnit && matchingUnit.star < MAX_UNIT_STAR && (
                      <button
                        type="button"
                        onClick={() => ascendUnit(matchingUnit.uid)}
                        title={`Ascend ${inspectedChamp.name} to ★${matchingUnit.star + 1}${
                          matchingDup ? ' (50% duplicate discount!)' : ''
                        }`}
                        className="px-1.5 py-0.5 rounded bg-[#E7B04B]/18 hover:bg-[#E7B04B]/32 border border-[#E7B04B]/55 text-[9px] font-mono font-bold text-[#FFE08A] cursor-pointer whitespace-nowrap"
                      >
                        ★{matchingUnit.star + 1} ({ascendCost}g)
                      </button>
                    )}
                    <button
                      onClick={() => setInspectUnitDefId(null)}
                      className="text-[#7D869B] hover:text-[#F5F1E8] p-0.5 cursor-pointer shrink-0"
                      aria-label="Close inspector"
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>

                {/* Equipped Gear Bar with ★5 Temper & Unequip (up to 8 slots) */}
                {matchingUnit && (
                  <div className="pt-1 border-t border-white/8 space-y-1">
                    <div className="flex items-center justify-between text-[9px] text-[#9BA8C7] font-mono">
                      <span>Gear ({matchingUnit.items.length}/{MAX_UNIT_ITEMS})</span>
                      {phase === 'PREP' && matchingUnit.items.length > 0 && (
                        <span>Click ↑★ to Temper or × to Unequip</span>
                      )}
                    </div>
                    {matchingUnit.items.length > 0 && (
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
                              {phase === 'PREP' && iStar < MAX_ITEM_STAR && (
                                <button
                                  type="button"
                                  onClick={() => upgradeEquippedItem(matchingUnit.uid, eqIdx)}
                                  title={`Temper ${it?.name} to ★${iStar + 1} (${upCost}g)`}
                                  className="px-1 rounded bg-[#7CE8FF]/15 hover:bg-[#7CE8FF]/30 text-[#7CE8FF] font-mono font-bold cursor-pointer"
                                >
                                  ↑{upCost}g
                                </button>
                              )}
                              {phase === 'PREP' && (
                                <button
                                  type="button"
                                  onClick={() => unequipUnitItem(matchingUnit.uid, eqIdx)}
                                  title={`Unequip ${it?.name} back to Bag`}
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

                {/* Stat Preview Delta when holding a Stash item + Favorite Gear */}
                {currentStats && nextStats && heldStashItemId && (
                  <div className="rounded-lg bg-[#141820] border border-[#E7B04B]/35 px-2 py-1 text-[10px] font-mono space-y-0.5">
                    <div className="flex items-center justify-between text-[#E7B04B]">
                      <span>Equipping {ITEMS[heldStashItemId]?.name} ★{heldItemStar}</span>
                      {!isSimpleHud && conflictHolders.length > 0 && (
                        <span className="text-[#FFCB63]">Also on {conflictHolders[0].name}</span>
                      )}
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

                {!isSimpleHud && comboNote && (
                  <div className="text-[10px] text-[#7CECC2] leading-tight truncate" title={comboNote}>
                    {comboNote}
                  </div>
                )}

                {/* Recommended Gear with Why Reasoning + Pin Favorite (Full HUD) */}
                {!isSimpleHud && insight.recommendedItems.length > 0 && (
                  <div className="flex items-center justify-between gap-1 pt-1 border-t border-white/8">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="text-[9px] text-[#9BA8C7] shrink-0">Rec:</span>
                      {insight.recommendedItems.slice(0, 2).map((rec) => {
                        const isFav = favUnitGear.includes(rec.itemId);
                        return (
                          <button
                            key={rec.itemId}
                            type="button"
                            onClick={() => {
                              sfx.click();
                              toggleFavoriteUnitItem(inspectedChamp.id, rec.itemId);
                            }}
                            title={`${ITEMS[rec.itemId]?.name}: ${rec.reason} (Click to pin favorite)`}
                            className={`px-1.5 py-0.5 rounded border text-[9px] inline-flex items-center gap-1 cursor-pointer truncate ${
                              isFav
                                ? 'bg-[#F5B742]/18 border-[#F5B742] text-[#FFE08A]'
                                : 'bg-[#0B0E1A]/80 border-white/12 text-[#D2D8E4]'
                            }`}
                          >
                            <ItemIcon id={rec.itemId} size={10} color={ITEMS[rec.itemId]?.color ?? '#F5B742'} />
                            <span className="truncate">{ITEMS[rec.itemId]?.name.split(' ')[0]}</span>
                            <Heart size={8} fill={isFav ? 'currentColor' : 'none'} className="shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                    {matchingUnit && matchingUnit.items.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          sfx.click();
                          saveStrategyLoadout({
                            name: `${inspectedChamp.name} Build`,
                            strategy: profile.id === 'protective' || profile.id === 'defensive' ? 'frontline' : profile.id === 'support' ? 'sustain' : 'crit-carry',
                            items: matchingUnit.items,
                            unitDefId: inspectedChamp.id,
                          });
                        }}
                        className="text-[9px] text-[#52E5B0] hover:underline shrink-0 cursor-pointer"
                        title="Save current items on this hero as a reusable Loadout Preset"
                      >
                        Save Build
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </aside>
      </div>

      {/* BOTTOM SHOP TRAY (compact, always fits in one screen) */}
      <div className="panel-surface rounded-xl p-1.5 sm:p-2 shrink-0 flex flex-col lg:flex-row gap-2 items-stretch">
        {/* Level / XP / HP Fortify / Economy Controls */}
        <div className="lg:w-64 shrink-0 flex flex-col justify-between gap-1 bg-[#141820] border border-[#2C3545] rounded-xl p-2">
          <div>
            <div className="flex items-center justify-between text-xs mb-0.5">
              <span className="font-semibold text-[#F5F1E8]">Level {activeCommander.level}</span>
              <span className="font-mono text-[10px] text-[#A8B1C2] tabular-nums">
                {activeCommander.level >= MAX_COMMANDER_LEVEL ? 'MAX (18)' : `${activeCommander.xp}/${xpNeeded} XP`}
              </span>
            </div>
            <div className="w-full h-1 bg-[#0C0F14] rounded-full overflow-hidden mb-1">
              <div
                className="h-full bg-[#5B94DC] transition-all duration-200"
                style={{
                  width: `${
                    activeCommander.level >= MAX_COMMANDER_LEVEL ? 100 : (activeCommander.xp / xpNeeded) * 100
                  }%`,
                }}
              />
            </div>
            <div
              className="flex items-center justify-between text-[9px] font-mono text-[#A8B1C2] tabular-nums cursor-help"
              title="Shop roll odds by champion gold cost. Level up to deploy up to 18 heroes."
            >
              <span className="text-[#C7CDD9]">1g:{odds[0]}%</span>
              <span className="text-[#5CC492]">2g:{odds[1]}%</span>
              <span className="text-[#72A7EC]">3g:{odds[2]}%</span>
              <span className="text-[#E7B04B]">4g:{odds[3]}%</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1">
            <button
              onClick={buyXp}
              disabled={phase !== 'PREP'}
              className={`py-1 px-1 rounded-lg bg-[#1E2532] hover:bg-[#273040] disabled:opacity-40 border border-[#343E4F] text-[10px] font-medium text-[#F5F1E8] transition-colors cursor-pointer ${
                activeCommander.gold < 4 && activeCommander.level < MAX_COMMANDER_LEVEL ? 'opacity-65' : ''
              }`}
              title={
                activeCommander.level >= MAX_COMMANDER_LEVEL
                  ? `Already at maximum Level ${MAX_COMMANDER_LEVEL}`
                  : activeCommander.gold < 4
                  ? `Need 4g (+${4 - activeCommander.gold}g more) for +7 XP`
                  : 'Buy +7 Commander XP (+1 board cap up to 18, Shortcut: F)'
              }
            >
              +7 XP (4g)
            </button>
            <button
              onClick={rerollShop}
              disabled={phase !== 'PREP'}
              className={`py-1 px-1 rounded-lg bg-[#E7B04B]/15 hover:bg-[#E7B04B]/25 disabled:opacity-40 border border-[#E7B04B]/45 text-[10px] font-semibold text-[#F6CA70] transition-colors inline-flex items-center justify-center gap-1 cursor-pointer ${
                activeCommander.freeRerolls === 0 &&
                activeCommander.gold < (dailyChallenge?.modifier.rerollCost ?? 2)
                  ? 'opacity-65'
                  : ''
              }`}
              title={
                activeCommander.freeRerolls > 0
                  ? 'Free Shop Reroll (Shortcut: D)'
                  : activeCommander.gold < (dailyChallenge?.modifier.rerollCost ?? 2)
                  ? `Need ${dailyChallenge?.modifier.rerollCost ?? 2}g (+${
                      (dailyChallenge?.modifier.rerollCost ?? 2) - activeCommander.gold
                    }g more) to reroll`
                  : 'Refresh Shop Heroes (Shortcut: D · Keys 1-5 buy slots)'
              }
            >
              <RefreshCw size={10} />
              {activeCommander.freeRerolls > 0
                ? `Free (${activeCommander.freeRerolls})`
                : `${dailyChallenge?.modifier.rerollCost ?? 2}g`}
            </button>
            <button
              onClick={toggleLockShop}
              disabled={phase !== 'PREP'}
              className={`py-1 px-1 rounded-lg border text-[10px] font-medium transition-colors inline-flex items-center justify-center gap-1 cursor-pointer ${
                activeCommander.shopLocked
                  ? 'bg-[#5B94DC]/20 border-[#5B94DC] text-[#A8CBFA]'
                  : 'bg-[#1E2532] border-[#343E4F] text-[#F5F1E8] hover:bg-[#273040]'
              }`}
              title="Freeze shop for next round (Shortcut: L)"
            >
              {activeCommander.shopLocked ? <Lock size={10} /> : <Unlock size={10} />}
              {activeCommander.shopLocked ? 'Locked' : 'Lock'}
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1">
            <button
              onClick={fortifyCommanderHp}
              disabled={phase !== 'PREP'}
              className={`py-1 px-1 rounded-lg bg-[#1A332B] hover:bg-[#224439] disabled:opacity-40 border border-[#36D399]/45 text-[9.5px] font-semibold text-[#7CECC2] transition-colors inline-flex items-center justify-center gap-0.5 cursor-pointer whitespace-nowrap ${
                activeCommander.gold < fortifyCost ? 'opacity-65' : ''
              }`}
              title={
                activeCommander.gold < fortifyCost
                  ? `Need ${fortifyCost}g (+${fortifyCost - activeCommander.gold}g more) to Fortify +15 Max HP & heal +15 HP`
                  : 'Upgrade Commander Max HP by +15 and heal +15 HP immediately'
              }
            >
              <Heart size={9} />
              +15 HP ({fortifyCost}g)
            </button>
            <button
              type="button"
              onClick={() => {
                if (bestAscend) {
                  ascendUnit(bestAscend.unit.uid);
                  return;
                }
                const upgradeable = activeCommander.units
                  .filter((u) => u.star < MAX_UNIT_STAR)
                  .map((u) => {
                    const def = CHAMP_BY_ID[u.defId];
                    const dup = findAscendDuplicate(activeCommander.units, u);
                    const cost = getUnitAscendCost(def?.cost ?? 1, u.star, Boolean(dup));
                    return { name: def?.name ?? 'Hero', nextStar: u.star + 1, cost };
                  })
                  .sort((a, b) => a.cost - b.cost)[0];
                sfx.error();
                if (upgradeable) {
                  const missing = Math.max(1, upgradeable.cost - activeCommander.gold);
                  showToast(
                    `Need ${upgradeable.cost}g (+${missing}g more) to ascend ${upgradeable.name} to ★${upgradeable.nextStar}.`
                  );
                } else {
                  showToast('No hero eligible to ascend yet — recruit a hero under ★5 first.');
                }
              }}
              disabled={phase !== 'PREP'}
              className={`py-1 px-1 rounded-lg border text-[9.5px] font-semibold transition-colors inline-flex items-center justify-center gap-0.5 whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                bestAscend
                  ? 'bg-[#E7B04B]/22 hover:bg-[#E7B04B]/35 border-[#E7B04B]/70 text-[#FFE8A3]'
                  : 'bg-[#1C222D] hover:bg-[#232A38] border-white/10 text-[#96A0B5] opacity-70'
              }`}
              title={
                bestAscend
                  ? `Quick Ascend ${bestAscend.def?.name ?? 'Hero'} to ★${bestAscend.unit.star + 1} for ${bestAscend.cost}g${
                      bestAscend.dup ? ' (50% duplicate discount!)' : ''
                    }`
                  : 'Click to check gold needed for your next ★Star Ascension'
              }
            >
              <Sparkles size={9} />
              {bestAscend ? `★${bestAscend.unit.star + 1} (${bestAscend.cost}g)` : 'Ascend'}
            </button>
            <button
              onClick={autoPlaceFormation}
              disabled={phase !== 'PREP'}
              className="py-1 px-1 rounded-lg bg-[#1C222D] hover:bg-[#252D3B] disabled:opacity-40 border border-white/12 text-[9.5px] font-medium text-[#D6D9E2] transition-colors cursor-pointer whitespace-nowrap"
              title="Auto-deploy bench units (frontline tanks on Row 4, ranged on Rows 5–6)"
            >
              Auto-Place
            </button>
          </div>
        </div>

        {/* 5 Shop Cards */}
        <div className="flex-1 min-w-0 grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {activeCommander.shop.map((defId, idx) => {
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
            const ownedCount = activeCommander.units.filter((u) => u.defId === defId && u.star === 1).length;
            const hasAscendTarget = activeCommander.units.some(
              (u) => u.defId === defId && u.star >= 2 && u.star < MAX_UNIT_STAR
            );
            const canAfford = activeCommander.gold >= def.cost;
            const roleKey = getChampionRole(def.id);
            const roleMeta = getRoleShortTag(roleKey);
            return (
              <button
                key={idx}
                disabled={phase !== 'PREP'}
                onClick={() => buyChampion(idx)}
                onMouseEnter={() => setInspectUnitDefId(defId)}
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
                  <UnitEmblem id={def.id} accent={def.accent} size={32} />
                  <div className="flex flex-col items-end leading-tight">
                    <span
                      className="font-mono text-xs font-semibold tabular-nums"
                      style={{ color: COST_COLORS[def.cost] }}
                    >
                      {def.cost}g
                    </span>
                    <span
                      className="text-[9px] font-medium"
                      style={{ color: roleMeta.color }}
                      title={roleMeta.label}
                    >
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
      </div>

      {/* ROUND SUMMARY MODAL — Compact viewport-fit with pinned Continue button */}
      {phase === 'ROUND_SUMMARY' && roundSummary && (
        <div className="fixed inset-0 z-[90] overlay-scrim flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-xl max-h-[90vh] flex flex-col modal-frame rounded-2xl p-4 sm:p-5 gap-3 anim-toast-in">
            {/* Pinned Header */}
            <div className="flex items-center justify-between gap-3 shrink-0 pb-2 border-b border-white/10">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 ${
                    roundSummary.winner === 'a'
                      ? 'bg-[#34A87F]/18 border-[#34A87F]/45 text-[#52D9A2]'
                      : roundSummary.winner === 'b'
                      ? 'bg-[#D95353]/18 border-[#D95353]/45 text-[#F28B82]'
                      : 'bg-[#E5A93B]/18 border-[#E5A93B]/45 text-[#F0BC5A]'
                  }`}
                >
                  {roundSummary.winner === 'a' ? <Trophy size={19} /> : <Swords size={19} />}
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] text-[#C4A86B] font-medium truncate">
                    Round {roundSummary.round} vs {roundSummary.opponentName}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2
                      className={`font-display text-xl sm:text-2xl font-semibold leading-tight ${
                        roundSummary.winner === 'a'
                          ? 'text-[#52D9A2]'
                          : roundSummary.winner === 'b'
                          ? 'text-[#F28B82]'
                          : 'text-[#F0BC5A]'
                      }`}
                    >
                      {roundSummary.winner === 'a'
                        ? mode === 'versus'
                          ? 'Player 1 Wins'
                          : 'Round Victory'
                        : roundSummary.winner === 'b'
                        ? mode === 'versus'
                          ? 'Player 2 Wins'
                          : 'Round Defeat'
                        : 'Round Draw'}
                    </h2>
                    {roundSummary.winner === 'a' && (
                      <VictoryStampBanner
                        stampId={equippedCosmetics?.victoryStamp}
                        size="sm"
                        animateKey={`ch_rd_${roundSummary.round}`}
                        labelOverride={mode === 'versus' ? 'PLAYER 1 TRIUMPH' : undefined}
                      />
                    )}
                  </div>
                </div>
              </div>
              <div className="text-right font-mono text-xs text-[#F5C758] font-semibold tabular-nums shrink-0">
                +
                {roundSummary.goldEarned.base +
                  roundSummary.goldEarned.interest +
                  roundSummary.goldEarned.streak +
                  roundSummary.goldEarned.victory}
                g
              </div>
            </div>

            {/* Scrollable Body (condensed so most rounds fit without any scrolling) */}
            <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2.5">
              {/* Explicit Surviving-Unit Damage Breakdown */}
              {roundSummary.damageToPlayer && (
                <div className="bg-[#231519]/90 border border-[#D95353]/35 rounded-xl p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#ECE8DF]">
                    <span>{roundSummary.damageToPlayer.loserName} Health Damage</span>
                    <span className="font-mono text-[#FF9E9E] tabular-nums">
                      -{roundSummary.damageToPlayer.totalDamage} HP ({roundSummary.damageToPlayer.previousHp} →{' '}
                      {roundSummary.damageToPlayer.newHp} HP)
                    </span>
                  </div>
                  <div className="text-[11px] text-[#B8C0D1] space-y-0.5 font-mono tabular-nums">
                    <div className="flex justify-between">
                      <span>Round {roundSummary.round} base damage</span>
                      <span>-{roundSummary.damageToPlayer.baseStageDamage}</span>
                    </div>
                    {roundSummary.damageToPlayer.unitBreakdown.map((u, i) => (
                      <div key={i} className="flex justify-between text-[#E5E9F0]">
                        <span>
                          Surviving {u.name} ({u.star >= 4 ? `★${u.star}` : '★'.repeat(u.star)})
                        </span>
                        <span>-{u.damage}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Compact Outcome Headline & Next Step Tip */}
              {roundSummary.outcomeAnalysis && (
                <div className="bg-[#151A23] border border-[#343E4F] rounded-xl px-3 py-2 space-y-1 text-left">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#E7B04B]">
                      {roundSummary.outcomeAnalysis.headline}
                    </span>
                    {roundSummary.outcomeAnalysis.reasons[0] && (
                      <span className="text-[11px] text-[#B8C0D1]">
                        {roundSummary.outcomeAnalysis.reasons[0]}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#6FE3B5]">
                    {roundSummary.outcomeAnalysis.nextStepTip}
                  </div>
                </div>
              )}

              {combatSnap && combatSnap.winner !== null && (
                <div className="text-left">
                  <BattleRecapCard
                    snapshot={combatSnap}
                    roundLabel={`Round ${roundSummary.round}`}
                  />
                </div>
              )}

              {/* Unified Rewards Strip: Gold + Health Recovered + Loot */}
              <div className="rounded-xl bg-[#161B26]/90 border border-white/10 px-3 py-2 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#A8B1C2] font-mono tabular-nums">
                    <span>Base +{roundSummary.goldEarned.base}g</span>
                    <span>Interest +{roundSummary.goldEarned.interest}g</span>
                    <span>Streak +{roundSummary.goldEarned.streak}g</span>
                    {roundSummary.goldEarned.victory > 0 && (
                      <span className="text-[#F5C758]">Win +{roundSummary.goldEarned.victory}g</span>
                    )}
                  </div>
                  {roundSummary.healthGained && roundSummary.healthGained.total > 0 && (
                    <span className="font-mono text-[11px] font-semibold text-[#52E5B0] tabular-nums">
                      +{roundSummary.healthGained.total} HP Recovered
                    </span>
                  )}
                </div>

                {roundSummary.lootDropped.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2.5 pt-1 border-t border-white/8">
                    <span className="text-[10px] uppercase tracking-wider text-[#9BA8C7] font-mono">Loot:</span>
                    {roundSummary.lootDropped.map((id, i) => (
                      <ItemTooltip key={i} itemId={id} contextLabel="Round Loot Drop">
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#F5C758] font-medium cursor-help">
                          <ItemIcon id={id} size={14} color={ITEMS[id].color} />
                          {ITEMS[id].name}
                        </span>
                      </ItemTooltip>
                    ))}
                  </div>
                )}
              </div>

              {roundSummary.shrineAvailable && !shrineClaimed && (
                <div className="bg-[#141A2E] border border-[#F5B742]/35 rounded-xl p-2.5 space-y-1.5">
                  <div className="text-xs font-semibold text-[#F5B742]">Sanctuary Shrine Blessing — Choose One</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    <button
                      onClick={() => {
                        sfx.heal();
                        setCommanders((prev) =>
                          prev.map((c, i) =>
                            i === 0 ? { ...c, hp: Math.min(c.maxHp, c.hp + 15) } : c
                          )
                        );
                        setShrineClaimed(true);
                        showToast('Shrine blessing: +15 HP restored!');
                      }}
                      className="py-1.5 px-2 rounded-lg bg-[#1A332B] hover:bg-[#23453B] border border-[#36D399]/45 text-[11px] font-semibold text-[#7CECC2] cursor-pointer"
                    >
                      +15 HP Mend
                    </button>
                    <button
                      onClick={() => {
                        sfx.heal();
                        setCommanders((prev) =>
                          prev.map((c, i) =>
                            i === 0
                              ? { ...c, maxHp: c.maxHp + 10, hp: Math.min(c.maxHp + 10, c.hp + 10) }
                              : c
                          )
                        );
                        setShrineClaimed(true);
                        showToast('Shrine blessing: +10 Max HP & +10 HP restored!');
                      }}
                      className="py-1.5 px-2 rounded-lg bg-[#152D38] hover:bg-[#1E3F4E] border border-[#7CE8FF]/45 text-[11px] font-semibold text-[#7CE8FF] cursor-pointer"
                    >
                      +10 Max HP &amp; Heal
                    </button>
                    <button
                      onClick={() => {
                        sfx.buy();
                        setCommanders((prev) =>
                          prev.map((c, i) => (i === 0 ? { ...c, gold: c.gold + 8 } : c))
                        );
                        setShrineClaimed(true);
                        showToast('Shrine blessing: +8 Bonus Gold!');
                      }}
                      className="py-1.5 px-2 rounded-lg bg-[#2A2315] hover:bg-[#3A301C] border border-[#F5B742]/45 text-[11px] font-semibold text-[#FFCB63] cursor-pointer"
                    >
                      +8 Gold
                    </button>
                    <button
                      onClick={() => {
                        sfx.merge();
                        setCommanders((prev) =>
                          prev.map((c, i) => (i === 0 ? addXpToCommander(c, 8) : c))
                        );
                        setShrineClaimed(true);
                        showToast('Shrine blessing: +8 XP gained!');
                      }}
                      className="py-1.5 px-2 rounded-lg bg-[#1B243E] hover:bg-[#253154] border border-[#6C9CE6]/45 text-[11px] font-semibold text-[#A8CBFA] cursor-pointer"
                    >
                      +8 XP
                    </button>
                  </div>
                </div>
              )}

              {roundSummary.unitStats.length > 0 && (
                <details className="rounded-xl bg-[#0D1324]/70 border border-white/10 px-3 py-2">
                  <summary className="text-[11px] font-semibold text-[#9BA8C7] flex items-center justify-between cursor-pointer select-none list-none">
                    <span className="inline-flex items-center gap-1.5">
                      <Activity size={12} className="text-[#5BA4F5]" />
                      Unit Damage Breakdown (Click to expand &amp; inspect)
                    </span>
                    <span className="font-mono text-[10px] text-[#7D8BA8]">
                      {roundSummary.unitStats.filter((u) => u.team === 'a').length} Allies
                    </span>
                  </summary>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mt-2">
                    {[...roundSummary.unitStats]
                      .sort((a, b) => b.damageDealt - a.damageDealt)
                      .slice(0, 6)
                      .map((u, idx) => (
                        <button
                          key={`${u.defId}_${idx}`}
                          type="button"
                          onClick={() => {
                            sfx.click();
                            setBreakdownUnit({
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
                          className="px-2 py-1.5 rounded-lg bg-[#0D1324] hover:bg-[#17203A] border border-white/10 text-left cursor-pointer"
                        >
                          <div className="flex items-center justify-between text-[10px]">
                            <span
                              className="font-semibold truncate"
                              style={{ color: u.team === 'a' ? '#7CECC2' : '#FFA8A4' }}
                            >
                              {u.name}
                            </span>
                            <span className="font-mono text-[#F5B742] shrink-0">{u.damageDealt}</span>
                          </div>
                          <div className="text-[9px] font-mono text-[#9BA8C7] flex justify-between">
                            <span>{u.star >= 4 ? `★${u.star}` : '★'.repeat(u.star)}</span>
                            <span>{u.kills} KO · {u.healingDone + u.shieldsGranted} H/S</span>
                          </div>
                        </button>
                      ))}
                  </div>
                </details>
              )}
            </div>

            {/* Pinned Continue Footer — Always reachable without scrolling */}
            <div className="shrink-0 pt-2 border-t border-white/10">
              <button
                onClick={advanceFromSummary}
                className="w-full py-2.5 sm:py-3 rounded-xl retro-cta font-semibold text-sm cursor-pointer"
              >
                {mode === 'ladder' && roundSummary.winner !== 'a' ? 'Adjust & Rematch Archetype' : 'Continue to Next Round'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL with Post-Match Progression Breakdown & Pinned Footer */}
      {phase === 'GAME_OVER' && gameOverInfo && (
        <div className="fixed inset-0 z-[90] overlay-scrim flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-lg max-h-[90vh] flex flex-col modal-frame rounded-2xl p-5 sm:p-6 text-center gap-3 anim-toast-in">
            <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-3">
              {gameOverInfo.won ? (
                <VictoryStampBanner
                  stampId={equippedCosmetics?.victoryStamp}
                  size="md"
                  animateKey={`ch_end_${round}`}
                  labelOverride={gameOverInfo.title}
                />
              ) : (
                <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F2645D]/15 border border-[#F2645D]/45 flex items-center justify-center shadow-[0_0_28px_rgba(242,100,93,0.22)]">
                  <Shield size={24} className="text-[#FFA8A4]" />
                </div>
              )}
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#ECE8DF]">{gameOverInfo.title}</h2>
                <p className="text-xs sm:text-sm text-[#A6AEC0] mt-1 leading-relaxed">{gameOverInfo.subtitle}</p>
              </div>
              {matchRewardsState && (
                <PostMatchBreakdown
                  xpEarned={matchRewardsState.xp}
                  shardsEarned={matchRewardsState.shards}
                  unitsDeployed={matchRewardsState.unitsDeployed}
                  synergiesActivated={matchRewardsState.synergiesActivated}
                  roundsSurvived={round}
                  damageDealt={matchRewardsState.damageDealt}
                />
              )}
            </div>
            <div className="shrink-0 pt-2.5 border-t border-white/10 space-y-2">
              {gameOverInfo.won && mode !== 'versus' && (
                <button
                  onClick={continueEndlessOrNextTier}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#193A32] to-[#1D3554] hover:from-[#214D43] hover:to-[#27466E] border border-[#7CE8FF]/55 text-[#7CE8FF] font-semibold text-xs sm:text-sm transition-all cursor-pointer"
                >
                  {mode === 'ladder'
                    ? `Enter Next Ladder Tier (Runs ${round + 1}–${round + 10} · +20 Max HP & +35 Heal)`
                    : `Continue Endless Mode (Round ${round + 1}+ · +20 Max HP & +35 Heal)`}
                </button>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => startNewMatch(mode, difficulty)}
                  className="py-2.5 px-4 rounded-xl retro-cta font-semibold text-sm cursor-pointer"
                >
                  Play Again
                </button>
                <button
                  onClick={onBackToLobby}
                  className="py-2.5 px-4 rounded-xl bg-[#1D2542] hover:bg-[#263156] border border-white/15 text-[#F4F2ED] font-semibold text-sm transition-colors cursor-pointer"
                >
                  Arena Lobby
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SAVE / LOAD MODAL */}
      {saveModalMode && (
        <SaveLoadModal
          mode={saveModalMode}
          currentGameData={buildSaveData()}
          onLoadSlot={handleLoadEntry}
          onResumeCoopRoom={onResumeCoopRoom}
          onClose={() => setSaveModalMode(null)}
        />
      )}

      {/* NEW GAME CONFIRM MODAL */}
      {showNewGameConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Restart Crown Hex"
          onClick={() => setShowNewGameConfirm(false)}
          className="fixed inset-0 z-50 overlay-scrim flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md modal-frame rounded-2xl p-6 space-y-5 anim-toast-in"
          >
            <div>
              <div className="text-xs text-[#F5B742] font-semibold uppercase tracking-wider mb-1">
                Start New Game
              </div>
              <h2 className="font-display text-2xl font-bold text-[#F4F2ED] uppercase tracking-wide">
                Restart Crown Hex?
              </h2>
              <p className="text-sm text-[#94A1BE] mt-1.5">
                Start fresh immediately with the current preset, or return to setup to pick a new mode or difficulty.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                onClick={() => startNewMatch(mode, difficulty)}
                className="py-2.5 px-3 rounded-xl retro-cta font-semibold text-xs cursor-pointer whitespace-nowrap"
              >
                Quick Restart
              </button>
              <button
                onClick={() => {
                  sfx.click();
                  setShowNewGameConfirm(false);
                  setPhase('SETUP');
                }}
                className="py-2.5 px-3 rounded-xl bg-[#1D2542] hover:bg-[#263156] border border-white/15 text-[#F4F2ED] font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                Game Options
              </button>
              <button
                onClick={() => {
                  sfx.click();
                  setShowNewGameConfirm(false);
                }}
                className="py-2.5 px-3 rounded-xl bg-transparent hover:bg-white/5 border border-white/10 text-[#94A1BE] font-medium text-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      {/* CO-OP & SQUAD CODE MODAL */}
      {showCoopModal && (
        <CoopModal
          defaultGame="crown-hex"
          exportSquadCode={encodeCrownHexSquad(activeCommander.units)}
          onImportSquadCode={(code) => {
            const parsed = decodeCrownHexSquad(code);
            if (!parsed) {
              return { ok: false, message: 'Invalid Crown Hex code (must start with CH1:).' };
            }
            setEnemyPreview(parsed);
            setCurrentOpponentId('friend_code');
            showToast("Friend's Squad Code loaded as next opponent!");
            return { ok: true, message: "Friend's formation loaded for your next battle!" };
          }}
          onClose={() => setShowCoopModal(false)}
        />
      )}

      <QuickPlayGuide
        game="crown-hex"
        forceOpen={showQuickGuide}
        onClose={() => setShowQuickGuide(false)}
      />

      {showFormationLab && (
        <FormationLabModal
          boardUnits={boardUnits}
          round={round}
          augments={activeCommander.augments}
          savedFormations={savedFormations}
          onSaveFormationNamed={saveNamedFormation}
          onDeleteFormation={deleteSavedFormation}
          onApplyCoordinates={applyCoordinateMap}
          onClose={() => setShowFormationLab(false)}
        />
      )}

      {breakdownUnit && (
        <CombatBreakdownModal
          unit={breakdownUnit}
          teamTotalDamage={
            combatSnap
              ? combatSnap.units
                  .filter((u) => u.team === breakdownUnit.team)
                  .reduce((s, u) => s + u.damageDealt, 0)
              : (roundSummary?.unitStats ?? [])
                  .filter((u) => u.team === breakdownUnit.team)
                  .reduce((s, u) => s + u.damageDealt, 0)
          }
          onClose={() => setBreakdownUnit(null)}
        />
      )}
    </div>
  );
};
