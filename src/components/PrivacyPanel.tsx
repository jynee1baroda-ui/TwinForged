import React, { useState } from 'react';
import {
  Download,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { sfx } from '../lib/audio';
import {
  deleteAllPlayerGameData,
  deleteAuthAccountIfRequested,
  exportGameplayDataJson,
} from '../lib/privacyControls';
import { PrivacyPolicyModal } from './PrivacyPolicyModal';

interface PrivacyPanelProps {
  onFlash: (msg: string) => void;
  onDeleted: () => void;
}

export const PrivacyPanel: React.FC<PrivacyPanelProps> = ({ onFlash, onDeleted }) => {
  const { user, signOut } = usePlayer();
  const [busy, setBusy] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [alsoDeleteAuth, setAlsoDeleteAuth] = useState(false);
  const [showPolicy, setShowPolicy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleExport = async () => {
    sfx.click();
    setErr(null);
    setBusy(true);
    try {
      const res = await exportGameplayDataJson();
      sfx.buy();
      onFlash(`Exported ${res.saveCount} cloud save(s) and ${res.matchCount} match(es) (no email/PII).`);
    } catch {
      setErr('Could not export your gameplay data right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAll = async () => {
    if (deleteConfirm.trim().toUpperCase() !== 'DELETE') return;
    sfx.click();
    setErr(null);
    setBusy(true);
    try {
      await deleteAllPlayerGameData();
      if (alsoDeleteAuth) {
        const authRes = await deleteAuthAccountIfRequested();
        if (!authRes.ok && authRes.needsRecentLogin) {
          onFlash('All game data deleted. Sign in again shortly if you also want to remove the auth login record.');
        }
      }
      onDeleted();
      await signOut();
    } catch {
      setErr('Could not finish deleting all cloud records. Please try again.');
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {err && (
        <div className="px-3.5 py-2 rounded-lg bg-[#F2645D]/14 border border-[#F2645D]/40 text-xs text-[#FFA8A4]">
          {err}
        </div>
      )}

      {/* Privacy Policy Summary */}
      <div className="panel-surface rounded-xl p-4 space-y-2 text-xs">
        <div className="font-semibold text-[#F2EEE4] flex items-center gap-1.5">
          <ShieldCheck size={14} className="text-[#36D399]" />
          Privacy-First Commitments
        </div>
        <ul className="space-y-1 text-[#9BA8C7] leading-relaxed">
          <li>• Zero advertising trackers, third-party analytics, or behavioral profiling.</li>
          <li>• No email addresses, real names, phone numbers, or passwords are saved in Twinforge&apos;s game database.</li>
          <li>• Account recovery is handled securely by your verified Google Sign-In.</li>
          <li>• Live 2v2 co-op hides internal player IDs from other players on the network.</li>
          <li>• Note: Hosting and authentication providers (Firebase / Google Cloud) process technical connection data under their own privacy policies.</li>
        </ul>
        <button
          type="button"
          onClick={() => setShowPolicy(true)}
          className="text-[11px] font-semibold text-[#9ED0FF] hover:text-[#F2EEE4] underline cursor-pointer pt-1"
        >
          Read full Privacy Policy &amp; Terms
        </button>
      </div>

      {/* Export Gameplay Data */}
      <div className="panel-surface rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <div className="font-semibold text-[#F2EEE4]">Export My Gameplay Data</div>
          <p className="text-[11px] text-[#9BA8C7] mt-0.5">
            Download a JSON file of your progression, saves, items, and match history (no email/PII).
          </p>
        </div>
        <button
          type="button"
          disabled={busy || !user}
          onClick={() => void handleExport()}
          className="px-3.5 py-2 rounded-lg bg-[#1D2542] hover:bg-[#273259] border border-white/15 font-semibold text-[#F2EEE4] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
        >
          <Download size={13} />
          Export JSON
        </button>
      </div>

      {/* Full Data Deletion */}
      <div className="rounded-xl p-4 bg-[#F2645D]/8 border border-[#F2645D]/35 space-y-2.5 text-xs">
        <div className="font-semibold text-[#FFA8A4] flex items-center gap-1.5">
          <Trash2 size={14} />
          Delete All My Saved Data
        </div>
        <p className="text-[11px] text-[#CBD4E6] leading-relaxed">
          Permanently deletes your cloud profile, save slots, backups, match history, hosted co-op rooms, guest co-op seat records, and local browser cache. Type <strong className="text-[#FFA8A4]">DELETE</strong> to confirm.
        </p>
        <label className="flex items-start gap-2 text-[11px] text-[#CBD4E6] cursor-pointer">
          <input
            type="checkbox"
            checked={alsoDeleteAuth}
            onChange={(e) => setAlsoDeleteAuth(e.target.checked)}
            className="mt-0.5 accent-[#F2645D]"
          />
          <span>
            Also delete my underlying sign-in account record (may require a recent sign-in).
          </span>
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            value={deleteConfirm}
            onChange={(e) => setDeleteConfirm(e.target.value)}
            placeholder="Type DELETE"
            className="flex-1 min-w-[140px] px-3 py-1.5 rounded-lg bg-[#0A0E18] border border-[#F2645D]/40 text-xs font-mono text-[#F2EEE4]"
          />
          <button
            type="button"
            disabled={busy || deleteConfirm.trim().toUpperCase() !== 'DELETE'}
            onClick={() => void handleDeleteAll()}
            className="px-4 py-1.5 rounded-lg bg-[#F2645D] hover:bg-[#FF766F] text-white font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Delete Permanently
          </button>
        </div>
      </div>

      {showPolicy && <PrivacyPolicyModal onClose={() => setShowPolicy(false)} />}
    </div>
  );
};
