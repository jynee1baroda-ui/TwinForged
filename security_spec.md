# Twinforge Arena Firestore Security Specification

## 1. Data Invariants
1. Every document lives under `/users/{userId}/...` where `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. Every document stores immutable `ownerId == request.auth.uid` and server-verified `createdAt == request.time`.
3. `saveVersion` must be monotonically non-decreasing (`incoming().saveVersion >= existing().saveVersion`) so an older device or stale tab can never silently overwrite newer progression.
4. Backups in `/users/{userId}/backups/{backupId}` are append-only (no client updates) so recovery points cannot be tampered with.
5. PII (`email`, `provider`) is isolated strictly in `/users/{userId}/private/account` and never placed on shared or public collections.
6. All list queries are path-scoped to `/users/{userId}` and check `resource.data.ownerId == request.auth.uid`.
7. Unknown/shadow keys are rejected via `hasAll` / `hasOnly` on create and `affectedKeys().hasOnly(...)` on update.

## 2. Adversarial Test Payloads
1. Cross-user profile read: Player B calls `get /users/playerA/profile/main` -> DENIED.
2. Cross-user save write: Player B calls `set /users/playerA/saves/slot_1` -> DENIED.
3. Unverified email spoof: User with `email_verified: false` calls `create /users/uid/profile/main` -> DENIED.
4. Owner ID spoofing: Player A creates `/users/playerA/saves/slot_1` with `ownerId: "playerB"` -> DENIED.
5. Shadow field injection: Player A adds `isAdmin: true` on `create /users/playerA/profile/main` -> DENIED.
6. Rollback overwrite attack: Player A updates `/users/playerA/saves/slot_1` with `saveVersion: 1` when existing is `saveVersion: 5` -> DENIED.
7. Client timestamp spoofing: Player A submits custom past `createdAt` instead of `request.time` -> DENIED.
8. Oversized ID poisoning: Player A creates `/users/playerA/saves/<200-char-invalid-id>` -> DENIED.
9. Invalid enum value: Player A sets `game: "hacked-game"` -> DENIED.
10. Unbounded array injection: Player A submits `discoveredUnits` with 200 items -> DENIED.
11. Backup tampering: Player A attempts `update /users/playerA/backups/b1` -> DENIED.
12. Root catch-all probe: Any user attempts `read/write /unknown/doc` -> DENIED.
