import React from 'react';
import { Lock, ShieldCheck, Trash2, X } from 'lucide-react';

interface PrivacyPolicyModalProps {
  onClose: () => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({ onClose }) => {
  return (
    <div
      className="fixed inset-0 z-[70] overlay-scrim flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Privacy Policy and Terms"
    >
      <div className="modal-frame rounded-2xl max-w-2xl w-full max-h-[86vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#36D399]/15 border border-[#36D399]/40 flex items-center justify-center text-[#7CECC2]">
              <ShieldCheck size={18} />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#F5F1E8]">
                Privacy Policy &amp; Terms
              </h2>
              <p className="text-[11px] text-[#9BA8C7]">
                Privacy by design · Updated December 2026
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy policy"
            className="p-2 rounded-lg bg-[#1A2136] hover:bg-[#252E4A] border border-white/10 text-[#CBD4E6] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-xs text-[#CBD4E6] leading-relaxed">
          <section className="space-y-1.5">
            <h3 className="text-sm font-bold text-[#F5F1E8]">1. What Twinforge Arena Saves</h3>
            <p>
              To preserve your progress and active multiplayer co-op rooms across server restarts,
              Twinforge Arena stores only gameplay data: your chosen display name, XP and level,
              unlocked relics/units, crafted items, currency, saved runs, match history, and
              accessibility preferences.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-bold text-[#F5F1E8]">2. What We Never Collect or Sell</h3>
            <p>
              Twinforge Arena does <strong className="text-[#7CECC2]">not</strong> store your email
              address, real name, phone number, address, date of birth, photos, contacts, precise
              location, or passwords inside the game database. We do not use advertising trackers,
              third-party analytics, cross-site profiling, data brokers, or paid telemetry.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-bold text-[#F5F1E8] flex items-center gap-1.5">
              <Lock size={13} className="text-[#F5B742]" />
              3. Authentication &amp; Hosting Disclosure
            </h3>
            <p>
              Sign-in is handled through Google &amp; Firebase Authentication so every player&apos;s
              saves and co-op rooms stay isolated and protected. Hosting and authentication
              providers (Google Cloud / Firebase) may process technical connection metadata such as
              IP addresses and authentication tokens under their own privacy policies — our game
              code cannot override platform-level retention policies.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-bold text-[#F5F1E8]">4. Multiplayer Privacy</h3>
            <p>
              In live 2v2 co-op rooms, other players only see your chosen display name, unit board,
              and in-match pings/gifts. Internal account identifiers are stripped from live room
              broadcasts before leaving the server.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-bold text-[#F5F1E8] flex items-center gap-1.5">
              <Trash2 size={13} className="text-[#FFA8A4]" />
              5. Your Data Controls
            </h3>
            <p>
              Inside <strong className="text-[#F5F1E8]">Account → Privacy &amp; Data</strong>, you
              can export your gameplay data as JSON (with zero email/PII) or permanently delete your
              cloud profile, save slots, backups, match history, hosted rooms, and co-op seat
              records at any time. You may also optionally request deletion of your underlying
              sign-in account.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-bold text-[#F5F1E8]">6. Fair Play &amp; Terms</h3>
            <p>
              Twinforge Arena is provided as-is for entertainment. Do not attempt to disrupt live
              rooms, bypass access rules, or submit abusive display names or pings. Server-side
              rate limits and room rules help keep matches fair for everyone.
            </p>
          </section>
        </div>

        <div className="px-6 py-3.5 border-t border-white/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl retro-cta text-xs font-semibold cursor-pointer"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};
