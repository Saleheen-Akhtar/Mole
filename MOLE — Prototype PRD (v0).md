# MOLE — Prototype PRD (v0)

Product requirements for the first playable prototype of MOLE, based on Rulebook v1.1. Goal: prove the game works on real phones with real GPS, at zero cost.

## 1. Goal and success criteria

The prototype answers four questions, in this order:

1. Does phone GPS make tagging feel fair at a 10 m trigger?
2. Does hidden information (roles, fuzzed pings, the Mole) work without leaks?
3. Is a round with a secret Mole and a vote fun for 6–8 friends?
4. Do players want a second round?

| Metric | Target |
| --- | --- |
| TAG button appears within 3 s of two players entering 10 m (both fixes good) | 90% of trials |
| TAG button shown when players are really more than 15 m apart | under 5% of trials |
| Location update visible on other devices | under 5 s (95th percentile) |
| Exact coordinates of hidden players in network traffic | none |
| Battery use over a 40-minute round | under 20% on a mid-range Android |
| Players who want to play again | 7 of 8 |

## 2. Scope

**In scope (v0):**

- Roles: Runner, Hunter, Mole (Leak power only)
- Lobby by code, no accounts
- One circular play area, one meeting point, one exit point, all set by the host
- Live map with role-based visibility
- Fuzzed hunter pings every 90 s
- Digital TAG button with vibration
- Boundary warning and penalty, Ghost state
- Meeting, discussion, vote, reveal
- Runner win by Exit, Shadow win by time or tags
- Safety pause, I'm Out, consent screen
- Event log and feedback form

**Out of scope (v0):** missions and QR codes (the host runs optional missions by voice), sectors and gates, power-ups, Medic, Spy, Decoy, events, brand slots, Quest Mode, points and leaderboards, accounts, chat, native apps, anti-cheat for fake GPS, payments.

| Rulebook v1.1 | Prototype v0 |
| --- | --- |
| Three chained sectors with gates | One circle. Runners win by reaching the Exit point together |
| Missions, 2 of 3 per gate | Skipped |
| Mole powers: Leak, Fake Clear, Block | Leak only |
| Medic, Spy | Not included |
| Events (Blackout, Mystery Drop) | Skipped |
| Points | No points. Win or lose plus a stats recap |

## 3. Roles and what each sees

| Role | Count | Sees on the map | Actions |
| --- | --- | --- | --- |
| Runner | 3–5 | Self and other runners (exact). Not hunters | Move, call meeting, vote, Escape |
| Mole | 1 | Same as Runner, plus the ping countdown | Same as Runner, plus Leak once |
| Hunter | 1–2 | Self and other hunters (exact). Runners only as ping circles | Tag, move |
| Ghost | any | Runners (exact). Hunters as ping circles | Spectate |
| Referee (optional host mode) | 0–1 | Everyone, exact | Pause, end, debug |

Role split follows the rulebook: 5 players = 1 Hunter, 1 Mole, 3 Runners; 6 = 1, 1, 4; 7 = 2, 1, 4; 8 = 2, 1, 5. Test mode allows 3–4 players (1 Hunter, rest Runners, Mole only from 4).

## 4. Platform and stack (free tiers)

| Layer | Choice | Note |
| --- | --- | --- |
| Client | React + Vite + TypeScript, installable PWA | No app store |
| Map | MapLibre GL JS + OpenFreeMap vector tiles for the lab spike | See [DOC-06](<MOLE — 3D Map System (v0.1) (export).md>) for the 3D map and [DOC-05](<MOLE — Design System, Liquid Glass (v0.1) (export).md>) for its controls. Review basemap deployment against DOC-27 when available. |
| Location | Geolocation API, watchPosition, high accuracy |  |
| Haptics | Vibration API | Works on Android Chrome. iOS Safari has none: use sound and screen flash |
| Keep awake | Screen Wake Lock API where supported |  |
| Backend | Supabase: Postgres, anonymous auth, Realtime, Edge Functions | Check current free-tier limits |
| Hosting | Cloudflare Pages or Vercel | Check free-tier terms for commercial use |
| Geo math | Haversine in SQL (PostGIS optional) |  |

Known limits:

- A PWA does not track location when the screen is locked or the app is in the background. Players keep the app open. The app warns when no location update has arrived for 15 s.
- Use Android Chrome for the first playtest. iOS is secondary.
- Free Supabase projects pause after inactivity. Open the project the day before a test.

## 5. Architecture principle: the server decides

Clients never receive data they should not see.

1. Row level security (RLS) is on for every table with no public select. A client writes only its own location.
2. Every read of other players' data goes through a SQL function (RPC, security definer) that checks the caller's role and the game phase, and returns only what that role may see.
3. Hunters never get a runner's exact coordinates. They get fuzzed ping circles. The TAG range check runs on the server and returns only yes or no.
4. Game phase is derived from server timestamps. No background timers are needed (Section 9).
5. Realtime carries only non-sensitive events (phase change, meeting called, a runner was caught with no name). Everything per player is fetched by RPC.

## 6. Game states

| State | Starts when | Ends when | Notes |
| --- | --- | --- | --- |
| LOBBY | Host creates game | Host starts | Join, nickname, consent |
| BRIEFING | Start pressed | 60 s or all ready | Roles revealed privately, hold to reveal |
| GRACE | Briefing ends | 3:00 after start | Hunters held back. No pings |
| ACTIVE | Grace ends | End condition, or meeting | Pings every 90 s. Tagging on |
| MEETING | A living runner calls it | Vote applied | Hunters frozen, pings paused, clock keeps running |
| PAUSED | Any player taps Safety Pause | Host resumes | Clock stops. All actions blocked |
| ENDED | Win or loss | none | Reveal roles, stats, feedback |

ACTIVE and MEETING switch back and forth. PAUSED can interrupt any live state. Round length is 35 min and grace is 3 min by default; the host can change both for testing (round 10–45 min, grace 0–5 min).

## 7. Screens

| # | Screen | For | Content | Actions |
| --- | --- | --- | --- | --- |
| 1 | Welcome and consent | All | Game name, 18+ tick, safety summary, location explainer | Agree |
| 2 | Join or create | All | Name, join code | Create, Join |
| 3 | Lobby | All | Code, player list, ready state | Ready. Host: Start |
| 4 | Host setup | Host | Map: play circle (center, radius), meeting point, exit point, durations, SOS phone number, test and referee toggles | Save |
| 5 | Role reveal | All | Hold-to-reveal card, short role guide | Ready |
| 6 | Map (main) | Players | Map, timer, role badge, boundary status, ping countdown (Hunters, Mole) | Meeting, Safety, Leak (Mole), Escape (Runners at Exit) |
| 7 | TAG overlay | Hunters | Large TAG button with 5 s ring | Tap TAG |
| 8 | Tagged | Runner | TAGGED, now a Ghost | OK |
| 9 | Meeting | Living players | Route to meeting point, I'm here, arrivals, then discussion timer | I'm here |
| 10 | Vote | Living runners | Player list and Skip | Vote |
| 11 | Reveal | All | Mole or Not the Mole | Continue |
| 12 | Safety sheet | All | Pause, I'm Out, SOS number, rules | Pause, Leave |
| 13 | Result | All | Winner, roles, round stats | Feedback, New round |
| 14 | Feedback | All | 6 questions | Submit |
| 15 | Referee view | Host | All exact locations, roles, event log | Pause, End |

## 8. Functional requirements

P0 = must have for v0. P1 = should have.

### 8.1 Lobby and setup

- FR-1 (P0) Host creates a lobby. App shows a 4-letter code and a share link.
- FR-2 (P0) Players join by code or link, enter a nickname (max 16 characters), sign in anonymously.
- FR-3 (P0) Joining requires the 18+ and safety consent tick.
- FR-4 (P0) Host sets play circle (center, radius 100–500 m), meeting point and exit point inside it, round length, grace time and an SOS phone number.
- FR-5 (P0) Host can start when the player count is valid (5–8, or 3–8 in test mode).
- FR-6 (P1) A player who closes or refreshes the app rejoins the same game and role.
- FR-7 (P1) Referee mode: the host does not play and sees everything.

### 8.2 Roles

- FR-8 (P0) The server assigns roles at start, randomly, using the split in Section 3.
- FR-9 (P0) A role is sent only to its owner.
- FR-10 (P0) Role reveal is hold-to-reveal so nearby screens do not expose it.

### 8.3 Location

- FR-11 (P0) Each client sends its position every 5 s (10 s when standing still): latitude, longitude, accuracy, timestamp.
- FR-12 (P0) The app warns when accuracy is worse than 20 m or no fix arrives for 15 s.
- FR-13 (P0) The server keeps the latest location per player and an append-only log for the round.
- FR-14 (P1) The client ignores jumps faster than 12 m/s, and requires 2 consecutive fixes before accepting a jump over 30 m.

### 8.4 Map visibility

- FR-15 (P0) The matrix in Section 3 is enforced on the server.
- FR-16 (P0) A ping circle has radius 50 m. Its center is the runner's position at the start of the ping window plus a random offset of 0–30 m, so the true position is inside the circle but not at its center.
- FR-17 (P0) Ping interval is 90 s. After an innocent player is ejected it becomes 60 s for the rest of the round.
- FR-18 (P0) Ghosts see Hunters as ping circles on the same schedule, never exact positions.

### 8.5 Boundary

- FR-19 (P0) The play circle is drawn on the map. A warning (banner and 2 short vibrations) appears 30 m before the edge.
- FR-20 (P0) Outside the edge plus a 20 m buffer for 3 consecutive fixes starts a 10 s return countdown.
- FR-21 (P0) If not back in time, the player's exact position is shown to the other side for 30 s. Max one penalty per 2 minutes. No ejection.

### 8.6 Tag

- FR-22 (P0) During ACTIVE, hunters call can\_tag every 2 s. When the server says in range, the app shows the TAG overlay and vibrates once.
- FR-23 (P0) The server says in range only when all of these hold: a living runner is within 10 m; both fixes are under 10 s old; both accuracies are 10 m or better; the runner is not inside the meeting point safe radius (20 m); the phase is ACTIVE; the hunter is not in cooldown.
- FR-24 (P0) Tapping TAG within 5 s calls attempt\_tag. The server re-checks every condition, picks the nearest eligible runner, and turns that runner into a Ghost.
- FR-25 (P0) The tagged runner's phone shows TAGGED and vibrates. Everyone else is told a runner was caught, with no name.
- FR-26 (P0) The hunter's TAG is locked for 20 s after each tap, hit or miss.
- FR-27 (P0) Runners and the Mole feel a soft pulse when a hunter is within 25 m (yes or no from the server, checked every 3 s).
- FR-28 (P1) If poor accuracy blocks a tag, both players see a weak GPS notice.

### 8.7 Mole

- FR-29 (P0) The Mole has a Leak button, one use, not before 5:00 and not during a meeting.
- FR-30 (P0) Leak: the Mole picks a runner. Hunters see that runner's exact position for 15 s. The runner is not notified.
- FR-31 (P0) A tagged or ejected Mole loses Leak.

### 8.8 Meetings and votes

- FR-32 (P0) Any living runner, including the Mole, can call a meeting. Once each, max 2 per round.
- FR-33 (P0) MEETING: every player gets a notification and a route to the meeting point. Hunters are frozen: no tagging, no pings, and they do not travel.
- FR-34 (P0) Gather window is 5 min or until all living runners press I'm here (server checks within 25 m of the meeting point).
- FR-35 (P0) Discussion 2 min, then vote 60 s. Only living runners who arrived can vote. Options: eject a player, or skip.
- FR-36 (P0) Majority ejects. A tie skips. The ejected player becomes a Ghost. Everyone sees only Mole or Not the Mole.
- FR-37 (P0) Mole ejected: Leak ends. Innocent ejected: ping interval drops to 60 s.
- FR-38 (P0) The round clock keeps running during meetings.

### 8.9 Win conditions

- FR-39 (P0) Runners win when all living runners (Mole included) are within 25 m of the Exit point, at least one presses Escape, and at least 2 real runners (not the Mole) are alive.
- FR-40 (P0) Shadow team wins when time runs out, or when half or more of the real runners (rounded up) are Ghosts.
- FR-41 (P0) The server checks end conditions on every action and every state read.

### 8.10 Safety

- FR-42 (P0) Safety Pause: any player can pause. The clock stops and all game actions are blocked until the host resumes.
- FR-43 (P0) I'm Out: a player can leave with no penalty. The game continues. If no hunters remain, the game ends as no contest.
- FR-44 (P0) The SOS button shows the host's phone number and a reminder of the local emergency number.
- FR-45 (P0) The consent screen states who sees what, when sharing stops, and when data is deleted.
- FR-46 (P0) Location sharing stops at ENDED. Location logs are deleted 24 h after the game.
- FR-47 (P1) Host can end the game at any time.

### 8.11 Logging and feedback

- FR-48 (P0) The server logs every action with a timestamp, including each tag attempt with distance, both accuracies and fix ages.
- FR-49 (P0) The result screen shows stats: tags, meetings, votes, Mole identity, distance walked.
- FR-50 (P1) A 6-question feedback form is stored per game.
- FR-51 (P1) Host can export the event log as CSV for tuning.

## 9. Server logic

**Phase from time.** The games table stores started\_at, grace\_seconds, round\_seconds, paused\_at and paused\_total\_seconds. Elapsed = now − started\_at − paused time. Below grace\_seconds the phase is GRACE. At round\_seconds the game ends by timeout. Meetings are stored explicitly. Every RPC first calls evaluate\_game, which finalizes the game if an end condition holds, using an update that only succeeds while status is active so it cannot finalize twice. No cron job is needed.

**Pings.** Window n = floor((elapsed − grace) / interval). On the first hunter read in window n the server creates one ping per living runner: the latest logged location at or before the window start, plus a seeded random offset (hash of game id, player id and n) of 0–30 m. Pings are readable only through the hunter view function.

**Distance.** Haversine on latitude and longitude. Use the latest fix only, and only if it is under 10 s old.

**Tag fairness.** If several runners are in range the server tags the nearest. Each tag event stores distance, both accuracies and fix ages for tuning.

**RPC list**

| RPC | Caller | Purpose | Returns |
| --- | --- | --- | --- |
| create\_game(settings) | Host | Create lobby | Game id, code |
| join\_game(code, name) | Anyone | Join | Player id |
| set\_ready(game) | Player | Mark ready | OK |
| start\_game(game) | Host | Assign roles, start briefing | OK |
| get\_my\_state(game) | Player | Phase, role, timers, flags | JSON |
| update\_location(game, lat, lng, accuracy, ts) | Player | Save position | OK |
| get\_map\_view(game) | Player | Positions allowed for the role | JSON |
| can\_tag(game) | Hunter | Is a runner in range | Boolean |
| attempt\_tag(game) | Hunter | Tag nearest eligible runner | Result |
| proximity\_alert(game) | Runner, Mole | Hunter within 25 m | Boolean |
| use\_leak(game, target) | Mole | Expose a runner for 15 s | OK |
| call\_meeting(game) | Runner | Start a meeting | OK |
| arrive\_meeting(game) | Player | Confirm arrival | OK |
| cast\_vote(game, target) | Runner | Vote or skip | OK |
| escape(game) | Runner | Try to win at the Exit | Result |
| safety\_pause(game), resume(game) | Player, Host | Pause control | OK |
| leave\_game(game) | Player | I'm Out | OK |
| submit\_feedback(game, answers) | Player | Save feedback | OK |

## 10. Data model

Every table has RLS on with no public select.

| Table | Key fields |
| --- | --- |
| games | id, code, host\_id, status, settings (json: center, radius, meeting point, exit point, durations, test mode, referee mode, SOS number), started\_at, paused\_at, paused\_total\_seconds, ended\_at, winner, ping\_interval\_seconds |
| players | id (auth uid), game\_id, nickname, role, status (alive, ghost, left), ready, consent\_at, joined\_at |
| locations | player\_id, game\_id, lat, lng, accuracy, updated\_at (latest only) |
| location\_log | id, game\_id, player\_id, lat, lng, accuracy, recorded\_at |
| pings | id, game\_id, window\_no, runner\_id, fuzz\_lat, fuzz\_lng, radius\_m, created\_at |
| leaks | id, game\_id, runner\_id, expires\_at |
| tags | id, game\_id, hunter\_id, runner\_id, distance\_m, hunter\_accuracy, runner\_accuracy, created\_at |
| meetings | id, game\_id, called\_by, phase, started\_at, arrived (list), discussion\_ends\_at, vote\_ends\_at |
| votes | meeting\_id, voter\_id, target\_id (empty = skip) |
| penalties | id, game\_id, player\_id, kind, created\_at |
| events | id, game\_id, type, payload (json), created\_at |
| feedback | game\_id, player\_id, answers (json) |

## 11. Realtime and polling

- Subscribe to a game channel for non-sensitive events: game\_started, phase\_changed, meeting\_called, vote\_closed, runner\_caught (no name), paused, resumed, game\_ended.
- Per-player data is pulled by RPC: get\_my\_state and get\_map\_view every 3 s (5 s in meetings), can\_tag every 2 s for hunters during ACTIVE, proximity\_alert every 3 s for runners.
- Polling is used instead of database change subscriptions so hidden data cannot leak through a subscription.
- Expected load for 8 players is roughly 3–4 requests per second in total. Verify against current free-tier limits.

## 12. Location, map and feedback behavior

- watchPosition with high accuracy on and no cached positions.
- Show the player's accuracy ring on the map. Map auto-centers on the player, with free pan and a recenter button. Use a high-contrast style readable in sunlight.
- Request a wake lock at game start. Show a banner if it fails.
- Haptics: TAG overlay 200 ms, TAGGED 600 ms, boundary warning 2 short pulses, hunter-near pulse 100 ms at most every 5 s.
- iOS fallback: sound and screen flash. A mute option is in settings.

## 13. Safety, privacy and legal

- 18+ only. Consent tick at join.
- Safety briefing before the first game: public places only, walk and do not run, stay off roads and private property, eyes up, daytime only.
- Location is used only inside the game, shown only as the visibility rules allow, and deleted 24 h after the game.
- No accounts, emails or phone numbers are collected, except the host's SOS number typed into the game and deleted with it.
- India's DPDP Act 2023 covers location data. Prepare a privacy notice and consent text before any public test. This is not legal advice. Get a review before public launch.
- Playtests: a safe public place, with permission from the venue.

## 14. Non-functional requirements

- Android Chrome is primary. iOS Safari is secondary, without haptics.
- Cold load under 3 s on 4G. The app shell is cached for quick reconnects.
- Brief network loss: queue locations for 20 s and show an offline banner.
- RPC response under 500 ms (95th percentile).
- Dev mode with simulated GPS for desktop testing.

## 15. Test plan

1. **GPS baseline:** 3 phones stand still for 10 min. Record accuracy and drift.
2. **Tag range:** two phones at 5, 10, 15 and 20 m, 10 trials each. Record whether and how fast the button appears.
3. **Visibility:** log in as a hunter, inspect network responses, confirm no exact runner coordinates and no role fields for others.
4. **Reconnect:** close and reopen the app mid-round.
5. **Boundary:** walk across the edge and check warning, countdown, penalty.
6. **Meeting:** 4 phones through call, gather, discuss, vote, reveal.
7. **Full round:** 6–8 friends, 35 minutes. Collect the event log and feedback form.

Pass thresholds are the metrics in Section 1.

## 16. Build plan

| Step | Work | Output | Estimate |
| --- | --- | --- | --- |
| 1 | Supabase project, auth, tables, RLS, RPC skeleton, React PWA shell | Create and join lobby | 1–2 days |
| 2 | Location send, map with own dot, live two-phone view (referee first) | Live locations | 1–2 days |
| 3 | Roles, role reveal, visibility RPC, fuzzed pings | Role-based map | 2 days |
| 4 | can\_tag, TAG overlay, vibration, Ghost | Tagging works | 1–2 days |
| 5 | Boundary, timer, phases, pause, I'm Out | Round lifecycle | 1–2 days |
| 6 | Meeting, vote, reveal, Mole Leak | Social layer | 2 days |
| 7 | Exit and Escape, win and lose, stats, feedback, log export | Full round | 1–2 days |
| 8 | Run the test plan, tune thresholds | v0.1 | 2–3 days |

Total is about 2–3 weeks part-time. The first real checkpoint is after step 4: a two-phone tag test in a park, because it tests the biggest risk.

## 17. Risks and open questions

| Risk | Impact | Mitigation |
| --- | --- | --- |
| GPS error of 5–20 m makes tagging unfair | High | Accuracy gates, tune radius to 10–15 m, optional 2 s hold to lock on |
| Screen lock stops tracking | High | Wake lock, banner, keep app open. Native wrapper later |
| iOS has no vibration and PWA limits | Medium | Test on Android first. Sound and flash fallback |
| Hidden data leaks through the API | High | RPC-only reads. Network inspection test |
| Free-tier limits or project pause | Medium | Check limits. Warm the project the day before |
| Safety incident | High | Daytime, safe public area, pause, I'm Out, briefing |
| Cheating with fake GPS | Low in v0 | Ignore in v0. Add speed checks later |
| Too few players for a test | Medium | Test mode with 3 players, host as referee |

**Open questions**

- Is 10 m the right tag radius? Test 8, 10 and 12 m.
- Should Ghosts get a one-line hint in v0?
- Does the soft pulse give runners enough warning?
- Should the Exit need all living runners, or half?

## 18. After v0

Missions (QR, photo, pair), chained sectors and gates, Medic and Spy, events, power-ups, brand slots, user-made missions, and a native wrapper for background tracking.
