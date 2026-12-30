# Security Summary

- **Materials Validation Bypass (`/api/validate-forge`)**: Replaced permissive `Number(...)` parsing (which allowed `NaN`, non-integers, and out-of-range inputs to bypass `< 1` checks) with strict non-negative safe-integer validation (`0..999`).
- **Room Token Authorization & Squad Payload Verification (`/api/rooms/*`)**: Issued per-room host/guest tokens on room creation and joining (kept private from public GET snapshots), enforced constant-time token checks before overwriting room squads, added deep schema validation for decoded `CH1` and `BC1` squad payloads, and bounded the PvP matchmaking queue.
- **Production Static Directory & Sensitive File Protection (`server.ts`)**: Fixed production static directory resolution so it never falls back to the repository root when `index.html` is present, explicitly blocked dotfiles, TypeScript sources, server bundles, lockfiles, and configuration files from static/catch-all routes, while allowlisting `/src/assets/*` media assets and `/manifest.json`.
- **Live 2v2 WebSocket Session & State Hardening (`server/coopWs.ts`)**: Prevented active seat takeover via `room:restore` when another session holds the seat, restricted `board:sync` to `prep`/`lobby`, capped per-round gold gifting to 15g, added minimum combat duration & survivor-count clamping on `combat:report`, and closed connections exceeding extreme flooding thresholds.
- **Firestore Community & Room Rules Hardening (`firestore.rules`)**: Disabled deletion of `sharedBuilds/{buildId}/votes/{userId}` documents to close repeatable vote-delete-revote farming, and prevented seated Co-op guests from reassigning `guestId`.
- **Client Economy Exploits**: Added a 2g restock fee on Banner Clash Mythic Relic crate cancellation (`Cancel (+4g)`) to prevent free infinite rerolling, and replaced slot-index-sensitive Relic Blitz transmutation math with a run-scoped monotonic counter to prevent Undo slot-order gaming.

## PoC Verification

1. **Forge Validation (`POST /api/validate-forge`)**: Verified malformed material payloads (e.g., `"blade": "abc"`, floats, or negative counts) are rejected with HTTP 400 (`Material quantities must be non-negative whole integers.`), while valid `{ "blade": 1, "rod": 1 }` succeeds with HTTP 200.
2. **Firestore Security Rules (`npx eslint firestore.rules` + Rules Deploy)**: Verified zero ESLint rule warnings/errors after disabling vote deletion and restricting seated guest `guestId` mutations, and deployed the updated ruleset.
3. **Simulation & Regression Suite (`npm run test`)**: Verified Boss Siege Waves 1–20 champion lookups and `initCombat`, Dawn Paladin Lv.1 Garlic Ward / Lv.2+ Iron Melon scaling, Banner Clash before-attack faint cleanup, Crown Hex combat determinism, and progression/rules cap assertions all pass.
