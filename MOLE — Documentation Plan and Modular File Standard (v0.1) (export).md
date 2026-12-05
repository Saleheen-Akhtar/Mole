# MOLE — Documentation Plan and Modular File Standard

Version 0.1 · Draft · 5 Dec 2026 · Owner: Sahil

## 1. Purpose

This document answers two questions: which documents MOLE still needs before and during the build, and how every file in the repo is kept small, single-purpose and accounted for.

## 2. Document registry

Status: Done = written, Drafted = created in this set, Required = still to write.

### 2.1 Foundation (done or drafted)

| ID | Document | Status | Notes |
| --- | --- | --- | --- |
| DOC-01 | Rulebook v1.1 | Done | Game rules; fix version label (file says v1) |
| DOC-02 | Prototype PRD v0 | Done | Product scope and metrics |
| DOC-03 | Requirements and Leak-Proof Architecture | Done | Stack, visibility matrix, RPC contract, R-IDs |
| DOC-04 | Documentation Plan and Modular File Standard | Drafted | This document |
| DOC-05 | Design System (Liquid Glass) | Drafted | Tokens, glass tiers, components |
| DOC-06 | 3D Map System | Drafted | MapLibre, terrain, players in motion |
| DOC-27 | Footprint Budget and Open-Source Toolchain | Drafted | Size budgets, substitutions, licences; takes precedence over DOC-03, 05, 06 on stack and size |

### 2.2 Required before any code (gate G0)

| ID | Document | Purpose | Depends on |
| --- | --- | --- | --- |
| DOC-07 | Visibility Matrix (standalone, plus visibility.yaml) | Machine-readable source for contracts and tests | DOC-03 |
| DOC-08 | RPC Contract | Every RPC: caller, inputs, per-role response, errors, rate limit | DOC-07 |
| DOC-09 | Data Model and Migration Plan | Tables, schemas, grants, retention, one file per table | DOC-07, DOC-08 |
| DOC-10 | Game State Machine | States, transitions, timers, pause maths, end conditions | DOC-01 |
| DOC-11 | Threat Model | Cheating, leaks, abuse, safety; mitigation per item | DOC-03 |
| DOC-12 | ADR set | One decision per file (first six listed in 4.3) | DOC-03, 05, 06 |
| DOC-13 | Screen Specs | One file per screen: purpose, data, states, copy keys, requirement IDs | DOC-05 |
| DOC-14 | Safety Plan | Venue rules, briefing, incident steps, SOS, pause | DOC-01 |
| DOC-15 | Privacy Notice and Consent Text | DPDP-aligned wording, retention, tile-host disclosure | DOC-03, 06 |

### 2.3 Required before the first playtest (gate G1)

| ID | Document | Purpose |
| --- | --- | --- |
| DOC-16 | Test Plan | GPS field protocol, leak harness, e2e, performance and battery tests |
| DOC-17 | Playtest Plan | Update the existing paper kit to match the app round |
| DOC-18 | Copy Deck | All in-app text by key, tone rules, role descriptions |
| DOC-19 | Event Log and Metrics Spec | Event names, fields, no-coordinate rule, CSV format |
| DOC-20 | Ops Runbook | Warm project, free-tier checks, incident and rollback steps |
| DOC-21 | Release Checklist | Per-build gate list including manual network inspection |

### 2.4 Later (v1 and beyond)

| ID | Document | Trigger |
| --- | --- | --- |
| DOC-22 | Mission System Spec | Missions, sectors, gates enter scope |
| DOC-23 | Brand Slots and Partnership Spec | First sponsor conversation |
| DOC-24 | Business Model and Go-to-Market | After a successful playtest |
| DOC-25 | Moderation and Abuse Policy | Any public lobby or user-made missions |
| DOC-26 | Accessibility Statement | Public launch |

### 2.5 Build order

DOC-07 to DOC-10 first, because contracts and migrations depend on them. DOC-11 and DOC-12 run in parallel. DOC-13 follows the design system. DOC-14 and DOC-15 must be approved before any person outside the team plays. Nothing in 2.3 blocks M0 to M3.

## 3. Document standard

### 3.1 One document, one purpose

- Maximum 400 lines per document. Split when it grows.
- Every document starts with front matter, then a one-paragraph purpose.
- Decisions live in ADRs, not buried in prose. Documents link to ADRs.

### 3.2 Front matter

```
---
id: DOC-08
title: RPC Contract
status: draft | review | approved | superseded
version: 0.1
owner: Sahil
depends_on: [DOC-07]
requirements: [R-TAG-1, R-TAG-2]
updated: 2026-12-05
---
```

### 3.3 Registry and traceability

- `docs/registry.md` lists every document with its ID, path, status and owner. A script fails CI if a document exists without a registry row or a row points to nothing.
- `docs/traceability.md` is generated: requirement ID, module, test file, status. CI fails if a P0 requirement has no module or no test.
- ADRs are numbered `docs/architecture/adr/0001-title.md` and never edited after approval; they are superseded by a new ADR.

## 4. Modular file standard

### 4.1 Size and responsibility limits

| File type | Limit | Rule |
| --- | --- | --- |
| TypeScript or TSX | 150 lines | One exported component, hook or function group per file |
| Function | 40 lines | Split or extract |
| React component JSX | 100 lines | Extract sub-components into the same feature folder |
| CSS module | 120 lines | One component per module |
| Token CSS | 80 lines | One category per file |
| SQL RPC | 120 lines | One RPC per file |
| SQL migration | 150 lines | One table or one concern per migration |
| Test | 200 lines | Mirrors one source file |
| Document | 400 lines | One purpose |
| Feature MODULE.md | 40 lines | See 4.4 |
| Built output | 40 KB first load, 300 KB map chunk (gzipped) | Enforced by size-limit in CI; see DOC-27 |

Limits are enforced by ESLint (`max-lines`, `max-lines-per-function`), Stylelint and one check-limits script for SQL, docs and sizes. Biome may replace ESLint for the same checks (DOC-27). A deliberate exception needs a comment with a reason and an ADR link.

### 4.2 Naming and imports

- Lowercase kebab-case for files and folders. Hooks start with `use-`. Contracts end with `.contract.ts`. Tests end with `.test.ts`. pgTAP files start with `rpc_` or `table_`.
- Each feature folder has an `index.ts` that exports its public API only. Importing from another feature's internals is a lint error.
- No default exports except route components. No file named `utils`, `helpers` or `common`; name the file for what it does.
- Every file that touches hidden data starts with a leak-class comment: `// leak-class: public | role-scoped | secret`. CI lists all files by class and fails if a `secret` file appears under `apps/web`.

### 4.3 First ten ADRs

| ADR | Decision |
| --- | --- |
| 0001 | Server decides; tables in an unexposed schema; RPC-only access |
| 0002 | Polling for per-player data; Broadcast only for public events |
| 0003 | MapLibre GL JS replaces Leaflet for a 3D map |
| 0004 | Glass quality tiers instead of one fixed glass effect |
| 0005 | Living players never see others' Ghost status |
| 0006 | Votes return tallies only |
| 0007 | One tick RPC every 3 s (2 s for Hunters); no Realtime channel in v0 |
| 0008 | Preact with the React-compat alias instead of React |
| 0009 | Self-hosted PMTiles extract is the primary basemap; OpenFreeMap is for development and fallback |
| 0010 | Dependency policy: allowed licences, size check, ADR over 5 KB gzipped |

### 4.4 MODULE.md for every feature folder

Each folder under `features/` has a short `MODULE.md`. It is what makes the module accountable.

```
# tag
purpose: Hunter tag overlay and attempt flow
owner: Sahil
requirements: R-TAG-1, R-TAG-2, R-TAG-3, R-TAG-5
rpc: can_tag, attempt_tag
leak-class: role-scoped (hunter only)
hidden-data-touched: none (boolean only)
simulated-in-dev: yes
tests: tag.test.ts, e2e/tag.spec.ts, supabase/tests/rpc_can_tag.test.sql
depends-on: ui/glass-button, lib/haptics, lib/rpc-client
```

### 4.5 Granular repository layout

This refines section 3 of DOC-03. Folders not shown are unchanged.

```
docs/
├─ registry.md  traceability.md
├─ product/        doc-01-rulebook.md  doc-02-prd.md  doc-03-requirements.md
├─ design/         doc-05-design-system.md  screens/  (one file per screen)
├─ map/            doc-06-3d-map-system.md
├─ architecture/   visibility.yaml  rpc-contract.md  data-model.md  state-machine.md
│  └─ adr/         0001-… to 0006-…
├─ safety/         safety-plan.md  privacy-notice.md  consent-text.md
└─ ops/            test-plan.md  runbook.md  release-checklist.md

apps/web/src/
├─ ui/
│  ├─ tokens/      color.css  type.css  space.css  radius.css  motion.css  z.css  glass.css
│  ├─ themes/      day.css  sunlight.css  night.css
│  └─ components/  glass-panel/  glass-button/  tag-button/  bottom-sheet/  hud-pill/  …
│                  (each: component.tsx, component.module.css, component.test.tsx, index.ts)
├─ features/
│  ├─ lobby/       create-game.tsx  join-game.tsx  lobby-list.tsx  MODULE.md  index.ts
│  ├─ role-reveal/ hold-to-reveal.tsx  role-card.tsx  MODULE.md
│  ├─ map/         see DOC-06 section 9
│  ├─ ping/        ping-countdown.tsx  use-ping-view.ts  MODULE.md
│  ├─ tag/         tag-overlay.tsx  use-can-tag.ts  use-attempt-tag.ts  tagged-screen.tsx
│  ├─ boundary/    boundary-banner.tsx  use-boundary-state.ts
│  ├─ mole-leak/   leak-button.tsx  leak-target-picker.tsx
│  ├─ meeting/     meeting-sheet.tsx  arrive-button.tsx  use-meeting-view.ts
│  ├─ vote/        vote-list.tsx  tally.tsx  reveal.tsx
│  ├─ safety/      safety-sheet.tsx  pause-button.tsx  im-out.tsx  sos-card.tsx
│  ├─ result/      result-screen.tsx  stats-table.tsx
│  └─ feedback/    feedback-form.tsx
└─ lib/            rpc-client.ts  rpc-parse.ts  geo-distance.ts  haptics.ts  wake-lock.ts
                   storage-guard.ts  quality-tier.ts

supabase/
├─ migrations/     0001-schemas.sql  0002-table-games.sql  0003-table-players.sql  …
├─ rpc/            create-game.sql  join-game.sql  can-tag.sql  attempt-tag.sql  …
├─ private/        haversine.sql  fuzz-point.sql  evaluate-game.sql  rate-limit.sql
└─ tests/          rpc_can_tag.test.sql  table_players_grants.test.sql  …
```

### 4.6 Definition of done for a file or PR

1. Within the size limits or an approved exception.
2. Has a test file, or is covered by a named test in MODULE.md.
3. Leak-class comment present where required.
4. Requirement IDs listed in MODULE.md.
5. Registry and traceability regenerate cleanly.
6. Lint, typecheck, leak harness and bundle scan are green.

## 5. Next actions

1. Approve this registry and the limits in 4.1.
2. Review the Design System (DOC-05) and 3D Map System (DOC-06).
3. Write DOC-07 to DOC-10 next. I can draft them from DOC-03.
