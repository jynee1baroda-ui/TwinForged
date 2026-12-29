import React, { useMemo } from 'react';
import {
  ArrowRight,
  Calendar,
  Compass,
  Crown,
  Flame,
  Hammer,
  LogIn,
  Music,
  Shield,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ASSETS } from '../lib/assets';
import { sfx } from '../lib/audio';
import {
  DailyChallengeInfo,
  getTimeUntilNextDailyReset,
  getTodayDailyChallenge,
  isDailyChallengeCompleted,
} from '../lib/dailyChallenge';
import { ACHIEVEMENT_DEFS, AI_ARCHETYPES } from '../lib/packageSystems';
import { LEVEL_MILESTONES, QUESTS } from '../lib/progression';
import { APP_VERSION } from '../lib/releaseInfo';
import { OakenCornerRivets, OakenDivider, OakenEmbers, OakenHearthGlow } from './OakenAtmosphere';

export type StartArenaId = 'crown-hex' | 'banner-clash' | 'relic-blitz';

interface StartScreenProps {
  authReady: boolean;
  signedInName: string | null;
  signedInLevel: number;
  inviteRoomCode: string | null;
  muted: boolean;
  hearthOn: boolean;
  musicOn: boolean;
  onToggleMute: () => void;
  onToggleHearth: () => void;
  onToggleMusic: () => void;
  onEnterLogin: () => void;
  onOpenLobby: () => void;
  onSelectArena: (arena: StartArenaId) => void;
  onSelectDaily: (daily: DailyChallengeInfo) => void;
}

const ARENA_CARDS: {
  id: StartArenaId;
  title: string;
  subtitle: string;
  duration: string;
  tag: string;
  accent: string;
  image: string;
  alt: string;
  hook: string;
  steps: string;
}[] = [
  {
    id: 'crown-hex',
    title: 'Crown Hex',
    subtitle: '6×6 Tactical Grid',
    duration: '~15 min',
    tag: 'Deep Strategy',
    accent: '#F5C758',
    image: ASSETS.crownHexCard,
    alt: 'Crown Hex tactical board with carved wooden miniatures',
    hook: 'Buy heroes from the shop, match 3 copies to upgrade ★Stars, equip Weapons & Relics, and win 6-tier AI Ladders or live 2v2 Co-op.',
    steps: '11 Synergies · AI Ladder · 2v2 Co-op',
  },
  {
    id: 'banner-clash',
    title: 'Banner Clash',
    subtitle: '5-Slot Bridge Duel',
    duration: '~8 min',
    tag: 'Quick Duel',
    accent: '#36D399',
    image: ASSETS.bannerClashCard,
    alt: 'Banner Clash knights clashing across a twilight bridge',
    hook: 'Line up 5 companions left-to-right (Front Lead fights first), feed Pantry food & Forge Relics, and march across the bridge.',
    steps: 'Fast Turns · Food & Relics · War Gauntlet',
  },
  {
    id: 'relic-blitz',
    title: 'Relic Blitz',
    subtitle: '5-Wave Forge Trial',
    duration: '~5 min',
    tag: 'Best First Run',
    accent: '#7CE8FF',
    image: ASSETS.relicBlitzCard,
    alt: 'Relic Blitz master anvil glowing with forged weapons',
    hook: 'Start with a ready squad—draft gear after each wave, click 2 parts on your Anvil to forge weapons or Vault Relics, and duel bosses.',
    steps: 'Live Anvil · Easy Forging · Endless Rush',
  },
];

export const StartScreen: React.FC<StartScreenProps> = ({
  authReady,
  signedInName,
  signedInLevel,
  inviteRoomCode,
  muted,
  hearthOn,
  musicOn,
  onToggleMute,
  onToggleHearth,
  onToggleMusic,
  onEnterLogin,
  onOpenLobby,
  onSelectArena,
  onSelectDaily,
}) => {
  const daily = useMemo(() => getTodayDailyChallenge(), []);
  const dailyDone = useMemo(() => isDailyChallengeCompleted(daily.dateKey), [daily.dateKey]);
  const resetCountdown = useMemo(() => getTimeUntilNextDailyReset(), []);

  const totalUniqueTitles = useMemo(
    () =>
      new Set<string>([
        'New Challenger',
        ...LEVEL_MILESTONES.map((m) => m.unlockTitle).filter((t): t is string => Boolean(t)),
        ...ACHIEVEMENT_DEFS.map((a) => a.rewardTitle).filter((t): t is string => Boolean(t)),
        ...AI_ARCHETYPES.map((a) => a.rewardBadge).filter((t): t is string => Boolean(t)),
      ]).size,
    []
  );

  return (
    <div className="relative min-h-screen w-full bg-[#120C08] text-[#F5F1E8] flex flex-col justify-between overflow-x-hidden">
      {/* Dramatic hand-carved Oaken war-table & hearth backdrop */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <img
          src={ASSETS.startHearthBg}
          alt=""
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.style.opacity = '0';
          }}
          className="w-full h-full object-cover object-center opacity-[0.84] scale-[1.02]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0E0906]/82 via-[#120B07]/42 to-[#0C0806]/96" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_78%_64%_at_50%_40%,transparent_20%,rgba(12,8,5,0.82)_100%)]" />
        <OakenHearthGlow variant="wide" />
        <OakenEmbers count={18} tone="amber" />
      </div>

      {/* Top Navigation & Account Status */}
      <header className="relative z-10 w-full max-w-[1380px] mx-auto px-5 sm:px-8 pt-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-xs text-[#D8CBB3]">
          {signedInName ? (
            <>
              <span className="font-semibold text-[#FFF4DC]">{signedInName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#F5C758]">Level {signedInLevel}</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onEnterLogin();
                }}
                className="text-[#C7B79D] hover:text-[#FFF4DC] underline-offset-4 hover:underline cursor-pointer"
              >
                Switch Account
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                sfx.click();
                onEnterLogin();
              }}
              className="inline-flex items-center gap-1.5 text-[#F5C758] hover:text-[#FFE9B0] font-semibold cursor-pointer"
            >
              <LogIn size={14} />
              Sign in with Google
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={musicOn ? 'Disable Tavern Soundtrack' : 'Enable Tavern Soundtrack'}
            title={musicOn ? 'Disable Tavern Soundtrack' : 'Enable Tavern Soundtrack'}
            aria-pressed={musicOn}
            className={`p-2.5 rounded-xl border transition-all cursor-pointer backdrop-blur-sm ${
              musicOn
                ? 'bg-[#3D2816]/90 border-[#F5C758]/70 text-[#FFE299] shadow-[0_0_16px_rgba(245,183,66,0.28)]'
                : 'bg-[#1B120C]/82 border-[#E7B04B]/26 hover:border-[#F5C758]/60 text-[#C4B49A]'
            }`}
          >
            <Music size={15} />
          </button>
          <button
            type="button"
            onClick={onToggleHearth}
            aria-label={hearthOn ? 'Disable Hearth Ambience' : 'Enable Oaken Hearth Ambience'}
            title={hearthOn ? 'Disable Hearth Ambience' : 'Enable Oaken Hearth Ambience'}
            aria-pressed={hearthOn}
            className={`p-2.5 rounded-xl border transition-all cursor-pointer backdrop-blur-sm ${
              hearthOn
                ? 'bg-[#3D2816]/90 border-[#F5C758]/70 text-[#FFE299] shadow-[0_0_16px_rgba(245,183,66,0.28)]'
                : 'bg-[#1B120C]/82 border-[#E7B04B]/26 hover:border-[#F5C758]/60 text-[#C4B49A]'
            }`}
          >
            <Flame size={15} />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title={muted ? 'Unmute audio' : 'Mute audio'}
            aria-pressed={muted}
            className="p-2.5 rounded-xl bg-[#1B120C]/82 border border-[#E7B04B]/26 hover:border-[#F5C758]/60 text-[#F5F1E8] transition-all cursor-pointer backdrop-blur-sm"
          >
            {muted ? <VolumeX size={15} className="text-[#B8A78D]" /> : <Volume2 size={15} className="text-[#F5C758]" />}
          </button>
        </div>
      </header>

      {/* Main Centerpiece Hero + Direct Click-to-Play 3-Arena Cards */}
      <main className="relative z-10 w-full max-w-[1380px] mx-auto px-5 sm:px-8 py-5 sm:py-7 flex flex-col gap-6 lg:gap-7">
        <section className="flex flex-col items-center text-center space-y-4 max-w-3xl mx-auto anim-toast-in">
          <img
            src={ASSETS.crestTwinforge}
            alt="Twinforge Arena handcrafted brass seal crest"
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.style.opacity = '0';
            }}
            className="w-22 h-22 sm:w-24 sm:h-24 rounded-3xl object-cover oaken-rune-ring anim-rune-pulse"
          />

          <div className="space-y-2">
            <div className="text-xs font-mono uppercase tracking-[0.2em] text-[#F5C758]">
              Handcrafted Oaken Auto Battler
            </div>
            <h1 className="font-display text-5xl sm:text-6xl font-bold tracking-[0.03em] text-[#FFF4DC] oaken-title-carved leading-[1.04]">
              Twinforge Arena
            </h1>
            <p className="text-sm sm:text-base text-[#E6DAC4] leading-relaxed max-w-2xl mx-auto drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
              Click any arena below to jump straight into battle—forge glowing Vault Relics, upgrade heroes, and clash solo or in live 2v2 co-op.
            </p>
          </div>

          {inviteRoomCode && (
            <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl oaken-plaque border-[#F5C758]/70 text-xs sm:text-sm text-[#FFE7AE] font-medium">
              <Users size={16} className="text-[#F5C758] shrink-0" />
              <span>
                Co-op invite ready for room <strong className="font-mono text-[#FFF4DC]">{inviteRoomCode}</strong> — sign in to join your friend.
              </span>
            </div>
          )}

          {/* Single Clean Primary Utility Action */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {signedInName ? (
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onOpenLobby();
                }}
                className="oaken-shimmer retro-cta px-7 py-3.5 rounded-2xl text-sm font-bold tracking-wide inline-flex items-center gap-2.5 cursor-pointer shadow-[0_14px_38px_rgba(231,176,75,0.3)] whitespace-nowrap"
              >
                <Compass size={17} />
                Open Guildhall Lobby (Forge, Quests &amp; Profile)
                <ArrowRight size={17} />
              </button>
            ) : (
              <button
                type="button"
                disabled={!authReady}
                onClick={() => {
                  sfx.click();
                  onEnterLogin();
                }}
                className="oaken-shimmer retro-cta px-8 py-3.5 rounded-2xl text-sm font-bold tracking-wide inline-flex items-center gap-2.5 cursor-pointer shadow-[0_14px_38px_rgba(231,176,75,0.3)] whitespace-nowrap disabled:opacity-60"
              >
                <LogIn size={17} />
                {!authReady
                  ? 'Checking Session...'
                  : inviteRoomCode
                  ? 'Sign in with Google to Join Room'
                  : 'Sign in with Google to Play'}
                <ArrowRight size={17} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[#D6C5A7]">
            <span>{ACHIEVEMENT_DEFS.length} Achievements</span>
            <span aria-hidden="true">·</span>
            <span>{totalUniqueTitles} Unlockable Titles</span>
            <span aria-hidden="true">·</span>
            <span>{QUESTS.length} Quests</span>
            <span aria-hidden="true">·</span>
            <span>Lv {LEVEL_MILESTONES[LEVEL_MILESTONES.length - 1]?.level ?? 30} Roadmap</span>
          </div>
        </section>

        <OakenDivider label="Pick an Arena to Play" />

        {/* Direct Click-to-Play 3 Arena Cards */}
        <section className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5">
            {ARENA_CARDS.map((arena) => (
              <button
                key={arena.id}
                type="button"
                onClick={() => {
                  sfx.click();
                  onSelectArena(arena.id);
                }}
                className="relative group text-left rounded-2xl overflow-hidden cursor-pointer flex flex-col oaken-plaque oaken-plaque-interactive hover:oaken-frame-ornate hover:border-[#F5C758]/80"
              >
                <div className="relative h-40 sm:h-44 w-full overflow-hidden">
                  <img
                    src={arena.image}
                    alt={arena.alt}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.style.opacity = '0';
                    }}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.07]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#160F0A] via-[#160F0A]/35 to-transparent" />
                  <div className="absolute top-3 left-3.5 right-3.5 flex items-center justify-between text-[11px] font-medium">
                    <span className="font-semibold tracking-wide drop-shadow" style={{ color: arena.accent }}>
                      {arena.tag}
                    </span>
                    <span className="font-mono text-[#EDE2CD] tabular-nums drop-shadow">
                      {arena.duration}
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
                    <div>
                      <div className="font-display text-2xl font-bold text-[#FFF4DC] oaken-title-carved leading-none">
                        {arena.title}
                      </div>
                      <div className="text-[11px] font-medium mt-1" style={{ color: arena.accent }}>
                        {arena.subtitle}
                      </div>
                    </div>
                    <span
                      className="w-9 h-9 rounded-xl bg-[#1A110B]/90 border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                      style={{ borderColor: `${arena.accent}85`, color: arena.accent }}
                    >
                      {arena.id === 'crown-hex' ? (
                        <Swords size={16} />
                      ) : arena.id === 'banner-clash' ? (
                        <Shield size={16} />
                      ) : (
                        <Hammer size={16} />
                      )}
                    </span>
                  </div>
                </div>

                <div className="relative px-4 py-3.5 space-y-3 flex-1 flex flex-col justify-between">
                  <OakenCornerRivets size="sm" />
                  <div className="space-y-2">
                    <p className="text-xs text-[#E4D7C0] leading-relaxed">
                      {arena.hook}
                    </p>
                    <div className="text-[11px] text-[#B8A78D] font-medium">
                      {arena.steps}
                    </div>
                  </div>

                  <div
                    className="pt-2.5 border-t border-[#E7B04B]/20 flex items-center justify-between text-xs font-bold"
                    style={{ color: arena.accent }}
                  >
                    <span>
                      {signedInName ? `Play ${arena.title}` : `Sign In & Play ${arena.title}`}
                    </span>
                    <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Clickable Daily Challenge Wax-Seal Strip */}
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onSelectDaily(daily);
            }}
            className="w-full text-left relative oaken-frame-ornate oaken-plaque-interactive rounded-2xl px-5 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer group"
          >
            <OakenCornerRivets size="md" />
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-9 h-9 rounded-full oaken-wax-seal flex items-center justify-center shrink-0">
                <Calendar size={15} className="text-[#FFE7B3]" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono uppercase tracking-wider text-[#F5C758] font-bold">
                    Today&apos;s Daily Challenge · Resets {resetCountdown}
                  </span>
                  <span aria-hidden="true" className="text-[#8E734E]">·</span>
                  <span className={dailyDone ? 'text-[#7CECC2] font-semibold' : 'text-[#FFE299] font-semibold'}>
                    {dailyDone ? 'Completed ✓' : `+${daily.modifier.bonusShards} Bonus Shards`}
                  </span>
                </div>
                <div className="text-sm font-semibold text-[#FFF4DC] mt-0.5">
                  {daily.modifier.name}:{' '}
                  <span className="font-normal text-[#DED0B8]">{daily.modifier.description}</span>
                </div>
              </div>
            </div>
            <span className="text-xs font-bold text-[#F5C758] inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap">
              {signedInName ? 'Play Daily Run' : 'Sign In & Play Daily'}
              <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
            </span>
          </button>
        </section>
      </main>

      {/* Handcrafted Footer Quick-Loop Strip */}
      <footer className="relative z-10 w-full max-w-[1380px] mx-auto px-5 sm:px-8 pb-5 pt-1">
        <div className="border-t border-[#E7B04B]/22 pt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#C7B79D]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span><Crown size={12} className="inline mr-1 text-[#F5C758]" />Merge 3 copies to upgrade ★Stars</span>
            <span>Tanks Front · Ranged Back</span>
            <span>Fuse 2 components to forge Vault Relics</span>
          </div>
          <span className="text-[11px] text-[#A9977D]">
            <span className="font-mono text-[#D6C5A7]">v{APP_VERSION}</span> · Google sign-in syncs saves, titles &amp; 2v2 co-op across devices.
          </span>
        </div>
      </footer>
    </div>
  );
};
