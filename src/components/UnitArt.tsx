import React, { useId } from 'react';

interface UnitEmblemProps {
  id: string;
  accent?: string;
  size?: number;
  className?: string;
  framed?: boolean;
}

/**
 * Handcrafted Oaken-inspired wooden medallion portraits for all Crown Hex champions,
 * Banner Clash beasts, PvE creeps, and summon tokens.
 * Features 3D carved wood relief, brass rivets, concentric runic circles, and warm candlelight glow.
 */
export const UnitEmblem: React.FC<UnitEmblemProps> = ({
  id,
  accent = '#E5A93B',
  size = 44,
  className = '',
  framed = true,
}) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `wood_bg_${uid}`;
  const rimId = `wood_rim_${uid}`;
  const innerRimId = `wood_inner_rim_${uid}`;
  const glowId = `wood_glow_${uid}`;
  const rivetId = `rivet_grad_${uid}`;
  const filterId = `chisel_${uid}`;

  const renderGlyph = () => {
    switch (id) {
      // --- CROWN HEX CHAMPIONS ---
      case 'iron_guard':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Iron Greatshield with carved bronze boss and riveted bands */}
            <path
              d="M24 7l14 5.5v12c0 9.8-6.2 15.6-14 18.5-7.8-2.9-14-8.7-14-18.5V12.5L24 7z"
              fill="#222C3E"
              stroke="#DCA242"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Inner bevel split */}
            <path d="M24 9.5l11.5 4.5v10c0 7.8-4.8 12.8-11.5 15.2V9.5z" fill="#364560" fillOpacity="0.75" />
            <path d="M24 9.5l-11.5 4.5v10c0 7.8 4.8 12.8 11.5 15.2V9.5z" fill="#18202E" fillOpacity="0.8" />
            {/* Forged reinforcing crossbars */}
            <path d="M24 10v24M14 21h20" stroke="#DCA242" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M24 10v24M14 21h20" stroke="#FFE9A3" strokeWidth="1" strokeLinecap="round" />
            {/* Heraldic central boss */}
            <circle cx="24" cy="21" r="4.2" fill="#1A1F2C" stroke="#DCA242" strokeWidth="1.8" />
            <circle cx="24" cy="21" r="2.2" fill="#FFEAA7" />
            {/* Corner shield studs */}
            <circle cx="16" cy="14" r="1.1" fill="#FFEAA7" />
            <circle cx="32" cy="14" r="1.1" fill="#FFEAA7" />
            <circle cx="24" cy="35" r="1.1" fill="#FFEAA7" />
          </g>
        );
      case 'oak_archer':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Living Ironwood composite recurve bow with sprouted leaf notches */}
            <path
              d="M13 8c11 3.5 16.5 10 16.5 16s-5.5 12.5-16.5 16"
              fill="none"
              stroke="#4E331F"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              d="M13 8c11 3.5 16.5 10 16.5 16s-5.5 12.5-16.5 16"
              fill="none"
              stroke="#DCA242"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            {/* Bowstring */}
            <line x1="13" y1="8" x2="13" y2="40" stroke="#EAE5D8" strokeWidth="1.3" />
            {/* Carved leaves sprouting from limbs */}
            <path d="M18 11c3-2 6-1 7 2-3 2-6 0-7-2z" fill="#48B87B" stroke="#2B7A4E" strokeWidth="0.8" />
            <path d="M18 37c3 2 6 1 7-2-3-2-6 0-7 2z" fill="#48B87B" stroke="#2B7A4E" strokeWidth="0.8" />
            {/* Golden nocked arrow with carved fletching */}
            <line x1="7" y1="24" x2="38" y2="24" stroke="#FFF7E6" strokeWidth="2.4" strokeLinecap="round" />
            <polygon points="41,24 32,18.5 34,24 32,29.5" fill="#F5C758" stroke="#FFEBA8" strokeWidth="1" />
            <path d="M8 24l-3-4h4.5L12 24l-2.5 4H5L8 24z" fill="#48B87B" />
          </g>
        );
      case 'ember_initiate':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Carved druidic pyre brazier bowl */}
            <path
              d="M13 32c0 5 4.5 9 11 9s11-4 11-9l-3-4H16l-3 4z"
              fill="#2E1C14"
              stroke="#E05B37"
              strokeWidth="2"
            />
            <line x1="19" y1="41" x2="16" y2="44" stroke="#DCA242" strokeWidth="2" strokeLinecap="round" />
            <line x1="29" y1="41" x2="32" y2="44" stroke="#DCA242" strokeWidth="2" strokeLinecap="round" />
            {/* Triple leaping spirit flames */}
            <path
              d="M24 6c3 8 11 11.5 11 21.5a11 11 0 1 1-22 0c0-5.5 2.5-9.2 5.5-12-.2 4 2.2 5.2 3.8 5.2C20.8 15.5 22.3 10.8 24 6z"
              fill="#D94025"
              stroke="#FFA857"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M24 18c2 3.5 5.5 5.8 5.5 10.2a5.5 5.5 0 1 1-11 0c0-3 1.6-5.2 3-6.7.4 1.8 1.6 2.5 2.4 2.5-.4-2.4 0-4.1.1-6z"
              fill="#F5B738"
            />
            <ellipse cx="24" cy="30" rx="2.5" ry="3.5" fill="#FFFCE8" />
          </g>
        );
      case 'alley_blade':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Hooded rogue mantle */}
            <path d="M14 26c0-6 4-11 10-11s10 5 10 11v6c0 5-4 9-10 9s-10-4-10-9v-6z" fill="#201A29" stroke="#5C4573" strokeWidth="1.8" />
            {/* Glowing predatory eyes */}
            <ellipse cx="20" cy="22" rx="2.2" ry="1.2" fill="#58E5A5" />
            <ellipse cx="28" cy="22" rx="2.2" ry="1.2" fill="#58E5A5" />
            {/* Crossed serrated carved daggers */}
            <path d="M10 38L38 10l2-2-4 2L8 36l2 2z" fill="#D7DEE8" stroke="#FFFFFF" strokeWidth="1" />
            <path d="M38 38L10 10l-2-2 4 2 28 26-2 2z" fill="#C5CFDD" stroke="#FFFFFF" strokeWidth="1" />
            {/* Bronze pommel rings */}
            <circle cx="9" cy="37" r="2.2" fill="#E5A93B" stroke="#FFE9A3" strokeWidth="0.8" />
            <circle cx="39" cy="37" r="2.2" fill="#E5A93B" stroke="#FFE9A3" strokeWidth="0.8" />
          </g>
        );
      case 'stone_bruiser':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Massive granite carved mountain fist */}
            <rect x="9" y="15" width="30" height="20" rx="6" fill="#3D4554" stroke="#DCA242" strokeWidth="2.2" />
            {/* Knuckle plates */}
            <path d="M13 15v-4a3.5 3.5 0 0 1 3.5-3.5h15a3.5 3.5 0 0 1 3.5 3.5v4" fill="#29303D" stroke="#DCA242" strokeWidth="2" />
            <rect x="14" y="20" width="5.5" height="4.5" rx="1.2" fill="#F7CA68" />
            <rect x="21.5" y="20" width="5" height="4.5" rx="1.2" fill="#F7CA68" />
            <rect x="28.5" y="20" width="5.5" height="4.5" rx="1.2" fill="#F7CA68" />
            {/* Earth fissures glowing with magma */}
            <path d="M13 29h22M17 33h14" stroke="#161B24" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M18 31l2 6M28 31l-2 6" stroke="#FFA857" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        );
      case 'thorn_druid':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Great-Oak antler crown */}
            <path d="M15 16L9 9M13 13L7 13M33 16l6-7M35 13h6" stroke="#C49257" strokeWidth="2.4" strokeLinecap="round" />
            {/* Central druidic stem and blooming petals */}
            <path d="M24 41V17" stroke="#256B50" strokeWidth="3.6" strokeLinecap="round" />
            <path d="M24 28c-9-1.5-14-7.5-13-15 8 0 14 5.5 13 15z" fill="#34A87F" stroke="#B8F3D7" strokeWidth="1.5" />
            <path d="M24 24c9-1.5 14-7.5 13-15-8 0-14 5.5-13 15z" fill="#237A58" stroke="#DCA242" strokeWidth="1.5" />
            {/* Glowing amber heart bud */}
            <circle cx="24" cy="14" r="4.6" fill="#F5C758" stroke="#FFF7E0" strokeWidth="1.5" />
            <circle cx="24" cy="14" r="1.8" fill="#52350C" />
          </g>
        );
      case 'bastion_paladin':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Sunburst halo and Great Crest Shield */}
            <path
              d="M24 7l14 6.5v12c0 9-6.2 15-14 17.5-7.8-2.5-14-8.5-14-17.5v-12L24 7z"
              fill="#24334A"
              stroke="#F5C758"
              strokeWidth="2.4"
            />
            <path d="M24 10l11 5v10c0 7-4.8 12-11 14.2V10z" fill="#385078" fillOpacity="0.65" />
            {/* Radiant solar star of dawn */}
            <polygon
              points="24,12 27.5,19.5 35.5,20.5 29.5,26 31.5,34 24,29.5 16.5,34 18.5,26 12.5,20.5 20.5,19.5"
              fill="#F5C758"
              stroke="#FFF7D9"
              strokeWidth="1.2"
            />
            <circle cx="24" cy="24" r="3" fill="#FFFBF0" />
          </g>
        );
      case 'gale_marksman':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Avian wind compass */}
            <circle cx="24" cy="24" r="15" fill="none" stroke="#DCA242" strokeWidth="2.2" />
            <circle cx="24" cy="24" r="9" fill="#182E32" stroke="#6BE5BE" strokeWidth="1.8" />
            {/* Crosshair wind arrows */}
            <line x1="24" y1="5" x2="24" y2="43" stroke="#FFF5DC" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="5" y1="24" x2="43" y2="24" stroke="#FFF5DC" strokeWidth="1.8" strokeLinecap="round" />
            <polygon points="24,5 21,11 27,11" fill="#F5C758" />
            <polygon points="43,24 37,21 37,27" fill="#F5C758" />
            <circle cx="24" cy="24" r="3.2" fill="#F5C758" stroke="#FFFFFF" strokeWidth="0.8" />
          </g>
        );
      case 'frost_mage':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Hexagonal Glacial Star */}
            <path d="M24 5v38M8.5 15l31 18M39.5 15L8.5 33" stroke="#8DC6FF" strokeWidth="2.6" strokeLinecap="round" />
            <polygon points="24,13 33,18 33,30 24,35 15,30 15,18" fill="#1B3A5E" stroke="#D5ECFF" strokeWidth="1.8" />
            <polygon points="24,17 29,20 29,28 24,31 19,28 19,20" fill="#60A5FA" />
            <circle cx="24" cy="24" r="3.6" fill="#FFFFFF" />
          </g>
        );
      case 'viper_stalker':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Serpentine coiled blade hood */}
            <path d="M9 35c4-17 17-25 29-26-2.5 13-10 24.5-29 26z" fill="#302040" stroke="#DCA242" strokeWidth="2.2" />
            <path d="M13 31L34 12" stroke="#58E5A5" strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="31" cy="15" r="3" fill="#58E5A5" stroke="#D0FFEB" strokeWidth="0.8" />
            <path d="M13 13l4 4M21 21l3 3" stroke="#E05B5B" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        );
      case 'storm_caller':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Druidic lightning talisman */}
            <polygon
              points="28,5 10,26 22,26 18,43 38,20 25,20"
              fill="#F5C758"
              stroke="#FFF8DF"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <polygon points="26,10 15,24 23.5,24 21,36 33.5,22 24,22" fill="#FFEAA7" />
            <circle cx="24" cy="22" r="3.2" fill="#FFFBF0" />
          </g>
        );
      case 'timber_colossus':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Ancient bark treant monolith */}
            <polygon points="24,6 40,15 37,36 24,43 11,36 8,15" fill="#24382B" stroke="#68D391" strokeWidth="2.2" />
            <polygon points="24,10 36,17 34,33 24,39 14,33 12,17" fill="#34503E" fillOpacity="0.7" />
            {/* Glowing amber eye slits */}
            <rect x="15" y="19" width="6" height="4.5" rx="1.2" fill="#F5C758" stroke="#FFE9A3" strokeWidth="0.8" />
            <rect x="27" y="19" width="6" height="4.5" rx="1.2" fill="#F5C758" stroke="#FFE9A3" strokeWidth="0.8" />
            <path d="M15 31c4-2.5 14-2.5 18 0" stroke="#DCA242" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          </g>
        );
      case 'night_reaper':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Crimson crescent death scythe */}
            <path d="M32 8c-11 0-20 7.5-22.5 17.5 6.5-2.8 13-2.5 19 1.5L36 8h-4z" fill="#2A1B36" stroke="#E05252" strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M32 8l-15 35" stroke="#F0EBE1" strokeWidth="3" strokeLinecap="round" />
            <circle cx="29" cy="19" r="3" fill="#E05252" stroke="#FFA3A3" strokeWidth="1" />
          </g>
        );
      case 'sun_titan':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Blazing solar wheel */}
            <path
              d="M24 4v7M24 37v7M4 24h7M37 24h7M10 10l5 5M33 33l5 5M38 10l-5 5M15 33l-5 5"
              stroke="#F5C758"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx="24" cy="24" r="11" fill="#E5A93B" stroke="#FFF7DE" strokeWidth="2.2" />
            <circle cx="21" cy="21" r="4.5" fill="#FFF2BD" fillOpacity="0.75" />
          </g>
        );
      case 'void_arcanist':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Astral dimensional orbit */}
            <ellipse cx="24" cy="24" rx="17" ry="9" transform="rotate(-25 24 24)" fill="none" stroke="#A78BFA" strokeWidth="2.6" />
            <ellipse cx="24" cy="24" rx="17" ry="9" transform="rotate(25 24 24)" fill="none" stroke="#DCA242" strokeWidth="2" />
            <circle cx="24" cy="24" r="7.2" fill="#251842" stroke="#DDD6FE" strokeWidth="2.2" />
            <circle cx="22" cy="22" r="2.4" fill="#C4B5FD" />
          </g>
        );
      case 'fenrir_alpha':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Ancient wolf totem */}
            <polygon points="9,16 16,5 24,13 32,5 39,16 35,36 24,43 13,36" fill="#302830" stroke="#DCA242" strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="15,22 21,20 18.5,26" fill="#F5C758" />
            <polygon points="33,22 27,20 29.5,26" fill="#F5C758" />
            <path d="M18 33l6-4 6 4" stroke="#FFF5DC" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          </g>
        );
      case 'creep_goblin':
        return (
          <g filter={`url(#${filterId})`}>
            <polygon points="6,16 16,21 24,11 32,21 42,16 36,36 24,41 12,36" fill="#2E482C" stroke="#7ECE6E" strokeWidth="2.2" strokeLinejoin="round" />
            <circle cx="18" cy="25" r="2.8" fill="#F5C758" />
            <circle cx="30" cy="25" r="2.8" fill="#F5C758" />
            <path d="M18 32h12" stroke="#162215" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        );
      case 'creep_golem':
        return (
          <g filter={`url(#${filterId})`}>
            <polygon points="11,9 37,9 43,24 34,40 14,40 5,24" fill="#3C4452" stroke="#9AA7BC" strokeWidth="2.2" strokeLinejoin="round" />
            <line x1="14" y1="22" x2="34" y2="22" stroke="#F5C758" strokeWidth="3.4" strokeLinecap="round" />
            <path d="M16 32h16" stroke="#1C212A" strokeWidth="3" strokeLinecap="round" />
          </g>
        );
      case 'creep_dragon':
        return (
          <g filter={`url(#${filterId})`}>
            <path d="M6 18l10-10L24 15l8-7 10 10-5 18-13 7-13-7-5-18z" fill="#541E24" stroke="#F5C758" strokeWidth="2.2" strokeLinejoin="round" />
            <circle cx="17.5" cy="22" r="3" fill="#FFD166" />
            <circle cx="30.5" cy="22" r="3" fill="#FFD166" />
            <path d="M18 32l6-4 6 4" stroke="#FFD166" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          </g>
        );
      case 'citadel_warden':
        return (
          <g filter={`url(#${filterId})`}>
            <path d="M24 5l15 6v13c0 9-6 14.5-15 18.5-9-4-15-9.5-15-18.5V11L24 5z" fill="#1E2638" stroke="#DCA242" strokeWidth="2.4" />
            <path d="M13 18h22M24 11v24" stroke="#F5B742" strokeWidth="3" strokeLinecap="round" />
            <polygon points="24,13 30,21 24,29 18,21" fill="#F5B742" stroke="#FFF7DF" strokeWidth="1.2" />
          </g>
        );
      case 'sky_valkyrie':
        return (
          <g filter={`url(#${filterId})`}>
            <path d="M5 18c9-5 15-5 19-1 4-4 10-4 19 1-4 9-11 13-19 15-8-2-15-6-19-15z" fill="#163148" stroke="#7CE8FF" strokeWidth="2.2" />
            <polygon points="24,7 28,18 36,19 29,24 31,35 24,29 17,35 19,24 12,19 20,18" fill="#7CE8FF" stroke="#FFFFFF" strokeWidth="1.2" />
          </g>
        );
      case 'creep_sovereign':
        return (
          <g filter={`url(#${filterId})`}>
            <path d="M7 13l8-6 9 6 9-6 8 6-3 23-14 8-14-8-3-23z" fill="#220D16" stroke="#F5C758" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="14,21 21,23 16.5,28" fill="#FF6B3B" />
            <polygon points="34,21 27,23 31.5,28" fill="#FF6B3B" />
            <path d="M17 34l7-3.5 7 3.5" stroke="#F5C758" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          </g>
        );
      case 'crimson_fencer':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Swept crimson duelist rapier with ornate cup hilt */}
            <path d="M10 38L36 10l3-2-2 4L12 40l-2-2z" fill="#E8EEF6" stroke="#FFFFFF" strokeWidth="0.9" />
            <path d="M14 26c4 4 8 8 10 10-4 3-9 2-12-1s-3-8 2-9z" fill="#9E2A35" stroke="#F5C758" strokeWidth="1.8" />
            <path d="M22 16l6 6M28 12l4 4" stroke="#E05252" strokeWidth="2" strokeLinecap="round" />
            <circle cx="15" cy="33" r="2.6" fill="#F5C758" stroke="#FFF7DE" strokeWidth="0.8" />
          </g>
        );
      case 'dawn_cleric':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Radiant sun chalice with feathered dawn wings */}
            <path d="M6 21c5-4 10-3 12 2M42 21c-5-4-10-3-12 2" stroke="#F5C758" strokeWidth="2.4" strokeLinecap="round" fill="none" />
            <path d="M15 16h18v7a9 9 0 0 1-18 0v-7z" fill="#2A3E36" stroke="#6CF2BA" strokeWidth="2" />
            <path d="M24 32v9M17 41h14" stroke="#DCA242" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M24 9v6M21 12h6" stroke="#FFF4C4" strokeWidth="2" strokeLinecap="round" />
            <circle cx="24" cy="23" r="2.5" fill="#FFFBF0" />
          </g>
        );
      case 'runic_sentinel':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Carved stone tower shield with glowing arcane sigil */}
            <polygon points="24,6 38,12 36,31 24,42 12,31 10,12" fill="#1E2F3D" stroke="#4FD1C5" strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="24,12 32,17 30,28 24,35 18,28 16,17" fill="#14222E" stroke="#DCA242" strokeWidth="1.5" />
            <path d="M24 15v16M18 22h12" stroke="#7CE8FF" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="24" cy="22" r="3" fill="#FFFBF0" stroke="#4FD1C5" strokeWidth="1" />
          </g>
        );
      case 'chrono_scholar':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Celestial brass hourglass with starlight sand */}
            <path d="M13 8h22l-8 16 8 16H13l8-16-8-16z" fill="#1A2C40" stroke="#DCA242" strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="18,12 30,12 24,22" fill="#7CE8FF" fillOpacity="0.6" />
            <polygon points="24,28 31,37 17,37" fill="#7CE8FF" fillOpacity="0.85" />
            <circle cx="24" cy="24" r="2" fill="#FFFBF0" />
          </g>
        );
      case 'astral_valiant':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Star-forged winged helm with radiant crest */}
            <path d="M7 18c6-5 11-5 17 0 6-5 11-5 17 0-4 7-9 10-17 12-8-2-13-5-17-12z" fill="#1D2A45" stroke="#7CE8FF" strokeWidth="2" />
            <polygon points="24,8 29,21 24,41 19,21" fill="#F5C758" stroke="#FFF7DE" strokeWidth="1.5" strokeLinejoin="round" />
            <circle cx="24" cy="19" r="3.4" fill="#FFFBF0" stroke="#7CE8FF" strokeWidth="1.2" />
          </g>
        );

      // --- BANNER CLASH BEASTS & TOKENS ---
      case 'bc_beetle':
        return (
          <g filter={`url(#${filterId})`}>
            <path d="M11 21H5M43 21h-6M11 31H6M42 31h-5M17 12l-4-5M31 12l4-5" stroke="#DCA242" strokeWidth="2.5" strokeLinecap="round" />
            <ellipse cx="24" cy="26" rx="12" ry="13.5" fill="#203E33" stroke="#6EE7B7" strokeWidth="2.2" />
            <path d="M24 12.5v27" stroke="#6EE7B7" strokeWidth="2" />
            <circle cx="19" cy="18" r="2.2" fill="#FFF8DF" />
            <circle cx="29" cy="18" r="2.2" fill="#FFF8DF" />
          </g>
        );
      case 'bc_mouse':
        return (
          <g filter={`url(#${filterId})`}>
            <circle cx="13" cy="13" r="7" fill="#64615B" stroke="#E5DDD3" strokeWidth="1.8" />
            <circle cx="35" cy="13" r="7" fill="#64615B" stroke="#E5DDD3" strokeWidth="1.8" />
            <circle cx="13" cy="13" r="3.8" fill="#C99393" />
            <circle cx="35" cy="13" r="3.8" fill="#C99393" />
            <ellipse cx="24" cy="27" rx="12" ry="11" fill="#88827A" stroke="#ECE8DF" strokeWidth="1.8" />
            <circle cx="19" cy="25" r="2.4" fill="#141820" />
            <circle cx="29" cy="25" r="2.4" fill="#141820" />
            <circle cx="24" cy="31" r="2.6" fill="#E59999" />
          </g>
        );
      case 'bc_fox':
        return (
          <g filter={`url(#${filterId})`}>
            <polygon points="8,11 20,18 24,13 28,18 40,11 37,33 24,42 11,33" fill="#C45820" stroke="#FDE4C8" strokeWidth="2" strokeLinejoin="round" />
            <polygon points="11,31 24,42 37,31 29,27 24,33 19,27" fill="#F5EDE4" />
            <circle cx="18" cy="23" r="2.4" fill="#141820" />
            <circle cx="30" cy="23" r="2.4" fill="#141820" />
            <circle cx="24" cy="34" r="2.4" fill="#141820" />
          </g>
        );
      case 'bc_cricket':
        return (
          <g filter={`url(#${filterId})`}>
            <path d="M13 32L6 17l10 7M35 32l7-15-10 7M19 18l-4-11M29 18l4-11" stroke="#BAE66D" strokeWidth="2.4" strokeLinecap="round" fill="none" />
            <ellipse cx="24" cy="27" rx="11" ry="9" fill="#3A7535" stroke="#BAE66D" strokeWidth="2" />
            <circle cx="19" cy="25" r="2.4" fill="#141820" />
            <circle cx="29" cy="25" r="2.4" fill="#141820" />
          </g>
        );
      case 'bc_hedgehog':
        return (
          <g filter={`url(#${filterId})`}>
            <path d="M6 29l4-8-2.5-6 8.5 1.5 2.5-7.5 5.5 6.5 5.5-6.5 2.5 7.5 8.5-1.5-2.5 6 4 8c-2.5 7.5-10 11.5-18 11.5s-15.5-4-18-11.5z" fill="#563E2F" stroke="#DCA242" strokeWidth="2" strokeLinejoin="round" />
            <ellipse cx="24" cy="29" rx="10.5" ry="8" fill="#8A6A54" />
            <circle cx="19" cy="27" r="2.2" fill="#141820" />
            <circle cx="29" cy="27" r="2.2" fill="#141820" />
            <circle cx="24" cy="32" r="2.4" fill="#20150E" />
          </g>
        );
      case 'bc_badger':
        return (
          <g filter={`url(#${filterId})`}>
            <ellipse cx="24" cy="26" rx="15.5" ry="13.5" fill="#20242D" stroke="#ECE8DF" strokeWidth="2" />
            <path d="M19 12h10v27H19z" fill="#ECE8DF" />
            <path d="M14 16v18M34 16v18" stroke="#16181F" strokeWidth="4.8" strokeLinecap="round" />
            <circle cx="17.5" cy="25" r="2.4" fill="#DCA242" />
            <circle cx="30.5" cy="25" r="2.4" fill="#DCA242" />
            <circle cx="24" cy="32.5" r="2.8" fill="#141820" />
          </g>
        );
      case 'bc_owl':
        return (
          <g filter={`url(#${filterId})`}>
            <ellipse cx="24" cy="26" rx="13.5" ry="14.5" fill="#58412D" stroke="#DCA242" strokeWidth="2" />
            <path d="M10 11l7 5M38 11l-7 5" stroke="#DCA242" strokeWidth="3" strokeLinecap="round" />
            <circle cx="18" cy="23" r="4.6" fill="#FAF0D2" stroke="#221811" strokeWidth="1.4" />
            <circle cx="30" cy="23" r="4.6" fill="#FAF0D2" stroke="#221811" strokeWidth="1.4" />
            <circle cx="18" cy="23" r="2" fill="#141820" />
            <circle cx="30" cy="23" r="2" fill="#141820" />
            <polygon points="24,25.5 20.5,31.5 27.5,31.5" fill="#F5C758" />
          </g>
        );
      case 'bc_turtle':
        return (
          <g filter={`url(#${filterId})`}>
            <path d="M7 30c0-11 7.5-18 17-18s17 7 17 18H7z" fill="#28634C" stroke="#B8F0D6" strokeWidth="2" />
            <path d="M16 17l8 5 8-5M24 22V30" stroke="#B8F0D6" strokeWidth="1.6" />
            <circle cx="39" cy="28" r="5" fill="#4B9577" stroke="#B8F0D6" strokeWidth="1.4" />
            <circle cx="40" cy="27" r="1.2" fill="#141820" />
            <path d="M13 30v6M31 30v6" stroke="#4B9577" strokeWidth="3.8" strokeLinecap="round" />
          </g>
        );
      case 'bc_stag':
        return (
          <g filter={`url(#${filterId})`}>
            <path d="M16 16L8 7M14 11L6 11M32 16l8-9M34 11h8" stroke="#F5C758" strokeWidth="2.8" strokeLinecap="round" />
            <polygon points="13,19 35,19 31,37 24,43 17,37" fill="#75502C" stroke="#EED0AA" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="18.5" cy="25.5" r="2.2" fill="#141820" />
            <circle cx="29.5" cy="25.5" r="2.2" fill="#141820" />
            <circle cx="24" cy="34" r="2.8" fill="#141820" />
          </g>
        );
      case 'bc_bear':
        return (
          <g filter={`url(#${filterId})`}>
            <circle cx="12" cy="13" r="5.5" fill="#483129" stroke="#CFA594" strokeWidth="1.8" />
            <circle cx="36" cy="13" r="5.5" fill="#483129" stroke="#CFA594" strokeWidth="1.8" />
            <ellipse cx="24" cy="26.5" rx="14.5" ry="13.5" fill="#583A2E" stroke="#DCA242" strokeWidth="2.2" />
            <ellipse cx="24" cy="31.5" rx="7" ry="5.2" fill="#A87E68" />
            <circle cx="18" cy="22" r="2.4" fill="#141820" />
            <circle cx="30" cy="22" r="2.4" fill="#141820" />
            <circle cx="24" cy="30" r="2.6" fill="#141820" />
          </g>
        );
      case 'bc_dragon':
        return (
          <g filter={`url(#${filterId})`}>
            <polygon points="8,12 17,6 24,14 31,6 40,12 37,34 24,43 11,34" fill="#75212A" stroke="#F5C758" strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="16,22 22,19.5 20,26.5" fill="#FFE082" />
            <polygon points="32,22 26,19.5 28,26.5" fill="#FFE082" />
            <path d="M18 33l6-3.5 6 3.5" stroke="#FFE082" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          </g>
        );
      case 'bc_ram':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Curled ironwood ram horns & carved snout */}
            <path d="M12 22c-5-8 2-16 9-12M36 22c5-8-2-16-9-12" fill="none" stroke="#DCA242" strokeWidth="4" strokeLinecap="round" />
            <polygon points="14,16 34,16 32,35 24,42 16,35" fill="#465163" stroke="#C7D2E4" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="19" cy="24" r="2.2" fill="#FFF7DE" />
            <circle cx="29" cy="24" r="2.2" fill="#FFF7DE" />
            <path d="M20 34h8" stroke="#1E2530" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        );
      case 'bc_knight':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Greathelm with amber visor & bridge crest */}
            <path d="M14 14c0-5 4-8 10-8s10 3 10 8v19c0 4-4 8-10 9-6-1-10-5-10-9V14z" fill="#2A3A52" stroke="#DCA242" strokeWidth="2.2" />
            <path d="M15 22h18M24 14v22" stroke="#111824" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M16 22h16" stroke="#7EA2D6" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="24" cy="12" r="2.2" fill="#F5C758" />
          </g>
        );
      case 'bc_alchemist':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Bubbling emerald potion flask */}
            <rect x="19" y="8" width="10" height="6" rx="1.5" fill="#6E4A28" stroke="#DCA242" strokeWidth="1.6" />
            <path d="M20 14L10 33a6 6 0 0 0 5.4 8.5h17.2A6 6 0 0 0 38 33L28 14h-8z" fill="#18382F" stroke="#54E0A4" strokeWidth="2" />
            <path d="M13 31h22l-2.5 7.5H15.5L13 31z" fill="#34A87F" fillOpacity="0.85" />
            <circle cx="21" cy="26" r="2" fill="#B8F8DE" />
            <circle cx="27" cy="22" r="1.4" fill="#B8F8DE" />
          </g>
        );
      case 'bc_boar':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Armored tusk boar head */}
            <ellipse cx="24" cy="26" rx="14" ry="12" fill="#5E3B35" stroke="#D98E7C" strokeWidth="2" />
            <path d="M12 31c-4-2-6-6-4-10M36 31c4-2 6-6 4-10" stroke="#F5EDE4" strokeWidth="3.2" strokeLinecap="round" fill="none" />
            <ellipse cx="24" cy="31" rx="6" ry="4" fill="#8C594F" stroke="#F5C758" strokeWidth="1.2" />
            <circle cx="18" cy="22" r="2.2" fill="#141820" />
            <circle cx="30" cy="22" r="2.2" fill="#141820" />
          </g>
        );
      case 'bc_eagle':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Gale eagle soaring wings & golden beak */}
            <path d="M5 18c8-7 15-4 19 2 4-6 11-9 19-2-5 10-12 16-19 20-7-4-14-10-19-20z" fill="#234263" stroke="#82B9F5" strokeWidth="2" />
            <polygon points="24,18 19,27 29,27" fill="#F5C758" stroke="#FFF7DE" strokeWidth="1" />
            <circle cx="19" cy="19" r="1.8" fill="#FFFBF0" />
            <circle cx="29" cy="19" r="1.8" fill="#FFFBF0" />
          </g>
        );
      case 'bc_paladin':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Radiant dawn shield & golden starburst */}
            <path d="M24 6l14 5.5v12c0 8.5-6 14-14 18-8-4-14-9.5-14-18v-12L24 6z" fill="#302818" stroke="#F5C451" strokeWidth="2.2" />
            <path d="M24 12v21M14 22h20" stroke="#FFF4C4" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="24" cy="22" r="4" fill="#F5C451" stroke="#FFFFFF" strokeWidth="1" />
          </g>
        );
      case 'bc_griffin':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Storm griffin crest with lightning wings */}
            <path d="M4 16l10 1 10-7 10 7 10-1-6 14-14 12-14-12-6-14z" fill="#183448" stroke="#7CE8FF" strokeWidth="2" strokeLinejoin="round" />
            <polygon points="24,18 19,26 24,25 22,33 30,23 25,24" fill="#F5C758" stroke="#FFFFFF" strokeWidth="0.8" />
            <circle cx="18" cy="19" r="2" fill="#FFFBF0" />
            <circle cx="30" cy="19" r="2" fill="#FFFBF0" />
          </g>
        );
      case 'tok_bee':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Translucent buzzing wings & striped amber honey bee */}
            <ellipse cx="16" cy="18" rx="6" ry="4" transform="rotate(-25 16 18)" fill="#E6F4FF" fillOpacity="0.65" stroke="#FFFFFF" strokeWidth="1" />
            <ellipse cx="32" cy="18" rx="6" ry="4" transform="rotate(25 32 18)" fill="#E6F4FF" fillOpacity="0.65" stroke="#FFFFFF" strokeWidth="1" />
            <ellipse cx="24" cy="27" rx="8.5" ry="10.5" fill="#E5A93B" stroke="#221608" strokeWidth="2" />
            <path d="M16.5 24h15M16.5 30h15" stroke="#221608" strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="21" cy="20" r="1.5" fill="#141820" />
            <circle cx="27" cy="20" r="1.5" fill="#141820" />
          </g>
        );
      case 'tok_squire':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Small riveted wooden buckler & short sword */}
            <path d="M24 9l10 4v9c0 6.5-4 11-10 14-6-3-10-7.5-10-14v-9l10-4z" fill="#2A3B52" stroke="#8BA7CC" strokeWidth="2" />
            <line x1="24" y1="14" x2="24" y2="30" stroke="#FFF7DE" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="19" y1="22" x2="29" y2="22" stroke="#DCA242" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        );
      case 'tok_wolf':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Fierce carved wolf pup crest */}
            <polygon points="12,18 16,8 24,16 32,8 36,18 33,34 24,40 15,34" fill="#3B424E" stroke="#CBD5E1" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="19" cy="24" r="2.2" fill="#F5C758" />
            <circle cx="29" cy="24" r="2.2" fill="#F5C758" />
            <polygon points="24,28 21,32 27,32" fill="#141820" />
          </g>
        );
      default:
        return (
          <g filter={`url(#${filterId})`}>
            <polygon points="24,5 40,14 40,34 24,43 8,34 8,14" fill="#202A38" stroke={accent} strokeWidth="2.2" />
            <circle cx="24" cy="24" r="7.5" fill={accent} stroke="#FFF8E0" strokeWidth="1.2" />
          </g>
        );
    }
  };

  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        {/* Authentic 3D Carved Chisel Relief Filter */}
        <filter id={filterId} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="1.4" stdDeviation="0.8" floodColor="#0A0604" floodOpacity="0.85" />
          <feDropShadow dx="0" dy="-0.6" stdDeviation="0.4" floodColor="#FFEBB0" floodOpacity="0.25" />
        </filter>

        {/* Hand-carved Ancient Oak Timber Gradient */}
        <radialGradient id={bgId} cx="35%" cy="24%" r="75%">
          <stop offset="0%" stopColor="#4A3324" />
          <stop offset="45%" stopColor="#2D1E15" />
          <stop offset="85%" stopColor="#18100B" />
          <stop offset="100%" stopColor="#0E0805" />
        </radialGradient>

        {/* Carved Polished Brass / Timber Rim */}
        <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFEAA7" />
          <stop offset="35%" stopColor={accent} />
          <stop offset="70%" stopColor="#8A5624" />
          <stop offset="100%" stopColor="#2E1B10" />
        </linearGradient>

        {/* Inset Chiseled Dark Trench */}
        <linearGradient id={innerRimId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#0B0704" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#302016" stopOpacity="0.5" />
        </linearGradient>

        {/* Top Candlelight Glint */}
        <radialGradient id={glowId} cx="50%" cy="14%" r="48%">
          <stop offset="0%" stopColor="#FFF2C9" stopOpacity="0.32" />
          <stop offset="50%" stopColor="#FFDE8A" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#FFDE8A" stopOpacity="0" />
        </radialGradient>

        {/* Forged Brass Rivet Highlight */}
        <radialGradient id={rivetId} cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#FFF7DE" />
          <stop offset="45%" stopColor="#DCA242" />
          <stop offset="100%" stopColor="#54350E" />
        </radialGradient>
      </defs>

      {framed && (
        <g>
          {/* Base Hand-Carved Timber Plaque */}
          <rect
            x="2"
            y="2"
            width="44"
            height="44"
            rx="12"
            fill={`url(#${bgId})`}
            stroke={`url(#${rimId})`}
            strokeWidth="2.4"
          />

          {/* Deep Inset Chisel Groove */}
          <rect
            x="3.8"
            y="3.8"
            width="40.4"
            height="40.4"
            rx="10"
            fill="none"
            stroke={`url(#${innerRimId})`}
            strokeWidth="1.2"
          />

          {/* Concentric Runic Tablet Ring */}
          <circle
            cx="24"
            cy="24"
            r="17.5"
            fill="none"
            stroke="#DCA242"
            strokeWidth="0.8"
            strokeDasharray="3.2 2.2"
            opacity="0.55"
          />

          {/* 4 Corner Forged Brass Rivets */}
          <g>
            <circle cx="6.5" cy="6.5" r="1.6" fill={`url(#${rivetId})`} stroke="#1F130B" strokeWidth="0.5" />
            <circle cx="41.5" cy="6.5" r="1.6" fill={`url(#${rivetId})`} stroke="#1F130B" strokeWidth="0.5" />
            <circle cx="6.5" cy="41.5" r="1.6" fill={`url(#${rivetId})`} stroke="#1F130B" strokeWidth="0.5" />
            <circle cx="41.5" cy="41.5" r="1.6" fill={`url(#${rivetId})`} stroke="#1F130B" strokeWidth="0.5" />
          </g>

          {/* Overhead Candlelight Highlight */}
          <rect x="3.5" y="3.5" width="41" height="20" rx="9" fill={`url(#${glowId})`} />
        </g>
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
 * Handcrafted Oaken Carved Runestone Trait Badges.
 * Enclosed in an authentic carved wooden/slate tablet with deep incised rune trenches and glowing spirit inlays.
 */
export const TraitIcon: React.FC<IconProps> = ({ id, size = 16, color = '#E5A93B', className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const tabletBgId = `tr_bg_${uid}`;
  const tabletRimId = `tr_rim_${uid}`;

  const renderRune = () => {
    switch (id) {
      case 'vanguard':
        return (
          <g>
            {/* Ironwood Bastion Shield with engraved chevron */}
            <path
              d="M12 3l7 2.8v5.2c0 4.8-3 8-7 10-4-2-7-5.2-7-10V5.8L12 3z"
              fill={color}
              fillOpacity="0.3"
              stroke={color}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <path d="M12 6.5l4.5 1.8v3.2c0 3.2-2 5.5-4.5 6.8-2.5-1.3-4.5-3.6-4.5-6.8V8.3L12 6.5z" fill={color} fillOpacity="0.4" />
            <path d="M9 11l3 3 3-3" stroke="#FFF7E0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      case 'ranger':
        return (
          <g>
            {/* Recurve bow & wind feather */}
            <path d="M6 18L18 6M11 6h7v7" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="8" cy="16" r="2.2" fill={color} stroke="#FFF8E0" strokeWidth="0.8" />
            <path d="M13 13l3-3" stroke="#FFF8E0" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        );
      case 'arcanist':
        return (
          <g>
            {/* Octagram star of celestial arcana */}
            <polygon
              points="12,2.5 14.5,8.5 21,12 14.5,15.5 12,21.5 9.5,15.5 3,12 9.5,8.5"
              fill={color}
              fillOpacity="0.35"
              stroke={color}
              strokeWidth="1.8"
            />
            <polygon points="12,6.5 13.5,10.5 17.5,12 13.5,13.5 12,17.5 10.5,13.5 6.5,12 10.5,10.5" fill="#FFF7E0" />
            <circle cx="12" cy="12" r="1.5" fill={color} />
          </g>
        );
      case 'brawler':
        return (
          <g>
            {/* Spiked ironwood knuckle wraps */}
            <path
              d="M6 13V8.5A2.5 2.5 0 0 1 8.5 6h7A2.5 2.5 0 0 1 18 8.5v5a4 4 0 0 1-4 4H9.5a3.5 3.5 0 0 1-3.5-3.5v-1z"
              fill={color}
              fillOpacity="0.32"
              stroke={color}
              strokeWidth="1.9"
            />
            <circle cx="9" cy="9" r="1.4" fill="#FFF7E0" />
            <circle cx="12" cy="8.5" r="1.4" fill="#FFF7E0" />
            <circle cx="15" cy="9" r="1.4" fill="#FFF7E0" />
            <path d="M8.5 14h7" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
          </g>
        );
      case 'shadow':
        return (
          <g>
            {/* Crescent moon shrouded in mist tendril with piercing dagger */}
            <path
              d="M17 4.5A7.5 7.5 0 1 0 19 16a6 6 0 1 1-2-11.5z"
              fill={color}
              fillOpacity="0.38"
              stroke={color}
              strokeWidth="1.9"
            />
            <line x1="8" y1="16" x2="16" y2="8" stroke="#FFF7E0" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="14.5" cy="9.5" r="1.4" fill="#FFF7E0" />
          </g>
        );
      case 'wild':
        return (
          <g>
            {/* Great Oak living seedling with triple spiral vines */}
            <path d="M12 21V8" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
            <path
              d="M12 13c-5.5 0-8-4.5-7-9 4.5 0 8 3.5 7 9zm0-2c5.5 0 8-4.5 7-9-4.5 0-8 3.5-7 9z"
              fill={color}
              fillOpacity="0.35"
              stroke={color}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <circle cx="12" cy="7" r="1.8" fill="#FFF7E0" />
          </g>
        );
      case 'guardian':
        return (
          <g>
            {/* Fortified bastion tower with golden protective halo */}
            <path
              d="M12 3l7 3.2v5c0 4.5-3 7.8-7 9.8-4-2-7-5.3-7-9.8V6.2L12 3z"
              fill={color}
              fillOpacity="0.28"
              stroke={color}
              strokeWidth="1.9"
            />
            <path d="M12 7.5v9M7.5 12h9" stroke="#FFF7E0" strokeWidth="2" strokeLinecap="round" />
            <circle cx="12" cy="12" r="2.2" fill={color} stroke="#FFF7E0" strokeWidth="1" />
          </g>
        );
      case 'duelist':
        return (
          <g>
            {/* Crossed swept-hilt rapiers with speed streaks */}
            <path d="M5 19L19 5M13 5h6v6M5 5l14 14" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="12" cy="12" r="2" fill="#FFF7E0" />
          </g>
        );
      case 'titan':
        return (
          <g>
            {/* Colossal mountain monolith inscribed with earth runes */}
            <polygon points="12,3 20,8 19,17 12,21 5,17 4,8" fill={color} fillOpacity="0.35" stroke={color} strokeWidth="2" />
            <polygon points="12,6.5 17,10 16,16 12,18 8,16 7,10" fill={color} fillOpacity="0.5" />
            <circle cx="12" cy="12" r="2.4" fill="#FFF7E0" />
          </g>
        );
      case 'mystic':
        return (
          <g>
            {/* All-seeing spirit eye within an arcane concentric circle */}
            <circle cx="12" cy="12" r="8.5" fill={color} fillOpacity="0.22" stroke={color} strokeWidth="1.8" />
            <circle cx="12" cy="12" r="5" fill="none" stroke="#FFF7E0" strokeWidth="1.2" strokeDasharray="2 1.5" />
            <path d="M12 6.5v5.5l3.5 2" stroke="#FFF7E0" strokeWidth="2" strokeLinecap="round" />
            <circle cx="12" cy="12" r="1.6" fill={color} />
          </g>
        );
      case 'mender':
        return (
          <g>
            {/* Sacred healing chalice of living dew */}
            <circle cx="12" cy="12" r="8.5" fill={color} fillOpacity="0.26" stroke={color} strokeWidth="1.9" />
            <path d="M12 6.5v11M6.5 12h11" stroke="#FFF7E0" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="12" cy="12" r="2.2" fill={color} />
          </g>
        );
      default:
        return (
          <g>
            <circle cx="12" cy="12" r="7.5" fill={color} fillOpacity="0.3" stroke={color} strokeWidth="2" />
            <circle cx="12" cy="12" r="2.5" fill="#FFF7E0" />
          </g>
        );
    }
  };

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        {/* Carved Rune Tablet Background */}
        <radialGradient id={tabletBgId} cx="40%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#322216" />
          <stop offset="60%" stopColor="#1C130D" />
          <stop offset="100%" stopColor="#0E0A07" />
        </radialGradient>
        {/* Chiseled Bronze/Timber Rim */}
        <linearGradient id={tabletRimId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F5C758" />
          <stop offset="50%" stopColor="#8A5624" />
          <stop offset="100%" stopColor="#2A170B" />
        </linearGradient>
      </defs>

      {/* Rounded Carved Runestone Tablet Setting */}
      <rect
        x="1"
        y="1"
        width="22"
        height="22"
        rx="5.5"
        fill={`url(#${tabletBgId})`}
        stroke={`url(#${tabletRimId})`}
        strokeWidth="1.3"
      />
      {/* Subtle Inset Shadow */}
      <rect x="2.2" y="2.2" width="19.6" height="19.6" rx="4.5" fill="none" stroke="#000000" strokeWidth="0.8" opacity="0.6" />

      {/* Runic Glyph */}
      {renderRune()}
    </svg>
  );
};

/**
 * Handcrafted Oaken Illustrated Relic & Artifact Icons.
 * Each item is set in an antique carved timber/bronze casing with polished metallic bevels and radiant spirit crystals.
 */
export const ItemIcon: React.FC<IconProps> = ({ id, size = 20, color = '#E5A93B', className = '' }) => {
  const render = () => {
    switch (id) {
      case 'blade':
        return (
          <g>
            {/* Classic forged iron broadsword */}
            <path d="M5 19L19 5l2 2L7 21H5V19z" fill={color} fillOpacity="0.85" stroke="#FFFFFF" strokeWidth="0.9" />
            <path d="M8 16l8-8" stroke="#FFEAA7" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M5.5 13.5l5 5" stroke="#E5A93B" strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="5" cy="20" r="1.4" fill="#FFF2C9" />
          </g>
        );
      case 'sunblade':
        return (
          <g>
            {/* Radiant golden solar greatsword with sun flare rays */}
            <path d="M12 2.5v3M5 7l2 2M19 7l-2 2" stroke="#FFE082" strokeWidth="1.4" strokeLinecap="round" />
            <polygon points="12,5 15,10 13.5,16 10.5,16 9,10" fill={color} stroke="#FFF8DF" strokeWidth="1" strokeLinejoin="round" />
            <path d="M7.5 15.5h9" stroke="#F5C758" strokeWidth="2.6" strokeLinecap="round" />
            <line x1="12" y1="16" x2="12" y2="21.5" stroke="#C98A3A" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="12" cy="11" r="1.5" fill="#FFFBF0" />
          </g>
        );
      case 'zephyr_edge':
        return (
          <g>
            {/* Twin swept wind-curved saber blades */}
            <path d="M4 19c4-1 9-5 13-14-1 6-5 12-11 16l-2-2z" fill={color} stroke="#E8FFF5" strokeWidth="1" strokeLinejoin="round" />
            <path d="M20 19c-4-1-9-5-13-14 1 6 5 12 11 16l2-2z" fill={color} fillOpacity="0.55" stroke="#E8FFF5" strokeWidth="0.9" strokeLinejoin="round" />
            <circle cx="12" cy="14" r="1.7" fill="#FFFBF0" />
          </g>
        );
      case 'mail':
        return (
          <g>
            {/* Riveted steel chainmail breastplate */}
            <path d="M6 6.5l4-2.5h4l4 2.5 2 3.5-3 2v7.5H7V12l-3-2 2-3.5z" fill={color} fillOpacity="0.38" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M8.5 11.5h7M8.5 15h7" stroke="#E8EEF6" strokeWidth="1.1" strokeDasharray="1.8 1.4" strokeLinecap="round" />
            <circle cx="12" cy="8.5" r="1.3" fill="#FFF7E0" />
          </g>
        );
      case 'aegis':
        return (
          <g>
            {/* Winged kite shield with protective core */}
            <path d="M3 10.5c3-1 5 0 6 1.5M21 10.5c-3-1-5 0-6 1.5" stroke="#FFF4C4" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M12 3l6.5 3v5.5c0 4.8-3 8-6.5 9.8-3.5-1.8-6.5-5-6.5-9.8V6L12 3z" fill={color} fillOpacity="0.45" stroke={color} strokeWidth="1.9" />
            <path d="M12 6.5v11M8 11.5h8" stroke="#FFF7E0" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        );
      case 'titan_plate':
        return (
          <g>
            {/* Heavy horned fortress pauldrons & boulder chestplate */}
            <path d="M3 8.5L6.5 5l3.5 2h4l3.5-2L21 8.5l-1.5 5.5-3-1v7h-9v-7l-3 1L3 8.5z" fill={color} fillOpacity="0.5" stroke="#FFEAA7" strokeWidth="1.6" strokeLinejoin="round" />
            <polygon points="12,9.5 15,12.5 12,16.5 9,12.5" fill="#F5C758" stroke="#FFFBF0" strokeWidth="0.9" />
          </g>
        );
      case 'phantom_mail':
        return (
          <g>
            {/* Spectral shadowed cloak armor with glowing twin eyes */}
            <path d="M12 3c-4 0-6.5 3-6.5 7l-1.5 9.5 4-2 4 3 4-3 4 2L18.5 10c0-4-2.5-7-6.5-7z" fill="#2A1E3F" stroke={color} strokeWidth="1.7" strokeLinejoin="round" />
            <ellipse cx="9.8" cy="10.2" rx="1.3" ry="0.9" fill="#7CE8FF" />
            <ellipse cx="14.2" cy="10.2" rx="1.3" ry="0.9" fill="#7CE8FF" />
          </g>
        );
      case 'rod':
        return (
          <g>
            {/* Gnarled ironwood wizard staff crowned with raw mana crystal */}
            <line x1="5" y1="20" x2="16" y2="9" stroke="#C4A882" strokeWidth="2.8" strokeLinecap="round" />
            <line x1="5" y1="20" x2="16" y2="9" stroke="#63472C" strokeWidth="1.2" strokeLinecap="round" />
            <polygon points="18,2.5 21.5,6.5 18,10.5 14,6.5" fill={color} stroke="#FFFFFF" strokeWidth="1.1" />
            <circle cx="18" cy="6.5" r="1.5" fill="#FFFFFF" />
          </g>
        );
      case 'rabadon':
        return (
          <g>
            {/* Pointed arcane archmage hat crowned with star rune */}
            <path d="M3 18.5c4.5-2 13.5-2 18 0-3 1.8-6 2.5-9 2.5s-6-.7-9-2.5z" fill={color} fillOpacity="0.8" stroke="#FFF4FF" strokeWidth="1.3" />
            <path d="M7.5 17L12 3.5l4.5 5 1 8.5" fill={color} fillOpacity="0.9" stroke="#FFF4FF" strokeWidth="1.3" strokeLinejoin="round" />
            <circle cx="12" cy="13.5" r="1.8" fill="#F5C758" stroke="#FFFFFF" strokeWidth="0.7" />
          </g>
        );
      case 'spell_surge':
        return (
          <g>
            {/* Storm orb scepter crackling with arcane arcs */}
            <line x1="12" y1="21" x2="12" y2="11.5" stroke="#C9B08A" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="12" cy="8.5" r="5" fill={color} fillOpacity="0.35" stroke={color} strokeWidth="1.7" />
            <polygon points="13,4.5 9.5,9 12,9 11,12.5 14.5,8 12,8" fill="#FFFBF0" />
          </g>
        );
      case 'bow':
        return (
          <g>
            {/* Carved yew hunting bow with nocked arrow */}
            <path d="M6 4.5c9 2.5 12 7.5 12 7.5s-3 5-12 7.5" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
            <line x1="6" y1="4.5" x2="6" y2="19.5" stroke="#E5DDD0" strokeWidth="1.2" />
            <line x1="3" y1="12" x2="21" y2="12" stroke="#FFF7E0" strokeWidth="1.8" strokeLinecap="round" />
            <polygon points="21,12 16,9.5 17,12 16,14.5" fill={color} stroke="#FFFFFF" strokeWidth="0.8" />
          </g>
        );
      case 'stormbow':
        return (
          <g>
            {/* Winged storm arbalest / lightning bow */}
            <path d="M4 11c5-4 11-4 16 0" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
            <line x1="4.5" y1="11" x2="19.5" y2="11" stroke="#E0F4FF" strokeWidth="1.1" />
            <line x1="12" y1="21" x2="12" y2="4" stroke="#FFF7DE" strokeWidth="2.1" strokeLinecap="round" />
            <polygon points="12,2.5 8.5,8 12,6.8 15.5,8" fill="#7CE8FF" stroke="#FFFFFF" strokeWidth="0.8" />
            <path d="M9.5 16h5" stroke="#F5C758" strokeWidth="2" strokeLinecap="round" />
          </g>
        );
      case 'lifedrinker':
        return (
          <g>
            {/* Carved vampire bone dagger dripping crimson essence */}
            <path d="M12 2.5c4.5 5 7 8.5 7 12.5a7 7 0 1 1-14 0c0-4 2.5-7.5 7-12.5z" fill={color} fillOpacity="0.75" stroke="#FFA8A8" strokeWidth="1.4" />
            <ellipse cx="10" cy="12" rx="2" ry="3" fill="#FFFFFF" fillOpacity="0.4" />
            <circle cx="12" cy="15" r="2" fill="#FFFFFF" />
          </g>
        );
      case 'thorn_crown':
        return (
          <g>
            {/* Woven circlet of petrified blackthorn and blooming roses */}
            <path d="M3.5 17l2.5-10 4 4.5 2-6.5 2 6.5 4-4.5 2.5 10H3.5z" fill={color} fillOpacity="0.4" stroke={color} strokeWidth="1.9" strokeLinejoin="round" />
            <circle cx="12" cy="11" r="2.2" fill="#E05252" stroke="#FFF7E0" strokeWidth="0.8" />
            <circle cx="7" cy="13" r="1.5" fill="#E05252" />
            <circle cx="17" cy="13" r="1.5" fill="#E05252" />
          </g>
        );
      case 'starlight_lance':
        return (
          <g>
            <path d="M3.5 20.5L18 6" stroke="#DCEBFF" strokeWidth="2.4" strokeLinecap="round" />
            <polygon points="21.5,2.5 18,11.5 13,6.5" fill={color} stroke="#FFFFFF" strokeWidth="1.2" />
            <path d="M6 14.5l4.5 4.5" stroke="#7CE8FF" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="18" cy="6.5" r="1.5" fill="#FFFFFF" />
          </g>
        );
      case 'reaver_axe':
        return (
          <g>
            {/* Double-bitted forged battleaxe */}
            <line x1="5.5" y1="20.5" x2="18.5" y2="7.5" stroke="#CBB9A3" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M11 3.5c5.5 0 9.5 3.5 9.5 8.5-4.5-1-6.5-1-9.5 2l-2-2c2-3 2-5.5 2-8.5z" fill={color} stroke="#FFA8A0" strokeWidth="1.3" />
            <circle cx="16" cy="7.5" r="1.8" fill="#FFF7E0" />
          </g>
        );
      case 'warden_banner':
        return (
          <g>
            <line x1="6.5" y1="2.5" x2="6.5" y2="21.5" stroke="#F5E1B8" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M6.5 4h13v9.5l-6.5-2.8L6.5 13.5V4z" fill={color} fillOpacity="0.85" stroke="#FFF7DE" strokeWidth="1.3" />
            <polygon points="6.5,2.5 8.5,4 6.5,5.5" fill="#F5C758" />
          </g>
        );
      case 'phoenix_heart':
        return (
          <g>
            {/* Blazing phoenix sacred heart */}
            <path
              d="M12 20.5s-8-5.2-8-10.8a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 5.6-8 10.8-8 10.8z"
              fill={color}
              fillOpacity="0.88"
              stroke="#FFF0C2"
              strokeWidth="1.4"
            />
            <circle cx="12" cy="11" r="2.5" fill="#FFFBF0" />
          </g>
        );
      case 'seraph_chalice':
        return (
          <g>
            <path d="M6.5 4.5h11v4.5a5.5 5.5 0 0 1-11 0V4.5z" fill={color} fillOpacity="0.8" stroke="#E8FFF5" strokeWidth="1.4" />
            <path d="M12 14.5v5M7.5 19.5h9" stroke="#FFF7DE" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="12" cy="9" r="1.8" fill="#FFFBF0" />
          </g>
        );
      case 'eclipse_crown':
        return (
          <g>
            <path d="M3.5 17.5l2.5-11 6.5 4.5 6.5-4.5 2.5 11H3.5z" fill={color} fillOpacity="0.6" stroke="#FFF4C4" strokeWidth="1.8" strokeLinejoin="round" />
            <circle cx="12" cy="11" r="3.2" fill="#F5C758" stroke="#FFFFFF" strokeWidth="1" />
          </g>
        );
      case 'immortal_aegis':
        return (
          <g>
            <path d="M12 2.5l8.5 4v6.5c0 5.2-3.8 9-8.5 10.5-4.7-1.5-8.5-5.3-8.5-10.5V6.5L12 2.5z" fill={color} fillOpacity="0.4" stroke={color} strokeWidth="2.2" />
            <circle cx="12" cy="11.5" r="3" fill="#FFF7DE" stroke={color} strokeWidth="1.2" />
          </g>
        );
      case 'chronos_hour':
        return (
          <g>
            <path d="M6.5 3.5h11l-4.5 8.5 4.5 8.5H6.5l4.5-8.5-4.5-8.5z" fill={color} fillOpacity="0.4" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
            <circle cx="12" cy="12" r="1.8" fill="#FFF7DE" />
          </g>
        );
      default:
        return (
          <g>
            <circle cx="12" cy="12" r="7.5" fill={color} fillOpacity="0.45" stroke={color} strokeWidth="2" />
            <circle cx="12" cy="12" r="2.5" fill="#FFF7E0" />
          </g>
        );
    }
  };

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      {render()}
    </svg>
  );
};

/**
 * Handcrafted Oaken Forest Provisions & Food Icons.
 */
export const FoodIcon: React.FC<IconProps> = ({ id, size = 28, color = '#E5A93B', className = '' }) => {
  const render = () => {
    switch (id) {
      case 'apple':
        return (
          <g>
            <path d="M12 5.5c1-2.5 3.2-3.5 5.5-3-.3 2-2 3.5-5.5 3z" fill="#48B87B" />
            <path
              d="M12 6.5c-4.2-1.5-8.5 1.5-7.5 7.5.8 4.5 3.8 7.5 6 7.5.8 0 1.2-.5 1.5-.5s.7.5 1.5.5c2.2 0 5.2-3 6-7.5 1-6-3.3-9-7.5-7.5z"
              fill="#D94025"
              stroke="#FFA857"
              strokeWidth="1.2"
            />
            <ellipse cx="8.5" cy="11.5" rx="1.5" ry="2.5" fill="#FFFFFF" fillOpacity="0.5" />
          </g>
        );
      case 'honey':
        return (
          <g>
            <polygon points="12,2.5 19.5,7 19.5,17 12,21.5 4.5,17 4.5,7" fill="#E5A93B" stroke="#FFF0BD" strokeWidth="1.6" />
            <polygon points="12,6.5 16,9 16,15 12,17.5 8,15 8,9" fill="#B87616" fillOpacity="0.5" />
            <circle cx="12" cy="12" r="2" fill="#FFFBF0" />
          </g>
        );
      case 'garlic':
        return (
          <g>
            <path d="M12 3.5v4.5c4.5 1 7.5 4.5 7.5 8.5a5.5 5.5 0 0 1-5.5 5.5h-4a5.5 5.5 0 0 1-5.5-5.5c0-4 3-7.5 7.5-8.5V3.5z" fill="#E2E7F0" stroke="#94A3B8" strokeWidth="1.5" />
            <path d="M12 8v13.5" stroke="#94A3B8" strokeWidth="1.3" />
          </g>
        );
      case 'meat':
        return (
          <g>
            <ellipse cx="11" cy="12" rx="7.5" ry="6" fill="#B84232" stroke="#FFA89A" strokeWidth="1.5" />
            <circle cx="9" cy="11.5" r="2.2" fill="#F5EDE4" />
            <line x1="17.5" y1="12" x2="22" y2="12" stroke="#F5EDE4" strokeWidth="3" strokeLinecap="round" />
          </g>
        );
      case 'pear':
        return (
          <g>
            <path d="M12 2.5v3.5" stroke="#684224" strokeWidth="2" strokeLinecap="round" />
            <path d="M12 6c2.2 0 3.2 2.8 3.8 5.5.9 3.5 3.8 5.2 2.8 8.8a5.5 5.5 0 0 1-5.5 3.2h-2.2a5.5 5.5 0 0 1-5.5-3.2c-1-3.6 1.9-5.3 2.8-8.8C9 8.8 10 6 12 6z" fill="#CCD648" stroke="#F4F8A6" strokeWidth="1.3" />
          </g>
        );
      case 'chili':
        return (
          <g>
            <path d="M15 3.5c0 2 2 3.2 3 3.2" stroke="#48B87B" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M16 6.5c-1 7.5-5.5 13-12 14 3.2-5.5 4.5-9.8 6.5-14 1-1.6 3.8-1.6 5.5 0z" fill="#E04028" stroke="#FFA38F" strokeWidth="1.3" />
          </g>
        );
      case 'melon':
        return (
          <g>
            <path d="M3.5 15.5a8.5 8.5 0 0 1 17 0H3.5z" fill="#2E9E72" stroke="#BAF5DC" strokeWidth="1.6" />
            <path d="M6 15.5a6 6 0 0 1 12 0H6z" fill="#E05260" />
            <circle cx="10" cy="13" r="0.8" fill="#141820" />
            <circle cx="14" cy="13" r="0.8" fill="#141820" />
          </g>
        );
      case 'biscuit':
        return (
          <g>
            <polygon points="12,2.5 15.5,8 21.5,9.5 17,14 18,20.5 12,17.5 6,20.5 7,14 2.5,9.5 8.5,8" fill="#6896E0" stroke="#E2EFFF" strokeWidth="1.4" />
          </g>
        );
      case 'tonic':
        return (
          <g>
            <rect x="9.5" y="2.5" width="5" height="3.5" rx="1" fill="#8C5E35" stroke="#F5C758" strokeWidth="0.9" />
            <path d="M10 6L5 16a3.5 3.5 0 0 0 3.2 5h7.6a3.5 3.5 0 0 0 3.2-5L14 6h-4z" fill="#1C4235" stroke="#36D399" strokeWidth="1.5" />
            <path d="M12 11.5v5.5M9.2 14.2h5.6" stroke="#E8FFF5" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        );
      case 'war_horn':
        return (
          <g>
            <path d="M4.5 16c4-2 9-6.5 13-12.5l3 3c-3 7.5-8 12.5-14 13.5l-2-4z" fill="#E5A93B" stroke="#FFF4C4" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M8.5 12.5l3 3M13 8.5l2.5 2.5" stroke="#5A3614" strokeWidth="1.3" />
            <ellipse cx="19" cy="5" rx="2" ry="3.2" transform="rotate(-40 19 5)" fill="#FFF2C9" />
          </g>
        );
      case 'iron_pike':
        return (
          <g>
            <line x1="4" y1="20" x2="17" y2="7" stroke="#A8B5C9" strokeWidth="2.4" strokeLinecap="round" />
            <polygon points="21.5,2.5 18,11 13,6" fill="#7CE8FF" stroke="#FFFFFF" strokeWidth="1.1" />
            <path d="M9.5 11.5l3 3" stroke="#E5A93B" strokeWidth="2" strokeLinecap="round" />
          </g>
        );
      case 'elixir':
        return (
          <g>
            <rect x="9.5" y="2.5" width="5" height="3.5" rx="1" fill="#8C5E35" stroke="#F5C758" strokeWidth="0.9" />
            <circle cx="12" cy="14" r="7" fill="#5E2318" stroke="#FF914D" strokeWidth="1.6" />
            <path d="M12 9c2 2.5 3.5 4.2 3.5 6.2a3.5 3.5 0 0 1-7 0C8.5 13.2 10 11.5 12 9z" fill="#FFB347" stroke="#FFF7DE" strokeWidth="0.9" />
          </g>
        );
      default:
        return <circle cx="12" cy="12" r="7.5" fill={color} />;
    }
  };

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      {render()}
    </svg>
  );
};

interface BoonIconProps {
  id: string;
  tier?: 'silver' | 'gold' | 'prismatic';
  size?: number;
  className?: string;
}

/**
 * Handcrafted Oaken Tactical Boon & Blessing Seals.
 * Enclosed in an authentic carved wooden talisman with tier-specific ambient radiance
 * (Prismatic = Celestial Teal, Gold = Sun-Forged Amber, Silver = Weathered Moonstone).
 */
export const BoonIcon: React.FC<BoonIconProps> = ({
  id,
  tier = 'gold',
  size = 32,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const filterId = `boon_chisel_${uid}`;
  const medallionBg = `boon_bg_${uid}`;
  const medallionRim = `boon_rim_${uid}`;

  const tierColors = {
    prismatic: {
      accent: '#7CE8FF',
      glow: '#36C5F0',
      bgStart: '#1E3545',
      bgEnd: '#0D1822',
      rimStart: '#D8FAFF',
      rimEnd: '#1A536B',
    },
    gold: {
      accent: '#F5C758',
      glow: '#E5A93B',
      bgStart: '#3D2A18',
      bgEnd: '#181008',
      rimStart: '#FFF4D1',
      rimEnd: '#7A4815',
    },
    silver: {
      accent: '#D2D8E4',
      glow: '#9BA8C7',
      bgStart: '#2A2E38',
      bgEnd: '#12141A',
      rimStart: '#FFFFFF',
      rimEnd: '#4B5263',
    },
  }[tier];

  const renderBoonGlyph = () => {
    switch (id) {
      case 'blood_oath':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Ritual crimson oath seal with crossed daggers and blood drop */}
            <path d="M10 26L22 14l2 2-12 12-2-2z" fill="#D7DEE8" stroke="#FFFFFF" strokeWidth="0.8" />
            <path d="M22 26L10 14l-2 2 12 12 2-2z" fill="#C5CFDD" stroke="#FFFFFF" strokeWidth="0.8" />
            <path d="M16 8c2.5 3.5 4 6 4 9a4 4 0 1 1-8 0c0-3 1.5-5.5 4-9z" fill="#E04028" stroke="#FFA38F" strokeWidth="1" />
            <circle cx="16" cy="17" r="1.2" fill="#FFFFFF" />
          </g>
        );
      case 'arcana_well':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Swirling celestial spirit well with floating mana orbs */}
            <circle cx="16" cy="16" r="9" fill="none" stroke={tierColors.accent} strokeWidth="1.8" strokeDasharray="3.5 2" />
            <polygon points="16,9 18.5,13.5 23,16 18.5,18.5 16,23 13.5,18.5 9,16 13.5,13.5" fill={tierColors.accent} fillOpacity="0.45" stroke="#FFFFFF" strokeWidth="0.9" />
            <circle cx="16" cy="16" r="2.5" fill="#FFFFFF" />
          </g>
        );
      case 'iron_bastion':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Triple interlocking fortress shields with forged oak bolts */}
            <path d="M16 6l8 3.5v7c0 5-3.5 8-8 10-4.5-2-8-5-8-10V9.5L16 6z" fill="#24334A" stroke={tierColors.accent} strokeWidth="2" />
            <path d="M16 10v10M11 15h10" stroke="#FFF7DE" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="16" cy="15" r="2" fill={tierColors.accent} />
          </g>
        );
      case 'shadow_cloak':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Cloaked specter mantle dissolving into raven feathers */}
            <path d="M9 22c0-5 3.5-9 7-9s7 4 7 9c0 3-1.5 5.5-3.5 7h-7C10.5 27.5 9 25 9 22z" fill="#20152B" stroke={tierColors.accent} strokeWidth="1.8" />
            <ellipse cx="14" cy="18" rx="1.5" ry="0.9" fill="#58E5A5" />
            <ellipse cx="18" cy="18" rx="1.5" ry="0.9" fill="#58E5A5" />
            <path d="M11 25l-3 4M21 25l3 4" stroke={tierColors.accent} strokeWidth="1.6" strokeLinecap="round" />
          </g>
        );
      case 'vampiric_pact':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Crimson bat-wing crest embracing a bleeding ruby gem */}
            <path d="M6 14c4 2 7 1 10 5 3-4 6-3 10-5-2 6-6 10-10 11-4-1-8-5-10-11z" fill="#4A1820" stroke="#E04028" strokeWidth="1.6" />
            <polygon points="16,11 19,16 16,21 13,16" fill="#E04028" stroke="#FFF7DE" strokeWidth="1" />
            <circle cx="16" cy="16" r="1.5" fill="#FFFFFF" />
          </g>
        );
      case 'thunder_tempo':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Twin lightning bolts striking an enchanted war-drum */}
            <polygon points="18,6 10,16 16,16 14,26 24,14 18,14" fill={tierColors.accent} stroke="#FFFFFF" strokeWidth="1.2" strokeLinejoin="round" />
            <circle cx="16" cy="15" r="2.2" fill="#FFFBF0" />
          </g>
        );
      case 'synergy_heart':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Pulsing heart composed of interlocking colored puzzle runes */}
            <path d="M16 25s-8-4.8-8-10a4.3 4.3 0 0 1 7.5-2.8A4.3 4.3 0 0 1 23.5 15c0 5.2-7.5 10-7.5 10z" fill={tierColors.accent} fillOpacity="0.4" stroke={tierColors.accent} strokeWidth="1.8" />
            <path d="M16 12v6M13 15h6" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        );
      case 'immortal_fountain':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Sacred weeping willow fountain overflowing with holy waters */}
            <path d="M9 24h14v2a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2v-2z" fill="#1C3848" stroke={tierColors.accent} strokeWidth="1.6" />
            <path d="M16 9v13M12 14c0-3 4-5 4-5s4 2 4 5" stroke="#7CE8FF" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            <circle cx="16" cy="8" r="1.8" fill="#FFFBF0" />
          </g>
        );
      case 'titans_apotheosis':
        return (
          <g filter={`url(#${filterId})`}>
            {/* Giant's winged golden horned crown ascending into clouds */}
            <path d="M7 21l3-11 6 5 6-5 3 11H7z" fill={tierColors.accent} fillOpacity="0.5" stroke={tierColors.accent} strokeWidth="1.8" strokeLinejoin="round" />
            <circle cx="16" cy="13" r="2.5" fill="#FFFBF0" stroke="#FFFFFF" strokeWidth="1" />
          </g>
        );
      case 'crown_boon':
        return (
          <g filter={`url(#${filterId})`}>
            <path d="M7 22l2.5-10 6.5 4.5 6.5-4.5L25 22H7z" fill={tierColors.accent} fillOpacity="0.45" stroke={tierColors.accent} strokeWidth="1.7" strokeLinejoin="round" />
            <rect x="7" y="23" width="18" height="2.6" rx="1" fill={tierColors.accent} />
          </g>
        );
      case 'grand_legion':
        return (
          <g filter={`url(#${filterId})`}>
            <line x1="16" y1="7" x2="16" y2="25" stroke="#FFF4C4" strokeWidth="2" strokeLinecap="round" />
            <path d="M16 8h9v8l-4.5-2L16 16V8z" fill={tierColors.accent} fillOpacity="0.7" stroke="#FFF7DE" strokeWidth="1.2" />
            <path d="M7 19h5v4H7zM20 19h5v4h-5z" fill={tierColors.accent} fillOpacity="0.4" stroke={tierColors.accent} strokeWidth="1.2" />
          </g>
        );
      case 'golden_vault':
      case 'royal_treasury':
        return (
          <g filter={`url(#${filterId})`}>
            <circle cx="13" cy="17" r="5.5" fill="#B87616" stroke={tierColors.accent} strokeWidth="1.7" />
            <circle cx="19" cy="14" r="5.5" fill="#D99B29" stroke="#FFF4C4" strokeWidth="1.7" />
            <circle cx="19" cy="14" r="2" fill="#FFFBF0" />
          </g>
        );
      case 'free_refresh':
        return (
          <g filter={`url(#${filterId})`}>
            <path d="M23 14a7.5 7.5 0 1 0-1.5 7" fill="none" stroke={tierColors.accent} strokeWidth="2.1" strokeLinecap="round" />
            <polygon points="23.5,8 25,15 18.5,13.5" fill="#FFFBF0" />
          </g>
        );
      case 'forged_anvil':
      case 'golden_foundry':
        return (
          <g filter={`url(#${filterId})`}>
            <path d="M8 14h16l-2.5 4H10.5L8 14z" fill="#3B4252" stroke={tierColors.accent} strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M12 18h8l1.5 5h-11l1.5-5z" fill={tierColors.accent} fillOpacity="0.55" stroke="#FFF4C4" strokeWidth="1.2" />
            <path d="M16 7v4M13 8.5l2 2M19 8.5l-2 2" stroke="#FFF4C4" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        );
      case 'field_medic':
        return (
          <g filter={`url(#${filterId})`}>
            <circle cx="16" cy="16" r="8.5" fill="#1C3D32" stroke="#6CF2BA" strokeWidth="1.8" />
            <path d="M16 10.5v11M10.5 16h11" stroke="#FFFBF0" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        );
      case 'master_artifact':
      case 'relic_trove':
        return (
          <g filter={`url(#${filterId})`}>
            <polygon points="16,6 24,13 21,25 11,25 8,13" fill={tierColors.accent} fillOpacity="0.35" stroke={tierColors.accent} strokeWidth="1.8" strokeLinejoin="round" />
            <polygon points="16,10 20,15 16,21 12,15" fill="#FFFBF0" fillOpacity="0.85" />
          </g>
        );
      case 'expedited_xp':
      case 'tactician_scroll':
        return (
          <g filter={`url(#${filterId})`}>
            <rect x="9" y="8" width="14" height="16" rx="2" fill="#2A2016" stroke={tierColors.accent} strokeWidth="1.7" />
            <path d="M12.5 13h7M12.5 16.5h7M12.5 20h4.5" stroke="#FFF4C4" strokeWidth="1.5" strokeLinecap="round" />
          </g>
        );
      case 'endless_growth':
        return (
          <g filter={`url(#${filterId})`}>
            <path d="M16 25V12" stroke="#6CF2BA" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M16 18c-5 0-8-4-7-8.5 4.5 0 8 3 7 8.5zM16 15c5 0 8-4 7-8.5-4.5 0-8 3-7 8.5z" fill="#36D399" fillOpacity="0.7" stroke="#E8FFF5" strokeWidth="1.2" />
          </g>
        );
      case 'star_forger':
        return (
          <g filter={`url(#${filterId})`}>
            <polygon points="16,7 18.8,13 25,13.8 20.5,18.2 21.6,24.5 16,21.5 10.4,24.5 11.5,18.2 7,13.8 13.2,13" fill={tierColors.accent} stroke="#FFFBF0" strokeWidth="1.3" strokeLinejoin="round" />
          </g>
        );
      case 'sanctuary_vow':
        return (
          <g filter={`url(#${filterId})`}>
            <path d="M16 7l8 3.5v6.5c0 4.8-3.4 7.8-8 9.8-4.6-2-8-5-8-9.8v-6.5L16 7z" fill="#1C3D32" stroke="#6CF2BA" strokeWidth="1.8" />
            <path d="M16 12v9M11.5 16.5h9" stroke="#FFFBF0" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        );
      default:
        return (
          <g filter={`url(#${filterId})`}>
            {/* Tier-Specific Druidic Sun/Star Seal */}
            {tier === 'prismatic' ? (
              <polygon points="16,6 19,13 26,16 19,19 16,26 13,19 6,16 13,13" fill={tierColors.accent} stroke="#FFFFFF" strokeWidth="1.4" />
            ) : tier === 'gold' ? (
              <>
                <circle cx="16" cy="16" r="7.5" fill={tierColors.accent} fillOpacity="0.35" stroke={tierColors.accent} strokeWidth="1.8" />
                <polygon points="16,10 18,14.5 22.5,16 18,17.5 16,22 14,17.5 9.5,16 14,14.5" fill="#FFFBF0" />
              </>
            ) : (
              <>
                <circle cx="16" cy="16" r="7" fill={tierColors.accent} fillOpacity="0.25" stroke={tierColors.accent} strokeWidth="1.8" />
                <path d="M16 10v12M10 16h12" stroke="#FFFBF0" strokeWidth="1.8" strokeLinecap="round" />
              </>
            )}
          </g>
        );
    }
  };

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <filter id={filterId} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="1.2" stdDeviation="0.7" floodColor="#0A0604" floodOpacity="0.9" />
          <feDropShadow dx="0" dy="-0.5" stdDeviation="0.4" floodColor="#FFEBB0" floodOpacity="0.3" />
        </filter>
        <radialGradient id={medallionBg} cx="35%" cy="25%" r="75%">
          <stop offset="0%" stopColor={tierColors.bgStart} />
          <stop offset="100%" stopColor={tierColors.bgEnd} />
        </radialGradient>
        <linearGradient id={medallionRim} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={tierColors.rimStart} />
          <stop offset="45%" stopColor={tierColors.accent} />
          <stop offset="100%" stopColor={tierColors.rimEnd} />
        </linearGradient>
      </defs>

      {/* Carved Octagonal / Squircle Medallion Rim */}
      <rect
        x="1.8"
        y="1.8"
        width="28.4"
        height="28.4"
        rx="8"
        fill={`url(#${medallionBg})`}
        stroke={`url(#${medallionRim})`}
        strokeWidth="1.8"
      />
      {/* Concentric Runic Circle */}
      <circle
        cx="16"
        cy="16"
        r="11.5"
        fill="none"
        stroke={tierColors.accent}
        strokeWidth="0.8"
        strokeDasharray="2.8 1.8"
        opacity="0.6"
      />
      {/* 4 Corner Rivets */}
      <circle cx="5" cy="5" r="1.1" fill={tierColors.accent} />
      <circle cx="27" cy="5" r="1.1" fill={tierColors.accent} />
      <circle cx="5" cy="27" r="1.1" fill={tierColors.accent} />
      <circle cx="27" cy="27" r="1.1" fill={tierColors.accent} />

      {/* Carved Glyphs */}
      {renderBoonGlyph()}
    </svg>
  );
};
