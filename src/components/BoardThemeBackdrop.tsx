import React from 'react';
import { getBoardTheme } from '../lib/cosmetics';

interface BoardThemeBackdropProps {
  themeId?: string | null;
  defaultBgUrl: string;
  defaultAlt: string;
  overlayClassName?: string;
  compact?: boolean;
}

const PARTICLES = [
  { left: '8%', top: '76%', delay: '0s', dur: '5.2s', size: 4 },
  { left: '16%', top: '34%', delay: '1.1s', dur: '6.1s', size: 3 },
  { left: '25%', top: '82%', delay: '0.6s', dur: '4.9s', size: 5 },
  { left: '38%', top: '20%', delay: '2.0s', dur: '5.8s', size: 3 },
  { left: '62%', top: '78%', delay: '0.4s', dur: '5.4s', size: 4 },
  { left: '74%', top: '28%', delay: '1.7s', dur: '6.4s', size: 3 },
  { left: '84%', top: '72%', delay: '0.9s', dur: '4.7s', size: 5 },
  { left: '92%', top: '38%', delay: '1.5s', dur: '5.9s', size: 4 },
];

/**
 * Renders the equipped Board Theme artwork, carved corner ornaments, tint wash,
 * and subtle theme-specific ambient particles across all arenas and previews.
 */
export const BoardThemeBackdrop: React.FC<BoardThemeBackdropProps> = ({
  themeId,
  defaultBgUrl,
  defaultAlt,
  overlayClassName = 'bg-[#101318]/36',
  compact = false,
}) => {
  const theme = getBoardTheme(themeId);
  const isCustomTheme = theme.id !== 'oaken_classic';
  const bgUrl = isCustomTheme && theme.boardBgUrl ? theme.boardBgUrl : defaultBgUrl;
  const ambient = theme.ambientKind ?? 'hearth';

  const particleColor =
    ambient === 'glade'
      ? '#6EE7B7'
      : ambient === 'ember'
      ? '#FF964F'
      : ambient === 'frost'
      ? '#93E8FF'
      : ambient === 'gilded'
      ? '#FFE28A'
      : '#F5C758';

  const washGradient =
    ambient === 'glade'
      ? 'radial-gradient(ellipse 95% 80% at 50% 50%, rgba(16, 48, 36, 0.16) 0%, rgba(8, 28, 21, 0.56) 100%)'
      : ambient === 'ember'
      ? 'radial-gradient(ellipse 95% 80% at 50% 50%, rgba(58, 22, 10, 0.18) 0%, rgba(28, 10, 6, 0.58) 100%)'
      : ambient === 'frost'
      ? 'radial-gradient(ellipse 95% 80% at 50% 50%, rgba(22, 54, 92, 0.18) 0%, rgba(8, 18, 36, 0.56) 100%)'
      : ambient === 'gilded'
      ? 'radial-gradient(ellipse 95% 80% at 50% 50%, rgba(72, 48, 14, 0.14) 0%, rgba(24, 15, 6, 0.54) 100%)'
      : undefined;

  const cornerStroke = theme.primaryColor;

  return (
    <>
      <img
        src={bgUrl}
        alt={isCustomTheme ? `${theme.name} tabletop board surface` : defaultAlt}
        referrerPolicy="no-referrer"
        className={`absolute inset-0 w-full h-full object-cover pointer-events-none transition-opacity duration-300 ${
          isCustomTheme ? 'opacity-90' : 'opacity-80'
        }`}
      />
      <div
        className={`absolute inset-0 pointer-events-none ${overlayClassName}`}
        style={washGradient ? { background: washGradient } : undefined}
      />

      {/* Carved Corner Filigree / Theme Ornaments */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full z-[2] opacity-80"
        preserveAspectRatio="none"
        viewBox="0 0 400 260"
      >
        {/* Top-left & bottom-right carved bracket accents */}
        <path
          d="M10 34 L10 10 L34 10"
          fill="none"
          stroke={cornerStroke}
          strokeWidth={isCustomTheme ? '2' : '1.4'}
          strokeLinecap="round"
        />
        <circle cx="15" cy="15" r="2.2" fill={cornerStroke} opacity="0.85" />
        <path
          d="M390 34 L390 10 L366 10"
          fill="none"
          stroke={cornerStroke}
          strokeWidth={isCustomTheme ? '2' : '1.4'}
          strokeLinecap="round"
        />
        <circle cx="385" cy="15" r="2.2" fill={cornerStroke} opacity="0.85" />
        <path
          d="M10 226 L10 250 L34 250"
          fill="none"
          stroke={cornerStroke}
          strokeWidth={isCustomTheme ? '2' : '1.4'}
          strokeLinecap="round"
        />
        <circle cx="15" cy="245" r="2.2" fill={cornerStroke} opacity="0.85" />
        <path
          d="M390 226 L390 250 L366 250"
          fill="none"
          stroke={cornerStroke}
          strokeWidth={isCustomTheme ? '2' : '1.4'}
          strokeLinecap="round"
        />
        <circle cx="385" cy="245" r="2.2" fill={cornerStroke} opacity="0.85" />
      </svg>

      {/* Theme-Specific Ambient Motes */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-[3]">
        {(compact ? PARTICLES.slice(0, 5) : PARTICLES).map((p, i) => (
          <span
            key={i}
            className={`absolute rounded-full ${
              ambient === 'frost'
                ? 'anim-frost-drift'
                : ambient === 'ember'
                ? 'anim-ember-drift'
                : 'anim-mote-float'
            }`}
            style={{
              left: p.left,
              top: p.top,
              width: p.size,
              height: p.size,
              backgroundColor: particleColor,
              boxShadow: `0 0 ${p.size * 2.5}px ${particleColor}`,
              animationDelay: p.delay,
              animationDuration: p.dur,
              opacity: isCustomTheme ? 0.78 : 0.45,
            }}
          />
        ))}
      </div>
    </>
  );
};
