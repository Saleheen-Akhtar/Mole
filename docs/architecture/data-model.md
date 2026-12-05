---
id: DOC-09
title: Data Model and Migration Plan
status: draft
version: 0.1
owner: Sahil
depends_on: [DOC-07, DOC-08]
requirements: [R-MAP-3, R-MAP-8]
updated: 2026-12-05
---

Keep raw data in an unexposed database schema. Expose only approved RPCs. Each row belongs to a game and authorization checks match the authenticated member in that game.

| Migration order | Concern | Invariants |
| --- | --- | --- |
| 0001 | Private schemas, roles and default grants | Anonymous callers have no direct table privileges |
| 0002 | Games | Unique active join code, validated center/bounds/pins, transition revision and timestamps |
| 0003 | Memberships | Unique (game, auth identity). Role, status and consent stay private |
| 0004–0005 | Latest fixes and location log | Composite membership FK. Index per-player time. Stop on leave or ENDED and purge coordinates within 24 h |
| 0006–0008 | Ping windows, temporary reveals and tag attempts | Unique (game, window, subject), server expiry, cooldown and mutation idempotency |
| 0009–0010 | Meetings and votes | One active meeting per game and one vote per eligible member per meeting |
| 0011–0013 | Pauses, filtered events and feedback | Private and public fields stored separately. CSV has no coordinates |
| After tables | Policy helpers and exposed RPCs | Transactional state changes, fixed function search paths, grants per signature |

Tests prove no direct private reads, cross-game isolation, vote and tag idempotency, and retention. The GPS lab uses its own in-memory data and existing deletion behavior. Migration SQL and DOC-03 reconciliation are pending.
