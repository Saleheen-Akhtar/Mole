# MOLE — Design System (Liquid Glass)

DOC-05 · Version 0.1 · Draft · 5 Dec 2026 · Owner: Sahil

## 1. Purpose and principles

This document defines the visual language, tokens, glass material and components for the MOLE app. It replaces the gps-lab styling, which was a lab look with six tokens and two competing styles.

**Principles**

1. **Glanceable.** Players walk and must keep eyes up. Any status must be readable in under two seconds.
2. **Map first.** The 3D map is the product. UI floats over it as small glass pieces and never covers the centre of the view.
3. **Glass where it helps, solid where it matters.** Safety, TAG and role cards are never dependent on a blur effect.
4. **Readable in sunlight.** Games run in daylight. Contrast beats transparency whenever they conflict.
5. **Quality tiers.** The same design works on a high-end phone and a mid-range Android by dropping effects, not features.
6. **Hidden-info safe.** No design element may display or hint at data the role is not allowed to see.

## 2. Liquid glass: what is possible on the web

Apple's Liquid Glass is a translucent material that bends and highlights the content behind it. The web can approximate it in three levels. I checked current support before writing this section.

| Level | Technique | Where it works | Cost |
| --- | --- | --- | --- |
| G0 | Solid surface, no transparency | Everywhere | Lowest |
| G1 | `backdrop-filter: blur() saturate()` with tint, edge highlight and soft shadow | All current engines (Safari still needs the `-webkit-` prefix) | Medium: blurs everything behind, every frame |
| G2 | G1 plus SVG displacement via `backdrop-filter: url(#filter)` for real refraction at the edges | Chromium only (Chrome, Edge, Brave, Android Chrome). Safari and Firefox ignore it or render nothing | Highest |

**Consequences for MOLE**

- Android Chrome is our primary platform, so G2 is available there. iPhone Safari gets G1 at best.
- Never reference a filter URL unconditionally. Safari and Firefox can accept the declaration and then draw nothing, and `@supports` does not catch it. Gate G2 with an engine check set as a data attribute, and keep G1 as the floor underneath.
- A live 3D WebGL map behind glass means the blur is recomputed every frame. This is the main performance and battery risk in the app. See section 8.

### 2.1 Glass tiers in the app

The app sets `data-glass` on the root element. CSS reads it. No component decides on its own.

| Tier | `data-glass` | Used when |
| --- | --- | --- |
| Solid | `0` | Lite quality tier, reduced transparency, sunlight mode, or glass unsupported |
| Frosted | `1` | Standard tier; all non-Chromium browsers |
| Refractive | `2` | Rich tier on Chromium; only on up to two hero surfaces at a time |

Safety, TAG and role card always render solid at every tier.

## 3. Themes

| Theme | When | Notes |
| --- | --- | --- |
| Day | Default | Light glass tint, dark ink, bright map style |
| Sunlight | Manual toggle or high-contrast preference | Solid surfaces, thicker borders, ink on white, map style with stronger roads |
| Night | Lobby, briefing and results only | Games run in daylight; dark theme is for indoor screens |

Also honour the system preferences for reduced motion, reduced transparency (where supported) and contrast, and provide matching in-app toggles.

## 4. Tokens

CSS variables are the source of truth. One file per category under `ui/tokens/`, each under 80 lines. A Stylelint rule forbids raw colour values outside `tokens/` and `themes/`.

### 4.1 Colour

| Token | Day value | Use |
| --- | --- | --- |
| `--ink-900` | `#0E1B17` | Primary text |
| `--ink-600` | `#42554D` | Secondary text |
| `--paper` | `#FFFEFA` | Solid surfaces |
| `--brand` | `#114F39` | Brand green, primary actions |
| `--accent` | `#B6EB7A` | TAG, success, highlights |
| `--role-runner` | `#2AA9FF` | Runner markers (public) |
| `--role-hunter` | `#FF7A1A` | Hunter markers and ping circles |
| `--role-ghost` | `#A99BFF` | Ghost state |
| `--role-mole` | `#E040A0` | Mole badge, shown only to the Mole on their own screen |
| `--pin-meeting` | `#FFC933` | Meeting point |
| `--pin-exit` | `#2BD576` | Exit point |
| `--danger` | `#FF2D55` | Boundary, safety, errors |
| `--focus` | `#0A84FF` | Focus ring |

Colour never carries meaning alone. Runner is a round pillar, Hunter a diamond, Ghost a dashed outline, boundary a hatched band with an icon.

### 4.2 Glass

| Token | Value |
| --- | --- |
| `--glass-bg` | `rgb(255 255 255 / 0.62)` |
| `--glass-bg-text` | `rgb(255 255 255 / 0.78)` for any panel holding body text |
| `--glass-blur` | `18px` |
| `--glass-saturate` | `1.6` |
| `--glass-border` | `rgb(255 255 255 / 0.55)` |
| `--glass-edge` | `inset 0 1px 0 rgb(255 255 255 / 0.8), inset 0 -1px 0 rgb(0 0 0 / 0.06)` |
| `--glass-shadow` | `0 8px 28px rgb(10 30 22 / 0.18)` |
| `--glass-radius` | `20px` panels, `999px` pills |

### 4.3 Type

Inter Variable, self-hosted and subset, with `system-ui` as fallback. Numerals are tabular for timers.

| Style | Size / line | Weight | Use |
| --- | --- | --- | --- |
| Display | 40 / 44 | 700 | Result, role reveal |
| Title | 28 / 32 | 700 | Screen titles |
| Headline | 20 / 24 | 650 | Sheet headings |
| Body | 16 / 22 | 500 | Text |
| Callout | 14 / 20 | 600 | Labels, HUD |
| Caption | 12 / 16 | 500 | Hints |
| Timer | 32 / 36 | 700 tabular | Round and meeting clocks |
| Action | 32 / 36 | 800 | TAG label |

### 4.4 Space, radius, motion, depth

| Group | Tokens |
| --- | --- |
| Space (4 px grid) | 4, 8, 12, 16, 20, 24, 32, 48 |
| Radius | 8, 14, 20, 28, pill |
| Duration | fast 120 ms, base 220 ms, slow 400 ms |
| Easing | `cubic-bezier(0.2, 0.8, 0.2, 1)` for entrances, `ease-in` for exits |
| Z-index | map 0, map overlay 10, HUD 20, sheet 30, modal 40, safety 50, toast 60 |
| Haptics | tag available 200 ms; tagged 600 ms; boundary two 40 ms pulses; hunter near 100 ms at most every 5 s; vote cast 30 ms |
| Sound | Mirrors haptics; iOS gets sound and screen flash instead of vibration; mute in settings |

Under reduced motion, replace movement with fades and stop looping animations.

## 5. Glass material recipe

```
.glass {
  background: var(--glass-bg);
  border: 1px solid var(--glass-border);
  border-radius: var(--glass-radius);
  box-shadow: var(--glass-edge), var(--glass-shadow);
}
[data-glass='1'] .glass,
[data-glass='2'] .glass {
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
}
[data-glass='2'] .glass[data-refract] {
  backdrop-filter: url(#glass-lens) blur(4px) saturate(var(--glass-saturate));
}
[data-glass='0'] .glass {
  background: var(--paper);
  border-color: var(--ink-600);
}
```

**Rules**

- Glass over text-heavy panels uses `--glass-bg-text` or a scrim so body text keeps at least 4.5:1 contrast against the worst map colour. Verify with screenshots over bright water, dark parks and white roads.
- At most four glass surfaces visible at once, at most two refractive. No glass inside glass.
- Never animate the blur radius. Animate opacity and transform only.
- Small surfaces only. A refractive panel should not exceed about a quarter of the screen.
- The displacement filter is generated once per surface size, not per frame. A backdrop-filter creates a containing block, so avoid fixed-position children inside glass.
- Specular highlight: a 1 px inner top edge and a faint inner bottom edge, as in `--glass-edge`. Do not add moving shine in v0.

## 6. Components

Each component is its own folder with `component.tsx`, `component.module.css`, `component.test.tsx` and `index.ts`, each file under the limits in DOC-04.

| Component | Variants and states | Glass tier | Notes |
| --- | --- | --- | --- |
| GlassPanel | default, text, hero | 1 or 2 | Base for sheets and HUD |
| GlassButton | primary (brand fill), secondary (glass), icon, danger | 1 | 48 px minimum height, capsule shape |
| TagButton | hidden, offered, locked, success | Solid, always | Full-width, 72 px high, accent fill, 5 s progress ring |
| HudPill | timer, role badge, ping countdown, boundary state | 1 | Top of screen, one line, tabular numerals |
| MapControl | recenter, zoom, camera mode | 1 | Right edge, thumb reach |
| BottomSheet | peek, half, full | 1 or solid | Meeting, vote, results; drag handle; safe-area aware |
| RoleCard | hidden, revealing (hold), revealed | Solid | Hold to reveal, auto-hide after 3 s |
| VoteList | idle, selected, submitted, closed | Solid | Tallies only after close |
| Banner | info, warning, danger | 1 | Boundary, weak GPS, offline; also announced by screen readers |
| Toast | neutral, caught | 1 | Used for the anonymous runner caught message |
| SafetySheet | closed, open | Solid | Always reachable, highest z-index, Pause, I'm Out, SOS number |
| Segmented, Toggle, Chip | standard | 1 | Settings and lobby |
| ProgressRing | tag window, pause, gather timer | n/a | Ring plus number, never ring alone |

## 7. Layout and ergonomics

- **Safe areas:** respect top and bottom insets. Keep key actions in the lower 40% of the screen for one-handed use.
- **HUD:** one pill row at the top: round timer, role badge, ping countdown if allowed. Nothing else floats over the map centre.
- **Bottom zone:** TAG for Hunters, Meeting for Runners, Safety button for everyone.
- **Safety control:** a small persistent button opens the Safety sheet. The sheet is solid and has one large Pause action, so an accidental tap only opens a sheet.
- **Eyes up:** when the device moves faster than a slow walk, dim secondary controls and show a short Stop before looking hint. Only essential alerts interrupt.
- **Screens:** the 15 screens in the PRD each get a spec file (DOC-13) that names the components above.

## 8. Performance and battery budget

| Item | Budget |
| --- | --- |
| Map frame rate with glass on, mid-range Android | 30 fps or better at the 95th percentile |
| Visible glass surfaces | 4 maximum, 2 refractive |
| Battery over a 40-minute round | Under 20% (PRD target), including the 3D map |
| Interaction response | Under 100 ms to visual feedback |

**Auto-degrade:** the app measures frame time for 10 seconds after the map loads and every minute after. If the 95th percentile frame exceeds 33 ms, drop one glass tier or one map quality tier (see DOC-06) and show a small notice. The player can override in settings. Battery drop in the field test decides the default tier for the first playtest.

## 9. Accessibility

- Contrast: 4.5:1 for text, 3:1 for UI shapes, verified over real map screenshots.
- Touch targets at least 48 px; spacing of at least 8 px between actions.
- Visible focus ring using `--focus` with a 3 px offset.
- Screen reader: aria-live regions for banners and phase changes; every icon-only control has a label.
- No information by colour alone; no information by vibration alone.
- Reduced motion, reduced transparency and sunlight mode are real settings, not afterthoughts.
- Text can scale to 200% without clipping in HUD and sheets.

## 10. Implementation notes

- Token files: `color.css`, `type.css`, `space.css`, `radius.css`, `motion.css`, `z.css`, `glass.css`. Themes: `day.css`, `sunlight.css`, `night.css`.
- A small module `lib/quality-tier.ts` owns glass and map tier decisions and writes `data-glass` and `data-quality` on the root.
- The SVG lens filter lives in one component, mounted once, and is only created when the tier is 2.
- Visual regression: Playwright screenshots of each component at each tier and theme. A component gallery (Ladle or Storybook) is optional; a plain gallery route in the dev build is enough.
- Fonts are self-hosted so no third party sees player requests.

## 11. Acceptance

1. Every component renders correctly at tiers 0, 1 and 2 and in Day and Sunlight themes.
2. Text contrast passes over the three worst-case map backgrounds.
3. The app holds 30 fps with glass on, on the reference mid-range Android, or auto-degrades.
4. Safety, TAG and role card are solid at every tier.
5. No raw colour values outside tokens and themes.

## 12. Open decisions

- DS-1: Inter or Atkinson Hyperlegible for body text. Inter looks closer to Apple; Atkinson is more legible in sun. Test both outdoors.
- DS-2: Name and mascot style for the Mole. Needed for the role card.
- DS-3: Whether the Night theme is needed in v0.

## 13. Sources checked on 5 Dec 2026

Web write-ups and component libraries on liquid glass in CSS and SVG (DEV Community and several GitHub projects) agree that SVG filters inside backdrop-filter work only in Chromium, with a blur fallback elsewhere. Re-check browser support before public launch.
