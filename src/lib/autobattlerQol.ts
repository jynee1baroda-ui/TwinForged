import {
  CHAMP_BY_ID,
  ITEMS,
  RELIC_ITEMS,
  TRAITS,
  getActiveTraitCounts,
  getTraitTierIndex,
} from '../games/crownHex/data';
import { ItemId, OwnedUnit, TraitId } from '../games/crownHex/types';
import { BcPerk, BcTeamUnit } from '../games/bannerClash/types';
import { stripUnsafeKeys } from './integrity';

export type UnitRole = 'Tank' | 'Ranged' | 'Mage' | 'Assassin';

export function getChampionRole(defId: string): UnitRole {
  const def = CHAMP_BY_ID[defId];
  if (!def) return 'Tank';
  if (def.traits.includes('shadow') && def.range <= 2) return 'Assassin';
  if (def.range >= 3 && def.traits.includes('arcanist') && !def.traits.includes('ranger')) {
    return 'Mage';
  }
  if (def.range >= 2) return 'Ranged';
  return 'Tank';
}

export function getRoleShortTag(role: UnitRole): { tag: string; label: string; color: string } {
  switch (role) {
    case 'Tank':
      return { tag: 'T', label: 'Frontline Tank', color: '#6C9CE6' };
    case 'Ranged':
      return { tag: 'R', label: 'Ranged Carry', color: '#54C28E' };
    case 'Mage':
      return { tag: 'M', label: 'Spell Caster', color: '#A882F5' };
    case 'Assassin':
      return { tag: 'S', label: 'Shadow Flanker', color: '#E06C75' };
  }
}

export interface TeamCompAnalysis {
  scores: {
    frontline: number;
    backlineDps: number;
    defense: number;
    healingSupport: number;
    crowdControl: number;
  };
  missingRoles: string[];
  synergyHints: {
    traitId: TraitId;
    name: string;
    current: number;
    needed: number;
    sourceLabel: string;
    championName: string;
  }[];
  unusedItems: number;
  upgradeablePairs: string[];
  suggestions: string[];
}

const HEAL_CHAMP_IDS = new Set(['thorn_druid', 'dawn_cleric', 'timber_colossus', 'alley_blade']);
const SHIELD_CHAMP_IDS = new Set(['iron_guard', 'bastion_paladin', 'sun_titan', 'citadel_warden', 'runic_sentinel', 'astral_valiant', 'crimson_fencer']);
const CC_CHAMP_IDS = new Set(['stone_bruiser', 'frost_mage', 'citadel_warden']);

export function analyzeCrownHexTeam(
  allUnits: OwnedUnit[],
  shopIds: (string | null)[],
  stashItems: ItemId[],
  maxTeamSize: number
): TeamCompAnalysis {
  const board = allUnits.filter((u) => u.boardPos !== null);
  const bench = allUnits.filter((u) => u.boardPos === null);
  const traits = getActiveTraitCounts(board);

  let frontlineUnits = 0;
  let backlineUnits = 0;
  let totalArmor = 0;
  let healSupportCount = 0;
  let ccCount = 0;

  for (const u of board) {
    const def = CHAMP_BY_ID[u.defId];
    if (!def) continue;
    const role = getChampionRole(u.defId);
    const starBoost = u.star >= 5 ? 3.5 : u.star === 4 ? 2.75 : u.star === 3 ? 2.1 : u.star === 2 ? 1.45 : 1;
    if (role === 'Tank') frontlineUnits += starBoost;
    else backlineUnits += starBoost;
    totalArmor += def.armor + u.items.reduce((s, it) => s + (ITEMS[it]?.stats.armor ?? 0), 0);
    if (
      HEAL_CHAMP_IDS.has(u.defId) ||
      SHIELD_CHAMP_IDS.has(u.defId) ||
      def.traits.includes('mender') ||
      u.items.some((it) => (ITEMS[it]?.stats.lifesteal ?? 0) > 0)
    ) {
      healSupportCount += 1;
    }
    if (CC_CHAMP_IDS.has(u.defId)) {
      ccCount += 1;
    }
  }

  const frontline = Math.min(100, Math.round((frontlineUnits / Math.max(1, Math.ceil(maxTeamSize * 0.45))) * 85));
  const backlineDps = Math.min(100, Math.round((backlineUnits / Math.max(1, Math.ceil(maxTeamSize * 0.45))) * 85));
  const defense = Math.min(100, Math.round((totalArmor / Math.max(60, board.length * 42)) * 90 + (traits.vanguard >= 2 ? 20 : 0)));
  const healingSupport = Math.min(100, Math.round(healSupportCount * 38 + (traits.mender >= 2 ? 25 : 0)));
  const crowdControl = Math.min(100, Math.round(ccCount * 48));

  const missingRoles: string[] = [];
  if (board.length > 0 && frontlineUnits === 0) missingRoles.push('Frontline Tank (Row 4)');
  if (board.length > 1 && backlineUnits === 0) missingRoles.push('Backline DPS (Rows 5–6)');
  if (board.length >= 3 && healSupportCount === 0) missingRoles.push('Healing / Shielding');
  if (board.length >= 4 && ccCount === 0) missingRoles.push('Crowd Control (Stun)');

  // Potential synergy matches from bench or current shop
  const synergyHints: TeamCompAnalysis['synergyHints'] = [];
  const boardDefs = new Set(board.map((u) => u.defId));
  const seenHintKey = new Set<string>();

  const checkCandidate = (defId: string, sourceLabel: string) => {
    if (boardDefs.has(defId)) return; // Traits count unique champions
    const def = CHAMP_BY_ID[defId];
    if (!def) return;
    for (const tId of def.traits) {
      const trait = TRAITS[tId];
      const cur = traits[tId];
      const nextThresh = trait.thresholds.find((th) => th > cur);
      if (nextThresh && cur + 1 >= nextThresh) {
        const k = `${tId}_${defId}_${sourceLabel}`;
        if (seenHintKey.has(k)) continue;
        seenHintKey.add(k);
        synergyHints.push({
          traitId: tId,
          name: trait.name,
          current: cur,
          needed: nextThresh,
          sourceLabel,
          championName: def.name,
        });
      }
    }
  };

  for (const bu of bench) checkCandidate(bu.defId, 'Bench');
  for (const sid of shopIds) {
    if (sid) checkCandidate(sid, 'Shop');
  }

  // Upgradeable pairs across owned units vs shop
  const counts1Star = new Map<string, number>();
  for (const u of allUnits) {
    if (u.star === 1) counts1Star.set(u.defId, (counts1Star.get(u.defId) ?? 0) + 1);
  }
  const upgradeablePairs: string[] = [];
  for (const sid of shopIds) {
    if (!sid) continue;
    const cnt = counts1Star.get(sid) ?? 0;
    if (cnt >= 1 && !upgradeablePairs.includes(sid)) {
      upgradeablePairs.push(`${CHAMP_BY_ID[sid]?.name ?? sid} (${cnt === 2 ? '★2 Upgrade!' : 'Pair'})`);
    }
  }

  const suggestions: string[] = [];
  if (board.length < maxTeamSize && bench.length > 0) {
    suggestions.push(`Deploy ${Math.min(bench.length, maxTeamSize - board.length)} bench unit(s) to hit ${maxTeamSize}/${maxTeamSize} team cap.`);
  }
  if (stashItems.length >= 2) {
    const compCount = stashItems.filter((it) => ITEMS[it]?.isComponent).length;
    if (compCount >= 2) {
      suggestions.push('You have 2+ Base Components in Forge — fuse them into an Artifact or equip on your carry!');
    } else {
      suggestions.push(`${stashItems.length} forged/equipped item(s) waiting in your Stash.`);
    }
  }
  if (synergyHints.length > 0) {
    const h = synergyHints[0];
    suggestions.push(`${h.sourceLabel}: ${h.championName} activates ${h.name} (${h.current + 1}/${h.needed}).`);
  }
  const misplacedTank = board.find((u) => getChampionRole(u.defId) === 'Tank' && (u.boardPos?.row ?? 5) === 5);
  if (misplacedTank) {
    suggestions.push(`${CHAMP_BY_ID[misplacedTank.defId]?.name ?? 'Tank'} is in Row 6 — move to Row 4 frontline to shield backline.`);
  }
  const exposedRanged = board.find((u) => {
    const r = getChampionRole(u.defId);
    return (r === 'Ranged' || r === 'Mage') && (u.boardPos?.row ?? 5) === 3;
  });
  if (exposedRanged) {
    suggestions.push(`${CHAMP_BY_ID[exposedRanged.defId]?.name ?? 'Carry'} is exposed on Row 4 — pull back to Row 5–6.`);
  }

  return {
    scores: { frontline, backlineDps, defense, healingSupport, crowdControl },
    missingRoles,
    synergyHints: synergyHints.slice(0, 4),
    unusedItems: stashItems.length,
    upgradeablePairs: upgradeablePairs.slice(0, 4),
    suggestions: suggestions.slice(0, 4),
  };
}

/**
 * Returns any active traits that would lose a tier if `removeUid` leaves the board.
 */
export function getSynergyBreakWarnings(boardUnits: OwnedUnit[], removeUid: string): string[] {
  const target = boardUnits.find((u) => u.uid === removeUid);
  if (!target || !target.boardPos) return [];
  const before = getActiveTraitCounts(boardUnits);
  const after = getActiveTraitCounts(boardUnits.filter((u) => u.uid !== removeUid));
  const warnings: string[] = [];
  for (const tId of Object.keys(TRAITS) as TraitId[]) {
    const bTier = getTraitTierIndex(tId, before[tId]);
    const aTier = getTraitTierIndex(tId, after[tId]);
    if (bTier > aTier) {
      warnings.push(`${TRAITS[tId].name} (${before[tId]}→${after[tId]})`);
    }
  }
  return warnings;
}

/**
 * Non-destructive formation suggestion: assigns tanks to Row 3 (frontline center),
 * assassins to flanking columns (Row 4 edges), and ranged/mages safely to Row 5.
 * Respects locked unit UIDs!
 */
export function suggestOptimalFormation(
  boardUnits: OwnedUnit[],
  lockedUids: Set<string>
): Map<string, { row: number; col: number }> {
  const occupied = new Set<string>();
  const result = new Map<string, { row: number; col: number }>();

  for (const u of boardUnits) {
    if (lockedUids.has(u.uid) && u.boardPos) {
      occupied.add(`${u.boardPos.row},${u.boardPos.col}`);
      result.set(u.uid, { ...u.boardPos });
    }
  }

  const unlocked = boardUnits.filter((u) => !lockedUids.has(u.uid));
  const tanks = unlocked.filter((u) => getChampionRole(u.defId) === 'Tank');
  const shadows = unlocked.filter((u) => getChampionRole(u.defId) === 'Assassin');
  const carries = unlocked.filter((u) => {
    const r = getChampionRole(u.defId);
    return r === 'Ranged' || r === 'Mage';
  });

  const pickTile = (rows: number[], cols: number[]): { row: number; col: number } | null => {
    for (const r of rows) {
      for (const c of cols) {
        const k = `${r},${c}`;
        if (!occupied.has(k)) {
          occupied.add(k);
          return { row: r, col: c };
        }
      }
    }
    return null;
  };

  for (const u of tanks) {
    const pos = pickTile([3, 4, 5], [2, 3, 1, 4, 0, 5]);
    if (pos) result.set(u.uid, pos);
  }
  for (const u of shadows) {
    const pos = pickTile([4, 3, 5], [0, 5, 1, 4, 2, 3]);
    if (pos) result.set(u.uid, pos);
  }
  for (const u of carries) {
    const pos = pickTile([5, 4, 3], [0, 5, 1, 4, 2, 3]);
    if (pos) result.set(u.uid, pos);
  }

  return result;
}

/**
 * Deterministic mapping of any built/forged Crown Hex item or Vault Relic
 * into Banner Clash squad buffs + perk blessings so Armory gear works in BOTH modes!
 */
export function getBannerClashGearEffect(itemId: ItemId): {
  atkBonus: number;
  hpBonus: number;
  xpBonus: number;
  perk?: BcPerk;
  summary: string;
} {
  switch (itemId) {
    case 'sunblade':
      return { atkBonus: 4, hpBonus: 0, xpBonus: 0, perk: 'meat', summary: '+4 ATK & Meat Bone (+5 clash dmg)' };
    case 'aegis':
      return { atkBonus: 0, hpBonus: 5, xpBonus: 0, perk: 'melon', summary: '+5 HP & Melon Ward (blocks 20 dmg)' };
    case 'rabadon':
      return { atkBonus: 3, hpBonus: 2, xpBonus: 1, perk: 'horn', summary: '+3/+2, +1 XP & War Horn (+2/+1 rally)' };
    case 'stormbow':
      return { atkBonus: 3, hpBonus: 1, xpBonus: 0, perk: 'chili', summary: '+3/+1 & Chili Splash (5 back dmg)' };
    case 'lifedrinker':
      return { atkBonus: 3, hpBonus: 3, xpBonus: 0, perk: 'meat', summary: '+3/+3 & Meat Bone (+5 clash dmg)' };
    case 'titan_plate':
      return { atkBonus: 2, hpBonus: 4, xpBonus: 0, perk: 'garlic', summary: '+2/+4 & Garlic Armor (-2 dmg taken)' };
    case 'zephyr_edge':
      return { atkBonus: 4, hpBonus: 1, xpBonus: 0, perk: 'pike', summary: '+4/+1 & Iron Pike (pierces armor)' };
    case 'thorn_crown':
      return { atkBonus: 1, hpBonus: 4, xpBonus: 0, perk: 'garlic', summary: '+1/+4 & Garlic Armor (-2 dmg taken)' };
    case 'phantom_mail':
      return { atkBonus: 2, hpBonus: 3, xpBonus: 0, perk: 'melon', summary: '+2/+3 & Melon Ward (blocks 20 dmg)' };
    case 'spell_surge':
      return { atkBonus: 2, hpBonus: 2, xpBonus: 1, perk: 'horn', summary: '+2/+2 & +1 XP & War Horn rally' };
    case 'starlight_lance':
      return { atkBonus: 5, hpBonus: 2, xpBonus: 0, perk: 'pike', summary: 'Relic: +5/+2 & Iron Pike (+4 pierce)' };
    case 'reaver_axe':
      return { atkBonus: 4, hpBonus: 4, xpBonus: 0, perk: 'chili', summary: 'Relic: +4/+4 & Chili Splash' };
    case 'warden_banner':
      return { atkBonus: 1, hpBonus: 6, xpBonus: 1, perk: 'melon', summary: 'Relic: +1/+6, +1 XP & Melon Ward' };
    case 'phoenix_heart':
      return { atkBonus: 2, hpBonus: 6, xpBonus: 0, perk: 'honey', summary: 'Relic: +2/+6 & Honey Shield Bee' };
    case 'seraph_chalice':
      return { atkBonus: 2, hpBonus: 5, xpBonus: 1, perk: 'honey', summary: 'Relic: +2/+5, +1 XP & Honey Sustain' };
    case 'eclipse_crown':
      return { atkBonus: 6, hpBonus: 3, xpBonus: 0, perk: 'pike', summary: 'Relic: +6/+3 & Iron Pike' };
    case 'immortal_aegis':
      return { atkBonus: 1, hpBonus: 8, xpBonus: 0, perk: 'melon', summary: 'Relic: +1/+8 & Melon Ward' };
    case 'chronos_hour':
      return { atkBonus: 4, hpBonus: 2, xpBonus: 1, perk: 'horn', summary: 'Relic: +4/+2, +1 XP & War Horn' };
    default: {
      const def = ITEMS[itemId];
      const atk = def?.stats.ad ? Math.max(1, Math.round(def.stats.ad / 8)) : 1;
      const hp = def?.stats.hp ? Math.max(1, Math.round(def.stats.hp / 60)) : 1;
      return { atkBonus: atk, hpBonus: hp, xpBonus: 0, summary: `+${atk} ATK · +${hp} HP` };
    }
  }
}

export interface ReplayUnitEntry {
  name: string;
  defId: string;
  team: 'a' | 'b';
  star: number;
  row?: number;
  col?: number;
  damageDealt: number;
  healingDone: number;
  alive: boolean;
  items?: ItemId[];
}

export interface RoundReplaySnapshot {
  round: number;
  opponentName: string;
  winner: 'a' | 'b' | 'draw';
  hpAfter: number;
  damageTaken: number;
  totalDamageDealt: number;
  units: ReplayUnitEntry[];
  highlights: string[];
}

export interface MatchReplayRecord {
  id: string;
  game: 'crown-hex' | 'banner-clash';
  mode: string;
  date: string;
  result: string;
  rounds: RoundReplaySnapshot[];
}

const REPLAYS_KEY = 'twinforge_replays_v1';

export function loadMatchReplays(): MatchReplayRecord[] {
  try {
    const raw = localStorage.getItem(REPLAYS_KEY);
    if (!raw || raw.length > 350_000) return [];
    const parsed = stripUnsafeKeys(JSON.parse(raw));
    return Array.isArray(parsed) ? (parsed as MatchReplayRecord[]).slice(0, 15) : [];
  } catch {
    return [];
  }
}

export function saveMatchReplay(record: MatchReplayRecord): void {
  try {
    const current = loadMatchReplays();
    const trimmed: MatchReplayRecord = {
      ...record,
      rounds: record.rounds.slice(0, 20),
    };
    const next = [trimmed, ...current.filter((r) => r.id !== trimmed.id)].slice(0, 15);
    localStorage.setItem(REPLAYS_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
}

export function clearMatchReplays(): void {
  try {
    localStorage.removeItem(REPLAYS_KEY);
  } catch {
    // ignore
  }
}

export function formatTimeAgo(iso: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString();
}

export const BANNER_PERK_COMPAT_HINT: Record<BcPerk, string> = {
  none: 'No perk',
  honey: 'Summons Bee',
  garlic: '-2 hit dmg',
  meat: '+5 ATK',
  chili: '5 splash dmg',
  melon: '20 dmg ward',
  horn: '+2/+1 rally',
  pike: '+4 pierce',
};

export function getArmoryItemCount(armory: Record<string, number>): number {
  return Object.entries(armory).reduce(
    (sum, [id, q]) => sum + (q > 0 && Boolean(ITEMS[id as ItemId]) ? q : 0),
    0
  );
}

export function getItemRecommendedRoles(itemId: ItemId): string {
  if (RELIC_ITEMS.includes(itemId)) {
    if (itemId === 'seraph_chalice' || itemId === 'chronos_hour') return 'Best on Healers, Mages & Supports';
    return itemId === 'starlight_lance' || itemId === 'reaver_axe' || itemId === 'eclipse_crown'
      ? 'Best on Carries & Assassins'
      : 'Best on Frontline Tanks & Brawlers';
  }
  const st = ITEMS[itemId]?.stats;
  if (!st) return 'Versatile equipment';
  if ((st.armor ?? 0) >= 25 || (st.hp ?? 0) >= 180) return 'Best on Vanguard Tanks & Bruisers';
  if ((st.sp ?? 0) >= 0.3 || (st.startMana ?? 0) >= 20) return 'Best on Arcanist Mages & Healers';
  if ((st.as ?? 0) >= 0.2 || (st.crit ?? 0) >= 0.15) return 'Best on Rangers & Shadow Carry';
  return 'Balanced Fighter & Carry Gear';
}
