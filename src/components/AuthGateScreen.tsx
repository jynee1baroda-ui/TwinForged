import React, { useState } from 'react';
import { Loader2, Lock, ShieldCheck, Users, Volume2, VolumeX } from 'lucide-react';
import { ASSETS } from '../lib/assets';
import { sfx } from '../lib/audio';
import { PrivacyPolicyModal } from './PrivacyPolicyModal';

interface AuthGateScreenProps {
  authReady: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onSignIn: () => Promise<void>;
}

export const AuthGateScreen: React.FC<AuthGateScreenProps> = ({
  authReady,
  muted,
  onToggleMute,
  onSignIn,
}) => {
  const [signingIn, setSigningIn] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showPolicy, setShowPolicy] = useState(false);

  const handleClick = async () => {
    sfx.click();
    setErr(null);
    setSigningIn(true);
    try {
      await onSignIn();
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('popup-closed-by-user')) {
        setErr('Sign-in was canceled. Click below whenever you’re ready to jump in.');
      } else if (msg.includes('popup-blocked')) {
        setErr('Your browser blocked the Google sign-in popup. Allow popups for this site and try again.');
      } else {
        setErr('Could not complete Google sign-in right now. Please try again.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-[#101318] text-[#F5F1E8] flex items-center justify-center p-4 overflow-hidden">
      {/* Atmospheric guildhall tabletop backdrop */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <img
          src={ASSETS.forgeLobbyBg}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-[0.52] scale-[1.02]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0A0D14]/65 via-[#0E131D]/72 to-[#07090E]/92" />
        <div className="absolute inset-0 retro-glass-overlay" />
      </div>

      <button
        type="button"
        onClick={onToggleMute}
        aria-label={muted ? 'Unmute audio' : 'Mute audio'}
        title={muted ? 'Unmute audio' : 'Mute audio'}
        className="fixed top-4 right-4 z-20 p-2.5 rounded-xl bg-[#141923]/90 border border-white/12 hover:border-[#E7B04B]/60 text-[#F5F1E8] cursor-pointer transition-colors"
      >
        {muted ? <VolumeX size={16} className="text-[#A8B1C2]" /> : <Volume2 size={16} className="text-[#E7B04B]" />}
      </button>

      <div className="relative z-10 w-full max-w-md modal-frame rounded-2xl p-8 text-center space-y-6 anim-toast-in">
        <div className="space-y-3">
          <img
            src={ASSETS.crestTwinforge}
            alt="Twinforge Arena crest"
            referrerPolicy="no-referrer"
            className="w-20 h-20 mx-auto rounded-2xl object-cover border border-[#E7B04B]/55 shadow-[0_14px_34px_rgba(0,0,0,0.65)]"
          />
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-wide text-[#F5F1E8]">
            Twinforge Arena
          </h1>
          <p className="text-xs sm:text-sm text-[#B4BECE] leading-relaxed">
            Sign in with Google so your saves, forged relics, and live 2v2 co-op rooms stay safely preserved in the cloud.
          </p>
        </div>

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
