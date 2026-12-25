import React, { useEffect, useState } from 'react';
import { Bell, Music, Sparkles, Volume2 } from 'lucide-react';
import { CaptionEvent, sfx } from '../lib/audio';
import { usePlayer } from '../context/PlayerContext';

export const CaptionOverlay: React.FC = () => {
  const { preferences } = usePlayer();
  const [captions, setCaptions] = useState<CaptionEvent[]>([]);

  useEffect(() => {
    if (!preferences.audio.captions) {
      setCaptions([]);
      return;
    }
    const unsub = sfx.subscribeCaptions((evt) => {
      setCaptions((cur) => [...cur.slice(-2), evt]);
      window.setTimeout(() => {
        setCaptions((cur) => cur.filter((x) => x.id !== evt.id));
      }, 2800);
    });
    return unsub;
  }, [preferences.audio.captions]);

  if (!preferences.audio.captions || captions.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 left-4 z-50 flex flex-col gap-1.5 pointer-events-none max-w-xs"
      role="status"
      aria-live="polite"
      aria-label="Audio captions"
    >
      {captions.map((c) => {
        const Icon =
          c.category === 'notify'
            ? Bell
            : c.category === 'music'
              ? Music
              : c.category === 'ambient'
                ? Sparkles
                : Volume2;
        return (
          <div
            key={c.id}
            className="modal-frame rounded-lg px-3 py-1.5 text-xs font-mono text-[#F2EEE4] flex items-center gap-2 border-[#F5B742]/55"
          >
            <Icon size={13} className="text-[#F5B742] shrink-0" aria-hidden="true" />
            <span className="uppercase text-[10px] text-[#9BA8C7]">[{c.category}]</span>
            <span className="truncate">{c.text}</span>
          </div>
        );
      })}
    </div>
  );
};
