# Twinforge Arena

**Twinforge Arena** is a tactical auto-battler collection featuring three playable arenas—**Crown Hex**, **Banner Clash**, and **Relic Blitz**—playable solo against AI archetypes, in boss/gauntlet runs, or in local 2-player versus mode.

## Arenas & Modes

### Crown Hex (`6×6` Tactical Grid Auto-Battler)
- **Modes:** Solo, Competitive Ladder (10-run tiers against 6 AI archetypes with Endless continuation), Boss Siege (12 escalating waves + endless scaling), and 2P local versus.
- **Full-Board Expansion:** Level up to **Lv.18** to deploy up to **18 champions** across your 3×6 half of the board, backed by a **10-slot bench**.
- **Deep Progression:**
  - **23 champions** across **11 unique traits** (including the **Mender** healing synergy).
  - **★5 Hero Ascension:** Auto-merge 3-of-a-kind copies or ascend directly with gold—owning a duplicate copy (bench or ★1) unlocks a **50% gold discount**, and the bottom **Ascend** button upgrades your best affordable board hero in one click.
  - **Gear & Tempering:** Combine **4 base components** into **10 forged artifacts**, collect **8 Mythic Vault Relics**, equip up to **8 items per champion**, and temper items up to **★5** (with live scaled stat tooltips).
  - **24 Boons:** Silver, Gold, and Prismatic boons (including **Mythic Foundry**, **Sanctuary Vow**, **Lifeblood Fountain**, and **Apex Apotheosis**) with hover/focus tooltip reminders directly in the sidebar.
  - **Long-Run Sustain:** Commander **+15 Max HP** Fortify upgrades, Sanctuary Shrines, round heal bonuses, and smoothed late-game AI scaling.
- **Shop & Readability QoL:**
  - Assisted shop rolling with **2-roll dry-streak pair/upgrade protection** and a soft owned-hero copy boost across all levels.
  - Clear shop badges (`★2!` instant merge, `Pair`, and `50%↑` duplicate ascension discount) plus **`▲`** ready-to-ascend indicators on board units.
  - Portal tooltips for **Items**, **Active Boons**, **Trait Synergies** (showing thresholds and owned matching champions), and **Unit Loadouts**.
  - Stash **Sort** (bag order / star / rarity tier) and **Fuse** filter for base component pairs.

### Banner Clash (`5-Slot` Single-Lane Squad Brawler)
- Streamlined single-lane auto-battler: place your strongest hero in the Lead slot, feed stat-boosting provisions, and clash across the bridge.
- Playable in **Standard Run**, **Gauntlet**, and **2P** modes.

### Relic Blitz (`5-Wave` Fast Gear-Draft Skirmish)
- Short, crafting-focused 5-wave mode where you draft free item drops every wave, combine weapons on your Anvil, and take down the final boss.

## Workshop, Lab & Tools
- **Build Workshop:** Free-cost sandbox supporting up to 18 heroes (★1–★5), up to 8 forged artifacts or Vault Relics per hero (tempered ★1–★5), combat boon toggles, blueprint saving/comparison, and multi-trial AI archetype simulation.
- **Formation Lab:** Benchmark your current board, built-in presets (Shield Wall, Split Flanks, Corner Bastion, Aggressive Wedge), and saved formations against any AI archetype across early, mid, and Tier 2/3 rounds.
- **Codex & Quick Play Guide:** Reference for champions, traits, recipes, Vault Relics, and game mechanics.
- **Balance Diagnostics:** Built-in telemetry verifying stat/tooltip parity, shop odds & pity, recipe integrity, XP & AI budget scaling across Rounds 1–25, and headless combat simulations against all 6 AI archetypes.

## Tech Stack
- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS 4, `lucide-react`
- **Server:** Express + `tsx` (serves Vite middleware in development and `dist/server.js` in production)
- **Persistence:** Local browser storage (`localStorage`) and Firebase configuration (`firebase-applet-config.json`, `firestore.rules`)

## Getting Started

### Prerequisites
- Node.js 20+ (or compatible runtime) and `npm`

### Install & Run
```bash
npm install
npm run dev
```
The development server runs on **port 3000**.

### Available Scripts
| Script | Description |
| :--- | :--- |
| `npm run dev` | Starts the Express + Vite dev server (`tsx server.ts`) |
| `npm run build` | Builds the frontend (`vite build`) and bundles `server.ts` to `dist/server.js` |
| `npm start` | Runs the production server (`NODE_ENV=production node dist/server.js`) |
| `npm run preview` | Previews the Vite production build |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |
| `npm run clean` | Removes `dist` and `server.js` |

## Crown Hex Keyboard Shortcuts
| Key | Action |
| :--- | :--- |
| `D` | Reroll shop |
| `F` | Buy Commander XP |
| `L` | Lock / unlock shop |
| `1`–`5` | Recruit hero from shop slot |

*(Additional keybinds and accessibility options such as hover delays and simplified HUD can be configured in the in-game Settings.)*

## Project Structure
```text
├── server.ts                  # Express entry point (dev Vite middleware + prod static server)
├── metadata.json              # App metadata
├── firebase-*.json / .rules   # Firebase blueprint, config, and Firestore rules
└── src/
    ├── App.tsx                # Root shell & navigation
    ├── context/               # Player profile, preferences & progression state
    ├── games/
    │   ├── crownHex/          # Core data, types, combat engine & main arena UI
    │   ├── bannerClash/       # Banner Clash arena
    │   └── relicBlitz/        # Relic Blitz 5-wave skirmish
    ├── components/            # Shared tooltips, Workshop, Formation Lab, Codex, Guide & Lobby UI
    └── lib/                   # AI archetypes, balance diagnostics, audio, storage & QoL helpers
```
