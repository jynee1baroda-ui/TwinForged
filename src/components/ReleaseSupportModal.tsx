import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  Check,
  Copy,
  Download,
  FileCode2,
  Send,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { sfx } from '../lib/audio';
import {
  APP_VERSION,
  CHANGELOG_ENTRIES,
  KNOWN_ISSUES,
  OPEN_SOURCE_CREDITS,
  RELEASE_CHANNEL,
  RELEASE_DATE,
  buildDiagnosticReport,
} from '../lib/releaseInfo';

interface ReleaseSupportModalProps {
  initialTab?: 'changelog' | 'report' | 'diagnostics';
  onClose: () => void;
}

export const ReleaseSupportModal: React.FC<ReleaseSupportModalProps> = ({
  initialTab = 'changelog',
  onClose,
}) => {
  const { user, sync, preferences } = usePlayer();
  const [tab, setTab] = useState<'changelog' | 'report' | 'diagnostics'>(initialTab);
  const [category, setCategory] = useState<'bug' | 'exploit' | 'balance' | 'feedback'>('bug');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copiedDiag, setCopiedDiag] = useState(false);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose]);

  const diagnosticSnapshot = useMemo(
    () =>
      buildDiagnosticReport({
        signedIn: Boolean(user),
        syncState: sync.state,
        queuedCount: sync.queuedCount,
        preferences,
      }),
    [user, sync.state, sync.queuedCount, preferences]
  );

  const diagnosticJson = useMemo(() => JSON.stringify(diagnosticSnapshot, null, 2), [diagnosticSnapshot]);

  const handleCopyDiag = async () => {
    sfx.click();
    try {
      await navigator.clipboard.writeText(diagnosticJson);
      setCopiedDiag(true);
      window.setTimeout(() => setCopiedDiag(false), 2200);
    } catch {
      setErr('Clipboard access was blocked. Use Download JSON instead.');
    }
  };

  const handleDownloadDiag = () => {
    sfx.click();
    const blob = new Blob([diagnosticJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `twinforge-diagnostics-v${APP_VERSION}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErr(null);
    const trimmedTitle = title.trim();
    const trimmedDetails = details.trim();
    if (trimmedTitle.length < 3 || trimmedDetails.length < 8) {
      sfx.error();
      setErr('Please enter a short summary title and at least 8 characters describing the issue.');
      return;
    }

    setSubmitting(true);
    try {
      const combinedDetails = includeDiagnostics
        ? `${trimmedDetails}\n\n[Diagnostics v${APP_VERSION} · ${diagnosticSnapshot.environment.viewport} · sync:${diagnosticSnapshot.accountStatus.cloudSyncState}]`
        : trimmedDetails;

      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          title: trimmedTitle,
          details: combinedDetails.slice(0, 1200),
          version: APP_VERSION,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; ticketId?: string; error?: string };
      if (!res.ok || !data.ok) {
        sfx.error();
        setErr(data.error || 'Could not submit report right now. You can export your diagnostics below.');
        return;
      }
      sfx.buy();
      setSubmittedTicket(data.ticketId || `TF-RPT-${Date.now().toString(36).toUpperCase()}`);
      setTitle('');
      setDetails('');
    } catch {
      sfx.error();
      setErr('Network offline — report could not be sent. Download your non-PII diagnostics instead.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overlay-scrim flex items-center justify-center p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Release notes, bug reporting, and diagnostics"
        className="w-full max-w-2xl modal-frame rounded-2xl overflow-hidden anim-toast-in max-h-[86vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#F5B742]/14 border border-[#F5B742]/45 flex items-center justify-center text-[#F5B742] shrink-0">
              <Sparkles size={19} />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F2EEE4] leading-none">
                Release v{APP_VERSION} &amp; Support
              </h2>
              <p className="text-xs text-[#9BA8C7] mt-1 truncate">
                {RELEASE_CHANNEL} · Updated {RELEASE_DATE} · Zero-PII Diagnostics
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onClose();
            }}
            className="p-2 rounded-lg hover:bg-white/10 text-[#9BA8C7] hover:text-[#F2EEE4] cursor-pointer"
            aria-label="Close Support modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 flex items-center gap-3 border-b border-white/10 text-xs font-semibold shrink-0 overflow-x-auto">
          {(
            [
              { id: 'changelog', label: 'Changelog & Known Issues', icon: Sparkles },
              { id: 'report', label: 'Report Bug / Exploit', icon: Bug },
              { id: 'diagnostics', label: 'Diagnostics & Credits', icon: FileCode2 },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  sfx.click();
                  setTab(t.id);
                }}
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

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 min-h-0 space-y-4">
          {tab === 'changelog' && (
            <>
              <div className="space-y-3">
                {CHANGELOG_ENTRIES.map((entry, idx) => (
                  <div
                    key={entry.version}
                    className={`rounded-xl p-4 border space-y-2 ${
                      idx === 0
                        ? 'bg-[#141A2E]/95 border-[#F5B742]/45'
                        : 'panel-surface'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-display text-base font-bold text-[#FFF4DC]">
                        v{entry.version} — {entry.title}
                      </div>
                      <span className="text-[11px] font-mono text-[#9BA8C7]">{entry.date}</span>
                    </div>
                    <ul className="space-y-1 text-xs text-[#CBD4E6] leading-relaxed">
                      {entry.highlights.map((h) => (
                        <li key={h}>• {h}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="panel-surface rounded-xl p-4 space-y-2">
                <div className="text-xs font-bold text-[#F5C758] flex items-center gap-1.5">
                  <AlertTriangle size={13} />
                  Known Issues &amp; Browser Notes
                </div>
                <ul className="space-y-1 text-xs text-[#9BA8C7] leading-relaxed">
                  {KNOWN_ISSUES.map((issue) => (
                    <li key={issue}>• {issue}</li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {tab === 'report' && (
            <form onSubmit={handleSubmitReport} className="space-y-4">
              {submittedTicket && (
                <div className="rounded-xl bg-[#36D399]/14 border border-[#36D399]/45 p-3.5 text-xs text-[#9DF2D1] flex items-center justify-between gap-2">
                  <span>
                    Report logged cleanly! Reference Ticket: <strong className="font-mono">{submittedTicket}</strong>
                  </span>
                </div>
              )}

              {err && (
                <div className="rounded-xl bg-[#F2645D]/14 border border-[#F2645D]/40 p-3 text-xs text-[#FFA8A4]">
                  {err}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#F2EEE4]">Report Category</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {(
                    [
                      { id: 'bug', label: 'Bug / UI' },
                      { id: 'exploit', label: 'Exploit / Security' },
                      { id: 'balance', label: 'Unit Balance' },
                      { id: 'feedback', label: 'Suggestion' },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setCategory(cat.id);
                      }}
                      className={`py-2 px-3 rounded-xl border font-semibold cursor-pointer transition-colors ${
                        category === cat.id
                          ? cat.id === 'exploit'
                            ? 'bg-[#F2645D]/18 border-[#F2645D] text-[#FFA8A4]'
                            : 'bg-[#F5B742]/15 border-[#F5B742] text-[#FFF4DC]'
                          : 'bg-[#141A2E] border-white/12 text-[#9BA8C7] hover:border-white/25'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="tf-report-title" className="text-xs font-semibold text-[#F2EEE4]">
                  Short Summary
                </label>
                <input
                  id="tf-report-title"
                  type="text"
                  maxLength={80}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Iron Guard ability didn't shield adjacent ally on Round 4"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#0B0E1A] border border-white/15 focus:border-[#F5B742] outline-none text-xs text-[#F2EEE4]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="tf-report-details" className="text-xs font-semibold text-[#F2EEE4]">
                  What happened &amp; steps to reproduce
                </label>
                <textarea
                  id="tf-report-details"
                  rows={4}
                  maxLength={1000}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Describe the mode (Crown Hex, Banner Clash, Relic Blitz), round, and what happened..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#0B0E1A] border border-white/15 focus:border-[#F5B742] outline-none text-xs text-[#F2EEE4] resize-none"
                />
              </div>

              <label className="flex items-start gap-2 text-xs text-[#CBD4E6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeDiagnostics}
                  onChange={(e) => setIncludeDiagnostics(e.target.checked)}
                  className="mt-0.5 accent-[#F5B742]"
                />
                <span>
                  Attach anonymous environment summary (version <span className="font-mono">v{APP_VERSION}</span>, screen size, sync status — never includes email or personal data).
                </span>
              </label>

              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-[11px] text-[#9BA8C7] inline-flex items-center gap-1">
                  <ShieldAlert size={12} className="text-[#36D399]" />
                  Private &amp; PII-free submission
                </span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl retro-cta text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send size={13} />
                  {submitting ? 'Sending...' : 'Submit Report'}
                </button>
              </div>
            </form>
          )}

          {tab === 'diagnostics' && (
            <>
              <div className="panel-surface rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#F2EEE4]">Non-PII Diagnostic Snapshot</div>
                    <p className="text-[11px] text-[#9BA8C7] mt-0.5">
                      Safe to share when troubleshooting — excludes emails, account IDs, and private keys.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyDiag()}
                      className="px-3 py-1.5 rounded-lg bg-[#141A2E] hover:bg-[#1E2642] border border-white/15 text-xs font-semibold text-[#F2EEE4] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedDiag ? <Check size={13} className="text-[#36D399]" /> : <Copy size={13} />}
                      {copiedDiag ? 'Copied' : 'Copy JSON'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadDiag}
                      className="px-3 py-1.5 rounded-lg bg-[#141A2E] hover:bg-[#1E2642] border border-white/15 text-xs font-semibold text-[#F2EEE4] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download size={13} className="text-[#F5B742]" />
                      Download
                    </button>
                  </div>
                </div>
                <pre className="rounded-lg bg-[#080B14] border border-white/10 p-3 text-[11px] font-mono text-[#CBD4E6] overflow-x-auto max-h-48">
                  {diagnosticJson}
                </pre>
              </div>

              <div className="panel-surface rounded-xl p-4 space-y-2">
                <div className="text-xs font-bold text-[#F2EEE4]">Third-Party Libraries &amp; Asset Attribution</div>
                <div className="grid sm:grid-cols-2 gap-2 text-[11px]">
                  {OPEN_SOURCE_CREDITS.map((c) => (
                    <div
                      key={c.name}
                      className="rounded-lg bg-[#0B0E1A]/80 border border-white/8 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#F2EEE4] truncate">{c.name}</div>
                        <div className="text-[#9BA8C7] truncate">{c.role}</div>
                      </div>
                      <span className="font-mono text-[10px] text-[#7CE8FF] shrink-0">{c.license}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
