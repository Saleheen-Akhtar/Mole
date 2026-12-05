# ADR-0003 MapLibre for the 3D map

Status — Draft, implemented in the GPS lab spike. Decision owner — Sahil.

Use vendored MapLibre GL JS 5.6.2 (BSD-3-Clause) with a local style, dynamic loading and OpenFreeMap vector tiles. The browser can draw extruded footprints, sky, and a tilted camera without a provider key. Only the local position adapter receives the device's fix. When WebGL2 is unavailable, the lab keeps the GPS trial interface usable.

The tested engine and its CSS total 258 KB gzipped. Basemap delivery for the full game is pending DOC-27 and the production tile decision. The lab uses OpenFreeMap for vector data and label glyphs. The Satellite view adds Stadia Maps imagery for local development or a registered deployment origin.
