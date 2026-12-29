# Frontend

The frontend is plain HTML, CSS, and JavaScript ES modules bundled by `esbuild` into a single
self-contained offline HTML file (`frontend/index.html`). There is no UI framework (no React/Vue).

Related documents: [tech-stack.md](tech-stack.md), [architecture.md](architecture.md),
[projects-and-assembly.md](projects-and-assembly.md), [operations.md](operations.md).

## 1. Module map

All frontend source files live under `frontend/`. `frontend/main.js` is the single entry point
bundled by `frontend/build.cjs`.

| File | Role | Touches DOM | Uses Three.js |
| --- | --- | --- | --- |
| `main.js` | Boot, WebGL renderer setup, procedural textures, 3D workbench scene (Uno R3, breadboard, 432 sockets, jumpers, props), pointer/touch drag, Sketch editor, Wires panel, per-project session Map, and screen orchestration. | yes | yes |
| `frame.html` | Base HTML shell and core workbench/shelf CSS; `build.cjs` injects `ui/assembly.*`, `ui/completion.*`, and the minified JS bundle into it. | template | no |
| `shelf.js` | 3D wooden Project Shelf cabinet, selectable invention briefs, local collection storage (`localStorage` with fallback), and miniature desk keepsakes. | yes | yes |
| `wiring.mjs` | Pure circuit connectivity engine: bidirectional jumper graph, 5-hole breadboard strips, 4 power rails, shared grounds, plug swapping, loose-end storage, and middle-drag cable bending. | no | no |
| `gameplay.mjs` | Pure rule evaluation (`previewWrite`, `checkExamples`, `evaluate`) separating live runs from draft Sketch previews. | no | no |
| `placement.mjs` | Pure 2D oriented bounding-box (SAT) overlap checks for boards, tools, scenery, and loose plugs on the mat. | no | no |
| `assembly/bench.js` | Dual-pass 3D Assembly Bench controller: 3D ghost mounts, drag/tap fitting, cubic ease-out insertion animation, X-ray cutaway toggle, live product trials, Rebuild ↺, orbit/tilt/zoom. | yes | yes |
| `assembly/products.js` | Ground-up 8-part procedural 3D hardware models for Night Light, Plant Alert, and Smart Bin, plus cutaway materials and live effects (glow pool, droplets, sonar rings). | no | yes |
| `assembly/fitting.mjs` | Pure assembly prerequisite (`missing`) and drop-radius (`fits`) rules. | no | no |
| `controllers/completion.js` | Completion Slip modal controller (`#finish`), focus management, Replay/Rebuild/Keep tinkering/View shelf navigation. | yes | via `showcase.js` |
| `controllers/repair-notes.mjs` | Generates staged offline hints (`repairHint`) and measured-vs-sample repair comparison rows (`repairNotes`). | no | no |
| `controllers/lesson-ui.js` | Configures `#edit` Sketch panel labels/inputs per active project (`analogRead` vs. `readCm`, LED vs. servo). | yes | no |
| `controllers/servo.mjs` | Pure servo motion (`advanceAngle` at `140°/s`), ordered near/far test cycle (`cycle`), and animation loop controller (`createServo`). | no | no |
| `controllers/sound.mjs` | Web Audio API tone generator, `localStorage` mute persistence, and subscriber sync (`#mute`, `#assemblyMute`). | no | no |
| `models/smart-bin.js` | Reusable procedural 3D Smart Bin housing + hinged lid + HC-SR04 ultrasonic module shared by Shelf, Workbench, and Keepsakes. | no | yes |
| `models/showcase.js` | 3D animated completion scenes (dusk lamp, watering plant, paper-catching bin) rendered behind `#finish`. | no | yes |
| `ui/assembly.html`, `ui/assembly.css` | Assembly Bench dialog markup and responsive portrait/landscape styling. | template | no |
| `ui/completion.html`, `ui/completion.css` | Stamped repair slip dialog markup and styling (with darker right-side scrim for contrast). | template | no |
| `build.cjs` | esbuild bundler + CSS minifier that compiles everything into `frontend/index.html`. | no (Node) | no |

## 2. Screens and navigation

The app renders one shared WebGL `<canvas id="game">` behind layered HTML views (`#shelf`,
`#bench`, `#assembly`, `#finish`). Only one view is active at a time; inactive background regions
use the HTML `inert` attribute so keyboard focus never leaks behind modals.

```mermaid
flowchart LR
  Shelf["Project Shelf (#shelf)"] -->|"Begin / Resume / Build again"| Bench["3D Workbench (#bench)"]
  Bench -->|"Shelf button"| Shelf
  Bench -->|"Select part → Inspect"| Inspect["Part Inspection (focus camera)"]
  Inspect -->|"Return to bench / Esc"| Bench
  Bench -->|"Circuit passes / Assemble product"| Assembly["Assembly Bench (#assembly)"]
  Assembly -->|"← Circuit / Esc"| Bench
  Assembly -->|"Rebuild ↺"| Assembly
  Assembly -->|"8/8 fitted → Finish build →"| Finish["Completion Slip (#finish)"]
  Finish -->|"Rebuild ↺"| Assembly
  Finish -->|"Keep tinkering / Esc"| Bench
  Finish -->|"View shelf →"| Shelf
```

When switching projects via **Shelf**, `main.js` snapshots the current project's live state into an
in-memory `sessions` `Map` (wires, cable bends, sketch, slider value, part positions, undo stack,
camera pose, notebook fold state, fitted assembly parts, and servo angle) so returning resumes
seamlessly without cross-project leaks.

## 3. 3D rendering & procedural texture pipeline

- **On-demand rendering:** No idle `requestAnimationFrame` loop runs when the user is not
  interacting. `render()` runs only on input events, resizes, or bounded animations (servo travel,
  `230 ms` part seating, `520–1800 ms` interactive product actions, `3 s` completion showcase).
- **Seeded procedural textures (`main.js`):** Desk wood planks (`wood`), cutting mat grid (`grid`),
  Uno R3 silkscreen (`pcb`), breadboard hole matrix (`holes`), desk blueprint (`blueprint`), and
  component pin stamps are drawn onto offscreen HTML5 2D canvases using a deterministic PRNG.
- **Adaptive quality for web & mobile:**
  - `lowSpec = (navigator.hardwareConcurrency || 4) <= 4 || Math.min(innerWidth, innerHeight) < 768`
  - Large procedural textures scale via `ctx.scale(texScale, texScale)` (`0.65×` desktop / `0.5×`
    low-spec), reducing startup pixel work and VRAM by 58–75% without altering drawing coordinates.
  - `PMREMGenerator` and `RoomEnvironment` are disposed immediately after baking `S.environment`.
  - Shadow map resolution adapts (`1024×1024` low-spec / `1536×1536` desktop), `devicePixelRatio`
    is capped (`1.35` / `1.5`), and Assembly Bench updates shadows only when `shadowDirty` is true.
  - `webglcontextlost` and `webglcontextrestored` events pause and recover rendering cleanly.

## 4. Pointer, wire drag & touch system

- **6 px click-vs-drag threshold:** Clicking a part selects it without jarring the camera; dragging
  moves it on the mat (boards carry attached wires with them) with live OBB collision rejection
  (`Space occupied`).
- **3-mode jumper interaction:**
  1. **Drag either plug end** → snaps in screen space to the nearest of 432 sockets (`14 px` radius
     on mouse, `28 px` on touch), drops loose onto open cutting mat space, or swaps plugs if dropped
     on an occupied socket.
  2. **Drag wire middle** → bends a connected wire (endpoints stay fixed), repositions one loose
     end, or slides a completely loose wire across the mat.
  3. **Precision Wires panel (`#wires`)** → dropdown menus grouped by `Uno R3`, `Top/Bottom rails`,
     and `Row a`–`j`, plus a spare jumper inventory tray.
- **Touch visibility:** On touch pointers (`e.pointerType === 'touch'`), `#target` adds `.touch` to
  lift `#pinName` `58 px` above the finger, and adds `.flip` near the top viewport edge so the
  socket label never clips off-screen.
- **Assembly Bench interaction:** Every unplaced part can be fitted either by dragging its 3D tray
  preview onto the glowing ghost mount or by selecting the part and tapping the `+` mount button
  (full keyboard & touch accessibility).

## 5. Motion & accessibility

- **Motion rules:** Interactive CSS transitions target only `transform`, `opacity`, `border-color`,
  and `background-color` (never `transition: all`), use `cubic-bezier(.23, 1, .32, 1)` ease-out
  curves under `230 ms`, and give pressable buttons tactile `:active { transform: scale(.97) }`.
- **Hover gating:** Hover transforms/highlights on Assembly Bench cards are gated behind
  `@media (hover: hover) and (pointer: fine)` to prevent sticky hover states on touchscreens.
- **Reduced motion (`prefers-reduced-motion: reduce`):** Disables CSS transitions, snaps Assembly
  Bench parts immediately to their mounts, skips completion slip entrance animations, and starts the
  completion showcase on its final frame.
- **Keyboard & ARIA:**
  - `N` folds/unfolds the notebook (and dragging parts near the notebook auto-folds it).
  - `Esc` cancels mid-drag, closes open panels, exits Part Inspection, or leaves Assembly/Completion.
  - `Ctrl/Cmd + Z` triggers Undo (up to 60 snapshots covering wiring, bends, inventory, and part moves).
  - Modals use `role="dialog" aria-modal="true"`, trap `Tab` focus where appropriate, and set
    `#bench.inert = true` while open.
  - Audio cues are never the sole feedback channel; every action has visible status text, icons, or
    3D state changes, and sound can be muted via `#mute` / `#assemblyMute`.

## 6. `localStorage` keys

All storage calls are wrapped in `try/catch` with clean in-memory fallbacks when storage is blocked.

| Key | Owner | Format | Purpose |
| --- | --- | --- | --- |
| Collection award keys (in `shelf.js`) | `frontend/shelf.js` | Versioned per `projectId` + `version` | Remembers built shelf inventions across reloads. |
| `little-circuit-muted` | `frontend/controllers/sound.mjs` | `'1'` or `'0'` | Remembers user sound mute toggle across sessions. |

## 7. Open questions / remaining frontend work

- Extract remaining Night Light–specific desk props (blueprint sheet) and board socket registration
  out of `frontend/main.js` into dedicated reusable modules.
- Physical touchscreen phone & low-powered laptop playtest remains open on `CHECKLIST.md` (desktop
  emulation at `390×844` has already passed).
