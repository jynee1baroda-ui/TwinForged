import React, { useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Flame,
  Loader2,
  Lock,
  Music,
  ShieldCheck,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ASSETS } from '../lib/assets';
import { sfx } from '../lib/audio';
import { formatGoogleSignInError } from '../lib/firebase';
import { PrivacyPolicyModal } from './PrivacyPolicyModal';

import { OakenCornerRivets, OakenEmbers, OakenHearthGlow } from './OakenAtmosphere';

interface AuthGateScreenProps {
  authReady: boolean;
  muted: boolean;
  hearthOn?: boolean;
  musicOn?: boolean;
  inviteRoomCode?: string | null;
  pendingArenaLabel?: string | null;
  signedInName?: string | null;
  onToggleMute: () => void;
  onToggleHearth?: () => void;
  onToggleMusic?: () => void;
  onSignIn: () => Promise<void>;
  onSignOut?: () => Promise<void>;
  onContinueGame?: () => void;
  onBackToStart?: () => void;
}

export const AuthGateScreen: React.FC<AuthGateScreenProps> = ({
  authReady,
  muted,
  hearthOn = true,
  musicOn = true,
  inviteRoomCode = null,
  pendingArenaLabel = null,
  signedInName = null,
  onToggleMute,
  onToggleHearth,
  onToggleMusic,
  onSignIn,
  onSignOut,
  onContinueGame,
  onBackToStart,
}) => {
  const [signingIn, setSigningIn] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showPolicy, setShowPolicy] = useState(false);

  const handleClick = async () => {
    if (signingIn || !authReady) return;
    sfx.click();
    setErr(null);
    setSigningIn(true);
    try {
      await onSignIn();
    } catch (error) {
      setErr(formatGoogleSignInError(error));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    if (!onSignOut || signingOut) return;
    sfx.click();
    setSigningOut(true);
    try {
      await onSignOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-[#120C08] text-[#F5F1E8] flex flex-col items-center justify-center p-4 overflow-hidden">
      {/* Warm candlelit Oaken hearth backdrop */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <img
          src={ASSETS.startHearthBg}
          alt=""
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.style.opacity = '0';
          }}
          className="w-full h-full object-cover opacity-[0.68] scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0E0906]/76 via-[#140D09]/66 to-[#0A0705]/94" />
        <OakenHearthGlow variant="center" />
        <OakenEmbers count={14} tone="amber" />
      </div>

      {/* Top Controls */}
      <div className="fixed top-4 left-4 right-4 z-20 flex items-center justify-between gap-4 max-w-[1380px] mx-auto">
        <div className="flex items-center gap-3">
          {onBackToStart && (
            <button
              type="button"
              onClick={() => {
                sfx.click();
                onBackToStart();
              }}
              className="px-3.5 py-2 rounded-xl bg-[#1B120C]/88 border border-[#E7B04B]/38 hover:border-[#F5C758]/72 text-xs font-semibold text-[#FFF4DC] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ArrowLeft size={14} className="text-[#F5C758]" />
              Title Screen
            </button>
          )}
          <div className="hidden sm:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#1B120C]/82 border border-[#E7B04B]/30 text-[11px] font-mono text-[#CBBBA0]">
            <span className="text-[#7CECC2]">1. Start ✓</span>
            <ChevronRight size={12} className="text-[#8E734E]" aria-hidden="true" />
            <span className="text-[#F5C758] font-bold">2. Sign In</span>
            <ChevronRight size={12} className="text-[#8E734E]" aria-hidden="true" />
            <span>3. Play</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onToggleMusic && (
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
          )}
          {onToggleHearth && (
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
          )}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title={muted ? 'Unmute audio' : 'Mute audio'}
            aria-pressed={muted}
            className="p-2.5 rounded-xl bg-[#1B120C]/88 border border-[#E7B04B]/30 hover:border-[#F5C758]/68 text-[#F5F1E8] cursor-pointer transition-colors"
          >
            {muted ? <VolumeX size={16} className="text-[#B8A78D]" /> : <Volume2 size={16} className="text-[#F5C758]" />}
          </button>
        </div>
      </div>

      <div className="relative z-10 w-full max-w-md oaken-frame-ornate rounded-2xl p-8 text-center space-y-6 anim-toast-in">
        <OakenCornerRivets size="md" />
        <div className="space-y-3">
          <img
            src={ASSETS.crestTwinforge}
            alt="Twinforge Arena crest"
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.style.opacity = '0';
            }}
            className="w-20 h-20 mx-auto rounded-2xl object-cover oaken-rune-ring"
          />
          <div className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#F5C758]">
            Step 2 of 3 · Sign In
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-wide text-[#FFF4DC] oaken-title-carved">
            {signedInName ? `Signed in as ${signedInName}` : 'Enter Twinforge Arena'}
          </h1>
          <p className="text-xs sm:text-sm text-[#B4BECE] leading-relaxed">
            {signedInName
              ? 'Your cloud vault is ready. Jump straight into the guildhall or switch Google accounts.'
              : 'Sign in with Google so your saves, forged relics, leaderboards, and live 2v2 co-op rooms stay safely synced.'}
          </p>
        </div>

        {inviteRoomCode ? (
          <div className="px-3.5 py-2.5 rounded-xl bg-[#E7B04B]/14 border border-[#E7B04B]/45 text-xs text-[#FFE4A6] inline-flex items-center justify-center gap-2 w-full">
            <Users size={15} className="text-[#F5C758] shrink-0" />
            <span>
              Joining Co-op Room <strong className="font-mono text-[#F5F1E8]">{inviteRoomCode}</strong> right after sign-in.
            </span>
          </div>
        ) : pendingArenaLabel ? (
          <div className="px-3.5 py-2 rounded-xl bg-[#36D399]/14 border border-[#36D399]/45 text-xs text-[#9DF2D1] font-medium">
            Launching <strong className="text-[#FFF4DC]">{pendingArenaLabel}</strong> right after sign-in.
          </div>
        ) : null}

        <div className="space-y-2.5 text-left text-xs border-y border-white/10 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck size={15} className="text-[#36D399] shrink-0" />
            <span className="text-[#CBD4E6]">Automatic cloud saves for every run, hero, and crafted item</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Users size={15} className="text-[#7CE8FF] shrink-0" />
            <span className="text-[#CBD4E6]">Resume unfinished 2v2 co-op rooms right where you left off</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Lock size={15} className="text-[#F5B742] shrink-0" />
            <span className="text-[#CBD4E6]">Private to your verified Google account — zero trackers</span>
          </div>
        </div>

        {err && (
          <div className="px-3.5 py-2 rounded-lg bg-[#F2645D]/14 border border-[#F2645D]/40 text-xs text-[#FFA8A4]">
            {err}
          </div>
        )}

        {signedInName && onContinueGame ? (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                sfx.click();
                onContinueGame();
              }}
              className="w-full py-3.5 px-4 rounded-xl retro-cta font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              Continue to Guildhall
            </button>
            {onSignOut && (
              <button
                type="button"
                disabled={signingOut}
                onClick={() => void handleSignOut()}
                className="w-full py-2.5 px-4 rounded-xl bg-[#141A2E] border border-white/14 hover:border-[#F2645D]/55 text-xs font-semibold text-[#D2D8E4] cursor-pointer disabled:opacity-50"
              >
                {signingOut ? 'Signing out...' : 'Sign out & switch Google account'}
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            disabled={!authReady || signingIn}
            onClick={handleClick}
            className="w-full py-3.5 px-4 rounded-xl retro-cta font-semibold text-sm flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
          >
            {!authReady || signingIn ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                {authReady ? 'Signing in...' : 'Checking your session...'}
              </>
            ) : (
              <>
                <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#18120B"
                    d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.5c-.2 1.2-.9 2.3-2 3v2.5h3.2c1.9-1.7 3.1-4.3 3.1-7.4z"
                  />
                  <path
                    fill="#18120B"
                    d="M12 22c2.8 0 5.1-.9 6.8-2.4l-3.2-2.5c-.9.6-2.1 1-3.6 1-2.8 0-5.1-1.9-5.9-4.4H2.8v2.6C4.5 19.6 8 22 12 22z"
                  />
                  <path
                    fill="#18120B"
                    d="M6.1 13.7c-.2-.6-.3-1.1-.3-1.7s.1-1.2.3-1.7V7.7H2.8C2.1 9 1.7 10.5 1.7 12s.4 3 1.1 4.3l3.3-2.6z"
                  />
                  <path
                    fill="#18120B"
                    d="M12 5.9c1.5 0 2.9.5 4 1.5l3-3C17.1 2.7 14.8 1.8 12 1.8 8 1.8 4.5 4.2 2.8 7.7l3.3 2.6C6.9 7.8 9.2 5.9 12 5.9z"
                  />
                </svg>
                Sign in with Google
              </>
            )}
          </button>
        )}

        <div className="space-y-1.5 text-[11px] text-[#7D8BA8]">
          <p>
            Google sign-in is required to protect everyone&apos;s saves and active multiplayer rooms.
          </p>
          <button
            type="button"
            onClick={() => setShowPolicy(true)}
            className="text-[#9ED0FF] hover:text-[#F5F1E8] underline cursor-pointer"
          >
            Privacy Policy &amp; Terms
          </button>
        </div>
      </div>

      {showPolicy && <PrivacyPolicyModal onClose={() => setShowPolicy(false)} />}
    </div>
  );
};

