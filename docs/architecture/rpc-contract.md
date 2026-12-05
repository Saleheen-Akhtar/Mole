---
id: DOC-08
title: RPC Contract
status: draft
version: 0.1
owner: Sahil
depends_on: [DOC-07]
requirements: [R-MAP-3, R-MAP-6, R-MAP-8]
updated: 2026-12-05
---

Define the full-game wire contract before writing migrations. Protected RPCs require a valid anonymous session and membership. The server resolves role from membership and validates phase, time and arguments. See [visibility](visibility-matrix.md).

| RPC | Caller, input | Response |
| --- | --- | --- |
| create_game, join_game | Consenting player. Settings or code and nickname | Game identifier, code if authorized, own membership |
| set_ready, start_game | Member or host respectively, game ID | Acknowledgement and new revision |
| tick | Member, game ID | Server time and revision, phase and deadlines, own state and authorized map view, allowed action flags, sanitized public events since cursor |
| update_location | Consenting member, game ID, coordinate, accuracy, timestamp | Acknowledgement, with invalid/stale fixes rejected |
| attempt_tag | Hunter, game ID, request ID | Result and cooldown. No target ID or distance |
| call_meeting, arrive_meeting | Eligible living Runner-side member | Acknowledgement and phase/timer change |
| cast_vote | Arrived eligible voter, nullable target, request ID | Acknowledgement. Closed outcome serves through tick |
| use_leak, escape | Eligible Mole or Runner-side member respectively | Acknowledgement and only the caller’s own outcome |
| safety_pause, resume, leave_game | Members may pause or leave. Host resumes | Acknowledgement and revision |
| submit_feedback | Member, game ID and answers | Acknowledgement |

`tick` is the proposed v0 polling entry point from DOC-04, every 2 s for active Hunters and every 3 s for other active players. The existing lab keeps its tested endpoints. Location cadence is every 5 s moving and 10 s stationary, with server enforcement of fresh and accurate fixes for TAG. Sensitive responses use no-store.

Use typed errors for invalid input, unauthorized, unavailable, wrong phase, stale fix, conflict and rate limited. Suppress role- or player-specific details on unauthorized requests. Use idempotency keys for repeated mutations. Final rates, vote confirmation semantics, and host-transfer policy remain review decisions.
