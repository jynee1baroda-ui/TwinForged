import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  FlaskConical,
  GitCompare,
  Play,
  Plus,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  AUGMENTS,
  BOARD_SIZE,
  CHAMPIONS,
  CHAMP_BY_ID,
  CRAFTED_ITEMS,
  ITEMS,
  MAX_BOARD_SLOTS,
  MAX_ITEM_STAR,
  MAX_UNIT_ITEMS,
  RELIC_ITEMS,
  TRAITS,
  computeAuthoritativeUnitStats,
  getActiveTraitCounts,
  getTraitTierIndex,
} from '../games/crownHex/data';
import { initCombat, stepCombat } from '../games/crownHex/combat';
import { ItemId, OwnedUnit, StarRank, TraitId } from '../games/crownHex/types';
import {
  AI_ARCHETYPES,
  AI_ARCHETYPE_BY_ID,
  AiArchetypeId,
  BEHAVIOR_PROFILES,
  CombatOutcomeAnalysis,
  analyzeCombatOutcome,
  evaluateBoardTactics,
  generateArchetypeArmy,
  getEquipmentSetInteraction,
  getUnitBehaviorProfile,
  getUnitStrategicInsight,
} from '../lib/packageSystems';
import { BoonIcon, ItemIcon, TraitIcon, UnitEmblem } from './UnitArt';
import { sfx } from '../lib/audio';

const WORKSHOP_BUILDS_KEY = 'twinforge_workshop_builds_v1';

export interface WorkshopBlueprint {
  id: string;
  name: string;
  savedAt: string;
  units: OwnedUnit[];
}

function loadBlueprints(): WorkshopBlueprint[] {
  try {
    const raw = localStorage.getItem(WORKSHOP_BUILDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 12) : [];
  } catch {
    return [];
  }
}

function saveBlueprints(list: WorkshopBlueprint[]): void {
  try {
    localStorage.setItem(WORKSHOP_BUILDS_KEY, JSON.stringify(list.slice(0, 12)));
  } catch {
    // ignore storage errors
  }
}

const DEFAULT_STARTER_SQUAD: OwnedUnit[] = [
  { uid: 'ws_1', defId: 'bastion_paladin', star: 2, items: ['aegis'], boardPos: { row: 3, col: 2 }, benchSlot: null },
  { uid: 'ws_2', defId: 'stone_bruiser', star: 2, items: ['titan_plate'], boardPos: { row: 3, col: 3 }, benchSlot: null },
  { uid: 'ws_3', defId: 'thorn_druid', star: 2, items: ['spell_surge'], boardPos: { row: 5, col: 1 }, benchSlot: null },
  { uid: 'ws_4', defId: 'gale_marksman', star: 2, items: ['stormbow'], boardPos: { row: 5, col: 4 }, benchSlot: null },
];

interface WorkshopSimResult {
  archetypeName: string;
  winRatePct: number;
  wins: number;
  trials: number;
  avgDurationSec: number;
  avgAllyDmg: number;
  lastAnalysis: CombatOutcomeAnalysis;
  topUnits: { name: string; damageDealt: number; kills: number; healShield: number }[];
}

export const BuildWorkshopPanel: React.FC = () => {
  const [squad, setSquad] = useState<OwnedUnit[]>(() => DEFAULT_STARTER_SQUAD);
  const [selectedUid, setSelectedUid] = useState<string | null>(DEFAULT_STARTER_SQUAD[0].uid);
  const [targetArchetype, setTargetArchetype] = useState<AiArchetypeId>('bulwark');
  const [simRound, setSimRound] = useState<number>(6);
  const [simResult, setSimResult] = useState<WorkshopSimResult | null>(null);
  const [blueprints, setBlueprints] = useState<WorkshopBlueprint[]>(() => loadBlueprints());
  const [blueprintName, setBlueprintName] = useState<string>('');
  const [compareIds, setCompareIds] = useState<[string, string] | null>(null);
  const [selectedBoons, setSelectedBoons] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const toggleBoon = (id: string) => {
    sfx.click();
    setSelectedBoons((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectedUnit = useMemo(
    () => squad.find((u) => u.uid === selectedUid) ?? squad[0] ?? null,
    [squad, selectedUid]
  );

  const traitCounts = useMemo(() => getActiveTraitCounts(squad), [squad]);

  const enemyPreview = useMemo(
    () => generateArchetypeArmy(targetArchetype, simRound, squad),
    [targetArchetype, simRound, squad]
  );

  const tactics = useMemo(
    () => evaluateBoardTactics(squad, enemyPreview),
    [squad, enemyPreview]
  );

  const flash = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 2600);
  };

  const addHeroToSquad = (defId: string) => {
    if (squad.length >= MAX_BOARD_SLOTS) {
      sfx.error();
      flash(`Max ${MAX_BOARD_SLOTS} champions per Build Workshop squad.`);
      return;
    }
    const def = CHAMP_BY_ID[defId];
    if (!def) return;
    const occ = new Set(squad.map((u) => (u.boardPos ? `${u.boardPos.row},${u.boardPos.col}` : '')));
    const preferRows = def.range === 1 ? [3, 4, 5] : [5, 4, 3];
    let chosen = { row: 4, col: 2 };
    for (const r of preferRows) {
      let found = false;
      for (const c of [2, 3, 1, 4, 0, 5]) {
        if (!occ.has(`${r},${c}`)) {
          chosen = { row: r, col: c };
          found = true;
          break;
        }
      }
      if (found) break;
    }
    const uid = `ws_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const nextUnit: OwnedUnit = {
      uid,
      defId,
      star: 2,
      items: [],
      itemStars: [],
      boardPos: chosen,
      benchSlot: null,
    };
    sfx.recruit();
    setSquad((prev) => [...prev, nextUnit]);
    setSelectedUid(uid);
  };

  const removeUnit = (uid: string) => {
    sfx.click();
    setSquad((prev) => prev.filter((u) => u.uid !== uid));
    if (selectedUid === uid) setSelectedUid(null);
  };

  const setUnitStar = (uid: string, star: StarRank) => {
    sfx.click();
    setSquad((prev) => prev.map((u) => (u.uid === uid ? { ...u, star } : u)));
  };

  const toggleEquipItem = (uid: string, itemId: ItemId) => {
    const unit = squad.find((u) => u.uid === uid);
    if (!unit) return;
    const existingIdx = unit.items.indexOf(itemId);
    if (existingIdx >= 0) {
      sfx.click();
      setSquad((prev) =>
        prev.map((u) => {
          if (u.uid !== uid) return u;
          const idx = u.items.indexOf(itemId);
          if (idx < 0) return u;
          const nextStars = [...(u.itemStars ?? u.items.map(() => 1))];
          nextStars.splice(idx, 1);
          return {
            ...u,
            items: u.items.filter((_, i) => i !== idx),
            itemStars: nextStars,
          };
        })
      );
      return;
    }
    if (unit.items.length >= MAX_UNIT_ITEMS) {
      sfx.error();
      flash(`Each champion can hold up to ${MAX_UNIT_ITEMS} forged items or Vault Relics.`);
      return;
    }
    if (RELIC_ITEMS.includes(itemId)) sfx.relic();
    else sfx.buy();
    setSquad((prev) =>
      prev.map((u) =>
        u.uid === uid
          ? {
              ...u,
              items: [...u.items, itemId],
              itemStars: [...(u.itemStars ?? u.items.map(() => 1)), 1],
            }
          : u
      )
    );
  };

  const cycleItemStar = (uid: string, itemIdx: number) => {
    sfx.click();
    setSquad((prev) =>
      prev.map((u) => {
        if (u.uid !== uid) return u;
        const stars = [...(u.itemStars ?? u.items.map(() => 1))];
        while (stars.length < u.items.length) stars.push(1);
        const cur = stars[itemIdx] ?? 1;
        stars[itemIdx] = cur >= MAX_ITEM_STAR ? 1 : cur + 1;
        return { ...u, itemStars: stars };
      })
    );
  };

  const moveSelectedToTile = (row: number, col: number) => {
    if (!selectedUnit || row < 3 || row >= BOARD_SIZE) return;
    const occupant = squad.find((u) => u.boardPos?.row === row && u.boardPos?.col === col);
    sfx.click();
    if (occupant && occupant.uid !== selectedUnit.uid) {
      const oldPos = selectedUnit.boardPos;
      setSquad((prev) =>
        prev.map((u) => {
          if (u.uid === selectedUnit.uid) return { ...u, boardPos: { row, col } };
          if (u.uid === occupant.uid && oldPos) return { ...u, boardPos: oldPos };
          return u;
        })
      );
    } else {
      setSquad((prev) =>
        prev.map((u) => (u.uid === selectedUnit.uid ? { ...u, boardPos: { row, col } } : u))
      );
    }
  };

  const autoArrange = () => {
    if (squad.length === 0) return;
    const front = squad.filter((u) => (CHAMP_BY_ID[u.defId]?.range ?? 1) === 1);
    const back = squad.filter((u) => (CHAMP_BY_ID[u.defId]?.range ?? 1) > 1);
    const cols = [2, 3, 1, 4, 0, 5];
    const used = new Set<string>();
    const nextPositions = new Map<string, { row: number; col: number }>();

    const placeGroup = (group: OwnedUnit[], rowOrder: number[]) => {
      for (const u of group) {
        let placed = false;
        for (const r of rowOrder) {
          for (const c of cols) {
            const key = `${r},${c}`;
            if (!used.has(key)) {
              used.add(key);
              nextPositions.set(u.uid, { row: r, col: c });
              placed = true;
              break;
            }
          }
          if (placed) break;
        }
      }
    };

    placeGroup(front, [3, 4, 5]);
    placeGroup(back, [5, 4, 3]);
    sfx.merge();
    setSquad((prev) => prev.map((u) => ({ ...u, boardPos: nextPositions.get(u.uid) ?? u.boardPos })));
    flash('Auto-arranged frontline tanks (Row 4) & ranged carries (Rows 5–6).');
  };

  const runSimulation = () => {
    if (squad.length === 0) {
      sfx.error();
      flash('Add at least 1 champion to simulate.');
      return;
    }
    const trials = 5;
    let wins = 0;
    let totalDur = 0;
    let totalDmg = 0;
    let lastSnap = initCombat(squad, enemyPreview, selectedBoons, [], false);

    for (let i = 0; i < trials; i++) {
      const eArmy = generateArchetypeArmy(targetArchetype, simRound, squad);
      const tA = getActiveTraitCounts(squad);
      const tB = getActiveTraitCounts(eArmy);
      let snap = initCombat(squad, eArmy, selectedBoons, [], false);
      let guard = 0;
      while (!snap.winner && guard < 220) {
        snap = stepCombat(snap, 0.25, tA, tB).snapshot;
        guard += 1;
      }
      if (snap.winner === 'a') wins += 1;
      totalDur += snap.elapsed;
      totalDmg += snap.units.filter((u) => u.team === 'a').reduce((s, u) => s + u.damageDealt, 0);
      lastSnap = snap;
    }

    const analysis = analyzeCombatOutcome(lastSnap, traitCounts);
    const topUnits = lastSnap.units
      .filter((u) => u.team === 'a')
      .sort((a, b) => b.damageDealt - a.damageDealt)
      .slice(0, 4)
      .map((u) => ({
        name: u.name,
        damageDealt: u.damageDealt,
        kills: u.kills,
        healShield: u.healingDone + u.shieldsGranted,
      }));

    if (wins >= 3) sfx.roundWin();
    else sfx.roundLose();

    setSimResult({
      archetypeName: AI_ARCHETYPE_BY_ID[targetArchetype].name,
      winRatePct: Math.round((wins / trials) * 100),
      wins,
      trials,
      avgDurationSec: Number((totalDur / trials).toFixed(1)),
      avgAllyDmg: Math.round(totalDmg / trials),
      lastAnalysis: analysis,
      topUnits,
    });
  };

  const handleSaveBlueprint = () => {
    if (squad.length === 0) return;
    const name =
      blueprintName.trim() ||
      `Build (${squad.length} units · ${(Object.keys(TRAITS) as TraitId[]).filter((t) => getTraitTierIndex(t, traitCounts[t]) >= 0).length} syn)`;
    const nextBp: WorkshopBlueprint = {
      id: `bp_${Date.now().toString(36)}`,
      name,
      savedAt: new Date().toISOString(),
      units: squad.map((u) => ({ ...u, items: [...u.items], boardPos: u.boardPos ? { ...u.boardPos } : null })),
    };
    const next = [nextBp, ...blueprints].slice(0, 12);
    setBlueprints(next);
    saveBlueprints(next);
    setBlueprintName('');
    sfx.buy();
    flash(`Saved Blueprint: "${name}"`);
  };

  const selectedStats = selectedUnit
    ? computeAuthoritativeUnitStats(
        selectedUnit.defId,
        selectedUnit.star,
        selectedUnit.items,
        traitCounts,
        selectedBoons,
        selectedUnit.itemStars
      )
    : null;
  const selectedInsight = selectedUnit ? getUnitStrategicInsight(selectedUnit.defId) : null;
  const selectedGearCombo = selectedUnit ? getEquipmentSetInteraction(selectedUnit.items) : null;

  const summarizeBlueprint = (bp: WorkshopBlueprint) => {
    const tc = getActiveTraitCounts(bp.units);
    const activeSyn = (Object.keys(TRAITS) as TraitId[]).filter((t) => getTraitTierIndex(t, tc[t]) >= 0).length;
    const stats = bp.units.map((u) =>
      computeAuthoritativeUnitStats(u.defId, u.star, u.items, tc, selectedBoons, u.itemStars)
    );
    const totalHp = stats.reduce((s, x) => s + x.maxHp, 0);
    const totalDps = Math.round(stats.reduce((s, x) => s + x.ad * x.as, 0));
    return { activeSyn, totalHp, totalDps };
  };

  return (
    <div className="space-y-5">
      {/* Intro Header */}
      <div className="panel-surface rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-[#7CE8FF] flex items-center gap-2">
            <FlaskConical size={14} />
            Free Experimentation Mode · Zero Resource Cost
          </div>
          <h2 className="font-display text-2xl font-bold text-[#F2EEE4]">
            Build Workshop &amp; Archetype Simulator
          </h2>
          <p className="text-xs text-[#9BA8C7] max-w-2xl">
            Draft full 18-hero squads (★1–★5), equip up to {MAX_UNIT_ITEMS} Artifacts or Vault Relics tempered to ★5, test positioning on the 6×6 grid, and simulate up to Ladder Round 20.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={autoArrange}
            className="px-3.5 py-2 rounded-xl bg-[#141A2E] border border-white/15 hover:border-[#F5B742]/50 text-xs font-semibold text-[#F2EEE4] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Wand2 size={13} className="text-[#F5B742]" />
            Auto-Arrange
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setSquad([]);
              setSelectedUid(null);
              setSimResult(null);
            }}
            className="px-3.5 py-2 rounded-xl bg-[#141A2E] border border-white/12 hover:border-[#F2645D]/50 text-xs text-[#C5CEE3] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 size={13} />
            Clear Squad
          </button>
        </div>
      </div>

      {feedback && (
        <div role="status" className="px-4 py-2 rounded-xl bg-[#10261F] border border-[#36D399]/45 text-xs text-[#7CECC2]">
          {feedback}
        </div>
      )}

      {/* Main 3-Column Sandbox Grid */}
      <div className="grid lg:grid-cols-12 gap-4 items-start">
        {/* Left: Champion & Gear Picker */}
        <div className="lg:col-span-4 panel-surface rounded-2xl p-4 space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5B742]">
                1. Add Champions ({squad.length}/{MAX_BOARD_SLOTS})
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-1.5 max-h-60 overflow-y-auto pr-1">
              {CHAMPIONS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => addHeroToSquad(c.id)}
                  className="p-2 rounded-xl bg-[#0B0E1A]/80 hover:bg-[#141A2E] border border-white/10 hover:border-[#F5B742]/45 text-left flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <UnitEmblem id={c.id} accent={c.accent} size={28} className="shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold text-[#F2EEE4] truncate flex items-center justify-between gap-1">
                      <span className="truncate">{c.name}</span>
                      <Plus size={11} className="text-[#36D399] shrink-0" />
                    </div>
                    <div className="text-[9px] text-[#9BA8C7] truncate">
                      {c.cost}g · {c.traits.join(' / ')}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Free Gear & Vault Relic Equipper */}
          <div className="pt-3 border-t border-white/10">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#7CE8FF]">
                2. Equip Artifacts &amp; Vault Relics
              </h3>
              <span className="text-[10px] text-[#9BA8C7]">
                {selectedUnit ? `${CHAMP_BY_ID[selectedUnit.defId]?.name} (${selectedUnit.items.length}/${MAX_UNIT_ITEMS})` : 'Select unit'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
              {CRAFTED_ITEMS.map((itemId) => {
                const it = ITEMS[itemId];
                const isRelic = RELIC_ITEMS.includes(itemId);
                const equipped = selectedUnit?.items.includes(itemId) ?? false;
                return (
                  <button
                    key={itemId}
                    type="button"
                    disabled={!selectedUnit}
                    onClick={() => selectedUnit && toggleEquipItem(selectedUnit.uid, itemId)}
                    className={`p-2 rounded-xl border text-left flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-45 ${
                      equipped
                        ? 'bg-[#F5B742]/16 border-[#F5B742] text-[#FFF3D1]'
                        : isRelic
                        ? 'bg-[#10212E]/85 border-[#7CE8FF]/25 hover:border-[#7CE8FF]/60'
                        : 'bg-[#0B0E1A]/80 border-white/10 hover:border-white/25'
                    }`}
                  >
                    <ItemIcon id={itemId} size={16} color={it.color} className="shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold truncate">{it.name}</div>
                      <div className="text-[9px] text-[#9BA8C7] truncate">{it.shortText}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Center: 6x6 Formation Grid & Active Synergies */}
        <div className="lg:col-span-4 panel-surface rounded-2xl p-4 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#F2EEE4]">
              3. Sandbox Board (Rows 4–6)
            </h3>
            <span className="font-mono text-xs text-[#36D399] tabular-nums">
              Formation Fit {tactics.effectivenessScore}%
            </span>
          </div>

          <div className="grid grid-cols-6 gap-1.5 bg-[#0A0E1C] p-2.5 rounded-xl border border-white/10">
            {Array.from({ length: BOARD_SIZE * BOARD_SIZE }).map((_, idx) => {
              const r = Math.floor(idx / BOARD_SIZE);
              const c = idx % BOARD_SIZE;
              const isEnemySide = r < 3;
              const unit = isEnemySide
                ? enemyPreview.find((u) => u.boardPos?.row === r && u.boardPos?.col === c)
                : squad.find((u) => u.boardPos?.row === r && u.boardPos?.col === c);
              const def = unit ? CHAMP_BY_ID[unit.defId] : null;
              const isSel = unit && unit.uid === selectedUnit?.uid;

              return (
                <button
                  key={`${r}_${c}`}
                  type="button"
                  disabled={isEnemySide}
                  onClick={() => {
                    if (isEnemySide) return;
                    if (unit) {
                      sfx.click();
                      setSelectedUid(unit.uid);
                    } else if (selectedUnit) {
                      moveSelectedToTile(r, c);
                    }
                  }}
                  title={
                    unit && def
                      ? `${isEnemySide ? '▼ Enemy ' : '▲ Ally '}${def.name} ★${unit.star} (${unit.items.map((x) => ITEMS[x]?.name).join(', ') || 'No Gear'})`
                      : isEnemySide
                      ? 'Enemy preview row'
                      : `Move selected ally to Row ${r + 1}, Col ${c + 1}`
                  }
                  className={`aspect-square rounded-lg border flex flex-col items-center justify-center relative transition-all ${
                    isEnemySide
                      ? 'bg-[#1D121A]/55 border-[#F2645D]/15 cursor-default'
                      : isSel
                      ? 'bg-[#1B2542] border-[#F5B742] ring-1 ring-[#F5B742] cursor-pointer'
                      : 'bg-[#10162B] border-white/10 hover:border-[#36D399]/50 cursor-pointer'
                  }`}
                >
                  {unit && def ? (
                    <>
                      <UnitEmblem id={def.id} accent={def.accent} size={24} />
                      <span
                        className="text-[8px] font-mono font-bold leading-none mt-0.5"
                        style={{ color: isEnemySide ? '#FFA8A4' : '#FFCB63' }}
                      >
                        {unit.star >= 4 ? `★${unit.star}` : '★'.repeat(unit.star)}
                      </span>
                      {unit.items.length > 0 && (
                        <span className="absolute top-0.5 right-0.5 text-[8px] font-mono text-[#7CE8FF]">
                          {unit.items.length}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-[8px] font-mono text-white/15">
                      {r + 1},{c + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Trait Synergies */}
          <div className="grid grid-cols-3 gap-1.5">
            {(Object.keys(TRAITS) as TraitId[]).map((tId) => {
              const tier = getTraitTierIndex(tId, traitCounts[tId]);
              const tr = TRAITS[tId];
              return (
                <div
                  key={tId}
                  title={`${tr.summary} — ${tr.bonuses.join(' | ')}`}
                  className={`px-2 py-1.5 rounded-lg border text-[10px] flex items-center justify-between ${
                    tier >= 1
                      ? 'bg-[#E5A93B]/16 border-[#E5A93B]/55 text-[#FFE8A3]'
                      : tier === 0
                      ? 'bg-[#1C243C] border-white/20 text-[#F2EEE4]'
                      : 'bg-[#0B0E1A]/60 border-white/8 text-[#7D8BA8]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 truncate">
                    <TraitIcon id={tId} size={11} color={tier >= 0 ? tr.color : '#5B6580'} />
                    {tr.name}
                  </span>
                  <span className="font-mono tabular-nums">
                    {traitCounts[tId]}/{tr.thresholds[0]}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Tactical Coach Feedback */}
          {tactics.feedback.length > 0 && (
            <div className="p-3 rounded-xl bg-[#0B0E1A]/80 border border-white/10 text-[11px] text-[#C5CEE3] space-y-1">
              {tactics.feedback.map((line, i) => (
                <div key={i}>• {line}</div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Selected Unit Authoritative Inspector + Archetype Combat Simulator */}
        <div className="lg:col-span-4 space-y-4">
          {selectedUnit && selectedStats && selectedInsight && (
            <div className="panel-surface rounded-2xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <UnitEmblem
                    id={selectedUnit.defId}
                    accent={CHAMP_BY_ID[selectedUnit.defId]?.accent ?? '#F5B742'}
                    size={38}
                  />
                  <div>
                    <div className="text-sm font-bold text-[#F2EEE4]">
                      {CHAMP_BY_ID[selectedUnit.defId]?.name}
                    </div>
                    <div className="text-[10px] text-[#9BA8C7]">
                      {BEHAVIOR_PROFILES[getUnitBehaviorProfile(selectedUnit.defId)].label} · Rng{' '}
                      {CHAMP_BY_ID[selectedUnit.defId]?.range}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-wrap justify-end">
                  {([1, 2, 3, 4, 5] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setUnitStar(selectedUnit.uid, s)}
                      className={`px-1.5 py-1 rounded-lg text-[10px] font-mono font-bold border cursor-pointer ${
                        selectedUnit.star === s
                          ? 'bg-[#F5B742] text-[#0B0E1A] border-[#F5B742]'
                          : 'bg-[#0B0E1A] text-[#C5CEE3] border-white/15'
                      }`}
                    >
                      ★{s}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => removeUnit(selectedUnit.uid)}
                    className="p-1.5 rounded-lg bg-[#0B0E1A] border border-white/12 hover:border-[#F2645D]/60 text-[#FFA8A4] cursor-pointer"
                    title="Remove unit from squad"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              {/* Authoritative Stats */}
              <div className="grid grid-cols-5 gap-1.5 py-2 border-y border-white/10 text-center font-mono text-[10px] tabular-nums">
                <div>
                  <div className="text-[#7D8BA8] flex items-center justify-center gap-0.5"><Shield size={9} />HP</div>
                  <div className="font-bold text-[#36D399]">{selectedStats.maxHp}</div>
                </div>
                <div>
                  <div className="text-[#7D8BA8] flex items-center justify-center gap-0.5"><Swords size={9} />AD</div>
                  <div className="font-bold text-[#F5B742]">{selectedStats.ad}</div>
                </div>
                <div>
                  <div className="text-[#7D8BA8]">AS</div>
                  <div className="font-bold text-[#7CE8FF]">{selectedStats.as}</div>
                </div>
                <div>
                  <div className="text-[#7D8BA8]">Arm</div>
                  <div className="font-bold text-[#F2EEE4]">{selectedStats.armor}</div>
                </div>
                <div>
                  <div className="text-[#7D8BA8]">Crit</div>
                  <div className="font-bold text-[#FFA8A4]">{Math.round(selectedStats.critChance * 100)}%</div>
                </div>
              </div>

              {selectedUnit.items.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] text-[#9BA8C7] flex items-center justify-between">
                    <span>Equipped Gear ({selectedUnit.items.length}/{MAX_UNIT_ITEMS})</span>
                    <span className="text-[#FFCB63]">Click ★ to temper (★1–★{MAX_ITEM_STAR})</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedUnit.items.map((itId, idx) => {
                      const it = ITEMS[itId];
                      if (!it) return null;
                      const iStar = Math.max(1, Math.min(5, Math.round(selectedUnit.itemStars?.[idx] ?? 1)));
                      return (
                        <button
                          key={`${itId}_${idx}`}
                          type="button"
                          onClick={() => cycleItemStar(selectedUnit.uid, idx)}
                          title={`Click to cycle ${it.name} star rank (★1–★5)`}
                          className="px-2 py-1 rounded-lg bg-[#0B0E1A] border border-white/15 hover:border-[#F5B742]/60 text-[10px] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <ItemIcon id={it.id} size={12} color={it.color} />
                          <span className="text-[#F2EEE4] truncate max-w-[92px]">{it.name}</span>
                          <span className="font-mono font-bold text-[#FFCB63]">★{iStar}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {selectedGearCombo && (
                <div className="text-[11px] text-[#FFE08A] bg-[#F5B742]/10 border border-[#F5B742]/30 rounded-lg px-2.5 py-1.5">
                  <Sparkles size={11} className="inline mr-1" />
                  {selectedGearCombo}
                </div>
              )}

              <div className="text-[11px] text-[#C5CEE3] space-y-1">
                <div>
                  <strong className="text-[#36D399]">Strengths:</strong> {selectedInsight.strengths.join(' · ')}
                </div>
                <div>
                  <strong className="text-[#FFA8A4]">Weaknesses:</strong> {selectedInsight.weaknesses.join(' · ')}
                </div>
              </div>
            </div>
          )}

          {/* Combat Simulator vs Any AI Archetype */}
          <div className="panel-surface rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5B742]">
              4. Simulate Matchup (5 Trials)
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="space-y-1">
                <span className="text-[10px] text-[#9BA8C7]">Opponent Archetype</span>
                <select
                  value={targetArchetype}
                  onChange={(e) => setTargetArchetype(e.target.value as AiArchetypeId)}
                  className="w-full rounded-lg bg-[#0B0E1A] border border-white/15 px-2.5 py-1.5 text-xs text-[#F2EEE4]"
                >
                  {AI_ARCHETYPES.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} (T{a.tier})
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-[#9BA8C7]">Round Scale ({simRound} · Tier {Math.ceil(simRound / 10)})</span>
                <input
                  type="range"
                  min={3}
                  max={25}
                  value={simRound}
                  onChange={(e) => setSimRound(Number(e.target.value))}
                  className="w-full accent-[#F5B742] mt-2"
                />
              </label>
            </div>
            {/* Optional Boon Tester */}
            <div className="space-y-1.5 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-[#9BA8C7] font-semibold">
                  Test Combat Boons ({selectedBoons.length} active)
                </span>
                {selectedBoons.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      sfx.click();
                      setSelectedBoons([]);
                    }}
                    className="text-[#F5B742] hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto pr-1">
                {AUGMENTS.filter((a) =>
                  [
                    'blood_oath',
                    'arcana_well',
                    'iron_bastion',
                    'shadow_cloak',
                    'vampiric_pact',
                    'thunder_tempo',
                    'synergy_heart',
                    'immortal_fountain',
                    'titans_apotheosis',
                  ].includes(a.id)
                ).map((aug) => {
                  const active = selectedBoons.includes(aug.id);
                  return (
                    <button
                      key={aug.id}
                      type="button"
                      onClick={() => toggleBoon(aug.id)}
                      title={aug.description}
                      className={`px-2 py-1 rounded-md border text-[10px] font-medium cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                        active
                          ? aug.tier === 'prismatic'
                            ? 'bg-[#7CE8FF]/20 border-[#7CE8FF] text-[#B4F3FF]'
                            : 'bg-[#F5B742]/20 border-[#F5B742] text-[#FFE8A3]'
                          : 'bg-[#0B0E1A]/70 border-white/12 text-[#9BA8C7] hover:border-white/30'
                      }`}
                    >
                      <BoonIcon id={aug.id} tier={aug.tier} size={14} className="shrink-0" />
                      {aug.name}
                    </button>
                  );
                })}
              </div>
            </div>
            <button
              type="button"
              onClick={runSimulation}
              className="w-full py-2.5 rounded-xl retro-cta text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Play size={13} />
              Test Squad vs {AI_ARCHETYPE_BY_ID[targetArchetype].name}
            </button>

            {simResult && (
              <div className="p-3 rounded-xl bg-[#0B0E1A]/85 border border-white/12 space-y-2 text-xs">
                <div className="flex items-center justify-between font-mono tabular-nums">
                  <span className="font-sans font-bold text-[#F2EEE4]">{simResult.lastAnalysis.headline}</span>
                  <span
                    className={`font-bold ${
                      simResult.winRatePct >= 60 ? 'text-[#36D399]' : simResult.winRatePct >= 40 ? 'text-[#F5B742]' : 'text-[#FFA8A4]'
                    }`}
                  >
                    {simResult.wins}/{simResult.trials} Wins ({simResult.winRatePct}%)
                  </span>
                </div>
                <div className="text-[10px] font-mono text-[#9BA8C7] tabular-nums">
                  Avg Duration {simResult.avgDurationSec}s · Avg Team Damage {simResult.avgAllyDmg}
                </div>
                <div className="space-y-0.5 text-[11px] text-[#C5CEE3]">
                  {simResult.lastAnalysis.reasons.map((r, i) => (
                    <div key={i}>• {r}</div>
                  ))}
                </div>
                <div className="text-[10px] text-[#7CE8FF]">{simResult.lastAnalysis.nextStepTip}</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Save, Load & Compare Build Blueprints */}
      <div className="panel-surface rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#F2EEE4] flex items-center gap-1.5">
              <BookmarkPlus size={15} className="text-[#F5B742]" />
              Saved Workshop Blueprints &amp; Build Comparison
            </h3>
            <p className="text-[11px] text-[#9BA8C7]">
              Save experimental compositions and compare total power side-by-side without risking match progress.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={blueprintName}
              onChange={(e) => setBlueprintName(e.target.value)}
              placeholder="Blueprint name..."
              className="rounded-lg bg-[#0B0E1A] border border-white/15 px-3 py-1.5 text-xs text-[#F2EEE4] placeholder:text-[#7D8BA8]"
            />
            <button
              type="button"
              onClick={handleSaveBlueprint}
              className="px-3.5 py-1.5 rounded-lg bg-[#F5B742] text-[#0B0E1A] text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              Save Build
            </button>
          </div>
        </div>

        {blueprints.length > 0 && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {blueprints.map((bp) => {
              const sum = summarizeBlueprint(bp);
              const isSelectedA = compareIds?.[0] === bp.id;
              const isSelectedB = compareIds?.[1] === bp.id;
              return (
                <div
                  key={bp.id}
                  className={`p-3 rounded-xl border text-xs space-y-2 ${
                    isSelectedA || isSelectedB
                      ? 'bg-[#17213E] border-[#7CE8FF]'
                      : 'bg-[#0B0E1A]/80 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#F2EEE4] truncate">{bp.name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = blueprints.filter((x) => x.id !== bp.id);
                        setBlueprints(next);
                        saveBlueprints(next);
                      }}
                      className="text-[#7D8BA8] hover:text-[#FFA8A4] cursor-pointer"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                  <div className="text-[10px] font-mono text-[#9BA8C7] tabular-nums">
                    {bp.units.length} heroes · {sum.activeSyn} syn · {sum.totalHp} HP · {sum.totalDps} DPS
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setSquad(bp.units);
                        setSelectedUid(bp.units[0]?.uid ?? null);
                        flash(`Loaded Blueprint: "${bp.name}"`);
                      }}
                      className="flex-1 py-1 rounded-lg bg-[#141A2E] hover:bg-[#1D2542] border border-white/12 text-[11px] font-semibold text-[#7CECC2] cursor-pointer"
                    >
                      Load into Grid
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        if (!compareIds) setCompareIds([bp.id, '']);
                        else if (!compareIds[1] && compareIds[0] !== bp.id) setCompareIds([compareIds[0], bp.id]);
                        else setCompareIds([bp.id, '']);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#141A2E] border border-white/12 text-[11px] text-[#7CE8FF] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <GitCompare size={11} />
                      Compare
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {compareIds && compareIds[0] && compareIds[1] && (() => {
          const bpA = blueprints.find((b) => b.id === compareIds[0]);
          const bpB = blueprints.find((b) => b.id === compareIds[1]);
          if (!bpA || !bpB) return null;
          const sA = summarizeBlueprint(bpA);
          const sB = summarizeBlueprint(bpB);
          return (
            <div className="p-3.5 rounded-xl bg-[#0D1326] border border-[#7CE8FF]/40 grid sm:grid-cols-2 gap-3 text-xs font-mono tabular-nums">
              <div>
                <div className="font-sans font-bold text-[#7CECC2]">{bpA.name}</div>
                <div className="text-[#C5CEE3] mt-1">
                  HP {sA.totalHp} · DPS {sA.totalDps} · Synergies {sA.activeSyn}
                </div>
              </div>
              <div>
                <div className="font-sans font-bold text-[#FFCB63]">{bpB.name}</div>
                <div className="text-[#C5CEE3] mt-1">
                  HP {sB.totalHp} · DPS {sB.totalDps} · Synergies {sB.activeSyn}
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
