# GPS lab map

- Purpose — show the bundled India overview, shared play circle, metric grid, and optional host survey.
- Owner — Sahil.
- Requirements — R-MAP-1, R-MAP-2, R-MAP-5, R-MAP-9, R-MAP-10 and R-MAP-11.
- Public API — `index.js` accepts this device’s own fix, the room boundary, and validated survey data.
- Leak class — role-scoped. The server authenticates access to the host survey with the paired room token.
- Verification — `map-style.test.mjs`, `own-position.test.mjs`, `server.test.mjs`, and phone-sized browser checks.
- Dependencies — vendored MapLibre GL JS 5.6.2, bundled public-domain Natural Earth geography, device fonts, and local CSS tokens.
