import React, { useMemo, useState } from 'react';
import {
  Award,
  Check,
  Crown,
  Flame,
  Hammer,
  Layers,
  Lock,
  Shield,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import { ACHIEVEMENT_DEFS, AI_ARCHETYPES, AchievementDef } from '../lib/packageSystems';
import { LEVEL_MILESTONES } from '../lib/progression';
import { sfx } from '../lib/audio';
import { OakenCornerRivets, OakenDivider } from './OakenAtmosphere';

interface TitleEntry {
  title: string;
  source: string;
  kind: 'default' | 'milestone' | 'achievement' | 'ladder';
  accent: string;
}

const CATEGORY_META: Record<
  AchievementDef['category'],
  { label: string; color: string; icon: React.ComponentType<{ size?: number; className?: string }> }
> = {
  combat: { label: 'Combat', color: '#F28B5B', icon: Swords },
  ladder: { label: 'Ladder', color: '#F5C758', icon: Crown },
  mastery: { label: 'Mastery', color: '#7CE8FF', icon: Flame },
  forge: { label: 'Forge', color: '#FF9E66', icon: Hammer },
  collection: { label: 'Codex', color: '#58E0AC', icon: Layers },
};

interface TrophyHallSectionProps {
  unlockedTitles: string[];
  activeTitle: string | null;
  earnedAchievements: string[];
  onSelectTitle: (title: string | null) => void;
}

export const TrophyHallSection: React.FC<TrophyHallSectionProps> = ({
  unlockedTitles,
  activeTitle,
  earnedAchievements,
  onSelectTitle,
}) => {
  const [achFilter, setAchFilter] = useState<'all' | 'earned' | 'locked'>('all');
  const [titleFilter, setTitleFilter] = useState<'all' | 'unlocked'>('all');

  const allTitles = useMemo<TitleEntry[]>(() => {
    const entries: TitleEntry[] = [
      { title: 'New Challenger', source: 'Starter Crest', kind: 'default', accent: '#C7B08F' },
    ];
    const seen = new Set<string>(['New Challenger']);
    for (const ms of LEVEL_MILESTONES) {
      if (ms.unlockTitle && !seen.has(ms.unlockTitle)) {
        seen.add(ms.unlockTitle);
        entries.push({
          title: ms.unlockTitle,
          source: `Reach Level ${ms.level}`,
          kind: 'milestone',
          accent: '#F5C758',
        });
      }
    }
    for (const ach of ACHIEVEMENT_DEFS) {
      if (ach.rewardTitle && !seen.has(ach.rewardTitle)) {
        seen.add(ach.rewardTitle);
        entries.push({
          title: ach.rewardTitle,
          source: ach.title,
          kind: 'achievement',
          accent: CATEGORY_META[ach.category].color,
        });
      }
    }
    for (const arch of AI_ARCHETYPES) {
      if (arch.rewardBadge && !seen.has(arch.rewardBadge)) {
        seen.add(arch.rewardBadge);
        entries.push({
          title: arch.rewardBadge,
          source: `Defeat ${arch.name} (Tier ${arch.tier})`,
          kind: 'ladder',
          accent: '#F5C758',
        });
      }
    }
    return entries;
  }, []);

  const visibleTitles = useMemo(() => {
    if (titleFilter === 'unlocked') {
      return allTitles.filter((t) => unlockedTitles.includes(t.title));
    }
    return allTitles;
  }, [allTitles, titleFilter, unlockedTitles]);

  const unlockedTitleCount = useMemo(
    () => allTitles.filter((t) => unlockedTitles.includes(t.title)).length,
    [allTitles, unlockedTitles]
  );

  const earnedSet = useMemo(() => new Set(earnedAchievements), [earnedAchievements]);
  const filteredAchievements = useMemo(() => {
    if (achFilter === 'earned') return ACHIEVEMENT_DEFS.filter((a) => earnedSet.has(a.id));
    if (achFilter === 'locked') return ACHIEVEMENT_DEFS.filter((a) => !earnedSet.has(a.id));
    return ACHIEVEMENT_DEFS;
  }, [achFilter, earnedSet]);

  const achPct = Math.round((earnedAchievements.length / Math.max(1, ACHIEVEMENT_DEFS.length)) * 100);
  const titlePct = Math.round((unlockedTitleCount / Math.max(1, allTitles.length)) * 100);

  return (
    <div className="space-y-6">
      <OakenDivider label="Titles & Trophy Hall" />

      {/* Carved Titles Showcase */}
      <section className="relative oaken-frame-ornate rounded-2xl p-5 sm:p-6 space-y-4">
        <OakenCornerRivets size="md" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-[#FFF4DC] flex items-center gap-2">
              <Crown size={18} className="text-[#F5C758]" />
              Carved Titles Gallery
            </h2>
            <p className="text-xs text-[#C7B79D]">
              Click any earned wooden nameplate to wear it on your Profile, Guildhall banner, and Leaderboard.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="font-mono text-xs text-[#F5C758] tabular-nums mr-1">
              {unlockedTitleCount}/{allTitles.length} ({titlePct}%)
            </span>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#140D09]/90 border border-[#E7B04B]/24 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => { sfx.parchment(); setTitleFilter('all'); }}
                className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                  titleFilter === 'all' ? 'bg-[#F5C758] text-[#151009]' : 'text-[#C7B79D] hover:text-[#FFF4DC]'
                }`}
              >
                All ({allTitles.length})
              </button>
              <button
                type="button"
                onClick={() => { sfx.parchment(); setTitleFilter('unlocked'); }}
                className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                  titleFilter === 'unlocked' ? 'bg-[#58E0AC] text-[#111510]' : 'text-[#C7B79D] hover:text-[#FFF4DC]'
                }`}
              >
                Earned ({unlockedTitleCount})
              </button>
            </div>
          </div>
        </div>

        <div className="h-2 rounded-full bg-[#120B08] border border-[#E7B04B]/22 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#DA9424] via-[#F5C758] to-[#FFE7A3] transition-all duration-500"
            style={{ width: `${titlePct}%` }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
          {visibleTitles.map((entry) => {
            const unlocked = unlockedTitles.includes(entry.title);
            const equipped = unlocked && activeTitle === entry.title;
            return (
              <button
                key={entry.title}
                type="button"
                disabled={!unlocked}
                onClick={() => {
                  if (!unlocked) return;
                  sfx.click();
                  onSelectTitle(equipped ? null : entry.title);
                }}
                className={`relative text-left px-3.5 py-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                  equipped
                    ? 'oaken-shimmer bg-gradient-to-r from-[#4A3219] to-[#2B1D10] border-[#F5C758] shadow-[0_0_20px_rgba(245,199,88,0.25)] cursor-pointer'
                    : unlocked
                    ? 'oaken-plaque oaken-plaque-interactive cursor-pointer'
                    : 'bg-[#17100B]/70 border-white/8 opacity-65 cursor-not-allowed'
                }`}
                title={unlocked ? (equipped ? 'Click to unequip title' : `Equip "${entry.title}"`) : `Unlock via: ${entry.source}`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div
                    className={`text-xs font-bold truncate ${
                      equipped ? 'text-[#FFE9AA]' : unlocked ? 'text-[#FFF4DC]' : 'text-[#9F917C]'
                    }`}
                  >
                    {entry.title}
                  </div>
                  <div className="text-[10px] font-mono truncate" style={{ color: unlocked ? entry.accent : '#7E7260' }}>
                    {unlocked
                      ? entry.kind === 'milestone'
                        ? 'Level Crest'
                        : entry.kind === 'achievement'
                        ? 'Trophy Title'
                        : entry.kind === 'ladder'
                        ? 'AI Ladder Badge'
                        : 'Starter'
                      : entry.source}
                  </div>
                </div>
                {equipped ? (
                  <span className="w-6 h-6 rounded-full oaken-wax-seal flex items-center justify-center shrink-0">
                    <Check size={12} className="text-[#FFE9AA]" />
                  </span>
                ) : unlocked ? (
                  <Sparkles size={13} className="shrink-0" style={{ color: entry.accent }} />
                ) : (
                  <Lock size={12} className="text-[#6F6454] shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Achievement Shield Wall */}
      <section className="relative oaken-plaque rounded-2xl p-5 sm:p-6 space-y-4">
        <OakenCornerRivets size="md" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-[#FFF4DC] flex items-center gap-2">
              <Trophy size={18} className="text-[#F5C758]" />
              Achievement Shield Wall
            </h2>
            <p className="text-xs text-[#C7B79D]">
              Conquer combat trials, forge relics, defeat AI archetypes, and master heroes to fill the hall.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="font-mono text-xs text-[#58E0AC] tabular-nums mr-1">
              {earnedAchievements.length}/{ACHIEVEMENT_DEFS.length} ({achPct}%)
            </span>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#140D09]/90 border border-[#E7B04B]/24 text-[11px] font-semibold">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'earned', label: 'Earned' },
                  { id: 'locked', label: 'Locked' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => { sfx.parchment(); setAchFilter(f.id); }}
                  className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                    achFilter === f.id ? 'bg-[#F5C758] text-[#151009]' : 'text-[#C7B79D] hover:text-[#FFF4DC]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="h-2 rounded-full bg-[#120B08] border border-[#E7B04B]/22 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#36D399] via-[#58E0AC] to-[#F5C758] transition-all duration-500"
            style={{ width: `${achPct}%` }}
          />
        </div>

        {filteredAchievements.length === 0 ? (
          <div className="text-center py-6 text-xs text-[#B6A58B]">
            No achievements in this filter yet — jump into an arena to carve your next shield!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredAchievements.map((ach) => {
              const earned = earnedSet.has(ach.id);
              const meta = CATEGORY_META[ach.category];
              const Icon = meta.icon;
              return (
                <div
                  key={ach.id}
                  className={`relative rounded-xl p-3.5 border flex flex-col justify-between gap-2.5 transition-all ${
                    earned
                      ? 'bg-gradient-to-br from-[#3D2B19] via-[#261A10] to-[#1A120B] border-[#F5C758]/72 shadow-[0_8px_24px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,236,184,0.2)]'
                      : 'bg-[#17100B]/75 border-white/10 opacity-78'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                        earned
                          ? 'oaken-wax-seal text-[#FFE7B3]'
                          : 'bg-[#120C08] border-white/12 text-[#7A6D5B]'
                      }`}
                    >
                      {earned ? <Shield size={17} /> : <Icon size={16} />}
                    </div>
                    <div className="min-w-0 space-y-0.5 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-[10px] font-mono uppercase tracking-wider font-bold"
                          style={{ color: earned ? meta.color : '#877965' }}
                        >
                          {meta.label}
                        </span>
                        {earned ? (
                          <span className="text-[10px] font-mono font-bold text-[#7CECC2] inline-flex items-center gap-0.5">
                            <Award size={11} /> Earned
                          </span>
                        ) : (
                          <Lock size={11} className="text-[#6F6454]" />
                        )}
                      </div>
                      <h3 className={`text-sm font-bold leading-snug ${earned ? 'text-[#FFF4DC]' : 'text-[#C4B69F]'}`}>
                        {ach.title}
                      </h3>
                      <p className="text-[11px] text-[#B8A78D] leading-snug">{ach.description}</p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/8 flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-mono">
                    <span className="text-[#CBBBA0]">
                      +{ach.rewardShards}S · +{ach.rewardXp} XP
                    </span>
                    {ach.rewardTitle && (
                      <span
                        className={`px-2 py-0.5 rounded border truncate max-w-[160px] ${
                          earned
                            ? 'bg-[#F5C758]/16 border-[#F5C758]/48 text-[#FFE4A6]'
                            : 'bg-white/4 border-white/10 text-[#9B8C76]'
                        }`}
                      >
                        Title: {ach.rewardTitle}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
