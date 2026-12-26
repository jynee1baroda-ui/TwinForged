import React, { useId } from 'react';

interface UnitEmblemProps {
  id: string;
  accent?: string;
  size?: number;
  className?: string;
  framed?: boolean;
}

/**
 * Multi-layered, shaded SVG medallion portraits for all Crown Hex champions,
 * Banner Clash beasts, PvE creeps, and summon tokens.
 */
export const UnitEmblem: React.FC<UnitEmblemProps> = ({
  id,
  accent = '#E5A93B',
  size = 44,
  className = '',
  framed = true,
}) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `bg_${uid}`;
  const rimId = `rim_${uid}`;
  const glowId = `glow_${uid}`;

  const renderGlyph = () => {
    switch (id) {
      // --- CROWN HEX CHAMPIONS ---
      case 'iron_guard':
        return (
          <g>
            <path
              d="M24 8l13 5v11c0 9.5-5.8 15.2-13 17.8-7.2-2.6-13-8.3-13-17.8V13l13-5z"
              fill="#222C3E"
              stroke={accent}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path d="M24 10.5l10.2 4v9.2c0 7.5-4.4 12.2-10.2 14.5V10.5z" fill="#32405A" fillOpacity="0.65" />
            <path d="M24 12v22M15 21h18" stroke={accent} strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="24" cy="21" r="3.4" fill="#181D27" stroke={accent} strokeWidth="1.8" />
            <circle cx="24" cy="21" r="1.4" fill="#FFF3CF" />
          </g>
        );
      case 'oak_archer':
        return (
          <g>
            <path d="M14 9c10 3.2 15 9.5 15 15s-5 11.8-15 15" fill="none" stroke="#6E4E34" strokeWidth="4.2" strokeLinecap="round" />
            <path d="M14 9c10 3.2 15 9.5 15 15s-5 11.8-15 15" fill="none" stroke={accent} strokeWidth="2" strokeLinecap="round" />
            <line x1="14" y1="9" x2="14" y2="39" stroke="#DCE2ED" strokeWidth="1.2" />
            <line x1="8" y1="24" x2="36" y2="24" stroke="#F4EFE6" strokeWidth="2.4" strokeLinecap="round" />
            <polygon points="40,24 31,19 32.5,24 31,29" fill={accent} />
            <path d="M9 24l-3-3.5h4.5L13 24l-2.5 3.5H6L9 24z" fill="#54C28E" />
          </g>
        );
      case 'ember_initiate':
        return (
          <g>
            <path
              d="M24 6c2.6 7.5 10.5 11.2 10.5 21a10.5 10.5 0 1 1-21 0c0-5 2.4-8.8 5.2-11.5-.2 3.8 2.1 5 3.6 5C21 15 22.4 10.5 24 6z"
              fill="#C84630"
              stroke="#F7A95C"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M24 19c1.8 3.2 5 5.4 5 9.5a5 5 0 1 1-10 0c0-2.8 1.5-4.8 2.8-6.2.4 1.6 1.5 2.3 2.2 2.3-.4-2.2 0-3.8 0-5.6z"
              fill="#FFCE5C"
            />
            <ellipse cx="24" cy="30.5" rx="2.4" ry="3.2" fill="#FFF7D6" />
          </g>
        );
      case 'alley_blade':
        return (
          <g>
            <path d="M12 36L35 11l3-1.5-1.5 3L15 36l-3 1.5L12 36z" fill="#CBD4E1" stroke="#F4EFE6" strokeWidth="1.2" />
            <path d="M15 36l19.5-21.5" stroke="#5A667D" strokeWidth="1.4" />
            <path d="M13 27l6 6" stroke={accent} strokeWidth="3.4" strokeLinecap="round" />
            <circle cx="11.5" cy="35.5" r="2.6" fill={accent} />
            <path d="M10 13l7 7M16 9l5 5" stroke="#E06C75" strokeWidth="2.1" strokeLinecap="round" />
          </g>
        );
      case 'stone_bruiser':
        return (
          <g>
            <rect x="9" y="16" width="30" height="19" rx="6" fill="#465165" stroke={accent} strokeWidth="2" />
            <path d="M14 16v-4a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v4" fill="#323B4D" stroke={accent} strokeWidth="1.8" />
            <rect x="14" y="21" width="6" height="4" rx="1.2" fill="#FFE09E" />
            <rect x="28" y="21" width="6" height="4" rx="1.2" fill="#FFE09E" />
            <path d="M14 30h20" stroke="#222938" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M13 35v5M35 35v5" stroke={accent} strokeWidth="2.8" strokeLinecap="round" />
          </g>
        );
      case 'thorn_druid':
        return (
          <g>
            <path d="M24 41V18" stroke="#2A8A68" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M24 27c-8.5-1.2-13.5-7.2-12.5-14.5 7.5 0 13.5 5 12.5 14.5z" fill="#34A87F" stroke="#BDF2DA" strokeWidth="1.5" />
            <path d="M24 23c8.5-1.2 13.5-7.2 12.5-14.5-7.5 0-13.5 5-12.5 14.5z" fill="#24785A" stroke={accent} strokeWidth="1.5" />
            <circle cx="24" cy="14" r="4.2" fill="#F0BC5A" stroke="#FFF4D1" strokeWidth="1.4" />
            <circle cx="24" cy="14" r="1.4" fill="#5D3E10" />
          </g>
        );
      case 'bastion_paladin':
        return (
          <g>
            <path
              d="M24 7l14 6.2v12c0 8.5-6 14.2-14 16.6-8-2.4-14-8.1-14-16.6v-12L24 7z"
              fill="#27364F"
              stroke="#F0BC5A"
              strokeWidth="2.2"
            />
            <path d="M24 10l11 4.8v9.8c0 6.8-4.6 11.4-11 13.4V10z" fill="#384E72" fillOpacity="0.55" />
            <polygon
              points="24,12.5 27.3,20 35.5,20.8 29.2,26.1 31.1,34.2 24,29.9 16.9,34.2 18.8,26.1 12.5,20.8 20.7,20"
              fill="#F5C763"
              stroke="#FFF2CC"
              strokeWidth="1"
            />
          </g>
        );
      case 'gale_marksman':
        return (
          <g>
            <circle cx="24" cy="24" r="14" fill="none" stroke={accent} strokeWidth="2.2" />
            <circle cx="24" cy="24" r="8" fill="#182D30" stroke="#7AE0C0" strokeWidth="1.8" />
            <line x1="24" y1="6" x2="24" y2="42" stroke="#F4EFE6" strokeWidth="1.7" strokeLinecap="round" />
            <line x1="6" y1="24" x2="42" y2="24" stroke="#F4EFE6" strokeWidth="1.7" strokeLinecap="round" />
            <circle cx="24" cy="24" r="3" fill="#F0BC5A" />
          </g>
        );
      case 'frost_mage':
        return (
          <g>
            <path d="M24 6v36M8.4 15l31.2 18M39.6 15L8.4 33" stroke="#8BC4FA" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M24 10l-3.5-3M24 10l3.5-3M24 38l-3.5 3M24 38l3.5 3" stroke="#D9ECFF" strokeWidth="1.6" strokeLinecap="round" />
            <polygon points="24,14 32.5,19 32.5,29 24,34 15.5,29 15.5,19" fill="#23476E" stroke="#D9ECFF" strokeWidth="1.8" />
            <circle cx="24" cy="24" r="3.4" fill="#FFFFFF" />
          </g>
        );
      case 'viper_stalker':
        return (
          <g>
            <path d="M10 34c4-16 16-24 28-25-2.5 12-9.5 23.5-28 25z" fill="#3B2B4B" stroke={accent} strokeWidth="2" />
            <path d="M14 30L33 13" stroke="#A8F07A" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="30" cy="16" r="2.8" fill="#A8F07A" />
            <path d="M14 14l4 4" stroke="#E06C75" strokeWidth="2" strokeLinecap="round" />
          </g>
        );
      case 'storm_caller':
        return (
          <g>
            <polygon
              points="27.5,6 11,26 22.5,26 19,42 37,20.5 25,20.5"
              fill="#F5C758"
              stroke="#FFF6D6"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <polygon points="25.5,11 15.5,24 24,24 21.5,35.5 32.5,22 23.5,22" fill="#FFE699" />
          </g>
        );
      case 'timber_colossus':
        return (
          <g>
            <polygon points="24,6 39,15 36.5,35 24,42 11.5,35 9,15" fill="#2D4234" stroke="#68C490" strokeWidth="2.1" />
            <polygon points="24,10 35,17 33,32 24,38 15,32 13,17" fill="#3B5642" fillOpacity="0.6" />
            <rect x="16" y="19" width="5.5" height="4.5" rx="1" fill="#E8FA9A" />
            <rect x="26.5" y="19" width="5.5" height="4.5" rx="1" fill="#E8FA9A" />
            <path d="M16 31c3.5-2.5 12.5-2.5 16 0" stroke={accent} strokeWidth="2.4" strokeLinecap="round" fill="none" />
          </g>
        );
      case 'night_reaper':
        return (
          <g>
            <path d="M31 9c-10.5 0-19 7-21.5 16.5 6-2.5 12-2.2 18 1.5L35 9h-4z" fill="#30243C" stroke="#E06C75" strokeWidth="2" strokeLinejoin="round" />
            <path d="M31 9l-14 33" stroke="#ECE8DF" strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="28" cy="19" r="2.6" fill="#E06C75" />
          </g>
        );
      case 'sun_titan':
        return (
          <g>
            <path
              d="M24 5v6M24 37v6M5 24h6M37 24h6M10.5 10.5l4.2 4.2M33.3 33.3l4.2 4.2M37.5 10.5l-4.2 4.2M14.7 33.3l-4.2 4.2"
              stroke="#F5C758"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <circle cx="24" cy="24" r="10.8" fill="#E5A93B" stroke="#FFF4D1" strokeWidth="2" />
            <circle cx="21.5" cy="21.5" r="4" fill="#FFF0BD" fillOpacity="0.6" />
          </g>
        );
      case 'void_arcanist':
        return (
          <g>
            <ellipse cx="24" cy="24" rx="16.5" ry="9" transform="rotate(-24 24 24)" fill="none" stroke="#9E7FF5" strokeWidth="2.4" />
            <ellipse cx="24" cy="24" rx="16.5" ry="9" transform="rotate(24 24 24)" fill="none" stroke={accent} strokeWidth="2" />
            <circle cx="24" cy="24" r="6.8" fill="#2A1D4D" stroke="#ECE3FF" strokeWidth="2" />
            <circle cx="22.5" cy="22.5" r="2.1" fill="#C4B5FD" />
          </g>
        );
      case 'fenrir_alpha':
        return (
          <g>
            <polygon points="10,17 16.5,6 24,14 31.5,6 38,17 34.5,35 24,42 13.5,35" fill="#3A3238" stroke={accent} strokeWidth="2" strokeLinejoin="round" />
            <polygon points="16,22 21.5,20 19,25.5" fill="#F5C758" />
            <polygon points="32,22 26.5,20 29,25.5" fill="#F5C758" />
            <path d="M19 32l5-3.5 5 3.5" stroke="#F4EFE6" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          </g>
        );
      case 'creep_goblin':
        return (
          <g>
            <polygon points="7,17 16.5,21 24,12 31.5,21 41,17 35,35 24,40 13,35" fill="#3A5438" stroke="#8CC77E" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="18.5" cy="25" r="2.6" fill="#F5C758" />
            <circle cx="29.5" cy="25" r="2.6" fill="#F5C758" />
            <path d="M19 32h10" stroke="#1E2C1D" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        );
      case 'creep_golem':
        return (
          <g>
            <polygon points="12,10 36,10 42,24 33,39 15,39 6,24" fill="#4B5361" stroke="#A6B1C4" strokeWidth="2" strokeLinejoin="round" />
            <line x1="15" y1="22" x2="33" y2="22" stroke="#F0BC5A" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M17 31h14" stroke="#222732" strokeWidth="2.8" strokeLinecap="round" />
          </g>
        );
      case 'creep_dragon':
        return (
          <g>
            <path d="M7 19l9.5-9.5L24 16l7.5-6.5L41 19l-5 17-12 7-12-7-5-17z" fill="#63262C" stroke="#F0BC5A" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="18" cy="22" r="2.8" fill="#FFD166" />
            <circle cx="30" cy="22" r="2.8" fill="#FFD166" />
            <path d="M19 31l5-3.5 5 3.5" stroke="#FFD166" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          </g>
        );
      case 'citadel_warden':
        return (
          <g>
            <path d="M24 6l14 5.5v13c0 8.5-5.6 13.8-14 17.5-8.4-3.7-14-9-14-17.5v-13L24 6z" fill="#232B3D" stroke={accent} strokeWidth="2.2" />
            <path d="M14 18h20M24 12v22" stroke="#F5B742" strokeWidth="2.8" strokeLinecap="round" />
            <polygon points="24,14 29,21 24,28 19,21" fill="#F5B742" stroke="#FFF4D1" strokeWidth="1.2" />
          </g>
        );
      case 'sky_valkyrie':
        return (
          <g>
            <path d="M6 19c8-5 14-5 18-1 4-4 10-4 18 1-4 8-10 12-18 14-8-2-14-6-18-14z" fill="#1C3A52" stroke="#7CE8FF" strokeWidth="2" />
            <polygon points="24,8 27.5,19 35,20 28,25 30,36 24,30 18,36 20,25 13,20 20.5,19" fill="#7CE8FF" stroke="#FFFFFF" strokeWidth="1.2" />
          </g>
        );
      case 'creep_sovereign':
        return (
          <g>
            <path d="M8 14l7-6 9 6 9-6 7 6-3 22-13 7-13-7-3-22z" fill="#2A121C" stroke="#F5B742" strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="15,21 21,23 17,27" fill="#FF7847" />
            <polygon points="33,21 27,23 31,27" fill="#FF7847" />
            <path d="M18 33l6-3 6 3" stroke="#F5B742" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          </g>
        );
      case 'crimson_fencer':
        return (
          <g>
            <path d="M10 38L37 10l2-2-2 4L14 38z" fill="#F4EFE6" stroke={accent} strokeWidth="1.4" />
            <path d="M11 26c4 6 8 10 14 12" stroke={accent} strokeWidth="3.2" strokeLinecap="round" fill="none" />
            <circle cx="14" cy="34" r="2.8" fill="#F5B742" />
            <path d="M14 12l12 12" stroke="#F2645D" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        );
      case 'runic_sentinel':
        return (
          <g>
            <polygon points="24,6 39,14 39,32 24,42 9,32 9,14" fill="#273344" stroke={accent} strokeWidth="2.2" />
            <path d="M24 13v20M16 20l8-5 8 5" stroke="#52E5B0" strokeWidth="2.4" strokeLinecap="round" fill="none" />
            <circle cx="24" cy="24" r="3.2" fill="#F5B742" />
          </g>
        );
      case 'chrono_scholar':
        return (
          <g>
            <circle cx="24" cy="24" r="15" fill="#1C2342" stroke={accent} strokeWidth="2.2" />
            <circle cx="24" cy="24" r="10" fill="none" stroke="#7CE8FF" strokeWidth="1.4" strokeDasharray="3 2" />
            <path d="M24 14v10l7 4" stroke="#F5C758" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="24" cy="24" r="2.4" fill="#FFF3CF" />
          </g>
        );
      case 'astral_valiant':
        return (
          <g>
            <polygon points="24,5 29,17 42,18 32,26 35,39 24,32 13,39 16,26 6,18 19,17" fill="#32234E" stroke={accent} strokeWidth="2" strokeLinejoin="round" />
            <circle cx="24" cy="23" r="5" fill="#F5C758" stroke="#FFF4D6" strokeWidth="1.4" />
          </g>
        );
      case 'dawn_cleric':
        return (
          <g>
            <circle cx="24" cy="24" r="14" fill="#1F3A36" stroke={accent} strokeWidth="2" />
            <path d="M24 11v26M11 24h26" stroke="#6CF2BA" strokeWidth="3.6" strokeLinecap="round" />
            <circle cx="24" cy="24" r="4.5" fill="#FFE7A3" stroke="#FFFFFF" strokeWidth="1.3" />
          </g>
        );

      // --- BANNER CLASH BEASTS & TOKENS ---
      case 'bc_beetle':
        return (
          <g>
            <path d="M12 22H6M42 22h-6M12 31H7M41 31h-5M18 13l-4-5M30 13l4-5" stroke={accent} strokeWidth="2.3" strokeLinecap="round" />
            <ellipse cx="24" cy="26" rx="11.5" ry="13" fill="#2A4A3F" stroke="#7AE0B5" strokeWidth="2" />
            <path d="M24 13v26" stroke="#7AE0B5" strokeWidth="1.8" />
            <ellipse cx="19" cy="22" rx="3" ry="5" fill="#467867" fillOpacity="0.5" />
            <circle cx="19.5" cy="18.5" r="2" fill="#FFF7DF" />
            <circle cx="28.5" cy="18.5" r="2" fill="#FFF7DF" />
          </g>
        );
      case 'bc_mouse':
        return (
          <g>
            <circle cx="14" cy="14" r="6.8" fill="#7D7A74" stroke="#E5DDD3" strokeWidth="1.7" />
            <circle cx="34" cy="14" r="6.8" fill="#7D7A74" stroke="#E5DDD3" strokeWidth="1.7" />
            <circle cx="14" cy="14" r="3.6" fill="#C99393" />
            <circle cx="34" cy="14" r="3.6" fill="#C99393" />
            <ellipse cx="24" cy="27" rx="11.5" ry="10.5" fill="#9E9992" stroke="#ECE8DF" strokeWidth="1.6" />
            <circle cx="19.5" cy="25" r="2.2" fill="#181D27" />
            <circle cx="28.5" cy="25" r="2.2" fill="#181D27" />
            <circle cx="18.8" cy="24.2" r="0.8" fill="#FFFFFF" />
            <circle cx="27.8" cy="24.2" r="0.8" fill="#FFFFFF" />
            <circle cx="24" cy="30.5" r="2.6" fill="#E39797" />
          </g>
        );
      case 'bc_fox':
        return (
          <g>
            <polygon points="9,12 20,18 24,14 28,18 39,12 36,32 24,41 12,32" fill="#D46B30" stroke="#FDE4C8" strokeWidth="1.8" strokeLinejoin="round" />
            <polygon points="12,30 24,41 36,30 28.5,27 24,32 19.5,27" fill="#F5EDE4" />
            <circle cx="18.5" cy="23.5" r="2.2" fill="#181D27" />
            <circle cx="29.5" cy="23.5" r="2.2" fill="#181D27" />
            <circle cx="17.8" cy="22.7" r="0.8" fill="#FFFFFF" />
            <circle cx="28.8" cy="22.7" r="0.8" fill="#FFFFFF" />
            <circle cx="24" cy="33" r="2.4" fill="#181D27" />
          </g>
        );
      case 'bc_cricket':
        return (
          <g>
            <path d="M14 32L7 18l9 6M34 32l7-14-9 6M20 19l-4-11M28 19l4-11" stroke="#D4F09A" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            <ellipse cx="24" cy="27" rx="10.5" ry="8.5" fill="#4B8B46" stroke="#C5EBA8" strokeWidth="1.8" />
            <circle cx="19.5" cy="25" r="2.2" fill="#181D27" />
            <circle cx="28.5" cy="25" r="2.2" fill="#181D27" />
            <circle cx="18.8" cy="24.2" r="0.8" fill="#FFFFFF" />
            <circle cx="27.8" cy="24.2" r="0.8" fill="#FFFFFF" />
          </g>
        );
      case 'bc_hedgehog':
        return (
          <g>
            <path d="M7 29l3.5-8-2-6 8 1.2 2.5-7 5 6 5-6 2.5 7 8-1.2-2 6 3.5 8c-2.5 7-9.5 11-17 11s-14.5-4-17-11z" fill="#6E5240" stroke={accent} strokeWidth="1.8" strokeLinejoin="round" />
            <ellipse cx="24" cy="29" rx="10" ry="7.5" fill="#9E7C64" />
            <circle cx="19.5" cy="27.5" r="2" fill="#181D27" />
            <circle cx="28.5" cy="27.5" r="2" fill="#181D27" />
            <circle cx="24" cy="32" r="2.4" fill="#2A1F18" />
          </g>
        );
      case 'bc_badger':
        return (
          <g>
            <ellipse cx="24" cy="26" rx="15" ry="13" fill="#2A2E38" stroke="#ECE8DF" strokeWidth="1.9" />
            <path d="M19 13h10v26H19z" fill="#ECE8DF" />
            <path d="M14.5 17v17M33.5 17v17" stroke="#222630" strokeWidth="4.6" strokeLinecap="round" />
            <circle cx="18" cy="25" r="2.2" fill={accent} />
            <circle cx="30" cy="25" r="2.2" fill={accent} />
            <circle cx="24" cy="32" r="2.7" fill="#181D27" />
          </g>
        );
      case 'bc_owl':
        return (
          <g>
            <ellipse cx="24" cy="26" rx="13" ry="14" fill="#6B523B" stroke={accent} strokeWidth="1.9" />
            <path d="M11 12l6.5 5M37 12l-6.5 5" stroke={accent} strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="18.5" cy="23" r="4.4" fill="#FAF0D2" stroke="#2A2018" strokeWidth="1.3" />
            <circle cx="29.5" cy="23" r="4.4" fill="#FAF0D2" stroke="#2A2018" strokeWidth="1.3" />
            <circle cx="18.5" cy="23" r="1.9" fill="#181D27" />
            <circle cx="29.5" cy="23" r="1.9" fill="#181D27" />
            <polygon points="24,25.5 20.8,31 27.2,31" fill="#F0BC5A" />
          </g>
        );
      case 'bc_turtle':
        return (
          <g>
            <path d="M8 30c0-10.5 7-17.5 16-17.5S40 19.5 40 30H8z" fill="#34785E" stroke="#C0E8D4" strokeWidth="1.9" />
            <path d="M17 17l7 4.5 7-4.5M24 21.5V30" stroke="#C0E8D4" strokeWidth="1.5" />
            <circle cx="38.5" cy="28" r="4.8" fill="#5CA88B" stroke="#C0E8D4" strokeWidth="1.3" />
            <circle cx="39.5" cy="27" r="1.1" fill="#181D27" />
            <path d="M14 30v5M31 30v5" stroke="#5CA88B" strokeWidth="3.6" strokeLinecap="round" />
          </g>
        );
      case 'bc_stag':
        return (
          <g>
            <path d="M17 17L9 8M15 12L7 12M31 17l8-9M33 12h8" stroke="#F0BC5A" strokeWidth="2.6" strokeLinecap="round" />
            <polygon points="14,19 34,19 30,37 24,42 18,37" fill="#8C6239" stroke="#EED0AA" strokeWidth="1.8" strokeLinejoin="round" />
            <circle cx="19" cy="25.5" r="2.1" fill="#181D27" />
            <circle cx="29" cy="25.5" r="2.1" fill="#181D27" />
            <circle cx="24" cy="34" r="2.6" fill="#181D27" />
          </g>
        );
      case 'bc_ram':
        return (
          <g>
            <path d="M14 21c-6 0-7-9.5-1.5-11.5 4.8-1.5 8.5 2.2 8.5 7M34 21c6 0 7-9.5 1.5-11.5-4.8-1.5-8.5 2.2-8.5 7" fill="none" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
            <ellipse cx="24" cy="28.5" rx="11.5" ry="10.5" fill="#596170" stroke="#E0E6F0" strokeWidth="1.8" />
            <circle cx="19" cy="26.5" r="2.1" fill="#181D27" />
            <circle cx="29" cy="26.5" r="2.1" fill="#181D27" />
            <path d="M20 33h8" stroke="#181D27" strokeWidth="2" strokeLinecap="round" />
          </g>
        );
      case 'bc_boar':
        return (
          <g>
            <ellipse cx="24" cy="26" rx="14" ry="11.8" fill="#543A34" stroke="#DBA89C" strokeWidth="1.9" />
            <ellipse cx="24" cy="29.5" rx="6.5" ry="4.4" fill="#A67068" />
            <path d="M14.5 32c-3.8-1.2-4.8-6-3.5-8.2M33.5 32c3.8-1.2 4.8-6 3.5-8.2" stroke="#FAF0DA" strokeWidth="3" strokeLinecap="round" fill="none" />
            <circle cx="18" cy="22" r="2" fill="#F5C758" />
            <circle cx="30" cy="22" r="2" fill="#F5C758" />
          </g>
        );
      case 'bc_eagle':
        return (
          <g>
            <path d="M6 21c6-7 13-8.5 18-3.5 5-5 12-3.5 18 3.5-5 5-11 7.2-18 7.2S11 26 6 21z" fill="#3F4E68" stroke="#E8EFFA" strokeWidth="1.8" />
            <circle cx="24" cy="22.5" r="7.2" fill="#F5EFE6" stroke="#2D3545" strokeWidth="1.5" />
            <polygon points="24,25 19.5,32.5 28.5,32.5" fill="#F0BC5A" />
            <circle cx="21" cy="21" r="1.7" fill="#181D27" />
            <circle cx="27" cy="21" r="1.7" fill="#181D27" />
          </g>
        );
      case 'bc_knight':
        return (
          <g>
            <path d="M13 13h22v17c0 6-5 10.5-11 12-6-1.5-11-6-11-12V13z" fill="#465368" stroke="#F0BC5A" strokeWidth="2.1" />
            <path d="M15 21h18M24 21v13" stroke="#181D27" strokeWidth="3.6" strokeLinecap="round" />
            <path d="M19 9l5-4 5 4" stroke="#F0BC5A" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          </g>
        );
      case 'bc_alchemist':
        return (
          <g>
            <path d="M19 8h10M20 8v10l-9.5 16.5A4.6 4.6 0 0 0 14.5 41h19a4.6 4.6 0 0 0 4-6.5L28 18V8" fill="#23454A" stroke="#F0BC5A" strokeWidth="2" strokeLinejoin="round" />
            <path d="M14.5 28h19l2.6 5A2.5 2.5 0 0 1 33.8 37H14.2a2.5 2.5 0 0 1-2.3-4l2.6-5z" fill="#34A87F" />
            <circle cx="20.5" cy="31.5" r="2" fill="#E3FFF4" />
            <circle cx="27" cy="33.5" r="1.3" fill="#B5F5DC" />
          </g>
        );
      case 'bc_bear':
        return (
          <g>
            <circle cx="13" cy="14" r="5.2" fill="#5D4037" stroke="#CFA594" strokeWidth="1.6" />
            <circle cx="35" cy="14" r="5.2" fill="#5D4037" stroke="#CFA594" strokeWidth="1.6" />
            <ellipse cx="24" cy="26.5" rx="14" ry="13" fill="#704B3E" stroke={accent} strokeWidth="2" />
            <ellipse cx="24" cy="31" rx="6.5" ry="4.8" fill="#BD947D" />
            <circle cx="18" cy="22.5" r="2.2" fill="#181D27" />
            <circle cx="30" cy="22.5" r="2.2" fill="#181D27" />
            <circle cx="24" cy="29.5" r="2.4" fill="#181D27" />
          </g>
        );
      case 'bc_dragon':
        return (
          <g>
            <polygon points="9,13 17.5,7 24,15 30.5,7 39,13 36,33 24,42 12,33" fill="#8C2B35" stroke="#F5C758" strokeWidth="2.1" strokeLinejoin="round" />
            <polygon points="16.5,22.5 22,20 20.5,26.5" fill="#FFE082" />
            <polygon points="31.5,22.5 26,20 27.5,26.5" fill="#FFE082" />
            <path d="M19 33l5-3.5 5 3.5" stroke="#FFE082" strokeWidth="2.3" strokeLinecap="round" fill="none" />
          </g>
        );
      case 'bc_paladin':
        return (
          <g>
            <path d="M24 7l13 5v11c0 8.5-5.5 14-13 17-7.5-3-13-8.5-13-17V12l13-5z" fill="#323F5C" stroke="#F5C451" strokeWidth="2.2" />
            <circle cx="24" cy="21" r="6.5" fill="#F5C451" fillOpacity="0.28" stroke="#FFE7A3" strokeWidth="1.7" />
            <path d="M24 12v18M16 21h16" stroke="#FFE7A3" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        );
      case 'bc_griffin':
        return (
          <g>
            <path d="M5 17c7-6 14-6 19-1 5-5 12-5 19 1-4 9-11 13-19 16-8-3-15-7-19-16z" fill="#283F5E" stroke="#7CE8FF" strokeWidth="2" />
            <polygon points="24,14 29,24 24,33 19,24" fill="#F5F1E8" stroke="#7CE8FF" strokeWidth="1.5" />
            <polygon points="24,25 20.5,31 27.5,31" fill="#F5B742" />
          </g>
        );
      case 'tok_bee':
        return (
          <g>
            <ellipse cx="19" cy="16" rx="5.5" ry="3.8" fill="#E8F2FC" fillOpacity="0.88" />
            <ellipse cx="29" cy="16" rx="5.5" ry="3.8" fill="#E8F2FC" fillOpacity="0.88" />
            <ellipse cx="24" cy="27" rx="9.8" ry="7.2" fill="#F0BC5A" stroke="#242018" strokeWidth="1.8" />
            <path d="M20 20.5v13M28 20.5v13" stroke="#242018" strokeWidth="2.6" />
          </g>
        );
      case 'tok_squire':
        return (
          <g>
            <path d="M24 9l12 6v10.5c0 7.2-5.4 12-12 14.5-6.6-2.5-12-7.3-12-14.5V15l12-6z" fill="#445268" stroke="#C5D0E0" strokeWidth="1.9" />
            <line x1="24" y1="15" x2="24" y2="33" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
          </g>
        );
      default:
        return (
          <g>
            <polygon points="24,6 39,15 39,33 24,42 9,33 9,15" fill="#2A3446" stroke={accent} strokeWidth="2" />
            <circle cx="24" cy="24" r="7" fill={accent} />
          </g>
        );
    }
  };

  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} aria-hidden="true">
      {framed && (
        <>
          <defs>
            <radialGradient id={bgId} cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor={accent} stopOpacity="0.28" />
              <stop offset="55%" stopColor="#1B2230" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#0E1219" stopOpacity="1" />
            </radialGradient>
            <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.35" />
              <stop offset="50%" stopColor={accent} stopOpacity="0.7" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.45" />
            </linearGradient>
            <radialGradient id={glowId} cx="50%" cy="18%" r="45%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect x="2" y="2" width="44" height="44" rx="12" fill={`url(#${bgId})`} stroke={`url(#${rimId})`} strokeWidth="1.8" />
          <rect x="3" y="3" width="42" height="22" rx="10" fill={`url(#${glowId})`} />
        </>
      )}
      {renderGlyph()}
    </svg>
  );
};

interface IconProps {
  id: string;
  size?: number;
  color?: string;
  className?: string;
}

/**
 * Illustrated SVG icons for all 6 Crown Hex trait synergies.
 */
export const TraitIcon: React.FC<IconProps> = ({ id, size = 16, color = '#E5A93B', className = '' }) => {
  const path = () => {
    switch (id) {
      case 'vanguard':
        return <path d="M12 2l8 3.2v5.8c0 5-3.4 8.6-8 10.6-4.6-2-8-5.6-8-10.6V5.2L12 2z" fill={color} fillOpacity="0.22" stroke={color} strokeWidth="2" />;
      case 'ranger':
        return (
          <>
            <path d="M5 19L19 5M12 5h7v7" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="8" cy="16" r="2.2" fill={color} />
          </>
        );
      case 'arcanist':
        return (
          <>
            <polygon points="12,2 15,9 22,12 15,15 12,22 9,15 2,12 9,9" fill={color} fillOpacity="0.28" stroke={color} strokeWidth="1.7" />
          </>
        );
      case 'brawler':
        return <path d="M6 12V8a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v6a4 4 0 0 1-4 4H9a3 3 0 0 1-3-3v-3z" fill={color} fillOpacity="0.24" stroke={color} strokeWidth="2" />;
      case 'shadow':
        return <path d="M17 4A8 8 0 1 0 19 16a6 6 0 1 1-2-12z" fill={color} fillOpacity="0.3" stroke={color} strokeWidth="1.8" />;
      case 'wild':
        return <path d="M12 20V9M12 13c-5 0-8-4-7-8 4 0 8 3 7 8zm0-2c5 0 8-4 7-8-4 0-8 3-7 8z" fill={color} fillOpacity="0.25" stroke={color} strokeWidth="1.8" strokeLinecap="round" />;
      case 'guardian':
        return (
          <>
            <path d="M12 3l7 3v5c0 4.5-3 7.8-7 9.8-4-2-7-5.3-7-9.8V6l7-3z" fill={color} fillOpacity="0.2" stroke={color} strokeWidth="1.8" />
            <path d="M12 8v8M8 12h8" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
          </>
        );
      case 'duelist':
        return (
          <>
            <path d="M5 19L19 5M14 5h5v5M5 5l14 14" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          </>
        );
      case 'titan':
        return (
          <>
            <polygon points="12,3 20,8 19,17 12,21 5,17 4,8" fill={color} fillOpacity="0.25" stroke={color} strokeWidth="1.9" />
            <circle cx="12" cy="12" r="2.2" fill={color} />
          </>
        );
      case 'mystic':
        return (
          <>
            <circle cx="12" cy="12" r="8" fill={color} fillOpacity="0.18" stroke={color} strokeWidth="1.8" />
            <path d="M12 7v5l3.5 2" stroke={color} strokeWidth="1.9" strokeLinecap="round" />
          </>
        );
      case 'mender':
        return (
          <>
            <circle cx="12" cy="12" r="8.5" fill={color} fillOpacity="0.2" stroke={color} strokeWidth="1.8" />
            <path d="M12 7v10M7 12h10" stroke={color} strokeWidth="2.3" strokeLinecap="round" />
          </>
        );
      default:
        return <circle cx="12" cy="12" r="7" stroke={color} strokeWidth="2" />;
    }
  };

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      {path()}
    </svg>
  );
};

/**
 * Illustrated SVG icons for all Crown Hex item components and forged artifacts.
 */
export const ItemIcon: React.FC<IconProps> = ({ id, size = 20, color = '#E5A93B', className = '' }) => {
  const render = () => {
    switch (id) {
      case 'blade':
      case 'sunblade':
      case 'zephyr_edge':
        return (
          <>
            <path d="M5 19L19 5l1.5 1.5L7.5 19.5H5V19z" fill={color} fillOpacity="0.8" stroke="#FFF4D6" strokeWidth="1" />
            <path d="M6.5 13.5l4 4" stroke="#E5A93B" strokeWidth="2.4" strokeLinecap="round" />
          </>
        );
      case 'mail':
      case 'aegis':
      case 'titan_plate':
      case 'phantom_mail':
        return (
          <>
            <path d="M12 3l7.5 3.5v5.5c0 4.8-3.2 8-7.5 9.6-4.3-1.6-7.5-4.8-7.5-9.6V6.5L12 3z" fill={color} fillOpacity="0.28" stroke={color} strokeWidth="1.9" />
            <path d="M12 7v10" stroke="#FFF4D6" strokeWidth="1.6" strokeLinecap="round" />
          </>
        );
      case 'rod':
      case 'rabadon':
      case 'spell_surge':
        return (
          <>
            <line x1="6" y1="19" x2="15" y2="10" stroke="#D5C8B5" strokeWidth="2.2" strokeLinecap="round" />
            <polygon points="17,3 19.5,6.5 17,10 13.5,6.5" fill={color} stroke="#FFFFFF" strokeWidth="1" />
          </>
        );
      case 'bow':
      case 'stormbow':
        return (
          <>
            <path d="M7 5c8 2 11 7 11 7s-3 5-11 7" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
            <line x1="7" y1="5" x2="7" y2="19" stroke="#D7DEE8" strokeWidth="1.1" />
            <line x1="4" y1="12" x2="20" y2="12" stroke="#FFF4D6" strokeWidth="1.6" strokeLinecap="round" />
          </>
        );
      case 'lifedrinker':
        return (
          <>
            <path d="M12 3c4 5 6.5 8 6.5 12a6.5 6.5 0 1 1-13 0C5.5 11 8 8 12 3z" fill={color} fillOpacity="0.7" stroke="#FFD6D6" strokeWidth="1.4" />
          </>
        );
      case 'thorn_crown':
        return (
          <path d="M4 17l2-9 4 4 2-6 2 6 4-4 2 9H4z" fill={color} fillOpacity="0.35" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
        );
      case 'starlight_lance':
        return (
          <>
            <path d="M4 20L17 7" stroke="#DCEBFF" strokeWidth="2" strokeLinecap="round" />
            <polygon points="21,3 17.5,11 13,6.5" fill={color} stroke="#FFFFFF" strokeWidth="1" />
            <path d="M7 13l4 4" stroke="#7CE8FF" strokeWidth="2" strokeLinecap="round" />
          </>
        );
      case 'reaver_axe':
        return (
          <>
            <line x1="6" y1="20" x2="18" y2="8" stroke="#D5C8B5" strokeWidth="2.3" strokeLinecap="round" />
            <path d="M11 4c5 0 9 3 9 8-4-1-6-1-9 2l-2-2c2-3 2-5 2-8z" fill={color} stroke="#FFD6D1" strokeWidth="1.2" />
          </>
        );
      case 'warden_banner':
        return (
          <>
            <line x1="7" y1="3" x2="7" y2="21" stroke="#F5E1B8" strokeWidth="2.1" strokeLinecap="round" />
            <path d="M7 4h12v9l-6-2.5L7 13V4z" fill={color} fillOpacity="0.8" stroke="#FFF4D1" strokeWidth="1.2" />
          </>
        );
      case 'phoenix_heart':
        return (
          <path d="M12 20s-7.5-4.8-7.5-10a4.3 4.3 0 0 1 7.5-2.8A4.3 4.3 0 0 1 19.5 10c0 5.2-7.5 10-7.5 10z" fill={color} fillOpacity="0.82" stroke="#FFE2B8" strokeWidth="1.3" />
        );
      case 'seraph_chalice':
        return (
          <>
            <path d="M7 5h10v4a5 5 0 0 1-10 0V5z" fill={color} fillOpacity="0.72" stroke="#E8FFF5" strokeWidth="1.3" />
            <path d="M12 14v5M8 19h8" stroke="#FFF4D1" strokeWidth="2" strokeLinecap="round" />
          </>
        );
      case 'eclipse_crown':
        return (
          <path d="M4 17l2-10 6 4 6-4 2 10H4z" fill={color} fillOpacity="0.5" stroke="#FFF0BD" strokeWidth="1.6" strokeLinejoin="round" />
        );
      case 'immortal_aegis':
        return (
          <>
            <path d="M12 3l8 3.5v6c0 4.8-3.4 8.2-8 9.8-4.6-1.6-8-5-8-9.8v-6L12 3z" fill={color} fillOpacity="0.35" stroke={color} strokeWidth="2" />
            <circle cx="12" cy="11.5" r="2.6" fill="#FFF4D1" />
          </>
        );
      case 'chronos_hour':
        return (
          <>
            <path d="M7 4h10l-4 8 4 8H7l4-8-4-8z" fill={color} fillOpacity="0.35" stroke={color} strokeWidth="1.7" strokeLinejoin="round" />
          </>
        );
      default:
        return <circle cx="12" cy="12" r="7" fill={color} fillOpacity="0.35" stroke={color} strokeWidth="1.8" />;
    }
  };

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      {render()}
    </svg>
  );
};

/**
 * Illustrated SVG icons for all 8 Banner Clash food provisions.
 */
export const FoodIcon: React.FC<IconProps> = ({ id, size = 28, color = '#E5A93B', className = '' }) => {
  const render = () => {
    switch (id) {
      case 'apple':
        return (
          <>
            <path d="M12 6c1-2.5 3-3.5 5-3-.3 2-2 3.5-5 3z" fill="#52C482" />
            <path d="M12 7c-4-1.5-8 1.5-7 7 .8 4.2 3.5 7 5.5 7 .8 0 1.2-.5 1.5-.5s.7.5 1.5.5c2 0 4.7-2.8 5.5-7 1-5.5-3-8.5-7-7z" fill="#D94B4B" stroke="#FFADAD" strokeWidth="1.1" />
            <ellipse cx="9" cy="11.5" rx="1.4" ry="2.2" fill="#FFFFFF" fillOpacity="0.45" />
          </>
        );
      case 'honey':
        return (
          <>
            <polygon points="12,3 19,7 19,17 12,21 5,17 5,7" fill="#E5A93B" stroke="#FFE7A3" strokeWidth="1.4" />
            <polygon points="12,7 15.5,9 15.5,15 12,17 8.5,15 8.5,9" fill="#B87616" fillOpacity="0.4" />
          </>
        );
      case 'garlic':
        return (
          <>
            <path d="M12 4v4c4 1 7 4.2 7 8a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5c0-3.8 3-7 7-8V4z" fill="#DCE2ED" stroke="#9AA5B8" strokeWidth="1.4" />
            <path d="M12 8v13" stroke="#9AA5B8" strokeWidth="1.2" />
          </>
        );
      case 'meat':
        return (
          <>
            <ellipse cx="11" cy="12" rx="7" ry="5.5" fill="#B84B3E" stroke="#F4C7BE" strokeWidth="1.4" />
            <circle cx="9.5" cy="11.5" r="2" fill="#F5EDE4" />
            <line x1="17" y1="12" x2="21.5" y2="12" stroke="#F5EDE4" strokeWidth="2.8" strokeLinecap="round" />
          </>
        );
      case 'pear':
        return (
          <>
            <path d="M12 3v3" stroke="#7A5635" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M12 6c2 0 3 2.5 3.5 5 .8 3.2 3.5 4.8 2.5 8a5 5 0 0 1-5 3h-2a5 5 0 0 1-5-3c-1-3.2 1.7-4.8 2.5-8C9 8.5 10 6 12 6z" fill="#C7CE56" stroke="#EFF5A6" strokeWidth="1.2" />
          </>
        );
      case 'chili':
        return (
          <>
            <path d="M15 4c0 2 2 3 3 3" stroke="#52C482" strokeWidth="2" strokeLinecap="round" />
            <path d="M16 7c-1 7-5 12-11 13 3-5 4-9 6-13 1-1.5 3.5-1.5 5 0z" fill="#E04E38" stroke="#FFA38F" strokeWidth="1.2" />
          </>
        );
      case 'melon':
        return (
          <>
            <path d="M4 15a8 8 0 0 1 16 0H4z" fill="#2E9E72" stroke="#B7F0D6" strokeWidth="1.5" />
            <path d="M6.5 15a5.5 5.5 0 0 1 11 0H6.5z" fill="#E05C68" />
          </>
        );
      case 'biscuit':
        return (
          <>
            <polygon points="12,3 15,8.5 21,9.5 16.5,14 17.5,20 12,17 6.5,20 7.5,14 3,9.5 9,8.5" fill="#6C9CE6" stroke="#DCEBFF" strokeWidth="1.3" />
          </>
        );
      case 'tonic':
        return (
          <>
            <rect x="9.5" y="2.5" width="5" height="3" rx="1" fill="#C49A6C" stroke="#F4DFC0" strokeWidth="1" />
            <path d="M9.5 5.5v3.2L5.5 15.8A4 4 0 0 0 9 21.5h6a4 4 0 0 0 3.5-5.7l-4-7.1V5.5z" fill="#1E4D42" stroke="#52E5B0" strokeWidth="1.3" />
            <path d="M7.2 14.2L9.5 10.5h5l2.3 3.7a2.5 2.5 0 0 1-2.2 3.8h-5.2a2.5 2.5 0 0 1-2.2-3.8z" fill="#36D399" />
            <path d="M12 12.2v4.1M9.95 14.25h4.1" stroke="#E8FFF5" strokeWidth="1.8" strokeLinecap="round" />
          </>
        );
      case 'war_horn':
        return (
          <>
            <path d="M4 15c5 0 10-4 13-10l3 3c-3 6-8 11-16 11v-4z" fill="#D99B29" stroke="#FFF0BD" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M15 7l4 4" stroke="#FFF4D1" strokeWidth="1.6" />
          </>
        );
      case 'iron_pike':
        return (
          <>
            <line x1="4" y1="20" x2="17" y2="7" stroke="#A8B5C9" strokeWidth="2.3" strokeLinecap="round" />
            <polygon points="21,3 17.5,11 13,6.5" fill={color} stroke="#FFFFFF" strokeWidth="1" />
          </>
        );
      case 'elixir':
        return (
          <>
            <rect x="9.5" y="2" width="5" height="3.2" rx="1" fill="#F5B742" stroke="#FFF4D1" strokeWidth="1" />
            <path d="M9.5 5.2v3L5 16a4 4 0 0 0 3.5 6h7a4 4 0 0 0 3.5-6l-4.5-7.8v-3z" fill="#4D1E1E" stroke="#FF914D" strokeWidth="1.4" />
            <path d="M7.2 14.5h9.6l1.7 3a2.2 2.2 0 0 1-2 3.3H7.5a2.2 2.2 0 0 1-2-3.3l1.7-3z" fill="#FF7847" />
            <circle cx="12" cy="17.2" r="2" fill="#FFE7A3" />
          </>
        );
      default:
        return <circle cx="12" cy="12" r="7" fill={color} />;
    }
  };

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      {render()}
    </svg>
  );
};
