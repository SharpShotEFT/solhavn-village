# Project notes

Solhavn is a cozy third-person 3D low-poly browser game (TypeScript +
Vite + Three.js). These notes describe how the project is organised and
the conventions new code follows.

## Commands

```bash
npm run dev       # Vite dev server
npm run build     # tsc --noEmit && vite build
npm run preview   # serve dist/
npm test          # vitest run
npx tsc --noEmit  # type-check only
```

## Structure

```
index.html            canvas + module entry
src/
  main.ts             bootstrap: renderer, world, player, camera, input, debug hook
  style.css           design tokens and base/touch styles
  core/               pure, Three-free logic (unit tested)
    terrain.ts        deterministic heightAt/isWaterAt, world bounds, bridge/pier/stream
    collision.ts      circle vs circle/AABB, bounds, walkability
    clock.ts          in-game clock (08:00 start, 1 real second = 1 game minute)
    rng.ts            seeded PRNG (mulberry32) for deterministic placement
  world/              Three.js scene building
    layout.ts         every landmark position: villagers, pickups, discoveries, path
    world.ts          assembles parts + obstacle list
    terrainMesh.ts    vertex-coloured flat-shaded terrain
    water.ts          fjord waves, jumping fish, ripples, brook and pond
    sky.ts            sky dome, sun light, clouds, mountains, fog
    buildings.ts      rorbu boathouses, Harbor Bakery, boatyard sheds
    lighthouse.ts     striped lighthouse + signal lanterns (flash API)
    pier.ts           pier, bobbing boats, fishing clutter
    props.ts          bridge, fences, benches, lanterns, garden, rocks, landmarks
    vegetation.ts     instanced pines/birches + drifting birch leaves
    birds.ts          circling seagulls
    lowpoly.ts        shared materials, primitive helpers, canvas signs
    types.ts          WorldPart contract
  characters/
    chibi.ts          reusable chibi rig builder + walk animation
    avatar.ts         the traveler (beanie, scarf, parka, backpack)
    animals.ts        village dog and puffin
  game/
    camera.ts         damped orbit camera with terrain avoidance
    input.ts          keyboard, mouse and touch (joystick + drag look)
    player.ts         movement, ground tracking, collision
tests/                vitest suites for terrain and collision
```

## Conventions

- **Pure core, Three-free.** Anything in `src/core/` must not import
  Three.js or touch the DOM, so it can be unit tested under Node.
- **One source of truth for positions.** Landmarks live in
  `src/world/layout.ts`; later parts (quests, compass, map, journal) read
  the same constants instead of repeating coordinates.
- **Deterministic world.** Scatter uses `createRng(seed)` from
  `src/core/rng.ts`; never `Math.random()` for placement.
- **Everything procedural.** No external models, textures, fonts or
  audio. Meshes are built from primitives, signs use `CanvasTexture`,
  and only system font stacks are used.
- **Flat-shaded low poly.** Use `flatMaterial(color)` from
  `lowpoly.ts` (cached `MeshLambertMaterial` with `flatShading: true`)
  and warm, limited palettes.
- **Characters face -Z** at yaw 0 (north), so `rotation.y = yaw` matches
  movement heading.
- **World parts** implement `WorldPart` (`group`, `obstacles`,
  optional `update(delta, elapsed)`), so `World` can assemble and tick
  them uniformly.
- **Ground truth is `heightAt`.** The terrain mesh, player and camera all
  sample the same function, including the bridge arch and pier deck.
- **Performance.** InstancedMesh for trees and leaves, shared cached
  materials, 2048 shadow map, pixel ratio capped at 2.
- **UI** (later parts) uses the CSS custom properties in `style.css`
  (`--parchment`, `--ink`, `--accent`, `--line`, …) and the serif heading /
  sans body stacks. No unstyled browser defaults.

## Debug hook

`window.__solhavn` exposes `ready`, `teleport(x, z, yaw?)`,
`setCamera(yaw, pitch, distance)`, `talkTo(id)`, `startMinigame(id)`,
`openMap()` and `closeAll()`. The last four are placeholders until their
parts land.
