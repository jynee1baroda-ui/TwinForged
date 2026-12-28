import React from 'react';
import {
  PedestalSealId,
  VictoryStampId,
  getPedestalSeal,
  getVictoryStamp,
} from '../lib/cosmetics';

interface VictoryStampBannerProps {
  stampId?: VictoryStampId | string | null;
  size?: 'sm' | 'md';
  labelOverride?: string;
  animateKey?: string | number;
  className?: string;
}

const StampArtworkSvg: React.FC<{ stampId: string }> = ({ stampId }) => {
  switch (stampId) {
    case 'sunforged_seal':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]" aria-hidden="true">
          <defs>
            <linearGradient id="sunGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF8DF" />
              <stop offset="55%" stopColor="#F6CF77" />
              <stop offset="100%" stopColor="#B87318" />
            </linearGradient>
          </defs>
          {/* Radiant sun rays */}
          {Array.from({ length: 12 }).map((_, i) => (
            <polygon
              key={i}
              points="40,4 43,15 37,15"
              fill="url(#sunGold)"
              transform={`rotate(${i * 30} 40 40)`}
            />
          ))}
          <circle cx="40" cy="40" r="21" fill="none" stroke="#FFF4D0" strokeWidth="1.8" strokeDasharray="3 2" />
          {/* Forged Hammer & Crowned Sun Core */}
          <path d="M29 29 L51 29 L48 37 L32 37 Z" fill="url(#sunGold)" stroke="#4A2804" strokeWidth="1.2" />
          <rect x="37" y="37" width="6" height="17" rx="1.5" fill="url(#sunGold)" stroke="#4A2804" strokeWidth="1.2" />
          <circle cx="40" cy="24" r="3" fill="#FFFDF2" />
        </svg>
      );
    case 'emerald_laurel':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]" aria-hidden="true">
          <circle cx="40" cy="40" r="28" fill="none" stroke="#A7F3D0" strokeWidth="1.4" strokeDasharray="4 3" />
          {/* Left & Right Laurel Wreath Boughs */}
          <path
            d="M36 58 C22 52 17 36 25 22 C29 28 31 35 30 43 C32 48 34 53 36 58 Z"
            fill="#A7F3D0"
            opacity="0.92"
          />
          <path
            d="M44 58 C58 52 63 36 55 22 C51 28 49 35 50 43 C48 48 46 53 44 58 Z"
            fill="#A7F3D0"
            opacity="0.92"
          />
          {/* Center Elderwood Spearhead Shield */}
          <path d="M40 19 L50 28 L47 47 L40 53 L33 47 L30 28 Z" fill="#E8FFF5" stroke="#0B3B2A" strokeWidth="1.6" />
          <path d="M40 24 L40 47" stroke="#1F8A62" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'crimson_banner':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.7)]" aria-hidden="true">
          {/* Crossed Broadswords */}
          <g stroke="#3F0B10" strokeWidth="1.2">
            <path d="M22 56 L55 21 L59 25 L26 60 Z" fill="#FFE6DE" />
            <path d="M58 56 L25 21 L21 25 L54 60 Z" fill="#FFD1C7" />
          </g>
          {/* Center Warlord Shield */}
          <path d="M40 23 L52 29 L49 46 L40 54 L31 46 L28 29 Z" fill="#C9333C" stroke="#FFE5B8" strokeWidth="2" />
          <path d="M40 28 L45 38 L40 48 L35 38 Z" fill="#FFE5B8" />
        </svg>
      );
    case 'sovereign_crest':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 drop-shadow-[0_2px_5px_rgba(0,0,0,0.75)]" aria-hidden="true">
          <circle cx="40" cy="40" r="30" fill="none" stroke="#FFF4C8" strokeWidth="1.6" strokeDasharray="2 3" />
          {/* Grand Crown Silhouette */}
          <path
            d="M21 47 L18 28 L30 37 L40 22 L50 37 L62 28 L59 47 Z"
            fill="#FFF7DC"
            stroke="#5C3608"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <rect x="21" y="48" width="38" height="6.5" rx="2" fill="#FFE8A3" stroke="#5C3608" strokeWidth="1.4" />
          {/* Jewels */}
          <circle cx="40" cy="19" r="2.6" fill="#FFFDF2" />
          <circle cx="31" cy="51.2" r="1.8" fill="#B8391E" />
          <circle cx="40" cy="51.2" r="2.1" fill="#34A87F" />
          <circle cx="49" cy="51.2" r="1.8" fill="#5BA4F5" />
        </svg>
      );
    default:
      // wax_classic: Twinforge Guildhall Anvil & Shield Wax Impression
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]" aria-hidden="true">
          <circle cx="40" cy="40" r="28" fill="none" stroke="#FFE1AF" strokeWidth="1.5" strokeDasharray="5 2.5" />
          <path
            d="M25 32 L55 32 L51 40 L45 40 L48 51 L32 51 L35 40 L29 40 Z"
            fill="#FFE9C4"
            stroke="#4F160D"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M40 21 L44 28 L40 31 L36 28 Z" fill="#FFD17A" />
        </svg>
      );
  }
};

/**
 * Handcrafted animated Wax / Sovereign Stamp emblem shown on Victory modals
 * across Crown Hex, 2v2 Co-op, Banner Clash, Relic Blitz, and the Shard Armory preview.
 */
export const VictoryStampBanner: React.FC<VictoryStampBannerProps> = ({
  stampId,
  size = 'md',
  labelOverride,
  animateKey,
  className = '',
}) => {
  const stamp = getVictoryStamp(stampId);
  const label = labelOverride ?? stamp.stampLabel ?? 'VICTORY';

  if (size === 'sm') {
    return (
      <div
        key={animateKey}
        className={`inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase text-[#FFF8E8] anim-victory-stamp ${
          stamp.stampClass ?? 'victory-stamp-wax_classic'
        } ${className}`}
      >
        <span className="w-5 h-5 rounded-full bg-black/25 flex items-center justify-center shrink-0">
          <span className="scale-[0.42] origin-center inline-flex">
            <StampArtworkSvg stampId={stamp.id} />
          </span>
        </span>
        <span>{label}</span>
      </div>
    );
  }

  return (
    <div key={animateKey} className={`relative flex flex-col items-center gap-2 anim-victory-stamp ${className}`}>
      {/* Radiant wax slam ring burst */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 w-20 h-20 rounded-full border-2 anim-victory-burst"
        style={{ borderColor: stamp.primaryColor }}
      />
      <div className="relative flex items-center justify-center">
        {/* Twin swallowtail cloth ribbon */}
        <svg
          aria-hidden="true"
          viewBox="0 0 110 40"
          className="pointer-events-none absolute -bottom-2.5 w-24 h-8 opacity-95"
        >
          <polygon
            points="10,4 38,4 38,34 22,26 10,36"
            fill={stamp.secondaryColor}
            stroke={stamp.primaryColor}
            strokeWidth="1.2"
          />
          <polygon
            points="100,4 72,4 72,34 88,26 100,36"
            fill={stamp.secondaryColor}
            stroke={stamp.primaryColor}
            strokeWidth="1.2"
          />
        </svg>

        <div
          className={`relative w-20 h-20 rounded-full flex items-center justify-center ${
            stamp.stampClass ?? 'victory-stamp-wax_classic'
          }`}
        >
          <span className="absolute inset-1 rounded-full border border-dashed border-white/45 pointer-events-none" />
          {stamp.id === 'sovereign_crest' && (
            <span className="absolute -inset-1.5 rounded-full border border-[#FFE8A3]/55 pointer-events-none" />
          )}
          <StampArtworkSvg stampId={stamp.id} />
        </div>
      </div>
      <div
        className="relative z-10 px-3.5 py-1 rounded-full text-[10px] font-mono font-bold tracking-[0.16em] uppercase border shadow-md"
        style={{
          color: '#FFF7E2',
          backgroundColor: 'rgba(18, 12, 8, 0.92)',
          borderColor: `${stamp.primaryColor}99`,
        }}
      >
        {label}
      </div>
    </div>
  );
};

interface ChampionPedestalProps {
  sealId?: PedestalSealId | string | null;
  active?: boolean;
  children: React.ReactNode;
  className?: string;
}

/**
 * Hand-sculpted SVG runic pedestal bezel and aura cradling ally UnitEmblem medallions.
 */
export const ChampionPedestal: React.FC<ChampionPedestalProps> = ({
  sealId,
  active = true,
  children,
  className = '',
}) => {
  if (!active) {
    return <>{children}</>;
  }
  const seal = getPedestalSeal(sealId);
  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-full p-[3px] transition-transform ${
        seal.pedestalClass ?? 'pedestal-seal-carved_amber'
      } ${className}`}
    >
      {/* Ornate SVG Ring Overlay Tailored per Pedestal Seal */}
      <svg
        aria-hidden="true"
        viewBox="0 0 48 48"
        className={`pointer-events-none absolute -inset-[3px] w-[calc(100%+6px)] h-[calc(100%+6px)] ${
          seal.id === 'sovereign_crown' || seal.id === 'runic_frost' ? 'anim-rune-orbit' : ''
        }`}
      >
        {seal.id === 'carved_amber' && (
          <>
            <circle cx="24" cy="4" r="1.4" fill="#F0BC5A" />
            <circle cx="44" cy="24" r="1.4" fill="#F0BC5A" />
            <circle cx="24" cy="44" r="1.4" fill="#F0BC5A" />
            <circle cx="4" cy="24" r="1.4" fill="#F0BC5A" />
          </>
        )}
        {seal.id === 'emerald_ivy' && (
          <>
            <circle cx="24" cy="24" r="21.5" fill="none" stroke="#52E5B0" strokeWidth="1" strokeDasharray="5 3" opacity="0.85" />
            <path d="M12 37 C17 42 31 42 36 37" fill="none" stroke="#A7F3D0" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="24" cy="43" r="1.7" fill="#A7F3D0" />
          </>
        )}
        {seal.id === 'ember_crest' && (
          <>
            <circle cx="24" cy="24" r="21.5" fill="none" stroke="#FF8D4D" strokeWidth="1.3" strokeDasharray="3 3" opacity="0.92" />
            <polygon points="24,1.5 26.2,5.5 21.8,5.5" fill="#FFCB63" />
            <polygon points="24,46.5 26.2,42.5 21.8,42.5" fill="#FFCB63" />
            <polygon points="1.5,24 5.5,26.2 5.5,21.8" fill="#FF8D4D" />
            <polygon points="46.5,24 42.5,26.2 42.5,21.8" fill="#FF8D4D" />
          </>
        )}
        {seal.id === 'runic_frost' && (
          <>
            <polygon
              points="24,2 39,9 46,24 39,39 24,46 9,39 2,24 9,9"
              fill="none"
              stroke="#7CE8FF"
              strokeWidth="1.2"
              opacity="0.85"
            />
            <circle cx="24" cy="2" r="1.6" fill="#E0F7FF" />
            <circle cx="46" cy="24" r="1.6" fill="#E0F7FF" />
            <circle cx="24" cy="46" r="1.6" fill="#E0F7FF" />
            <circle cx="2" cy="24" r="1.6" fill="#E0F7FF" />
          </>
        )}
        {seal.id === 'sovereign_crown' && (
          <>
            <circle cx="24" cy="24" r="22" fill="none" stroke="#FFE8A3" strokeWidth="1.3" strokeDasharray="4 2" />
            <polygon points="24,0.5 27,5.5 21,5.5" fill="#FFF7D6" />
            <polygon points="24,47.5 27,42.5 21,42.5" fill="#F6CF77" />
            <polygon points="0.5,24 5.5,27 5.5,21" fill="#F6CF77" />
            <polygon points="47.5,24 42.5,27 42.5,21" fill="#F6CF77" />
          </>
        )}
      </svg>
      {children}
    </div>
  );
};
