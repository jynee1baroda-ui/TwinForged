import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  FastForward,
  Flame,
  Hammer,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  Trophy,
  Undo2,
  X,
} from 'lucide-react';
import { BattleArmoryPanel, PostMatchBreakdown } from '../../components/AutobattlerPanels';
import { BattleRecapCard } from '../../components/BattleRecapCard';
import { ItemTooltip } from '../../components/ItemTooltip';
import { QuickPlayGuide } from '../../components/QuickPlayGuide';
import { ItemIcon, UnitEmblem } from '../../components/UnitArt';
import { CrownHexLoadoutTooltip } from '../../components/UnitEquipmentTooltip';
import { BoardThemeBackdrop } from '../../components/BoardThemeBackdrop';
import { CosmeticPaletteButton } from '../../components/CosmeticSwitcherModal';
import { ChampionPedestal, VictoryStampBanner } from '../../components/VictoryStampBanner';
import { usePlayer } from '../../context/PlayerContext';
import { ASSETS } from '../../lib/assets';
import { sfx } from '../../lib/audio';
import { getBoardTheme } from '../../lib/cosmetics';
import { getArmoryItemCount } from '../../lib/autobattlerQol';
import { recordRelicBlitzProgress, saveMatchRecord } from '../../lib/storage';
import { initCombat, stepCombat } from '../crownHex/combat';
import {
  BOARD_SIZE,
  CHAMP_BY_ID,
  COMPONENT_ITEMS,
  CRAFTED_ITEMS,
  ITEMS,
  RELIC_ITEMS,
  computeAuthoritativeUnitStats,
  findRecipeResult,
  getActiveTraitCounts,
} from '../crownHex/data';
import { CombatSnapshot, ItemId, OwnedUnit } from '../crownHex/types';

interface RelicBlitzGameProps {
  onBackToLobby: () => void;
  onlineDuelChallenge?: { roomCode: string; opponentName: string } | null;
}

type BlitzPhase = 'SETUP' | 'DRAFT' | 'COMBAT' | 'WAVE_RESULT' | 'FINISH';

interface DraftOffer {
  id: string;
  kind: 'bundle' | 'forged' | 'relic' | 'star_up';
  title: string;
  subtitle: string;
  items: ItemId[];
  unitUid?: string;
  accent: string;
}

const TOTAL_WAVES = 5;
const WAVE_TITLES = [
  'Wave 1 · Iron Gatekeepers',
  'Wave 2 · Ember Raiders',
  'Wave 3 · Warden Vanguard',
  'Wave 4 · Obsidian Arcanists',
  'Wave 5 · Crucible Sovereign',
];

function randomChoice<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function makeStarterSquad(): OwnedUnit[] {
  return [
    {
      uid: 'rb_tank',
      defId: 'iron_guard',
      star: 1,
      items: ['mail'],
      boardPos: { row: 3, col: 2 },
      benchSlot: null,
    },
    {
      uid: 'rb_carry',
      defId: 'oak_archer',
      star: 1,
      items: ['blade'],
      boardPos: { row: 5, col: 1 },
      benchSlot: null,
    },
    {
      uid: 'rb_mage',
      defId: 'ember_initiate',
      star: 1,
      items: [],
      boardPos: { row: 5, col: 4 },
      benchSlot: null,
    },
  ];
}

function makeEnemyWave(wave: number): OwnedUnit[] {
  if (wave === 1) {
    return [
      { uid: 'e1_a', defId: 'creep_goblin', star: 1, items: [], boardPos: { row: 2, col: 2 }, benchSlot: null },
      { uid: 'e1_b', defId: 'creep_goblin', star: 1, items: ['blade'], boardPos: { row: 2, col: 3 }, benchSlot: null },
    ];
  }
  if (wave === 2) {
    return [
      { uid: 'e2_a', defId: 'stone_bruiser', star: 1, items: ['mail'], boardPos: { row: 2, col: 2 }, benchSlot: null },
      { uid: 'e2_b', defId: 'oak_archer', star: 1, items: ['bow'], boardPos: { row: 0, col: 4 }, benchSlot: null },
      { uid: 'e2_c', defId: 'alley_blade', star: 1, items: [], boardPos: { row: 2, col: 4 }, benchSlot: null },
    ];
  }
  if (wave === 3) {
    return [
      { uid: 'e3_a', defId: 'bastion_paladin', star: 1, items: ['mail'], boardPos: { row: 2, col: 2 }, benchSlot: null },
      { uid: 'e3_b', defId: 'frost_mage', star: 1, items: ['rod'], boardPos: { row: 0, col: 1 }, benchSlot: null },
      { uid: 'e3_c', defId: 'gale_marksman', star: 1, items: ['bow'], boardPos: { row: 0, col: 4 }, benchSlot: null },
    ];
  }
  if (wave === 4) {
    return [
      { uid: 'e4_a', defId: 'timber_colossus', star: 2, items: ['aegis'], boardPos: { row: 2, col: 2 }, benchSlot: null },
      { uid: 'e4_b', defId: 'storm_caller', star: 1, items: ['rabadon'], boardPos: { row: 0, col: 3 }, benchSlot: null },
      { uid: 'e4_c', defId: 'night_reaper', star: 1, items: ['lifedrinker'], boardPos: { row: 2, col: 4 }, benchSlot: null },
    ];
  }
  if (wave === 5) {
    return [
      { uid: 'e5_a', defId: 'creep_sovereign', star: 2, items: ['titan_plate', 'starlight_lance'], boardPos: { row: 2, col: 2 }, benchSlot: null },
      { uid: 'e5_b', defId: 'citadel_warden', star: 1, items: ['aegis'], boardPos: { row: 2, col: 3 }, benchSlot: null },
      { uid: 'e5_c', defId: 'void_arcanist', star: 1, items: ['rabadon'], boardPos: { row: 0, col: 1 }, benchSlot: null },
      { uid: 'e5_d', defId: 'sky_valkyrie', star: 2, items: ['zephyr_edge'], boardPos: { row: 0, col: 4 }, benchSlot: null },
    ];
  }
  // Endless Boss Rush scaling for Wave 6+
  const extra = wave - TOTAL_WAVES;
  const bossStar = Math.min(5, 2 + Math.floor((extra + 1) / 2)) as 1 | 2 | 3 | 4 | 5;
  const guardStar = Math.min(4, 1 + Math.floor((extra + 1) / 2)) as 1 | 2 | 3 | 4 | 5;
  const pool = ['citadel_warden', 'void_arcanist', 'sky_valkyrie', 'timber_colossus', 'storm_caller', 'night_reaper'] as const;
  const gearPool = ['titan_plate', 'starlight_lance', 'aegis', 'rabadon', 'zephyr_edge', 'sunblade', 'stormbow', 'spell_surge'] as const;
  const result: OwnedUnit[] = [
    {
      uid: `ex_${wave}_boss`,
      defId: 'creep_sovereign',
      star: bossStar,
      items: [gearPool[wave % gearPool.length], gearPool[(wave + 2) % gearPool.length]],
      boardPos: { row: 2, col: 2 },
      benchSlot: null,
    },
    {
      uid: `ex_${wave}_g1`,
      defId: pool[wave % pool.length],
      star: guardStar,
      items: [gearPool[(wave + 1) % gearPool.length]],
      boardPos: { row: 2, col: 3 },
      benchSlot: null,
    },
    {
      uid: `ex_${wave}_g2`,
      defId: pool[(wave + 2) % pool.length],
      star: guardStar,
      items: [gearPool[(wave + 3) % gearPool.length]],
      boardPos: { row: 0, col: 1 },
      benchSlot: null,
    },
    {
      uid: `ex_${wave}_g3`,
      defId: pool[(wave + 4) % pool.length],
      star: guardStar,
      items: extra >= 2 ? [gearPool[(wave + 4) % gearPool.length], gearPool[(wave + 5) % gearPool.length]] : [gearPool[(wave + 4) % gearPool.length]],
      boardPos: { row: 0, col: 4 },
      benchSlot: null,
    },
  ];
  if (extra >= 3) {
    result.push({
      uid: `ex_${wave}_g4`,
      defId: pool[(wave + 5) % pool.length],
      star: guardStar,
      items: [gearPool[(wave + 6) % gearPool.length]],
      boardPos: { row: 1, col: 3 },
      benchSlot: null,
    });
  }
  return result;
}

function generateDraftOffers(wave: number, squad: OwnedUnit[]): DraftOffer[] {
  const c1 = randomChoice(COMPONENT_ITEMS);
  const c2 = randomChoice(COMPONENT_ITEMS);
  const forged = randomChoice(CRAFTED_ITEMS);
  const relic = randomChoice(RELIC_ITEMS);
  const upgradeTarget = squad.find((u) => u.star < 3) ?? squad[0];
  const upgradeDef = CHAMP_BY_ID[upgradeTarget.defId];

  const offers: DraftOffer[] = [
    {
      id: `bundle_${wave}_${c1}_${c2}`,
      kind: 'bundle',
      title: 'Twin Components',
      subtitle: `${ITEMS[c1].name} + ${ITEMS[c2].name} (fuse on Anvil!)`,
      items: [c1, c2],
      accent: '#36D399',
    },
    wave >= 3 && wave % 3 === 0
      ? {
          id: `relic_guaranteed_${wave}_${relic}`,
          kind: 'relic',
          title: `★ ${ITEMS[relic].name}`,
          subtitle: `Guaranteed Vault Relic (Every 3 Waves) · ${ITEMS[relic].shortText}`,
          items: [relic],
          accent: '#7CE8FF',
        }
      : wave >= 3
      ? {
          id: `relic_${wave}_${relic}`,
          kind: 'relic',
          title: ITEMS[relic].name,
          subtitle: `Vault Relic · ${ITEMS[relic].shortText}`,
          items: [relic],
          accent: '#7CE8FF',
        }
      : {
          id: `forged_${wave}_${forged}`,
          kind: 'forged',
          title: ITEMS[forged].name,
          subtitle: `Forged Weapon · ${ITEMS[forged].shortText}`,
          items: [forged],
          accent: '#F5B742',
        },
    {
      id: `star_${wave}_${upgradeTarget.uid}`,
      kind: 'star_up',
      title: `Promote ${upgradeDef?.name ?? 'Hero'}`,
      subtitle: `Upgrade to ★${Math.min(3, upgradeTarget.star + 1)} + bonus ${ITEMS[c1].name}`,
      items: [c1],
      unitUid: upgradeTarget.uid,
      accent: '#A882F5',
    },
  ];
  return offers;
}

interface RbUndoEntry {
  squad: OwnedUnit[];
  anvil: ItemId[];
  fusesDone: number;
  armoryUsed?: ItemId;
}

export const RelicBlitzGame: React.FC<RelicBlitzGameProps> = ({
  onBackToLobby,
  onlineDuelChallenge = null,
}) => {
  const { preferences, recordMatchOutcome, consumeArmoryItem, refundArmoryItem, grantBonusShards, syncAchievements } = usePlayer();
  const equippedCosmetics = preferences.qol.equippedCosmetics;
  const boardTheme = getBoardTheme(equippedCosmetics?.boardTheme);
  const [phase, setPhase] = useState<BlitzPhase>('SETUP');
  const [wave, setWave] = useState(1);
  const [endless, setEndless] = useState(false);

  useEffect(() => {
    if (phase === 'COMBAT') {
      sfx.setMusicScene(wave >= 5 ? 'boss' : 'combat');
    } else if (phase === 'DRAFT' || phase === 'WAVE_RESULT') {
      sfx.setMusicScene('prep');
    } else {
      sfx.setMusicScene('hearth');
    }
  }, [phase, wave]);

  useEffect(() => () => {
    sfx.setMusicScene('hearth');
  }, []);
  const [lives, setLives] = useState(3);
  const [squad, setSquad] = useState<OwnedUnit[]>(() => makeStarterSquad());
  const [anvil, setAnvil] = useState<ItemId[]>(['blade', 'mail']);
  const [anvilTab, setAnvilTab] = useState<'anvil' | 'armory'>('anvil');
  const [selectedAnvilIdx, setSelectedAnvilIdx] = useState<number | null>(null);
  const [selectedHeroUid, setSelectedHeroUid] = useState<string | null>('rb_tank');
  const [offers, setOffers] = useState<DraftOffer[]>([]);
  const [draftedThisWave, setDraftedThisWave] = useState(false);
  const [undoStack, setUndoStack] = useState<RbUndoEntry[]>([]);
  const [matchStats, setMatchStats] = useState<{
    xp: number;
    shards: number;
    damageDealt: number;
  } | null>(null);

  const [combatSnap, setCombatSnap] = useState<CombatSnapshot | null>(null);
  const [combatPaused, setCombatPaused] = useState(false);
  const [combatSpeed, setCombatSpeed] = useState<0.5 | 1 | 1.5 | 2>(
    preferences.combatSpeed >= 1.5 ? 1.5 : 1
  );
  const [lastOutcome, setLastOutcome] = useState<'win' | 'loss' | 'draw' | null>(null);
  const [rewardBanner, setRewardBanner] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showQuickGuide, setShowQuickGuide] = useState(false);
  const [fusesDone, setFusesDone] = useState(0);
  const totalDamageRef = useRef(0);
  const rewardRecordedRef = useRef(false);
  const transmuteSeqRef = useRef(0);

  const enemyWave = useMemo(() => makeEnemyWave(wave), [wave]);
  const traitsA = useMemo(() => getActiveTraitCounts(squad), [squad]);
  const traitsB = useMemo(() => getActiveTraitCounts(enemyWave), [enemyWave]);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  const pushUndo = useCallback(
    (armoryUsed?: ItemId) => {
      setUndoStack((prev) => [
        {
          squad: squad.map((u) => ({ ...u, items: [...u.items] })),
          anvil: [...anvil],
          fusesDone,
          armoryUsed,
        },
        ...prev,
      ].slice(0, 12));
    },
    [squad, anvil, fusesDone]
  );

  const undoLastAction = () => {
    if (phase !== 'DRAFT' || undoStack.length === 0) return;
    const [top, ...rest] = undoStack;
    sfx.click();
    setSquad(top.squad);
    setAnvil(top.anvil);
    setFusesDone(top.fusesDone);
    if (top.armoryUsed) {
      refundArmoryItem(top.armoryUsed);
      flash(`Undid & returned ${ITEMS[top.armoryUsed]?.name ?? 'item'} to Forge Armory.`);
    } else {
      flash('Undid last Anvil action.');
    }
    setUndoStack(rest);
    setSelectedAnvilIdx(null);
  };

  const pullArmoryToAnvil = (itemId: ItemId) => {
    if (phase !== 'DRAFT') return;
    if (!consumeArmoryItem(itemId)) {
      sfx.error();
      flash('Item unavailable in Vault Armory.');
      return;
    }
    pushUndo(itemId);
    sfx.buy();
    setAnvil((prev) => [itemId, ...prev]);
    setAnvilTab('anvil');
    setSelectedAnvilIdx(0);
    flash(`Pulled ${ITEMS[itemId]?.name ?? itemId} onto Live Anvil — click a hero to equip!`);
  };

  const startNewRun = useCallback(() => {
    sfx.click();
    const initialSquad = makeStarterSquad();
    setWave(1);
    setEndless(false);
    setLives(3);
    setSquad(initialSquad);
    setAnvil(['blade', 'mail']);
    setAnvilTab('anvil');
    setSelectedAnvilIdx(null);
    setSelectedHeroUid(initialSquad[0].uid);
    setOffers(generateDraftOffers(1, initialSquad));
    setDraftedThisWave(false);
    setUndoStack([]);
    setMatchStats(null);
    setCombatSnap(null);
    setLastOutcome(null);
    setRewardBanner(null);
    setFusesDone(0);
    totalDamageRef.current = 0;
    rewardRecordedRef.current = false;
    setPhase('DRAFT');
    flash(
      onlineDuelChallenge
        ? `Online Forge Duel vs ${onlineDuelChallenge.opponentName} (${onlineDuelChallenge.roomCode})!`
        : 'Click two base components on the Anvil to fuse them live!'
    );
  }, [flash, onlineDuelChallenge]);

  useEffect(() => {
    if (onlineDuelChallenge) {
      startNewRun();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enterEndlessMode = () => {
    sfx.readyPing();
    setEndless(true);
    const nextW = wave + 1;
    setWave(nextW);
    setOffers(generateDraftOffers(nextW, squad));
    setDraftedThisWave(false);
    setCombatSnap(null);
    setLastOutcome(null);
    setPhase('DRAFT');
    flash(`Boss Rush Endless Wave ${nextW}! Guaranteed Vault Relic every 3rd wave.`);
  };

  // Pick one of 3 Forge Draft offers
  const pickOffer = (offer: DraftOffer) => {
    if (draftedThisWave) return;
    sfx.buy();
    if (offer.kind === 'star_up' && offer.unitUid) {
      setSquad((prev) =>
        prev.map((u) =>
          u.uid === offer.unitUid ? { ...u, star: Math.min(3, u.star + 1) as 1 | 2 | 3 } : u
        )
      );
      flash(`Promoted ${offer.title.replace('Promote ', '')} & added ${ITEMS[offer.items[0]].name}!`);
    } else {
      flash(`Drafted ${offer.title}!`);
    }
    setAnvil((prev) => [...prev, ...offer.items]);
    setDraftedThisWave(true);
  };

  // Clicking anvil slot: either select, fuse two components live, or equip onto selected hero
  const handleAnvilClick = (idx: number) => {
    const clickedId = anvil[idx];
    if (!clickedId) return;

    // If another slot is already selected:
    // 1) 2 Base Components -> Forged Weapon
    // 2) 2 non-Relic Forged Weapons -> Mythic Vault Relic!
    if (selectedAnvilIdx !== null && selectedAnvilIdx !== idx) {
      const firstId = anvil[selectedAnvilIdx];
      if (firstId && ITEMS[firstId]?.isComponent && ITEMS[clickedId]?.isComponent) {
        const result = findRecipeResult(firstId, clickedId);
        if (result) {
          pushUndo();
          sfx.merge();
          setAnvil((prev) => {
            const next = prev.filter((_, i) => i !== idx && i !== selectedAnvilIdx);
            next.push(result);
            return next;
          });
          setFusesDone((n) => n + 1);
          setSelectedAnvilIdx(null);
          flash(`Forged ${ITEMS[result].name} (${ITEMS[firstId].name} + ${ITEMS[clickedId].name})!`);
          return;
        }
      } else if (
        firstId &&
        !ITEMS[firstId]?.isComponent &&
        !ITEMS[clickedId]?.isComponent &&
        !RELIC_ITEMS.includes(firstId) &&
        !RELIC_ITEMS.includes(clickedId)
      ) {
        const relicPool = RELIC_ITEMS.length > 0 ? RELIC_ITEMS : (['starlight_lance'] as ItemId[]);
        const seq = transmuteSeqRef.current++;
        const forgedRelic = relicPool[(wave * 3 + seq) % relicPool.length];
        pushUndo();
        sfx.relic();
        setAnvil((prev) => {
          const next = prev.filter((_, i) => i !== idx && i !== selectedAnvilIdx);
          next.unshift(forgedRelic);
          return next;
        });
        setFusesDone((n) => n + 1);
        setSelectedAnvilIdx(0);
        flash(`Transmuted into Mythic Relic: ${ITEMS[forgedRelic].name}! Click any hero to equip.`);
        return;
      }
    }

    sfx.click();
    setSelectedAnvilIdx(selectedAnvilIdx === idx ? null : idx);
  };

  // Equip selected anvil item onto a squad hero (with auto-forge!)
  const equipOnHero = (heroUid: string) => {
    if (selectedAnvilIdx === null) {
      sfx.click();
      setSelectedHeroUid(heroUid);
      return;
    }
    const itemId = anvil[selectedAnvilIdx];
    const hero = squad.find((u) => u.uid === heroUid);
    if (!itemId || !hero) return;

    const nextItems = [...hero.items];
    let forgedName: string | null = null;

    if (ITEMS[itemId].isComponent) {
      const compIdx = nextItems.findIndex((it) => ITEMS[it].isComponent);
      if (compIdx !== -1) {
        const fused = findRecipeResult(nextItems[compIdx], itemId);
        if (fused) {
          nextItems[compIdx] = fused;
          forgedName = ITEMS[fused].name;
          setFusesDone((n) => n + 1);
        } else if (nextItems.length < 4) {
          nextItems.push(itemId);
        } else {
          sfx.error();
          flash('Hero holds 4 full items.');
          return;
        }
      } else if (nextItems.length < 4) {
        nextItems.push(itemId);
      } else {
        sfx.error();
        flash('Hero holds 4 full items.');
        return;
      }
    } else {
      if (nextItems.length >= 4) {
        sfx.error();
        flash('Hero holds 4 full items.');
        return;
      }
      nextItems.push(itemId);
    }

    pushUndo();
    setAnvil((prev) => prev.filter((_, i) => i !== selectedAnvilIdx));
    setSquad((prev) => prev.map((u) => (u.uid === heroUid ? { ...u, items: nextItems } : u)));
    setSelectedHeroUid(heroUid);
    setSelectedAnvilIdx(null);
    if (forgedName) {
      sfx.merge();
      flash(`Auto-forged ${forgedName} on ${CHAMP_BY_ID[hero.defId]?.name}!`);
    } else if (RELIC_ITEMS.includes(itemId)) {
      sfx.relic();
      flash(`Equipped Relic ${ITEMS[itemId].name} on ${CHAMP_BY_ID[hero.defId]?.name}!`);
    } else {
      sfx.buy();
      flash(`Equipped ${ITEMS[itemId].name} on ${CHAMP_BY_ID[hero.defId]?.name}.`);
    }
  };

  // Unequip an item from a hero back onto the Live Anvil
  const unequipFromHero = (heroUid: string, itemIdx: number) => {
    if (phase !== 'DRAFT') return;
    const hero = squad.find((u) => u.uid === heroUid);
    const removed = hero?.items[itemIdx];
    if (!hero || !removed) return;
    pushUndo();
    sfx.click();
    setSquad((prev) =>
      prev.map((u) =>
        u.uid === heroUid ? { ...u, items: u.items.filter((_, idx) => idx !== itemIdx) } : u
      )
    );
    setAnvil((prev) => [removed, ...prev]);
    setAnvilTab('anvil');
    setSelectedAnvilIdx(0);
    flash(`Returned ${ITEMS[removed]?.name ?? removed} to Live Anvil.`);
  };

  // Reposition or swap selected hero on ally half (Rows 4–6 / index rows 3–5)
  const moveHeroToTile = (row: number, col: number) => {
    if (phase !== 'DRAFT' || row < 3 || !selectedHeroUid) return;
    const hero = squad.find((u) => u.uid === selectedHeroUid);
    if (!hero?.boardPos) return;
    if (hero.boardPos.row === row && hero.boardPos.col === col) return;
    const occupant = squad.find((u) => u.boardPos?.row === row && u.boardPos?.col === col);
    pushUndo();
    sfx.click();
    setSquad((prev) =>
      prev.map((u) => {
        if (u.uid === hero.uid) return { ...u, boardPos: { row, col } };
        if (occupant && u.uid === occupant.uid) return { ...u, boardPos: hero.boardPos };
        return u;
      })
    );
  };

  // Start automated combat
  const startBattle = () => {
    sfx.click();
    setSelectedAnvilIdx(null);
    setUndoStack([]);
    const snap = initCombat(squad, enemyWave, [], [], false);
    setCombatSnap(snap);
    setCombatPaused(false);
    setPhase('COMBAT');
  };

  // Combat loop
  useEffect(() => {
    if (phase !== 'COMBAT' || combatPaused || !combatSnap || combatSnap.winner !== null) return;
    const tickMs = 90;
    const dt = (tickMs / 1000) * combatSpeed;
    const id = window.setInterval(() => {
      setCombatSnap((prev) => {
        if (!prev || prev.winner !== null) return prev;
        return stepCombat(prev, dt, traitsA, traitsB).snapshot;
      });
    }, tickMs);
    return () => window.clearInterval(id);
  }, [phase, combatPaused, combatSnap, combatSpeed, traitsA, traitsB]);

  // Handle combat finish
  useEffect(() => {
    if (phase !== 'COMBAT' || !combatSnap || combatSnap.winner === null) return;
    const win = combatSnap.winner === 'a';
    const draw = combatSnap.winner === 'draw';
    setLastOutcome(win ? 'win' : draw ? 'draw' : 'loss');
    const squadSummary = squad.map((u) => ({
      name: CHAMP_BY_ID[u.defId]?.name ?? u.defId,
      unitId: u.defId,
      levelOrStar: u.star,
      tier: CHAMP_BY_ID[u.defId]?.cost ?? 1,
    }));
    const damageDealtTotal = combatSnap.units
      .filter((u) => u.team === 'a')
      .reduce((acc, u) => acc + u.damageDealt, 0);
    totalDamageRef.current += damageDealtTotal;

    if (win) {
      sfx.roundWin();
      recordRelicBlitzProgress(wave, !endless && wave === TOTAL_WAVES, false);
      if (!endless && wave >= TOTAL_WAVES) {
        if (!rewardRecordedRef.current) {
          rewardRecordedRef.current = true;
          const rec = {
            game: 'crown-hex' as const,
            mode: 'siege' as const,
            result: 'win' as const,
            roundReached: TOTAL_WAVES,
            remainingHp: lives * 33,
            damageDealtTotal: totalDamageRef.current,
            squadSummary,
            winnerLabel: 'Relic Blitz Cleared',
          };
          saveMatchRecord(rec);
          recordRelicBlitzProgress(TOTAL_WAVES, false, true);
          const res = recordMatchOutcome(
            rec,
            squad.map((u) => u.defId),
            [...anvil, ...squad.flatMap((u) => u.items)]
          );
          setMatchStats({ xp: res.xp, shards: res.shards, damageDealt: totalDamageRef.current });
          setRewardBanner(`+${res.xp} XP · +${res.shards} Shards${res.leveledUp ? ` · Level ${res.newLevel}!` : ''}`);
        }
        setPhase('WAVE_RESULT');
      } else {
        if (endless && wave >= 8) {
          syncAchievements();
        }
        setPhase('WAVE_RESULT');
      }
    } else {
      sfx.roundLose();
      const nextLives = Math.max(0, lives - 1);
      setLives(nextLives);
      if (nextLives <= 0) {
        if (!rewardRecordedRef.current) {
          rewardRecordedRef.current = true;
          const rec = {
            game: 'crown-hex' as const,
            mode: 'siege' as const,
            result: 'loss' as const,
            roundReached: wave,
            remainingHp: 0,
            damageDealtTotal: totalDamageRef.current,
            squadSummary,
            winnerLabel: `Relic Blitz · Wave ${wave}`,
          };
          saveMatchRecord(rec);
          recordRelicBlitzProgress(wave, false, true);
          const res = recordMatchOutcome(
            rec,
            squad.map((u) => u.defId),
            [...anvil, ...squad.flatMap((u) => u.items)]
          );
          setMatchStats({ xp: res.xp, shards: res.shards, damageDealt: totalDamageRef.current });
          setRewardBanner(`+${res.xp} XP · +${res.shards} Shards`);
        } else if (endless && wave > TOTAL_WAVES) {
          const endlessWaves = wave - TOTAL_WAVES;
          const bonusShards = Math.min(120, endlessWaves * 18);
          recordRelicBlitzProgress(wave, false, false);
          saveMatchRecord({
            game: 'crown-hex',
            mode: 'siege',
            result: 'win',
            roundReached: wave,
            remainingHp: 0,
            damageDealtTotal: totalDamageRef.current,
            squadSummary,
            winnerLabel: `Relic Blitz Endless W${wave}`,
          });
          grantBonusShards(bonusShards, `Endless Boss Rush W${wave}`);
          setMatchStats((prev) => ({
            xp: prev?.xp ?? 0,
            shards: (prev?.shards ?? 0) + bonusShards,
            damageDealt: totalDamageRef.current,
          }));
          setRewardBanner(`Endless Bonus: +${bonusShards} Shards · Best Wave ${wave}`);
        }
        setPhase('FINISH');
      } else {
        setPhase('WAVE_RESULT');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [combatSnap?.winner]);

  const advanceNextWave = () => {
    sfx.click();
    const nextW = lastOutcome === 'win' ? wave + 1 : wave;
    setWave(nextW);
    setOffers(generateDraftOffers(nextW, squad));
    setDraftedThisWave(false);
    setCombatSnap(null);
    setPhase('DRAFT');
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === preferences.motor.keybinds.pause && phase === 'COMBAT') {
        e.preventDefault();
        setCombatPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, preferences.motor.keybinds.pause]);

  const selectedCompId =
    selectedAnvilIdx !== null && anvil[selectedAnvilIdx] && ITEMS[anvil[selectedAnvilIdx]]?.isComponent
      ? anvil[selectedAnvilIdx]
      : null;

  return (
    <div
      className={`max-w-[1720px] w-full mx-auto px-2.5 sm:px-4 ${
        phase === 'SETUP'
          ? 'py-4 space-y-4'
          : 'py-1.5 space-y-2 lg:h-[calc(100dvh-3.6rem)] lg:overflow-hidden lg:flex lg:flex-col lg:space-y-0 lg:gap-2'
      }`}
    >
      {/* Compact Header Strip */}
      <div className="panel-surface rounded-xl px-3.5 py-2 shrink-0 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <button
            onClick={onBackToLobby}
            className="p-2 rounded-lg bg-[#141A2E] border border-white/12 hover:border-[#F5B742]/60 text-[#F2EEE4] cursor-pointer"
            aria-label="Back to lobby"
          >
            <ArrowLeft size={16} />
          </button>
          <img
            src={ASSETS.crestRelic}
            alt="Relic Blitz emblem"
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.style.opacity = '0';
            }}
            className="w-9 h-9 rounded-lg object-cover border border-[#F5B742]/45 shrink-0"
          />
          <div>
            <h1 className="font-display text-xl font-bold text-[#F2EEE4] leading-none">
              Relic Blitz
            </h1>
            <div className="text-[11px] text-[#9BA8C7] mt-0.5">
              Fast 5-Wave Forge &amp; Draft Arena · {fusesDone} Forged
            </div>
          </div>
          {onlineDuelChallenge && (
            <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#17283D] border border-[#5BA4F5]/45 text-[10px] font-mono font-semibold text-[#9ED0FF] shrink-0">
              vs {onlineDuelChallenge.opponentName} · {onlineDuelChallenge.roomCode}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {phase !== 'SETUP' && (
            <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
              <span className="text-[#F5B742] font-bold">
                {endless ? `Endless Wave ${wave}` : `Wave ${wave}/${TOTAL_WAVES}`}
              </span>
              <span className="text-[#7CECC2]">Lives: {'♥'.repeat(lives)}{lives < 3 ? '·'.repeat(3 - lives) : ''}</span>
            </div>
          )}

          <CosmeticPaletteButton />
          <button
            onClick={() => {
              sfx.click();
              setShowQuickGuide(true);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-[#1C222D] hover:bg-[#252D3B] border border-[#E7B04B]/40 text-xs font-medium text-[#F2C76E] inline-flex items-center gap-1 cursor-pointer"
            title="Open Strategy Handbook (Forge Recipes & Traits)"
          >
            <HelpCircle size={13} />
            Handbook
          </button>

          {phase === 'DRAFT' && (
            <button
              onClick={startNewRun}
              className="px-2.5 py-1.5 rounded-lg bg-[#1C222D] hover:bg-[#252D3B] border border-white/12 text-xs font-medium text-[#F5F1E8] inline-flex items-center gap-1 cursor-pointer"
              title="Restart Relic Blitz Run"
            >
              <RotateCcw size={13} className="text-[#C7D0E4]" />
              <span className="hidden sm:inline">New</span>
            </button>
          )}

          {phase === 'COMBAT' && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCombatPaused((p) => !p)}
                className="p-1.5 rounded-lg bg-[#202736] border border-white/15 text-[#F2EEE4] cursor-pointer"
                aria-label={combatPaused ? 'Resume combat' : 'Pause combat'}
              >
                {combatPaused ? <Play size={14} /> : <Pause size={14} />}
              </button>
              <button
                onClick={() =>
                  setCombatSpeed((s) => (s === 0.5 ? 1 : s === 1 ? 1.5 : s === 1.5 ? 2 : 0.5))
                }
                className="px-2.5 py-1.5 rounded-lg bg-[#202736] border border-white/15 text-xs font-mono text-[#F2EEE4] inline-flex items-center gap-1 cursor-pointer"
              >
                <FastForward size={13} />
                {combatSpeed}×
              </button>
            </div>
          )}

          {phase === 'DRAFT' && (
            <button
              onClick={startBattle}
              className="px-4 py-1.5 rounded-lg retro-cta text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Swords size={14} />
              Fight Wave {wave}
            </button>
          )}
        </div>
      </div>

      {/* Floating Feedback Toast (zero layout shift) */}
      {toast && (
        <div
          role="status"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-4 py-2 rounded-lg bg-[#16312E]/95 border border-[#36D399]/60 text-xs font-medium text-[#9DF2D1] shadow-xl anim-toast-in whitespace-nowrap"
        >
          {toast}
        </div>
      )}

      {/* SETUP SCREEN */}
      {phase === 'SETUP' && (
        <section className="card-surface rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-2 items-stretch">
          <div className="relative min-h-[260px] lg:min-h-[380px]">
            <img
              src={ASSETS.forgeAnvilBanner}
              alt="Glowing blacksmith anvil fusing two runic weapon components"
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.opacity = '0';
              }}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D1120] via-[#0D1120]/30 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 space-y-1">
              <div className="text-xs font-semibold text-[#F5B742]">New Mode · Forge-Draft Gauntlet</div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F2EEE4]">
                Master the Anvil in 5 Fast Waves
              </h2>
            </div>
          </div>

          <div className="p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <p className="text-sm text-[#C5CEE3] leading-relaxed">
                Start with a balanced 3-champion squad and two Base Components ready to fuse. Every wave follows a simple 3-step loop:
              </p>

              <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#141A2E]/90 border border-[#7CE8FF]/30 space-y-1">
                  <div className="font-semibold text-[#7CE8FF]">1. Pick Wave Offer</div>
                  <p className="text-[#C5CEE3] leading-snug">Claim parts, forged gear, hero star-ups, or Vault Relics.</p>
                </div>
                <div className="p-3 rounded-xl bg-[#141A2E]/90 border border-[#F5B742]/30 space-y-1">
                  <div className="font-semibold text-[#F5B742]">2. Fuse on Anvil</div>
                  <p className="text-[#C5CEE3] leading-snug">2 Base = Weapon · 2 Weapons = Mythic Vault Relic!</p>
                </div>
                <div className="p-3 rounded-xl bg-[#141A2E]/90 border border-[#36D399]/30 space-y-1">
                  <div className="font-semibold text-[#36D399]">3. Equip &amp; Fight</div>
                  <p className="text-[#C5CEE3] leading-snug">Click gear then click a hero (or move Tanks to Row 4).</p>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-start gap-2.5 text-[#D2D8E4]">
                  <Sparkles size={16} className="text-[#7CE8FF] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#F2EEE4]">Adding Relics:</strong> Combine 2 Forged Weapons on your Anvil, draft Relics from Wave 3+, or pull free from your <strong className="text-[#52E5B0]">Vault Relics</strong> tab.
                  </span>
                </div>
                <div className="flex items-start gap-2.5 text-[#D2D8E4]">
                  <Trophy size={16} className="text-[#36D399] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#F2EEE4]">Account Rewards:</strong> XP, Shards, discoveries, and Endless Boss Rush waves save automatically.
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={startNewRun}
                className="w-full py-3 px-5 rounded-xl retro-cta text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Flame size={16} />
                Start Relic Blitz
              </button>
            </div>
          </div>
        </section>
      )}

      {/* MAIN ARENA (DRAFT & COMBAT) */}
      {(phase === 'DRAFT' || phase === 'COMBAT' || phase === 'WAVE_RESULT') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch lg:flex-1 lg:min-h-0 min-w-0">
          {/* LEFT: Forge Draft + Live Anvil Combiner */}
          <aside className="lg:col-span-4 lg:h-full lg:min-h-0 min-w-0 flex flex-col gap-2">
            {/* Wave Draft Offers */}
            {phase === 'DRAFT' && (
              <div className="panel-surface rounded-2xl p-3 space-y-2 shrink-0">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold text-[#F2EEE4]">
                    {draftedThisWave ? 'Draft Complete' : 'Choose 1 Forge Offer'}
                  </h2>
                  <span className="text-[11px] font-mono text-[#F5B742]">Wave {wave}</span>
                </div>

                {draftedThisWave ? (
                  <div className="text-xs text-[#9DF2D1] bg-[#16312E]/50 border border-[#36D399]/35 rounded-xl p-2.5">
                    Offer claimed! Fuse components on your Anvil below, equip gear onto your champions, then press <strong>Fight Wave {wave}</strong>.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {offers.map((of) => (
                      <button
                        key={of.id}
                        onClick={() => pickOffer(of)}
                        className="w-full p-2 rounded-xl bg-[#141A2E] hover:bg-[#1E2642] border border-white/12 hover:border-[#F5B742]/70 text-left transition-all cursor-pointer flex items-center gap-2.5"
                      >
                        <div
                          className="w-8 h-8 rounded-lg bg-[#0B0E1A] border flex items-center justify-center shrink-0"
                          style={{ borderColor: of.accent }}
                        >
                          <ItemIcon id={of.items[0]} size={18} color={ITEMS[of.items[0]]?.color ?? of.accent} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-[#F2EEE4] truncate">{of.title}</div>
                          <div className="text-[10px] text-[#9BA8C7] leading-snug truncate">{of.subtitle}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Live Anvil Tray / Persistent Vault Armory */}
            <div className="panel-surface rounded-2xl p-3 space-y-2 lg:flex-1 lg:min-h-0 flex flex-col">
              <div className="flex items-center justify-between gap-2 shrink-0">
                <div className="inline-flex rounded-lg p-0.5 bg-[#141821] border border-white/10">
                  <button
                    type="button"
                    onClick={() => setAnvilTab('anvil')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      anvilTab === 'anvil' ? 'bg-[#252D3F] text-[#F5B742]' : 'text-[#9BA8C7]'
                    }`}
                  >
                    <Hammer size={12} />
                    Anvil ({anvil.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnvilTab('armory')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      anvilTab === 'armory' ? 'bg-[#252D3F] text-[#52E5B0]' : 'text-[#9BA8C7]'
                    }`}
                  >
                    Vault Relics ({getArmoryItemCount(preferences.qol.armory)})
                  </button>
                </div>
                {phase === 'DRAFT' && (
                  <button
                    type="button"
                    onClick={undoLastAction}
                    disabled={undoStack.length === 0}
                    className="px-2 py-0.5 rounded bg-[#141A2E] hover:bg-[#1E2642] disabled:opacity-35 border border-white/12 text-[10px] text-[#D2D8E4] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Undo2 size={10} />
                    Undo
                  </button>
                )}
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5">
                {anvilTab === 'armory' ? (
                  <BattleArmoryPanel
                    game="relic-blitz"
                    canDeploy={phase === 'DRAFT'}
                    onSelectOrDeploy={pullArmoryToAnvil}
                  />
                ) : (
                  <>
                    <div className="text-[10px] text-[#C5CEE3] leading-snug">
                      {selectedAnvilIdx !== null
                        ? ITEMS[anvil[selectedAnvilIdx]]?.isComponent
                          ? 'Click a glowing pair to forge a Weapon, or click any hero to equip!'
                          : !RELIC_ITEMS.includes(anvil[selectedAnvilIdx])
                          ? 'Click a 2nd Forged Weapon to transmute a Mythic Relic, or click a hero to equip!'
                          : 'Vault Relic selected — click any hero (or Equip button below board)!'
                        : 'Click 2 parts = Weapon · Click 2 weapons = Mythic Vault Relic · Click 1 gear then hero to equip'}
                    </div>

                    {anvil.length === 0 ? (
                      <div className="text-xs text-[#7D8BA8] py-4 text-center border border-dashed border-white/12 rounded-xl">
                        Anvil empty — pick a wave offer above, check Vault Relics tab, or start Wave {wave}!
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {anvil.map((itemId, idx) => {
                          const it = ITEMS[itemId];
                          const isSel = selectedAnvilIdx === idx;
                          const selectedId = selectedAnvilIdx !== null ? anvil[selectedAnvilIdx] : null;
                          const canFuseComp =
                            selectedCompId !== null &&
                            selectedAnvilIdx !== idx &&
                            it?.isComponent &&
                            !!findRecipeResult(selectedCompId, itemId);
                          const canTransmuteRelic =
                            selectedId !== null &&
                            selectedAnvilIdx !== idx &&
                            !ITEMS[selectedId]?.isComponent &&
                            !RELIC_ITEMS.includes(selectedId) &&
                            !it?.isComponent &&
                            !RELIC_ITEMS.includes(itemId);
                          const canFuseWithSelected = canFuseComp || canTransmuteRelic;
                          const previewRes =
                            canFuseComp && selectedCompId
                              ? findRecipeResult(selectedCompId, itemId)
                              : null;

                          return (
                            <ItemTooltip
                              key={`${itemId}_${idx}`}
                              itemId={itemId}
                              contextLabel={
                                previewRes
                                  ? `Click to fuse into ${ITEMS[previewRes].name}!`
                                  : canTransmuteRelic
                                  ? 'Click to transmute 2 Weapons into a Vault Relic!'
                                  : it.isComponent
                                  ? 'Base Component · Fuse or Equip'
                                  : RELIC_ITEMS.includes(itemId)
                                  ? 'Mythic Vault Relic'
                                  : 'Forged Weapon · Fuse 2 into a Relic'
                              }
                            >
                              <button
                                onClick={() => handleAnvilClick(idx)}
                                className={`w-full p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                  isSel
                                    ? 'card-gilded'
                                    : canTransmuteRelic
                                    ? 'bg-[#17283D]/90 border-[#7CE8FF] hover:bg-[#1E3552]'
                                    : canFuseWithSelected
                                    ? 'bg-[#16312E]/85 border-[#36D399] hover:bg-[#1C3D39]'
                                    : 'bg-[#141A2E] border-white/12 hover:border-[#F5B742]/60'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <ItemIcon id={it.id} size={18} color={it.color} className="shrink-0" />
                                  <span className="text-xs font-semibold text-[#F2EEE4] truncate">
                                    {it.name}
                                  </span>
                                </div>
                                <div className="text-[10px] text-[#9BA8C7] mt-1 truncate">
                                  {previewRes
                                    ? `→ Fuse: ${ITEMS[previewRes].name}`
                                    : canTransmuteRelic
                                    ? '→ Forge Mythic Relic!'
                                    : it.shortText}
                                </div>
                              </button>
                            </ItemTooltip>
                          );
                        })}
                      </div>
                    )}

                    {/* Quick recipe hint for selected component */}
                    {selectedCompId && (
                      <div className="pt-2 border-t border-white/10 space-y-1 text-[10px] text-[#9BA8C7]">
                        <div className="text-[#F5B742] font-semibold">
                          {ITEMS[selectedCompId].name} recipes:
                        </div>
                        <div className="grid grid-cols-2 gap-1">
                          {COMPONENT_ITEMS.map((c) => {
                            const out = findRecipeResult(selectedCompId, c);
                            if (!out) return null;
                            return (
                              <div key={c} className="truncate">
                                + {ITEMS[c].name.split(' ')[0]} → <span className="text-[#F2EEE4]">{ITEMS[out].name}</span>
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

          {/* CENTER/RIGHT: Obsidian Forge Battle Arena */}
          <section className="lg:col-span-8 lg:h-full lg:min-h-0 min-w-0 flex flex-col gap-2">
            {/* 3-Step Draft Flow Strip */}
            {phase === 'DRAFT' && (
              <div className="panel-surface rounded-xl px-3 py-1.5 shrink-0 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-3">
                  <span className={draftedThisWave ? 'text-[#7CECC2] font-semibold' : 'text-[#F5C758] font-bold'}>
                    1. Pick Wave Offer {draftedThisWave ? '✓' : '←'}
                  </span>
                  <span className={anvil.length === 0 && draftedThisWave ? 'text-[#7CECC2] font-semibold' : draftedThisWave ? 'text-[#F5C758] font-bold' : 'text-[#9BA8C7]'}>
                    2. Fuse &amp; Equip Gear/Relics
                  </span>
                  <span className={draftedThisWave ? 'text-[#FFF4DC] font-semibold' : 'text-[#9BA8C7]'}>
                    3. Click Fight Wave {wave}
                  </span>
                </div>
                <span className="text-[10px] text-[#9BA8C7]">
                  Next guaranteed Relic draft: Wave {Math.max(3, Math.ceil(wave / 3) * 3)}
                </span>
              </div>
            )}

            <div className={`relative rounded-2xl overflow-hidden border border-[#F5B742]/28 p-2.5 sm:p-3 lg:flex-1 lg:min-h-0 flex flex-col gap-1.5 ${boardTheme.frameClass}`}>
              <BoardThemeBackdrop
                themeId={boardTheme.id}
                defaultBgUrl={ASSETS.relicBlitzArenaBg}
                defaultAlt="Warm obsidian forge arena floor"
                overlayClassName="bg-gradient-to-b from-[#101318]/62 via-[#101318]/32 to-[#101318]/72"
              />

              <div className="relative z-10 flex items-center justify-between text-xs shrink-0 px-1">
                <span className="font-bold text-[#F5B742]">
                  {WAVE_TITLES[wave - 1] ?? `Wave ${wave} · Endless Boss Rush`}
                </span>
                <span className="font-mono text-[#D2D8E4]">
                  {phase === 'COMBAT' && combatSnap
                    ? `${combatSnap.elapsed.toFixed(1)}s · ▲${combatSnap.survivingA} vs ▼${combatSnap.survivingB}`
                    : selectedAnvilIdx !== null
                    ? `Click any ally hero to equip ${ITEMS[anvil[selectedAnvilIdx]]?.name ?? 'item'}`
                    : 'Click a hero to inspect/unequip · Click empty green tile to move'}
                </span>
              </div>

              {/* 6x6 Crucible Grid */}
              <div className="relative z-10 w-full lg:flex-1 lg:min-h-0 flex items-center justify-center lg:[container-type:size]">
                <div className="relative grid grid-cols-6 grid-rows-6 gap-1 sm:gap-1.5 w-full max-w-[430px] aspect-square lg:max-w-none lg:w-[min(100cqw,100cqh)] lg:h-[min(100cqw,100cqh)] mx-auto">
                {Array.from({ length: BOARD_SIZE * BOARD_SIZE }).map((_, idx) => {
                  const row = Math.floor(idx / BOARD_SIZE);
                  const col = idx % BOARD_SIZE;
                  const isPlayerSide = row >= 3;

                  const combatUnit =
                    phase === 'COMBAT' && combatSnap
                      ? combatSnap.units.find((u) => u.alive && u.row === row && u.col === col) ?? null
                      : null;
                  const allyPrep =
                    phase !== 'COMBAT' && isPlayerSide
                      ? squad.find((u) => u.boardPos?.row === row && u.boardPos?.col === col) ?? null
                      : null;
                  const enemyPrep =
                    phase !== 'COMBAT' && !isPlayerSide
                      ? enemyWave.find((u) => u.boardPos?.row === row && u.boardPos?.col === col) ?? null
                      : null;

                  return (
                    <div
                      key={idx}
                      onClick={() => {
                        if (phase !== 'DRAFT' || !isPlayerSide) return;
                        if (allyPrep) {
                          equipOnHero(allyPrep.uid);
                        } else if (selectedAnvilIdx === null && selectedHeroUid) {
                          moveHeroToTile(row, col);
                        }
                      }}
                      className={`relative rounded-xl border flex items-center justify-center transition-all ${
                        isPlayerSide
                          ? allyPrep && selectedAnvilIdx !== null
                            ? 'bg-[#36D399]/22 border-[#36D399] cursor-pointer hover:bg-[#36D399]/32'
                            : allyPrep && selectedHeroUid === allyPrep.uid
                            ? 'bg-[#F5B742]/24 border-[#F5B742] cursor-pointer'
                            : allyPrep
                            ? `bg-[#121C32]/72 border-[#566C9E]/45 cursor-pointer hover:border-[#F5B742]/60 ${boardTheme.allyTileClass}`
                            : phase === 'DRAFT' && selectedAnvilIdx === null && selectedHeroUid
                            ? `bg-[#122629]/60 border-[#36D399]/25 hover:border-[#36D399]/70 cursor-pointer ${boardTheme.allyTileClass}`
                            : `bg-[#121C32]/72 border-[#566C9E]/30 ${boardTheme.allyTileClass}`
                          : 'bg-[#251520]/65 border-[#9E4554]/30'
                      }`}
                    >
                      {phase === 'DRAFT' && col === 0 && !allyPrep && !enemyPrep && (row === 3 || row === 5) && (
                        <span className="pointer-events-none absolute top-1 left-1.5 text-[8px] font-medium text-[#9BA8C7]/75">
                          {row === 3 ? 'Front' : 'Back'}
                        </span>
                      )}
                      {combatUnit && (
                        <CrownHexLoadoutTooltip
                          defId={combatUnit.defId}
                          star={combatUnit.star}
                          items={combatUnit.items}
                          teamLabel={combatUnit.team === 'a' ? 'Ally' : 'Enemy'}
                        >
                          <div className="w-full h-full p-0.5 flex flex-col items-center justify-between overflow-hidden">
                            <div className="w-full h-1.5 bg-[#0C0F14] rounded-full overflow-hidden">
                              <div
                                className="h-full"
                                style={{
                                  width: `${Math.max(0, (combatUnit.hp / combatUnit.maxHp) * 100)}%`,
                                  backgroundColor:
                                    combatUnit.team === 'a'
                                      ? 'var(--color-team-ally)'
                                      : 'var(--color-team-enemy)',
                                }}
                              />
                            </div>
                            <ChampionPedestal
                              sealId={equippedCosmetics?.pedestalSeal}
                              active={combatUnit.team === 'a'}
                            >
                              <UnitEmblem id={combatUnit.defId} accent={combatUnit.accent} size={26} />
                            </ChampionPedestal>
                            <div className="flex items-center justify-center gap-0.5 min-h-[18px]">
                              {combatUnit.items.map((it, i) => (
                                <span
                                  key={i}
                                  className="w-[18px] h-[18px] rounded-[5px] bg-[#0B0E1A]/95 border border-[#F5B742]/70 flex items-center justify-center"
                                >
                                  <ItemIcon id={it} size={12} color={ITEMS[it]?.color ?? '#F5B742'} />
                                </span>
                              ))}
                            </div>
                          </div>
                        </CrownHexLoadoutTooltip>
                      )}

                      {allyPrep && (
                        <CrownHexLoadoutTooltip
                          defId={allyPrep.defId}
                          star={allyPrep.star}
                          items={allyPrep.items}
                          teamLabel="Ally"
                        >
                          <div className="w-full h-full p-0.5 flex flex-col items-center justify-between overflow-hidden">
                            <span className="text-[9px] font-mono font-bold text-[#F5B742] leading-none">
                              {'★'.repeat(allyPrep.star)}
                            </span>
                            <ChampionPedestal sealId={equippedCosmetics?.pedestalSeal}>
                              <UnitEmblem
                                id={allyPrep.defId}
                                accent={CHAMP_BY_ID[allyPrep.defId]?.accent}
                                size={26}
                              />
                            </ChampionPedestal>
                            <div className="flex items-center justify-center gap-0.5 min-h-[18px]">
                              {allyPrep.items.map((it, i) => {
                                const isForged = !ITEMS[it]?.isComponent;
                                const isRelic = RELIC_ITEMS.includes(it);
                                return (
                                  <ItemTooltip
                                    key={i}
                                    itemId={it}
                                    contextLabel={isRelic ? 'Vault Relic' : isForged ? 'Forged Weapon' : 'Base Component'}
                                  >
                                    <span
                                      className={`w-[18px] h-[18px] rounded-[5px] bg-[#0B0E1A]/95 border flex items-center justify-center cursor-help ${
                                        isRelic
                                          ? 'border-[#7CE8FF]'
                                          : isForged
                                          ? 'border-[#F5B742]'
                                          : 'border-white/35'
                                      }`}
                                    >
                                      <ItemIcon id={it} size={12} color={ITEMS[it]?.color ?? '#F5B742'} />
                                    </span>
                                  </ItemTooltip>
                                );
                              })}
                            </div>
                          </div>
                        </CrownHexLoadoutTooltip>
                      )}

                      {enemyPrep && (
                        <CrownHexLoadoutTooltip
                          defId={enemyPrep.defId}
                          star={enemyPrep.star}
                          items={enemyPrep.items}
                          teamLabel="Enemy"
                        >
                          <div className="w-full h-full p-0.5 flex flex-col items-center justify-between overflow-hidden">
                            <span className="text-[9px] font-mono font-bold text-[#FF8A8A] leading-none">
                              ▼{'★'.repeat(enemyPrep.star)}
                            </span>
                            <UnitEmblem
                              id={enemyPrep.defId}
                              accent={CHAMP_BY_ID[enemyPrep.defId]?.accent ?? '#D95353'}
                              size={24}
                            />
                            <div className="flex items-center justify-center gap-0.5 min-h-[18px]">
                              {enemyPrep.items.map((it, i) => (
                                <ItemTooltip
                                  key={i}
                                  itemId={it}
                                  contextLabel={`Enemy ${CHAMP_BY_ID[enemyPrep.defId]?.name ?? 'Boss'}`}
                                >
                                  <span className="w-[18px] h-[18px] rounded-[5px] bg-[#1A0E14]/95 border border-[#F5B742]/70 flex items-center justify-center cursor-help">
                                    <ItemIcon id={it} size={12} color={ITEMS[it]?.color ?? '#F5B742'} />
                                  </span>
                                </ItemTooltip>
                              ))}
                            </div>
                          </div>
                        </CrownHexLoadoutTooltip>
                      )}
                    </div>
                  );
                })}
                </div>
              </div>
            </div>

            {/* Selected Hero Loadout & Quick-Equip / Unequip Bar during Draft */}
            {phase === 'DRAFT' && (() => {
              const selHero = squad.find((u) => u.uid === selectedHeroUid) ?? squad[0];
              if (!selHero) return null;
              const def = CHAMP_BY_ID[selHero.defId];
              const auth = computeAuthoritativeUnitStats(selHero.defId, selHero.star, selHero.items, traitsA, []);
              const selectedGearId = selectedAnvilIdx !== null ? anvil[selectedAnvilIdx] : null;
              return (
                <div className="panel-surface rounded-xl px-3 py-2 shrink-0 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UnitEmblem id={selHero.defId} accent={def?.accent} size={28} />
                    <div className="min-w-0">
                      <div className="font-semibold text-[#FFF4DC] flex items-center gap-1.5">
                        <span>{def?.name}</span>
                        <span className="font-mono text-[#F5C758] text-[10px]">{'★'.repeat(selHero.star)}</span>
                        <span className="text-[10px] font-mono text-[#9BA8C7] tabular-nums">
                          HP {auth.maxHp} · ATK {auth.ad}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1 mt-0.5">
                        {selHero.items.length === 0 ? (
                          <span className="text-[10px] text-[#9BA8C7]">No gear equipped yet (0/4)</span>
                        ) : (
                          selHero.items.map((itId, eqIdx) => (
                            <span
                              key={`${itId}_${eqIdx}`}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0B0E1A]/85 border border-white/15 text-[10px] text-[#ECE8DF]"
                            >
                              <ItemIcon id={itId} size={11} color={ITEMS[itId]?.color ?? '#F5B742'} />
                              <span>{ITEMS[itId]?.name}</span>
                              <button
                                type="button"
                                onClick={() => unequipFromHero(selHero.uid, eqIdx)}
                                title={`Unequip ${ITEMS[itId]?.name} back to Anvil`}
                                className="text-[#9BA8C7] hover:text-[#FFA8A4] cursor-pointer ml-0.5"
                              >
                                <X size={10} />
                              </button>
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                  {selectedGearId && selHero.items.length < 4 && (
                    <button
                      type="button"
                      onClick={() => equipOnHero(selHero.uid)}
                      className="px-3 py-1.5 rounded-lg bg-[#36D399]/18 hover:bg-[#36D399]/30 border border-[#36D399]/60 text-[11px] font-semibold text-[#7CECC2] cursor-pointer whitespace-nowrap"
                    >
                      Equip {ITEMS[selectedGearId]?.name} →
                    </button>
                  )}
                </div>
              );
            })()}

            {/* Readable Battle Log during Combat */}
            {phase === 'COMBAT' && combatSnap && (
              <div className="panel-surface rounded-xl p-2.5 shrink-0 max-h-28 overflow-y-auto space-y-1 font-mono text-[11px]">
                {[...combatSnap.log].reverse().slice(0, 12).map((line, i) => (
                  <div key={i} className="text-[#D2D8E4] py-0.5 border-b border-white/5">
                    {line}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* WAVE RESULT OVERLAY — Viewport-fit with pinned action footer */}
      {phase === 'WAVE_RESULT' && (
        <div className="fixed inset-0 z-[90] overlay-scrim flex items-center justify-center p-3 sm:p-4">
          <div className="modal-frame rounded-2xl p-5 max-w-lg w-full max-h-[90vh] flex flex-col gap-3 text-center anim-toast-in">
            <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-3">
              {lastOutcome === 'win' && (
                <VictoryStampBanner
                  stampId={equippedCosmetics?.victoryStamp}
                  size={!endless && wave >= TOTAL_WAVES ? 'md' : 'sm'}
                  animateKey={`rb_w_${wave}`}
                  labelOverride={!endless && wave >= TOTAL_WAVES ? 'CRUCIBLE CLEARED' : `WAVE ${wave} CLEARED`}
                />
              )}
              <h2
                className="font-display text-2xl sm:text-3xl font-bold"
                style={{ color: lastOutcome === 'win' ? '#52E5B0' : '#FF8A8A' }}
              >
                {lastOutcome === 'win'
                  ? !endless && wave >= TOTAL_WAVES
                    ? 'Crucible Cleared!'
                    : `Wave ${wave} Cleared!`
                  : 'Wave Defeated'}
              </h2>
              <p className="text-xs text-[#C5CEE3]">
                {lastOutcome === 'win'
                  ? !endless && wave >= TOTAL_WAVES
                    ? 'Rewards saved! Finish here or push into Endless Boss Rush (guaranteed Vault Relic every 3rd wave).'
                    : (wave + 1) % 3 === 0
                    ? 'Next wave offers a guaranteed Mythic Vault Relic draft!'
                    : 'Choose another Forge Draft offer and upgrade your weapons for the next guardian.'
                  : `You lost 1 life (${lives} remaining). Draft a stronger weapon and try Wave ${wave} again!`}
              </p>
              {combatSnap && combatSnap.winner !== null && (
                <div className="text-left">
                  <BattleRecapCard
                    snapshot={combatSnap}
                    roundLabel={endless ? `Endless Wave ${wave}` : `Wave ${wave}`}
                  />
                </div>
              )}
            </div>
            <div className="shrink-0 pt-2.5 border-t border-white/10">
              {!endless && wave >= TOTAL_WAVES && lastOutcome === 'win' ? (
                <div className="flex flex-col sm:flex-row items-center gap-2.5">
                  <button
                    onClick={enterEndlessMode}
                    className="flex-1 w-full py-2.5 px-4 rounded-xl retro-cta text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Flame size={15} />
                    Continue Endless
                  </button>
                  <button
                    onClick={() => setPhase('FINISH')}
                    className="flex-1 w-full py-2.5 px-4 rounded-xl bg-[#141A2E] border border-white/15 hover:border-[#F5B742]/60 text-sm font-semibold text-[#F2EEE4] cursor-pointer"
                  >
                    Claim &amp; Finish
                  </button>
                </div>
              ) : (
                <button
                  onClick={advanceNextWave}
                  className="w-full py-2.5 px-4 rounded-xl retro-cta text-sm font-semibold cursor-pointer"
                >
                  {lastOutcome === 'win' ? `Continue to Wave ${wave + 1}` : `Retry Wave ${wave}`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FINISH OVERLAY — Viewport-fit with pinned action footer */}
      {phase === 'FINISH' && (
        <div className="fixed inset-0 z-[90] overlay-scrim flex items-center justify-center p-3 sm:p-4">
          <div className="modal-frame rounded-2xl p-5 max-w-lg w-full max-h-[90vh] flex flex-col gap-3 text-center anim-toast-in">
            <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-3">
              {lastOutcome === 'win' ? (
                <VictoryStampBanner
                  stampId={equippedCosmetics?.victoryStamp}
                  size="md"
                  animateKey={`rb_fin_${wave}`}
                  labelOverride="CRUCIBLE SOVEREIGN"
                />
              ) : (
                <img
                  src={ASSETS.crestRelic}
                  alt="Relic Blitz finish crest"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.opacity = '0';
                  }}
                  className="w-12 h-12 rounded-2xl mx-auto border border-[#F2645D]/60 shadow-[0_0_24px_rgba(242,100,93,0.24)] object-cover"
                />
              )}
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F2EEE4]">
                  {lastOutcome === 'win' ? 'Crucible Cleared!' : `Ended at Wave ${wave}`}
                </h2>
                <div className="text-xs text-[#9BA8C7] mt-1">
                  Forged {fusesDone} weapons during this run.
                </div>
              </div>
              {matchStats ? (
                <PostMatchBreakdown
                  xpEarned={matchStats.xp}
                  shardsEarned={matchStats.shards}
                  unitsDeployed={squad.length}
                  synergiesActivated={Object.values(traitsA).filter((c) => c >= 2).length}
                  roundsSurvived={wave}
                  damageDealt={matchStats.damageDealt}
                />
              ) : rewardBanner ? (
                <div className="py-2 px-3 rounded-xl bg-[#16312E]/70 border border-[#36D399]/40 text-xs font-semibold text-[#9DF2D1]">
                  {rewardBanner}
                </div>
              ) : null}
            </div>
            <div className="shrink-0 pt-2.5 border-t border-white/10 flex items-center gap-2.5">
              <button
                onClick={startNewRun}
                className="flex-1 py-2.5 rounded-xl retro-cta text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={14} /> Play Again
              </button>
              <button
                onClick={onBackToLobby}
                className="flex-1 py-2.5 rounded-xl bg-[#141A2E] border border-white/15 text-sm font-semibold text-[#F2EEE4] cursor-pointer"
              >
                Lobby
              </button>
            </div>
          </div>
        </div>
      )}

      <QuickPlayGuide
        game="relic-blitz"
        forceOpen={showQuickGuide}
        onClose={() => setShowQuickGuide(false)}
      />
    </div>
  );
};
