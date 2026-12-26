import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Cloud,
  CloudOff,
  Eye,
  HelpCircle,
  Loader2,
  Search,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AccountModal } from './components/AccountModal';
import { AuthGateScreen } from './components/AuthGateScreen';
import { CaptionOverlay } from './components/CaptionOverlay';
import { CoopModal } from './components/CoopModal';
import { GlobalSearchModal, QuickDestination } from './components/GlobalSearchModal';
import { IntroSplashModal } from './components/IntroSplashModal';
import { LobbyView } from './components/LobbyView';
import { OnboardingModal } from './components/OnboardingModal';
import { SafetyModal } from './components/SafetyModal';
import { SaveLoadModal } from './components/SaveLoadModal';
import { usePlayer } from './context/PlayerContext';
import type { CoopLaunchConfig } from './games/crownHex/CoopDoubleBoardGame';
import { ASSETS } from './lib/assets';
import { sfx } from './lib/audio';
import { CoopPartnerMode } from './lib/coop';

const CrownHexGame = lazy(() =>
  import('./games/crownHex/CrownHexGame').then((m) => ({ default: m.CrownHexGame }))
);
const CoopDoubleBoardGame = lazy(() =>
  import('./games/crownHex/CoopDoubleBoardGame').then((m) => ({ default: m.CoopDoubleBoardGame }))
);
const BannerClashGame = lazy(() =>
  import('./games/bannerClash/BannerClashGame').then((m) => ({ default: m.BannerClashGame }))
);
const RelicBlitzGame = lazy(() =>
  import('./games/relicBlitz/RelicBlitzGame').then((m) => ({ default: m.RelicBlitzGame }))
);
const ProgressionView = lazy(() =>
  import('./components/ProgressionView').then((m) => ({ default: m.ProgressionView }))
);
const CodexView = lazy(() =>
  import('./components/CodexView').then((m) => ({ default: m.CodexView }))
);
const RecordsView = lazy(() =>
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
    statusBanner,
    clearStatusBanner,
    signIn,
  } = usePlayer();

  const [view, setView] = useState<View>('lobby');
  const [autoStartMode, setAutoStartMode] = useState<'solo' | 'versus' | 'siege' | 'gauntlet' | 'ladder' | null>(null);
  const [loadedChSave, setLoadedChSave] = useState<CrownHexSaveData | null>(null);
  const [loadedBcSave, setLoadedBcSave] = useState<BannerClashSaveData | null>(null);
  const [saveKeyCounter, setSaveKeyCounter] = useState(0);
  const [showGlobalLoadModal, setShowGlobalLoadModal] = useState(false);
  const [showCoopModal, setShowCoopModal] = useState(false);
  const [showSafetyModal, setShowSafetyModal] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [accountModalTab, setAccountModalTab] = useState<'account' | 'backups' | 'access' | null>(null);
  const [progTab, setProgTab] = useState<'overview' | 'workshop'>('overview');
  const [recordsTab, setRecordsTab] = useState<'profile' | 'balance-qa'>('profile');
  const [autoCoopAlly, setAutoCoopAlly] = useState(false);
  const [coopLaunch, setCoopLaunch] = useState<CoopLaunchConfig | null>(null);
  const [showIntroSplash, setShowIntroSplash] = useState(false);

  const [stats, setStats] = useState<PersistentStats>(() => loadStats());
  const [savesTick, setSavesTick] = useState(0);
  const pendingInviteHandledRef = useRef(false);

  const muted = preferences.audio.muted;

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
    setView('coop-double');
  }, [authReady, user, progression.displayName]);

  useEffect(() => {
    if (view === 'lobby' || view === 'records') {
      setStats(loadStats());
      setSavesTick((t) => t + 1);
    }
  }, [view, user]);

  // Show interactive beginner guide automatically once for brand-new players
  useEffect(() => {
    if (!preferences.onboardingDone && view === 'lobby') {
      const timer = window.setTimeout(() => setShowOnboarding(true), 450);
      return () => window.clearTimeout(timer);
    }
  }, [preferences.onboardingDone, view]);

  // Global keyboard shortcuts (Escape to close modals, remappable Search/Access/Guide)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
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
      if (accountModalTab || showSearchModal) return;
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
    showSafetyModal,
    showSearchModal,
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
    coopAlly = false
  ) => {
    sfx.click();
    setAutoStartMode(mode);
    setAutoCoopAlly(coopAlly);
    setLoadedChSave(null);
    setLoadedBcSave(null);
    setView(next);
  };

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
    if (dest === 'workshop') {
      setProgTab('workshop');
      navigate('progression');
      return;
    }
    if (dest === 'balance-qa') {
      setRecordsTab('balance-qa');
      navigate('records');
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

  const toggleMute = () => {
    const nextMuted = !muted;
    updatePreferences({ audio: { ...preferences.audio, muted: nextMuted } });
    if (!nextMuted) sfx.click();
  };

  if (!authReady || !user) {
    return (
      <AuthGateScreen
        authReady={authReady}
        muted={muted}
        onToggleMute={toggleMute}
        onSignIn={signIn}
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
              className="w-7 h-7 rounded-md object-cover border border-[#E7B04B]/55 shadow-sm transition-transform group-hover:scale-105"
            />
            <span className="font-display text-lg sm:text-[19px] font-bold tracking-wide text-[#F5F1E8] group-hover:text-[#F4C86A] transition-colors">
              Twinforge Arena
            </span>
          </button>

          <nav className="hidden lg:flex items-center gap-6 text-[13px] font-semibold" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative h-14 px-0.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center ${
                    active ? 'text-[#F6CF77]' : 'text-[#A6B1C4] hover:text-[#F5F1E8]'
                  }`}
                >
                  {item.label}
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
            onLaunchCrownHex={(m) => navigate('crown-hex', m ?? null)}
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
              key={`ch_${autoStartMode ?? 'menu'}_${autoCoopAlly ? 'coop' : 'std'}_${saveKeyCounter}`}
              autoStartMode={autoStartMode === 'gauntlet' ? null : autoStartMode}
              autoCoopAlly={autoCoopAlly}
              initialSave={loadedChSave}
              onLoadAnySave={handleLoadSlot}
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
              key={`bc_${autoStartMode ?? 'menu'}_${autoCoopAlly ? 'coop' : 'std'}_${saveKeyCounter}`}
              autoStartMode={autoStartMode === 'siege' || autoStartMode === 'ladder' ? null : autoStartMode}
              autoCoopAlly={autoCoopAlly}
              initialSave={loadedBcSave}
              onLoadAnySave={handleLoadSlot}
              onBackToLobby={() => navigate('lobby')}
            />
          )}

          {view === 'relic-blitz' && (
            <RelicBlitzGame onBackToLobby={() => navigate('lobby')} />
          )}

          {view === 'progression' && <ProgressionView key={`prog_${progTab}`} initialTab={progTab} />}

          {view === 'codex' && <CodexView />}

          {view === 'records' && (
            <RecordsView
              key={`rec_${recordsTab}`}
              initialTab={recordsTab}
              stats={stats}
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
          onClose={() => setAccountModalTab(null)}
        />
      )}

      {showIntroSplash && (
        <IntroSplashModal
          onStartGame={(g, m) => {
            setShowIntroSplash(false);
            navigate(g, m ?? 'solo');
          }}
          onOpenLeaderboards={() => {
            setShowIntroSplash(false);
            navigate('records');
          }}
          onOpenCodex={() => {
            setShowIntroSplash(false);
            navigate('codex');
          }}
        />
      )}
    </div>
  );
}
