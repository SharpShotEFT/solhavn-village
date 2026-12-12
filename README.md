# Solhavn

A cozy third-person 3D low-poly browser game set in a sunlit Nordic fjord
village. Everything in the world is built procedurally in code: terrain,
buildings, trees, boats, characters and signs. Nothing is downloaded at
runtime except the app's own code.

## Run

```bash
npm install
npm run dev        # local dev server
npm run build      # type-check, then build dist/
npm run preview    # serve the built dist/
npm test           # unit tests (terrain + collision)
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
| Interact | E | Interact button |

Later parts add the village map (M), journal (J), pause menu (Esc) and the
villager dialogue and minigames.

## Current state

Part 1 of the build: project scaffold, terrain, water, sky and mountains,
the harbour village, avatar, orbit camera, input, player collision and
ground tracking, plus the `window.__solhavn` debug hook. UI, villagers,
quests and audio arrive in the following parts.
