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
} from 'lucide-react';
import { BattleArmoryPanel, PostMatchBreakdown } from '../../components/AutobattlerPanels';
import { ItemTooltip } from '../../components/ItemTooltip';
import { QuickPlayGuide } from '../../components/QuickPlayGuide';
import { ItemIcon, UnitEmblem } from '../../components/UnitArt';
import { CrownHexLoadoutTooltip } from '../../components/UnitEquipmentTooltip';
import { usePlayer } from '../../context/PlayerContext';
import { ASSETS } from '../../lib/assets';
import { sfx } from '../../lib/audio';
import { getArmoryItemCount } from '../../lib/autobattlerQol';
import { saveMatchRecord } from '../../lib/storage';
import { initCombat, stepCombat } from '../crownHex/combat';
import {
  BOARD_SIZE,
  CHAMP_BY_ID,
  COMPONENT_ITEMS,
  CRAFTED_ITEMS,
  ITEMS,
  RELIC_ITEMS,
  findRecipeResult,
  getActiveTraitCounts,
} from '../crownHex/data';
import { CombatSnapshot, ItemId, OwnedUnit } from '../crownHex/types';

interface RelicBlitzGameProps {
  onBackToLobby: () => void;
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
  return [
    { uid: 'e5_a', defId: 'creep_sovereign', star: 2, items: ['titan_plate', 'starlight_lance'], boardPos: { row: 2, col: 2 }, benchSlot: null },
    { uid: 'e5_b', defId: 'citadel_warden', star: 1, items: ['aegis'], boardPos: { row: 2, col: 3 }, benchSlot: null },
    { uid: 'e5_c', defId: 'void_arcanist', star: 1, items: ['rabadon'], boardPos: { row: 0, col: 1 }, benchSlot: null },
    { uid: 'e5_d', defId: 'sky_valkyrie', star: 2, items: ['zephyr_edge'], boardPos: { row: 0, col: 4 }, benchSlot: null },
  ];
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
    wave >= 3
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

export const RelicBlitzGame: React.FC<RelicBlitzGameProps> = ({ onBackToLobby }) => {
  const { preferences, recordMatchOutcome, consumeArmoryItem, refundArmoryItem } = usePlayer();
  const [phase, setPhase] = useState<BlitzPhase>('SETUP');
  const [wave, setWave] = useState(1);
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

  const startNewRun = () => {
    sfx.click();
    const initialSquad = makeStarterSquad();
    setWave(1);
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
    flash('Click two base components on the Anvil to fuse them live!');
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

    // If another slot is already selected and both are base components, fuse live!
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
      }
    }

    sfx.click();
    setSelectedAnvilIdx(selectedAnvilIdx === idx ? null : idx);
  };

  // Equip selected anvil item onto a squad hero (with auto-forge!)
  const equipOnHero = (heroUid: string) => {
    if (selectedAnvilIdx === null) {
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
        } else if (nextItems.length < 3) {
          nextItems.push(itemId);
        } else {
          sfx.error();
          flash('Hero holds 3 full items.');
          return;
        }
      } else if (nextItems.length < 3) {
        nextItems.push(itemId);
      } else {
        sfx.error();
        flash('Hero holds 3 full items.');
        return;
      }
    } else {
      if (nextItems.length >= 3) {
        sfx.error();
        flash('Hero holds 3 full items.');
        return;
      }
      nextItems.push(itemId);
    }

    pushUndo();
    setAnvil((prev) => prev.filter((_, i) => i !== selectedAnvilIdx));
    setSquad((prev) => prev.map((u) => (u.uid === heroUid ? { ...u, items: nextItems } : u)));
    setSelectedAnvilIdx(null);
    if (forgedName) {
      sfx.merge();
      flash(`Auto-forged ${forgedName} on ${CHAMP_BY_ID[hero.defId]?.name}!`);
    } else {
      sfx.buy();
      flash(`Equipped ${ITEMS[itemId].name} on ${CHAMP_BY_ID[hero.defId]?.name}.`);
    }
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
      if (wave >= TOTAL_WAVES) {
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
          const res = recordMatchOutcome(
            rec,
            squad.map((u) => u.defId),
            [...anvil, ...squad.flatMap((u) => u.items)]
          );
          setMatchStats({ xp: res.xp, shards: res.shards, damageDealt: totalDamageRef.current });
          setRewardBanner(`+${res.xp} XP · +${res.shards} Shards${res.leveledUp ? ` · Level ${res.newLevel}!` : ''}`);
        }
        setPhase('FINISH');
      } else {
        setPhase('WAVE_RESULT');
      }
    } else {
      sfx.roundLose();
      const nextLives = Math.max(0, lives - 1);
      setLives(nextLives);
      if (nextLives <= 0) {
        if (!rewardRecordedRef.current) {
          rewardRecordedRef.current = true;
          const res = recordMatchOutcome(
            {
              game: 'crown-hex',
              mode: 'siege',
              result: 'loss',
              roundReached: wave,
              remainingHp: 0,
              damageDealtTotal: totalDamageRef.current,
              squadSummary,
              winnerLabel: `Relic Blitz Wave ${wave}`,
            },
            squad.map((u) => u.defId),
            [...anvil, ...squad.flatMap((u) => u.items)]
          );
          setMatchStats({ xp: res.xp, shards: res.shards, damageDealt: totalDamageRef.current });
          setRewardBanner(`+${res.xp} XP · +${res.shards} Shards`);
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
      className={`max-w-[1360px] w-full mx-auto px-2.5 sm:px-4 ${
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
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {phase !== 'SETUP' && (
            <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
              <span className="text-[#F5B742] font-bold">
                Wave {wave}/{TOTAL_WAVES}
              </span>
              <span className="text-[#7CECC2]">Lives: {'♥'.repeat(lives)}{lives < 3 ? '·'.repeat(3 - lives) : ''}</span>
            </div>
          )}

          <button
            onClick={() => {
              sfx.click();
              setShowQuickGuide(true);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-[#1D2542] border border-[#F5B742]/35 text-xs font-medium text-[#FFCB63] inline-flex items-center gap-1 cursor-pointer"
          >
            <HelpCircle size={13} />
            Guide
          </button>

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

      {/* Inline Feedback Toast */}
      {toast && (
        <div
          role="status"
          className="rounded-xl bg-[#16312E]/90 border border-[#36D399]/45 px-4 py-2 text-xs font-medium text-[#9DF2D1]"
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
                Start with a balanced 3-champion squad and two Base Components ready to fuse. Before each battle, pick 1 of 3 forge drafts, combine gear live on your Anvil Tray, and hover any enlarged weapon medallion to inspect full combined stats.
              </p>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-start gap-2.5 text-[#D2D8E4]">
                  <Hammer size={16} className="text-[#F5B742] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#F2EEE4]">Live Anvil Fusion:</strong> Click two base components together to forge high-tier weapons immediately—with full recipe previews.
                  </span>
                </div>
                <div className="flex items-start gap-2.5 text-[#D2D8E4]">
                  <Sparkles size={16} className="text-[#7CE8FF] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#F2EEE4]">Vault Relics &amp; Bosses:</strong> Draft rare Relics from Wave 3+ and duel the Crucible Sovereign on Wave 5.
                  </span>
                </div>
                <div className="flex items-start gap-2.5 text-[#D2D8E4]">
                  <Trophy size={16} className="text-[#36D399] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#F2EEE4]">Account Rewards:</strong> XP, Shards, discoveries, and wins save automatically to your account.
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={startNewRun}
                className="flex-1 min-w-[180px] py-3 px-5 rounded-xl retro-cta text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Flame size={16} />
                Start Relic Blitz
              </button>
              <button
                onClick={() => setShowQuickGuide(true)}
                className="py-3 px-4 rounded-xl bg-[#141A2E] border border-white/12 text-xs font-semibold text-[#D2D8E4] hover:border-[#F5B742]/60 cursor-pointer"
              >
                How Forging Works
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
                    Vault ({getArmoryItemCount(preferences.qol.armory)})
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
                    <div className="text-[10px] text-[#9BA8C7]">
                      {selectedAnvilIdx !== null ? 'Pick 2nd component to fuse, or click hero to equip' : 'Click 2 base components to fuse'}
                    </div>

                    {anvil.length === 0 ? (
                      <div className="text-xs text-[#7D8BA8] py-4 text-center border border-dashed border-white/12 rounded-xl">
                        Anvil empty — pick a draft offer, check Vault, or start combat!
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {anvil.map((itemId, idx) => {
                          const it = ITEMS[itemId];
                          const isSel = selectedAnvilIdx === idx;
                          const canFuseWithSelected =
                            selectedCompId !== null &&
                            selectedAnvilIdx !== idx &&
                            it?.isComponent &&
                            !!findRecipeResult(selectedCompId, itemId);
                          const previewRes =
                            canFuseWithSelected && selectedCompId
                              ? findRecipeResult(selectedCompId, itemId)
                              : null;

                          return (
                            <ItemTooltip
                              key={`${itemId}_${idx}`}
                              itemId={itemId}
                              contextLabel={
                                previewRes
                                  ? `Click to fuse into ${ITEMS[previewRes].name}!`
                                  : it.isComponent
                                  ? 'Base Component · Fuse with another'
                                  : RELIC_ITEMS.includes(itemId)
                                  ? 'Vault Relic'
                                  : 'Forged Weapon'
                              }
                            >
                              <button
                                onClick={() => handleAnvilClick(idx)}
                                className={`w-full p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                  isSel
                                    ? 'card-gilded'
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
                                  {previewRes ? `→ Fuse: ${ITEMS[previewRes].name}` : it.shortText}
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
            <div className="relative rounded-2xl overflow-hidden border border-[#F5B742]/28 p-2.5 sm:p-3 lg:flex-1 lg:min-h-0 flex flex-col gap-1.5">
              <img
                src={ASSETS.relicBlitzArenaBg}
                alt="Twilight obsidian forge hexagonal arena floor"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-55"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[#090C16]/75 via-[#0B0E1A]/45 to-[#090C16]/85" />

              <div className="relative z-10 flex items-center justify-between text-xs shrink-0 px-1">
                <span className="font-bold text-[#F5B742]">{WAVE_TITLES[wave - 1]}</span>
                <span className="font-mono text-[#D2D8E4]">
                  {phase === 'COMBAT' && combatSnap
                    ? `${combatSnap.elapsed.toFixed(1)}s · ▲${combatSnap.survivingA} vs ▼${combatSnap.survivingB}`
                    : selectedAnvilIdx !== null
                    ? 'Click any allied hero to equip / auto-forge'
                    : 'Hover any unit or weapon medallion to inspect'}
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
                        if (phase === 'DRAFT' && allyPrep) equipOnHero(allyPrep.uid);
                      }}
                      className={`relative rounded-xl border flex items-center justify-center transition-all ${
                        isPlayerSide
                          ? allyPrep && selectedAnvilIdx !== null
                            ? 'bg-[#36D399]/22 border-[#36D399] cursor-pointer hover:bg-[#36D399]/32'
                            : allyPrep && selectedHeroUid === allyPrep.uid
                            ? 'bg-[#F5B742]/24 border-[#F5B742]'
                            : 'bg-[#121C32]/72 border-[#566C9E]/30'
                          : 'bg-[#251520]/65 border-[#9E4554]/30'
                      }`}
                    >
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
                            <UnitEmblem id={combatUnit.defId} accent={combatUnit.accent} size={26} />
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
                            <UnitEmblem
                              id={allyPrep.defId}
                              accent={CHAMP_BY_ID[allyPrep.defId]?.accent}
                              size={26}
                            />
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

      {/* WAVE RESULT OVERLAY */}
      {phase === 'WAVE_RESULT' && (
        <div className="fixed inset-0 z-50 overlay-scrim flex items-center justify-center p-4">
          <div className="modal-frame rounded-2xl p-6 max-w-md w-full space-y-4 text-center anim-toast-in">
            <h2
              className="font-display text-3xl font-bold"
              style={{ color: lastOutcome === 'win' ? '#52E5B0' : '#FF8A8A' }}
            >
              {lastOutcome === 'win' ? `Wave ${wave} Cleared!` : 'Wave Defeated'}
            </h2>
            <p className="text-xs text-[#C5CEE3]">
              {lastOutcome === 'win'
                ? 'Choose another Forge Draft offer and upgrade your weapons for the next guardian.'
                : `You lost 1 life (${lives} remaining). Draft a stronger weapon and try Wave ${wave} again!`}
            </p>
            <button
              onClick={advanceNextWave}
              className="w-full py-2.5 px-4 rounded-xl retro-cta text-sm font-semibold cursor-pointer"
            >
              {lastOutcome === 'win' ? `Continue to Wave ${wave + 1}` : `Retry Wave ${wave}`}
            </button>
          </div>
        </div>
      )}

      {/* FINISH OVERLAY */}
      {phase === 'FINISH' && (
        <div className="fixed inset-0 z-50 overlay-scrim flex items-center justify-center p-4 overflow-y-auto">
          <div className="modal-frame rounded-2xl p-6 max-w-lg w-full space-y-4 text-center anim-toast-in">
            <img
              src={ASSETS.crestRelic}
              alt="Relic Blitz finish crest"
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-2xl mx-auto border border-[#F5B742]/60 object-cover"
            />
            <h2 className="font-display text-3xl font-bold text-[#F2EEE4]">
              {lastOutcome === 'win' ? 'Crucible Cleared!' : `Ended at Wave ${wave}`}
            </h2>
            <div className="text-xs text-[#9BA8C7]">
              Forged {fusesDone} weapons during this run.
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
            <div className="flex items-center gap-2.5">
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
