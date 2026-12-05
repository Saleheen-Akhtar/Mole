---
id: DOC-07
title: Visibility Matrix
status: draft
version: 0.1
owner: Sahil
depends_on: [DOC-03]
requirements: [R-MAP-3, R-MAP-6, R-MAP-8]
updated: 2026-12-05
---

Define which facts each authenticated device may receive. [visibility.yaml](visibility.yaml) describes the proposed allowlist. This draft follows the PRD and DOC-04 through DOC-06. Reconcile it with DOC-03 when that export is available.

| Viewer | Own fix | Other exact fixes during active play | Approximate pings | Private state |
| --- | --- | --- | --- | --- |
| Runner | Yes | Visible living Runner-side peers | None | Own role and actions |
| Mole | Yes | Same as Runner | None | Own role, Leak and ping countdown |
| Hunter | Yes | Visible Hunter peers | Runner-side circles | Own role, cooldown and tag eligibility |
| Ghost | Yes | Visible living Runner-side peers | Hunter circles | Own role and Ghost state |
| Referee | Yes | All consenting active participants | Optional | Referee-only roster and incident controls |

- Treat the Mole as Runner in every peer-facing nickname and marker. Hunters and other Runners never receive private Mole fields.
- A missing peer fix can mean lost signal or an unavailable marker. Return no per-player Ghost status or catch identity to living players.
- Leak and boundary exceptions are separate records scoped to recipient roles, with server timestamps and expiry. Never encode them as ordinary exact fixes. Remove expired items from sources and motion buffers.
- Before ENDED, players receive no individual ballots. Ejection discloses public outcome and Mole/non-Mole only. ENDED may reveal roles and aggregate stats. Coordinates and tracks remain excluded.
- The two-phone GPS lab deliberately uses a narrower contract. Each device renders its own browser fix. The API returns the other device's signal quality and permitted tag state.
- Enforce this at serialization. Test payloads, map sources, accessibility text and storage with canary coordinates and role fields.
