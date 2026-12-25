import { useEffect, useMemo, useState } from 'react';
import {
  Cloud,
  CloudOff,
  Crown,
  Eye,
  HelpCircle,
  Search,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AccountModal } from './components/AccountModal';
import { CaptionOverlay } from './components/CaptionOverlay';
import { CodexView } from './components/CodexView';
import { CoopModal } from './components/CoopModal';
import { GlobalSearchModal, QuickDestination } from './components/GlobalSearchModal';
import { IntroSplashModal } from './components/IntroSplashModal';
import { LobbyView } from './components/LobbyView';
import { OnboardingModal } from './components/OnboardingModal';
import { ProgressionView } from './components/ProgressionView';
import { RecordsView } from './components/RecordsView';
import { SafetyModal } from './components/SafetyModal';
import { SaveLoadModal } from './components/SaveLoadModal';
import { usePlayer } from './context/PlayerContext';
import { BannerClashGame } from './games/bannerClash/BannerClashGame';
import { CrownHexGame } from './games/crownHex/CrownHexGame';
import { RelicBlitzGame } from './games/relicBlitz/RelicBlitzGame';
import { ASSETS } from './lib/assets';
import { sfx } from './lib/audio';
import { CoopPartnerMode } from './lib/coop';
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

type View = 'lobby' | 'crown-hex' | 'banner-clash' | 'relic-blitz' | 'progression' | 'codex' | 'records';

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
    user,
    progression,
    preferences,
    updatePreferences,
    sync,
    statusBanner,
    clearStatusBanner,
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
  const [showIntroSplash, setShowIntroSplash] = useState(false);

  const [stats, setStats] = useState<PersistentStats>(() => loadStats());
  const [savesTick, setSavesTick] = useState(0);

  const muted = preferences.audio.muted;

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

  return (
    <div className="a11y-visual-filter relative min-h-screen bg-[#0B0E1A] text-[#F2EEE4] flex flex-col overflow-x-hidden">
      {/* Atmospheric twilight-forge backdrop */}
      <div className="fixed inset-0 pointer-events-none z-0 decorative-only">
        <img
          src={ASSETS.forgeLobbyBg}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-[0.24] scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#090C16]/76 via-[#0C1020]/74 to-[#080A14]/94" />
        <div className="absolute inset-0 retro-glass-overlay" />
      </div>

      {/* Compact Single-Row Top Bar (fits all essential nav without scrolling) */}
      <header className="sticky top-0 z-40 bg-[#0D1120]/92 backdrop-blur-md border-b border-[#F5B742]/20 shadow-[0_6px_24px_rgba(0,0,0,0.4)]">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-3">
          <button
            onClick={() => navigate('lobby')}
            className="font-display text-xl sm:text-2xl font-bold tracking-wide text-[#F2EEE4] hover:text-[#FFCB63] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Twinforge Arena
          </button>

          <nav className="hidden lg:flex items-center gap-3.5 text-[13px] font-medium" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                aria-current={view === item.id ? 'page' : undefined}
                className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                  view === item.id
                    ? 'text-[#F5B742] border-b-2 border-[#F5B742]'
                    : 'text-[#9BA8C7] hover:text-[#F2EEE4]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => { sfx.click(); setShowSearchModal(true); }}
              className="px-2 py-1.5 rounded-lg bg-[#141A2E] border border-[#2C375E] hover:border-[#F5B742]/55 text-xs font-medium text-[#F2EEE4] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              title={`Global Search (${formatKeyLabel(preferences.motor.keybinds.openSearch)} or Ctrl+K)`}
              aria-label="Open global search"
            >
              <Search size={13} className="text-[#F5B742]" />
              <span className="hidden xl:inline">Search</span>
            </button>
            <button
              onClick={() => { sfx.click(); setShowIntroSplash(true); }}
              className="px-2 py-1.5 rounded-lg bg-[#F5B742]/15 border border-[#F5B742]/40 hover:bg-[#F5B742]/25 text-xs font-semibold text-[#F5B742] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              title="Open Welcome & Intro Screen"
              aria-label="Open Welcome Screen"
            >
              <Crown size={13} />
              <span className="hidden md:inline">Intro</span>
            </button>
            <button
              onClick={() => { sfx.click(); setShowOnboarding(true); }}
              className="px-2 py-1.5 rounded-lg bg-[#141A2E] border border-[#2C375E] hover:border-[#F5B742]/55 text-xs font-medium text-[#F2EEE4] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              title="New Player Guide & Board Tutorial"
              aria-label="Open New Player Guide"
            >
              <HelpCircle size={13} className="text-[#F5B742]" />
              <span className="hidden md:inline">Guide</span>
            </button>
            <button
              onClick={() => { sfx.click(); setAccountModalTab('access'); }}
              className="px-2 py-1.5 rounded-lg bg-[#141A2E] border border-[#2C375E] hover:border-[#5BA4F5]/60 text-xs font-medium text-[#F2EEE4] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              title="Accessibility: Color Vision, Visual, Audio Captions, Keybinds & Cognitive"
              aria-label="Open Accessibility settings"
            >
              <Eye size={13} className="text-[#5BA4F5]" />
              <span className="hidden md:inline">Access</span>
            </button>
            <button
              onClick={() => { sfx.click(); setAccountModalTab('account'); }}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                user
                  ? 'bg-[#36D399]/14 border-[#36D399]/45 text-[#7CECC2]'
                  : 'bg-[#F5B742]/16 border-[#F5B742]/50 text-[#FFCB63]'
              }`}
              title={user ? `Cloud Sync: ${sync.state}` : 'Sign in for permanent cloud saves'}
            >
              {user ? <Cloud size={13} /> : <CloudOff size={13} />}
              <span>{user ? `Lv ${progression.level}` : 'Sign In'}</span>
            </button>
            <button
              onClick={() => { sfx.click(); setShowSafetyModal(true); }}
              className="p-1.5 rounded-lg bg-[#141A2E] border border-[#2C375E] hover:border-[#36D399]/60 text-[#36D399] shrink-0 cursor-pointer"
              title="Safety & Integrity Shield"
              aria-label="Open Safety and Integrity Shield"
            >
              <ShieldCheck size={14} />
            </button>
            <button
              onClick={toggleMute}
              className="p-1.5 rounded-lg bg-[#141A2E] border border-[#2C375E] hover:border-[#F5B742]/55 text-[#F2EEE4] shrink-0 cursor-pointer"
              title={muted ? 'Unmute audio' : 'Mute audio'}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              aria-pressed={muted}
            >
              {muted ? <VolumeX size={14} className="text-[#9BA8C7]" /> : <Volume2 size={14} className="text-[#F5B742]" />}
            </button>
          </div>
        </div>

        {/* Compact mobile/tablet nav strip */}
        <nav className="flex lg:hidden items-center justify-around border-t border-[#1F2744] px-2 py-1.5 text-[11px] font-medium overflow-x-auto gap-1" aria-label="Mobile navigation">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              onClick={() => navigate(item.id)}
              aria-current={view === item.id ? 'page' : undefined}
              className={`px-2 py-0.5 whitespace-nowrap shrink-0 cursor-pointer ${
                view === item.id ? 'text-[#F5B742]' : 'text-[#9BA8C7]'
              }`}
            >
              {item.label}
            </button>
          ))}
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
            onOpenSafety={() => {
              sfx.click();
              setShowSafetyModal(true);
            }}
            onOpenProgression={() => navigate('progression')}
            onOpenAccount={() => {
              sfx.click();
              setAccountModalTab('account');
            }}
            onOpenGuide={() => {
              sfx.click();
              setShowOnboarding(true);
            }}
            onResumeLatest={() => {
              if (latestSave) handleLoadSlot(latestSave);
            }}
            onOpenCodex={() => navigate('codex')}
          />
        )}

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
            if (partnerMode === 'local-friend' || partnerMode === 'online-pending') {
              navigate(game, 'versus', false);
            } else {
              navigate(game, 'solo', true);
            }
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
