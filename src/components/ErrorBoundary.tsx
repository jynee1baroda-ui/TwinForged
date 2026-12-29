import React from 'react';
import { RotateCcw, ShieldCheck } from 'lucide-react';

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    const msg = String(error?.message || '');
    const isChunkLoadError =
      /dynamically imported module|failed to fetch|loading chunk|importing a module script/i.test(msg);
    if (isChunkLoadError) {
      try {
        const lastReload = Number(window.sessionStorage.getItem('tf_chunk_reload_at') || '0');
        if (!lastReload || Date.now() - lastReload > 15000) {
          window.sessionStorage.setItem('tf_chunk_reload_at', String(Date.now()));
          window.location.reload();
        }
      } catch {
        // Safely contained so raw stack details are never exposed in the UI
      }
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen bg-[#0B0E1A] text-[#F2EEE4] flex items-center justify-center p-6">
        <div className="max-w-md w-full modal-frame rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#36D399]/12 border border-[#36D399]/40 flex items-center justify-center text-[#36D399] mx-auto">
            <ShieldCheck size={22} />
          </div>
          <h1 className="font-display text-3xl font-bold text-[#F5B742]">Safety Recovery Mode</h1>
          <p className="text-sm text-[#9BA8C7] leading-relaxed">
            Twinforge Arena paused safely to protect your saved progress. Reload to resume smoothly from your last checkpoint.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="retro-cta py-3 px-6 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw size={15} />
            Reload Twinforge Arena
          </button>
        </div>
      </div>
    );
  }
}
