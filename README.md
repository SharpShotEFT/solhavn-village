# Solhavn

A cozy third-person 3D low-poly browser game set in a sunlit Nordic fjord
village. Everything in the world is built procedurally in code: terrain,
buildings, trees, boats, characters, signs and even the sound. Nothing is
downloaded at runtime except the app's own code.

## Run

```bash
npm install
npm run dev        # local dev server
npm run build      # type-check, then build dist/
npm run preview    # serve the built dist/
npm test           # unit tests (terrain, collision, quests, signal, fishing, save)
```

The build uses `base: './'`, so `dist/` also works when opened from any
static path.

## Controls

| Action | Keyboard / mouse | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | Virtual joystick (bottom-left) |
| Jog | Hold Shift | Push the joystick to the edge |
| Look | Drag with the mouse | Drag anywhere else on screen |
| Zoom | Mouse wheel | (pinch not wired yet) |
| Interact / talk | E | Interact button |
| Village map | M | Map button |
| Journal | J | Journal button |
| Pause / controls | Esc | Pause button |
| Strike (fishing) | Space or E | Strike button |
| Lanterns (signal) | 1, 2, 3 or click | Tap a lantern |

## The village

Five villagers wait around Solhavn: Ingrid the baker, Odd the lighthouse
keeper, Sigrid the fisher, Bjorn the boatwright and Liv the gardener.
Walk up to one, press E, and accept their quest. Each quest is a small
piece of cozy work:

- **Ingrid** asks you to gather cloudberries on the hillside.
- **Odd** teaches the lighthouse signal, a lantern memory game.
- **Sigrid** wants three fish from the end of the pier.
- **Bjorn** needs drifting timber salvaged from the beach.
- **Liv** asks you to water her flower beds.

Finishing a quest earns that villager's stamp in the journal. The
compass under the village badge always points at the current objective;
set it to any villager from the map if you would rather wander.

The HUD also holds the in-game clock, the map, the journal (stamps plus
hidden discoveries), the sound toggle and the pause menu. Progress saves
to `localStorage` as you play, so a reload picks up where you left off;
the pause menu can reset it.

## Sound

All audio is synthesised with the Web Audio API: surf and wind, gull
cries, UI chimes, one tone per signal lantern and a splash when a fish
bites. It starts muted; press the sound button (or the menu toggle) to
turn it on. The audio context is only created after that click, as
browsers require.

## Current state

Part 2 of the build: the village is playable. Part 1 built the fjord,
the harbour, the avatar, the camera and collision; part 2 adds the five
villagers, dialogue, quests and minigames, the HUD, map, journal, pause
menu, touch controls, procedural audio and saved progress. A third part
may add more of the village.

The `window.__solhavn` debug hook exposes `ready`, `teleport`,
`setCamera`, `talkTo`, `startMinigame`, `holdLantern`, `openMap`,
`openJournal`, `closeAll` and `setTime` for screenshots and tests.
