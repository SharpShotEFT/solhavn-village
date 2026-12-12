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
  main.ts             bootstrap: renderer, world, player, camera, input, game, debug hook
  style.css           design tokens, HUD, dialogue, modals, minigames, touch
  core/               pure, Three-free logic (unit tested)
    terrain.ts        deterministic heightAt/isWaterAt, world bounds, bridge/pier/stream
    collision.ts      circle vs circle/AABB, bounds, walkability
    clock.ts          in-game clock (08:00 start, 1 real second = 1 game minute)
    rng.ts            seeded PRNG (mulberry32) for deterministic placement
    quests.ts         quest state machine, five definitions, progress helpers
    signal.ts         lantern memory minigame (injectable RNG)
    fishing.ts        fishing timing minigame
    save.ts           save shape, sanitising, localStorage read/write
  world/              Three.js scene building
    layout.ts         every landmark position: villagers, pickups, discoveries, path
    world.ts          assembles parts + obstacle list
    terrainMesh.ts    vertex-coloured flat-shaded terrain
    water.ts          fjord waves, jumping fish, ripples (splashAt), brook and pond
    sky.ts            sky dome, sun light, clouds, mountains, fog
    buildings.ts      rorbu boathouses, Harbor Bakery, boatyard sheds
    lighthouse.ts     striped lighthouse + signal lanterns (flash API)
    pier.ts           pier, bobbing boats, fishing clutter
    props.ts          bridge, fences, benches, lanterns, garden, rocks, landmarks
    questObjects.ts   cloudberries, drifting timber, flower beds (quest props)
    vegetation.ts     instanced pines/birches + drifting birch leaves
    birds.ts          circling seagulls
    lowpoly.ts        shared materials, primitive helpers, canvas signs
    types.ts          WorldPart contract
  characters/
    chibi.ts          reusable chibi rig builder + walk animation
    avatar.ts         the traveler (beanie, scarf, parka, backpack)
    villagers.ts      five villagers, speech bubbles, idle motion, facing
    animals.ts        village dog and puffin
  game/
    camera.ts         damped orbit camera with terrain avoidance
    input.ts          keyboard, mouse and touch (joystick + drag look)
    player.ts         movement, ground tracking, collision, turn-to-face
    interaction.ts    nearest interactable target within its radius
    session.ts        quest/stamp/discovery/mute state, clock, save, events
    minigames.ts      signal and fishing controllers (scene + audio + UI)
    game.ts           gameplay orchestration: dialogue, quests, modals, compass
  ui/
    hud.ts            badge, clock, compass, action buttons, prompt, toasts
    dialogue.ts       villager dialogue card with choices
    map.ts            canvas village map with clickable waypoints
    journal.ts        stamp grid and discovery list
    menu.ts           pause/controls menu, sound toggle, reset confirm
    minigame.ts       signal lantern panel and fishing timing bar
  audio/
    audio.ts          procedural Web Audio: waves, wind, gulls, chimes, tones
tests/                vitest suites (terrain, collision, quests, signal, fishing, save)
```

## Conventions

- **Pure core, Three-free.** Anything in `src/core/` must not import
  Three.js or touch the DOM, so it can be unit tested under Node.
- **One source of truth for positions.** Landmarks live in
  `src/world/layout.ts`; quests, compass, map and journal read the same
  constants instead of repeating coordinates.
- **Villager ids are quest ids.** `ingrid`, `odd`, `sigrid`, `bjorn` and
  `liv` key dialogue, stamps, the compass and the journal alike.
- **Deterministic world.** Scatter uses `createRng(seed)` from
  `src/core/rng.ts`; never `Math.random()` for placement.
- **Everything procedural.** No external models, textures, fonts or
  audio. Meshes are built from primitives, signs use `CanvasTexture`,
  only system font stacks are used, and sound is synthesised.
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
- **Saving is forgiving.** `core/save.ts` never trusts stored data: it
  sanitises every field and derives stamps from completed quests, so a
  corrupt or edited save cannot break the game or fake rewards.
- **Audio is gesture-gated.** It starts muted and the `AudioContext` is
  only created or resumed after a click or key press.
- **Performance.** InstancedMesh for trees and leaves, shared cached
  materials, 2048 shadow map, pixel ratio capped at 2.
- **UI** uses the CSS custom properties in `style.css`
  (`--parchment`, `--ink`, `--accent`, `--line`, …) with a dark-scheme
  variant, the serif heading / sans body stacks, pill and card shapes,
  and 4px spacing steps. No unstyled browser defaults, and controls stay
  at least 44px tall on touch.

## Debug hook

`window.__solhavn` exposes `ready`, `teleport(x, z, yaw?)`,
`setCamera(yaw, pitch, distance)`, `talkTo(id)`, `startMinigame(id)`,
`holdLantern(index, seconds?)`, `openMap()`, `openJournal()`, `closeAll()`
and `setTime(minutes)`.

For screenshots, URL debug views drive the same hook: `?view=map`,
`?view=journal`, `?view=signal`, `?view=fishing`, `?view=walk-<id>` and
`?view=talk-<id>`.
