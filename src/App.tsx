import type { ComponentType } from 'react';
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Cloud,
  CloudOff,
  Eye,
  Flame,
  HelpCircle,
  Loader2,
  Music,
  Search,
  Volume2,
  VolumeX,
  Monitor,
} from 'lucide-react';
import { AccountModal } from './components/AccountModal';
import { DesktopLauncherModal } from './components/DesktopLauncherModal';
import { AuthGateScreen } from './components/AuthGateScreen';
import { CaptionOverlay } from './components/CaptionOverlay';
import { CoopModal } from './components/CoopModal';
import { GlobalSearchModal, QuickDestination } from './components/GlobalSearchModal';
import { LobbyView } from './components/LobbyView';
import { OnboardingModal } from './components/OnboardingModal';
import { OnlineDuelModal, PvpGameMode } from './components/OnlineDuelModal';
import { ReleaseSupportModal } from './components/ReleaseSupportModal';
import { SafetyModal } from './components/SafetyModal';
import { SaveLoadModal } from './components/SaveLoadModal';
import { StartArenaId, StartScreen } from './components/StartScreen';
import { usePlayer } from './context/PlayerContext';
import { BannerClashGame } from './games/bannerClash/BannerClashGame';
import { CoopDoubleBoardGame, type CoopLaunchConfig } from './games/crownHex/CoopDoubleBoardGame';
import { CrownHexGame } from './games/crownHex/CrownHexGame';
import { RelicBlitzGame } from './games/relicBlitz/RelicBlitzGame';
import { ASSETS } from './lib/assets';
import { sfx } from './lib/audio';
import { CoopPartnerMode } from './lib/coop';
import { DailyChallengeInfo, getTodayDailyChallenge } from './lib/dailyChallenge';
import { CloudCoopRoomSummary } from './lib/coopPersistence';
import { STRATEGIC_CHALLENGES } from './lib/packageSystems';
import { LEVEL_MILESTONES, QUESTS, getQuestMetricValue } from './lib/progression';

const CHUNK_RELOAD_KEY = 'tf_chunk_reload_at';

function lazyWithRetry<T extends ComponentType<any>>(
  loader: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await loader();
      } catch (err) {
        lastError = err;
        await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
      }
    }
    try {
      const lastReload = Number(window.sessionStorage.getItem(CHUNK_RELOAD_KEY) || '0');
      if (!lastReload || Date.now() - lastReload > 15000) {
        window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
        window.location.reload();
        return new Promise<{ default: T }>(() => {});
      }
    } catch {
      // ignore storage access issues
    }
    throw lastError;
  });
}

const ProgressionView = lazyWithRetry(() =>
  import('./components/ProgressionView').then((m) => ({ default: m.ProgressionView }))
);
const CodexView = lazyWithRetry(() =>
  import('./components/CodexView').then((m) => ({ default: m.CodexView }))
);
const RecordsView = lazyWithRetry(() =>
  import('./components/RecordsView').then((m) => ({ default: m.RecordsView }))
);
import { formatKeyLabel } from './lib/preferences';
import {
  BannerClashSaveData,
  CrownHexSaveData,
  PersistentStats,
  SaveSlotEntry,
  clearStats,
  loadAllSaveSlots,
  loadStats,
} from './lib/storage';

type View = 'lobby' | 'crown-hex' | 'coop-double' | 'banner-clash' | 'relic-blitz' | 'progression' | 'codex' | 'records';

const NAV_ITEMS: { id: View; label: string }[] = [
  { id: 'lobby', label: 'Lobby' },
  { id: 'crown-hex', label: 'Crown Hex' },
  { id: 'banner-clash', label: 'Banner Clash' },
  { id: 'relic-blitz', label: 'Relic Blitz' },
  { id: 'progression', label: 'Forge' },
  { id: 'codex', label: 'Codex' },
  { id: 'records', label: 'Profile' },
];

export default function App() {
  const {
    authReady,
    user,
    progression,
    preferences,
    updatePreferences,
    sync,
    retryCloudSync,
    statusBanner,
    clearStatusBanner,
    signIn,
    signOut,
  } = usePlayer();

  const [entryStage, setEntryStage] = useState<'start' | 'login' | 'game'>('start');
  const [view, setView] = useState<View>('lobby');
  const [autoStartMode, setAutoStartMode] = useState<'solo' | 'versus' | 'siege' | 'gauntlet' | 'ladder' | null>(null);
  const [dailyChallenge, setDailyChallenge] = useState<DailyChallengeInfo | null>(null);
  const [loadedChSave, setLoadedChSave] = useState<CrownHexSaveData | null>(null);
  const [loadedBcSave, setLoadedBcSave] = useState<BannerClashSaveData | null>(null);
  const [saveKeyCounter, setSaveKeyCounter] = useState(0);
  const [showGlobalLoadModal, setShowGlobalLoadModal] = useState(false);
  const [showCoopModal, setShowCoopModal] = useState(false);
  const [showPvpModal, setShowPvpModal] = useState(false);
  const [showSafetyModal, setShowSafetyModal] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showDesktopLauncherModal, setShowDesktopLauncherModal] = useState(false);
  const [accountModalTab, setAccountModalTab] = useState<'account' | 'backups' | 'access' | null>(null);
  const [supportModalTab, setSupportModalTab] = useState<'changelog' | 'report' | 'diagnostics' | null>(null);
  const [progTab, setProgTab] = useState<'overview' | 'quests' | 'challenges' | 'collection' | 'forge' | 'armory' | 'workshop'>('overview');
  const [recordsTab, setRecordsTab] = useState<'profile' | 'community'>('profile');
  const [autoCoopAlly, setAutoCoopAlly] = useState(false);
  const [coopLaunch, setCoopLaunch] = useState<CoopLaunchConfig | null>(null);
  const [onlineDuelChallenge, setOnlineDuelChallenge] = useState<{
    game: PvpGameMode;
    roomCode: string;
    opponentName: string;
  } | null>(null);
  const [pendingStartTarget, setPendingStartTarget] = useState<{
    arena: StartArenaId;
    daily?: DailyChallengeInfo | null;
  } | null>(null);

  const [stats, setStats] = useState<PersistentStats>(() => loadStats());
  const [savesTick, setSavesTick] = useState(0);
  const pendingInviteHandledRef = useRef(false);
  const inviteRoomCode = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const code = (params.get('room') ?? '').trim().toUpperCase();
    return /^TF-([A-Z0-9]{4}|[A-Z0-9]{8})$/.test(code) ? code : null;
  }, []);

  const muted = preferences.audio.muted;
  const hearthOn = !muted && preferences.audio.ambientVolume > 0.05;
  const musicOn = !muted && preferences.audio.musicVolume > 0.05;

  // Keep Tavern Hearth soundtrack active on menus, lobby, codex, forge, and profile
  useEffect(() => {
    if (
      entryStage !== 'game' ||
      view === 'lobby' ||
      view === 'progression' ||
      view === 'codex' ||
      view === 'records'
    ) {
      sfx.setMusicScene('hearth');
    }
  }, [entryStage, view]);

  // Automatically enter the game (and any clicked arena) after signing in from the Log In screen
  useEffect(() => {
    if (authReady && user && entryStage === 'login') {
      if (pendingStartTarget) {
        setAutoStartMode(pendingStartTarget.daily ? 'solo' : null);
        setDailyChallenge(pendingStartTarget.daily ?? null);
        setAutoCoopAlly(false);
        setLoadedChSave(null);
        setLoadedBcSave(null);
        setView(pendingStartTarget.arena);
        setPendingStartTarget(null);
      }
      setEntryStage('game');
    }
  }, [authReady, user, entryStage, pendingStartTarget]);

  // If a signed-out user returns while in game stage, route back to login cleanly
  useEffect(() => {
    if (authReady && !user && entryStage === 'game') {
      setEntryStage('login');
    }
  }, [authReady, user, entryStage]);

  // Support one-click ?room=TF-XXXXXXXX invite links (joins cleanly after Google sign-in; legacy TF-XXXX accepted)
  useEffect(() => {
    if (!authReady || !user || pendingInviteHandledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const code = (params.get('room') ?? '').trim().toUpperCase();
    if (!/^TF-([A-Z0-9]{4}|[A-Z0-9]{8})$/.test(code)) return;
    pendingInviteHandledRef.current = true;
    params.delete('room');
    const nextSearch = params.toString();
    const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);
    setCoopLaunch({
      kind: 'join',
      code,
      name: progression.displayName || 'Friend',
    });
    setEntryStage('game');
    setView('coop-double');
  }, [authReady, user, progression.displayName]);

  useEffect(() => {
    if (view === 'lobby' || view === 'records') {
      setStats(loadStats());
      setSavesTick((t) => t + 1);
    }
  }, [view, user]);

  // Show interactive beginner guide automatically once for brand-new players inside the Lobby
  useEffect(() => {
    if (entryStage === 'game' && !preferences.onboardingDone && view === 'lobby') {
      const timer = window.setTimeout(() => setShowOnboarding(true), 450);
      return () => window.clearTimeout(timer);
    }
  }, [entryStage, preferences.onboardingDone, view]);

  // Global keyboard shortcuts (Escape to close modals, remappable Search/Access/Guide)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (supportModalTab) { setSupportModalTab(null); return; }
        if (showPvpModal) { setShowPvpModal(false); return; }
        if (showSearchModal) { setShowSearchModal(false); return; }
        if (accountModalTab) { setAccountModalTab(null); return; }
        if (showOnboarding) { setShowOnboarding(false); return; }
        if (showGlobalLoadModal) { setShowGlobalLoadModal(false); return; }
        if (showCoopModal) { setShowCoopModal(false); return; }
        if (showSafetyModal) { setShowSafetyModal(false); return; }
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      // Ctrl/Cmd+K always opens search cleanly
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowSearchModal((v) => !v);
        return;
      }
      if (accountModalTab || supportModalTab || showSearchModal || showPvpModal) return;
      const kb = preferences.motor.keybinds;
      const key = e.key === ' ' ? ' ' : e.key.toLowerCase();
      if (key === kb.openSearch.toLowerCase()) {
        e.preventDefault();
        setShowSearchModal(true);
      } else if (key === kb.openGuide) {
        e.preventDefault();
        setShowOnboarding(true);
      } else if (key === kb.openAccess.toLowerCase() && (e.shiftKey || view === 'lobby')) {
        e.preventDefault();
        setAccountModalTab('access');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    accountModalTab,
    preferences.motor.keybinds,
    showCoopModal,
    showGlobalLoadModal,
    showOnboarding,
    showPvpModal,
    showSafetyModal,
    showSearchModal,
    supportModalTab,
    view,
  ]);

  const { hasAnySave, latestSave } = useMemo(() => {
    const all = Object.values(loadAllSaveSlots());
    if (all.length === 0) return { hasAnySave: false, latestSave: null };
    const sorted = [...all].sort(
      (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
    );
    return { hasAnySave: true, latestSave: sorted[0] };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savesTick]);

  const navigate = (
    next: View,
    mode: 'solo' | 'versus' | 'siege' | 'gauntlet' | 'ladder' | null = null,
    coopAlly = false,
    nextDaily: DailyChallengeInfo | null = null
  ) => {
    sfx.click();
    setOnlineDuelChallenge(null);
    setAutoStartMode(mode);
    setDailyChallenge(nextDaily);
    setAutoCoopAlly(coopAlly);
    setLoadedChSave(null);
    setLoadedBcSave(null);
    setView(next);
  };

  const claimableRewardsCount = useMemo(() => {
    let count = 0;
    for (const q of QUESTS) {
      if (!progression.completedQuests.includes(q.id) && getQuestMetricValue(progression, q.metric) >= q.goal) {
        count += 1;
      }
    }
    for (const ms of LEVEL_MILESTONES) {
      if (progression.level >= ms.level && !progression.claimedMilestones.includes(`lv_${ms.level}`)) {
        count += 1;
      }
    }
    for (const ch of STRATEGIC_CHALLENGES) {
      if (
        !preferences.qol.claimedChallenges.includes(ch.id) &&
        (preferences.qol.challengeCounters[ch.counterKey] ?? 0) >= ch.goal
      ) {
        count += 1;
      }
    }
    return count;
  }, [progression, preferences.qol.claimedChallenges, preferences.qol.challengeCounters]);

  const handleQuickJump = (dest: QuickDestination) => {
    if (dest === 'accessibility') {
      setAccountModalTab('access');
      return;
    }
    if (dest === 'guide') {
      setShowOnboarding(true);
      return;
    }
    if (dest === 'saves') {
      setShowGlobalLoadModal(true);
      return;
    }
    if (dest === 'armory') {
      setProgTab('armory');
      navigate('progression');
      return;
    }
    if (dest === 'workshop') {
      setProgTab('workshop');
      navigate('progression');
      return;
    }
    if (dest === 'community') {
      setRecordsTab('community');
      navigate('records');
      return;
    }
    if (dest === 'daily-run') {
      navigate('crown-hex', 'solo', false, getTodayDailyChallenge());
      return;
    }
    if (dest === 'progression') setProgTab('overview');
    if (dest === 'records') setRecordsTab('profile');
    navigate(dest);
  };

  const handleLoadSlot = (entry: SaveSlotEntry) => {
    setSaveKeyCounter((c) => c + 1);
    setAutoStartMode(null);
    if (entry.data.game === 'crown-hex') {
      setLoadedChSave(entry.data);
      setLoadedBcSave(null);
      setView('crown-hex');
    } else {
      setLoadedBcSave(entry.data);
      setLoadedChSave(null);
      setView('banner-clash');
    }
  };

  const handleResumeCoopRoom = (room: CloudCoopRoomSummary) => {
    sfx.merge();
    const isHost = user?.uid === room.hostId;
    setCoopLaunch({
      kind: 'restore',
      name:
        progression.displayName ||
        (isHost ? room.hostName : room.guestName) ||
        user?.displayName ||
        'Commander',
      code: room.roomCode,
      room,
    });
    setView('coop-double');
  };

  const handleLaunchPvpDuel = (game: PvpGameMode, roomCode: string, opponentName: string) => {
    sfx.buy();
    setSaveKeyCounter((c) => c + 1);
    setDailyChallenge(null);
    setAutoCoopAlly(false);
    setLoadedChSave(null);
    setLoadedBcSave(null);
    setOnlineDuelChallenge({ game, roomCode, opponentName });
    if (game === 'crown-hex') {
      setAutoStartMode('solo');
      setView('crown-hex');
    } else if (game === 'banner-clash') {
      setAutoStartMode('solo');
      setView('banner-clash');
    } else {
      setAutoStartMode(null);
      setView('relic-blitz');
    }
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    if (!nextMuted) sfx.unlock();
    updatePreferences({ audio: { ...preferences.audio, muted: nextMuted } });
    if (!nextMuted) sfx.click();
  };

  const toggleHearth = () => {
    sfx.unlock();
    const nextAmb = preferences.audio.ambientVolume > 0.05 ? 0 : 0.28;
    updatePreferences({
      audio: {
        ...preferences.audio,
        muted: false,
        ambientVolume: nextAmb,
      },
    });
    sfx.click();
  };

  const toggleMusic = () => {
    sfx.unlock();
    const nextMusic = preferences.audio.musicVolume > 0.05 ? 0 : 0.34;
    updatePreferences({
      audio: {
        ...preferences.audio,
        muted: false,
        musicVolume: nextMusic,
      },
    });
    sfx.click();
  };

  if (entryStage === 'start') {
    return (
      <StartScreen
        authReady={authReady}
        signedInName={user ? progression.displayName || user.displayName || 'Commander' : null}
        signedInLevel={progression.level}
        inviteRoomCode={inviteRoomCode}
        muted={muted}
        hearthOn={hearthOn}
        musicOn={musicOn}
        onToggleMute={toggleMute}
        onToggleHearth={toggleHearth}
        onToggleMusic={toggleMusic}
        onEnterLogin={() => {
          setPendingStartTarget(null);
          setEntryStage('login');
        }}
        onOpenLobby={() => {
          setPendingStartTarget(null);
          navigate('lobby');
          setEntryStage('game');
        }}
        onSelectArena={(arena) => {
          if (user) {
            setPendingStartTarget(null);
            navigate(arena);
            setEntryStage('game');
          } else {
            setPendingStartTarget({ arena, daily: null });
            setEntryStage('login');
          }
        }}
        onSelectDaily={(daily) => {
          if (user) {
            setPendingStartTarget(null);
            navigate('crown-hex', 'solo', false, daily);
            setEntryStage('game');
          } else {
            setPendingStartTarget({ arena: 'crown-hex', daily });
            setEntryStage('login');
          }
        }}
      />
    );
  }

  if (entryStage === 'login' || !authReady || !user) {
    const pendingLabel = pendingStartTarget
      ? pendingStartTarget.daily
        ? `Daily Challenge (${pendingStartTarget.daily.modifier.name})`
        : pendingStartTarget.arena === 'crown-hex'
        ? 'Crown Hex'
        : pendingStartTarget.arena === 'banner-clash'
        ? 'Banner Clash'
        : 'Relic Blitz'
      : null;
    return (
      <AuthGateScreen
        authReady={authReady}
        muted={muted}
        hearthOn={hearthOn}
        musicOn={musicOn}
        inviteRoomCode={inviteRoomCode}
        pendingArenaLabel={pendingLabel}
        signedInName={user ? progression.displayName || user.displayName || 'Commander' : null}
        onToggleMute={toggleMute}
        onToggleHearth={toggleHearth}
        onToggleMusic={toggleMusic}
        onSignIn={async () => {
          await signIn();
        }}
        onSignOut={signOut}
        onContinueGame={() => setEntryStage('game')}
        onBackToStart={() => setEntryStage('start')}
      />
    );
  }

  return (
    <div className="a11y-visual-filter relative min-h-screen bg-[#101318] text-[#F5F1E8] flex flex-col overflow-x-hidden">
      {/* Atmospheric candlelit guildhall war-table backdrop */}
      <div className="fixed inset-0 pointer-events-none z-0 decorative-only">
        <img
          src={ASSETS.forgeLobbyBg}
          alt=""
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.style.opacity = '0';
          }}
          className="w-full h-full object-cover opacity-[0.44] scale-[1.02]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0A0D13]/72 via-[#0D1118]/66 to-[#080A0F]/92" />
        <div className="absolute inset-0 retro-glass-overlay" />
      </div>

      {/* Crisp Single-Row Top Bar */}
      <header className="sticky top-0 z-40 bg-[#0E121A]/88 backdrop-blur-lg border-b border-[#E7B04B]/24 shadow-[0_8px_28px_rgba(0,0,0,0.48)]">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-4">
          <button
            onClick={() => navigate('lobby')}
            className="inline-flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer group"
          >
            <img
              src={ASSETS.crestTwinforge}
              alt=""
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.opacity = '0';
              }}
              className="w-7 h-7 rounded-md object-cover border border-[#E7B04B]/55 shadow-sm transition-transform group-hover:scale-105"
            />
            <span className="font-display text-lg sm:text-[19px] font-bold tracking-wide text-[#F5F1E8] group-hover:text-[#F4C86A] transition-colors">
              Twinforge Arena
            </span>
          </button>

          <nav className="hidden lg:flex items-center gap-6 text-[13px] font-semibold" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const active = view === item.id;
              const badge = item.id === 'progression' && claimableRewardsCount > 0 ? claimableRewardsCount : 0;
              return (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative h-14 px-0.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    active ? 'text-[#F6CF77]' : 'text-[#A6B1C4] hover:text-[#F5F1E8]'
                  }`}
                >
                  <span>{item.label}</span>
                  {badge > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#F5C758] text-[#11141B] text-[10px] font-mono font-bold leading-none tabular-nums">
                      {badge}
                    </span>
                  )}
                  <span
                    className={`absolute left-0 right-0 bottom-0 h-[2px] rounded-t-full transition-opacity ${
                      active ? 'bg-[#E7B04B] opacity-100' : 'opacity-0'
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => { sfx.click(); setShowSearchModal(true); }}
              className="p-2 rounded-lg bg-[#161B25]/90 border border-white/10 hover:border-[#E7B04B]/55 text-xs font-medium text-[#F5F1E8] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              title={`Global Search (${formatKeyLabel(preferences.motor.keybinds.openSearch)} or Ctrl+K)`}
              aria-label="Open global search"
            >
              <Search size={14} className="text-[#E7B04B]" />
            </button>
            <button
              onClick={() => { sfx.click(); setShowOnboarding(true); }}
              className="px-2.5 py-1.5 rounded-lg bg-[#161B25]/90 border border-white/10 hover:border-[#E7B04B]/55 text-xs font-medium text-[#F5F1E8] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              title="How to Play & Interactive Board Tutorial"
              aria-label="Open How to Play Guide"
            >
              <HelpCircle size={13} className="text-[#E7B04B]" />
              <span className="hidden md:inline">Guide</span>
            </button>
            <button
              onClick={() => { sfx.click(); setShowDesktopLauncherModal(true); }}
              className="px-2.5 py-1.5 rounded-lg bg-[#1D160C] hover:bg-[#2A2012] border border-[#E7B04B]/50 text-xs font-medium text-[#F5C758] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors shadow-sm"
              title="Windows PC Game Hub & Launcher"
              aria-label="Open Windows PC Game Hub"
            >
              <Monitor size={13} className="text-[#F5C758]" />
              <span className="hidden md:inline">PC App</span>
            </button>
            <button
              onClick={() => { sfx.click(); setAccountModalTab('access'); }}
              className="p-2 rounded-lg bg-[#161B25]/90 border border-white/10 hover:border-[#5BA4F5]/55 text-xs font-medium text-[#F5F1E8] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              title="Accessibility & Display Comfort"
              aria-label="Open Accessibility settings"
            >
              <Eye size={14} className="text-[#5BA4F5]" />
            </button>
            <button
              onClick={() => { sfx.click(); setAccountModalTab('account'); }}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                user
                  ? 'bg-[#36D399]/12 border-[#36D399]/40 text-[#7CECC2] hover:bg-[#36D399]/18'
                  : 'bg-[#E7B04B]/16 border-[#E7B04B]/50 text-[#F4C86A]'
              }`}
              title={user ? `Cloud Sync: ${sync.state}` : 'Sign in for permanent cloud saves'}
            >
              {user ? <Cloud size={13} /> : <CloudOff size={13} />}
              <span className="tabular-nums">{user ? `Lv ${progression.level}` : 'Sign In'}</span>
            </button>
            <button
              onClick={toggleMusic}
              className={`p-2 rounded-lg border shrink-0 cursor-pointer transition-colors ${
                musicOn
                  ? 'bg-[#E7B04B]/18 border-[#E7B04B]/60 text-[#F5C758]'
                  : 'bg-[#161B25]/90 border-white/10 hover:border-[#E7B04B]/55 text-[#A8B1C2]'
              }`}
              title={musicOn ? 'Disable Tavern Soundtrack' : 'Enable Tavern Soundtrack'}
              aria-label={musicOn ? 'Disable Tavern Soundtrack' : 'Enable Tavern Soundtrack'}
              aria-pressed={musicOn}
            >
              <Music size={14} />
            </button>
            <button
              onClick={toggleHearth}
              className={`p-2 rounded-lg border shrink-0 cursor-pointer transition-colors ${
                hearthOn
                  ? 'bg-[#E7B04B]/18 border-[#E7B04B]/60 text-[#F5C758]'
                  : 'bg-[#161B25]/90 border-white/10 hover:border-[#E7B04B]/55 text-[#A8B1C2]'
              }`}
              title={hearthOn ? 'Disable Hearth Ambience' : 'Enable Oaken Hearth Ambience'}
              aria-label={hearthOn ? 'Disable Hearth Ambience' : 'Enable Oaken Hearth Ambience'}
              aria-pressed={hearthOn}
            >
              <Flame size={14} />
            </button>
            <button
              onClick={toggleMute}
              className="p-2 rounded-lg bg-[#161B25]/90 border border-white/10 hover:border-[#E7B04B]/55 text-[#F5F1E8] shrink-0 cursor-pointer transition-colors"
              title={muted ? 'Unmute audio' : 'Mute audio'}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              aria-pressed={muted}
            >
              {muted ? <VolumeX size={14} className="text-[#A8B1C2]" /> : <Volume2 size={14} className="text-[#E7B04B]" />}
            </button>
          </div>
        </div>

        {/* Sleek mobile/tablet nav strip */}
        <nav className="flex lg:hidden items-center justify-around border-t border-white/8 px-2 text-[11px] font-semibold overflow-x-auto gap-1" aria-label="Mobile navigation">
          {NAV_ITEMS.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`px-2 py-2 border-b-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active ? 'text-[#F6CF77] border-[#E7B04B]' : 'text-[#9BA8C7] border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Cloud Sync Recovery Banner */}
      {sync.state === 'error' && (
        <div
          role="alert"
          className="fixed bottom-4 left-4 z-50 max-w-sm rounded-xl bg-[#3A2218]/95 border border-[#F5B742]/55 px-4 py-2.5 text-xs text-[#FFE0A3] flex items-center justify-between gap-3 shadow-xl anim-toast-in"
        >
          <span>Cloud sync paused. Your progress is safe locally.</span>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              retryCloudSync();
            }}
            className="px-2.5 py-1 rounded-lg bg-[#F5B742]/20 hover:bg-[#F5B742]/35 border border-[#F5B742]/55 text-[11px] font-semibold text-[#FFE9BE] whitespace-nowrap cursor-pointer"
          >
            Sync Now
          </button>
        </div>
      )}

      {/* Live Cloud / XP / Notification Toast */}
      {statusBanner && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 max-w-sm modal-frame rounded-xl px-4 py-2.5 text-xs font-medium text-[#F2EEE4] flex items-center justify-between gap-3 anim-toast-in"
        >
          <span>{statusBanner}</span>
          <button
            onClick={clearStatusBanner}
            className="text-[#9BA8C7] hover:text-[#F2EEE4] text-[11px] cursor-pointer"
          >
            OK
          </button>
        </div>
      )}

      {/* Live Audio Captions Overlay */}
      <CaptionOverlay />

      <main className="relative z-10 flex-1 w-full min-w-0">
        {view === 'lobby' && (
          <LobbyView
            stats={stats}
            hasAnySave={hasAnySave}
            latestSave={latestSave}
            claimableRewardsCount={claimableRewardsCount}
            onLaunchCrownHex={(m) => navigate('crown-hex', m ?? null)}
            onLaunchDailyRun={(daily) => navigate('crown-hex', 'solo', false, daily)}
            onLaunchBannerClash={(m) => navigate('banner-clash', m ?? null)}
            onLaunchRelicBlitz={() => navigate('relic-blitz')}
            onOpenLoadModal={() => {
              sfx.click();
              setShowGlobalLoadModal(true);
            }}
            onOpenCoopHub={() => {
              sfx.click();
              setShowCoopModal(true);
            }}
            onOpenOnlineDuel={() => {
              sfx.click();
              setShowPvpModal(true);
            }}
            onOpenCommunity={() => {
              setRecordsTab('community');
              navigate('records');
            }}
            onOpenForge={() => {
              const hasMilestone = LEVEL_MILESTONES.some(
                (ms) => progression.level >= ms.level && !progression.claimedMilestones.includes(`lv_${ms.level}`)
              );
              const hasQuest = QUESTS.some(
                (q) => !progression.completedQuests.includes(q.id) && getQuestMetricValue(progression, q.metric) >= q.goal
              );
              const hasChallenge = STRATEGIC_CHALLENGES.some(
                (ch) =>
                  !preferences.qol.claimedChallenges.includes(ch.id) &&
                  (preferences.qol.challengeCounters[ch.counterKey] ?? 0) >= ch.goal
              );
              setProgTab(hasMilestone ? 'overview' : hasQuest ? 'quests' : hasChallenge ? 'challenges' : 'overview');
              navigate('progression');
            }}
            onOpenArmory={() => {
              setProgTab('armory');
              navigate('progression');
            }}
            onOpenGuide={() => {
              sfx.click();
              setShowOnboarding(true);
            }}
            onOpenSupport={(tab) => {
              sfx.click();
              setSupportModalTab(tab ?? 'changelog');
            }}
            onResumeLatest={() => {
              if (latestSave) handleLoadSlot(latestSave);
            }}
          />
        )}

        <Suspense
          fallback={
            <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-xs text-[#9BA8C7]">
              <Loader2 size={24} className="animate-spin text-[#E7B04B]" />
              <span>Loading arena...</span>
            </div>
          }
        >
          {view === 'crown-hex' && (
            <CrownHexGame
              key={`ch_${autoStartMode ?? 'menu'}_${onlineDuelChallenge?.roomCode ?? 'std'}_${dailyChallenge?.dateKey ?? 'std'}_${autoCoopAlly ? 'coop' : 'std'}_${saveKeyCounter}`}
              autoStartMode={autoStartMode === 'gauntlet' ? null : autoStartMode}
              autoCoopAlly={autoCoopAlly}
              dailyChallenge={dailyChallenge}
              onlineDuelChallenge={
                onlineDuelChallenge?.game === 'crown-hex' ? onlineDuelChallenge : null
              }
              initialSave={loadedChSave}
              onLoadAnySave={handleLoadSlot}
              onResumeCoopRoom={handleResumeCoopRoom}
              onOpenWorkshop={() => {
                setProgTab('workshop');
                navigate('progression');
              }}
              onBackToLobby={() => navigate('lobby')}
            />
          )}

          {view === 'coop-double' && coopLaunch && (
            <CoopDoubleBoardGame
              key={`coop_${coopLaunch.kind}_${coopLaunch.code ?? 'new'}`}
              launch={coopLaunch}
              onExit={() => navigate('lobby')}
            />
          )}

          {view === 'banner-clash' && (
            <BannerClashGame
              key={`bc_${autoStartMode ?? 'menu'}_${onlineDuelChallenge?.roomCode ?? 'std'}_${autoCoopAlly ? 'coop' : 'std'}_${saveKeyCounter}`}
              autoStartMode={autoStartMode === 'siege' || autoStartMode === 'ladder' ? null : autoStartMode}
              autoCoopAlly={autoCoopAlly}
              onlineDuelChallenge={
                onlineDuelChallenge?.game === 'banner-clash' ? onlineDuelChallenge : null
              }
              initialSave={loadedBcSave}
              onLoadAnySave={handleLoadSlot}
              onResumeCoopRoom={handleResumeCoopRoom}
              onBackToLobby={() => navigate('lobby')}
            />
          )}

          {view === 'relic-blitz' && (
            <RelicBlitzGame
              key={`rb_${onlineDuelChallenge?.roomCode ?? 'std'}_${saveKeyCounter}`}
              onlineDuelChallenge={
                onlineDuelChallenge?.game === 'relic-blitz' ? onlineDuelChallenge : null
              }
              onBackToLobby={() => navigate('lobby')}
            />
          )}

          {view === 'progression' && <ProgressionView key={`prog_${progTab}`} initialTab={progTab} />}

          {view === 'codex' && <CodexView />}

          {view === 'records' && (
            <RecordsView
              key={`rec_${recordsTab}`}
              initialTab={recordsTab}
              stats={stats}
              onOpenArmory={() => {
                setProgTab('armory');
                navigate('progression');
              }}
              onClearStats={() => {
                sfx.click();
                setStats(clearStats());
              }}
            />
          )}
        </Suspense>
      </main>

      {showGlobalLoadModal && (
        <SaveLoadModal
          mode="load"
          onLoadSlot={handleLoadSlot}
          onResumeCoopRoom={handleResumeCoopRoom}
          onClose={() => {
            setShowGlobalLoadModal(false);
            setSavesTick((t) => t + 1);
          }}
        />
      )}

      {showCoopModal && (
        <CoopModal
          defaultGame="crown-hex"
          onLaunchCoopGame={(game, partnerMode: CoopPartnerMode) => {
            if (partnerMode === 'local-friend') {
              navigate(game, 'versus', false);
            } else if (partnerMode === 'online-pending') {
              navigate(game, 'solo', false);
            } else {
              navigate(game, 'solo', true);
            }
          }}
          onLaunchLiveCoop={(cfg) => {
            setCoopLaunch(cfg);
            navigate('coop-double', null, false);
          }}
          onClose={() => setShowCoopModal(false)}
        />
      )}

      {showPvpModal && (
        <OnlineDuelModal
          onLaunchPvpDuel={handleLaunchPvpDuel}
          onClose={() => setShowPvpModal(false)}
        />
      )}

      {showSafetyModal && <SafetyModal onClose={() => setShowSafetyModal(false)} />}

      {showOnboarding && <OnboardingModal onClose={() => setShowOnboarding(false)} />}

      {showSearchModal && (
        <GlobalSearchModal
          onNavigate={handleQuickJump}
          onClose={() => setShowSearchModal(false)}
        />
      )}

      {accountModalTab && (
        <AccountModal
          initialTab={accountModalTab}
          onRestoreBackup={handleLoadSlot}
          onReturnToStart={() => setEntryStage('start')}
          onOpenSupport={(tab) => {
            sfx.click();
            setSupportModalTab(tab ?? 'changelog');
          }}
          onClose={() => setAccountModalTab(null)}
        />
      )}

      {supportModalTab && (
        <ReleaseSupportModal
          initialTab={supportModalTab}
          onClose={() => setSupportModalTab(null)}
        />
      )}

      {showDesktopLauncherModal && (
        <DesktopLauncherModal
          isOpen={showDesktopLauncherModal}
          onClose={() => setShowDesktopLauncherModal(false)}
          sfx={sfx}
        />
      )}
    </div>
  );
}