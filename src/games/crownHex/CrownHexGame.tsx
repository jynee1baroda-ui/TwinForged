import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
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
import {
  CombatBreakdownModal,
  CombatUnitBreakdownData,
} from '../../components/CombatBreakdownPanel';
import { CoopModal } from '../../components/CoopModal';
import { FormationLabModal, SavedFormationEntry } from '../../components/FormationLabModal';
import { QuickPlayGuide } from '../../components/QuickPlayGuide';
import { SaveLoadModal } from '../../components/SaveLoadModal';
import { ItemIcon, TraitIcon, UnitEmblem } from '../../components/UnitArt';
import { ItemTooltip } from '../../components/ItemTooltip';
import { CrownHexLoadoutTooltip } from '../../components/UnitEquipmentTooltip';
import { usePlayer } from '../../context/PlayerContext';
import { ASSETS } from '../../lib/assets';
import { sfx } from '../../lib/audio';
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
  RELIC_ITEMS,
  RIVAL_NAMES,
  SHOP_ODDS,
  TRAITS,
  XP_TO_NEXT_LEVEL,
  findRecipeResult,
  generateAiArmy,
  getActiveTraitCounts,
  getBossSiegeWave,
  getPvEWave,
  getSellValue,
  getTraitTierIndex,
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
  TraitId,
} from './types';

interface CrownHexGameProps {
  onBackToLobby: () => void;
  autoStartMode?: 'solo' | 'versus' | 'siege' | 'ladder' | null;
  autoCoopAlly?: boolean;
  initialSave?: CrownHexSaveData | null;
  onLoadAnySave?: (entry: SaveSlotEntry) => void;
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
      if (u.star >= 3) continue;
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
        for (const c of consumed) {
          for (const it of c.items) {
            if (combinedItems.length < 4) combinedItems.push(it);
          }
        }
        const upgradedStar = (keep.star + 1) as 2 | 3;
        const consumedIds = new Set(consumed.map((c) => c.uid));

        nextUnits = nextUnits
          .filter((u) => !consumedIds.has(u.uid))
          .map((u) =>
            u.uid === keep.uid
              ? { ...u, star: upgradedStar, items: combinedItems }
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

function addXpToCommander(cmd: CommanderState, amount: number): CommanderState {
  const startLevel = cmd.level;
  let { level, xp } = cmd;
  xp += amount;
  while (level < 10 && xp >= (XP_TO_NEXT_LEVEL[level] ?? 999)) {
    xp -= XP_TO_NEXT_LEVEL[level];
    level += 1;
  }
  if (level >= 10) xp = 0;
  const levelsGained = Math.max(0, level - startLevel);
  // Modest HP recovery on each level-up (+4 HP per level, capped at maxHp)
  const levelHeal = levelsGained * 4;
  return {
    ...cmd,
    level,
    xp,
    hp: levelHeal > 0 ? Math.min(cmd.maxHp, cmd.hp + levelHeal) : cmd.hp,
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
  initialSave,
  onLoadAnySave,
}) => {
  const {
    preferences,
    recordMatchOutcome,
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
  const [activePlayerIdx, setActivePlayerIdx] = useState<0 | 1>(0);
  const [commanders, setCommanders] = useState<CommanderState[]>([]);
  const [currentOpponentId, setCurrentOpponentId] = useState<string>('pve');
  const [activeArchetypeId, setActiveArchetypeId] = useState<AiArchetypeId | null>(null);
  const [enemyPreview, setEnemyPreview] = useState<OwnedUnit[]>([]);

  const [selectedUnitUid, setSelectedUnitUid] = useState<string | null>(null);
  const [selectedItemIdx, setSelectedItemIdx] = useState<number | null>(null);
  const [inspectUnitDefId, setInspectUnitDefId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [phaseBanner, setPhaseBanner] = useState<{
    title: string;
    subtitle: string;
    tone: 'combat' | 'prep' | 'merge' | 'relic';
  } | null>(null);
  const [forgeTab, setForgeTab] = useState<'stash' | 'armory'>('stash');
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
        setEnemyPreview(getBossSiegeWave(Math.min(6, r)));
        return;
      }
      if (curMode === 'ladder') {
        const arch = AI_ARCHETYPES[Math.min(AI_ARCHETYPES.length - 1, Math.max(0, r - 1))];
        setCurrentOpponentId(`arch_${arch.id}`);
        setActiveArchetypeId(arch.id);
        const scaleR = diff === 'veteran' ? r + 1 : diff === 'practice' ? Math.max(1, r - 1) : r;
        setEnemyPreview(generateArchetypeArmy(arch.id, scaleR, allyBoard));
        return;
      }
      if (isPvERound(r)) {
        setCurrentOpponentId('pve');
        setActiveArchetypeId(null);
        setEnemyPreview(getPvEWave(r));
        return;
      }
      const aliveRivals = cmds.filter((c) => !c.isPlayer && !c.eliminated);
      if (aliveRivals.length === 0) {
        setCurrentOpponentId('pve');
        setActiveArchetypeId(null);
        setEnemyPreview(getPvEWave(10));
        return;
      }
      const opp = aliveRivals[(r - 1) % aliveRivals.length];
      setCurrentOpponentId(opp.id);
      const rivalArch = getRivalArchetype(opp.name);
      setActiveArchetypeId(rivalArch.id);
      const effectiveRound = diff === 'veteran' ? r : diff === 'practice' ? Math.max(1, r - 1) : r;
      const army =
        rivalArch.id === 'tactician' || r >= 4
          ? generateArchetypeArmy(rivalArch.id, effectiveRound, allyBoard)
          : generateAiArmy(effectiveRound, cmds.findIndex((c) => c.id === opp.id));
      setEnemyPreview(army);
    },
    [difficulty]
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
      const startGold =
        selectedMode === 'siege' || selectedMode === 'ladder'
          ? 18
          : selectedDifficulty === 'turbo'
          ? 26
          : selectedDifficulty === 'practice'
          ? 28
          : 16;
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
      const starter: OwnedUnit = {
        uid: nextUid(),
        defId: 'iron_guard',
        star: 1,
        items: [],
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
          cmds.push(createCommander(`ai_${i}`, RIVAL_NAMES[i], false));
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
      if (selectedMode === 'ladder') {
        flashBanner('AI Ladder Tier 1', `${AI_ARCHETYPES[0].name} — ${AI_ARCHETYPES[0].identity}`, 'prep');
      } else if (archived) {
        showToast('Previous run safely archived in Saves');
      }
    },
    [difficulty, flashBanner, prepareEnemyForRound, showToast]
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

  const maxTeamSize = activeCommander ? activeCommander.level + activeCommander.bonusTeamSize : 2;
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
        boardPos: u.boardPos ? { ...u.boardPos } : null,
      })),
      bench: [...cmd.bench],
      items: [...cmd.items],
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
        sfx.error();
        showToast(`Need ${def.cost}g to recruit ${def.name}.`);
        return;
      }

      // Check if buying triggers an instant 3-of-a-kind merge even with full bench
      const sameStar1 = activeCommander.units.filter((u) => u.defId === defId && u.star === 1);
      const emptyBenchIdx = activeCommander.bench.findIndex((x) => x === null);
      if (emptyBenchIdx === -1 && sameStar1.length < 2) {
        sfx.error();
        showToast('Bench is full. Sell or deploy a unit first.');
        return;
      }

      const newUnit: OwnedUnit = {
        uid: nextUid(),
        defId,
        star: 1,
        items: [],
        boardPos: null,
        benchSlot: emptyBenchIdx === -1 ? null : emptyBenchIdx,
      };

      const nextBench = [...activeCommander.bench];
      if (emptyBenchIdx !== -1) nextBench[emptyBenchIdx] = newUnit.uid;
      const merged = tryAutoMerge([...activeCommander.units, newUnit], nextBench);

      const nextShop = [...activeCommander.shop];
      nextShop[shopIndex] = null;

      updateActiveCommander((c) => ({
        ...c,
        gold: c.gold - def.cost,
        units: merged.units,
        bench: merged.bench,
        shop: nextShop,
      }));

      if (merged.mergedNames.length > 0) {
        sfx.merge();
        const hasStar3 = merged.mergedNames.some((n) => n.includes('★3'));
        if (hasStar3) {
          incrementChallengeCounter('weeklyAscensions', 1);
        }
        flashBanner(
          hasStar3 ? '★3 Golden Ascension!' : 'Champion Upgraded!',
          merged.mergedNames.join(', '),
          'merge'
        );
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
      updateActiveCommander((c) => ({
        ...c,
        freeRerolls: c.freeRerolls - 1,
        shop: rollShop(c.level),
      }));
      return;
    }
    if (activeCommander.gold < 2) {
      sfx.error();
      showToast('Need 2g to reroll the shop.');
      return;
    }
    sfx.reroll();
    updateActiveCommander((c) => ({
      ...c,
      gold: c.gold - 2,
      shop: rollShop(c.level),
    }));
  }, [phase, activeCommander, updateActiveCommander, showToast]);

  const buyXp = useCallback(() => {
    if (phase !== 'PREP' || !activeCommander) return;
    if (activeCommander.level >= 10) {
      showToast('Already at maximum Level 10.');
      return;
    }
    if (activeCommander.gold < 4) {
      sfx.error();
      showToast('Need 4g to buy XP.');
      return;
    }
    sfx.buy();
    const beforeLv = activeCommander.level;
    const willLevel = activeCommander.xp + 6 >= (XP_TO_NEXT_LEVEL[beforeLv] ?? 999);
    updateActiveCommander((c) => addXpToCommander({ ...c, gold: c.gold - 4 }, 6));
    if (willLevel && beforeLv < 10) {
      showToast(`Leveled up to Lv.${beforeLv + 1}! +4 HP & +1 team slot.`);
    }
  }, [phase, activeCommander, updateActiveCommander, showToast]);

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
    (uid: string) => {
      if (phase !== 'PREP' || !activeCommander) return;
      if (lockedUnitUids.has(uid)) {
        sfx.error();
        showToast('Unit is locked. Unlock before selling.');
        return;
      }
      const unit = activeCommander.units.find((u) => u.uid === uid);
      if (!unit) return;
      pushUndo(activeCommander);
      const val = getSellValue(unit.defId, unit.star);
      sfx.sell();
      updateActiveCommander((c) => ({
        ...c,
        gold: c.gold + val,
        units: c.units.filter((u) => u.uid !== uid),
        bench: c.bench.map((id) => (id === uid ? null : id)),
        items: [...c.items, ...unit.items],
      }));
      setSelectedUnitUid(null);
      showToast(`Sold ${CHAMP_BY_ID[unit.defId]?.name ?? 'unit'} for ${val}g.`);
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
      sfx.click();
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
      const forged = findRecipeResult(itemA, itemB);
      if (!forged) {
        sfx.error();
        showToast('Those two items cannot combine.');
        return;
      }
      pushUndo(activeCommander);
      const nextStash = activeCommander.items.filter((_, i) => i !== idxA && i !== idxB);
      nextStash.unshift(forged);
      updateActiveCommander((c) => ({ ...c, items: nextStash }));
      setSelectedItemIdx(0);
      incrementChallengeCounter('dailyForges', 1);
      sfx.merge();
      flashBanner('Item Forged!', ITEMS[forged].name, 'merge');
      showToast(`Forged ${ITEMS[forged].name} in Stash! Click a hero to equip.`);
    },
    [phase, activeCommander, pushUndo, updateActiveCommander, incrementChallengeCounter, flashBanner, showToast]
  );

  const equipItemOnUnit = useCallback(
    (itemIdx: number, uid: string) => {
      if (phase !== 'PREP' || !activeCommander) return;
      const itemId = activeCommander.items[itemIdx];
      const unit = activeCommander.units.find((u) => u.uid === uid);
      if (!itemId || !unit) return;

      const nextStash = activeCommander.items.filter((_, idx) => idx !== itemIdx);
      const nextItems = [...unit.items];

      // Auto-forge if unit already holds a base component and we equip another base component
      let forgedName: string | null = null;
      if (ITEMS[itemId].isComponent) {
        const existingCompIdx = nextItems.findIndex((it) => ITEMS[it].isComponent);
        if (existingCompIdx !== -1) {
          const result = findRecipeResult(nextItems[existingCompIdx], itemId);
          if (result) {
            nextItems[existingCompIdx] = result;
            forgedName = ITEMS[result].name;
          } else if (nextItems.length < 4) {
            nextItems.push(itemId);
          } else {
            sfx.error();
            showToast('Unit already holds 4 items.');
            return;
          }
        } else if (nextItems.length < 4) {
          nextItems.push(itemId);
        } else {
          sfx.error();
          showToast('Unit already holds 4 items.');
          return;
        }
      } else {
        if (nextItems.length >= 4) {
          sfx.error();
          showToast('Unit already holds 4 items.');
          return;
        }
        nextItems.push(itemId);
      }

      pushUndo(activeCommander);
      updateActiveCommander((c) => ({
        ...c,
        items: nextStash,
        units: c.units.map((u) => (u.uid === uid ? { ...u, items: nextItems } : u)),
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
      if (targetUnit && targetUnit.items.length < 4) {
        sfx.merge();
        updateActiveCommander((c) => ({
          ...c,
          units: c.units.map((u) =>
            u.uid === targetUnit.uid ? { ...u, items: [...u.items, itemId] } : u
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
        }));
        setForgeTab('stash');
        setSelectedItemIdx(0);
        showToast(`Pulled ${ITEMS[itemId]?.name ?? itemId} into Match Stash — click a hero to equip!`);
      }
    },
    [phase, activeCommander, selectedUnitUid, consumeArmoryItem, pushUndo, updateActiveCommander, showToast]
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
    setCombatSnap(snap);
    setCombatPaused(false);
    setSelectedUnitUid(null);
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
  }, [commanders, mode, enemyPreview, coopAlly, round, activeArchetypeId, flashBanner]);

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
      if (phase === 'COMBAT' && raw === kb.pause) {
        e.preventDefault();
        setCombatPaused((p) => !p);
        return;
      }
      if (phase !== 'PREP') return;
      if (raw === kb.roll.toLowerCase() || raw === 'd') rerollShop();
      else if (raw === kb.buyXp.toLowerCase()) buyXp();
      else if (raw === kb.lockShop.toLowerCase()) toggleLockShop();
      else if (raw === 'e' && selectedUnitUid) sellUnit(selectedUnitUid);
      else if (raw === 'escape') {
        setSelectedUnitUid(null);
        setSelectedItemIdx(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, preferences.motor.keybinds, rerollShop, buyXp, toggleLockShop, sellUnit, selectedUnitUid]);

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
        ? BOSS_SIEGE_NAMES[Math.min(6, round)] ?? 'Citadel Boss'
        : pve
        ? round === 1
          ? 'Raider Camp'
          : round === 5
          ? 'Vault Golems'
          : 'Ash Drake'
        : commanders.find((c) => c.id === currentOpponentId)?.name ?? 'Rival';

    const lootDropped: ItemId[] = [];
    if (mode === 'siege' && winner !== 'b') {
      if (round >= 2) {
        lootDropped.push(RELIC_ITEMS[(round - 2) % RELIC_ITEMS.length]);
      } else {
        lootDropped.push(COMPONENT_ITEMS[Math.floor(Math.random() * COMPONENT_ITEMS.length)]);
      }
    } else if (mode === 'ladder' && winner !== 'b') {
      lootDropped.push(COMPONENT_ITEMS[Math.floor(Math.random() * COMPONENT_ITEMS.length)]);
      if (round >= 4) lootDropped.push(COMPONENT_ITEMS[Math.floor(Math.random() * COMPONENT_ITEMS.length)]);
    } else if (pve && winner !== 'b') {
      lootDropped.push(COMPONENT_ITEMS[Math.floor(Math.random() * COMPONENT_ITEMS.length)]);
      if (round >= 5) lootDropped.push(COMPONENT_ITEMS[Math.floor(Math.random() * COMPONENT_ITEMS.length)]);
    } else if (!pve && round % 3 === 0) {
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
      const base = round <= 3 ? 9 : 8;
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
    const shrineAvailable = pve && winner !== 'b';

    const nextCommanders = commanders.map((cmd, idx) => {
      if (idx === 0) {
        const lost = winner === 'b';
        const dmg = lost && damageBreakdown?.loserTeam === 'a' ? damageBreakdown.totalDamage : 0;
        const hpFloor = difficulty === 'practice' ? 1 : 0;
        const postDmgHp = Math.max(hpFloor, cmd.hp - dmg);
        const totalGold = p1Income.base + p1Income.interest + p1Income.streak + p1Income.victory;
        // Modest, balanced health gains: +2 HP on NPC win, +6 HP on PvE clear, +3 HP Co-op Ally gift on even rounds
        const winBonus = !lost && !pve && winner === 'a' && postDmgHp > 0 ? 2 : 0;
        const pveBonus = pve && winner !== 'b' && postDmgHp > 0 ? 6 : 0;
        const coopHeal =
          coopAlly && mode === 'solo' && round % 2 === 0 && postDmgHp > 0 && postDmgHp < cmd.maxHp - 5
            ? 3
            : 0;
        const coopGold =
          coopAlly && mode === 'solo' && round % 2 === 0 && coopHeal === 0 ? 3 : 0;
        const beforeLevel = cmd.level;
        const hpWithRoundHeal =
          postDmgHp > 0 ? Math.min(cmd.maxHp, postDmgHp + winBonus + pveBonus + coopHeal) : 0;

        const refreshed = addXpToCommander(
          {
            ...cmd,
            hp: hpWithRoundHeal,
            eliminated: postDmgHp <= 0,
            eliminatedRound: postDmgHp <= 0 ? round : cmd.eliminatedRound,
            gold: cmd.gold + totalGold + coopGold,
            streak: p1Income.newStreak,
            wins: cmd.wins + (winner === 'a' ? 1 : 0),
            losses: cmd.losses + (lost ? 1 : 0),
            items: [...cmd.items, ...lootDropped],
            shop: cmd.shopLocked ? cmd.shop : rollShop(cmd.level),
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
            shop: cmd.shopLocked ? cmd.shop : rollShop(cmd.level),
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
      setMatchRewardsState({
        xp: outcome.xp,
        shards: outcome.shards,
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
      if (mode === 'siege' && round >= 6 && p1.hp > 0) {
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
          title: 'Obsidian Sovereign Defeated!',
          subtitle: `Cleared all 6 Boss Siege waves with ${p1.hp}/100 HP remaining!`,
          placement: 1,
          won: true,
        });
        setPhase('GAME_OVER');
        return;
      }
      if (mode === 'ladder' && roundSummary?.winner === 'a' && round >= 6 && p1.hp > 0) {
        const rec = {
          game: 'crown-hex' as const,
          mode: 'ladder' as const,
          result: 'win' as const,
          placement: 1,
          roundReached: round,
          remainingHp: p1.hp,
          damageDealtTotal: totalMatchDmgRef.current,
          squadSummary: recordSquad(p1),
          winnerLabel: 'AI Ladder Champion',
        };
        finalizeReplayAndRewards(rec, p1, 'AI Ladder Champion');
        setGameOverInfo({
          title: 'AI Ladder Conquered!',
          subtitle: `Defeated all 6 Tactical AI Archetypes through The Commander with ${p1.hp}/100 HP remaining!`,
          placement: 1,
          won: true,
        });
        setPhase('GAME_OVER');
        return;
      }
      if (mode !== 'siege' && mode !== 'ladder' && aliveAiCount === 0) {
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
          subtitle: `Conquered all 7 rival commanders with ${p1.hp}/100 HP remaining!`,
          placement: 1,
          won: true,
        });
        setPhase('GAME_OVER');
        return;
      }
    }

    const ladderWon = mode !== 'ladder' || roundSummary?.winner === 'a';
    const nextRound = ladderWon ? round + 1 : round;
    setRound(nextRound);
    setActivePlayerIdx(0);
    setRoundSummary(null);
    setCombatSnap(null);
    setPrepSeconds(35);
    setRightTab('standings');
    const allyBoard = p1.units.filter((u) => u.boardPos !== null);
    prepareEnemyForRound(nextRound, commanders, mode, difficulty, allyBoard);

    if (ladderWon && (nextRound === 2 || nextRound === 6 || nextRound === 9)) {
      setAugmentChoices(pickRandomAugments());
      setPhase('AUGMENT');
    } else {
      setPhase('PREP');
      if (mode === 'ladder') {
        const nextArch = AI_ARCHETYPES[Math.min(5, nextRound - 1)];
        flashBanner(
          ladderWon ? `Tier ${nextRound}: ${nextArch.name}` : `Rematch vs ${nextArch.name}`,
          nextArch.introQuote,
          'prep'
        );
      }
    }
  }, [commanders, mode, round, roundSummary?.winner, difficulty, prepareEnemyForRound, recordMatchOutcome, flashBanner]);

  const chooseAugment = useCallback(
    (aug: AugmentDef) => {
      sfx.merge();
      setCommanders((prev) =>
        prev.map((c, idx) => {
          if (idx !== activePlayerIdx) return c;
          let updated: CommanderState = { ...c, augments: [...c.augments, aug.id] };
          switch (aug.id) {
            case 'crown_boon':
              updated.bonusTeamSize += 1;
              break;
            case 'golden_vault':
              updated.gold += 16;
              break;
            case 'free_refresh':
              updated.freeRerolls += 5;
              updated.gold += 4;
              break;
            case 'forged_anvil':
              updated.items = [
                ...updated.items,
                COMPONENT_ITEMS[Math.floor(Math.random() * COMPONENT_ITEMS.length)],
                COMPONENT_ITEMS[Math.floor(Math.random() * COMPONENT_ITEMS.length)],
              ];
              break;
            case 'field_medic':
              updated.hp = Math.min(updated.maxHp, updated.hp + 18);
              break;
            case 'master_artifact':
              updated.items = [
                ...updated.items,
                CRAFTED_ITEMS[Math.floor(Math.random() * CRAFTED_ITEMS.length)],
              ];
              break;
            case 'expedited_xp':
              updated = addXpToCommander(updated, 12);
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
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <button
          onClick={onBackToLobby}
          className="text-sm text-[#9BA3B5] hover:text-[#ECE8DF] mb-6 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          ← Back to Arena Lobby
        </button>

        <div className="grid lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-[#2C3446] min-h-[320px]">
            <img
              src={ASSETS.crownHexCard}
              alt="Crown Hex miniature champions on dark stone hex board"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#11141B] via-[#11141B]/45 to-transparent flex flex-col justify-end p-6">
              <div className="text-xs text-[#E5A93B] font-medium mb-1">6×6 Tactical Grid Auto Battler</div>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#ECE8DF] tracking-tight">
                Crown Hex
              </h1>
              <p className="text-sm text-[#C7CEDA] mt-2 leading-relaxed max-w-md">
                Draft 16 champions, fuse 3-of-a-kind star upgrades, forge artifacts, stack 6 trait synergies, and survive automated battles until one commander stands.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 panel-surface rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#ECE8DF] mb-3">Match Mode</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    onClick={() => { sfx.click(); setMode('solo'); }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      mode === 'solo'
                        ? 'border-[#E5A93B] bg-[#E5A93B]/10 text-[#ECE8DF]'
                        : 'border-[#2C3446] bg-[#141821] text-[#9BA3B5] hover:border-[#465169]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-xs text-[#ECE8DF]">
                      <Trophy size={14} className="text-[#E5A93B]" />
                      Solo Cup
                    </div>
                    <p className="text-[10px] text-[#9BA3B5] mt-1 leading-snug">
                      8-commander lobby &amp; PvE loot.
                    </p>
                  </button>

                  <button
                    onClick={() => { sfx.click(); setMode('ladder'); }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      mode === 'ladder'
                        ? 'border-[#7CE8FF] bg-[#7CE8FF]/12 text-[#ECE8DF]'
                        : 'border-[#2C3446] bg-[#141821] text-[#9BA3B5] hover:border-[#465169]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 font-semibold text-xs text-[#ECE8DF]">
                      <span className="inline-flex items-center gap-1">
                        <Medal size={14} className="text-[#7CE8FF]" />
                        AI Ladder
                      </span>
                    </div>
                    <p className="text-[10px] text-[#7CE8FF] mt-1 leading-snug font-mono">
                      {preferences.qol.ladderClearedTier}/6 Archetypes
                    </p>
                  </button>

                  <button
                    onClick={() => { sfx.click(); setMode('siege'); }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      mode === 'siege'
                        ? 'border-[#FF914D] bg-[#FF914D]/12 text-[#ECE8DF]'
                        : 'border-[#2C3446] bg-[#141821] text-[#9BA3B5] hover:border-[#465169]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-xs text-[#ECE8DF]">
                      <Flame size={14} className="text-[#FF914D]" />
                      Boss Siege
                    </div>
                    <p className="text-[10px] text-[#9BA3B5] mt-1 leading-snug">
                      6 boss waves &amp; Vault Relics.
                    </p>
                  </button>

                  <button
                    onClick={() => { sfx.click(); setMode('versus'); }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      mode === 'versus'
                        ? 'border-[#E5A93B] bg-[#E5A93B]/10 text-[#ECE8DF]'
                        : 'border-[#2C3446] bg-[#141821] text-[#9BA3B5] hover:border-[#465169]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-xs text-[#ECE8DF]">
                      <Users size={14} className="text-[#E5A93B]" />
                      2P Duel
                    </div>
                    <p className="text-[10px] text-[#9BA3B5] mt-1 leading-snug">
                      Local pass-and-play battle.
                    </p>
                  </button>
                </div>
                {mode === 'ladder' && (
                  <div className="mt-2.5 p-2.5 rounded-xl bg-[#0D1324]/85 border border-[#7CE8FF]/30 text-[11px] space-y-1">
                    <div className="font-semibold text-[#7CE8FF]">
                      Competitive AI Archetype Gauntlet (6 Strategists)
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
                                : 'bg-[#141A2E] border-white/10 text-[#C5CEE3]'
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

              <div className="flex items-center justify-between gap-4 py-3 border-y border-[#2C3446]">
                <div>
                  <div className="text-sm font-medium text-[#ECE8DF]">Preparation Countdown</div>
                  <div className="text-xs text-[#9BA3B5]">
                    {usePrepTimer ? '35s timer automatically triggers combat' : 'Relaxed pacing — click Start Combat when ready'}
                  </div>
                </div>
                <button
                  onClick={() => { sfx.click(); setUsePrepTimer((v) => !v); }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    usePrepTimer
                      ? 'bg-[#E5A93B] text-[#11141B]'
                      : 'bg-[#202736] text-[#ECE8DF] border border-[#2C3446] hover:bg-[#2A3347]'
                  }`}
                >
                  {usePrepTimer ? 'Timer On (35s)' : 'Timer Off'}
                </button>
              </div>

              <div>
                <h2 className="font-display text-lg font-semibold text-[#F4F2ED] tracking-wide uppercase mb-2.5">
                  New Game Preset
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'standard', label: 'Standard', desc: '12g · Lv.2 start' },
                      { id: 'turbo', label: 'Turbo Gold', desc: '22g · Lv.3 start' },
                      { id: 'practice', label: 'Practice', desc: '24g · Cannot KO' },
                      { id: 'veteran', label: 'Veteran AI', desc: 'Stronger rivals' },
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
                          : 'border-white/10 bg-[#141A2E] hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#F4F2ED]">{preset.label}</div>
                      <div className="text-[11px] text-[#94A1BE] mt-0.5">{preset.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {mode === 'solo' && (
                <div className="flex items-center justify-between gap-4 py-2.5 border-t border-white/10">
                  <div>
                    <div className="text-xs font-semibold text-[#F4F2ED]">Co-op Ally Assist</div>
                    <div className="text-[11px] text-[#94A1BE]">
                      Supply gifts every 2 rounds &amp; allied reinforcement on PvE boss waves
                    </div>
                  </div>
                  <button
                    onClick={() => { sfx.click(); setCoopAlly((v) => !v); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                      coopAlly
                        ? 'bg-[#36D399]/18 border-[#36D399]/60 text-[#7CECC2]'
                        : 'bg-[#1D2542] border-white/12 text-[#C7D0E4]'
                    }`}
                  >
                    {coopAlly ? 'Ally On' : 'Ally Off'}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3 text-center pt-1">
                <div className="py-2">
                  <div className="font-mono text-lg font-semibold text-[#F4F2ED] tabular-nums">100</div>
                  <div className="text-xs text-[#94A1BE]">Starting HP</div>
                </div>
                <div className="py-2 border-x border-white/10">
                  <div className="font-mono text-lg font-semibold text-[#F4F2ED] tabular-nums">18</div>
                  <div className="text-xs text-[#94A1BE]">Champions</div>
                </div>
                <div className="py-2">
                  <div className="font-mono text-lg font-semibold text-[#F4F2ED] tabular-nums">14</div>
                  <div className="text-xs text-[#94A1BE]">Weapons &amp; Relics</div>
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
                className="py-3.5 px-5 rounded-xl bg-[#1D2542] hover:bg-[#263156] border border-white/15 text-[#F4F2ED] font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
              >
                <FolderOpen size={16} className="text-[#F5B742]" />
                Load Save
              </button>
            </div>
          </div>
        </div>

        {saveModalMode && (
          <SaveLoadModal
            mode={saveModalMode}
            currentGameData={buildSaveData()}
            onLoadSlot={handleLoadEntry}
            onClose={() => setSaveModalMode(null)}
          />
        )}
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
                aug.tier === 'gold' ? 'card-gilded' : 'card-surface'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                      aug.tier === 'gold'
                        ? 'bg-[#E5A93B]/18 border-[#E5A93B]/45 text-[#F5C758]'
                        : 'bg-[#202736] border-white/10 text-[#C5CAD4]'
                    }`}
                  >
                    <Sparkles size={19} />
                  </div>
                  <span className="text-xs font-medium text-[#C4A86B]">
                    {aug.tier === 'gold' ? 'Gold Tier' : 'Silver Tier'}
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
  const odds = SHOP_ODDS[activeCommander.level] ?? SHOP_ODDS[1];
  const xpNeeded = XP_TO_NEXT_LEVEL[activeCommander.level] ?? 999;
  const sortedStandings = [...commanders].sort((a, b) => {
    if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
    if (a.hp !== b.hp) return b.hp - a.hp;
    return b.wins - a.wins;
  });

  const nextOpponentLabel =
    mode === 'versus'
      ? 'Player 2'
      : mode === 'ladder' && activeArchetypeId
      ? `${AI_ARCHETYPE_BY_ID[activeArchetypeId].name} (Tier ${AI_ARCHETYPE_BY_ID[activeArchetypeId].tier}/6)`
      : mode === 'siege'
      ? BOSS_SIEGE_NAMES[Math.min(6, round)] ?? 'Citadel Boss'
      : isPvERound(round)
      ? round === 1
        ? 'Raider Camp (PvE)'
        : round === 5
        ? 'Vault Golems (PvE)'
        : 'Ash Drake (PvE)'
      : commanders.find((c) => c.id === currentOpponentId)?.name ?? 'Rival';

  const inspectedChamp = inspectUnitDefId ? CHAMP_BY_ID[inspectUnitDefId] : null;
  const selectedUnit = selectedUnitUid
    ? activeCommander.units.find((u) => u.uid === selectedUnitUid) ?? null
    : null;
  const heldStashItemId =
    selectedItemIdx !== null ? activeCommander.items[selectedItemIdx] ?? null : null;

  return (
    <div className="max-w-[1440px] w-full mx-auto px-2.5 sm:px-4 py-1.5 space-y-1.5 lg:h-[calc(100dvh-3.6rem)] lg:overflow-hidden lg:flex lg:flex-col lg:space-y-0 lg:gap-1.5">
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
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-display font-semibold text-[#ECE8DF]">Round {round}</span>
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
                    activeCommander.hp > 55 ? '#34A87F' : activeCommander.hp > 25 ? '#E5A93B' : '#D95353',
                }}
              />
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums text-[#ECE8DF]">
              {activeCommander.hp}/{activeCommander.maxHp}
            </span>
          </div>

          <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-[#F0BC5A] tabular-nums">
            <Coins size={14} />
            {activeCommander.gold}g
          </div>

          <div className="hidden md:flex items-center gap-1.5 font-mono text-xs text-[#C5CAD4] tabular-nums">
            Team {boardUnits.length}/{maxTeamSize}
          </div>

          {phase === 'PREP' && (() => {
            const pPower = boardUnits.reduce(
              (sum, u) => sum + (CHAMP_BY_ID[u.defId]?.cost ?? 1) * (u.star === 3 ? 6 : u.star === 2 ? 2.8 : 1.2) + u.items.length * 0.9,
              0
            );
            const ePower = enemyPreview.reduce(
              (sum, u) => sum + (CHAMP_BY_ID[u.defId]?.cost ?? 1) * (u.star === 3 ? 6 : u.star === 2 ? 2.8 : 1.2) + u.items.length * 0.9,
              0
            );
            if ((mode !== 'solo' && mode !== 'ladder') || ePower <= 0) return null;
            const advantage = pPower >= ePower * 1.1 ? 'Favored' : pPower >= ePower * 0.85 ? 'Even' : 'Danger';
            const advColor = advantage === 'Favored' ? '#52E5B0' : advantage === 'Even' ? '#FFCB63' : '#FF9E9E';
            return (
              <div className="hidden xl:flex items-center gap-1.5 font-mono text-[11px] tabular-nums px-2.5 py-1 rounded-lg bg-[#0D1324]/80 border border-white/10">
                <span className="text-[#9BA8C7]">Matchup:</span>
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
                className="p-1.5 rounded-lg bg-[#202736] border border-[#2C3446] text-[#ECE8DF] hover:border-[#E5A93B] cursor-pointer"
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
                      ? 'bg-[#F5B742] text-[#0B0E1A] border-[#F5B742]'
                      : 'bg-[#1D2542] text-[#F4F2ED] border-white/12'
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
                setShowQuickGuide(true);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#1D2542] hover:bg-[#263156] border border-[#F5B742]/35 text-xs font-medium text-[#FFCB63] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              title="Open Quick Forge & Formation Guide"
            >
              <HelpCircle size={13} />
              <span className="hidden md:inline">Guide</span>
            </button>
            <button
              onClick={() => {
                sfx.click();
                setShowCoopModal(true);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#1D2542] hover:bg-[#263156] border border-white/12 text-xs font-medium text-[#F4F2ED] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              title="Co-op Hub & Squad Codes"
            >
              <Users size={13} className="text-[#36D399]" />
              <span className="hidden md:inline">Co-op</span>
            </button>
            <button
              onClick={() => {
                sfx.click();
                setSaveModalMode('save');
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#1D2542] hover:bg-[#263156] border border-white/12 text-xs font-medium text-[#F4F2ED] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              title="Save Game"
            >
              <Save size={13} className="text-[#F5B742]" />
              <span className="hidden sm:inline">Save</span>
            </button>
            <button
              onClick={() => {
                sfx.click();
                setSaveModalMode('load');
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#1D2542] hover:bg-[#263156] border border-white/12 text-xs font-medium text-[#F4F2ED] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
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
              className="px-2.5 py-1.5 rounded-lg bg-[#1D2542] hover:bg-[#263156] border border-white/12 text-xs font-medium text-[#F4F2ED] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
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
        <aside className="lg:col-span-3 lg:h-full lg:min-h-0 min-w-0 flex flex-col gap-1.5 order-2 lg:order-1">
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
                  <div
                    key={trait.id}
                    className={`flex items-center justify-between px-1.5 py-1 rounded-lg border text-[10px] transition-colors min-w-0 ${
                      tier >= 1
                        ? 'bg-[#E5A93B]/14 border-[#E5A93B]/55 text-[#FFF4D6]'
                        : tier === 0
                        ? 'bg-[#202736]/90 border-[#42506A] text-[#ECE8DF]'
                        : 'bg-[#11141B]/50 border-white/5 text-[#7D869B]'
                    }`}
                    title={`${trait.summary} — ${trait.bonuses.join(' | ')}`}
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
                ))}
            </div>
          </div>

          {/* Item Inventory, Direct Stash Forge & Persistent Vault Armory */}
          <div className="panel-surface rounded-xl p-2 lg:flex-1 lg:min-h-0 flex flex-col">
            <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#141821] rounded-lg shrink-0 mb-2">
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  setForgeTab('stash');
                }}
                className={`py-1 px-1.5 text-[10px] font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center justify-center gap-1 ${
                  forgeTab === 'stash' ? 'bg-[#252D3F] text-[#F5B742]' : 'text-[#8C96AC] hover:text-[#ECE8DF]'
                }`}
              >
                <Sparkles size={10} />
                Stash ({activeCommander.items.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  setForgeTab('armory');
                }}
                className={`py-1 px-1.5 text-[10px] font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center justify-center gap-1 ${
                  forgeTab === 'armory' ? 'bg-[#252D3F] text-[#52E5B0]' : 'text-[#8C96AC] hover:text-[#ECE8DF]'
                }`}
              >
                <Hammer size={10} />
                Armory ({getArmoryItemCount(preferences.qol.armory)})
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
              {forgeTab === 'armory' ? (
                <BattleArmoryPanel
                  game="crown-hex"
                  canDeploy={phase === 'PREP'}
                  onSelectOrDeploy={pullArmoryItem}
                />
              ) : (
                <>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] text-[#9BA3B5]">
                      {selectedItemIdx !== null ? 'Click hero to equip' : '2 base = Artifact'}
                    </span>
                    {selectedItemIdx !== null && (
                      <button
                        type="button"
                        onClick={() => setSelectedItemIdx(null)}
                        className="text-[10px] text-[#F5B742] hover:underline cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>

                  {activeCommander.items.length === 0 ? (
                    <div className="text-xs text-[#7D869B] py-3 text-center bg-[#11141B]/50 rounded-lg border border-dashed border-white/10">
                      Defeat PvE waves (R1, R5, R10) or open <strong className="text-[#52E5B0]">Armory</strong> above for forged gear.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
                      {activeCommander.items.map((itemId, idx) => {
                        const item = ITEMS[itemId];
                        const isSel = selectedItemIdx === idx;
                        const compareId =
                          selectedItemIdx !== null && selectedItemIdx !== idx
                            ? activeCommander.items[selectedItemIdx]
                            : null;
                        return (
                          <ItemTooltip
                            key={`${itemId}_${idx}`}
                            itemId={item.id}
                            compareItemId={compareId}
                            contextLabel={isSel ? 'Selected Gear' : 'Owned · Hover to inspect'}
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
                              className={`w-full p-2 rounded-lg text-left transition-all cursor-pointer ${
                                isSel ? 'card-gilded' : 'card-surface'
                              }`}
                            >
                              <div className="flex items-center gap-1.5">
                                <ItemIcon id={item.id} size={14} color={item.color} className="shrink-0" />
                                <span className="text-[11px] font-semibold truncate text-[#ECE8DF]">{item.name}</span>
                              </div>
                              <div className="text-[10px] text-[#A6AEC0] mt-0.5 truncate">{item.shortText}</div>
                            </button>
                          </ItemTooltip>
                        );
                      })}
                    </div>
                  )}

                  {/* Live Forge Recipe Preview + 1-Click Stash Fusion */}
                  {selectedItemIdx !== null &&
                    activeCommander.items[selectedItemIdx] &&
                    ITEMS[activeCommander.items[selectedItemIdx]]?.isComponent && (
                      <div className="mt-2 pt-2 border-t border-[#F5B742]/25 space-y-1">
                        <div className="text-[10px] font-semibold text-[#F5B742]">
                          Forge preview · click owned match to fuse:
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

                  {activeCommander.augments.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-[#2C3446]">
                      <div className="text-[11px] text-[#9BA3B5] mb-1">Active Boons</div>
                      <div className="space-y-1">
                        {activeCommander.augments.map((aid) => {
                          const aug = AUGMENTS.find((x) => x.id === aid);
                          return (
                            <div key={aid} className="text-[11px] text-[#F0BC5A] truncate">
                              • {aug?.name ?? aid}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </aside>

        {/* CENTER COLUMN: 6x6 Tactical Board + Bench */}
        <section className="lg:col-span-6 lg:h-full lg:min-h-0 min-w-0 flex flex-col gap-1.5 order-1 lg:order-2">
          {preferences.showBoardGuides && (
            <div className="panel-surface rounded-lg px-2.5 py-1 shrink-0 flex flex-wrap items-center justify-between gap-2 text-[10px] leading-tight">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="font-semibold" style={{ color: 'var(--color-team-enemy)' }}>
                  ▼ Enemy
                </span>
                <span className="font-semibold" style={{ color: 'var(--color-team-ally)' }}>
                  ▲ Row 4: Frontline Tanks
                </span>
                <span className="text-[#9BA8C7]">
                  Rows 5–6: Backline Ranged
                </span>
              </div>
              <span className="text-[#7D8BA8] hidden xl:inline">
                Melee steps up · Ranged fires in place
              </span>
            </div>
          )}
          {/* Board Frame (flexes cleanly to fit any viewport height without scrolling) */}
          <div className="relative rounded-2xl overflow-hidden border border-[#2C3446] p-1.5 sm:p-2 lg:flex-1 lg:min-h-0 flex flex-col">
            <img
              src={mode === 'siege' || round >= 8 ? ASSETS.bossArenaBg : ASSETS.crownHexArenaBg}
              alt={mode === 'siege' ? 'Obsidian citadel boss chamber' : 'Dark marble rune sanctum'}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-60 pointer-events-none"
            />
            <div className="absolute inset-0 bg-[#11141B]/52 pointer-events-none" />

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
                    className={`relative rounded-xl border transition-all flex items-center justify-center backdrop-blur-[2px] ${
                      isSuggestedDest
                        ? 'ring-2 ring-[#F5B742] ring-inset bg-[#F5B742]/20 border-[#F5B742]'
                        : isPlayerSide
                        ? isSelectedTile
                          ? 'bg-[#F5B742]/28 border-[#F5B742] shadow-[0_0_16px_rgba(245,183,66,0.3)]'
                          : selectedUnitUid && !prepPlayerUnit && phase === 'PREP'
                          ? 'bg-[#36D399]/16 border-[#36D399]/55 hover:bg-[#36D399]/28 cursor-pointer'
                          : inHoverRange
                          ? 'bg-[#5BA4F5]/18 border-[#5BA4F5]/65'
                          : row === 3
                          ? 'bg-[#15243A]/78 zone-ally-front border-[#36D399]/40 hover:border-[#36D399]/75'
                          : 'bg-[#121C32]/72 border-[#566C9E]/28 hover:border-[#F5B742]/55'
                        : inHoverRange
                        ? 'bg-[#E5A93B]/18 border-[#E5A93B]/65'
                        : row === 2
                        ? 'bg-[#2A1926]/62 zone-enemy-stripe'
                        : 'bg-[#211521]/58 border-[#8C4552]/30'
                    }`}
                  >
                    {/* Prep Tactical Exposure / Flank Indicator */}
                    {!isCombatView && isPlayerSide && prepPlayerUnit && (() => {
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
                          <UnitEmblem
                            id={combatUnit.defId}
                            accent={combatUnit.accent}
                            size={26}
                            className="drop-shadow"
                          />
                          <div className="w-full flex items-center justify-center gap-0.5 leading-none min-h-[18px]">
                            {combatUnit.items.length > 0 ? (
                              combatUnit.items.map((it, i) => {
                                const itemDef = ITEMS[it];
                                const isForged = itemDef && !itemDef.isComponent;
                                return (
                                  <span
                                    key={i}
                                    className={`w-[18px] h-[18px] rounded-[5px] bg-[#0B0E1A]/95 flex items-center justify-center border ${
                                      isForged ? 'border-[#F5B742]/80' : 'border-white/30'
                                    }`}
                                  >
                                    {itemDef && <ItemIcon id={it} size={12} color={itemDef.color} />}
                                  </span>
                                );
                              })
                            ) : (
                              <span className="text-[9px] font-mono" style={{ color: STAR_COLORS[combatUnit.star] }}>
                                {'★'.repeat(combatUnit.star)}
                              </span>
                            )}
                            {combatUnit.stunTimer > 0 && (
                              <span className="text-[8px] font-mono text-[#C4B5FD] ml-0.5">
                                STN{Math.ceil(combatUnit.stunTimer)}
                              </span>
                            )}
                            {combatUnit.tauntTimer > 0 && (
                              <span className="text-[8px] font-mono text-[#FFCB63] ml-0.5">
                                TNT
                              </span>
                            )}
                            {combatUnit.hasteTimer > 0 && (
                              <span className="text-[8px] font-mono text-[#52E5B0] ml-0.5">
                                HST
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
                          teamLabel="Ally"
                        >
                          <div
                            draggable={!isLocked}
                            onDragStart={() => {
                              if (isLocked) return;
                              dragUnitRef.current = prepPlayerUnit.uid;
                              setSelectedUnitUid(prepPlayerUnit.uid);
                            }}
                            className={`relative w-full h-full p-0.5 flex flex-col items-center justify-between ${
                              isLocked ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
                            }`}
                          >
                            <span
                              className="absolute top-0.5 left-0.5 px-1 rounded text-[8px] font-mono font-bold leading-tight bg-[#0B0E1A]/85 border border-white/15"
                              style={{ color: roleMeta.color }}
                              title={roleMeta.label}
                            >
                              {roleMeta.tag}
                            </span>
                            {isLocked && (
                              <span
                                className="absolute top-0.5 right-0.5 text-[#F5B742]"
                                title="Locked unit"
                              >
                                <Lock size={9} />
                              </span>
                            )}
                            <div
                              className="text-[10px] font-mono leading-none font-bold"
                              style={{ color: STAR_COLORS[prepPlayerUnit.star] }}
                            >
                              {'★'.repeat(prepPlayerUnit.star)}
                            </div>
                            <UnitEmblem id={prepPlayerUnit.defId} accent={def?.accent} size={26} />
                            <div className="w-full flex items-center justify-center gap-0.5 min-h-[18px] overflow-hidden">
                              {prepPlayerUnit.items.map((it, i) => {
                                const itemDef = ITEMS[it];
                                const isRelic = RELIC_ITEMS.includes(it);
                                const isForged = itemDef && !itemDef.isComponent;
                                return (
                                  <ItemTooltip
                                    key={i}
                                    itemId={it}
                                    contextLabel={
                                      isRelic
                                        ? `Relic on ${def?.name ?? 'Ally'}`
                                        : isForged
                                        ? `Forged on ${def?.name ?? 'Ally'}`
                                        : `Base component on ${def?.name ?? 'Ally'}`
                                    }
                                  >
                                    <span
                                      className={`w-[18px] h-[18px] rounded-[5px] bg-[#0B0E1A]/95 border flex items-center justify-center cursor-help transition-transform hover:scale-110 ${
                                        isRelic
                                          ? 'border-[#7CE8FF] shadow-[0_0_8px_rgba(124,232,255,0.4)]'
                                          : isForged
                                          ? 'border-[#F5B742] shadow-[0_0_6px_rgba(245,183,66,0.35)]'
                                          : 'border-white/35'
                                      }`}
                                    >
                                      {itemDef && <ItemIcon id={it} size={12} color={itemDef.color} />}
                                    </span>
                                  </ItemTooltip>
                                );
                              })}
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
                          teamLabel="Enemy"
                        >
                          <div className="w-full h-full p-0.5 flex flex-col items-center justify-between opacity-95 overflow-hidden">
                            <div
                              className="text-[9px] font-mono leading-none font-bold"
                              style={{ color: 'var(--color-team-enemy)' }}
                            >
                              ▼{'★'.repeat(prepEnemyUnit.star)}
                            </div>
                            <UnitEmblem id={prepEnemyUnit.defId} accent={def?.accent ?? '#D95353'} size={24} />
                            <div className="flex items-center justify-center gap-0.5 min-h-[18px] max-w-full overflow-hidden">
                              {prepEnemyUnit.items.length > 0 ? (
                                prepEnemyUnit.items.map((it, i) => {
                                  const itemDef = ITEMS[it];
                                  const isRelic = RELIC_ITEMS.includes(it);
                                  const isForged = itemDef && !itemDef.isComponent;
                                  return (
                                    <ItemTooltip
                                      key={i}
                                      itemId={it}
                                      compareItemId={
                                        selectedItemIdx !== null ? activeCommander.items[selectedItemIdx] : null
                                      }
                                      contextLabel={`Enemy ${def?.name ?? 'Unit'}`}
                                    >
                                      <span
                                        className={`w-[18px] h-[18px] rounded-[5px] bg-[#1A0E14]/95 border flex items-center justify-center cursor-help transition-transform hover:scale-110 ${
                                          isRelic
                                            ? 'border-[#7CE8FF]'
                                            : isForged
                                            ? 'border-[#F5B742]'
                                            : 'border-[#F26B5E]/60'
                                        }`}
                                      >
                                        {itemDef && <ItemIcon id={it} size={12} color={itemDef.color} />}
                                      </span>
                                    </ItemTooltip>
                                  );
                                })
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

          {/* Reserve Bench (8 Slots) + Quick Board Controls (Undo, Lock, Sort, Formations) */}
          <div className="panel-surface rounded-xl px-2 py-1 shrink-0 relative">
            <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5 mb-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-medium text-[#9BA3B5]">Bench (8)</span>
                {phase === 'PREP' && (
                  <>
                    <button
                      type="button"
                      onClick={undoLastAction}
                      disabled={placementUndoStack.length === 0}
                      className="px-1.5 py-0.5 rounded bg-[#141821] hover:bg-[#202736] disabled:opacity-35 border border-white/10 text-[10px] text-[#D2D8E4] inline-flex items-center gap-1 cursor-pointer"
                      title="Undo last board/bench/item action"
                    >
                      <Undo2 size={10} />
                      Undo
                    </button>
                    <button
                      type="button"
                      onClick={sortBench}
                      className="px-1.5 py-0.5 rounded bg-[#141821] hover:bg-[#202736] border border-white/10 text-[10px] text-[#D2D8E4] inline-flex items-center gap-1 cursor-pointer"
                      title="Sort bench units by Star & Cost"
                    >
                      <ArrowUpDown size={10} />
                      Sort
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowFormationMenu((v) => !v)}
                      className={`px-1.5 py-0.5 rounded border text-[10px] inline-flex items-center gap-1 cursor-pointer ${
                        showFormationMenu
                          ? 'bg-[#E5A93B]/20 border-[#E5A93B] text-[#F5B742]'
                          : 'bg-[#141821] hover:bg-[#202736] border-white/10 text-[#D2D8E4]'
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
                      className="px-1.5 py-0.5 rounded bg-[#141A2E] hover:bg-[#1E2744] border border-[#5BA4F5]/45 text-[10px] text-[#8EC5FC] inline-flex items-center gap-1 cursor-pointer"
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
              </div>

              {selectedUnit && (() => {
                const breakWarn = selectedUnit.boardPos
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
                    <button
                      type="button"
                      onClick={() => sellUnit(selectedUnit.uid)}
                      className="text-[10px] text-[#E07A7A] hover:text-[#F5A0A0] font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 size={11} />
                      Sell (+{getSellValue(selectedUnit.defId, selectedUnit.star)}g)
                    </button>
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
            <div className="grid grid-cols-8 gap-1">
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
                    className={`h-10 rounded-lg border flex flex-col items-center justify-center p-0.5 transition-all cursor-pointer ${
                      isSel
                        ? 'bg-[#E5A93B]/20 border-[#E5A93B]'
                        : 'bg-[#141821] border-[#2C3446] hover:border-[#4A5670]'
                    }`}
                    title={def ? `${def.name} ★${unit?.star}` : `Bench Slot ${slot + 1}`}
                  >
                    {unit && def ? (
                      <CrownHexLoadoutTooltip
                        defId={unit.defId}
                        star={unit.star}
                        items={unit.items}
                        teamLabel="Ally"
                        className="w-full h-full flex flex-col items-center justify-center"
                      >
                        <span
                          className="text-[8px] font-mono leading-none"
                          style={{ color: STAR_COLORS[unit.star] }}
                        >
                          {'★'.repeat(unit.star)}
                        </span>
                        <UnitEmblem id={unit.defId} accent={def.accent} size={20} />
                        {unit.items.length > 0 && (
                          <div className="flex items-center gap-0.5">
                            {unit.items.map((it, i) => (
                              <ItemIcon key={i} id={it} size={9} color={ITEMS[it]?.color ?? '#F5B742'} />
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

        {/* RIGHT COLUMN: Standings / Scout / Coach / Damage / Log + Inspector */}
        <aside className="lg:col-span-3 lg:h-full lg:min-h-0 min-w-0 flex flex-col gap-1.5 order-3">
          <div className="panel-surface rounded-xl p-2 lg:flex-1 lg:min-h-0 min-w-0 flex flex-col gap-1.5">
            <div className="grid grid-cols-5 gap-0.5 p-1 bg-[#141821] rounded-lg shrink-0">
              {(
                [
                  { id: 'standings', label: 'HP' },
                  { id: 'scout', label: 'Scout' },
                  { id: 'coach', label: 'Coach' },
                  { id: 'damage', label: 'Dmg' },
                  { id: 'log', label: 'Log' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => {
                    sfx.click();
                    setRightTab(tab.id);
                  }}
                  className={`py-1.5 text-[10px] font-semibold rounded-md transition-colors cursor-pointer ${
                    rightTab === tab.id
                      ? 'bg-[#252D3F] text-[#F5B742]'
                      : 'text-[#8C96AC] hover:text-[#ECE8DF]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

          {rightTab === 'standings' && (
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

          {rightTab === 'scout' && (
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
                                  <span style={{ color: STAR_COLORS[eu.star] }}>{'★'.repeat(eu.star)}</span>
                                </div>
                                <div className="text-[9px] text-[#9BA8C7] truncate">
                                  {ed?.traits.map((t) => TRAITS[t].name).join(' · ')}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              {eu.items.map((it, idx) => (
                                <ItemTooltip key={idx} itemId={it} contextLabel={`Enemy ${ed?.name}`}>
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

          {rightTab === 'coach' && teamAnalysis && (
            <TacticalAnalyzerPanel
              analysis={teamAnalysis}
              canEdit={phase === 'PREP'}
              onApplySuggestedFormation={applySuggestedFormation}
              onPreviewSuggestedFormation={setPreviewSuggested}
            />
          )}

          {rightTab === 'damage' && (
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
                        });
                      }}
                      className="w-full text-left space-y-1 p-1 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
                      title="Click for full unit combat breakdown"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#ECE8DF] truncate">
                          {u.name} <span style={{ color: STAR_COLORS[u.star] }}>{'★'.repeat(u.star)}</span>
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

          {rightTab === 'log' && (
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
              ? previewUnitStatsWithItems(matchingUnit.defId, matchingUnit.star, matchingUnit.items)
              : null;
            const nextStats =
              matchingUnit && heldStashItemId
                ? previewUnitStatsWithItems(matchingUnit.defId, matchingUnit.star, [
                    ...matchingUnit.items.slice(0, 2),
                    heldStashItemId,
                  ])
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
            return (
              <div className="panel-surface rounded-xl px-3 py-2 space-y-1.5 text-[11px] shrink-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <UnitEmblem id={inspectedChamp.id} accent={inspectedChamp.accent} size={28} className="shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-[#ECE8DF] truncate">{inspectedChamp.name}</span>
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
                      </div>
                      <div className="text-[#9BA3B5] leading-snug line-clamp-2 text-[10px]">
                        <span className="text-[#E5A93B] font-medium">{inspectedChamp.abilityName}:</span>{' '}
                        {inspectedChamp.abilityDesc}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => setInspectUnitDefId(null)}
                    className="text-[#7D869B] hover:text-[#ECE8DF] p-0.5 cursor-pointer shrink-0"
                    aria-label="Close inspector"
                  >
                    <X size={13} />
                  </button>
                </div>

                {/* Stat Preview Delta when holding a Stash item + Favorite Gear */}
                {currentStats && nextStats && heldStashItemId && (
                  <div className="rounded-lg bg-[#0D1324] border border-[#F5B742]/35 px-2 py-1 text-[10px] font-mono space-y-0.5">
                    <div className="flex items-center justify-between text-[#F5B742]">
                      <span>Equipping {ITEMS[heldStashItemId]?.name}</span>
                      {conflictHolders.length > 0 && (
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

                {comboNote && (
                  <div className="text-[10px] text-[#7CECC2] leading-tight truncate" title={comboNote}>
                    {comboNote}
                  </div>
                )}

                {/* Recommended Gear with Why Reasoning + Pin Favorite */}
                {insight.recommendedItems.length > 0 && (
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
        {/* Level / XP / Economy Controls */}
        <div className="lg:w-56 shrink-0 flex flex-col justify-between gap-1 bg-[#141821] border border-[#242B3B] rounded-xl p-2">
          <div>
            <div className="flex items-center justify-between text-xs mb-0.5">
              <span className="font-semibold text-[#ECE8DF]">Level {activeCommander.level}</span>
              <span className="font-mono text-[10px] text-[#9BA3B5] tabular-nums">
                {activeCommander.level >= 10 ? 'MAX' : `${activeCommander.xp}/${xpNeeded} XP`}
              </span>
            </div>
            <div className="w-full h-1 bg-[#0C0F14] rounded-full overflow-hidden mb-0.5">
              <div
                className="h-full bg-[#5B94DC] transition-all duration-200"
                style={{ width: `${activeCommander.level >= 10 ? 100 : (activeCommander.xp / xpNeeded) * 100}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[9px] font-mono text-[#8A94A8] tabular-nums">
              <span className="text-[#B0B8C7]">{odds[0]}%</span>
              <span className="text-[#5CC492]">{odds[1]}%</span>
              <span className="text-[#72A7EC]">{odds[2]}%</span>
              <span className="text-[#F0BC5A]">{odds[3]}%</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1">
            <button
              onClick={buyXp}
              disabled={phase !== 'PREP'}
              className="py-1 px-1 rounded-lg bg-[#202736] hover:bg-[#2A3347] disabled:opacity-40 border border-[#2C3446] text-[10px] font-medium text-[#ECE8DF] transition-colors cursor-pointer"
              title="Buy +6 Commander XP (Shortcut: F)"
            >
              +6 XP (4g)
            </button>
            <button
              onClick={rerollShop}
              disabled={phase !== 'PREP'}
              className="py-1 px-1 rounded-lg bg-[#E5A93B]/15 hover:bg-[#E5A93B]/25 disabled:opacity-40 border border-[#E5A93B]/45 text-[10px] font-semibold text-[#F6CA70] transition-colors inline-flex items-center justify-center gap-1 cursor-pointer"
              title="Shortcut: D"
            >
              <RefreshCw size={10} />
              {activeCommander.freeRerolls > 0 ? `Free (${activeCommander.freeRerolls})` : '2g'}
            </button>
            <button
              onClick={toggleLockShop}
              disabled={phase !== 'PREP'}
              className={`py-1 px-1 rounded-lg border text-[10px] font-medium transition-colors inline-flex items-center justify-center gap-1 cursor-pointer ${
                activeCommander.shopLocked
                  ? 'bg-[#5B94DC]/20 border-[#5B94DC] text-[#A8CBFA]'
                  : 'bg-[#202736] border-[#2C3446] text-[#ECE8DF] hover:bg-[#2A3347]'
              }`}
              title="Shortcut: L"
            >
              {activeCommander.shopLocked ? <Lock size={10} /> : <Unlock size={10} />}
              {activeCommander.shopLocked ? 'Locked' : 'Lock'}
            </button>
          </div>
          <button
            onClick={autoPlaceFormation}
            disabled={phase !== 'PREP'}
            className="w-full py-1 rounded-lg bg-[#1D2542] hover:bg-[#263156] disabled:opacity-40 border border-white/12 text-[10px] font-medium text-[#C7D0E4] transition-colors cursor-pointer"
            title="Auto-deploy bench units (frontline tanks, backline ranged)"
          >
            Auto-Place Squad
          </button>
        </div>

        {/* 5 Shop Cards */}
        <div className="flex-1 min-w-0 grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {activeCommander.shop.map((defId, idx) => {
            if (!defId) {
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-dashed border-white/10 bg-[#11141B]/35 flex items-center justify-center text-xs text-[#5A647B] min-h-[76px]"
                >
                  Sold
                </div>
              );
            }
            const def = CHAMP_BY_ID[defId];
            const ownedCount = activeCommander.units.filter((u) => u.defId === defId && u.star === 1).length;
            const canAfford = activeCommander.gold >= def.cost;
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
                    : canAfford
                    ? 'card-surface'
                    : 'card-surface opacity-60'
                }`}
              >
                <div className="flex items-start justify-between gap-1">
                  <UnitEmblem id={def.id} accent={def.accent} size={32} />
                  <span
                    className="font-mono text-xs font-semibold tabular-nums"
                    style={{ color: COST_COLORS[def.cost] }}
                  >
                    {def.cost}g
                  </span>
                </div>

                <div className="mt-1">
                  <div className="text-xs font-semibold text-[#ECE8DF] truncate flex items-center justify-between gap-1">
                    <span className="truncate">{def.name}</span>
                    {ownedCount >= 2 && (
                      <span className="text-[10px] font-mono text-[#F5C758] shrink-0">★2!</span>
                    )}
                    {ownedCount === 1 && (
                      <span className="text-[10px] font-mono text-[#68D3A8] shrink-0">Pair</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-[#A6AEC0] mt-0.5">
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

      {/* ROUND SUMMARY MODAL with Explicit Surviving-Unit HP Damage Breakdown */}
      {phase === 'ROUND_SUMMARY' && roundSummary && (
        <div className="fixed inset-0 z-50 overlay-scrim flex items-center justify-center p-4">
          <div className="w-full max-w-lg modal-frame rounded-2xl p-6 sm:p-7 space-y-5 anim-toast-in">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center border shrink-0 ${
                    roundSummary.winner === 'a'
                      ? 'bg-[#34A87F]/18 border-[#34A87F]/45 text-[#52D9A2]'
                      : roundSummary.winner === 'b'
                      ? 'bg-[#D95353]/18 border-[#D95353]/45 text-[#F28B82]'
                      : 'bg-[#E5A93B]/18 border-[#E5A93B]/45 text-[#F0BC5A]'
                  }`}
                >
                  {roundSummary.winner === 'a' ? <Trophy size={22} /> : <Swords size={22} />}
                </div>
                <div>
                  <div className="text-xs text-[#C4A86B] font-medium mb-0.5">
                    Round {roundSummary.round} vs {roundSummary.opponentName}
                  </div>
                  <h2
                    className={`font-display text-3xl font-semibold ${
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
                </div>
              </div>
              <div className="text-right font-mono text-xs text-[#F5C758] font-semibold tabular-nums pt-1">
                +
                {roundSummary.goldEarned.base +
                  roundSummary.goldEarned.interest +
                  roundSummary.goldEarned.streak +
                  roundSummary.goldEarned.victory}
                g
              </div>
            </div>

            {/* Explicit Surviving-Unit Damage Breakdown */}
            {roundSummary.damageToPlayer && (
              <div className="bg-[#231519]/90 border border-[#D95353]/35 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[#ECE8DF]">
                  <span>{roundSummary.damageToPlayer.loserName} Health Damage</span>
                  <span className="font-mono text-[#FF9E9E] tabular-nums">
                    -{roundSummary.damageToPlayer.totalDamage} HP ({roundSummary.damageToPlayer.previousHp} →{' '}
                    {roundSummary.damageToPlayer.newHp} HP)
                  </span>
                </div>
                <div className="text-xs text-[#B8C0D1] space-y-1 font-mono tabular-nums">
                  <div className="flex justify-between">
                    <span>Round {roundSummary.round} base damage</span>
                    <span>-{roundSummary.damageToPlayer.baseStageDamage}</span>
                  </div>
                  {roundSummary.damageToPlayer.unitBreakdown.map((u, i) => (
                    <div key={i} className="flex justify-between text-[#E5E9F0]">
                      <span>
                        Surviving {u.name} ({'★'.repeat(u.star)})
                      </span>
                      <span>-{u.damage}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Gold & Loot */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#A6AEC0] font-mono tabular-nums">
              <span>Base +{roundSummary.goldEarned.base}g</span>
              <span>Interest +{roundSummary.goldEarned.interest}g</span>
              <span>Streak +{roundSummary.goldEarned.streak}g</span>
              {roundSummary.goldEarned.victory > 0 && <span>Win +{roundSummary.goldEarned.victory}g</span>}
            </div>

            {roundSummary.lootDropped.length > 0 && (
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#ECE8DF] bg-[#202736]/90 border border-[#E5A93B]/25 rounded-xl px-3.5 py-2.5">
                {roundSummary.lootDropped.map((id, i) => (
                  <ItemTooltip key={i} itemId={id} contextLabel="Round Loot Drop">
                    <span className="inline-flex items-center gap-1.5 text-[#F5C758] font-medium cursor-help">
                      <ItemIcon id={id} size={15} color={ITEMS[id].color} />
                      {ITEMS[id].name}
                    </span>
                  </ItemTooltip>
                ))}
              </div>
            )}

            {roundSummary.healthGained && roundSummary.healthGained.total > 0 && (
              <div className="bg-[#112A24]/90 border border-[#36D399]/35 rounded-xl p-3.5 text-xs font-mono tabular-nums space-y-1">
                <div className="flex items-center justify-between font-semibold text-[#52E5B0]">
                  <span>Health Recovered</span>
                  <span>+{roundSummary.healthGained.total} HP</span>
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[#C8F7E6]">
                  {roundSummary.healthGained.levelBonus > 0 && (
                    <span>Level-Up +{roundSummary.healthGained.levelBonus}</span>
                  )}
                  {roundSummary.healthGained.winBonus > 0 && (
                    <span>Win +{roundSummary.healthGained.winBonus}</span>
                  )}
                  {roundSummary.healthGained.pveBonus > 0 && (
                    <span>NPC Clear +{roundSummary.healthGained.pveBonus}</span>
                  )}
                  {roundSummary.healthGained.coopBonus > 0 && (
                    <span>Ally Gift +{roundSummary.healthGained.coopBonus}</span>
                  )}
                </div>
              </div>
            )}

            {roundSummary.shrineAvailable && !shrineClaimed && (
              <div className="bg-[#141A2E] border border-[#F5B742]/35 rounded-xl p-3.5 space-y-2">
                <div className="text-xs font-semibold text-[#F5B742]">NPC Shrine Reward — Choose One</div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => {
                      sfx.heal();
                      setCommanders((prev) =>
                        prev.map((c, i) =>
                          i === 0 ? { ...c, hp: Math.min(c.maxHp, c.hp + 8) } : c
                        )
                      );
                      setShrineClaimed(true);
                      showToast('Shrine blessing: +8 HP restored!');
                    }}
                    className="py-2 px-2 rounded-lg bg-[#1A332B] hover:bg-[#23453B] border border-[#36D399]/45 text-[11px] font-semibold text-[#7CECC2] cursor-pointer"
                  >
                    +8 HP Mend
                  </button>
                  <button
                    onClick={() => {
                      sfx.buy();
                      setCommanders((prev) =>
                        prev.map((c, i) => (i === 0 ? { ...c, gold: c.gold + 6 } : c))
                      );
                      setShrineClaimed(true);
                      showToast('Shrine blessing: +6 Bonus Gold!');
                    }}
                    className="py-2 px-2 rounded-lg bg-[#2A2315] hover:bg-[#3A301C] border border-[#F5B742]/45 text-[11px] font-semibold text-[#FFCB63] cursor-pointer"
                  >
                    +6 Gold
                  </button>
                  <button
                    onClick={() => {
                      sfx.merge();
                      setCommanders((prev) =>
                        prev.map((c, i) => (i === 0 ? addXpToCommander(c, 6) : c))
                      );
                      setShrineClaimed(true);
                      showToast('Shrine blessing: +6 XP gained!');
                    }}
                    className="py-2 px-2 rounded-lg bg-[#1B243E] hover:bg-[#253154] border border-[#6C9CE6]/45 text-[11px] font-semibold text-[#A8CBFA] cursor-pointer"
                  >
                    +6 XP
                  </button>
                </div>
              </div>
            )}

            {roundSummary.unitStats.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[#9BA8C7] flex items-center justify-between">
                  <span className="inline-flex items-center gap-1">
                    <Activity size={12} className="text-[#5BA4F5]" />
                    Combat Breakdown (Click unit for full report)
                  </span>
                  <span className="font-mono text-[10px] text-[#7D8BA8]">
                    {roundSummary.unitStats.filter((u) => u.team === 'a').length} Allies
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-32 overflow-y-auto pr-0.5">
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
                          <span>{'★'.repeat(u.star)}</span>
                          <span>{u.kills} KO · {u.healingDone + u.shieldsGranted} H/S</span>
                        </div>
                      </button>
                    ))}
                </div>
              </div>
            )}

            <button
              onClick={advanceFromSummary}
              className="w-full py-3.5 rounded-xl retro-cta font-semibold text-sm cursor-pointer"
            >
              {mode === 'ladder' && roundSummary.winner !== 'a' ? 'Adjust & Rematch Archetype' : 'Continue to Next Round'}
            </button>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL with Post-Match Progression Breakdown */}
      {phase === 'GAME_OVER' && gameOverInfo && (
        <div className="fixed inset-0 z-50 overlay-scrim flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-lg modal-frame rounded-2xl p-6 sm:p-7 text-center space-y-4 anim-toast-in">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#E5A93B]/15 border border-[#E5A93B]/40 flex items-center justify-center shadow-[0_0_28px_rgba(229,169,59,0.24)]">
              <Trophy
                size={28}
                className={gameOverInfo.won ? 'text-[#F5C758]' : 'text-[#9BA3B5]'}
              />
            </div>
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#ECE8DF]">{gameOverInfo.title}</h2>
              <p className="text-xs sm:text-sm text-[#A6AEC0] mt-1.5 leading-relaxed">{gameOverInfo.subtitle}</p>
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
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                onClick={() => startNewMatch(mode, difficulty)}
                className="py-3 px-4 rounded-xl retro-cta font-semibold text-sm cursor-pointer"
              >
                Play Again
              </button>
              <button
                onClick={onBackToLobby}
                className="py-3 px-4 rounded-xl bg-[#1D2542] hover:bg-[#263156] border border-white/15 text-[#F4F2ED] font-semibold text-sm transition-colors cursor-pointer"
              >
                Arena Lobby
              </button>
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
          onClose={() => setSaveModalMode(null)}
        />
      )}

      {/* NEW GAME CONFIRM MODAL */}
      {showNewGameConfirm && (
        <div className="fixed inset-0 z-50 overlay-scrim flex items-center justify-center p-4">
          <div className="w-full max-w-md modal-frame rounded-2xl p-6 space-y-5 anim-toast-in">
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
