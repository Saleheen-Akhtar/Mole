# GPS lab map traceability

| Requirement | Status | Implementation and verification |
| --- | --- | --- |
| R-MAP-1, R-MAP-2 | GPS lab spike | MapLibre style and camera. Browser visual and control checks |
| R-MAP-5, R-MAP-11 | GPS lab spike | Own fix and accuracy ring. Data provenance documented in the GPS lab README |
| R-MAP-9 | GPS lab spike | Manual tiers and frame-based downgrade. Android field measurement pending |
| R-MAP-10 | GPS lab spike | Shared circular play area with padded camera bounds. Host chooses the radius and the first usable Hunter fix sets the center |
| R-MAP-3, R-MAP-4, R-MAP-6–8 | Full game planned | [Visibility contract](architecture/visibility-matrix.md). Live peer motion, pings, reveals, boundary and pins pending |
| R-MAP-12–16 | Later | Terrain, prefetch, PMTiles, movement hints and avatars pending |
| R-MAP-17 | Partial | Lab simulation feeds the same own-position surface. Multi-player scripts pending |

The existing lab API tests cover coordinate-free peer visibility and tag adjudication. Generated project-wide traceability belongs to the full-game build after requirement IDs and budgets are reconciled with DOC-03 and DOC-27.
