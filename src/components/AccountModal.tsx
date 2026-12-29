import React, { useEffect, useState } from 'react';
import {
  Bug,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  Eye,
  History,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { AccessibilityPanel } from './AccessibilityPanel';
import { PrivacyPanel } from './PrivacyPanel';
import { CloudBackupEntry } from '../lib/cloudSaves';
import { SaveSlotEntry, writeSaveSlotSafe } from '../lib/storage';
import { formatGoogleSignInError } from '../lib/firebase';
import { APP_VERSION } from '../lib/releaseInfo';
import { sfx } from '../lib/audio';

interface AccountModalProps {
  initialTab?: 'account' | 'backups' | 'privacy' | 'access';
  onRestoreBackup?: (entry: SaveSlotEntry) => void;
  onReturnToStart?: () => void;
  onOpenSupport?: (tab?: 'changelog' | 'report' | 'diagnostics') => void;
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  initialTab = 'account',
  onRestoreBackup,
  onReturnToStart,
  onOpenSupport,
  onClose,
}) => {
  const {
    user,
    sync,
    progression,
    signIn,
    signOut,
    fetchBackups,
    migrateLocalSaves,
    refreshCloudSaves,
  } = usePlayer();
  const [tab, setTab] = useState<'account' | 'backups' | 'privacy' | 'access'>(initialTab);
  const [backups, setBackups] = useState<CloudBackupEntry[]>([]);
  const [loadingBackups, setLoadingBackups] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [signInErr, setSignInErr] = useState<string | null>(null);

  const handleSignIn = async () => {
    if (signingIn) return;
    sfx.click();
    setSignInErr(null);
    setSigningIn(true);
    try {
      await signIn();
    } catch (error) {
      setSignInErr(formatGoogleSignInError(error));
    } finally {
      setSigningIn(false);
    }
  };

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3000);
  };

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose]);

  useEffect(() => {
    if (tab !== 'backups' || !user) return;
    setLoadingBackups(true);
    fetchBackups()
      .then((list) => setBackups(list))
      .catch(() => setBackups([]))
      .finally(() => setLoadingBackups(false));
  }, [fetchBackups, tab, user]);

  const handleRestore = (b: CloudBackupEntry) => {
    sfx.merge();
    const res = writeSaveSlotSafe(
      `slot_restore_${Date.now().toString(36)}`,
      `${b.label} Restored`,
      b.data,
      { isAutosave: false, isArchive: false }
    );
    const restored = res.slots[res.slotId];
    if (restored && onRestoreBackup) {
      onRestoreBackup(restored);
      onClose();
    } else {
      flash(`Restored "${b.label}" into your local Saves list.`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overlay-scrim flex items-center justify-center p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Account, cloud saves, and accessibility settings"
        className="w-full max-w-3xl modal-frame rounded-2xl overflow-hidden anim-toast-in max-h-[84vh] my-auto flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#36D399]/15 border border-[#36D399]/40 flex items-center justify-center text-[#36D399]">
              {user ? <Cloud size={19} /> : <CloudOff size={19} />}
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F2EEE4] leading-none">
                Account, Cloud &amp; Accessibility
              </h2>
              <p className="text-xs text-[#9BA8C7] mt-1">
                {user
                  ? `Signed in · Level ${progression.level} · Sync: ${sync.state}`
                  : 'Sign in with Google to save permanently across devices & shared links.'}
              </p>
            </div>
          </div>
          <button
            onClick={() => { sfx.click(); onClose(); }}
            className="p-2 rounded-lg hover:bg-white/10 text-[#9BA8C7] hover:text-[#F2EEE4] cursor-pointer"
            aria-label="Close Account panel"
          >
            <X size={18} />
          </button>
        </div>

        {/* Compact Tabs */}
        <div className="px-6 pt-3 flex items-center gap-3 border-b border-white/10 text-xs font-semibold shrink-0">
          {(
            [
              { id: 'account', label: 'Cloud Account', icon: Cloud },
              { id: 'backups', label: 'Recovery Backups', icon: History },
              { id: 'privacy', label: 'Privacy & Data', icon: Lock },
              { id: 'access', label: 'Vision & Comfort', icon: Eye },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => { sfx.click(); setTab(t.id); }}
                className={`pb-2.5 px-2 border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  tab === t.id
                    ? 'border-[#F5B742] text-[#F5B742]'
                    : 'border-transparent text-[#9BA8C7] hover:text-[#F2EEE4]'
                }`}
              >
                <Icon size={13} />
                {t.label}
              </button>
            );
          })}
        </div>

        {notice && (
          <div className="mx-6 mt-3 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#36D399]/12 border border-[#36D399]/35 text-[#7CECC2] shrink-0">
            {notice}
          </div>
        )}

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 min-h-0 space-y-4">
          {tab === 'account' && (
            <>
              <div className="panel-surface rounded-xl p-5 space-y-3">
                {user ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-base font-bold text-[#F2EEE4] truncate">
                          {progression.displayName}
                        </div>
                        <div className="text-xs text-[#7CECC2] truncate">
                          Verified Private Cloud Vault
                        </div>
                        <div className="text-[11px] font-mono text-[#7D8BA8] mt-1">
                          Internal ID hidden · Save v{progression.saveVersion}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {onReturnToStart && (
                          <button
                            type="button"
                            onClick={() => {
                              sfx.click();
                              onClose();
                              onReturnToStart();
                            }}
                            className="px-3.5 py-2 rounded-lg bg-[#141A2E] hover:bg-[#1D2542] border border-white/15 text-xs font-semibold text-[#F2EEE4] cursor-pointer"
                          >
                            Title Screen
                          </button>
                        )}
                        <button
                          onClick={() => void signOut()}
                          className="px-3.5 py-2 rounded-lg bg-[#141A2E] hover:bg-[#1D2542] border border-white/15 text-xs font-semibold text-[#F2EEE4] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <LogOut size={13} />
                          Sign Out
                        </button>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-2.5 pt-2 border-t border-white/10 text-xs">
                      <div className="rounded-lg bg-[#0B0E1A]/80 border border-white/8 p-2.5">
                        <div className="text-[11px] text-[#7D8BA8]">Cloud Status</div>
                        <div className="font-semibold text-[#36D399] mt-0.5 capitalize inline-flex items-center gap-1">
                          <CheckCircle2 size={12} />
                          {sync.state}
                          {sync.queuedCount > 0 ? ` (${sync.queuedCount})` : ''}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#0B0E1A]/80 border border-white/8 p-2.5">
                        <div className="text-[11px] text-[#7D8BA8]">Account Level</div>
                        <div className="font-mono font-bold text-[#F5B742] mt-0.5">
                          Lv {progression.level} · {progression.shards} Shards
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#0B0E1A]/80 border border-white/8 p-2.5">
                        <div className="text-[11px] text-[#7D8BA8]">Last Synced</div>
                        <div className="font-mono text-[#D2D8E4] mt-0.5">
                          {sync.lastSyncTime
                            ? new Date(sync.lastSyncTime).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : 'Ready'}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2">
                      <button
                        onClick={async () => {
                          sfx.click();
                          await refreshCloudSaves();
                          flash('Refreshed all saved matches from your cloud vault.');
                        }}
                        className="px-3.5 py-2 rounded-lg bg-[#1D2542] hover:bg-[#273259] border border-white/12 text-xs font-semibold text-[#F2EEE4] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download size={13} />
                        Restore from Cloud
                      </button>
                      <button
                        onClick={() => {
                          sfx.click();
                          const n = migrateLocalSaves();
                          flash(
                            n > 0
                              ? `Queued ${n} local save(s) for cloud backup.`
                              : 'No local saves found to migrate.'
                          );
                        }}
                        className="px-3.5 py-2 rounded-lg bg-[#36D399]/14 hover:bg-[#36D399]/24 border border-[#36D399]/40 text-xs font-semibold text-[#7CECC2] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload size={13} />
                        Backup Local Saves to Cloud
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="space-y-3">
                    <div className="text-base font-bold text-[#F2EEE4]">
                      Establish Your Permanent Player Identity
                    </div>
                    <p className="text-xs text-[#9BA8C7] leading-relaxed">
                      Every friend who opens this shared link can sign in with their own Google account to receive a completely isolated, permanent cloud save vault stored in Firestore—never overwritten by another player, browser restart, or app redeployment.
                    </p>
                    {signInErr && (
                      <div className="px-3.5 py-2 rounded-lg bg-[#F2645D]/14 border border-[#F2645D]/40 text-xs text-[#FFA8A4]">
                        {signInErr}
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={() => void handleSignIn()}
                      className="px-5 py-2.5 rounded-xl retro-cta text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
                    >
                      <Cloud size={15} />
                      {signingIn ? 'Signing in...' : 'Sign In with Google'}
                    </button>
                  </div>
                )}
              </div>

              <div className="panel-surface rounded-xl p-4 text-xs text-[#C5CEE3] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-[#F2EEE4] flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-[#36D399]" />
                    Multi-Player Save Isolation Guaranteed
                  </div>
                  {onOpenSupport && (
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        onClose();
                        onOpenSupport('changelog');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#141A2E] hover:bg-[#1E2642] border border-white/12 text-[11px] font-semibold text-[#F5C758] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Bug size={12} />
                      v{APP_VERSION} Changelog, Bug Report &amp; Diagnostics
                    </button>
                  )}
                </div>
                <ul className="space-y-1 text-[#9BA8C7]">
                  <li>• Every account writes exclusively inside its own server-verified Firestore path.</li>
                  <li>• Monotonic save version guards prevent older browser tabs from overwriting newer progress.</li>
                  <li>• Append-only backup snapshots are saved automatically before overwrites or new games.</li>
                </ul>
              </div>
            </>
          )}

          {tab === 'backups' && (
            <div className="space-y-3">
              {!user ? (
                <div className="panel-surface rounded-xl p-6 text-center space-y-2">
                  <div className="text-sm font-semibold text-[#F2EEE4]">
                    Sign in to access permanent cloud backups
                  </div>
                  <p className="text-xs text-[#9BA8C7]">
                    Automatic recovery snapshots are stored securely per account in Firestore.
                  </p>
                </div>
              ) : loadingBackups ? (
                <div className="panel-surface rounded-xl p-6 text-center text-xs text-[#9BA8C7] inline-flex items-center justify-center gap-2 w-full">
                  <RefreshCw size={14} className="animate-spin" />
                  Loading recovery backups...
                </div>
              ) : backups.length === 0 ? (
                <div className="panel-surface rounded-xl p-6 text-center text-xs text-[#9BA8C7]">
                  No backup snapshots yet. They are created automatically before starting a new game or overwriting an existing save.
                </div>
              ) : (
                backups.map((b) => (
                  <div
                    key={b.backupId}
                    className="card-surface rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F2EEE4] truncate">
                        {b.label}{' '}
                        <span className="text-[11px] font-medium text-[#F5B742]">
                          ({b.game === 'crown-hex' ? 'Crown Hex' : 'Banner Clash'})
                        </span>
                      </div>
                      <div className="text-xs font-mono text-[#9BA8C7] mt-0.5">
                        {b.summary} · {b.reason} · {new Date(b.savedAt).toLocaleString()}
                      </div>
                    </div>
                    <button
                      onClick={() => handleRestore(b)}
                      className="px-3.5 py-1.5 rounded-lg retro-cta text-xs font-semibold cursor-pointer"
                    >
                      Restore
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'privacy' && (
            <PrivacyPanel onFlash={flash} onDeleted={onClose} />
          )}

          {tab === 'access' && <AccessibilityPanel />}
        </div>
      </div>
    </div>
  );
};
