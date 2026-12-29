import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Coins,
  FolderOpen,
  Hammer,
  Heart,
  HelpCircle,
  Lock,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Snowflake,
  Sparkles,
  StepForward,
  Swords,
  Trash2,
  Trophy,
  Undo2,
  Unlock,
  Users,
} from 'lucide-react';
import {
  BattleArmoryPanel,
  PostMatchBreakdown,
} from '../../components/AutobattlerPanels';
import { CoopModal } from '../../components/CoopModal';
import { QuickPlayGuide } from '../../components/QuickPlayGuide';
import { SaveLoadModal } from '../../components/SaveLoadModal';
import { FoodIcon, UnitEmblem } from '../../components/UnitArt';
import { BannerUnitTooltip } from '../../components/UnitEquipmentTooltip';
import { BoardThemeBackdrop } from '../../components/BoardThemeBackdrop';
import { CosmeticPaletteButton } from '../../components/CosmeticSwitcherModal';
import { ChampionPedestal, VictoryStampBanner } from '../../components/VictoryStampBanner';
import { usePlayer } from '../../context/PlayerContext';
import { ASSETS } from '../../lib/assets';
import { sfx } from '../../lib/audio';
import { getBoardTheme } from '../../lib/cosmetics';
import {
  RoundReplaySnapshot,
  getArmoryItemCount,
  getBannerClashGearEffect,
  saveMatchReplay,
} from '../../lib/autobattlerQol';
import {
  decodeBannerClashSquad,
  encodeBannerClashSquad,
} from '../../lib/coop';
import {
  BannerClashSaveData,
  SaveSlotEntry,
  archiveAutosaveIfDifferent,
  generateRunId,
  getAutosaveEntry,
  getAutosaveSlotId,
  saveMatchRecord,
  writeAutosave,
} from '../../lib/storage';
import { ITEMS, RELIC_ITEMS } from '../crownHex/data';
import { ItemId } from '../crownHex/types';
import { simulateBannerClash } from './combat';
import {
  BC_FOODS,
  BC_FOOD_BY_ID,
  BC_GAUNTLET_TITLES,
  BC_UNIT_BY_ID,
  generateBcAiTeam,
  generateBcGauntletTeam,
  getUnlockedTier,
  nextBcUid,
  rollBcShopFoods,
  rollBcShopUnits,
} from './data';
import {
  BcBattleFrame,
  BcFoodId,
  BcPackId,
  BcPlayerState,
  BcShopSlot,
  BcTeamUnit,
  getBcLevel,
  getBcXpBar,
} from './types';

import { CloudCoopRoomSummary } from '../../lib/coopPersistence';

interface BannerClashGameProps {
  onBackToLobby: () => void;
  autoStartMode?: 'solo' | 'versus' | 'gauntlet' | null;
  autoCoopAlly?: boolean;
  onlineDuelChallenge?: { roomCode: string; opponentName: string } | null;
  initialSave?: BannerClashSaveData | null;
  onLoadAnySave?: (entry: SaveSlotEntry) => void;
  onResumeCoopRoom?: (room: CloudCoopRoomSummary) => void;
}

type Phase = 'SETUP' | 'HANDOFF_P2' | 'SHOP' | 'BATTLE' | 'RESULT' | 'GAME_OVER';

const PERK_LABEL: Record<string, { label: string; color: string }> = {
  honey: { label: 'Bee', color: '#E5A93B' },
  garlic: { label: 'Arm', color: '#9BA3B5' },
  meat: { label: '+3', color: '#D97C59' },
  melon: { label: 'Shd', color: '#34A87F' },
  chili: { label: 'Spl', color: '#E06040' },
  horn: { label: 'Horn', color: '#F5B742' },
  pike: { label: 'Pike', color: '#7CE8FF' },
};

function createPlayer(
  id: string,
  name: string,
  turn: number,
  pack: BcPackId,
  startingGold = 10
): BcPlayerState {
  return {
    id,
    name,
    hearts: 5,
    maxHearts: 5,
    hp: 50,
    maxHp: 50,
    trophies: 0,
    gold: startingGold,
    team: Array(5).fill(null),
    shopUnits: rollBcShopUnits(turn, pack, []),
    shopFoods: rollBcShopFoods(turn, []),
  };
}

interface BcUndoEntry {
  team: (BcTeamUnit | null)[];
  shopUnits: (BcShopSlot | null)[];
  shopFoods: (BcShopSlot | null)[];
  gold: number;
  hp: number;
  hearts: number;
  armoryUsed?: ItemId;
  pantryUsed?: BcFoodId;
}

export const BannerClashGame: React.FC<BannerClashGameProps> = ({
  onBackToLobby,
  autoStartMode,
  autoCoopAlly = false,
  onlineDuelChallenge = null,
  initialSave,
  onLoadAnySave,
  onResumeCoopRoom,
}) => {
  const {
    preferences,
    updatePreferences,
    recordMatchOutcome,
    syncSaveSlot,
    backupSaveSlot,
    consumeArmoryItem,
    refundArmoryItem,
    consumePantryItem,
    refundPantryItem,
  } = usePlayer();
  const equippedCosmetics = preferences.qol.equippedCosmetics;
  const boardTheme = getBoardTheme(equippedCosmetics?.boardTheme);
  const [phase, setPhase] = useState<Phase>('SETUP');
  const [mode, setMode] = useState<'solo' | 'versus' | 'gauntlet'>(autoStartMode ?? 'solo');
  const [difficulty, setDifficulty] = useState<'standard' | 'turbo' | 'veteran'>('standard');
  const [pack, setPack] = useState<BcPackId>('woodland');
  const [healthRule, setHealthRule] = useState<'hearts' | 'hp'>('hearts');
  const [coopAlly, setCoopAlly] = useState<boolean>(autoCoopAlly);
  const [showCoopModal, setShowCoopModal] = useState<boolean>(false);
  const [showQuickGuide, setShowQuickGuide] = useState<boolean>(false);
  const [importedOpponent, setImportedOpponent] = useState<(BcTeamUnit | null)[] | null>(null);
  const [saveModalMode, setSaveModalMode] = useState<'save' | 'load' | 'both' | null>(null);
  const [showNewGameConfirm, setShowNewGameConfirm] = useState<boolean>(false);

  const [turn, setTurn] = useState<number>(1);
  const [activeIdx, setActiveIdx] = useState<0 | 1>(0);

  useEffect(() => {
    if (phase === 'BATTLE') {
      sfx.setMusicScene(mode === 'gauntlet' || turn >= 8 ? 'boss' : 'combat');
    } else if (phase === 'SHOP' || phase === 'RESULT' || phase === 'HANDOFF_P2') {
      sfx.setMusicScene('prep');
    } else {
      sfx.setMusicScene('hearth');
    }
  }, [phase, mode, turn]);

  useEffect(() => () => {
    sfx.setMusicScene('hearth');
  }, []);
  const [players, setPlayers] = useState<BcPlayerState[]>([]);
  const [selectedShop, setSelectedShop] = useState<{ kind: 'unit' | 'food'; index: number } | null>(null);
  const [selectedTeamSlot, setSelectedTeamSlot] = useState<number | null>(null);
  const [confirmSellSlot, setConfirmSellSlot] = useState<number | null>(null);
  const [selectedArmoryItemId, setSelectedArmoryItemId] = useState<ItemId | null>(null);
  const [selectedPantryFoodId, setSelectedPantryFoodId] = useState<BcFoodId | null>(null);
  const [heldRelicId, setHeldRelicId] = useState<ItemId | null>(null);
  const [shopTrayTab, setShopTrayTab] = useState<'shop' | 'armory' | 'pantry'>('shop');
  const [battleLogTab, setBattleLogTab] = useState<'log' | 'armory'>('log');
  const [lockedSlots, setLockedSlots] = useState<number[]>([]);
  const [undoStack, setUndoStack] = useState<BcUndoEntry[]>([]);
  const [matchRewardsState, setMatchRewardsState] = useState<{
    xp: number;
    shards: number;
    unitsDeployed: number;
    synergiesActivated: number;
    damageDealt: number;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [battleFrames, setBattleFrames] = useState<BcBattleFrame[]>([]);
  const [frameIdx, setFrameIdx] = useState<number>(0);
  const [battlePaused, setBattlePaused] = useState<boolean>(false);
  const [battleSpeed, setBattleSpeed] = useState<0.5 | 0.75 | 1 | 1.5 | 2>(
    preferences.combatSpeed
  );
  const [lastOutcome, setLastOutcome] = useState<{
    winner: 'a' | 'b' | 'draw';
    survivingA: number;
    survivingB: number;
    damageApplied: number;
    healApplied: number;
    loserName: string | null;
    summaryLine: string;
  } | null>(null);

  const [gameOverInfo, setGameOverInfo] = useState<{
    title: string;
    subtitle: string;
    won: boolean;
  } | null>(null);

  const turnReplaysRef = useRef<RoundReplaySnapshot[]>([]);
  const toastTimer = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2500);
  }, []);

  useEffect(() => {
    setConfirmSellSlot(null);
  }, [selectedTeamSlot, phase, turn]);

  const activePlayer = players[activeIdx] ?? null;

  const runIdRef = useRef<string>(generateRunId());

  const startNewRun = useCallback(
    (
      selectedMode: 'solo' | 'versus' | 'gauntlet',
      selectedPack: BcPackId,
      selectedDifficulty: 'standard' | 'turbo' | 'veteran' = difficulty
    ) => {
      sfx.buy();
      const nextRunId = generateRunId();
      const prevAuto = getAutosaveEntry('banner-clash');
      const archived = archiveAutosaveIfDifferent('banner-clash', nextRunId);
      if (archived && prevAuto) {
        backupSaveSlot(prevAuto, 'new-game');
      }
      runIdRef.current = nextRunId;
      setMode(selectedMode);
      setPack(selectedPack);
      setDifficulty(selectedDifficulty);
      const startGold = selectedMode === 'gauntlet' ? 14 : selectedDifficulty === 'turbo' ? 16 : 12;
      const p1 = createPlayer(
        'p1',
        selectedMode === 'versus' ? 'Player 1' : 'Your Squad',
        1,
        selectedPack,
        startGold
      );
      const list = [p1];
      if (selectedMode === 'versus') {
        list.push(createPlayer('p2', 'Player 2', 1, selectedPack, startGold));
      }
      setPlayers(list);
      setTurn(1);
      setActiveIdx(0);
      setSelectedShop(null);
      setSelectedTeamSlot(null);
      setBattleFrames([]);
      setFrameIdx(0);
      setLastOutcome(null);
      setGameOverInfo(null);
      setMatchRewardsState(null);
      setSelectedArmoryItemId(null);
      setSelectedPantryFoodId(null);
      setHeldRelicId(null);
      setShopTrayTab('shop');
      setBattleLogTab('log');
      setLockedSlots([]);
      setUndoStack([]);
      turnReplaysRef.current = [];
      setImportedOpponent(null);
      setShowNewGameConfirm(false);
      setPhase('SHOP');
      if (onlineDuelChallenge && selectedMode === 'solo') {
        showToast(
          `Online Duel vs ${onlineDuelChallenge.opponentName} (${onlineDuelChallenge.roomCode})`
        );
      } else if (archived) {
        showToast('Previous run safely archived in Saves');
      }
    },
    [backupSaveSlot, difficulty, onlineDuelChallenge, showToast]
  );

  const buildSaveData = useCallback((): BannerClashSaveData | null => {
    if (players.length === 0) return null;
    return {
      game: 'banner-clash',
      runId: runIdRef.current,
      mode,
      difficulty,
      pack,
      healthRule,
      turn,
      activeIdx,
      players,
    };
  }, [activeIdx, difficulty, healthRule, mode, pack, players, turn]);

  const handleLoadEntry = useCallback(
    (entry: SaveSlotEntry) => {
      if (entry.data.game === 'banner-clash') {
        const d = entry.data;
        runIdRef.current = d.runId ?? generateRunId();
        setMode(d.mode);
        setDifficulty(d.difficulty ?? 'standard');
        setPack(d.pack);
        setHealthRule(d.healthRule);
        setTurn(d.turn);
        setActiveIdx(d.activeIdx);
        setPlayers(d.players);
        setSelectedShop(null);
        setSelectedTeamSlot(null);
        setSelectedArmoryItemId(null);
        setSelectedPantryFoodId(null);
        setHeldRelicId(null);
        setBattleFrames([]);
        setFrameIdx(0);
        setLastOutcome(null);
        setGameOverInfo(null);
        setShowNewGameConfirm(false);
        setPhase('SHOP');
        showToast(`Loaded ${entry.label} · Turn ${d.turn}`);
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
      setPack(initialSave.pack);
      setHealthRule(initialSave.healthRule);
      setTurn(initialSave.turn);
      setActiveIdx(initialSave.activeIdx);
      setPlayers(initialSave.players);
      setSelectedShop(null);
      setSelectedTeamSlot(null);
      setBattleFrames([]);
      setFrameIdx(0);
      setLastOutcome(null);
      setGameOverInfo(null);
      setPhase('SHOP');
      showToast(`Loaded saved run · Turn ${initialSave.turn}`);
      return;
    }
    if (autoStartMode) startNewRun(autoStartMode, 'woodland', 'standard');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase === 'SHOP' && players.length > 0) {
      const data = buildSaveData();
      if (data) {
        const res = writeAutosave(data);
        const autoEntry = res.slots[getAutosaveSlotId('banner-clash')];
        if (autoEntry) syncSaveSlot(autoEntry);
      }
    }
  }, [phase, turn, activeIdx, players, buildSaveData, syncSaveSlot]);

  const updateActive = useCallback(
    (fn: (p: BcPlayerState) => BcPlayerState) => {
      setPlayers((prev) => prev.map((p, i) => (i === activeIdx ? fn(p) : p)));
    },
    [activeIdx]
  );

  const clearSelection = () => {
    setSelectedShop(null);
    setSelectedTeamSlot(null);
    setSelectedArmoryItemId(null);
    setSelectedPantryFoodId(null);
  };

  const pushUndo = useCallback((p: BcPlayerState, armoryUsed?: ItemId, pantryUsed?: BcFoodId) => {
    const snap: BcUndoEntry = {
      team: p.team.map((u) => (u ? { ...u } : null)),
      shopUnits: p.shopUnits.map((s) => (s ? { ...s } : null)),
      shopFoods: p.shopFoods.map((s) => (s ? { ...s } : null)),
      gold: p.gold,
      hp: p.hp,
      hearts: p.hearts,
      armoryUsed,
      pantryUsed,
    };
    setUndoStack((prev) => [snap, ...prev].slice(0, 12));
  }, []);

  const undoLastAction = useCallback(() => {
    if (!activePlayer || phase !== 'SHOP' || undoStack.length === 0) return;
    const [top, ...rest] = undoStack;
    sfx.click();
    updateActive((p) => ({
      ...p,
      team: top.team,
      shopUnits: top.shopUnits,
      shopFoods: top.shopFoods,
      gold: top.gold,
      hp: top.hp,
      hearts: top.hearts,
    }));
    if (top.armoryUsed) {
      refundArmoryItem(top.armoryUsed);
      showToast(`Undid & returned ${ITEMS[top.armoryUsed]?.name ?? 'item'} to Forge Armory.`);
    } else if (top.pantryUsed) {
      refundPantryItem(top.pantryUsed);
      showToast(`Undid & returned ${BC_FOOD_BY_ID[top.pantryUsed]?.name ?? 'provision'} to Pantry.`);
    } else {
      showToast('Undid last squad action.');
    }
    setUndoStack(rest);
    clearSelection();
  }, [activePlayer, phase, undoStack, updateActive, refundArmoryItem, refundPantryItem, showToast]);

  const toggleLockSlot = (slotIdx: number) => {
    sfx.click();
    setLockedSlots((prev) => {
      const exists = prev.includes(slotIdx);
      showToast(exists ? `Slot ${5 - slotIdx} unlocked.` : `Slot ${5 - slotIdx} locked.`);
      return exists ? prev.filter((x) => x !== slotIdx) : [...prev, slotIdx];
    });
  };

  // --- SHOP ACTIONS ---
  const rollShop = useCallback(() => {
    if (!activePlayer || phase !== 'SHOP') return;
    if (activePlayer.gold < 1) {
      sfx.error();
      showToast('Need 1g to roll.');
      return;
    }
    sfx.reroll();
    clearSelection();
    updateActive((p) => ({
      ...p,
      gold: p.gold - 1,
      shopUnits: rollBcShopUnits(turn, pack, p.shopUnits),
      shopFoods: rollBcShopFoods(turn, p.shopFoods),
    }));
  }, [activePlayer, pack, phase, showToast, turn, updateActive]);

  const autoSortLine = () => {
    if (!activePlayer || phase !== 'SHOP') return;
    const unlockedSlots = [0, 1, 2, 3, 4].filter((i) => !lockedSlots.includes(i));
    const unlockedUnits = unlockedSlots
      .map((i) => activePlayer.team[i])
      .filter((u): u is BcTeamUnit => u !== null);
    if (unlockedUnits.length <= 1) return;
    pushUndo(activePlayer);
    // Highest HP tank goes toward frontline (lowest slot index)
    unlockedUnits.sort((a, b) => b.hp - a.hp || b.atk - a.atk);
    const nextTeam: (BcTeamUnit | null)[] = [...activePlayer.team];
    unlockedSlots.forEach((slotIdx, idx) => {
      nextTeam[slotIdx] = unlockedUnits[idx] ?? null;
    });
    sfx.click();
    updateActive((p) => ({ ...p, team: nextTeam }));
    clearSelection();
    showToast('Ordered unlocked line: highest HP frontline.');
  };

  const toggleFreeze = (kind: 'unit' | 'food', idx: number) => {
    sfx.click();
    updateActive((p) => {
      if (kind === 'unit') {
        return {
          ...p,
          shopUnits: p.shopUnits.map((s, i) => (i === idx && s ? { ...s, frozen: !s.frozen } : s)),
        };
      }
      return {
        ...p,
        shopFoods: p.shopFoods.map((s, i) => (i === idx && s ? { ...s, frozen: !s.frozen } : s)),
      };
    });
  };

  const forgeRelicCrate = useCallback(() => {
    if (!activePlayer || phase !== 'SHOP') return;
    if (heldRelicId) {
      showToast(`Already holding Relic ${ITEMS[heldRelicId]?.name ?? 'Relic'} — click any companion to equip!`);
      return;
    }
    if (activePlayer.gold < 6) {
      sfx.error();
      showToast('Need 6g to forge a Mythic Relic Crate.');
      return;
    }
    const pool = RELIC_ITEMS.length > 0 ? RELIC_ITEMS : (['starlight_lance'] as ItemId[]);
    const rolled = pool[Math.floor(Math.random() * pool.length)];
    clearSelection();
    updateActive((p) => ({ ...p, gold: p.gold - 6 }));
    setHeldRelicId(rolled);
    sfx.relic();
    showToast(`Forged Relic: ${ITEMS[rolled]?.name ?? rolled}! Click any companion to equip.`);
  }, [activePlayer, phase, heldRelicId, showToast, updateActive]);

  const cancelHeldRelic = useCallback(() => {
    if (!heldRelicId) return;
    const itemName = ITEMS[heldRelicId]?.name ?? 'Relic';
    updateActive((p) => ({ ...p, gold: p.gold + 4 }));
    setHeldRelicId(null);
    sfx.click();
    showToast(`Returned ${itemName} (+4g refunded · 2g restock fee).`);
  }, [heldRelicId, updateActive, showToast]);

  const handleTeamSlotClick = (slotIdx: number) => {
    if (!activePlayer || phase !== 'SHOP') return;
    const targetUnit = activePlayer.team[slotIdx];

    // Case -1: Equipping a Mythic Relic rolled from the Camp Relic Crate!
    if (heldRelicId) {
      if (!targetUnit) {
        sfx.error();
        showToast(`Click an occupied companion pedestal to equip ${ITEMS[heldRelicId]?.name ?? 'Relic'}.`);
        return;
      }
      pushUndo(activePlayer);
      const fx = getBannerClashGearEffect(heldRelicId);
      const itemLabel = ITEMS[heldRelicId]?.name ?? heldRelicId;
      updateActive((p) => {
        const nextTeam = [...p.team];
        nextTeam[slotIdx] = {
          ...targetUnit,
          atk: targetUnit.atk + fx.atkBonus,
          hp: targetUnit.hp + fx.hpBonus,
          xp: Math.min(5, targetUnit.xp + fx.xpBonus),
          perk: fx.perk ?? targetUnit.perk,
          melonCharges: fx.perk === 'melon' ? 1 : targetUnit.melonCharges,
        };
        return { ...p, team: nextTeam };
      });
      setHeldRelicId(null);
      sfx.relic();
      showToast(
        `Equipped Relic ${itemLabel} on ${BC_UNIT_BY_ID[targetUnit.defId]?.name ?? 'Unit'} (${fx.summary})!`
      );
      clearSelection();
      return;
    }

    // Case 0: Equipping a forged weapon/relic from the persistent Vault Armory!
    if (selectedArmoryItemId) {
      if (!targetUnit) {
        sfx.error();
        showToast('Select a companion in your squad to equip Vault Relic gear.');
        return;
      }
      if (!consumeArmoryItem(selectedArmoryItemId)) {
        sfx.error();
        showToast('Item unavailable in Vault Relics.');
        setSelectedArmoryItemId(null);
        return;
      }
      pushUndo(activePlayer, selectedArmoryItemId);
      const fx = getBannerClashGearEffect(selectedArmoryItemId);
      const itemLabel = ITEMS[selectedArmoryItemId]?.name ?? selectedArmoryItemId;
      updateActive((p) => {
        const nextTeam = [...p.team];
        nextTeam[slotIdx] = {
          ...targetUnit,
          atk: targetUnit.atk + fx.atkBonus,
          hp: targetUnit.hp + fx.hpBonus,
          xp: Math.min(5, targetUnit.xp + fx.xpBonus),
          perk: fx.perk ?? targetUnit.perk,
          melonCharges: fx.perk === 'melon' ? 1 : targetUnit.melonCharges,
        };
        return { ...p, team: nextTeam };
      });
      sfx.merge();
      showToast(
        `Equipped ${itemLabel} on ${BC_UNIT_BY_ID[targetUnit.defId]?.name ?? 'Unit'} (${fx.summary})!`
      );
      clearSelection();
      return;
    }

    // Case 0b: Feeding a stocked Provision from the persistent Provision Pantry (0g!)
    if (selectedPantryFoodId) {
      if (!targetUnit) {
        sfx.error();
        showToast('Select a companion in your squad to feed from Pantry.');
        return;
      }
      if (!consumePantryItem(selectedPantryFoodId)) {
        sfx.error();
        showToast('Provision unavailable in Pantry.');
        setSelectedPantryFoodId(null);
        return;
      }
      const food = BC_FOOD_BY_ID[selectedPantryFoodId];
      if (!food) return;
      pushUndo(activePlayer, undefined, selectedPantryFoodId);
      let healNote = '';
      updateActive((p) => {
        const nextTeam = [...p.team];
        const u = { ...targetUnit };
        let nextHp = p.hp;
        let nextHearts = p.hearts;
        if (food.id === 'apple') {
          u.atk += 1;
          u.hp += 2;
        } else if (food.id === 'pear') {
          u.atk += 2;
          u.hp += 2;
        } else if (food.id === 'biscuit') {
          u.xp = Math.min(5, u.xp + 1);
        } else if (food.id === 'tonic') {
          u.hp += 1;
          if (healthRule === 'hp') {
            nextHp = Math.min(p.maxHp, p.hp + 5);
            healNote = ' · +5 HP';
          } else {
            nextHearts = Math.min(p.maxHearts, p.hearts + 1);
            healNote = ' · +1 Heart';
          }
        } else if (food.id === 'elixir') {
          u.atk += 2;
          u.hp += 2;
          if (healthRule === 'hp') {
            nextHp = Math.min(p.maxHp, p.hp + 8);
            healNote = ' · +8 HP';
          } else {
            nextHearts = Math.min(p.maxHearts, p.hearts + 1);
            healNote = ' · +1 Heart';
          }
        } else if (food.perk) {
          u.perk = food.perk;
          if (food.perk === 'melon') u.melonCharges = 1;
        }
        nextTeam[slotIdx] = u;
        return {
          ...p,
          hp: nextHp,
          hearts: nextHearts,
          team: nextTeam,
        };
      });
      sfx.heal();
      showToast(`Fed Pantry ${food.name} to ${BC_UNIT_BY_ID[targetUnit.defId]?.name ?? 'Unit'}${healNote}! (0g)`);
      clearSelection();
      return;
    }

    // Case 1: Buying a Shop Unit into this slot
    if (selectedShop?.kind === 'unit') {
      const slot = activePlayer.shopUnits[selectedShop.index];
      if (!slot) return;
      if (activePlayer.gold < slot.cost) {
        sfx.error();
        showToast(`Need ${slot.cost}g to buy.`);
        return;
      }
      const def = BC_UNIT_BY_ID[slot.refId];

      // Merging duplicate!
      if (targetUnit && targetUnit.defId === slot.refId) {
        if (targetUnit.xp >= 5) {
          sfx.error();
          showToast(`${def.name} is already Level 3!`);
          return;
        }
        const beforeLv = getBcLevel(targetUnit.xp);
        const nextXp = Math.min(5, targetUnit.xp + 1);
        const afterLv = getBcLevel(nextXp);

        const leveledUp = afterLv > beforeLv;
        const levelHeal = leveledUp && healthRule === 'hp' ? 2 : 0;

        updateActive((p) => {
          const nextTeam = [...p.team];
          nextTeam[slotIdx] = {
            ...targetUnit,
            atk: Math.max(targetUnit.atk, def.atk) + 1,
            hp: Math.max(targetUnit.hp, def.hp) + 1,
            xp: nextXp,
          };
          const nextShop = [...p.shopUnits];
          nextShop[selectedShop.index] = null;
          return {
            ...p,
            gold: p.gold - slot.cost,
            hp: levelHeal > 0 ? Math.min(p.maxHp, p.hp + levelHeal) : p.hp,
            team: nextTeam,
            shopUnits: nextShop,
          };
        });

        clearSelection();
        if (leveledUp) {
          sfx.merge();
          showToast(
            `${def.name} reached Level ${afterLv}!${levelHeal > 0 ? ` +${levelHeal} HP` : ' Ability upgraded!'}`
          );
        } else {
          sfx.buy();
          showToast(`Merged ${def.name} (+1/+1, +1 XP).`);
        }
        return;
      }

      // Placing into empty slot
      if (!targetUnit) {
        const newUnit: BcTeamUnit = {
          uid: nextBcUid(),
          defId: slot.refId,
          atk: def.atk,
          hp: def.hp,
          xp: 0,
          perk: 'none',
          melonCharges: 0,
          tempAtk: 0,
          tempHp: 0,
        };
        updateActive((p) => {
          const nextTeam = [...p.team];
          nextTeam[slotIdx] = newUnit;
          // Scout Fox Buy trigger: buff nearest ally ahead
          if (def.id === 'bc_fox') {
            for (let i = slotIdx - 1; i >= 0; i--) {
              if (nextTeam[i]) {
                nextTeam[i] = { ...nextTeam[i]!, atk: nextTeam[i]!.atk + 1, hp: nextTeam[i]!.hp + 1 };
                showToast(`Scout Fox buffed ${BC_UNIT_BY_ID[nextTeam[i]!.defId].name} (+1/+1)!`);
                break;
              }
            }
          }
          const nextShop = [...p.shopUnits];
          nextShop[selectedShop.index] = null;
          return { ...p, gold: p.gold - slot.cost, team: nextTeam, shopUnits: nextShop };
        });
        sfx.buy();
        clearSelection();
        return;
      }

      sfx.error();
      showToast('Pick an empty slot or matching ally to merge.');
      return;
    }

    // Case 2: Feeding a Shop Food Provision to this unit
    if (selectedShop?.kind === 'food') {
      if (!targetUnit) {
        sfx.error();
        showToast('Select a companion in your squad to feed.');
        return;
      }
      const slot = activePlayer.shopFoods[selectedShop.index];
      if (!slot) return;
      if (activePlayer.gold < slot.cost) {
        sfx.error();
        showToast(`Need ${slot.cost}g to buy food.`);
        return;
      }
      const food = BC_FOOD_BY_ID[slot.refId as BcFoodId];
      let healNote = '';

      updateActive((p) => {
        const nextTeam = [...p.team];
        const u = { ...targetUnit };
        let nextHp = p.hp;
        let nextHearts = p.hearts;
        if (food.id === 'apple') {
          u.atk += 1;
          u.hp += 2;
        } else if (food.id === 'pear') {
          u.atk += 2;
          u.hp += 2;
        } else if (food.id === 'biscuit') {
          u.xp = Math.min(5, u.xp + 1);
        } else if (food.id === 'tonic') {
          u.hp += 1;
          if (healthRule === 'hp') {
            nextHp = Math.min(p.maxHp, p.hp + 5);
            healNote = ' · +5 HP';
          } else {
            nextHearts = Math.min(p.maxHearts, p.hearts + 1);
            healNote = ' · +1 Heart';
          }
        } else if (food.id === 'elixir') {
          u.atk += 2;
          u.hp += 2;
          if (healthRule === 'hp') {
            nextHp = Math.min(p.maxHp, p.hp + 8);
            healNote = ' · +8 HP';
          } else {
            nextHearts = Math.min(p.maxHearts, p.hearts + 1);
            healNote = ' · +1 Heart';
          }
        } else if (food.perk) {
          u.perk = food.perk;
          if (food.perk === 'melon') u.melonCharges = 1;
        }
        nextTeam[slotIdx] = u;
        const nextFoods = [...p.shopFoods];
        nextFoods[selectedShop.index] = null;
        return {
          ...p,
          gold: p.gold - slot.cost,
          hp: nextHp,
          hearts: nextHearts,
          team: nextTeam,
          shopFoods: nextFoods,
        };
      });
      sfx.heal();
      showToast(`Fed ${food.name} to ${BC_UNIT_BY_ID[targetUnit.defId].name}${healNote}!`);
      clearSelection();
      return;
    }

    // Case 3: Moving, swapping, or merging two squad units
    if (selectedTeamSlot !== null) {
      if (selectedTeamSlot === slotIdx) {
        setSelectedTeamSlot(null);
        return;
      }
      const moving = activePlayer.team[selectedTeamSlot];
      if (!moving) {
        setSelectedTeamSlot(null);
        return;
      }
      // Merge identical units already on team!
      if (targetUnit && targetUnit.defId === moving.defId && targetUnit.xp < 5 && moving.xp < 5) {
        const beforeLv = getBcLevel(targetUnit.xp);
        const nextXp = Math.min(5, targetUnit.xp + moving.xp + 1);
        const afterLv = getBcLevel(nextXp);
        const leveledUp = afterLv > beforeLv;
        const levelHeal = leveledUp && healthRule === 'hp' ? 2 : 0;
        updateActive((p) => {
          const nextTeam = [...p.team];
          nextTeam[slotIdx] = {
            ...targetUnit,
            atk: Math.max(targetUnit.atk, moving.atk) + 1,
            hp: Math.max(targetUnit.hp, moving.hp) + 1,
            xp: nextXp,
          };
          nextTeam[selectedTeamSlot] = null;
          return {
            ...p,
            hp: levelHeal > 0 ? Math.min(p.maxHp, p.hp + levelHeal) : p.hp,
            team: nextTeam,
          };
        });
        clearSelection();
        if (leveledUp) {
          sfx.merge();
          showToast(`Level ${afterLv} upgrade!${levelHeal > 0 ? ` +${levelHeal} HP` : ''}`);
        } else {
          sfx.buy();
          showToast('Merged companions!');
        }
        return;
      }

      if (lockedSlots.includes(selectedTeamSlot) || lockedSlots.includes(slotIdx)) {
        sfx.error();
        showToast('Slot is locked — unlock it first to swap.');
        return;
      }
      // Swap slots
      pushUndo(activePlayer);
      sfx.woodPlace();
      updateActive((p) => {
        const nextTeam = [...p.team];
        nextTeam[slotIdx] = moving;
        nextTeam[selectedTeamSlot] = targetUnit;
        return { ...p, team: nextTeam };
      });
      setSelectedTeamSlot(null);
      return;
    }

    if (targetUnit) {
      sfx.click();
      setSelectedTeamSlot(slotIdx);
    }
  };

  const sellSelectedUnit = (confirmed = false) => {
    if (!activePlayer || selectedTeamSlot === null) return;
    if (lockedSlots.includes(selectedTeamSlot)) {
      sfx.error();
      showToast('This slot is locked. Unlock before selling.');
      return;
    }
    const unit = activePlayer.team[selectedTeamSlot];
    if (!unit) return;
    const isValuable = unit.xp > 0 || unit.perk !== 'none' || unit.atk + unit.hp >= 10;
    if (isValuable && !confirmed) {
      sfx.click();
      setConfirmSellSlot(selectedTeamSlot);
      return;
    }
    pushUndo(activePlayer);
    const lv = getBcLevel(unit.xp);
    const extraMouse = unit.defId === 'bc_mouse' ? lv : 0;
    const gain = lv + extraMouse;
    sfx.sell();
    updateActive((p) => {
      const nextTeam = [...p.team];
      nextTeam[selectedTeamSlot] = null;
      return { ...p, gold: p.gold + gain, team: nextTeam };
    });
    setConfirmSellSlot(null);
    setSelectedTeamSlot(null);
    showToast(`Sold ${BC_UNIT_BY_ID[unit.defId].name} for +${gain}g.`);
  };

  // --- END TURN & LAUNCH CLASH ---
  const triggerEndOfTurnAndLaunch = () => {
    if (!activePlayer) return;
    const hasUnit = activePlayer.team.some((u) => u !== null);
    if (!hasUnit) {
      sfx.error();
      showToast('Recruit at least one companion before battling.');
      return;
    }

    // Apply End of Turn triggers (Stag Warden)
    const updatedPlayers = players.map((pl, idx) => {
      if (idx !== activeIdx) return pl;
      const nextTeam = [...pl.team];
      nextTeam.forEach((u) => {
        if (u && u.defId === 'bc_stag') {
          const lv = getBcLevel(u.xp);
          const frontIdx = nextTeam.findIndex((x) => x !== null);
          if (frontIdx !== -1 && nextTeam[frontIdx]) {
            nextTeam[frontIdx] = {
              ...nextTeam[frontIdx]!,
              atk: nextTeam[frontIdx]!.atk + lv,
              hp: nextTeam[frontIdx]!.hp + 2 * lv,
            };
          }
        }
      });
      return {
        ...pl,
        gold: heldRelicId && pl.id === activePlayer?.id ? pl.gold + 4 : pl.gold,
        team: nextTeam,
      };
    });
    setPlayers(updatedPlayers);
    setHeldRelicId(null);
    clearSelection();

    if (mode === 'versus' && activeIdx === 0) {
      sfx.click();
      setPhase('HANDOFF_P2');
      return;
    }

    const activeLineUnits = updatedPlayers[0].team.filter((u): u is BcTeamUnit => u !== null);
    const hasShieldwall =
      activeLineUnits.filter((u) => u.hp >= 6 || u.perk === 'garlic' || u.perk === 'melon').length >= 2;
    const hasPackFury = activeLineUnits.some((u) => getBcLevel(u.xp) >= 2) || activeLineUnits.length >= 4;
    const hasTwinBlades =
      activeLineUnits.filter((u) => u.perk === 'meat' || u.perk === 'chili' || u.perk === 'pike').length >= 2;
    const supportIds = new Set(['bc_owl', 'bc_turtle', 'bc_alchemist', 'bc_stag', 'bc_paladin', 'bc_griffin']);
    const hasMysticCircle = activeLineUnits.filter((u) => supportIds.has(u.defId)).length >= 2;

    const frontSlotIdx = updatedPlayers[0].team.findIndex((x) => x !== null);
    const teamA = updatedPlayers[0].team.map((u, i) => {
      if (!u) return u;
      let atkBonus = 0;
      let hpBonus = 0;
      let perk = u.perk;
      if (coopAlly && (mode === 'solo' || mode === 'gauntlet') && turn >= 5 && i === frontSlotIdx) {
        atkBonus += 1;
        hpBonus += 1;
      }
      if (hasPackFury) {
        atkBonus += 1;
        hpBonus += 1;
      }
      if (hasTwinBlades) {
        atkBonus += 2;
      }
      if (hasMysticCircle && i === frontSlotIdx) {
        hpBonus += 3;
      }
      if (hasShieldwall && i === frontSlotIdx && perk === 'none') {
        perk = 'garlic';
      }
      return { ...u, atk: u.atk + atkBonus, hp: u.hp + hpBonus, perk };
    });
    const isCodeChallenge = importedOpponent !== null && mode !== 'versus';
    const teamB =
      mode === 'versus'
        ? updatedPlayers[1].team
        : importedOpponent
        ? importedOpponent
        : mode === 'gauntlet'
        ? generateBcGauntletTeam(Math.min(7, turn), pack)
        : generateBcAiTeam(turn + (difficulty === 'veteran' ? 1 : 0), pack);
    if (isCodeChallenge) setImportedOpponent(null);

    const sim = simulateBannerClash(teamA, teamB);
    setBattleFrames(sim.frames);
    setFrameIdx(0);
    setBattlePaused(false);
    setActiveIdx(0);

    let damageApplied = 0;
    let healApplied = 0;
    let loserName: string | null = null;
    if (sim.winner === 'b') {
      damageApplied = healthRule === 'hp' ? sim.survivingB * (1 + Math.floor(turn / 2)) : 1;
      loserName = updatedPlayers[0].name;
    } else if (sim.winner === 'a' && mode === 'versus') {
      damageApplied = healthRule === 'hp' ? sim.survivingA * (1 + Math.floor(turn / 2)) : 1;
      loserName = updatedPlayers[1].name;
    } else if (sim.winner === 'a' && mode === 'solo' && healthRule === 'hp') {
      healApplied = 2; // Modest NPC victory heal
    }

    setLastOutcome({
      winner: sim.winner,
      survivingA: sim.survivingA,
      survivingB: sim.survivingB,
      damageApplied,
      healApplied,
      loserName,
      summaryLine:
        sim.winner === 'a'
          ? mode === 'versus'
            ? 'Player 1 wins the bridge clash!'
            : isCodeChallenge
            ? `Defeated your friend's Squad Code (${sim.survivingA} surviving)!`
            : onlineDuelChallenge
            ? `Victory over ${onlineDuelChallenge.opponentName}! Earned a trophy (${sim.survivingA} surviving).`
            : `Victory! Earned a trophy (${sim.survivingA} surviving).`
          : sim.winner === 'b'
          ? mode === 'versus'
            ? 'Player 2 wins the bridge clash!'
            : onlineDuelChallenge
            ? `Defeat! ${onlineDuelChallenge.opponentName}'s squad held with ${sim.survivingB} surviving.`
            : `Defeat! ${sim.survivingB} enemy unit(s) survived.`
          : 'Draw — both squads fell together.',
    });

    setUndoStack([]);
    const turnOppName =
      mode === 'versus'
        ? updatedPlayers[1].name
        : onlineDuelChallenge
        ? `${onlineDuelChallenge.opponentName} (Turn ${turn})`
        : mode === 'gauntlet'
        ? BC_GAUNTLET_TITLES[Math.min(7, turn)] ?? `Wave ${turn}`
        : `Turn ${turn} Squad`;
    turnReplaysRef.current = [
      ...turnReplaysRef.current,
      {
        round: turn,
        opponentName: turnOppName,
        winner: sim.winner,
        hpAfter: healthRule === 'hp' ? updatedPlayers[0].hp : updatedPlayers[0].hearts,
        damageTaken: sim.winner === 'b' ? damageApplied : 0,
        totalDamageDealt: sim.frames.filter((f) => f.kind === 'clash' || f.kind === 'snipe').length * 6,
        units: [
          ...activeLineUnits.map((u) => ({
            name: BC_UNIT_BY_ID[u.defId]?.name ?? u.defId,
            defId: u.defId,
            team: 'a' as const,
            star: getBcLevel(u.xp),
            damageDealt: u.atk * 2,
            healingDone: 0,
            alive: sim.winner !== 'b',
          })),
        ],
        highlights: sim.frames.slice(-5).map((f) => f.message),
      },
    ].slice(0, 20);

    setPhase('BATTLE');
    sfx.cast();
  };

  // Keyboard shortcuts (user-remappable via Accessibility settings)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'Escape' && showNewGameConfirm) {
        setShowNewGameConfirm(false);
        return;
      }
      if (showCoopModal || saveModalMode || showNewGameConfirm) return;
      const kb = preferences.motor.keybinds;
      const raw = e.key === ' ' ? ' ' : e.key.toLowerCase();
      if (phase === 'SHOP' && raw === kb.roll.toLowerCase()) {
        rollShop();
      } else if (phase === 'BATTLE' && raw === kb.pause) {
        e.preventDefault();
        setBattlePaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, preferences.motor.keybinds, rollShop, saveModalMode, showCoopModal, showNewGameConfirm]);

  // Playback timer for Battle frames
  useEffect(() => {
    if (phase !== 'BATTLE' || battlePaused || battleFrames.length === 0) return;
    if (frameIdx >= battleFrames.length - 1) {
      const done = window.setTimeout(() => {
        if (lastOutcome?.winner === 'a') sfx.roundWin();
        else if (lastOutcome?.winner === 'b') sfx.roundLose();
        setPhase('RESULT');
      }, 600);
      return () => window.clearTimeout(done);
    }

    const delay = Math.round(900 / battleSpeed);
    const t = window.setTimeout(() => {
      setFrameIdx((i) => {
        const next = Math.min(battleFrames.length - 1, i + 1);
        const f = battleFrames[next];
        if (f?.kind === 'clash') sfx.hit();
        else if (f?.kind === 'snipe') sfx.crit();
        else if (f?.kind === 'faint') sfx.faint();
        else if (f?.kind === 'buff' || f?.kind === 'summon') sfx.heal();
        return next;
      });
    }, delay);

    return () => window.clearTimeout(t);
  }, [phase, battlePaused, battleSpeed, frameIdx, battleFrames, lastOutcome]);

  const applyResultAndContinue = () => {
    if (!lastOutcome) return;
    const nextTurn = turn + 1;

    const updated = players.map((p, idx) => {
      let hearts = p.hearts;
      let hp = p.hp;
      let trophies = p.trophies;

      let coopGoldGift = 0;
      if (idx === 0) {
        if (lastOutcome.winner === 'a') {
          trophies += 1;
          if (lastOutcome.healApplied > 0 && healthRule === 'hp') {
            hp = Math.min(p.maxHp, hp + lastOutcome.healApplied);
          }
        } else if (lastOutcome.winner === 'b') {
          if (healthRule === 'hp') hp = Math.max(0, hp - lastOutcome.damageApplied);
          else hearts = Math.max(0, hearts - 1);
        }
        // Co-op Ally Camp Gift every 2 turns
        if (coopAlly && mode === 'solo' && nextTurn % 2 === 0) {
          if (healthRule === 'hp' && hp < p.maxHp - 4) {
            hp = Math.min(p.maxHp, hp + 3);
            showToast('Co-op Ally sent a Camp Tonic (+3 HP)!');
          } else {
            coopGoldGift = 2;
            showToast('Co-op Ally sent Supply Coins (+2g)!');
          }
        }
      } else if (mode === 'versus' && idx === 1) {
        if (lastOutcome.winner === 'b') trophies += 1;
        else if (lastOutcome.winner === 'a') {
          if (healthRule === 'hp') hp = Math.max(0, hp - lastOutcome.damageApplied);
          else hearts = Math.max(0, hearts - 1);
        }
      }

      return {
        ...p,
        hearts,
        hp,
        trophies,
        gold: (difficulty === 'turbo' ? 14 : 12) + (nextTurn >= 5 ? 1 : 0) + coopGoldGift,
        shopUnits: rollBcShopUnits(nextTurn, pack, p.shopUnits),
        shopFoods: rollBcShopFoods(nextTurn, p.shopFoods),
      };
    });
    setPlayers(updated);

    const p1 = updated[0];
    const p2 = mode === 'versus' ? updated[1] : null;
    const squadSummary = p1.team
      .filter((u): u is BcTeamUnit => u !== null)
      .map((u) => ({
        name: BC_UNIT_BY_ID[u.defId]?.name ?? u.defId,
        unitId: u.defId,
        levelOrStar: getBcLevel(u.xp),
        tier: BC_UNIT_BY_ID[u.defId]?.tier ?? 1,
      }));

    const p1Dead = healthRule === 'hp' ? p1.hp <= 0 : p1.hearts <= 0;
    const p2Dead = p2 ? (healthRule === 'hp' ? p2.hp <= 0 : p2.hearts <= 0) : false;

    const discoveredUnitIds = Array.from(
      new Set(p1.team.filter((u): u is BcTeamUnit => u !== null).map((u) => u.defId))
    );

    const finalizeBannerMatch = (
      rec: Parameters<typeof recordMatchOutcome>[0],
      resultText: string
    ) => {
      saveMatchRecord(rec);
      const outcome = recordMatchOutcome(rec, discoveredUnitIds);
      const filledTeam = p1.team.filter((u): u is BcTeamUnit => u !== null);
      const synCount =
        (filledTeam.filter((u) => u.hp >= 6 || u.perk === 'garlic' || u.perk === 'melon').length >= 2 ? 1 : 0) +
        (filledTeam.some((u) => getBcLevel(u.xp) >= 2) || filledTeam.length >= 4 ? 1 : 0) +
        (filledTeam.filter((u) => u.perk === 'meat' || u.perk === 'chili' || u.perk === 'pike').length >= 2 ? 1 : 0);
      setMatchRewardsState({
        xp: outcome.xp,
        shards: outcome.shards,
        unitsDeployed: filledTeam.length,
        synergiesActivated: synCount,
        damageDealt: turnReplaysRef.current.reduce((s, r) => s + r.totalDamageDealt, 0),
      });
      saveMatchReplay({
        id: runIdRef.current,
        game: 'banner-clash',
        mode,
        date: new Date().toISOString(),
        result: resultText,
        rounds: turnReplaysRef.current,
      });
    };

    if (mode === 'versus' && p2) {
      if (p1Dead || p2Dead || p1.trophies >= 7 || p2.trophies >= 7) {
        const p1Won = p1Dead ? false : p2Dead ? true : p1.trophies >= p2.trophies;
        const rec = {
          game: 'banner-clash' as const,
          mode: 'versus' as const,
          result: p1Won ? ('p1-win' as const) : ('p2-win' as const),
          roundReached: turn,
          trophies: p1Won ? p1.trophies : p2.trophies,
          squadSummary,
          winnerLabel: p1Won ? 'Player 1' : 'Player 2',
        };
        finalizeBannerMatch(rec, p1Won ? 'P1 Win' : 'P2 Win');
        setGameOverInfo({
          title: p1Won ? 'Player 1 Wins Banner Clash' : 'Player 2 Wins Banner Clash',
          subtitle: `Score after ${turn} turns — P1: ${p1.trophies}🏆 · P2: ${p2.trophies}🏆`,
          won: true,
        });
        setPhase('GAME_OVER');
        return;
      }
    } else {
      if (mode === 'gauntlet' && p1.trophies >= 7) {
        const rec = {
          game: 'banner-clash' as const,
          mode: 'gauntlet' as const,
          result: 'win' as const,
          roundReached: turn,
          trophies: p1.trophies,
          squadSummary,
          winnerLabel: 'Gauntlet Cleared',
        };
        finalizeBannerMatch(rec, 'Gauntlet Cleared');
        setGameOverInfo({
          title: 'War Gauntlet Cleared!',
          subtitle: `Conquered ${BC_GAUNTLET_TITLES[7] ?? 'the Sovereign Line'} in ${turn} turns!`,
          won: true,
        });
        setPhase('GAME_OVER');
        return;
      }
      if (p1.trophies >= 10) {
        const rec = {
          game: 'banner-clash' as const,
          mode: 'solo' as const,
          result: 'win' as const,
          roundReached: turn,
          trophies: p1.trophies,
          squadSummary,
          winnerLabel: '10-Trophy Crown',
        };
        finalizeBannerMatch(rec, '10-Trophy Crown');
        setGameOverInfo({
          title: '10-Trophy Victory!',
          subtitle: `Your ${pack === 'woodland' ? 'Woodland' : 'Ironhaven'} squad claimed the bridge in ${turn} turns.`,
          won: true,
        });
        setPhase('GAME_OVER');
        return;
      }
      if (p1Dead) {
        const rec = {
          game: 'banner-clash' as const,
          mode: mode === 'gauntlet' ? ('gauntlet' as const) : ('solo' as const),
          result: 'loss' as const,
          roundReached: turn,
          trophies: p1.trophies,
          squadSummary,
          winnerLabel: `${p1.trophies}/10 Trophies`,
        };
        finalizeBannerMatch(rec, `${p1.trophies} Trophies`);
        setGameOverInfo({
          title: 'Run Ended',
          subtitle: `Reached ${p1.trophies} trophies across ${turn} turns.`,
          won: false,
        });
        setPhase('GAME_OVER');
        return;
      }
    }

    setTurn(nextTurn);
    setActiveIdx(0);
    setPhase('SHOP');
  };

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
              src={ASSETS.crestBannerClash}
              alt="Banner Clash emblem"
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.opacity = '0';
              }}
              className="w-9 h-9 rounded-lg object-cover border border-[#F5B742]/45 shrink-0"
            />
            <div>
              <h1 className="font-display text-xl font-bold text-[#F2EEE4] leading-none">
                Banner Clash
              </h1>
              <div className="text-[11px] text-[#9BA8C7] mt-0.5">
                5-Slot Horizontal Squad Auto Battler · 2 Companion Packs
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
              title="Open Strategy Handbook (Merges, Provisions & AI)"
            >
              <HelpCircle size={13} />
              Handbook
            </button>
          </div>
        </div>

        <section className="card-surface rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 relative min-h-[300px] lg:min-h-[420px]">
            <img
              src={ASSETS.bannerClashCard}
              alt="Banner Clash woodland squad companions"
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.opacity = '0';
              }}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D1120] via-[#0D1120]/45 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 space-y-3">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#F5B742]">5-Slot Horizontal Bridge · Merge &amp; Clash</div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F2EEE4]">
                  Rally Your Warband Line
                </h2>
                <p className="text-xs sm:text-sm text-[#C5CEE3] leading-relaxed">
                  Arrange a 5-companion line from backline to Front Lead, merge duplicates for XP, and equip Relics.
                </p>
              </div>
              <div className="grid sm:grid-cols-3 gap-2 text-[11px]">
                <div className="p-2.5 rounded-xl bg-[#141A2E]/90 border border-[#36D399]/30 space-y-0.5">
                  <div className="font-semibold text-[#52E5B0]">1. Order Line</div>
                  <div className="text-[#C5CEE3] leading-snug">Rightmost Front Lead fights first; buffers behind.</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#141A2E]/90 border border-[#F5B742]/30 space-y-0.5">
                  <div className="font-semibold text-[#F5B742]">2. Merge Copies</div>
                  <div className="text-[#C5CEE3] leading-snug">Drop duplicates together to level up abilities.</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#141A2E]/90 border border-[#7CE8FF]/30 space-y-0.5">
                  <div className="font-semibold text-[#7CE8FF]">3. Food &amp; Relics</div>
                  <div className="text-[#C5CEE3] leading-snug">Feed 3g provisions or open 6g Relic Crates.</div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#F2EEE4] mb-2.5">Match Mode</h2>
                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    onClick={() => { sfx.click(); setMode('solo'); }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      mode === 'solo'
                        ? 'border-[#F5B742] bg-[#F5B742]/12'
                        : 'border-white/12 bg-[#141A2E]/90 hover:border-[#F5B742]/50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F2EEE4]">
                      <Trophy size={14} className="text-[#F5B742]" />
                      Solo Run
                    </div>
                    <div className="text-[11px] text-[#9BA8C7] mt-1">10 trophies</div>
                  </button>
                  <button
                    onClick={() => { sfx.click(); setMode('gauntlet'); }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      mode === 'gauntlet'
                        ? 'border-[#7CE8FF] bg-[#7CE8FF]/12'
                        : 'border-white/12 bg-[#141A2E]/90 hover:border-[#7CE8FF]/50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F2EEE4]">
                      <Swords size={14} className="text-[#7CE8FF]" />
                      Gauntlet
                    </div>
                    <div className="text-[11px] text-[#9BA8C7] mt-1">7 elite waves</div>
                  </button>
                  <button
                    onClick={() => { sfx.click(); setMode('versus'); }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      mode === 'versus'
                        ? 'border-[#F5B742] bg-[#F5B742]/12'
                        : 'border-white/12 bg-[#141A2E]/90 hover:border-[#F5B742]/50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F2EEE4]">
                      <Users size={14} className="text-[#F5B742]" />
                      2P Duel
                    </div>
                    <div className="text-[11px] text-[#9BA8C7] mt-1">Local vs friend</div>
                  </button>
                </div>
              </div>

              <div>
                <h2 className="font-display text-lg font-semibold text-[#F2EEE4] mb-2.5">Companion Pack</h2>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => { sfx.click(); setPack('woodland'); }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      pack === 'woodland'
                        ? 'border-[#36D399] bg-[#36D399]/12'
                        : 'border-white/12 bg-[#141A2E]/90 hover:border-[#36D399]/50'
                    }`}
                  >
                    <div className="text-sm font-semibold text-[#F2EEE4]">Woodland Pack</div>
                    <div className="text-[11px] text-[#9BA8C7] mt-0.5">Snipers, armor &amp; scaling</div>
                  </button>
                  <button
                    onClick={() => { sfx.click(); setPack('ironhaven'); }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      pack === 'ironhaven'
                        ? 'border-[#7CE8FF] bg-[#7CE8FF]/12'
                        : 'border-white/12 bg-[#141A2E]/90 hover:border-[#7CE8FF]/50'
                    }`}
                  >
                    <div className="text-sm font-semibold text-[#F2EEE4]">Ironhaven Pack</div>
                    <div className="text-[11px] text-[#9BA8C7] mt-0.5">Summons, fury &amp; tonics</div>
                  </button>
                </div>
              </div>

              <div>
                <h2 className="font-display text-lg font-semibold text-[#F2EEE4] mb-2.5">Health Tracking Rule</h2>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => { sfx.click(); setHealthRule('hearts'); }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      healthRule === 'hearts'
                        ? 'border-[#F5B742] bg-[#F5B742]/12'
                        : 'border-white/12 bg-[#141A2E]/90 hover:border-[#F5B742]/50'
                    }`}
                  >
                    <div className="text-sm font-semibold text-[#F2EEE4]">5 Hearts</div>
                    <div className="text-[11px] text-[#9BA8C7] mt-0.5">Lose 1 heart per defeat</div>
                  </button>
                  <button
                    onClick={() => { sfx.click(); setHealthRule('hp'); }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      healthRule === 'hp'
                        ? 'border-[#F5B742] bg-[#F5B742]/12'
                        : 'border-white/12 bg-[#141A2E]/90 hover:border-[#F5B742]/50'
                    }`}
                  >
                    <div className="text-sm font-semibold text-[#F2EEE4]">50 HP Brawl</div>
                    <div className="text-[11px] text-[#9BA8C7] mt-0.5">Damage scales by survivors</div>
                  </button>
                </div>
              </div>

              <div>
                <h2 className="font-display text-lg font-semibold text-[#F2EEE4] mb-2.5">
                  New Game Preset
                </h2>
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: 'standard', label: 'Standard', desc: '10g classic rules' },
                      { id: 'turbo', label: 'Turbo Gold', desc: '14g start · +2g/turn' },
                      { id: 'veteran', label: 'Veteran AI', desc: 'Tougher rivals' },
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
                      Receive gifts every 2 turns &amp; +1/+1 frontline aid from Turn 5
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
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={() => startNewRun(mode, pack, difficulty)}
                className="flex-1 py-3.5 px-6 rounded-xl retro-cta font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Swords size={18} />
                Start {mode === 'gauntlet' ? 'War Gauntlet' : mode === 'solo' ? 'Squad Run' : '2P Duel'}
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
          game="banner-clash"
          forceOpen={showQuickGuide}
          onClose={() => setShowQuickGuide(false)}
        />
      </div>
    );
  }

  // --- PRIVACY HANDOFF ---
  if (phase === 'HANDOFF_P2') {
    return (
      <div className="max-w-lg mx-auto px-6 py-20 text-center">
        <div className="modal-frame rounded-2xl p-10 space-y-6">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#E5A93B]/15 border border-[#E5A93B]/40 flex items-center justify-center shadow-[0_0_24px_rgba(229,169,59,0.2)]">
            <Shield size={28} className="text-[#E5A93B]" />
          </div>
          <div>
            <div className="text-xs text-[#C4A86B] font-medium mb-1">Turn {turn} · 2-Player Local Duel</div>
            <h2 className="font-display text-3xl font-semibold text-[#ECE8DF]">Pass to Player 2</h2>
            <p className="text-sm text-[#A6AEC0] mt-2 leading-relaxed">
              Player 1&apos;s line is locked in. Hand over to Player 2 to build their squad before both sides clash!
            </p>
          </div>
          <button
            onClick={() => {
              sfx.click();
              setActiveIdx(1);
              setPhase('SHOP');
            }}
            className="w-full py-3.5 rounded-xl bg-gradient-to-b from-[#F0BC5A] to-[#D99B2B] hover:from-[#F7CA70] hover:to-[#E5A93B] text-[#11141B] font-semibold text-sm transition-all shadow-[0_6px_18px_rgba(229,169,59,0.28)] cursor-pointer"
          >
            Open Player 2 Shop
          </button>
        </div>
      </div>
    );
  }

  if (!activePlayer) return null;

  const currentFrame = battleFrames[frameIdx] ?? null;
  const unlockedTier = getUnlockedTier(turn);
  const selectedUnitOnTeam = selectedTeamSlot !== null ? activePlayer.team[selectedTeamSlot] : null;

  return (
    <div className="max-w-[1720px] w-full mx-auto px-2.5 sm:px-4 py-1.5 space-y-1.5 lg:h-[calc(100dvh-3.6rem)] lg:overflow-hidden lg:flex lg:flex-col lg:space-y-0 lg:gap-1.5">
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[#202736] border border-[#E5A93B]/60 text-xs font-medium text-[#FFF6DC] shadow-xl anim-toast-in whitespace-nowrap">
          {toast}
        </div>
      )}

      {/* Top HUD Bar */}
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
            src={ASSETS.crestBannerClash}
            alt="Banner Clash emblem"
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.style.opacity = '0';
            }}
            className="w-8 h-8 rounded-lg object-cover border border-[#F5B742]/45 shrink-0"
          />
          <span className="font-display font-semibold text-[#ECE8DF]">Turn {turn}</span>
          <span className="text-[#4B556B]">·</span>
          <span className="text-xs text-[#9BA3B5] truncate">
            {phase === 'SHOP' ? `${activePlayer.name} Shop` : 'Bridge Clash'}
          </span>
          <span className="hidden sm:inline text-[#4B556B]">·</span>
          <span className="hidden sm:inline text-xs text-[#9BA3B5]">Tier {unlockedTier}</span>
          {onlineDuelChallenge && (
            <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#17283D] border border-[#5BA4F5]/45 text-[10px] font-mono font-semibold text-[#9ED0FF] shrink-0">
              vs {onlineDuelChallenge.opponentName} · {onlineDuelChallenge.roomCode}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {/* Health / Hearts */}
          {healthRule === 'hp' ? (
            <div className="flex items-center gap-2">
              <div className="w-20 h-2 bg-[#11141B] rounded-full overflow-hidden border border-[#2C3446]">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${(activePlayer.hp / activePlayer.maxHp) * 100}%`,
                    backgroundColor: activePlayer.hp > 25 ? '#34A87F' : activePlayer.hp > 12 ? '#E5A93B' : '#D95353',
                  }}
                />
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-[#ECE8DF]">
                {activePlayer.hp}/{activePlayer.maxHp} HP
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1 font-mono text-xs font-semibold text-[#E06C75] tabular-nums">
              <Heart size={14} className="fill-[#E06C75]" />
              {activePlayer.hearts}/{activePlayer.maxHearts}
            </div>
          )}

          <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-[#F0BC5A] tabular-nums">
            <Trophy size={14} />
            {activePlayer.trophies}/{mode === 'solo' ? 10 : 7}
          </div>

          {phase === 'SHOP' && (
            <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-[#F0BC5A] tabular-nums">
              <Coins size={14} />
              {activePlayer.gold}g
            </div>
          )}

          {phase === 'SHOP' && (
            <button
              onClick={triggerEndOfTurnAndLaunch}
              className="px-4 py-1.5 rounded-lg retro-cta text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Swords size={14} />
              {mode === 'versus' && activeIdx === 0 ? 'Lock P1 Squad' : 'Start Battle'}
            </button>
          )}

          {phase === 'BATTLE' && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                onClick={() => setBattlePaused((p) => !p)}
                className="p-1.5 rounded-lg bg-[#202736] border border-[#2C3446] text-[#ECE8DF] hover:border-[#E5A93B] cursor-pointer"
                title={battlePaused ? 'Resume (Space)' : 'Pause (Space)'}
              >
                {battlePaused ? <Play size={14} /> : <Pause size={14} />}
              </button>
              <button
                onClick={() => {
                  setBattlePaused(true);
                  setFrameIdx((i) => Math.min(battleFrames.length - 1, i + 1));
                }}
                className="p-1.5 rounded-lg bg-[#202736] border border-[#2C3446] text-[#ECE8DF] hover:border-[#E5A93B] cursor-pointer"
                title="Next Step"
              >
                <StepForward size={14} />
              </button>
              <div className="inline-flex rounded-lg overflow-hidden border border-white/12 bg-[#0D1324]">
                {([0.5, 0.75, 1, 1.5, 2] as const).map((spd) => (
                  <button
                    key={spd}
                    onClick={() => {
                      sfx.click();
                      setBattleSpeed(spd);
                      updatePreferences({ combatSpeed: spd });
                    }}
                    className={`px-2 py-1 text-[11px] font-mono font-semibold cursor-pointer transition-colors ${
                      battleSpeed === spd
                        ? 'bg-[#F5B742] text-[#0B0E1A]'
                        : 'text-[#C7D0E4] hover:bg-white/10'
                    }`}
                    title={`Set battle speed to ${spd}x`}
                  >
                    {spd}×
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-1.5 pl-2 border-l border-white/10">
            <CosmeticPaletteButton />
            <button
              onClick={() => {
                sfx.click();
                setShowQuickGuide(true);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#1C222D] hover:bg-[#252D3B] border border-[#E7B04B]/40 text-xs font-medium text-[#F2C76E] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              title="Open Strategy Handbook (Merges, Provisions & AI)"
            >
              <HelpCircle size={13} />
              <span className="hidden md:inline">Handbook</span>
            </button>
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
            <button
              onClick={() => {
                sfx.click();
                updatePreferences({ showBoardGuides: !preferences.showBoardGuides });
              }}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                preferences.showBoardGuides
                  ? 'bg-[#E7B04B]/18 border-[#E7B04B]/55 text-[#FFCB63]'
                  : 'bg-[#1C222D] hover:bg-[#252D3B] border-white/12 text-[#C7D0E4]'
              }`}
              title="Toggle Frontline & Backline Placement Guide"
            >
              <HelpCircle size={13} />
              <span className="hidden md:inline">Tips</span>
            </button>
          </div>
        </div>
      </div>

      {/* Toggleable Formation & Role Guide (compact 1-line strip) */}
      {preferences.showBoardGuides && (
        <div className="panel-surface rounded-xl px-3 py-1 shrink-0 flex flex-wrap items-center justify-between gap-2 text-[10px] border border-[#F5B742]/30">
          <div className="flex flex-wrap items-center gap-3 text-[#D2D8E4]">
            <span>
              <strong style={{ color: 'var(--color-team-ally)' }}>▲ Rightmost Lead</strong>{' '}
              takes first clash (tanks/shields here)
            </span>
            <span>
              <strong className="text-[#F5B742]">Back Slots</strong> stay protected (buffers/snipers)
            </span>
            <span>
              <strong style={{ color: 'var(--color-team-enemy)' }}>▼ Enemies</strong> march from right
            </span>
          </div>
          <button
            onClick={() => updatePreferences({ showBoardGuides: false })}
            className="text-[10px] text-[#9BA3B5] hover:text-[#F4F2ED] cursor-pointer whitespace-nowrap"
          >
            Hide tip
          </button>
        </div>
      )}

      {/* BRIDGE BATTLEGROUND ARENA (flex-1 fits remaining viewport cleanly) */}
      <div className={`relative rounded-2xl overflow-hidden border border-[#F5B742]/30 shadow-[0_18px_48px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,244,204,0.12)] min-h-[210px] lg:flex-1 lg:min-h-0 flex flex-col justify-between p-2.5 sm:p-3 ${boardTheme.frameClass}`}>
        <BoardThemeBackdrop
          themeId={boardTheme.id}
          defaultBgUrl={ASSETS.bannerClashArenaBg}
          defaultAlt="Twilight stone bridge arena flanked by amber braziers and fluttering banners"
          overlayClassName="bg-gradient-to-t from-[#101318]/86 via-[#101318]/26 to-[#101318]/58"
        />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#101318]/88 to-transparent pointer-events-none z-[1]" />

        {/* Flanking Heraldic Banners */}
        <div className="hidden sm:flex pointer-events-none absolute top-0 left-3 z-[6] flex-col items-center anim-banner-sway">
          <div className="w-1.5 h-2.5 bg-[#C4A86B] rounded-t-sm" />
          <div className="w-7 h-14 bg-gradient-to-b from-[#1D6B53] to-[#0E392C] border border-[#52E5B0]/50 shadow-lg flex items-center justify-center rounded-b-sm" style={{ clipPath: 'polygon(0 0, 100% 0, 100% 82%, 50% 100%, 0 82%)' }}>
            <Shield size={13} className="text-[#A6FFE0]" />
          </div>
        </div>
        <div className="hidden sm:flex pointer-events-none absolute top-0 right-3 z-[6] flex-col items-center anim-banner-sway" style={{ animationDelay: '0.9s' }}>
          <div className="w-1.5 h-2.5 bg-[#C4A86B] rounded-t-sm" />
          <div className="w-7 h-14 bg-gradient-to-b from-[#7E282E] to-[#3B1317] border border-[#F28B82]/50 shadow-lg flex items-center justify-center rounded-b-sm" style={{ clipPath: 'polygon(0 0, 100% 0, 100% 82%, 50% 100%, 0 82%)' }}>
            <Swords size={13} className="text-[#FFC4BE]" />
          </div>
        </div>

        {/* Live Battle Narration Banner + Active Line Synergies */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-0 sm:px-9">
          <div className="text-xs font-medium text-[#F4F2ED] bg-[#0D1324]/88 backdrop-blur-sm border border-white/12 px-3.5 py-1.5 rounded-lg shadow-md flex items-center gap-2">
            <span>
              {phase === 'SHOP'
                ? heldRelicId
                  ? `Holding Relic ${ITEMS[heldRelicId]?.name ?? 'Relic'} — click any companion on the bridge to equip!`
                  : selectedArmoryItemId
                  ? `Click any companion pedestal to equip ${ITEMS[selectedArmoryItemId]?.name ?? 'Vault Relic'}`
                  : selectedPantryFoodId
                  ? `Click any companion to feed Pantry ${BC_FOOD_BY_ID[selectedPantryFoodId]?.name ?? 'provision'} (0g!)`
                  : selectedShop?.kind === 'unit'
                  ? 'Click an empty pedestal (+ Place) or matching ally (Merge +XP)'
                  : selectedShop?.kind === 'food'
                  ? 'Click a companion to feed this provision'
                  : 'Backline (Left) → Front Lead (Right) clashes first · Merge copies to level up'
                : currentFrame?.message ?? 'Preparing battle...'}
            </span>
            {phase === 'SHOP' && heldRelicId && (
              <button
                type="button"
                onClick={cancelHeldRelic}
                className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-mono text-[#FFE08A] cursor-pointer shrink-0"
              >
                Cancel (+4g)
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {phase === 'SHOP' && (() => {
              const filled = activePlayer.team.filter((u): u is BcTeamUnit => u !== null);
              const shieldwallOn = filled.filter((u) => u.hp >= 6 || u.perk === 'garlic' || u.perk === 'melon').length >= 2;
              const packFuryOn = filled.some((u) => getBcLevel(u.xp) >= 2) || filled.length >= 4;
              const twinBladesOn = filled.filter((u) => u.perk === 'meat' || u.perk === 'chili' || u.perk === 'pike').length >= 2;
              const mysticSet = new Set(['bc_owl', 'bc_turtle', 'bc_alchemist', 'bc_stag', 'bc_paladin', 'bc_griffin']);
              const mysticOn = filled.filter((u) => mysticSet.has(u.defId)).length >= 2;
              return (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`px-2 py-1 rounded-lg text-[10px] font-mono border backdrop-blur-sm ${
                      shieldwallOn
                        ? 'bg-[#12332B]/90 border-[#36D399]/60 text-[#7CECC2]'
                        : 'bg-[#0D1324]/75 border-white/10 text-[#6F7F9E]'
                    }`}
                    title="2+ sturdy units (6+ HP or Garlic/Melon): frontline starts with Garlic Ward"
                  >
                    Shieldwall
                  </span>
                  <span
                    className={`px-2 py-1 rounded-lg text-[10px] font-mono border backdrop-blur-sm ${
                      packFuryOn
                        ? 'bg-[#362814]/90 border-[#F5B742]/65 text-[#FFCB63]'
                        : 'bg-[#0D1324]/75 border-white/10 text-[#6F7F9E]'
                    }`}
                    title="4+ squad members or any Lv.2+ champion: +1/+1 rally at battle start"
                  >
                    Pack Fury
                  </span>
                  <span
                    className={`px-2 py-1 rounded-lg text-[10px] font-mono border backdrop-blur-sm ${
                      twinBladesOn
                        ? 'bg-[#3B1E1E]/90 border-[#F26B5E]/65 text-[#FFB4AD]'
                        : 'bg-[#0D1324]/75 border-white/10 text-[#6F7F9E]'
                    }`}
                    title="2+ weapon perks (Meat/Chili/Pike): +2 ATK to entire squad"
                  >
                    Twin Blades
                  </span>
                  <span
                    className={`px-2 py-1 rounded-lg text-[10px] font-mono border backdrop-blur-sm ${
                      mysticOn
                        ? 'bg-[#152B42]/90 border-[#7CE8FF]/65 text-[#B5F2FF]'
                        : 'bg-[#0D1324]/75 border-white/10 text-[#6F7F9E]'
                    }`}
                    title="2+ support/mystic beasts: frontline gains +3 HP ward"
                  >
                    Mystic Circle
                  </span>
                </div>
              );
            })()}
            {phase === 'BATTLE' && currentFrame && (
              <div className="font-mono text-xs text-[#FFCB63] tabular-nums bg-[#0D1324]/90 border border-[#F5B742]/40 px-3 py-1.5 rounded-lg whitespace-nowrap">
                Step {frameIdx + 1}/{battleFrames.length}
              </div>
            )}
          </div>
        </div>

        {/* Squad Lanes */}
        {phase === 'SHOP' ? (
          <div className="relative z-10 flex items-end justify-center gap-2 sm:gap-4 my-1.5">
            {/* Render index 4..0 left-to-right so index 0 is the rightmost FRONTLINE facing the enemy! */}
            {[4, 3, 2, 1, 0].map((slotIdx) => {
              const unit = activePlayer.team[slotIdx];
              const def = unit ? BC_UNIT_BY_ID[unit.defId] : null;
              const lv = unit ? getBcLevel(unit.xp) : 1;
              const xpBar = unit ? getBcXpBar(unit.xp) : { current: 0, max: 2 };
              const isSel = selectedTeamSlot === slotIdx;
              const isMatchHighlight =
                selectedShop?.kind === 'unit' &&
                unit &&
                activePlayer.shopUnits[selectedShop.index]?.refId === unit.defId;
              const isEquipTarget = Boolean((heldRelicId || selectedArmoryItemId) && unit);
              const isFeedTarget = Boolean((selectedShop?.kind === 'food' || selectedPantryFoodId) && unit);
              const isPlaceTarget = Boolean(selectedShop?.kind === 'unit' && !unit);
              const actionCue = isEquipTarget
                ? heldRelicId
                  ? 'Equip Relic'
                  : 'Equip Gear'
                : isFeedTarget
                ? 'Feed'
                : isMatchHighlight
                ? 'Merge +XP'
                : isPlaceTarget
                ? '+ Place'
                : null;

              return (
                <button
                  key={slotIdx}
                  onClick={() => handleTeamSlotClick(slotIdx)}
                  className={`relative w-[18.5%] max-w-[116px] max-h-[136px] aspect-[5/6] rounded-2xl border p-1.5 flex flex-col items-center justify-between transition-all cursor-pointer backdrop-blur-sm ${
                    isSel
                      ? 'card-gilded -translate-y-2'
                      : isEquipTarget
                      ? 'border-[#7CE8FF] bg-[#162942]/92 shadow-[0_0_16px_rgba(124,232,255,0.28)] -translate-y-1.5'
                      : isMatchHighlight || isFeedTarget || isPlaceTarget
                      ? 'pair-highlight bg-[#12332B]/90 -translate-y-1.5'
                      : unit
                      ? `arena-pedestal-jade hover:-translate-y-1 ${boardTheme.id !== 'oaken_classic' ? boardTheme.allyTileClass : ''}`
                      : 'bg-[#0D1324]/60 border-dashed border-[#4D5F8A]/65 hover:border-[#F5B742]/75'
                  }`}
                  title={def ? `${def.name} — ${def.trigger}: ${def.abilityDesc}` : 'Empty squad pedestal'}
                >
                  {slotIdx === 0 && (
                    <span className="pointer-events-none absolute -top-2.5 px-2 py-0.5 rounded bg-[#0D1324] border border-[#36D399]/60 text-[9px] font-mono font-bold uppercase tracking-wider text-[#52E5B0] whitespace-nowrap">
                      Front Lead →
                    </span>
                  )}
                  {actionCue && (
                    <span className="pointer-events-none absolute -bottom-2 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#0D1324] border border-[#F5B742]/75 text-[9px] font-mono font-bold text-[#FFCB63] whitespace-nowrap shadow">
                      {actionCue}
                    </span>
                  )}
                  {lockedSlots.includes(slotIdx) && (
                    <span
                      className="pointer-events-none absolute top-1 left-1 text-[#F5B742]"
                      title="Slot locked"
                    >
                      <Lock size={10} />
                    </span>
                  )}
                  {unit && def ? (
                    <BannerUnitTooltip
                      defId={unit.defId}
                      atk={unit.atk}
                      hp={unit.hp}
                      level={lv}
                      perk={unit.perk}
                      xpCurrent={xpBar.current}
                      xpMax={xpBar.max}
                      teamLabel="Ally"
                      className="w-full h-full flex flex-col items-center justify-between"
                    >
                      <div className="w-full flex items-center justify-between text-[10px] font-mono">
                        <span className="text-[#F0BC5A] font-bold">Lv{lv}</span>
                        {unit.perk !== 'none' && (
                          <span
                            className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-[#0B0E1A]/90 border border-white/20"
                            style={{ color: PERK_LABEL[unit.perk].color }}
                          >
                            <FoodIcon
                              id={unit.perk === 'pike' ? 'iron_pike' : unit.perk === 'horn' ? 'war_horn' : unit.perk}
                              size={12}
                              color={PERK_LABEL[unit.perk].color}
                            />
                            <span className="text-[9px] font-semibold leading-none">{PERK_LABEL[unit.perk].label}</span>
                          </span>
                        )}
                      </div>

                      <ChampionPedestal sealId={equippedCosmetics?.pedestalSeal}>
                        <UnitEmblem id={unit.defId} accent={def.accent} size={46} />
                      </ChampionPedestal>

                      <div className="w-full space-y-1">
                        <div className="w-full h-1 bg-[#0C0F14] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#E5A93B]"
                            style={{ width: `${(xpBar.current / xpBar.max) * 100}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-xs font-mono font-bold tabular-nums px-0.5">
                          <span className="text-[#F0B64D]">{unit.atk}</span>
                          <span className="text-[#E06C75]">{unit.hp}</span>
                        </div>
                      </div>
                    </BannerUnitTooltip>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full text-[10px] text-[#8E9BB4]">
                      <span>{slotIdx === 0 ? 'Front Lead →' : slotIdx === 4 ? '← Back' : `Slot ${5 - slotIdx}`}</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          /* BATTLE VIEW: Left squad (reversed so index 0 touches center) vs Right squad (index 0 touches center) */
          currentFrame && (
            <div className="relative z-10 grid grid-cols-2 gap-4 sm:gap-10 items-end my-4">
              {/* Team A (Left) */}
              <div className="flex items-end justify-end gap-1.5 sm:gap-2.5">
                {[...currentFrame.teamA].reverse().map((u) => {
                  const fls = currentFrame.floats.filter((f) => f.uid === u.uid);
                  const isFront = currentFrame.teamA[0]?.uid === u.uid;
                  const animClass =
                    currentFrame.kind === 'clash' && isFront
                      ? 'anim-lunge-right'
                      : currentFrame.targetUids?.includes(u.uid) &&
                        (currentFrame.kind === 'snipe' || currentFrame.kind === 'ability')
                      ? 'anim-hit-shake'
                      : currentFrame.kind === 'summon' && currentFrame.actingUid === u.uid
                      ? 'anim-unit-spawn'
                      : '';
                  return (
                    <div
                      key={u.uid}
                      style={{ borderColor: boardTheme.id !== 'oaken_classic' ? boardTheme.primaryColor : 'var(--color-team-ally)' }}
                      className={`relative w-[19%] max-w-[118px] rounded-2xl p-2 arena-pedestal-jade border-2 unit-move-smooth flex flex-col items-center gap-1 ${boardTheme.id !== 'oaken_classic' ? boardTheme.allyTileClass : ''} ${animClass}`}
                    >
                      {fls.map((f, i) => (
                        <div
                          key={i}
                          className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 font-mono text-xs font-bold whitespace-nowrap anim-float-up drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
                          style={{ color: f.color }}
                        >
                          {f.text}
                        </div>
                      ))}
                      <BannerUnitTooltip
                        defId={u.defId}
                        atk={u.atk}
                        hp={Math.max(0, u.hp)}
                        level={u.level}
                        perk={u.perk}
                        teamLabel="Ally"
                        className="w-full flex flex-col items-center gap-1"
                      >
                        <div className="w-full flex items-center justify-between text-[9px] font-mono">
                          <span style={{ color: 'var(--color-team-ally)' }} className="font-bold">▲ Lv{u.level}</span>
                          {u.perk !== 'none' && (
                            <span
                              className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-[#0B0E1A]/90 border border-white/15"
                              style={{ color: PERK_LABEL[u.perk].color }}
                            >
                              <FoodIcon
                                id={u.perk === 'pike' ? 'iron_pike' : u.perk === 'horn' ? 'war_horn' : u.perk}
                                size={11}
                                color={PERK_LABEL[u.perk].color}
                              />
                            </span>
                          )}
                        </div>
                        <ChampionPedestal sealId={equippedCosmetics?.pedestalSeal}>
                          <UnitEmblem id={u.defId} accent={u.accent} size={42} />
                        </ChampionPedestal>
                        <div className="w-full flex items-center justify-between text-xs font-mono font-bold tabular-nums">
                          <span className="text-[#F0B64D]">{u.atk}</span>
                          <span className="text-[#E06C75]">{Math.max(0, u.hp)}</span>
                        </div>
                      </BannerUnitTooltip>
                    </div>
                  );
                })}
              </div>

              {/* Team B (Right) */}
              <div className="relative flex items-end justify-start gap-1.5 sm:gap-2.5">
                <div className="hidden sm:flex pointer-events-none absolute -left-8 bottom-8 w-8 h-8 rounded-full bg-[#0D1324]/92 border border-[#F5B742]/70 items-center justify-center font-display text-xs font-bold text-[#FFCB63] shadow-[0_0_16px_rgba(245,183,66,0.35)]">
                  VS
                </div>
                {currentFrame.teamB.map((u) => {
                  const fls = currentFrame.floats.filter((f) => f.uid === u.uid);
                  const isFront = currentFrame.teamB[0]?.uid === u.uid;
                  const animClass =
                    currentFrame.kind === 'clash' && isFront
                      ? 'anim-lunge-left'
                      : currentFrame.targetUids?.includes(u.uid) &&
                        (currentFrame.kind === 'snipe' || currentFrame.kind === 'ability')
                      ? 'anim-hit-shake'
                      : currentFrame.kind === 'summon' && currentFrame.actingUid === u.uid
                      ? 'anim-unit-spawn'
                      : '';
                  return (
                    <div
                      key={u.uid}
                      style={{ borderColor: 'var(--color-team-enemy)' }}
                      className={`relative w-[19%] max-w-[118px] rounded-2xl p-2 arena-pedestal-crimson border-2 zone-enemy-stripe unit-move-smooth flex flex-col items-center gap-1 ${animClass}`}
                    >
                      {fls.map((f, i) => (
                        <div
                          key={i}
                          className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 font-mono text-xs font-bold whitespace-nowrap anim-float-up drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
                          style={{ color: f.color }}
                        >
                          {f.text}
                        </div>
                      ))}
                      <BannerUnitTooltip
                        defId={u.defId}
                        atk={u.atk}
                        hp={Math.max(0, u.hp)}
                        level={u.level}
                        perk={u.perk}
                        teamLabel="Enemy"
                        className="w-full flex flex-col items-center gap-1"
                      >
                        <div className="w-full flex items-center justify-between text-[9px] font-mono">
                          <span style={{ color: 'var(--color-team-enemy)' }} className="font-bold">▼ Lv{u.level}</span>
                          {u.perk !== 'none' && (
                            <span
                              className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-[#0B0E1A]/90 border border-white/15"
                              style={{ color: PERK_LABEL[u.perk].color }}
                            >
                              <FoodIcon
                                id={u.perk === 'pike' ? 'iron_pike' : u.perk === 'horn' ? 'war_horn' : u.perk}
                                size={11}
                                color={PERK_LABEL[u.perk].color}
                              />
                            </span>
                          )}
                        </div>
                        <UnitEmblem id={u.defId} accent={u.accent} size={40} className="scale-x-[-1]" />
                        <div className="w-full flex items-center justify-between text-xs font-mono font-bold tabular-nums">
                          <span className="text-[#F0B64D]">{u.atk}</span>
                          <span className="text-[#E06C75]">{Math.max(0, u.hp)}</span>
                        </div>
                      </BannerUnitTooltip>
                    </div>
                  );
                })}
              </div>
            </div>
          )
        )}

        {/* Selected unit lock / sell / inspect bar during SHOP */}
        <div className="relative z-10 flex items-center justify-between gap-2 min-h-[28px] text-xs">
          {phase === 'SHOP' && selectedUnitOnTeam && selectedTeamSlot !== null ? (
            <>
              <div className="text-[#ECE8DF] bg-[#141821]/85 border border-[#2C3446] px-3 py-1 rounded-lg truncate">
                <span className="font-semibold">{BC_UNIT_BY_ID[selectedUnitOnTeam.defId].name}</span>
                <span className="text-[#9BA3B5] ml-2">
                  {BC_UNIT_BY_ID[selectedUnitOnTeam.defId].trigger}:{' '}
                  {BC_UNIT_BY_ID[selectedUnitOnTeam.defId].abilityDesc}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleLockSlot(selectedTeamSlot)}
                  className={`px-2.5 py-1 rounded-lg border font-medium inline-flex items-center gap-1 cursor-pointer ${
                    lockedSlots.includes(selectedTeamSlot)
                      ? 'bg-[#F5B742]/20 border-[#F5B742] text-[#F5B742]'
                      : 'bg-[#141821] border-white/12 text-[#C7D0E4] hover:border-white/30'
                  }`}
                >
                  {lockedSlots.includes(selectedTeamSlot) ? <Lock size={11} /> : <Unlock size={11} />}
                  {lockedSlots.includes(selectedTeamSlot) ? 'Locked' : 'Lock'}
                </button>
                {confirmSellSlot === selectedTeamSlot ? (
                  <div className="inline-flex items-center gap-1.5 bg-[#2D181C] border border-[#F2645D]/55 rounded-lg px-2.5 py-1">
                    <span className="text-[#FFD1CE] font-semibold">
                      Sell Lv.{getBcLevel(selectedUnitOnTeam.xp)} {BC_UNIT_BY_ID[selectedUnitOnTeam.defId].name} (+{getBcLevel(selectedUnitOnTeam.xp) + (selectedUnitOnTeam.defId === 'bc_mouse' ? getBcLevel(selectedUnitOnTeam.xp) : 0)}g)?
                    </span>
                    <button
                      type="button"
                      onClick={() => sellSelectedUnit(true)}
                      className="px-2 py-0.5 rounded bg-[#D95353] hover:bg-[#E76666] text-white font-bold cursor-pointer"
                    >
                      Sell
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setConfirmSellSlot(null);
                      }}
                      className="px-2 py-0.5 rounded bg-[#1A2234] hover:bg-[#242F46] text-[#D2D8E4] cursor-pointer"
                    >
                      Keep
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => sellSelectedUnit()}
                    className="px-3 py-1 rounded-lg bg-[#3A2025] border border-[#D95353]/60 text-[#F5A0A0] hover:bg-[#4D282F] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 size={12} />
                    Sell (+{getBcLevel(selectedUnitOnTeam.xp) + (selectedUnitOnTeam.defId === 'bc_mouse' ? getBcLevel(selectedUnitOnTeam.xp) : 0)}g)
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="text-[11px] text-[#B8C0D1]">
              {phase === 'SHOP' ? 'Order matters: rightmost unit fights first · duplicates merge for XP.' : ''}
            </div>
          )}
        </div>
      </div>

      {/* SHOP TRAY (during SHOP phase: toggle between Camp Shop and Persistent Forge Armory) */}
      {phase === 'SHOP' && (
        <div className="panel-surface rounded-2xl p-2 sm:p-2.5 shrink-0 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex rounded-lg p-0.5 bg-[#141821] border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setShopTrayTab('shop');
                  }}
                  className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    shopTrayTab === 'shop' ? 'bg-[#252D3F] text-[#F5B742]' : 'text-[#9BA3B5] hover:text-[#ECE8DF]'
                  }`}
                >
                  Camp Shop
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setShopTrayTab('armory');
                  }}
                  className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                    shopTrayTab === 'armory' ? 'bg-[#252D3F] text-[#52E5B0]' : 'text-[#9BA3B5] hover:text-[#ECE8DF]'
                  }`}
                >
                  <Hammer size={11} />
                  Vault Relics ({getArmoryItemCount(preferences.qol.armory)})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setShopTrayTab('pantry');
                  }}
                  className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                    shopTrayTab === 'pantry' ? 'bg-[#252D3F] text-[#F5C758]' : 'text-[#9BA3B5] hover:text-[#ECE8DF]'
                  }`}
                >
                  <Sparkles size={11} />
                  Pantry ({Object.values(preferences.qol.pantry).reduce((s, n) => s + (n > 0 ? n : 0), 0)})
                </button>
              </div>
              <span className="text-[11px] text-[#9BA3B5]">
                {heldRelicId
                  ? `Click any companion above to equip Relic ${ITEMS[heldRelicId]?.name ?? ''}!`
                  : shopTrayTab === 'armory'
                  ? selectedArmoryItemId
                    ? 'Now click any squad companion to equip Vault gear'
                    : 'Select any forged Vault Relic to equip onto a companion'
                  : shopTrayTab === 'pantry'
                  ? selectedPantryFoodId
                    ? `Click a companion to feed ${BC_FOOD_BY_ID[selectedPantryFoodId]?.name ?? 'provision'} for 0g`
                    : 'Feed stocked Forge provisions to any companion for 0g'
                  : importedOpponent
                  ? 'Friend Squad Code loaded for next clash!'
                  : 'Units 3g · Food 3g · Relic Crate 6g · Roll 1g (R)'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={undoLastAction}
                disabled={undoStack.length === 0}
                className="px-2 py-1 rounded-lg bg-[#1D2542] hover:bg-[#263156] disabled:opacity-35 border border-white/12 text-[#ECE8DF] text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                title="Undo last buy/feed/swap/equip action"
              >
                <Undo2 size={11} />
                Undo
              </button>
              <button
                onClick={autoSortLine}
                className="px-2.5 py-1 rounded-lg bg-[#1D2542] hover:bg-[#263156] border border-white/12 text-[#ECE8DF] text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                title="Put highest HP unlocked unit at the frontline"
              >
                Auto-Order
              </button>
              <button
                type="button"
                onClick={forgeRelicCrate}
                className={`px-2.5 py-1 rounded-lg bg-[#7CE8FF]/15 hover:bg-[#7CE8FF]/25 border border-[#7CE8FF]/50 text-[#B5F2FF] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  activePlayer.gold < 6 || Boolean(heldRelicId) ? 'opacity-55' : ''
                }`}
                title={
                  heldRelicId
                    ? `Equip your held ${ITEMS[heldRelicId]?.name ?? 'Relic'} onto a companion first`
                    : activePlayer.gold < 6
                    ? `Need 6g (+${6 - activePlayer.gold}g more) to forge a Mythic Vault Relic`
                    : 'Spend 6g to forge a random Mythic Vault Relic & equip onto any companion'
                }
              >
                <Sparkles size={11} />
                Relic (6g)
              </button>
              <button
                onClick={rollShop}
                className="px-3 py-1 rounded-lg bg-[#F5B742]/15 hover:bg-[#F5B742]/25 border border-[#F5B742]/50 text-[#F6CA70] text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw size={12} />
                Roll (1g)
              </button>
            </div>
          </div>

          {shopTrayTab === 'armory' ? (
            <div className="max-h-[120px] overflow-y-auto pr-1">
              <BattleArmoryPanel
                game="banner-clash"
                canDeploy
                compact
                selectedArmoryItemId={selectedArmoryItemId}
                onSelectOrDeploy={(itemId) => {
                  sfx.click();
                  setSelectedShop(null);
                  setSelectedTeamSlot(null);
                  setSelectedPantryFoodId(null);
                  setSelectedArmoryItemId((prev) => (prev === itemId ? null : itemId));
                }}
              />
            </div>
          ) : shopTrayTab === 'pantry' ? (
            <div className="max-h-[120px] overflow-y-auto pr-1">
              {Object.values(preferences.qol.pantry).every((n) => !n || n <= 0) ? (
                <div className="py-4 text-center text-xs text-[#9BA3B5] border border-dashed border-white/10 rounded-xl">
                  Provision Pantry empty — stock provisions in Forge &amp; Vault!
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-1.5">
                  {BC_FOODS.filter((f) => (preferences.qol.pantry[f.id] ?? 0) > 0).map((food) => {
                    const qty = preferences.qol.pantry[food.id] ?? 0;
                    const isSel = selectedPantryFoodId === food.id;
                    return (
                      <button
                        key={food.id}
                        type="button"
                        onClick={() => {
                          sfx.click();
                          setSelectedShop(null);
                          setSelectedTeamSlot(null);
                          setSelectedArmoryItemId(null);
                          setSelectedPantryFoodId((prev) => (prev === food.id ? null : food.id));
                        }}
                        className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                          isSel
                            ? 'card-gilded -translate-y-0.5'
                            : 'bg-[#141923] border-white/12 hover:border-[#F5C758]/60'
                        }`}
                      >
                        <div className="w-7 h-7 rounded-lg bg-[#0B0E1A] border border-white/10 flex items-center justify-center shrink-0">
                          <FoodIcon id={food.id} size={16} color={food.color} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-[#F5F1E8] truncate">
                            {food.name}
                          </div>
                          <div className="text-[10px] font-mono text-[#7CECC2]">×{qty} · 0g</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 min-w-0">
            {/* Unit Shop Slots */}
            <div className="lg:col-span-8 min-w-0 grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {activePlayer.shopUnits.map((slot, idx) => {
                if (!slot) {
                  return (
                    <div
                      key={idx}
                      className="min-h-[92px] rounded-xl border border-dashed border-white/10 bg-[#11141B]/35 flex items-center justify-center text-xs text-[#5A647B]"
                    >
                      Bought
                    </div>
                  );
                }
                const def = BC_UNIT_BY_ID[slot.refId];
                const isSel = selectedShop?.kind === 'unit' && selectedShop.index === idx;
                const hasMatchOnTeam = activePlayer.team.some(
                  (u) => u !== null && u.defId === slot.refId && u.xp < 5
                );
                return (
                  <div
                    key={slot.uid}
                    className={`relative rounded-xl p-1.5 flex flex-col justify-between min-h-[92px] min-w-0 transition-all ${
                      isSel
                        ? 'card-gilded -translate-y-0.5'
                        : hasMatchOnTeam
                        ? 'card-surface pair-highlight'
                        : slot.frozen
                        ? 'bg-[#172336]/95 border border-[#6C9CE6]/70 shadow-[0_0_16px_rgba(108,156,230,0.18)]'
                        : 'card-surface'
                    }`}
                  >
                    {hasMatchOnTeam && (
                      <span className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-mono font-bold text-[#FFCB63] uppercase tracking-wider">
                        Merge
                      </span>
                    )}
                    <button
                      onClick={() => toggleFreeze('unit', idx)}
                      title={slot.frozen ? 'Unfreeze' : 'Freeze for next turn'}
                      className={`absolute top-1 right-1 p-1 rounded cursor-pointer ${
                        slot.frozen ? 'text-[#82B9F5]' : 'text-[#5A647B] hover:text-[#ECE8DF]'
                      }`}
                    >
                      <Snowflake size={11} />
                    </button>

                    <button
                      onClick={() => {
                        sfx.click();
                        setSelectedTeamSlot(null);
                        setSelectedShop(isSel ? null : { kind: 'unit', index: idx });
                      }}
                      className="flex flex-col items-center text-center gap-0.5 w-full flex-1 justify-between cursor-pointer"
                    >
                      <span className="text-[10px] font-mono text-[#A6AEC0] self-start">T{def.tier} · {slot.cost}g</span>
                      <UnitEmblem id={def.id} accent={def.accent} size={32} />
                      <div className="w-full">
                        <div className="text-[11px] font-semibold text-[#ECE8DF] truncate">{def.name}</div>
                        <div className="flex items-center justify-center gap-1 font-mono text-[10px] font-bold tabular-nums">
                          <span className="text-[#F0B64D]">{def.atk}</span>
                          <span className="text-[#4B556B]">/</span>
                          <span className="text-[#E06C75]">{def.hp}</span>
                          <span className="text-[9px] font-sans font-normal text-[#9BA3B5] truncate">· {def.trigger}</span>
                        </div>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Food / Provision Slots */}
            <div className="lg:col-span-4 min-w-0 grid grid-cols-2 gap-1.5">
              {activePlayer.shopFoods.map((slot, idx) => {
                if (!slot) {
                  return (
                    <div
                      key={idx}
                      className="min-h-[92px] rounded-xl border border-dashed border-white/10 bg-[#11141B]/35 flex items-center justify-center text-xs text-[#5A647B]"
                    >
                      Used
                    </div>
                  );
                }
                const food = BC_FOOD_BY_ID[slot.refId as BcFoodId];
                const isSel = selectedShop?.kind === 'food' && selectedShop.index === idx;
                return (
                  <div
                    key={slot.uid}
                    className={`relative rounded-xl p-1.5 flex flex-col justify-between min-h-[92px] min-w-0 transition-all ${
                      isSel
                        ? 'bg-[#1A332B]/95 border border-[#34A87F] shadow-[0_0_16px_rgba(52,168,127,0.25)] -translate-y-0.5'
                        : slot.frozen
                        ? 'bg-[#172336]/95 border border-[#6C9CE6]/70'
                        : 'card-surface'
                    }`}
                  >
                    <button
                      onClick={() => toggleFreeze('food', idx)}
                      title={slot.frozen ? 'Unfreeze' : 'Freeze for next turn'}
                      className={`absolute top-1.5 right-1.5 p-1 rounded cursor-pointer ${
                        slot.frozen ? 'text-[#82B9F5]' : 'text-[#5A647B] hover:text-[#ECE8DF]'
                      }`}
                    >
                      <Snowflake size={11} />
                    </button>
                    <button
                      onClick={() => {
                        sfx.click();
                        setSelectedTeamSlot(null);
                        setSelectedShop(isSel ? null : { kind: 'food', index: idx });
                      }}
                      className="flex flex-col items-start text-left justify-between flex-1 w-full cursor-pointer"
                    >
                      <div className="flex items-center gap-2 w-full">
                        <div className="w-8 h-8 rounded-lg bg-[#11141B]/80 border border-white/10 flex items-center justify-center shrink-0">
                          <FoodIcon id={food.id} size={20} color={food.color} />
                        </div>
                        <span className="text-[10px] font-mono text-[#A6AEC0]">Food · {slot.cost}g</span>
                      </div>
                      <div className="mt-1">
                        <div className="text-[11px] font-semibold text-[#ECE8DF]">{food.name}</div>
                        <div className="text-[10px] text-[#9BA3B5] leading-tight line-clamp-2">{food.description}</div>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
          )}
        </div>
      )}

      {/* Battle Event Log OR Forge Armory Inspect during BATTLE */}
      {phase === 'BATTLE' && (
        <div className="panel-surface rounded-xl p-2.5 shrink-0 max-h-36 overflow-y-auto">
          <div className="flex items-center justify-between mb-2">
            <div className="inline-flex rounded-lg p-0.5 bg-[#141821] border border-white/10">
              <button
                type="button"
                onClick={() => setBattleLogTab('log')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                  battleLogTab === 'log' ? 'bg-[#252D3F] text-[#ECE8DF]' : 'text-[#9BA3B5]'
                }`}
              >
                Battle Log
              </button>
              <button
                type="button"
                onClick={() => setBattleLogTab('armory')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 ${
                  battleLogTab === 'armory' ? 'bg-[#252D3F] text-[#52E5B0]' : 'text-[#9BA3B5]'
                }`}
              >
                <Hammer size={10} />
                Forge Armory ({getArmoryItemCount(preferences.qol.armory)})
              </button>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-mono">
              <span style={{ color: 'var(--color-team-ally)' }}>▲ Your Squad</span>
              <span style={{ color: 'var(--color-team-enemy)' }}>▼ Enemy</span>
            </div>
          </div>
          {battleLogTab === 'armory' ? (
            <BattleArmoryPanel
              game="banner-clash"
              canDeploy={false}
              compact
              onSelectOrDeploy={() => {}}
            />
          ) : (
            <div className="space-y-1 font-mono text-[11px] text-[#B8C0D1]">
              {battleFrames
                .slice(0, frameIdx + 1)
                .reverse()
                .map((f, idx) => (
                  <div
                    key={f.id}
                    className={`py-1 px-2 rounded border-b border-[#222938] ${
                      idx === 0 ? 'bg-white/5 text-[#F4F2ED] font-semibold' : ''
                    }`}
                  >
                    <span className="text-[#7D8BA8] mr-1.5">[{f.kind.toUpperCase()}]</span>
                    {f.message}
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* ROUND RESULT MODAL — Viewport-fit with pinned Continue footer */}
      {phase === 'RESULT' && lastOutcome && (
        <div className="fixed inset-0 z-[90] overlay-scrim flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-md max-h-[90vh] flex flex-col modal-frame rounded-2xl p-5 sm:p-6 gap-3.5 anim-toast-in">
            <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-3">
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center border shrink-0 ${
                    lastOutcome.winner === 'a'
                      ? 'bg-[#34A87F]/18 border-[#34A87F]/45 text-[#52D9A2]'
                      : lastOutcome.winner === 'b'
                      ? 'bg-[#D95353]/18 border-[#D95353]/45 text-[#F28B82]'
                      : 'bg-[#E5A93B]/18 border-[#E5A93B]/45 text-[#F0BC5A]'
                  }`}
                >
                  {lastOutcome.winner === 'a' ? <Trophy size={20} /> : <Swords size={20} />}
                </div>
                <div>
                  <div className="text-xs text-[#C4A86B] font-medium mb-0.5">Turn {turn} Clash Complete</div>
                  <h2
                    className={`font-display text-2xl sm:text-3xl font-semibold leading-tight ${
                      lastOutcome.winner === 'a'
                        ? 'text-[#52D9A2]'
                        : lastOutcome.winner === 'b'
                        ? 'text-[#F28B82]'
                        : 'text-[#F0BC5A]'
                    }`}
                  >
                    {lastOutcome.winner === 'a'
                      ? mode === 'versus'
                        ? 'Player 1 Wins'
                        : 'Victory'
                      : lastOutcome.winner === 'b'
                      ? mode === 'versus'
                        ? 'Player 2 Wins'
                        : 'Defeat'
                      : 'Draw'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#C5CAD4] mt-1">{lastOutcome.summaryLine}</p>
                </div>
              </div>

              {lastOutcome.winner === 'a' && (
                <div className="flex justify-center">
                  <VictoryStampBanner
                    stampId={equippedCosmetics?.victoryStamp}
                    size="sm"
                    animateKey={`bc_rd_${turn}`}
                    labelOverride={mode === 'versus' ? 'PLAYER 1 VICTORY' : undefined}
                  />
                </div>
              )}

              {lastOutcome.loserName && (
                <div className="bg-[#231519]/90 border border-[#D95353]/35 rounded-xl p-3 text-xs font-mono tabular-nums flex items-center justify-between">
                  <span className="text-[#ECE8DF]">{lastOutcome.loserName} Damage</span>
                  <span className="text-[#FF9E9E] font-semibold">
                    {healthRule === 'hp'
                      ? `-${lastOutcome.damageApplied} HP (${Math.max(lastOutcome.survivingA, lastOutcome.survivingB)} surviving)`
                      : '-1 Heart'}
                  </span>
                </div>
              )}

              {lastOutcome.healApplied > 0 && (
                <div className="bg-[#112A24]/90 border border-[#36D399]/35 rounded-xl p-3 text-xs font-mono tabular-nums flex items-center justify-between">
                  <span className="text-[#E8FFF5]">NPC Victory Recovery</span>
                  <span className="text-[#52E5B0] font-semibold">+{lastOutcome.healApplied} HP</span>
                </div>
              )}

              {battleFrames.length > 0 && (
                <div className="rounded-xl bg-[#0D111C]/85 border border-white/10 p-3 space-y-1.5 text-left">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#F5C758]">
                    Bridge Clash Recap
                  </div>
                  {battleFrames.slice(-3).map((bf, i) => (
                    <div key={i} className="text-[11px] text-[#C5CEE3] leading-snug flex items-start gap-1.5">
                      <span className="text-[#E7B04B] shrink-0">•</span>
                      <span>{bf.message}</span>
                    </div>
                  ))}
                  {lastOutcome.winner !== 'a' && (
                    <div className="pt-1.5 mt-1 border-t border-white/8 text-[11px] text-[#9ED0FF] leading-snug">
                      Tip: Anchor your highest-HP tank in the rightmost Lead Slot and equip Garlic or Melon shields to absorb the opening clash.
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="shrink-0 pt-2 border-t border-white/10 flex gap-2.5">
              <button
                onClick={() => {
                  sfx.click();
                  setFrameIdx(0);
                  setBattlePaused(false);
                  setPhase('BATTLE');
                }}
                className="py-2.5 px-4 rounded-xl bg-[#1D2542] hover:bg-[#263156] border border-white/15 text-[#F4F2ED] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                Replay
              </button>
              <button
                onClick={applyResultAndContinue}
                className="flex-1 py-2.5 rounded-xl retro-cta font-semibold text-sm cursor-pointer"
              >
                Continue to Turn {turn + 1}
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
                  animateKey={`bc_end_${turn}`}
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
                  roundsSurvived={turn}
                  damageDealt={matchRewardsState.damageDealt}
                />
              )}
            </div>
            <div className="shrink-0 pt-2.5 border-t border-white/10 grid grid-cols-2 gap-2.5">
              <button
                onClick={() => startNewRun(mode, pack, difficulty)}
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
          aria-label="Restart Banner Clash"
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
                Restart Banner Clash?
              </h2>
              <p className="text-sm text-[#94A1BE] mt-1.5">
                Start fresh immediately with the current preset, or return to setup to pick a new pack, mode, or difficulty.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                onClick={() => startNewRun(mode, pack, difficulty)}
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
          defaultGame="banner-clash"
          exportSquadCode={encodeBannerClashSquad(activePlayer.team)}
          onImportSquadCode={(code) => {
            const parsed = decodeBannerClashSquad(code);
            if (!parsed) {
              return { ok: false, message: 'Invalid Banner Clash code (must start with BC1:).' };
            }
            setImportedOpponent(parsed);
            return { ok: true, message: 'Friend squad loaded! Hit Start Battle to clash.' };
          }}
          onClose={() => setShowCoopModal(false)}
        />
      )}

      <QuickPlayGuide
        game="banner-clash"
        forceOpen={showQuickGuide}
        onClose={() => setShowQuickGuide(false)}
      />
    </div>
  );
};
