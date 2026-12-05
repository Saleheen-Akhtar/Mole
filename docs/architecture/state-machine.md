---
id: DOC-10
title: Round State Machine
status: draft
version: 0.1
owner: Sahil
depends_on: [DOC-01, DOC-02]
requirements: [R-MAP-7, R-MAP-10]
updated: 2026-12-05
---

Use a server clock and serialize transitions within a round. Read and action RPCs evaluate deadlines before calculating allowed actions. This lab still runs timed tag trials.

| State | Transition | Time and restrictions |
| --- | --- | --- |
| LOBBY | Host starts with valid setup, consent and players | Randomized roles assigned once |
| BRIEFING | All ready or 60 s expires | Private role reveal. Round clock starts on entry to GRACE |
| GRACE | Configured grace ends | Runners can move. No TAG or pings |
| ACTIVE | A legal meeting starts, an end condition applies, or safety pause | TAG, pings and role actions are server-gated |
| MEETING | Gather, discussion, vote, resolve, then ACTIVE | Gather up to 5 min, discuss 2 min, vote 60 s. Round clock continues. TAG and pings suspended |
| PAUSED | Host resumes saved phase | Store pause start. Shift active phase and meeting deadlines by actual pause duration |
| ENDED | Terminal | Stop location, reveal authorized results, feedback and recap |

- Server checks Shadow timeout and rounded-up half of starting real Runners caught, all living Runner-side players at Exit and two real Runners alive on Escape, and no contest if Hunters all leave.
- On equal time, use server receipt order and phase/deadline checks. Propose processing expired clocks before an Escape received at or after the deadline.
- Review the grace clock anchor and vote threshold against DOC-03. Any change needs matching fixtures for pause, the deadline edge, vote, and reconnect.
