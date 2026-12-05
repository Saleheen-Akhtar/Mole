# MOLE — 3D Map System

DOC-06 · Version 0.1 · Draft · 5 Dec 2026 · Owner: Sahil

## 1. Purpose and scope

This document defines the real 3D map for MOLE: the engine, data sources, how players are drawn and moved, camera behaviour, quality tiers, performance, and the rules that stop the map from leaking hidden information. It replaces the Leaflet and OpenStreetMap raster-tile plan in DOC-03.

**Goals**

- A tilted, follow-camera 3D view with extruded buildings, optional terrain, sky and fog.
- Players visible as 3D figures that move smoothly, not dots that jump every five seconds.
- Ping circles, boundary, meeting point and exit drawn as 3D objects.
- Zero paid services, runs on a mid-range Android Chrome phone.
- The renderer can only draw what the server allowed for the player's role.

## 2. Engine decision

**MapLibre GL JS** is the engine. It is open source, needs no API key, and supports pitch, extruded buildings, 3D terrain, sky and fog, a first-person style camera, and custom Three.js or Babylon layers. This is recorded as ADR-0003.

| Option | Verdict |
| --- | --- |
| MapLibre GL JS | Chosen. Open source, vector tiles, 3D buildings and terrain, custom 3D layers |
| Leaflet (current gps-lab) | Rejected for the app. 2D only |
| Mapbox GL JS | Rejected. Account and billing required; check its current licence before reconsidering |
| Google photorealistic 3D tiles or Cesium | Deferred. Heavy, paid or restrictive terms, large downloads for a phone game |
| deck.gl overlay | Optional later for effects. Not needed for v0 |

## 3. Data sources

Facts below come from a search on 5 Dec 2026. Re-check terms before each playtest.

| Need | Source | Notes |
| --- | --- | --- |
| Vector basemap | OpenFreeMap public instance | States no limits on views or requests, no key, no registration, no cookies. Runs on donations with no stated uptime promise, so plan a fallback. Attribution: OpenFreeMap, OpenMapTiles, OpenStreetMap |
| Basemap fallback | Self-hosted PMTiles extract of the play city on object storage | Removes the third-party dependency and keeps player tile requests private |
| Terrain | Terrarium elevation tiles (AWS open data) | Free, no key, one source; can load slowly in a browser and is coarse. Optional |
| Buildings | The building layer in the vector tiles | Height coverage varies. Where height is missing, use a default height by area (see 3.1) |
| Fonts and sprites | Self-hosted copies | No third-party font or sprite calls |
| Elevation lookup, search, routing | None | OpenFreeMap does not provide them; not needed in v0 |

**Why not OSM raster tiles:** the OSM tile policy limits heavy use and warns that access can be withdrawn without notice. Raster tiles also cannot be extruded.

### 3.1 Honest limits

- OSM building heights are sparse in many Indian cities. Many buildings will render as boxes at a default height. That is acceptable for a game, but the playtest venue should be checked in advance.
- Parks and campuses are mostly flat, so terrain adds little there. It is off by default and enabled only in the Rich tier at venues where it matters.
- The map is a game board, not a navigation product. Accuracy of building footprints is secondary to readability.

## 4. Visual design of the world

- **Base style:** a custom day style derived from a clean OpenFreeMap style, muted so that players, pings and pins stand out. Roads clearly drawn for sunlight. Minimal labels.
- **3D buildings:** extruded by height, coloured by height band, soft side shading, no textures. Rooftops lighter than walls.
- **Sky and fog:** gradient sky and light fog to hide far tiles at high pitch.
- **Terrain:** vertical exaggeration 1.0 to 1.5, Rich tier only.
- **Style files:** one JSON per concern (base, buildings, roads, water, labels) merged at build time, each under 120 lines.

## 5. Game objects in 3D

| Object | Rendering | Notes |
| --- | --- | --- |
| Own position | Blue pulsing dot with accuracy ring, plus a small pillar | Uses the latest raw fix with light smoothing |
| Other players (allowed by role) | Small extruded pillars about 3 m high with a nickname tag; Runner round, Hunter diamond footprint, Ghost hollow | Built as extruded polygons in v0, true 3D avatars later |
| Ping circle (Hunters, Ghosts) | Flat 50 m disc plus a low extruded ring that pulses at window start | Snaps and fades between windows; never glides |
| Exact reveal (Leak, boundary penalty) | Pillar with strobing ring and a visible countdown | Distinct from normal pings so it is not misread |
| Play boundary | Translucent extruded wall about 30 m high with a hatched band, plus a warning band 30 m inside | Fades with distance from the player so it does not clutter |
| Meeting point | Gold beacon: thin tall cylinder and ground ring | Icon plus label |
| Exit point | Green beacon with a larger ring | Appears only when the Exit rule applies |
| Route to meeting | Dashed ground line | Meeting phase only |

v0 builds players and rings from extruded polygons and symbol layers, so no extra 3D library ships. Real 3D avatars via a Three.js custom layer are a v1 option and sit behind the same data interface.

## 6. Moving players smoothly

Positions arrive slowly: each player uploads every 5 s (10 s when still) and the app polls every 3 s. A dot that jumps on each update looks broken, and real GPS noise makes it worse.

### 6.1 Rendering rules

| Rule | Value |
| --- | --- |
| Render time | About one update interval behind real time, so the renderer always has two fixes to move between (interpolation, not guessing ahead) |
| Interpolation | Ease between the last two fixes on every animation frame |
| Extrapolation | Only if the next fix is late: up to 2 s, capped at walking speed (2 m/s) along the last heading |
| Jump handling | If a fix jumps more than 30 m from the render position, snap with a short fade rather than gliding across the map |
| Stale state | After 15 s without a fix, grey the figure and grow a soft uncertainty ring |
| Own player | Draw the newest raw fix immediately, lightly smoothed (low-pass), with no render delay |
| Heading | Own heading from the compass where permitted, else from recent movement. Others' heading from their last two fixes |
| Geometry update rate | Update source data at most 30 times per second; eight players is trivial |

### 6.2 Leak-aware motion

- Ping circles are fuzzed independently per window. Gliding a circle from one centre to the next would invent a smooth path that does not exist and could mislead. Circles snap and fade.
- Extrapolation never uses information the viewer is not allowed to have. It works only on positions already shown to that viewer.
- Leak reveals last exactly 15 s and the figure disappears at expiry with no trail.
- No motion trails or history lines for other players in v0.

## 7. Camera

| Mode | Behaviour | Default for |
| --- | --- | --- |
| Follow | Pitch 55 to 60 degrees, zoom about 17.5 to 18.5, bearing follows smoothed heading, player kept in the lower third | Active play |
| Overview | Top-down, whole circle visible, bearing north | Briefing, ping view for Hunters on demand |
| Free | Player pans and tilts; a recenter button returns to Follow | After any drag |
| Meeting route | Tilted view framing player and meeting point | Meeting phase |
| End reveal | Slow orbit of the circle | Result screen |

- Maximum pitch 60 degrees to avoid drawing far tiles that cost battery and show nothing useful.
- Bounds are limited to the play circle plus margin; the camera cannot wander across the city.
- Camera movement uses easing; bearing changes are rate-limited to avoid motion sickness.
- Reduced motion switches the camera to instant moves and disables the end orbit.

## 8. Quality tiers

Shared with the design system (DOC-05). The app picks a tier on first load from a short frame-time probe and can change it at runtime.

| Tier | Map features | Glass tier |
| --- | --- | --- |
| Rich | Terrain, extruded buildings, sky and fog, antialiasing, pixel ratio up to 2, boundary wall | 2 on up to two hero surfaces, else 1 |
| Standard | Extruded buildings, sky, fog, pixel ratio up to 1.5, no terrain | 1 |
| Lite | Pitch 30 degrees or less, buildings only at close zoom, no terrain, no antialiasing, flat boundary ring, pixel ratio 1.25 | 0 |

Downgrade triggers: 95th percentile frame time above 33 ms for 10 s, battery saver mode where detectable, or the player's choice. Upgrade only on manual request.

## 9. Module layout (all files under 150 lines)

```
apps/web/src/features/map/
├─ MODULE.md
├─ index.ts
├─ engine/
│  ├─ create-map.ts          map options, bounds, attribution
│  ├─ load-style.ts          merge style parts, swap by tier
│  ├─ terrain.ts             enable or disable terrain and sky
│  └─ resize-observer.ts
├─ style/
│  ├─ base.json  roads.json  water.json  buildings.json  labels.json
├─ camera/
│  ├─ camera-modes.ts        follow, overview, free, meeting, reveal
│  ├─ follow-camera.ts       pitch, zoom, bearing smoothing
│  └─ use-camera-mode.ts
├─ view-model/
│  ├─ render-model.ts        types: RenderPlayer, RenderPing, RenderPin
│  ├─ from-map-view.ts       the ONLY place that turns get_map_view into render objects
│  └─ from-map-view.test.ts  role fixtures in, allowed objects out
├─ motion/
│  ├─ position-buffer.ts     last fixes per player
│  ├─ interpolate.ts         ease between fixes, snap, stale
│  ├─ own-position-filter.ts low-pass for own dot
│  └─ frame-loop.ts          requestAnimationFrame scheduler
├─ layers/
│  ├─ players-layer.ts       extruded pillars and labels
│  ├─ ping-layer.ts          discs and rings
│  ├─ boundary-layer.ts      wall and warning band
│  ├─ pins-layer.ts          meeting and exit beacons
│  ├─ reveal-layer.ts        exact-position strobe
│  └─ route-layer.ts
├─ quality/
│  ├─ frame-probe.ts         measure frame time
│  └─ tier-presets.ts        Rich, Standard, Lite settings
├─ ui/
│  ├─ map-controls.tsx  accuracy-banner.tsx  attribution.tsx
└─ dev/
   ├─ simulated-players.ts   scripted paths for testing (compiled out in production)
   └─ replay-fixture.ts
```

## 10. Leak and privacy rules for the map

1. **One adapter.** Layers receive only `RenderPlayer`, `RenderPing` and `RenderPin` objects built by `from-map-view.ts` from the server response for this role. No layer reads the raw RPC response.
2. **No hidden layers.** Never create a layer or source with data the role may not see and hide it with a style switch. DevTools would show it. Layers are created per role, with only allowed data.
3. **No data in tile requests.** Tile URLs never contain coordinates of players, game codes or tokens. Only normal z, x, y.
4. **Tile host sees the viewed area.** Disclose this in the consent text (DOC-15). The self-hosted PMTiles option removes it.
5. **Content security policy.** MapLibre needs blob workers. Allow worker and child sources for blob, the tile host for connect and image sources, and nothing else. Review this with the CSP in DOC-03.
6. **Caching.** Cache only basemap tiles for the play area. Never cache RPC responses or player data.
7. **Dev code.** `dev/` is excluded from production bundles and checked by the bundle scan.

## 11. Requirements

| ID | Priority | Requirement |
| --- | --- | --- |
| R-MAP-1 | P0 | Render a MapLibre map with extruded buildings, sky and fog from the OpenFreeMap vector tiles |
| R-MAP-2 | P0 | Follow camera with pitch 55 to 60 degrees and free look with recenter |
| R-MAP-3 | P0 | Draw players allowed by role as pillars with nickname tags, using the view-model adapter only |
| R-MAP-4 | P0 | Interpolate other players between fixes with a render delay, snap on jumps over 30 m, grey after 15 s |
| R-MAP-5 | P0 | Draw own position immediately with an accuracy ring; dim when accuracy is worse than 20 m |
| R-MAP-6 | P0 | Draw ping circles of 50 m that snap and fade between windows |
| R-MAP-7 | P0 | Draw the play boundary as a wall plus warning band, and the meeting point and exit as beacons |
| R-MAP-8 | P0 | Draw exact reveals (Leak, boundary penalty) as a distinct strobing marker with a timer |
| R-MAP-9 | P0 | Three quality tiers with automatic downgrade by frame time |
| R-MAP-10 | P0 | Restrict map bounds to the play circle plus margin |
| R-MAP-11 | P0 | Show required attribution at all times |
| R-MAP-12 | P1 | Optional 3D terrain from Terrarium tiles in the Rich tier |
| R-MAP-13 | P1 | Prefetch basemap tiles for the play area in the lobby |
| R-MAP-14 | P1 | Self-hosted PMTiles fallback selectable by environment setting |
| R-MAP-15 | P1 | Stop before looking hint when moving faster than a slow walk |
| R-MAP-16 | P2 | Three.js avatar layer behind the same render model |
| R-MAP-17 | P0 | Simulated players with scripted paths for desktop and CI testing |

## 12. Test plan

| Test | Method | Pass condition |
| --- | --- | --- |
| Adapter per role | Unit tests with fixtures for Runner, Mole, Hunter, Ghost | Output contains only objects the matrix allows; canary coordinates absent for forbidden roles |
| Layer data inspection | Playwright reads the map style and sources as a Hunter and as a Runner | No source holds data outside the role's view |
| Motion | Unit tests on interpolate and own-position filter | No overshoot, snaps on jumps, stale after 15 s |
| Smoothness | Simulated eight players on a recorded path | No visible teleporting; frame time within budget |
| Performance | Mid-range Android, 3D map plus glass, 10-minute run | 30 fps at the 95th percentile or auto-downgrade engages |
| Battery | Full 40-minute round on each tier | Under 20% on the tier chosen as default |
| Visual regression | Playwright screenshots of day, sunlight and each tier | No unintended change |
| Network | DevTools inspection | Tile requests carry no player data |

## 13. Milestones

| # | Spike or build | Output | Estimate |
| --- | --- | --- | --- |
| MP0 | Spike inside labs: MapLibre with OpenFreeMap, extruded buildings, pitch, one pillar at a fixed point | Decision on look and speed on a real phone | 1 to 2 days |
| MP1 | Own position, accuracy ring, follow camera, bounds | Walkable 3D view | 1 to 2 days |
| MP2 | Motion module and simulated players | Smooth movement in dev | 2 days |
| MP3 | Pings, boundary, pins, reveal layer, role adapter | Role-based 3D map | 2 days |
| MP4 | Quality tiers, frame probe, battery test on a real phone | Default tier chosen | 1 to 2 days |
| MP5 | Terrain and PMTiles fallback | Optional extras | 2 days |
| MP6 | Three.js avatars | v1 | Later |

MP0 should run before the rest of the app depends on this design.

## 14. Risks and open decisions

| Risk | Impact | Mitigation |
| --- | --- | --- |
| 3D map plus glass drains battery or drops frames on mid-range phones | High | Tiers, auto-downgrade, battery test at MP4, Lite as default if needed |
| Free tile service has no uptime promise | Medium | PMTiles fallback; warm cache for the play area |
| Sparse building heights make the world look flat | Low | Default heights; check venue; keep style readable |
| Smooth animation exaggerates GPS noise | Medium | Own-position filter, render delay, snap rules |
| Terrain tiles slow or coarse | Low | Optional, off by default |
| WebGL differences on iOS Safari | Medium | Android first; Standard tier on iOS |
| Map makes players stare at the phone | High | Eyes-up hint, glanceable HUD, safety rules unchanged |

**Open decisions**

- MAP-1: Does the round end with a replay of movement? It needs all tracks after ENDED, which the visibility matrix does not currently allow. Recommended: skip in v0.
- MAP-2: Pillar figures or flat dots for Runners, as a readability test in sunlight.
- MAP-3: Self-host tiles from the start, or only after the first playtests.

## 15. Sources checked on 5 Dec 2026

OpenFreeMap documentation and repository (usage terms, scope, attribution); OSM Foundation tile usage policy; MapLibre GL JS examples (3D buildings, terrain, custom Three.js layer); Terrarium elevation tile references. Confirm current terms before each playtest.
