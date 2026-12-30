import React, { useEffect, useId, useRef } from 'react';
import {
  PedestalSealId,
  VictoryStampId,
  getPedestalSeal,
  getVictoryStamp,
} from '../lib/cosmetics';

interface VictoryStampBannerProps {
  stampId?: VictoryStampId | string | null;
  size?: 'sm' | 'md' | 'lg';
  labelOverride?: string;
  animateKey?: string | number;
  className?: string;
  showParticles?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  rotation: number;
  vRot: number;
  shape: 'star' | 'spark' | 'disc' | 'ribbon';
}

/**
 * High-performance celebratory particle burst canvas for victory unfurls.
 */
export const VictoryParticlesCanvas: React.FC<{
  primaryColor?: string;
  secondaryColor?: string;
  className?: string;
}> = ({
  primaryColor = '#F6CF77',
  secondaryColor = '#FF8D4D',
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    // Accessibility check: skip particles if reduced motion is preferred
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = (canvas.width = canvas.offsetWidth || 340);
    const height = (canvas.height = canvas.offsetHeight || 260);

    const colors = [
      primaryColor,
      secondaryColor,
      '#FFF8E7',
      '#FFD269',
      '#FFA73B',
      '#FFFFFF',
    ];

    const particles: Particle[] = [];
    const count = 48;
    const originX = width / 2;
    const originY = height * 0.42;

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 2.2 + Math.random() * 5.5;
      const shapeType: Particle['shape'] =
        i % 4 === 0 ? 'star' : i % 3 === 0 ? 'ribbon' : i % 2 === 0 ? 'spark' : 'disc';

      particles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed * (0.8 + Math.random() * 0.5),
        vy: Math.sin(angle) * speed - 1.2, // slight upward bias
        size: shapeType === 'ribbon' ? 4 + Math.random() * 4 : 2.5 + Math.random() * 3.5,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 0.95,
        decay: 0.008 + Math.random() * 0.014,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.15,
        shape: shapeType,
      });
    }

    let animId = 0;
    const startTime = performance.now();

    const render = (now: number) => {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, width, height);

      let aliveCount = 0;
      for (const p of particles) {
        if (p.alpha <= 0.01) continue;
        aliveCount++;

        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.07; // gentle gravity
        p.vx *= 0.985; // air drag
        p.alpha -= p.decay;
        p.rotation += p.vRot;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;

        if (p.shape === 'star') {
          ctx.beginPath();
          for (let s = 0; s < 5; s++) {
            ctx.lineTo(
              Math.cos(((18 + s * 72) * Math.PI) / 180) * p.size,
              -Math.sin(((18 + s * 72) * Math.PI) / 180) * p.size
            );
            ctx.lineTo(
              Math.cos(((54 + s * 72) * Math.PI) / 180) * (p.size * 0.42),
              -Math.sin(((54 + s * 72) * Math.PI) / 180) * (p.size * 0.42)
            );
          }
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'ribbon') {
          ctx.fillRect(-p.size, -p.size * 0.4, p.size * 2, p.size * 0.8);
        } else if (p.shape === 'spark') {
          ctx.beginPath();
          ctx.moveTo(0, -p.size * 1.4);
          ctx.lineTo(p.size * 0.4, 0);
          ctx.lineTo(0, p.size * 1.4);
          ctx.lineTo(-p.size * 0.4, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }

      if (aliveCount > 0 && elapsed < 3200) {
        animId = requestAnimationFrame(render);
      }
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [primaryColor, secondaryColor]);

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none absolute inset-0 w-full h-full ${className}`}
      aria-hidden="true"
    />
  );
};

const StampArtworkSvg: React.FC<{ stampId: string }> = ({ stampId }) => {
  const uid = useId().replace(/:/g, '');
  const sunGoldId = `sunGold_${uid}`;
  switch (stampId) {
    case 'sunforged_seal':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]" aria-hidden="true">
          <defs>
            <linearGradient id={sunGoldId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF8DF" />
              <stop offset="55%" stopColor="#F6CF77" />
              <stop offset="100%" stopColor="#B87318" />
            </linearGradient>
          </defs>
          {Array.from({ length: 12 }).map((_, i) => (
            <polygon
              key={i}
              points="40,4 43,15 37,15"
              fill={`url(#${sunGoldId})`}
              transform={`rotate(${i * 30} 40 40)`}
            />
          ))}
          <circle cx="40" cy="40" r="21" fill="none" stroke="#FFF4D0" strokeWidth="1.8" strokeDasharray="3 2" />
          <path d="M29 29 L51 29 L48 37 L32 37 Z" fill={`url(#${sunGoldId})`} stroke="#4A2804" strokeWidth="1.2" />
          <rect x="37" y="37" width="6" height="17" rx="1.5" fill={`url(#${sunGoldId})`} stroke="#4A2804" strokeWidth="1.2" />
          <circle cx="40" cy="24" r="3" fill="#FFFDF2" />
        </svg>
      );
    case 'emerald_laurel':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]" aria-hidden="true">
          <circle cx="40" cy="40" r="28" fill="none" stroke="#A7F3D0" strokeWidth="1.4" strokeDasharray="4 3" />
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
          <path d="M40 19 L50 28 L47 47 L40 53 L33 47 L30 28 Z" fill="#E8FFF5" stroke="#0B3B2A" strokeWidth="1.6" />
          <path d="M40 24 L40 47" stroke="#1F8A62" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'crimson_banner':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.7)]" aria-hidden="true">
          <g stroke="#3F0B10" strokeWidth="1.2">
            <path d="M22 56 L55 21 L59 25 L26 60 Z" fill="#FFE6DE" />
            <path d="M58 56 L25 21 L21 25 L54 60 Z" fill="#FFD1C7" />
          </g>
          <path d="M40 23 L52 29 L49 46 L40 54 L31 46 L28 29 Z" fill="#C9333C" stroke="#FFE5B8" strokeWidth="2" />
          <path d="M40 28 L45 38 L40 48 L35 38 Z" fill="#FFE5B8" />
        </svg>
      );
    case 'sovereign_crest':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 drop-shadow-[0_2px_5px_rgba(0,0,0,0.75)]" aria-hidden="true">
          <circle cx="40" cy="40" r="30" fill="none" stroke="#FFF4C8" strokeWidth="1.6" strokeDasharray="2 3" />
          <path
            d="M21 47 L18 28 L30 37 L40 22 L50 37 L62 28 L59 47 Z"
            fill="#FFF7DC"
            stroke="#5C3608"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <rect x="21" y="48" width="38" height="6.5" rx="2" fill="#FFE8A3" stroke="#5C3608" strokeWidth="1.4" />
          <circle cx="40" cy="19" r="2.6" fill="#FFFDF2" />
          <circle cx="31" cy="51.2" r="1.8" fill="#B8391E" />
          <circle cx="40" cy="51.2" r="2.1" fill="#34A87F" />
          <circle cx="49" cy="51.2" r="1.8" fill="#5BA4F5" />
        </svg>
      );
    case 'abyssal_trident':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.7)]" aria-hidden="true">
          <circle cx="40" cy="40" r="29" fill="none" stroke="#99F6E4" strokeWidth="1.5" strokeDasharray="6 2.5" />
          <path d="M40 16 L40 60" stroke="#CCFBF1" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M27 24 L27 36 C27 41 33 43 40 43 C47 43 53 41 53 36 L53 24" fill="none" stroke="#5EEAD4" strokeWidth="2.5" strokeLinecap="round" />
          <polygon points="40,11 44,21 36,21" fill="#F0FDFA" />
          <polygon points="27,17 30,26 24,26" fill="#99F6E4" />
          <polygon points="53,17 56,26 50,26" fill="#99F6E4" />
        </svg>
      );
    case 'astral_oracle':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 drop-shadow-[0_2px_5px_rgba(0,0,0,0.75)]" aria-hidden="true">
          <circle cx="40" cy="40" r="29" fill="none" stroke="#E9D5FF" strokeWidth="1.5" strokeDasharray="2 3" />
          <path d="M47 21 C34 22 25 32 27 45 C29 55 40 60 51 56 C41 55 35 48 35 39 C35 30 40 24 47 21 Z" fill="#F3E8FF" stroke="#4C1D95" strokeWidth="1.2" />
          <polygon points="51,26 53,33 60,35 53,37 51,44 49,37 42,35 49,33" fill="#FDE68A" />
          <circle cx="24" cy="27" r="1.8" fill="#E9D5FF" />
          <circle cx="56" cy="52" r="1.6" fill="#E9D5FF" />
        </svg>
      );
    case 'bloodmoon_eclipse':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 drop-shadow-[0_2px_5px_rgba(0,0,0,0.8)]" aria-hidden="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <polygon key={i} points="40,7 43,16 37,16" fill="#FCA5A5" transform={`rotate(${i * 45} 40 40)`} />
          ))}
          <circle cx="40" cy="40" r="19" fill="#FEE2E2" stroke="#7F1D1D" strokeWidth="1.5" />
          <circle cx="44" cy="38" r="14.5" fill="#450A0A" />
          <circle cx="40" cy="40" r="24" fill="none" stroke="#FECACA" strokeWidth="1.2" strokeDasharray="4 2" />
        </svg>
      );
    case 'jade_blossom':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.68)]" aria-hidden="true">
          <circle cx="40" cy="40" r="29" fill="none" stroke="#FDE68A" strokeWidth="1.5" strokeDasharray="4 2" />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <ellipse
              key={deg}
              cx="40"
              cy="24"
              rx="6.5"
              ry="13"
              fill="#D1FAE5"
              stroke="#065F46"
              strokeWidth="1.2"
              transform={`rotate(${deg} 40 40)`}
            />
          ))}
          <circle cx="40" cy="40" r="7" fill="#FDE68A" stroke="#78350F" strokeWidth="1.2" />
        </svg>
      );
    case 'stormforge_thunder':
      return (
        <svg viewBox="0 0 80 80" className="w-12 h-12 drop-shadow-[0_2px_5px_rgba(0,0,0,0.75)]" aria-hidden="true">
          <polygon points="40,10 64,24 64,56 40,70 16,56 16,24" fill="none" stroke="#BAE6FD" strokeWidth="1.6" />
          <polygon
            points="44,15 26,43 39,43 34,65 55,35 42,35"
            fill="#FEF08A"
            stroke="#1E3A8A"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="21" cy="24" r="2" fill="#7CE8FF" />
          <circle cx="59" cy="56" r="2" fill="#7CE8FF" />
        </svg>
      );
    default:
      // wax_classic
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
 * Returns distinct heraldic cloth styling and embroidery gradients for each victory stamp theme.
 */
function getBannerClothTheme(stampId: string) {
  switch (stampId) {
    case 'sunforged_seal':
      return {
        bg: 'linear-gradient(180deg, #3A2308 0%, #1A0F02 85%, #0D0701 100%)',
        border: 'rgba(246, 207, 119, 0.75)',
        rodColor: '#F6CF77',
        fringeColor: '#E5B142',
        ribbonBg: '#663B0A',
        ribbonBorder: '#F6CF77',
      };
    case 'emerald_laurel':
      return {
        bg: 'linear-gradient(180deg, #0E3524 0%, #061911 85%, #020D08 100%)',
        border: 'rgba(82, 229, 176, 0.75)',
        rodColor: '#A7F3D0',
        fringeColor: '#34D399',
        ribbonBg: '#0F4730',
        ribbonBorder: '#52E5B0',
      };
    case 'crimson_banner':
      return {
        bg: 'linear-gradient(180deg, #4A1016 0%, #200508 85%, #100204 100%)',
        border: 'rgba(255, 125, 115, 0.75)',
        rodColor: '#FFA8A3',
        fringeColor: '#E63946',
        ribbonBg: '#5C111A',
        ribbonBorder: '#FF7D73',
      };
    case 'sovereign_crest':
      return {
        bg: 'linear-gradient(180deg, #2D143D 0%, #150821 85%, #0A0311 100%)',
        border: 'rgba(255, 232, 163, 0.85)',
        rodColor: '#FFE8A3',
        fringeColor: '#F5C758',
        ribbonBg: '#441B5C',
        ribbonBorder: '#FFE8A3',
      };
    case 'abyssal_trident':
      return {
        bg: 'linear-gradient(180deg, #0B3A42 0%, #051D24 85%, #020E12 100%)',
        border: 'rgba(45, 212, 191, 0.78)',
        rodColor: '#99F6E4',
        fringeColor: '#2DD4BF',
        ribbonBg: '#0C4A54',
        ribbonBorder: '#5EEAD4',
      };
    case 'astral_oracle':
      return {
        bg: 'linear-gradient(180deg, #29154D 0%, #140929 85%, #090414 100%)',
        border: 'rgba(192, 132, 252, 0.82)',
        rodColor: '#E9D5FF',
        fringeColor: '#C084FC',
        ribbonBg: '#3B196E',
        ribbonBorder: '#D8B4FE',
      };
    case 'bloodmoon_eclipse':
      return {
        bg: 'linear-gradient(180deg, #4D0B12 0%, #220407 85%, #110203 100%)',
        border: 'rgba(248, 113, 113, 0.82)',
        rodColor: '#FECACA',
        fringeColor: '#EF4444',
        ribbonBg: '#6B0F18',
        ribbonBorder: '#F87171',
      };
    case 'jade_blossom':
      return {
        bg: 'linear-gradient(180deg, #0B3D2C 0%, #061E16 85%, #020E0A 100%)',
        border: 'rgba(253, 230, 138, 0.78)',
        rodColor: '#FDE68A',
        fringeColor: '#6EE7B7',
        ribbonBg: '#0F523B',
        ribbonBorder: '#FDE68A',
      };
    case 'stormforge_thunder':
      return {
        bg: 'linear-gradient(180deg, #102652 0%, #081229 85%, #040914 100%)',
        border: 'rgba(124, 232, 255, 0.85)',
        rodColor: '#BAE6FD',
        fringeColor: '#FACC15',
        ribbonBg: '#17346E',
        ribbonBorder: '#7CE8FF',
      };
    default:
      // wax_classic
      return {
        bg: 'linear-gradient(180deg, #3D120C 0%, #1C0805 85%, #0D0402 100%)',
        border: 'rgba(232, 106, 84, 0.75)',
        rodColor: '#F6C177',
        fringeColor: '#E7B04B',
        ribbonBg: '#521910',
        ribbonBorder: '#E86A54',
      };
  }
}

/**
 * Enhanced Victory Celebration banner featuring dynamic unfurling animation,
 * gold crossbar finials, heraldic swallowtail ribbons, and physics particle burst.
 */
export const VictoryStampBanner: React.FC<VictoryStampBannerProps> = ({
  stampId,
  size = 'md',
  labelOverride,
  animateKey,
  className = '',
  showParticles = true,
}) => {
  const stamp = getVictoryStamp(stampId);
  const label = labelOverride ?? stamp.stampLabel ?? 'VICTORY';
  const theme = getBannerClothTheme(stamp.id);

  if (size === 'sm') {
    return (
      <div
        key={animateKey}
        className={`inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase text-[#FFF8E8] anim-victory-stamp ${
          stamp.stampClass ?? 'victory-stamp-wax_classic'
        } ${className}`}
      >
        <span className="w-5 h-5 rounded-full bg-black/35 flex items-center justify-center shrink-0">
          <span className="scale-[0.42] origin-center inline-flex">
            <StampArtworkSvg stampId={stamp.id} />
          </span>
        </span>
        <span>{label}</span>
      </div>
    );
  }

  return (
    <div
      key={animateKey}
      className={`relative flex flex-col items-center select-none ${className}`}
      style={{ minWidth: '220px' }}
    >
      {/* Dynamic Celebration Particle Burst */}
      {showParticles && (
        <VictoryParticlesCanvas
          primaryColor={stamp.primaryColor}
          secondaryColor={stamp.secondaryColor}
        />
      )}

      {/* Heraldic Banner Unfurl Assembly */}
      <div className="relative flex flex-col items-center anim-banner-unfurl">
        {/* Burnished Metal Crossbar & Finials */}
        <div className="relative z-20 flex items-center justify-center w-full max-w-[210px] h-3">
          {/* Left finial sphere */}
          <div
            className="w-3.5 h-3.5 rounded-full shadow-md border border-white/40 shrink-0"
            style={{
              background: `radial-gradient(circle at 30% 30%, #FFF8DF, ${theme.rodColor} 60%, #4A2804 100%)`,
            }}
          />
          {/* Horizontal crossbar rod */}
          <div
            className="flex-1 h-2 rounded-sm shadow-inner mx-[-2px]"
            style={{
              background: `linear-gradient(180deg, #FFFDF5 0%, ${theme.rodColor} 50%, #4A2804 100%)`,
            }}
          />
          {/* Right finial sphere */}
          <div
            className="w-3.5 h-3.5 rounded-full shadow-md border border-white/40 shrink-0"
            style={{
              background: `radial-gradient(circle at 30% 30%, #FFF8DF, ${theme.rodColor} 60%, #4A2804 100%)`,
            }}
          />
        </div>

        {/* Heraldic Cloth Body with Gentle Sway */}
        <div
          className="relative z-10 w-44 pt-3 pb-6 px-3 flex flex-col items-center anim-cloth-sway shadow-[0_16px_36px_rgba(0,0,0,0.8)] border-x-2 border-b-2"
          style={{
            background: theme.bg,
            borderColor: theme.border,
            clipPath: 'polygon(0 0, 100% 0, 100% 90%, 50% 100%, 0 90%)',
          }}
        >
          {/* Embroidered Inner Border Trim */}
          <div
            className="pointer-events-none absolute inset-1.5 border border-dashed opacity-50"
            style={{
              borderColor: theme.rodColor,
              clipPath: 'polygon(0 0, 100% 0, 100% 89%, 50% 99%, 0 89%)',
            }}
          />

          {/* Twin Swallowtail Floating Ribbons */}
          <svg
            aria-hidden="true"
            viewBox="0 0 160 50"
            className="pointer-events-none absolute -bottom-5 w-40 h-12 z-0"
          >
            {/* Left Ribbon */}
            <polygon
              points="10,0 48,0 48,42 28,32 10,46"
              fill={theme.ribbonBg}
              stroke={theme.ribbonBorder}
              strokeWidth="1.4"
              className="anim-ribbon-left"
            />
            {/* Right Ribbon */}
            <polygon
              points="150,0 112,0 112,42 132,32 150,46"
              fill={theme.ribbonBg}
              stroke={theme.ribbonBorder}
              strokeWidth="1.4"
              className="anim-ribbon-right"
            />
          </svg>

          {/* Center Medallion / Wax Slam with Shockwave */}
          <div className="relative z-20 flex items-center justify-center my-1">
            {/* Radiant Shockwave Burst */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute w-20 h-20 rounded-full border-2 anim-victory-burst"
              style={{ borderColor: stamp.primaryColor }}
            />

            {/* Medallion Core */}
            <div
              className={`relative w-18 h-18 rounded-full flex items-center justify-center anim-victory-stamp ${
                stamp.stampClass ?? 'victory-stamp-wax_classic'
              }`}
            >
              <span className="absolute inset-1 rounded-full border border-dashed border-white/50 pointer-events-none" />
              {stamp.id === 'sovereign_crest' && (
                <span className="absolute -inset-1 rounded-full border-2 border-[#FFE8A3]/70 pointer-events-none" />
              )}
              <StampArtworkSvg stampId={stamp.id} />
            </div>
          </div>

          {/* Triumphant Label Inscription */}
          <div
            className="relative z-20 mt-2 px-3 py-1 rounded-md text-[10px] font-mono font-bold tracking-[0.18em] uppercase text-center border shadow-lg"
            style={{
              color: '#FFF8EA',
              backgroundColor: 'rgba(14, 10, 8, 0.94)',
              borderColor: `${stamp.primaryColor}B3`,
              boxShadow: `0 4px 12px rgba(0,0,0,0.6), 0 0 10px ${stamp.primaryColor}33`,
            }}
          >
            {label}
          </div>

          {/* Golden Tassel / Fringe Accents */}
          <div
            className="pointer-events-none absolute bottom-0.5 w-full flex justify-around px-3"
            aria-hidden="true"
          >
            {Array.from({ length: 7 }).map((_, i) => (
              <span
                key={i}
                className="w-1.5 h-2 rounded-b-sm opacity-80"
                style={{ backgroundColor: theme.fringeColor }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

interface ChampionPedestalProps {
  sealId?: PedestalSealId | string | null;
  active?: boolean;
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
  className?: string;
  showArtBackdrop?: boolean;
  showOrbiters?: boolean;
}

/**
 * Handcrafted artsy Hero Pedestal Seal.
 * Renders high-fidelity medallion artwork beneath allied hero units,
 * layered with dual counter-rotating sacred rings, pulsing perimeter halo,
 * and orbiting luminous aura sparks.
 */
export const ChampionPedestal: React.FC<ChampionPedestalProps> = ({
  sealId,
  active = true,
  size = 'md',
  children,
  className = '',
  showArtBackdrop = true,
  showOrbiters = true,
}) => {
  if (!active) {
    return <>{children}</>;
  }

  const seal = getPedestalSeal(sealId);
  const sealArtUrl = seal.sealArtUrl;

  const sizeClasses =
    size === 'sm'
      ? 'p-[3px]'
      : size === 'lg'
      ? 'p-[7px]'
      : 'p-[4px]';

  const orbiterDots =
    size === 'sm'
      ? [0, 180]
      : size === 'lg'
      ? [0, 90, 180, 270]
      : [0, 120, 240];

  const orbiterSize = size === 'sm' ? 3.5 : size === 'lg' ? 5.5 : 4;

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-full transition-all duration-300 group ${sizeClasses} ${
        seal.pedestalClass ?? 'pedestal-seal-carved_amber'
      } ${className}`}
      title={seal.name}
    >
      {/* Pulsing Outer Aura Halo */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-[5px] rounded-full anim-seal-halo"
        style={{
          background: `radial-gradient(circle, ${seal.primaryColor}3D 0%, ${seal.secondaryColor}1F 56%, transparent 74%)`,
        }}
      />

      {/* Artsy Medallion Artwork Foundation */}
      {showArtBackdrop && sealArtUrl && (
        <div className="absolute inset-0 rounded-full overflow-hidden pointer-events-none opacity-75 group-hover:opacity-95 transition-opacity">
          <img
            src={sealArtUrl}
            alt={seal.name}
            className="w-full h-full object-cover anim-seal-spin"
            referrerPolicy="no-referrer"
            onError={(e) => {
              (e.target as HTMLElement).style.display = 'none';
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle, rgba(8, 10, 16, 0.22) 25%, rgba(8, 10, 16, 0.62) 100%)',
            }}
          />
        </div>
      )}

      {/* Luminous Glow Sheen Layer */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-1 rounded-full anim-seal-sheen"
        style={{
          boxShadow: `0 0 14px ${seal.primaryColor}70, inset 0 0 8px ${seal.secondaryColor}66`,
        }}
      />

      {/* Counter-Rotating Inner Rune Circle */}
      <svg
        aria-hidden="true"
        viewBox="0 0 48 48"
        className="pointer-events-none absolute -inset-[1px] w-[calc(100%+2px)] h-[calc(100%+2px)] anim-seal-spin-reverse opacity-85"
      >
        <circle
          cx="24"
          cy="24"
          r="20.5"
          fill="none"
          stroke={seal.primaryColor}
          strokeWidth="0.9"
          strokeDasharray={seal.id === 'stormforge_arc' || seal.id === 'astral_astrolabe' ? '2 3' : '4 4'}
        />
        <circle cx="24" cy="3.5" r="1.1" fill={seal.secondaryColor} />
        <circle cx="24" cy="44.5" r="1.1" fill={seal.secondaryColor} />
      </svg>

      {/* Ornate Runic Bezel Ring with Rotating Sacred Geometry */}
      <svg
        aria-hidden="true"
        viewBox="0 0 48 48"
        className="pointer-events-none absolute -inset-[4px] w-[calc(100%+8px)] h-[calc(100%+8px)] anim-seal-spin"
      >
        {seal.id === 'carved_amber' && (
          <>
            <circle cx="24" cy="24" r="22" fill="none" stroke="#D8A24A" strokeWidth="1.2" strokeDasharray="3 3" opacity="0.9" />
            <circle cx="24" cy="3" r="1.6" fill="#FFE39C" />
            <circle cx="45" cy="24" r="1.6" fill="#FFE39C" />
            <circle cx="24" cy="45" r="1.6" fill="#FFE39C" />
            <circle cx="3" cy="24" r="1.6" fill="#FFE39C" />
            <polygon points="24,1.5 26,5 22,5" fill="#D8A24A" />
            <polygon points="24,46.5 26,43 22,43" fill="#D8A24A" />
          </>
        )}
        {seal.id === 'emerald_ivy' && (
          <>
            <circle cx="24" cy="24" r="22" fill="none" stroke="#52E5B0" strokeWidth="1.4" strokeDasharray="5 3" opacity="0.95" />
            <path d="M10 38 C16 44 32 44 38 38" fill="none" stroke="#A7F3D0" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="24" cy="3" r="1.8" fill="#A7F3D0" />
            <circle cx="45" cy="24" r="1.8" fill="#A7F3D0" />
            <circle cx="24" cy="45" r="1.8" fill="#A7F3D0" />
            <circle cx="3" cy="24" r="1.8" fill="#A7F3D0" />
          </>
        )}
        {seal.id === 'ember_crest' && (
          <>
            <circle cx="24" cy="24" r="22" fill="none" stroke="#FF8D4D" strokeWidth="1.4" strokeDasharray="4 2" opacity="0.95" />
            <polygon points="24,1.5 27,6 21,6" fill="#FFCB63" />
            <polygon points="24,46.5 27,42 21,42" fill="#FFCB63" />
            <polygon points="1.5,24 6,27 6,21" fill="#FF8D4D" />
            <polygon points="46.5,24 42,27 42,21" fill="#FF8D4D" />
            <circle cx="24" cy="24" r="20" fill="none" stroke="#B8391E" strokeWidth="0.8" opacity="0.75" />
          </>
        )}
        {seal.id === 'runic_frost' && (
          <>
            <polygon
              points="24,2 39,9 46,24 39,39 24,46 9,39 2,24 9,9"
              fill="none"
              stroke="#7CE8FF"
              strokeWidth="1.4"
              opacity="0.92"
            />
            <circle cx="24" cy="2" r="1.8" fill="#E0F7FF" />
            <circle cx="46" cy="24" r="1.8" fill="#E0F7FF" />
            <circle cx="24" cy="46" r="1.8" fill="#E0F7FF" />
            <circle cx="2" cy="24" r="1.8" fill="#E0F7FF" />
          </>
        )}
        {seal.id === 'sovereign_crown' && (
          <>
            <circle cx="24" cy="24" r="22" fill="none" stroke="#FFE8A3" strokeWidth="1.6" strokeDasharray="4 2" />
            <polygon points="24,0.5 27.5,6 20.5,6" fill="#FFF7D6" />
            <polygon points="24,47.5 27.5,42 20.5,42" fill="#F6CF77" />
            <polygon points="0.5,24 6,27.5 6,20.5" fill="#F6CF77" />
            <polygon points="47.5,24 42,27.5 42,20.5" fill="#F6CF77" />
            <circle cx="24" cy="24" r="19.5" fill="none" stroke="#F5C758" strokeWidth="0.8" opacity="0.8" />
          </>
        )}
        {seal.id === 'abyssal_pearl' && (
          <>
            <circle cx="24" cy="24" r="22" fill="none" stroke="#2DD4BF" strokeWidth="1.4" strokeDasharray="6 3" />
            <circle cx="24" cy="2" r="2" fill="#CCFBF1" />
            <circle cx="46" cy="24" r="2" fill="#5EEAD4" />
            <circle cx="24" cy="46" r="2" fill="#CCFBF1" />
            <circle cx="2" cy="24" r="2" fill="#5EEAD4" />
          </>
        )}
        {seal.id === 'astral_astrolabe' && (
          <>
            <circle cx="24" cy="24" r="22" fill="none" stroke="#C084FC" strokeWidth="1.4" strokeDasharray="3 2" />
            <polygon points="24,1 26,5 22,5" fill="#FDE68A" />
            <polygon points="24,47 26,43 22,43" fill="#FDE68A" />
            <polygon points="1,24 5,26 5,22" fill="#E9D5FF" />
            <polygon points="47,24 43,26 43,22" fill="#E9D5FF" />
          </>
        )}
        {seal.id === 'bloodmoon_sigil' && (
          <>
            <circle cx="24" cy="24" r="22" fill="none" stroke="#F87171" strokeWidth="1.5" strokeDasharray="4 2" />
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <polygon key={deg} points="24,0.8 26.2,5.5 21.8,5.5" fill="#FCA5A5" transform={`rotate(${deg} 24 24)`} />
            ))}
          </>
        )}
        {seal.id === 'jade_lotus' && (
          <>
            <circle cx="24" cy="24" r="22" fill="none" stroke="#6EE7B7" strokeWidth="1.4" strokeDasharray="5 2.5" />
            {[0, 90, 180, 270].map((deg) => (
              <ellipse key={deg} cx="24" cy="3" rx="2.4" ry="1.5" fill="#FDE68A" transform={`rotate(${deg} 24 24)`} />
            ))}
          </>
        )}
        {seal.id === 'stormforge_arc' && (
          <>
            <polygon
              points="24,1.5 39.5,8.5 46.5,24 39.5,39.5 24,46.5 8.5,39.5 1.5,24 8.5,8.5"
              fill="none"
              stroke="#7CE8FF"
              strokeWidth="1.5"
            />
            <circle cx="24" cy="1.8" r="1.9" fill="#FEF08A" />
            <circle cx="46.2" cy="24" r="1.9" fill="#7CE8FF" />
            <circle cx="24" cy="46.2" r="1.9" fill="#FEF08A" />
            <circle cx="1.8" cy="24" r="1.9" fill="#7CE8FF" />
          </>
        )}
      </svg>

      {/* Orbiting Luminous Energy Motes / Sparks */}
      {showOrbiters && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[5px] rounded-full anim-seal-mote-orbit"
        >
          {orbiterDots.map((deg) => (
            <span
              key={deg}
              className="absolute inset-0"
              style={{ transform: `rotate(${deg}deg)` }}
            >
              <span
                className="absolute left-1/2 -top-[1px] -translate-x-1/2 rounded-full"
                style={{
                  width: orbiterSize,
                  height: orbiterSize,
                  backgroundColor: deg % 180 === 0 ? seal.primaryColor : '#FFF7E0',
                  boxShadow: `0 0 ${orbiterSize * 2.4}px ${seal.primaryColor}`,
                }}
              />
            </span>
          ))}
        </span>
      )}

      {/* Hero Unit Token Elevated in Center */}
      <div className="relative z-10 flex items-center justify-center drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)]">
        {children}
      </div>
    </div>
  );
};
