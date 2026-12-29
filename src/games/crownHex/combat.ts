import { getUnitBehaviorProfile } from '../../lib/packageSystems';
import {
  BOARD_SIZE,
  CHAMP_BY_ID,
  computeAuthoritativeUnitStats,
  getActiveTraitCounts,
  getStageBaseDamage,
  getTraitTierIndex,
  getUnitDamageValue,
} from './data';
import {
  CombatSnapshot,
  CombatUnit,
  OwnedUnit,
  PlayerDamageBreakdown,
} from './types';

function dist(a: { row: number; col: number }, b: { row: number; col: number }): number {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
}

function buildCombatUnit(
  unit: OwnedUnit,
  team: 'a' | 'b',
  mirrorEnemy: boolean,
  traitCounts: ReturnType<typeof getActiveTraitCounts>,
  augments: string[],
  boardRows: number,
  boardCols: number,
  rng: () => number
): CombatUnit {
  const def = CHAMP_BY_ID[unit.defId] ?? CHAMP_BY_ID['iron_guard'];
  const stats = computeAuthoritativeUnitStats(
    def.id,
    unit.star,
    unit.items,
    traitCounts,
    augments,
    unit.itemStars
  );

  const rawRow = unit.boardPos?.row ?? (team === 'a' ? boardRows - 2 : 1);
  const rawCol = unit.boardPos?.col ?? Math.min(boardCols - 1, 2);
  const row = mirrorEnemy ? boardRows - 1 - rawRow : rawRow;
  const col = mirrorEnemy ? boardCols - 1 - rawCol : rawCol;

  return {
    uid: `${team}_${unit.uid}`,
    defId: def.id,
    name: def.name,
    team,
    star: unit.star,
    row,
    col,
    maxHp: stats.maxHp,
    hp: stats.maxHp,
    shield: stats.shield,
    ad: stats.ad,
    as: stats.as,
    range: def.range,
    armor: stats.armor,
    mr: stats.mr,
    sp: stats.sp,
    critChance: stats.critChance,
    lifesteal: stats.lifesteal,
    thorns: stats.thorns,
    mana: Math.min(def.maxMana, stats.startMana),
    maxMana: def.maxMana,
    traits: def.traits,
    items: [...unit.items],
    itemStars: unit.itemStars ? [...unit.itemStars] : undefined,
    attackCooldown: 0.3 + rng() * 0.18,
    moveCooldown: 0.18,
    stunTimer: 0,
    hasteTimer: 0,
    alive: true,
    accent: def.accent,
    damageDealt: 0,
    damageTaken: 0,
    healingDone: 0,
    casts: 0,
    lastActionTick: -1,
    wildRegenTimer: 2,
    isShadowLeaped: false,
    behaviorProfile: getUnitBehaviorProfile(def.id),
    dodgeChance: stats.dodgeChance,
    tauntTimer: 0,
    kills: 0,
    shieldsGranted: 0,
    evades: 0,
  };
}

export interface CombatInitOptions {
  boardCols?: number;
  boardRows?: number;
  rng?: () => number;
}

export function initCombat(
  teamAUnits: OwnedUnit[],
  teamBUnits: OwnedUnit[],
  augmentsA: string[],
  augmentsB: string[],
  mirrorTeamB: boolean,
  options?: CombatInitOptions
): CombatSnapshot {
  const boardCols = options?.boardCols ?? BOARD_SIZE;
  const boardRows = options?.boardRows ?? BOARD_SIZE;
  const rng = options?.rng ?? Math.random;

  const onBoardA = teamAUnits.filter((u) => u.boardPos !== null);
  const onBoardB = teamBUnits.filter((u) => u.boardPos !== null);

  const traitsA = getActiveTraitCounts(onBoardA);
  const traitsB = getActiveTraitCounts(onBoardB);

  const unitsA = onBoardA.map((u) => buildCombatUnit(u, 'a', false, traitsA, augmentsA, boardRows, boardCols, rng));
  const unitsB = onBoardB.map((u) => buildCombatUnit(u, 'b', mirrorTeamB, traitsB, augmentsB, boardRows, boardCols, rng));

  const occupied = new Set<string>();
  const all = [...unitsA, ...unitsB];
  for (const u of all) {
    occupied.add(`${u.row},${u.col}`);
  }

  const log: string[] = [];

  // Shadow trait leap to backline at combat start
  for (const u of all) {
    const tc = u.team === 'a' ? traitsA : traitsB;
    if (u.traits.includes('shadow') && getTraitTierIndex('shadow', tc.shadow) >= 0) {
      const targetRow = u.team === 'a' ? 0 : boardRows - 1;
      for (let rOff = 0; rOff < boardRows; rOff++) {
        const tryRow = u.team === 'a' ? targetRow + rOff : targetRow - rOff;
        let placed = false;
        const colCandidates: number[] = [u.col, u.col - 1, u.col + 1];
        for (let c = 0; c < boardCols; c++) {
          if (!colCandidates.includes(c)) colCandidates.push(c);
        }
        for (const tryCol of colCandidates) {
          if (tryCol < 0 || tryCol >= boardCols) continue;
          const key = `${tryRow},${tryCol}`;
          if (!occupied.has(key)) {
            occupied.delete(`${u.row},${u.col}`);
            u.row = tryRow;
            u.col = tryCol;
            occupied.add(key);
            u.isShadowLeaped = true;
            log.push(`${u.name} slips into the shadows behind enemy lines.`);
            placed = true;
            break;
          }
        }
        if (placed) break;
      }
    }
  }

  return {
    units: all,
    elapsed: 0,
    overtime: false,
    winner: null,
    log: log.length ? log : ['Battle begins! Units engage according to tactical role.'],
    floats: [],
    projectiles: [],
    castRings: [],
    survivingA: unitsA.length,
    survivingB: unitsB.length,
    boardCols,
    boardRows,
  };
}

let eventCounter = 0;
const nextId = () => `ev_${++eventCounter}`;

function mitigateDamage(raw: number, resist: number): number {
  const reduction = resist / (100 + Math.max(0, resist));
  return Math.max(1, Math.round(raw * (1 - reduction)));
}

function dealDamage(
  attacker: CombatUnit,
  target: CombatUnit,
  raw: number,
  kind: 'physical' | 'magic' | 'true',
  isCrit: boolean,
  snap: CombatSnapshot
): number {
  if (!target.alive) return 0;
  let final = raw;
  if (kind === 'physical') final = mitigateDamage(raw, target.armor);
  else if (kind === 'magic') final = mitigateDamage(raw, target.mr);
  else final = Math.max(1, Math.round(raw));

  if (snap.overtime) final = Math.round(final * 1.75);

  let remaining = final;
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, remaining);
    target.shield -= absorbed;
    remaining -= absorbed;
  }

  target.hp = Math.max(0, target.hp - remaining);
  target.damageTaken += final;
  attacker.damageDealt += final;
  target.lastActionTick = snap.elapsed;
  target.lastActionType = 'hurt';

  // Target gains mana from taking damage
  target.mana = Math.min(target.maxMana, target.mana + Math.min(18, Math.ceil(final * 0.08)));

  // Lifesteal
  if (attacker.lifesteal > 0 && remaining > 0) {
    const heal = Math.round(remaining * attacker.lifesteal);
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
    attacker.healingDone += heal;
  }

  // Thorns reflect
  if (target.thorns > 0 && kind === 'physical' && dist(attacker, target) <= 1 && attacker.alive) {
    attacker.hp = Math.max(1, attacker.hp - target.thorns);
    attacker.damageTaken += target.thorns;
  }

  snap.floats.push({
    id: nextId(),
    row: target.row,
    col: target.col,
    text: isCrit ? `${final}!` : `${final}`,
    kind: isCrit ? 'crit' : 'dmg',
    ttl: 0.85,
  });

  const atkTag = attacker.team === 'a' ? `▲ ${attacker.name}` : `▼ ${attacker.name}`;
  const tgtTag = target.team === 'a' ? `▲ ${target.name}` : `▼ ${target.name}`;

  if (target.hp <= 0) {
    target.alive = false;
    attacker.kills += 1;
    snap.log.push(`${atkTag} defeated ${tgtTag} (${final}${isCrit ? ' CRIT' : ''} ${kind} DMG).`);
  } else if (isCrit || kind === 'magic' || kind === 'true' || final >= 90) {
    snap.log.push(
      `${atkTag} hit ${tgtTag} for ${final}${isCrit ? ' CRIT' : ''} ${kind === 'physical' ? '' : `${kind.toUpperCase()} `}DMG.`
    );
  }

  return final;
}

function healUnit(
  source: CombatUnit,
  target: CombatUnit,
  amount: number,
  snap: CombatSnapshot,
  healAmp = 1
): void {
  if (!target.alive) return;
  const chaliceMult = source.items.includes('seraph_chalice') ? 1.25 : 1;
  const actual = Math.min(target.maxHp - target.hp, Math.round(amount * healAmp * chaliceMult));
  if (actual <= 0) return;
  target.hp += actual;
  source.healingDone += actual;
  snap.floats.push({
    id: nextId(),
    row: target.row,
    col: target.col,
    text: `+${actual}`,
    kind: 'heal',
    ttl: 0.85,
  });
  if (actual >= 60) {
    const tag = target.team === 'a' ? `▲ ${target.name}` : `▼ ${target.name}`;
    snap.log.push(`${tag} healed +${actual} HP.`);
  }
}

function grantShield(source: CombatUnit, target: CombatUnit, amount: number, snap: CombatSnapshot): void {
  if (!target.alive || amount <= 0) return;
  const rounded = Math.round(amount);
  target.shield += rounded;
  source.shieldsGranted += rounded;
  snap.floats.push({
    id: nextId(),
    row: target.row,
    col: target.col,
    text: `+${rounded} SHD`,
    kind: 'shield',
    ttl: 0.85,
  });
}

function selectCombatTarget(
  u: CombatUnit,
  allies: CombatUnit[],
  enemies: CombatUnit[]
): CombatUnit {
  // Respect nearby taunting protectors first
  const taunters = enemies.filter((e) => e.tauntTimer > 0 && dist(u, e) <= Math.max(2, u.range));
  if (taunters.length > 0) {
    return taunters.sort((a, b) => dist(u, a) - dist(u, b))[0];
  }

  const inRange = enemies.filter((e) => dist(u, e) <= u.range);
  const pool = inRange.length > 0 ? inRange : enemies;

  switch (u.behaviorProfile) {
    case 'protective': {
      // Intercept threats closest to vulnerable backline/injured allies
      const vulnerable = allies.filter((a) => a.uid !== u.uid && (a.range >= 2 || a.hp / a.maxHp < 0.55));
      if (vulnerable.length > 0) {
        return [...pool].sort((a, b) => {
          const threatA = Math.min(...vulnerable.map((v) => dist(a, v)));
          const threatB = Math.min(...vulnerable.map((v) => dist(b, v)));
          return threatA + dist(u, a) * 0.45 - (threatB + dist(u, b) * 0.45);
        })[0];
      }
      break;
    }
    case 'opportunistic': {
      // Finish low-HP targets or target backline ranged threats
      return [...pool].sort((a, b) => {
        const scoreA = (a.hp / a.maxHp) * 1.4 + (a.range >= 2 ? -0.35 : 0.15) + dist(u, a) * 0.18;
        const scoreB = (b.hp / b.maxHp) * 1.4 + (b.range >= 2 ? -0.35 : 0.15) + dist(u, b) * 0.18;
        return scoreA - scoreB;
      })[0];
    }
    case 'aggressive': {
      if (inRange.length > 1) {
        // Focus highest threat (AD * AS or low armor carry) already inside range
        return [...inRange].sort((a, b) => b.ad * b.as - a.ad * a.as)[0];
      }
      break;
    }
    case 'defensive': {
      if (inRange.length > 1) {
        // Lock down fastest-attacking adjacent foes
        return [...inRange].sort((a, b) => b.as - a.as || dist(u, a) - dist(u, b))[0];
      }
      break;
    }
    case 'support':
    default:
      break;
  }

  return [...enemies].sort((a, b) => dist(u, a) - dist(u, b))[0];
}

function castAbility(
  caster: CombatUnit,
  target: CombatUnit,
  allies: CombatUnit[],
  enemies: CombatUnit[],
  snap: CombatSnapshot,
  healAmp = 1
): void {
  const def = CHAMP_BY_ID[caster.defId];
  const power = caster.sp;
  const s = caster.star;
  caster.mana = 0;
  caster.casts += 1;
  caster.lastActionTick = snap.elapsed;
  caster.lastActionType = 'cast';
  caster.lastTargetPos = { row: target.row, col: target.col };

  snap.castRings.push({
    id: nextId(),
    row: caster.row,
    col: caster.col,
    color: caster.accent,
    ttl: 0.55,
  });
  snap.floats.push({
    id: nextId(),
    row: caster.row,
    col: caster.col,
    text: def?.abilityName ?? 'Skill',
    kind: 'cast',
    ttl: 0.9,
  });
  snap.log.push(`${caster.name} casts ${def?.abilityName ?? 'Skill'}!`);

  const val = (t1: number, t2: number, t3: number) => {
    const base = s === 1 ? t1 : s === 2 ? t2 : s === 3 ? t3 : s === 4 ? t3 * 1.65 : t3 * 2.55;
    return Math.round(base * power);
  };

  switch (caster.defId) {
    case 'iron_guard': {
      const sh = val(220, 360, 620);
      grantShield(caster, caster, sh, snap);
      caster.tauntTimer = 2.6;
      snap.floats.push({ id: nextId(), row: caster.row, col: caster.col, text: 'TAUNT', kind: 'cast', ttl: 0.7 });
      break;
    }
    case 'oak_archer': {
      for (let i = 0; i < 2; i++) {
        snap.projectiles.push({
          id: nextId(),
          fromRow: caster.row,
          fromCol: caster.col,
          toRow: target.row,
          toCol: target.col,
          color: '#54C28E',
          kind: 'arrow',
          ttl: 0.25,
        });
        dealDamage(caster, target, Math.round(caster.ad * 1.3 * power), 'physical', false, snap);
      }
      break;
    }
    case 'ember_initiate': {
      snap.projectiles.push({
        id: nextId(),
        fromRow: caster.row,
        fromCol: caster.col,
        toRow: target.row,
        toCol: target.col,
        color: '#F07C41',
        kind: 'orb',
        ttl: 0.3,
      });
      dealDamage(caster, target, val(170, 280, 480), 'magic', false, snap);
      break;
    }
    case 'alley_blade': {
      dealDamage(caster, target, Math.round(caster.ad * 2.2 * power), 'physical', true, snap);
      healUnit(caster, caster, caster.maxHp * 0.12, snap, healAmp);
      break;
    }
    case 'crimson_fencer': {
      dealDamage(caster, target, Math.round(caster.ad * 1.95 * power), 'physical', true, snap);
      grantShield(caster, caster, val(150, 260, 460), snap);
      break;
    }
    case 'stone_bruiser': {
      const dmg = val(145, 240, 430);
      for (const e of enemies) {
        if (dist(caster, e) <= 2) {
          dealDamage(caster, e, dmg, 'magic', false, snap);
          e.stunTimer = Math.max(e.stunTimer, 1.2);
          snap.floats.push({ id: nextId(), row: e.row, col: e.col, text: 'STUN', kind: 'stun', ttl: 0.7 });
        }
      }
      break;
    }
    case 'thorn_druid': {
      const injured = [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, 2);
      const amt = val(190, 320, 560);
      for (const al of injured) {
        if (al.hp < al.maxHp * 0.98) {
          healUnit(caster, al, amt, snap, healAmp);
        } else {
          grantShield(caster, al, amt * 0.55, snap);
        }
      }
      break;
    }
    case 'dawn_cleric': {
      const injured = [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, 2);
      const healAmt = val(170, 285, 490);
      for (const al of injured) {
        if (al.hp < al.maxHp * 0.98) {
          healUnit(caster, al, healAmt, snap, healAmp);
        } else {
          grantShield(caster, al, healAmt * 0.65, snap);
        }
      }
      snap.projectiles.push({
        id: nextId(),
        fromRow: caster.row,
        fromCol: caster.col,
        toRow: target.row,
        toCol: target.col,
        color: '#6CF2BA',
        kind: 'orb',
        ttl: 0.28,
      });
      dealDamage(caster, target, val(125, 210, 360), 'magic', false, snap);
      break;
    }
    case 'runic_sentinel': {
      const sh = val(190, 320, 550);
      grantShield(caster, caster, sh, snap);
      const needy = [...allies]
        .filter((a) => a.uid !== caster.uid)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)
        .slice(0, 2);
      for (const al of needy) {
        grantShield(caster, al, sh * 0.75, snap);
      }
      const shock = val(110, 185, 320);
      for (const e of enemies) {
        if (dist(caster, e) <= 1) dealDamage(caster, e, shock, 'magic', false, snap);
      }
      break;
    }
    case 'gale_marksman': {
      caster.hasteTimer = 4.0;
      snap.projectiles.push({
        id: nextId(),
        fromRow: caster.row,
        fromCol: caster.col,
        toRow: target.row,
        toCol: target.col,
        color: '#5FC4B0',
        kind: 'arrow',
        ttl: 0.25,
      });
      dealDamage(caster, target, Math.round(caster.ad * 1.75 * power), 'physical', true, snap);
      break;
    }
    case 'viper_stalker': {
      dealDamage(caster, target, val(210, 340, 590), 'true', true, snap);
      break;
    }
    case 'bastion_paladin': {
      const sh = val(290, 480, 840);
      grantShield(caster, caster, sh, snap);
      // Protect lowest-HP or ranged ally in need
      const protectTarget = allies
        .filter((a) => a.uid !== caster.uid)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || dist(caster, a) - dist(caster, b))[0];
      if (protectTarget) {
        grantShield(caster, protectTarget, sh, snap);
      }
      dealDamage(caster, target, val(120, 210, 380), 'physical', false, snap);
      break;
    }
    case 'frost_mage': {
      const dmg = val(210, 350, 610);
      snap.projectiles.push({
        id: nextId(),
        fromRow: caster.row,
        fromCol: caster.col,
        toRow: target.row,
        toCol: target.col,
        color: '#82B9F5',
        kind: 'orb',
        ttl: 0.35,
      });
      for (const e of enemies) {
        if (dist(target, e) <= 2) {
          dealDamage(caster, e, dmg, 'magic', false, snap);
          e.stunTimer = Math.max(e.stunTimer, 1.4);
          snap.floats.push({ id: nextId(), row: e.row, col: e.col, text: 'FROZEN', kind: 'stun', ttl: 0.75 });
        }
      }
      break;
    }
    case 'timber_colossus': {
      healUnit(caster, caster, val(260, 440, 760), snap, healAmp);
      for (const e of enemies) {
        if (dist(caster, e) <= 1) dealDamage(caster, e, val(160, 260, 460), 'magic', false, snap);
      }
      break;
    }
    case 'chrono_scholar': {
      for (const al of allies) {
        if (dist(caster, al) <= 2) {
          al.hasteTimer = Math.max(al.hasteTimer, 3.5);
          if (al.uid !== caster.uid) {
            snap.floats.push({ id: nextId(), row: al.row, col: al.col, text: 'HASTE', kind: 'cast', ttl: 0.6 });
          }
        }
      }
      const dmg = val(205, 340, 600);
      snap.projectiles.push({
        id: nextId(),
        fromRow: caster.row,
        fromCol: caster.col,
        toRow: target.row,
        toCol: target.col,
        color: '#7CE8FF',
        kind: 'orb',
        ttl: 0.3,
      });
      for (const e of enemies) {
        if (dist(target, e) <= 1) dealDamage(caster, e, dmg, 'magic', false, snap);
      }
      break;
    }
    case 'storm_caller': {
      const arcs = [...enemies].sort((a, b) => dist(target, a) - dist(target, b)).slice(0, 3);
      const dmg = val(195, 320, 560);
      for (const e of arcs) {
        snap.projectiles.push({
          id: nextId(),
          fromRow: caster.row,
          fromCol: caster.col,
          toRow: e.row,
          toCol: e.col,
          color: '#F0C95A',
          kind: 'beam',
          ttl: 0.3,
        });
        dealDamage(caster, e, dmg, 'magic', false, snap);
      }
      break;
    }
    case 'night_reaper': {
      for (const e of enemies) {
        if (dist(caster, e) <= 1) {
          const execute = e.hp / e.maxHp < 0.4 ? 1.55 : 1;
          dealDamage(caster, e, Math.round(caster.ad * 2.6 * execute * power), 'physical', true, snap);
        }
      }
      break;
    }
    case 'sun_titan': {
      grantShield(caster, caster, val(380, 620, 1100), snap);
      caster.tauntTimer = 2.2;
      for (const e of enemies) {
        if (dist(caster, e) <= 2) dealDamage(caster, e, val(260, 430, 760), 'magic', false, snap);
      }
      break;
    }
    case 'void_arcanist': {
      const dmg = val(340, 560, 980);
      snap.projectiles.push({
        id: nextId(),
        fromRow: caster.row,
        fromCol: caster.col,
        toRow: target.row,
        toCol: target.col,
        color: '#9B7BF0',
        kind: 'orb',
        ttl: 0.35,
      });
      for (const e of enemies) {
        if (dist(target, e) <= 1) dealDamage(caster, e, dmg, 'magic', false, snap);
      }
      break;
    }
    case 'fenrir_alpha': {
      caster.hasteTimer = 4.5;
      for (const al of allies) {
        if (dist(caster, al) <= 2) {
          al.hasteTimer = Math.max(al.hasteTimer, 3.5);
          if (al.uid !== caster.uid) {
            snap.floats.push({ id: nextId(), row: al.row, col: al.col, text: 'HASTE', kind: 'cast', ttl: 0.65 });
          }
        }
      }
      dealDamage(caster, target, Math.round(caster.ad * 1.9 * power), 'physical', true, snap);
      break;
    }
    case 'creep_dragon': {
      const dmg = val(150, 220, 340);
      for (const e of enemies) {
        if (dist(caster, e) <= 2) dealDamage(caster, e, dmg, 'magic', false, snap);
      }
      break;
    }
    case 'citadel_warden': {
      const sh = val(260, 420, 740);
      grantShield(caster, caster, sh, snap);
      caster.tauntTimer = 2.0;
      dealDamage(caster, target, Math.round(caster.ad * 2.3 * power), 'physical', true, snap);
      target.stunTimer = Math.max(target.stunTimer, 1.2);
      snap.floats.push({ id: nextId(), row: target.row, col: target.col, text: 'STUN', kind: 'stun', ttl: 0.7 });
      break;
    }
    case 'sky_valkyrie': {
      caster.hasteTimer = 3.5;
      const targets = [...enemies].sort((a, b) => dist(caster, a) - dist(caster, b)).slice(0, 3);
      const dmg = val(240, 390, 690);
      for (const e of targets) {
        snap.projectiles.push({
          id: nextId(),
          fromRow: caster.row,
          fromCol: caster.col,
          toRow: e.row,
          toCol: e.col,
          color: '#7CE8FF',
          kind: 'beam',
          ttl: 0.35,
        });
        dealDamage(caster, e, dmg, 'magic', false, snap);
      }
      break;
    }
    case 'astral_valiant': {
      const sh = val(240, 400, 700);
      grantShield(caster, caster, sh, snap);
      for (const al of allies) {
        if (al.uid !== caster.uid && dist(caster, al) <= 2) {
          grantShield(caster, al, sh * 0.65, snap);
        }
      }
      for (const e of enemies) {
        if (dist(caster, e) <= 1) {
          dealDamage(caster, e, Math.round(caster.ad * 2.4 * power), 'physical', true, snap);
        }
      }
      break;
    }
    case 'creep_sovereign': {
      const sh = val(380, 560, 820);
      grantShield(caster, caster, sh, snap);
      const dmg = val(185, 290, 460);
      for (const e of enemies) {
        if (dist(caster, e) <= 3) dealDamage(caster, e, dmg, 'magic', false, snap);
      }
      break;
    }
    default: {
      dealDamage(caster, target, Math.round(caster.ad * 1.6), 'physical', false, snap);
      break;
    }
  }
}

export function stepCombat(
  prev: CombatSnapshot,
  dt: number,
  traitsA: ReturnType<typeof getActiveTraitCounts>,
  traitsB: ReturnType<typeof getActiveTraitCounts>,
  rng: () => number = Math.random
): { snapshot: CombatSnapshot; soundEvents: ('hit' | 'crit' | 'cast' | 'heal' | 'faint')[] } {
  const soundEvents: ('hit' | 'crit' | 'cast' | 'heal' | 'faint')[] = [];
  if (prev.winner) return { snapshot: prev, soundEvents };
  const boardCols = prev.boardCols ?? BOARD_SIZE;
  const boardRows = prev.boardRows ?? BOARD_SIZE;

  const snap: CombatSnapshot = {
    ...prev,
    elapsed: prev.elapsed + dt,
    overtime: prev.elapsed + dt >= 30,
    units: prev.units.map((u) => ({ ...u })),
    floats: prev.floats.map((f) => ({ ...f, ttl: f.ttl - dt })).filter((f) => f.ttl > 0),
    projectiles: prev.projectiles.map((p) => ({ ...p, ttl: p.ttl - dt })).filter((p) => p.ttl > 0),
    castRings: prev.castRings.map((c) => ({ ...c, ttl: c.ttl - dt })).filter((c) => c.ttl > 0),
    log: [...prev.log],
  };

  const occupied = new Set<string>();
  for (const u of snap.units) {
    if (u.alive) occupied.add(`${u.row},${u.col}`);
  }

  const menderTierA = getTraitTierIndex('mender', traitsA.mender);
  const menderTierB = getTraitTierIndex('mender', traitsB.mender);
  const healAmpA = menderTierA >= 1 ? 1.4 : menderTierA === 0 ? 1.18 : 1;
  const healAmpB = menderTierB >= 1 ? 1.4 : menderTierB === 0 ? 1.18 : 1;

  // Periodic Mender pulse every 3s heals the most-injured teammate on teams with Mender active
  if (Math.floor(prev.elapsed / 3) < Math.floor(snap.elapsed / 3)) {
    for (const [teamKey, tier, amp] of [
      ['a', menderTierA, healAmpA] as const,
      ['b', menderTierB, healAmpB] as const,
    ]) {
      if (tier < 0) continue;
      const menderUnits = snap.units.filter((x) => x.alive && x.team === teamKey && x.traits.includes('mender'));
      const injured = snap.units
        .filter((x) => x.alive && x.team === teamKey && x.hp < x.maxHp)
        .sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0];
      if (menderUnits.length > 0 && injured) {
        healUnit(menderUnits[0], injured, tier >= 1 ? 95 : 40, snap, amp);
        soundEvents.push('heal');
      }
    }
  }

  for (const u of snap.units) {
    if (!u.alive) continue;

    // Wild trait regen
    const tc = u.team === 'a' ? traitsA : traitsB;
    const uHealAmp = u.team === 'a' ? healAmpA : healAmpB;
    const wTier = getTraitTierIndex('wild', tc.wild);
    if (wTier >= 0 && u.traits.includes('wild')) {
      u.wildRegenTimer -= dt;
      if (u.wildRegenTimer <= 0) {
        u.wildRegenTimer = 2.0;
        const healAmt = wTier >= 2 ? 175 : wTier === 1 ? 85 : 35;
        healUnit(u, u, healAmt, snap, uHealAmp);
      }
    }

    if (u.hasteTimer > 0) u.hasteTimer = Math.max(0, u.hasteTimer - dt);
    if (u.tauntTimer > 0) u.tauntTimer = Math.max(0, u.tauntTimer - dt);
    if (u.stunTimer > 0) {
      u.stunTimer = Math.max(0, u.stunTimer - dt);
      continue;
    }

    const allies = snap.units.filter((x) => x.alive && x.team === u.team);
    const enemies = snap.units.filter((x) => x.alive && x.team !== u.team);
    if (enemies.length === 0) continue;

    const target = selectCombatTarget(u, allies, enemies);
    const d = dist(u, target);

    // Ranged unit spacing: if an adjacent enemy threatens (d === 1), kite 1 tile back if still in range
    if (u.range >= 2 && d === 1 && u.moveCooldown <= 0) {
      const stepBackDirs: [number, number][] = [
        [u.row + Math.sign(u.row - target.row || (u.team === 'a' ? 1 : -1)), u.col],
        [u.row, u.col + 1],
        [u.row, u.col - 1],
      ];
      let kited = false;
      for (const [nr, nc] of stepBackDirs) {
        if (nr < 0 || nr >= boardRows || nc < 0 || nc >= boardCols) continue;
        const key = `${nr},${nc}`;
        const newDist = Math.abs(nr - target.row) + Math.abs(nc - target.col);
        if (!occupied.has(key) && newDist > d && newDist <= u.range) {
          occupied.delete(`${u.row},${u.col}`);
          u.row = nr;
          u.col = nc;
          occupied.add(key);
          u.moveCooldown = 0.85;
          kited = true;
          break;
        }
      }
      if (kited) continue;
    }

    if (d <= u.range) {
      const effectiveAS = u.as * (u.hasteTimer > 0 ? 1.55 : 1) * (snap.overtime ? 1.8 : 1);
      u.attackCooldown -= dt;
      if (u.attackCooldown <= 0) {
        u.attackCooldown = 1 / Math.max(0.3, effectiveAS);

        // Conditional cast: pure healers wait to cast if allies are still untouched unless enemies are close
        const alliesHealthy =
          u.defId === 'thorn_druid' && allies.every((a) => a.hp >= a.maxHp * 0.96);
        const shouldCast = u.mana >= u.maxMana && (!alliesHealthy || d <= 2);

        if (shouldCast) {
          castAbility(u, target, allies, enemies, snap, uHealAmp);
          soundEvents.push('cast');
        } else {
          // Evasion check (boosted slightly when hastened)
          const effectiveDodge = Math.min(0.45, target.dodgeChance + (target.hasteTimer > 0 ? 0.08 : 0));
          u.mana = Math.min(u.maxMana, u.mana + 12);
          u.lastActionTick = snap.elapsed;
          u.lastActionType = 'attack';
          u.lastTargetPos = { row: target.row, col: target.col };

          if (u.range >= 2) {
            snap.projectiles.push({
              id: nextId(),
              fromRow: u.row,
              fromCol: u.col,
              toRow: target.row,
              toCol: target.col,
              color: u.accent,
              kind: 'arrow',
              ttl: 0.22,
            });
          }

          if (effectiveDodge > 0 && rng() < effectiveDodge) {
            target.evades += 1;
            snap.floats.push({
              id: nextId(),
              row: target.row,
              col: target.col,
              text: 'EVADE',
              kind: 'miss',
              ttl: 0.75,
            });
            snap.log.push(`${target.name} evaded ${u.name}'s strike!`);
          } else {
            const isCrit = rng() < u.critChance;
            const dmg = Math.round(u.ad * (isCrit ? 1.65 : 1));
            const wasAlive = target.alive;
            dealDamage(u, target, dmg, 'physical', isCrit, snap);
            soundEvents.push(isCrit ? 'crit' : 'hit');
            if (wasAlive && !target.alive) soundEvents.push('faint');
          }
        }
      }
    } else {
      u.moveCooldown -= dt;
      if (u.moveCooldown <= 0) {
        u.moveCooldown = snap.overtime ? 0.35 : 0.56;
        const dr = Math.sign(target.row - u.row);
        const dc = Math.sign(target.col - u.col);
        const candidates: [number, number][] = [];
        if (Math.abs(target.row - u.row) >= Math.abs(target.col - u.col)) {
          if (dr !== 0) candidates.push([u.row + dr, u.col]);
          if (dc !== 0) candidates.push([u.row, u.col + dc]);
        } else {
          if (dc !== 0) candidates.push([u.row, u.col + dc]);
          if (dr !== 0) candidates.push([u.row + dr, u.col]);
        }
        // Smart sidestep fallback around allied blockers toward target
        const altMoves: [number, number][] = [
          [u.row + 1, u.col],
          [u.row - 1, u.col],
          [u.row, u.col + 1],
          [u.row, u.col - 1],
        ];
        altMoves.sort(
          (a, b) =>
            Math.abs(a[0] - target.row) +
            Math.abs(a[1] - target.col) -
            (Math.abs(b[0] - target.row) + Math.abs(b[1] - target.col))
        );
        candidates.push(...altMoves);

        for (const [nr, nc] of candidates) {
          if (nr < 0 || nr >= boardRows || nc < 0 || nc >= boardCols) continue;
          const key = `${nr},${nc}`;
          if (!occupied.has(key)) {
            occupied.delete(`${u.row},${u.col}`);
            u.row = nr;
            u.col = nc;
            occupied.add(key);
            break;
          }
        }
      }
    }
  }

  const aliveA = snap.units.filter((u) => u.alive && u.team === 'a').length;
  const aliveB = snap.units.filter((u) => u.alive && u.team === 'b').length;
  snap.survivingA = aliveA;
  snap.survivingB = aliveB;

  if (aliveA === 0 && aliveB === 0) {
    snap.winner = 'draw';
    snap.log.push('Both armies fell! Round ends in a draw.');
  } else if (aliveB === 0) {
    snap.winner = 'a';
  } else if (aliveA === 0) {
    snap.winner = 'b';
  } else if (snap.elapsed >= 48) {
    const hpA = snap.units.filter((u) => u.team === 'a').reduce((s, u) => s + (u.alive ? u.hp : 0), 0);
    const hpB = snap.units.filter((u) => u.team === 'b').reduce((s, u) => s + (u.alive ? u.hp : 0), 0);
    snap.winner = hpA >= hpB ? 'a' : 'b';
    snap.log.push('Overtime expired — winner decided by remaining health!');
  }

  if (snap.log.length > 40) snap.log = snap.log.slice(-40);
  return { snapshot: snap, soundEvents };
}

export function calculatePlayerDamage(
  snap: CombatSnapshot,
  round: number,
  loserTeam: 'a' | 'b',
  loserName: string,
  previousHp: number
): PlayerDamageBreakdown {
  const winners = snap.units.filter((u) => u.alive && u.team !== loserTeam);
  const baseStageDamage = getStageBaseDamage(round);
  const unitBreakdown = winners.map((u) => {
    const cost = CHAMP_BY_ID[u.defId]?.cost ?? 1;
    return {
      name: u.name,
      star: u.star,
      cost,
      damage: getUnitDamageValue(cost, u.star),
    };
  });
  const totalUnitDmg = unitBreakdown.reduce((s, u) => s + u.damage, 0);
  const totalDamage = baseStageDamage + totalUnitDmg;
  const newHp = Math.max(0, previousHp - totalDamage);
  return {
    loserTeam,
    loserName,
    baseStageDamage,
    unitBreakdown,
    totalDamage,
    previousHp,
    newHp,
  };
}
