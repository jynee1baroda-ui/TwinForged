import React from 'react';

interface EmberSpec {
  left: number;
  bottom: number;
  size: number;
  delay: number;
  duration: number;
  drift: number;
  color: string;
}

const EMBER_SEEDS: Omit<EmberSpec, 'color'>[] = [
  { left: 6, bottom: 4, size: 3, delay: 0, duration: 5.4, drift: 18 },
  { left: 12, bottom: 10, size: 4, delay: 1.4, duration: 6.2, drift: -14 },
  { left: 19, bottom: 2, size: 2.5, delay: 2.7, duration: 4.8, drift: 22 },
  { left: 26, bottom: 14, size: 3.5, delay: 0.6, duration: 6.8, drift: 12 },
  { left: 33, bottom: 6, size: 2.5, delay: 3.5, duration: 5.5, drift: -20 },
  { left: 41, bottom: 8, size: 4, delay: 1.9, duration: 7.1, drift: 16 },
  { left: 48, bottom: 2, size: 3, delay: 4.1, duration: 5.8, drift: -12 },
  { left: 54, bottom: 12, size: 3.5, delay: 0.9, duration: 6.4, drift: 20 },
  { left: 61, bottom: 5, size: 2.5, delay: 2.3, duration: 5.2, drift: -16 },
  { left: 68, bottom: 9, size: 4, delay: 3.8, duration: 6.9, drift: 14 },
  { left: 74, bottom: 3, size: 3, delay: 1.1, duration: 5.7, drift: -22 },
  { left: 81, bottom: 13, size: 3.5, delay: 2.9, duration: 6.1, drift: 15 },
  { left: 88, bottom: 6, size: 2.5, delay: 0.3, duration: 5.3, drift: -14 },
  { left: 94, bottom: 10, size: 4, delay: 4.5, duration: 6.6, drift: -18 },
  { left: 15, bottom: 22, size: 2, delay: 3.1, duration: 7.4, drift: 24 },
  { left: 37, bottom: 19, size: 3, delay: 2.1, duration: 6.3, drift: -15 },
  { left: 58, bottom: 24, size: 2, delay: 4.8, duration: 7.0, drift: 18 },
  { left: 77, bottom: 20, size: 3, delay: 1.6, duration: 5.9, drift: -12 },
  { left: 23, bottom: 30, size: 2, delay: 0.4, duration: 7.6, drift: 14 },
  { left: 64, bottom: 28, size: 2.5, delay: 3.4, duration: 6.7, drift: -16 },
  { left: 45, bottom: 16, size: 3, delay: 2.5, duration: 5.6, drift: 22 },
  { left: 85, bottom: 25, size: 2, delay: 1.2, duration: 7.2, drift: -18 },
];

const PALETTES = {
  amber: ['#F6CF77', '#E7B04B', '#FF9F45', '#FFE5A3'],
  gold: ['#FFEAA8', '#F5C758', '#E7B04B', '#FFF3CE'],
  mixed: ['#F6CF77', '#FF9F45', '#7CECC2', '#FFE5A3', '#F5B742'],
};

export const OakenEmbers: React.FC<{
  count?: number;
  tone?: 'amber' | 'gold' | 'mixed';
  className?: string;
}> = ({ count = 14, tone = 'amber', className = '' }) => {
  const palette = PALETTES[tone];
  const embers = EMBER_SEEDS.slice(0, Math.min(EMBER_SEEDS.length, Math.max(0, count)));

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden decorative-only ${className}`}
    >
      {embers.map((e, idx) => {
        const color = palette[idx % palette.length];
        return (
          <span
            key={idx}
            className="absolute rounded-full anim-ember-rise"
            style={{
              left: `${e.left}%`,
              bottom: `${e.bottom}%`,
              width: `${e.size}px`,
              height: `${e.size}px`,
              backgroundColor: color,
              boxShadow: `0 0 ${e.size * 3.5}px ${color}`,
              animationDelay: `${e.delay}s`,
              animationDuration: `${e.duration}s`,
              ['--ember-drift' as string]: `${e.drift}px`,
            }}
          />
        );
      })}
    </div>
  );
};

export const OakenHearthGlow: React.FC<{
  variant?: 'center' | 'left' | 'wide';
  className?: string;
}> = ({ variant = 'wide', className = '' }) => {
  const bg =
    variant === 'left'
      ? 'radial-gradient(ellipse 52% 62% at 18% 45%, rgba(245, 168, 62, 0.22), rgba(217, 119, 36, 0.08) 45%, transparent 72%)'
      : variant === 'center'
        ? 'radial-gradient(ellipse 58% 48% at 50% 42%, rgba(246, 186, 78, 0.24), rgba(180, 108, 32, 0.08) 48%, transparent 74%)'
        : 'radial-gradient(ellipse 72% 46% at 50% 92%, rgba(245, 152, 54, 0.24), rgba(190, 108, 28, 0.09) 42%, transparent 70%), radial-gradient(ellipse 42% 42% at 14% 24%, rgba(231, 176, 75, 0.14), transparent 65%), radial-gradient(ellipse 42% 42% at 86% 24%, rgba(54, 211, 153, 0.08), transparent 65%)';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 anim-lantern-flicker decorative-only ${className}`}
      style={{ background: bg }}
    />
  );
};

export const OakenCornerRivets: React.FC<{ size?: 'sm' | 'md'; className?: string }> = ({
  size = 'sm',
  className = '',
}) => {
  const dot = size === 'md' ? 'w-2 h-2' : 'w-1.5 h-1.5';
  const corners =
    size === 'md'
      ? ['top-2.5 left-2.5', 'top-2.5 right-2.5', 'bottom-2.5 left-2.5', 'bottom-2.5 right-2.5']
      : ['top-2 left-2', 'top-2 right-2', 'bottom-2 left-2', 'bottom-2 right-2'];
  const style: React.CSSProperties = {
    background: 'radial-gradient(circle at 35% 30%, #FFE8A3 0%, #B87B22 65%, #4F310E 100%)',
    boxShadow: '0 1px 2px rgba(0,0,0,0.85)',
  };

  return (
    <div aria-hidden="true" className={className}>
      {corners.map((pos) => (
        <span
          key={pos}
          className={`${dot} ${pos} rounded-full pointer-events-none absolute decorative-only`}
          style={style}
        />
      ))}
    </div>
  );
};

export const OakenDivider: React.FC<{ label?: string; className?: string }> = ({
  label,
  className = '',
}) => (
  <div className={`flex items-center gap-3 w-full ${className}`} role="separator">
    <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#E7B04B]/42 to-[#E7B04B]/70" />
    {label ? (
      <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.16em] text-[#E7B04B]/90 whitespace-nowrap">
        <span className="w-1.5 h-1.5 rotate-45 bg-[#F5C758] shadow-[0_0_8px_rgba(245,199,88,0.85)]" aria-hidden="true" />
        <span>{label}</span>
        <span className="w-1.5 h-1.5 rotate-45 bg-[#F5C758] shadow-[0_0_8px_rgba(245,199,88,0.85)]" aria-hidden="true" />
      </div>
    ) : (
      <span className="w-2 h-2 rotate-45 border border-[#F5C758]/80 bg-[#3B2816] shadow-[0_0_10px_rgba(245,199,88,0.65)]" aria-hidden="true" />
    )}
    <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#E7B04B]/42 to-[#E7B04B]/70" />
  </div>
);
