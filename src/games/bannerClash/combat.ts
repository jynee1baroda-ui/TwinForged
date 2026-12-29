import { BC_UNIT_BY_ID, nextBcUid } from './data';
import { BcBattleFrame, BcBattleUnit, BcTeamUnit, getBcLevel } from './types';

function cloneUnits(list: BcBattleUnit[]): BcBattleUnit[] {
  return list.map((u) => ({ ...u }));
}

function toBattleUnit(unit: BcTeamUnit, team: 'a' | 'b'): BcBattleUnit {
  const def = BC_UNIT_BY_ID[unit.defId];
  return {
    uid: `${team}_${unit.uid}`,
    defId: unit.defId,
    name: def?.name ?? unit.defId,
    team,
    atk: unit.atk + unit.tempAtk,
    hp: unit.hp + unit.tempHp,
    maxHp: unit.hp + unit.tempHp,
    level: getBcLevel(unit.xp),
    perk: unit.perk,
    melonCharges: unit.perk === 'melon' ? 1 : 0,
    accent: def?.accent ?? '#E5A93B',
    alive: true,
  };
}

function applyDamage(
  target: BcBattleUnit,
  raw: number,
  isAttack: boolean,
  attackerPerk?: BcBattleUnit['perk']
): { actual: number; absorbed: boolean } {
  let dmg = raw;
  if (isAttack && attackerPerk === 'meat') dmg += 3;
  if (isAttack && attackerPerk === 'pike') dmg += 2;
  let absorbed = false;
  if (target.perk === 'melon' && target.melonCharges > 0 && dmg > 0) {
    dmg = Math.max(0, dmg - 20);
    target.melonCharges = 0;
    target.perk = 'none';
    absorbed = true;
  } else if (target.perk === 'garlic' && dmg > 0) {
    dmg = Math.max(1, dmg - 2);
  }
  target.hp = Math.max(0, target.hp - dmg);
  return { actual: dmg, absorbed };
}

/**
 * Simulates the entire Banner Clash battle deterministically and returns an ordered
 * queue of animation frames so the UI can play, pause, step, or speed up smoothly.
 * Team index 0 is ALWAYS the frontline unit!
 */
export function simulateBannerClash(
  rawA: (BcTeamUnit | null)[],
  rawB: (BcTeamUnit | null)[]
): { frames: BcBattleFrame[]; winner: 'a' | 'b' | 'draw'; survivingA: number; survivingB: number } {
  let teamA: BcBattleUnit[] = rawA.filter((u): u is BcTeamUnit => u !== null).map((u) => toBattleUnit(u, 'a'));
  let teamB: BcBattleUnit[] = rawB.filter((u): u is BcTeamUnit => u !== null).map((u) => toBattleUnit(u, 'b'));

  const frames: BcBattleFrame[] = [];
  let fid = 0;

  const pushFrame = (frame: Omit<BcBattleFrame, 'id' | 'teamA' | 'teamB'>) => {
    frames.push({
      id: ++fid,
      teamA: cloneUnits(teamA),
      teamB: cloneUnits(teamB),
      ...frame,
    });
  };

  pushFrame({
    kind: 'start',
    message: 'Squads face off on the bridge!',
    floats: [],
  });

  const triggerSummon = (team: 'a' | 'b', insertIdx: number, tokenDefId: string, atk: number, hp: number, perk: BcBattleUnit['perk'] = 'none') => {
    const arr = team === 'a' ? teamA : teamB;
    if (arr.length >= 5) return;
    const def = BC_UNIT_BY_ID[tokenDefId];
    const token: BcBattleUnit = {
      uid: `${team}_tok_${nextBcUid()}`,
      defId: tokenDefId,
      name: def?.name ?? 'Token',
      team,
      atk,
      hp,
      maxHp: hp,
      level: 1,
      perk,
      melonCharges: 0,
      accent: def?.accent ?? '#E5A93B',
      alive: true,
    };
    arr.splice(Math.min(insertIdx, arr.length), 0, token);

    const floats: { uid: string; text: string; color: string }[] = [
      { uid: token.uid, text: `Summoned!`, color: '#F0BC5A' },
    ];

    // Check Elder Bear "Friend Summoned" trigger
    for (const ally of arr) {
      if (ally.alive && ally.uid !== token.uid && ally.defId === 'bc_bear') {
        const bonus = 3 * ally.level;
        token.atk += bonus;
        token.hp += bonus;
        token.maxHp += bonus;
        floats.push({ uid: token.uid, text: `+${bonus}/+${bonus}`, color: '#52D9A2' });
      }
    }

    pushFrame({
      kind: 'summon',
      message: `${token.name} enters the fray (${token.atk}/${token.hp}).`,
      actingUid: token.uid,
      floats,
    });
  };

  const processHurtTriggers = (unit: BcBattleUnit, idx: number, allies: BcBattleUnit[]) => {
    if (!unit.alive || unit.hp <= 0) return;
    if (unit.defId === 'bc_ram') {
      const gain = unit.level;
      unit.atk += gain;
      pushFrame({
        kind: 'buff',
        message: `${unit.name} grows furious (+${gain} ATK).`,
        actingUid: unit.uid,
        floats: [{ uid: unit.uid, text: `+${gain} ATK`, color: '#F0BC5A' }],
      });
    } else if (unit.defId === 'bc_badger' && allies[idx + 1]?.alive) {
      const behind = allies[idx + 1];
      const gain = 2 * unit.level;
      behind.atk += gain;
      behind.hp += gain;
      behind.maxHp += gain;
      pushFrame({
        kind: 'buff',
        message: `${unit.name} bolsters ${behind.name} (+${gain}/+${gain}).`,
        actingUid: unit.uid,
        targetUids: [behind.uid],
        floats: [{ uid: behind.uid, text: `+${gain}/+${gain}`, color: '#52D9A2' }],
      });
    }
  };

  const processFaints = () => {
    let anyFainted = true;
    let safety = 0;
    while (anyFainted && safety < 18) {
      anyFainted = false;
      safety++;

      for (const team of ['a', 'b'] as const) {
        const allies = team === 'a' ? teamA : teamB;
        const enemies = team === 'a' ? teamB : teamA;
        const deadIdx = allies.findIndex((u) => u.hp <= 0 && u.alive);
        if (deadIdx === -1) continue;

        anyFainted = true;
        const dead = allies[deadIdx];
        dead.alive = false;

        pushFrame({
          kind: 'faint',
          message: `${dead.name} faints!`,
          actingUid: dead.uid,
          floats: [{ uid: dead.uid, text: 'Faint', color: '#E06C75' }],
        });

        // Remove unit before summons / positional checks
        allies.splice(deadIdx, 1);

        // Unit Faint Abilities
        if (dead.defId === 'bc_beetle' && allies.length > 0) {
          const target = allies[Math.floor(Math.random() * allies.length)];
          const aBonus = 2 * dead.level;
          const hBonus = 1 * dead.level;
          target.atk += aBonus;
          target.hp += hBonus;
          target.maxHp += hBonus;
          pushFrame({
            kind: 'buff',
            message: `${dead.name} inspires ${target.name} (+${aBonus}/+${hBonus}).`,
            targetUids: [target.uid],
            floats: [{ uid: target.uid, text: `+${aBonus}/+${hBonus}`, color: '#52D9A2' }],
          });
        } else if (dead.defId === 'bc_cricket') {
          triggerSummon(team, deadIdx, 'tok_bee', dead.level, dead.level);
        } else if (dead.defId === 'bc_knight') {
          triggerSummon(team, deadIdx, 'tok_squire', 3 * dead.level, 3 * dead.level, 'garlic');
        } else if (dead.defId === 'bc_turtle' && allies[deadIdx]) {
          allies[deadIdx].perk = 'garlic';
          pushFrame({
            kind: 'buff',
            message: `${dead.name} grants Garlic Armor to ${allies[deadIdx].name}.`,
            targetUids: [allies[deadIdx].uid],
            floats: [{ uid: allies[deadIdx].uid, text: 'Armor!', color: '#8EC5FC' }],
          });
        } else if (dead.defId === 'bc_hedgehog') {
          const splash = 2 * dead.level;
          const floats: { uid: string; text: string; color: string }[] = [];
          const hitTargets: Array<{ unit: BcBattleUnit; teamRef: BcBattleUnit[] }> = [];
          for (const u of allies) {
            const res = applyDamage(u, splash, false);
            floats.push({ uid: u.uid, text: `-${res.actual}`, color: '#F28B82' });
            hitTargets.push({ unit: u, teamRef: allies });
          }
          for (const u of enemies) {
            const res = applyDamage(u, splash, false);
            floats.push({ uid: u.uid, text: `-${res.actual}`, color: '#F28B82' });
            hitTargets.push({ unit: u, teamRef: enemies });
          }
          pushFrame({
            kind: 'ability',
            message: `${dead.name} bursts spikes for ${splash} to all!`,
            floats,
          });
          for (const entry of hitTargets) {
            const curIdx = entry.teamRef.indexOf(entry.unit);
            if (curIdx !== -1) processHurtTriggers(entry.unit, curIdx, entry.teamRef);
          }
        }

        // Honey Perk Summon
        if (dead.perk === 'honey') {
          triggerSummon(team, deadIdx, 'tok_bee', 1, 1);
        }
      }
    }
  };

  // --- START OF BATTLE TRIGGERS ---
  for (const team of ['a', 'b'] as const) {
    const allies = team === 'a' ? teamA : teamB;
    const enemies = team === 'a' ? teamB : teamA;
    for (let i = 0; i < allies.length; i++) {
      const u = allies[i];
      if (!u.alive) continue;
      if (u.defId === 'bc_owl' && enemies.length > 0) {
        const tgtIdx = Math.floor(Math.random() * enemies.length);
        const tgt = enemies[tgtIdx];
        const res = applyDamage(tgt, 3 * u.level, false);
        pushFrame({
          kind: 'snipe',
          message: `${u.name} snipes ${tgt.name} for ${res.actual}!`,
          actingUid: u.uid,
          targetUids: [tgt.uid],
          projectile: { fromTeam: team, fromIdx: i, toTeam: team === 'a' ? 'b' : 'a', toIdx: tgtIdx, color: '#F0BC5A' },
          floats: [{ uid: tgt.uid, text: `-${res.actual}`, color: '#FFD166' }],
        });
        processHurtTriggers(tgt, tgtIdx, enemies);
        processFaints();
      } else if (u.defId === 'bc_eagle' && enemies.length > 0) {
        const picks = [...enemies].sort(() => Math.random() - 0.5).slice(0, 2);
        const floats: { uid: string; text: string; color: string }[] = [];
        for (const tgt of picks) {
          const res = applyDamage(tgt, 4 * u.level, false);
          floats.push({ uid: tgt.uid, text: `-${res.actual}`, color: '#82B9F5' });
        }
        pushFrame({
          kind: 'snipe',
          message: `${u.name} dives at ${picks.length} enemies for ${4 * u.level} each!`,
          actingUid: u.uid,
          targetUids: picks.map((p) => p.uid),
          floats,
        });
        for (const tgt of picks) {
          const curIdx = enemies.indexOf(tgt);
          if (curIdx !== -1) processHurtTriggers(tgt, curIdx, enemies);
        }
        processFaints();
      } else if (u.defId === 'bc_alchemist') {
        const strongest = [...allies].sort((a, b) => b.atk - a.atk).slice(0, 2);
        const gain = 2 * u.level;
        for (const st of strongest) st.atk += gain;
        pushFrame({
          kind: 'buff',
          message: `${u.name} brews tonics (+${gain} ATK to ${strongest.map((s) => s.name).join(' & ')}).`,
          actingUid: u.uid,
          targetUids: strongest.map((s) => s.uid),
          floats: strongest.map((s) => ({ uid: s.uid, text: `+${gain} ATK`, color: '#52D9A2' })),
        });
      } else if (u.defId === 'bc_paladin' && allies.length > 0) {
        const front = allies[0];
        if (u.level >= 2 && (front.perk === 'none' || front.perk === 'garlic')) {
          front.perk = 'melon';
          front.melonCharges = 1;
          pushFrame({
            kind: 'buff',
            message: `${u.name} wards ${front.name} with Iron Melon!`,
            actingUid: u.uid,
            targetUids: [front.uid],
            floats: [{ uid: front.uid, text: 'Melon!', color: '#7CE8FF' }],
          });
        } else if (u.level === 1 && front.perk === 'none') {
          front.perk = 'garlic';
          pushFrame({
            kind: 'buff',
            message: `${u.name} wards ${front.name} with Garlic Armor!`,
            actingUid: u.uid,
            targetUids: [front.uid],
            floats: [{ uid: front.uid, text: 'Armor!', color: '#8EC5FC' }],
          });
        } else {
          const boost = 3 * u.level;
          front.atk += boost;
          front.hp += boost;
          front.maxHp += boost;
          pushFrame({
            kind: 'buff',
            message: `${u.name} blesses ${front.name} (+${boost}/+${boost}).`,
            actingUid: u.uid,
            targetUids: [front.uid],
            floats: [{ uid: front.uid, text: `+${boost}/+${boost}`, color: '#F5C451' }],
          });
        }
      } else if (u.defId === 'bc_griffin' && enemies.length > 0) {
        const strongest = [...enemies].sort((a, b) => b.hp + b.atk - (a.hp + a.atk))[0];
        const sIdx = enemies.findIndex((e) => e.uid === strongest.uid);
        const res = applyDamage(strongest, 5 * u.level, false);
        pushFrame({
          kind: 'snipe',
          message: `${u.name} dives at ${strongest.name} for ${res.actual}!`,
          actingUid: u.uid,
          targetUids: [strongest.uid],
          projectile: { fromTeam: team, fromIdx: i, toTeam: team === 'a' ? 'b' : 'a', toIdx: Math.max(0, sIdx), color: '#7CE8FF' },
          floats: [{ uid: strongest.uid, text: `-${res.actual}`, color: '#7CE8FF' }],
        });
        processHurtTriggers(strongest, sIdx, enemies);
        processFaints();
      }
      if (u.perk === 'horn') {
        for (const al of allies) {
          al.atk += 2;
          al.hp += 1;
          al.maxHp += 1;
        }
        pushFrame({
          kind: 'buff',
          message: `${u.name} sounds the War Horn! All allies gain +2/+1.`,
          actingUid: u.uid,
          targetUids: allies.map((a) => a.uid),
          floats: allies.map((a) => ({ uid: a.uid, text: '+2/+1', color: '#F5B742' })),
        });
      }
    }
  }

  // --- MAIN CLASH LOOP ---
  let turns = 0;
  while (teamA.length > 0 && teamB.length > 0 && turns < 35) {
    turns++;
    const frontA = teamA[0];
    const frontB = teamB[0];

    // Before Attack triggers
    for (const [attacker, enemies, team] of [
      [frontA, teamB, 'a'] as const,
      [frontB, teamA, 'b'] as const,
    ]) {
      if (attacker.defId === 'bc_boar') {
        const gain = 2 * attacker.level;
        attacker.atk += gain;
        attacker.hp += gain;
        attacker.maxHp += gain;
        pushFrame({
          kind: 'buff',
          message: `${attacker.name} charges up (+${gain}/+${gain})!`,
          actingUid: attacker.uid,
          floats: [{ uid: attacker.uid, text: `+${gain}/+${gain}`, color: '#F0BC5A' }],
        });
      } else if (attacker.defId === 'bc_dragon' && enemies[1]) {
        const back = enemies[1];
        const res = applyDamage(back, 4 * attacker.level, false);
        pushFrame({
          kind: 'snipe',
          message: `${attacker.name} breathes fire onto ${back.name} (-${res.actual})!`,
          actingUid: attacker.uid,
          targetUids: [back.uid],
          projectile: { fromTeam: team, fromIdx: 0, toTeam: team === 'a' ? 'b' : 'a', toIdx: 1, color: '#E06C75' },
          floats: [{ uid: back.uid, text: `-${res.actual}`, color: '#F28B82' }],
        });
        processHurtTriggers(back, 1, enemies);
      }
    }

    processFaints();
    if (teamA.length === 0 || teamB.length === 0) break;
    const clashA = teamA[0];
    const clashB = teamB[0];

    // Simultaneous Clash!
    const dmgToB = applyDamage(clashB, clashA.atk, true, clashA.perk);
    const dmgToA = applyDamage(clashA, clashB.atk, true, clashB.perk);

    const floats: { uid: string; text: string; color: string }[] = [
      { uid: clashB.uid, text: dmgToB.absorbed ? `Blocked! -${dmgToB.actual}` : `-${dmgToB.actual}`, color: dmgToB.absorbed ? '#8EC5FC' : '#F28B82' },
      { uid: clashA.uid, text: dmgToA.absorbed ? `Blocked! -${dmgToA.actual}` : `-${dmgToA.actual}`, color: dmgToA.absorbed ? '#8EC5FC' : '#F28B82' },
    ];

    const splashB = (clashA.perk === 'chili' || clashA.perk === 'pike') ? teamB[1] ?? null : null;
    if (splashB) {
      const dmgVal = clashA.perk === 'chili' ? 5 : 4;
      const res = applyDamage(splashB, dmgVal, false);
      floats.push({ uid: splashB.uid, text: `-${res.actual} ${clashA.perk === 'pike' ? 'pierce' : 'splash'}`, color: clashA.perk === 'pike' ? '#7CE8FF' : '#F08C5A' });
    }
    const splashA = (clashB.perk === 'chili' || clashB.perk === 'pike') ? teamA[1] ?? null : null;
    if (splashA) {
      const dmgVal = clashB.perk === 'chili' ? 5 : 4;
      const res = applyDamage(splashA, dmgVal, false);
      floats.push({ uid: splashA.uid, text: `-${res.actual} ${clashB.perk === 'pike' ? 'pierce' : 'splash'}`, color: clashB.perk === 'pike' ? '#7CE8FF' : '#F08C5A' });
    }

    pushFrame({
      kind: 'clash',
      message: `${clashA.name} hits for ${dmgToB.actual} · ${clashB.name} hits for ${dmgToA.actual}.`,
      actingUid: clashA.uid,
      targetUids: [clashA.uid, clashB.uid],
      floats,
    });

    processHurtTriggers(clashA, 0, teamA);
    processHurtTriggers(clashB, 0, teamB);
    if (splashB && teamB[1]) processHurtTriggers(splashB, 1, teamB);
    if (splashA && teamA[1]) processHurtTriggers(splashA, 1, teamA);
    processFaints();
  }

  const winner: 'a' | 'b' | 'draw' =
    teamA.length > 0 && teamB.length === 0
      ? 'a'
      : teamB.length > 0 && teamA.length === 0
      ? 'b'
      : 'draw';

  pushFrame({
    kind: 'end',
    message:
      winner === 'a'
        ? `Left squad wins with ${teamA.length} surviving!`
        : winner === 'b'
        ? `Right squad wins with ${teamB.length} surviving!`
        : 'Mutual knock-out — Draw!',
    floats: [],
    winner,
  });

  return {
    frames,
    winner,
    survivingA: teamA.length,
    survivingB: teamB.length,
  };
}
