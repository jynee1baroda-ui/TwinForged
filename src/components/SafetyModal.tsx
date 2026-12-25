import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import { sfx } from '../lib/audio';
import {
  IntegrityCheckReport,
  containsUnsafeText,
  loadPlayerProfile,
  sanitizeDisplayName,
  savePlayerProfile,
} from '../lib/integrity';
import { repairCorruptedSlots, runStorageIntegrityCheck } from '../lib/storage';

interface SafetyModalProps {
  onClose: () => void;
}

interface ServerSecurityStatus {
  status: string;
  protections: string[];
  activeRooms?: number;
  maxRooms?: number;
}

export const SafetyModal: React.FC<SafetyModalProps> = ({ onClose }) => {
  const [profile, setProfile] = useState(() => loadPlayerProfile());
  const [nameInput, setNameInput] = useState(() => loadPlayerProfile().displayName);
  const [nameFeedback, setNameFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [report, setReport] = useState<IntegrityCheckReport>(() => runStorageIntegrityCheck());
  const [serverState, setServerState] = useState<'checking' | 'live' | 'local'>('checking');
  const [serverInfo, setServerInfo] = useState<ServerSecurityStatus | null>(null);
  const [repairNotice, setRepairNotice] = useState<string | null>(null);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    fetch('/api/security-status')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('offline'))))
      .then((data: ServerSecurityStatus) => {
        if (!active) return;
        setServerInfo(data);
        setServerState('live');
      })
      .catch(() => {
        if (!active) return;
        setServerState('local');
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRunCheck = () => {
    sfx.click();
    setRepairNotice(null);
    const next = runStorageIntegrityCheck();
    setReport(next);
    if (next.corruptedKeys.length === 0) {
      sfx.buy();
    } else {
      sfx.error();
    }
  };

  const handleRepair = () => {
    if (report.corruptedKeys.length === 0) return;
    sfx.merge();
    const count = report.corruptedKeys.length;
    repairCorruptedSlots(report.corruptedKeys);
    setReport(runStorageIntegrityCheck());
    setRepairNotice(`Cleared ${count} damaged storage entr${count === 1 ? 'y' : 'ies'}.`);
  };

  const handleSaveName = () => {
    const raw = nameInput.trim();
    if (!raw || containsUnsafeText(raw)) {
      sfx.error();
      setNameFeedback({
        kind: 'err',
        text: 'Please use letters, numbers, spaces, hyphens, or underscores only.',
      });
      return;
    }
    const clean = sanitizeDisplayName(raw, 'Host Player');
    const saved = savePlayerProfile({ displayName: clean });
    setProfile(saved);
    setNameInput(saved.displayName);
    sfx.buy();
    setNameFeedback({
      kind: 'ok',
      text: `Saved safe display name: ${saved.displayName}.`,
    });
    window.setTimeout(() => setNameFeedback(null), 2400);
  };

  const toggleSetting = (key: 'strictFilter' | 'confirmNewRun') => {
    sfx.click();
    const next = savePlayerProfile({ [key]: !profile[key] });
    setProfile(next);
  };

  const hasIssues = report.corruptedKeys.length > 0 || !report.recordsValid;

  return (
    <div className="fixed inset-0 z-50 overlay-scrim flex items-center justify-center p-4">
      <div className="w-full max-w-2xl modal-frame rounded-2xl overflow-hidden anim-toast-in max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#36D399]/15 border border-[#36D399]/40 flex items-center justify-center text-[#36D399]">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F2EEE4] leading-none">
                Safety &amp; Integrity Shield
              </h2>
              <p className="text-xs text-[#94A1BE] mt-1">
                Verified saves, filtered player inputs, protected room sharing, and zero trackers.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/10 text-[#94A1BE] hover:text-[#F2EEE4] transition-colors cursor-pointer"
            aria-label="Close Safety Shield"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Save Integrity Checker */}
          <div className="panel-surface rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {hasIssues ? (
                  <AlertTriangle size={16} className="text-[#F5B742]" />
                ) : (
                  <CheckCircle2 size={16} className="text-[#36D399]" />
                )}
                <span className="text-sm font-semibold text-[#F2EEE4]">
                  Local Save &amp; Squad Check
                </span>
              </div>
              <div className="flex items-center gap-2">
                {report.corruptedKeys.length > 0 && (
                  <button
                    onClick={handleRepair}
                    className="px-3 py-1.5 rounded-lg bg-[#F5B742]/18 hover:bg-[#F5B742]/28 border border-[#F5B742]/45 text-xs font-semibold text-[#F5B742] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Wrench size={13} />
                    Repair Damaged
                  </button>
                )}
                <button
                  onClick={handleRunCheck}
                  className="px-3 py-1.5 rounded-lg bg-[#1D2542] hover:bg-[#273259] border border-white/12 text-xs font-semibold text-[#F2EEE4] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw size={13} />
                  Run Check
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="rounded-lg bg-[#0B0E1A]/80 border border-white/8 p-2.5">
                <div className="text-[#7D8BA8] text-[11px]">Verified Slots</div>
                <div className="font-mono text-base font-bold text-[#36D399] tabular-nums">
                  {report.verifiedSlots}/{report.saveSlotsChecked}
                </div>
              </div>
              <div className="rounded-lg bg-[#0B0E1A]/80 border border-white/8 p-2.5">
                <div className="text-[#7D8BA8] text-[11px]">Records Seal</div>
                <div
                  className={`font-mono text-sm font-bold pt-0.5 ${
                    report.recordsValid ? 'text-[#36D399]' : 'text-[#F5B742]'
                  }`}
                >
                  {report.recordsValid ? 'Valid' : 'Needs Check'}
                </div>
              </div>
              <div className="rounded-lg bg-[#0B0E1A]/80 border border-white/8 p-2.5">
                <div className="text-[#7D8BA8] text-[11px]">Room Code</div>
                <div
                  className={`font-mono text-sm font-bold pt-0.5 ${
                    report.roomCodeValid ? 'text-[#36D399]' : 'text-[#F5B742]'
                  }`}
                >
                  {report.roomCodeValid ? 'Format OK' : 'Unset'}
                </div>
              </div>
              <div className="rounded-lg bg-[#0B0E1A]/80 border border-white/8 p-2.5">
                <div className="text-[#7D8BA8] text-[11px]">Damaged Keys</div>
                <div
                  className={`font-mono text-base font-bold tabular-nums ${
                    report.corruptedKeys.length === 0 ? 'text-[#F2EEE4]' : 'text-[#F2645D]'
                  }`}
                >
                  {report.corruptedKeys.length}
                </div>
              </div>
            </div>

            {repairNotice && (
              <div className="text-xs text-[#7CECC2] bg-[#36D399]/10 border border-[#36D399]/35 rounded-lg px-3 py-1.5">
                {repairNotice}
              </div>
            )}
            <div className="text-[11px] text-[#7D8BA8]">
              Last verified at {new Date(report.checkedAt).toLocaleTimeString()} · Save files use tamper-evident checksums and strict unit allowlists.
            </div>
          </div>

          {/* Safe Player Profile */}
          <div className="panel-surface rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F2EEE4]">
              <UserCheck size={16} className="text-[#F5B742]" />
              Safe Player Profile
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={20}
                placeholder="Display name (max 20 chars)..."
                className="flex-1 px-3 py-2 rounded-lg bg-[#0B0E1A] border border-white/12 text-xs text-[#F2EEE4] placeholder:text-[#5F6E8E] focus:outline-none focus:border-[#F5B742]"
              />
              <button
                onClick={handleSaveName}
                className="px-4 py-2 rounded-lg retro-cta text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Save Name
              </button>
            </div>
            {nameFeedback && (
              <div
                className={`text-xs rounded-lg px-3 py-1.5 border ${
                  nameFeedback.kind === 'ok'
                    ? 'bg-[#36D399]/10 border-[#36D399]/35 text-[#7CECC2]'
                    : 'bg-[#F2645D]/10 border-[#F2645D]/35 text-[#FFA8A4]'
                }`}
              >
                {nameFeedback.text}
              </div>
            )}
            <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
              <button
                onClick={() => toggleSetting('strictFilter')}
                className="px-3 py-2 rounded-lg bg-[#0B0E1A]/75 border border-white/10 hover:border-white/25 flex items-center justify-between text-xs cursor-pointer"
              >
                <span className="text-[#D2D8E4]">Strict Text Filter</span>
                <span className={profile.strictFilter ? 'text-[#36D399] font-semibold' : 'text-[#9BA8C7]'}>
                  {profile.strictFilter ? 'On' : 'Off'}
                </span>
              </button>
              <button
                onClick={() => toggleSetting('confirmNewRun')}
                className="px-3 py-2 rounded-lg bg-[#0B0E1A]/75 border border-white/10 hover:border-white/25 flex items-center justify-between text-xs cursor-pointer"
              >
                <span className="text-[#D2D8E4]">Protect Active Runs</span>
                <span className={profile.confirmNewRun ? 'text-[#36D399] font-semibold' : 'text-[#9BA8C7]'}>
                  {profile.confirmNewRun ? 'On' : 'Off'}
                </span>
              </button>
            </div>
          </div>

          {/* Active Safeguards Overview */}
          <div className="panel-surface rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F2EEE4]">
                <Lock size={15} className="text-[#36D399]" />
                Active Arena Safeguards
              </div>
              <span className="text-[11px] font-medium text-[#9BA8C7]">
                {serverState === 'live'
                  ? 'Server protections active'
                  : serverState === 'checking'
                    ? 'Checking server...'
                    : 'Local device protections active'}
              </span>
            </div>
            <ul className="grid sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-[#C5CEE3]">
              <li className="flex items-center gap-2">
                <CheckCircle2 size={13} className="text-[#36D399] shrink-0" />
                Verified squad imports &amp; stat bounds
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={13} className="text-[#36D399] shrink-0" />
                Cross-game squad mismatch rejection
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={13} className="text-[#36D399] shrink-0" />
                Cryptographic random room codes
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={13} className="text-[#36D399] shrink-0" />
                Rate-limited room &amp; squad sharing
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={13} className="text-[#36D399] shrink-0" />
                Strict browser security headers
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={13} className="text-[#36D399] shrink-0" />
                Safe recovery screen &amp; zero trackers
              </li>
            </ul>
            {serverInfo && typeof serverInfo.activeRooms === 'number' && (
              <div className="pt-2 border-t border-white/8 text-[11px] text-[#7D8BA8] font-mono tabular-nums">
                Active ephemeral rooms: {serverInfo.activeRooms}
                {typeof serverInfo.maxRooms === 'number' ? ` / ${serverInfo.maxRooms}` : ''} · Rooms expire automatically.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
