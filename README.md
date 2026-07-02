# Balkan Frontier — RTS Command Prototype

A real-time strategy prototype set in an alternate-history conflict between
**Albania**, **Kosovo**, and **North Macedonia**. Pick one nation, the other
two are AI-controlled, and the game runs continuously (no turns): resources
tick up, production queues advance, armies march, aircraft fly missions, and
the AI acts on its own on the same rules as the player.

## What's real vs. simplified

- **Country outlines are real.** They're generated (see `build_map.py`,
  kept here for reference — not run at build time) from actual GeoJSON
  boundary data for Albania, Kosovo, and North Macedonia, reprojected into
  the map's coordinate space. This isn't a hand-drawn fantasy map.
- **Province shapes are geography-derived, not hand-drawn rectangles.** Each
  nation's provinces are a Voronoi partition around its real city
  coordinates (Tirana, Durrës, Shkodër, Vlorë, Korçë; Pristina, Prizren,
  Peja, Mitrovica; Skopje, Ohrid, Bitola, Tetovo), clipped to that nation's
  real border. Adjacency (which provinces border which) falls out of that
  automatically and lines up with real-world geography.
- **Terrain typing (mountain / plain / coastal / lake) is hand-assigned**
  from real geography (Adriatic coast, Lake Ohrid, Kosovo's mountainous
  borders, etc.) — there's no public dataset that hands you "gameplay
  terrain type" so this part is curated rather than derived.
- **This is a prototype, not a finished game.** The economy, combat math,
  and AI are all real, working systems — not scripted demos — but they're
  intentionally simple enough to reason about and extend rather than a deep
  simulation. Balance hasn't been tuned through playtesting.

## Running it

```bash
npm install
npm run dev       # local dev server
npm run build     # production build (outputs to dist/)
npm run preview   # preview the production build
```

## Deploying to Vercel

This is a static Vite build with client-side-only simulation (no backend,
no API keys). Push it to a Git repo and import it in Vercel with defaults
(framework preset: Vite), or run `vercel` from this directory. `vercel.json`
already includes the SPA rewrite rule.

## How to play

1. Pick your nation and AI difficulty on the main menu.
2. Click any province on the map to inspect it in the right-hand panel.
3. **Overview** tab: see stats and queue buildings (factories, research
   centers, military bases, radar, air bases, anti-air, missile defense).
4. **Military** tab (your provinces only): queue infantry/tanks/artillery,
   then select unit counts and a neighboring province to move into
   (friendly = reinforce, enemy = attack).
5. **Air Force** tab (needs an Air Base): queue fighters/bombers/recon and
   launch missions — air superiority, bombing runs, or recon — against any
   province on the map.
6. **Research** tab: spend research points on a small tech tree (military,
   air, defense branches).
7. Resources generate automatically over time. Time only advances while
   unpaused; use the 1x/2x/3x speed controls to fast-forward.
8. The game ends when one nation controls the whole map, or your nation
   loses its last province.

## Project structure

```
src/
  game/
    types.ts          # all shared types + unit/building/tech stat tables
    provinceData.ts    # loads real map_data.json, attaches terrain metadata
    combat.ts           # ground/air combat math
    engine.ts            # simulation loop, production, movement, AI
    useEngine.ts          # React binding (useSyncExternalStore)
  components/
    MainMenu.tsx
    MapView.tsx          # SVG tactical map renderer
    TopBar.tsx
    SidePanel.tsx         # province info + build/military/air/research tabs
  data/
    map_data.json          # precomputed real-world-derived map geometry
build_map.py                # the (one-time, offline) script that produced map_data.json
```

## Known limitations / what I'd add next

- AI is heuristic-based (weighted random decisions informed by real
  strength/terrain calculations), not a search/planning algorithm — it's
  "real" in that it plays by the same rules and reacts to the board, but it
  isn't a minimax or utility-optimizing agent.
- No save/load, no multiplayer, no sound.
- Balance (costs, timers, combat multipliers) is a reasonable first pass,
  not tuned via extensive playtesting.
- Province count is intentionally small (13) to keep the map readable and
  the AI tractable in a prototype; a fuller game would subdivide further.
