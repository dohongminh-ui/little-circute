# Little Circuit development log

Minh owns the workbench, interactions, feedback and puzzle progression. Add a dated section for each new feature with files changed, player impact, verification and remaining work. Keep the original prototype playable as a visual reference.

## 2026-12-29 • 01 • Workbench

[Play the current build](frontend/index.html). The [original](prototype/index.html) is preserved. Edit [main.js](frontend/main.js) for Three.js, camera, inspection, cables and effects. Edit [frame.html](frontend/frame.html) for the notebook, controls and Sketch panel. The build generates index.html, so direct edits there will be lost.

For development use Node.js and npm (tested on Node 24). Three.js draws the models in code. A WebGL 2 browser is enough to play. From the little-circuit folder run

```sh
cd frontend
npm ci
npm test
npm run build
python3 -m http.server 5173 --bind 127.0.0.1
```

Open http://127.0.0.1:5173/ and rebuild after source edits. Python is optional for serving the game. The built file opens offline.

## 2026-12-29 • 02 • Mission data

[Night Light](projects/night-light/project.mjs) defines pins, initial wiring, sketch, sensor conversion, sample cases and the final test. [Plant Alert](projects/plant-alert/project.mjs) exercises a different pin pair and comparison with injected moisture values. It has no playable scene yet. The workbench art, clipboard text and room controls remain specific to Night Light.

## 2026-12-29 • 03 • Gameplay checks

[gameplay.mjs](frontend/gameplay.mjs) compares actual outputs with expected examples. A disconnected signal returns PIN_MISMATCH and a null reading. Correct wiring, passing examples and an illuminated LED during the final test complete the repair. A valid but incorrect sketch still runs. The current checker supports a single sensor and a binary output.

## 2026-12-29 • 04 • Sketch preview

Open Sketch and change the comparison. Each row compares the draft LED state against its goal. The serial line reports the applied program. Sample tests ignore wiring so a player can diagnose the code separately. Close discards changes. Apply commits them. Invalid thresholds disable Apply.

## 2026-12-29 • 05 • Verification

- [Four automated tests](frontend/tests/gameplay.test.mjs) passed for wiring choices, rule evaluation, threshold boundaries, final test and the Plant Alert fixture.
- Browser playthrough passed. Click the yellow lead to move it to A0, open Sketch and change the comparison to greater than with 600. Three crosses become three ticks while the live LED stays on. Apply turns it off at 281. Dim the room to 11% and confirm 854, LED on and all three tasks checked. Play again restores the original mismatch.
- Still to test on a physical phone and a low-powered laptop.

## Current priorities

See the [UI and gameplay checklist](CHECKLIST.md) for upcoming tasks and team dependencies.

## 2026-12-29 • 06 • Selection and camera

In frontend/main.js and frontend/frame.html, a click selects a part. Inspect opens a separate view and Esc restores the camera. Drag empty mat to orbit or right-drag to pan. A six-pixel movement threshold separates a click from a drag. Browser check passed for LED selection, inspection and return.

## 2026-12-29 • 07 • Moving parts and undo

Drag either board, the screwdriver or loose resistors on the mat. Jumpers and USB follow board movement. The LED, sensor and installed resistor can be removed. Each detached part opens the circuit and leaves a gold ring at its original position. Drop it back there to reconnect. Undo or Ctrl/Cmd+Z restores a previous placement. Restart clears placement history and resets the puzzle.

Browser checks passed for LED removal and reconnection, moving the Uno with wires attached, undo and restart. Four gameplay tests passed. Board overlap checks are approximate. Loose items and scenery can overlap. There is no arbitrary breadboard routing or interchangeable spare resistor yet. Integrate socket connectivity with Member 2 before accepting other placements.

## 2026-12-29 • 08 • Optional guidance

The notebook states the desired result. Show hint offers a clue without moving wires or changing brightness for the player. Click the yellow lead to toggle its input for now. Keep future puzzles open to multiple valid solutions. Next up is manual wire placement.

## 2026-12-29 • 09 • Jumper placement

[main.js](frontend/main.js) registers 32 Uno header sockets and 400 breadboard holes at the rendered locations. Drag a plug or the nearer half of a wire. A ring and name identify the nearest socket. Release in empty space or press Escape to cancel. Moving either board redraws all five jumpers. A drop onto an occupied jumper socket exchanges the two plugs, shown as Swap before release. Undo restores both ends. This supersedes the yellow wire toggle in section 08.

## 2026-12-29 • 10 • Precision controls

[frame.html](frontend/frame.html) adds Wires. Click any wire to select it, then change End 1 or End 2. Both menus offer all 432 sockets. Sketch now accepts A0 through A5. The original scene and initial fault are preserved.

## 2026-12-29 • 11 • Wiring feedback

[wiring.mjs](frontend/wiring.mjs) traces bidirectional jumpers, groups of five holes, four independent rails and common grounds. [Night Light wiring](projects/night-light/wires.mjs) defines the jumper colors, initial connections and simplified circuit contacts. The notebook reports missing power, missing signal, open LED path or a detected supply short. Errors stay in place.

This is temporary connectivity logic for Member 2. The sensor and LED circuit use fixed contact groups. Component leg occupancy, electrical damage, current, wire length and collision physics are outside this model. The six raised ICSP posts are decorative. Only the five existing jumpers can be moved. No loose cable ends are saved.

## 2026-12-29 • 12 • Verification

Seven automated tests passed with npm test in frontend. Browser checks passed for dragging yellow from A1 to D5 (no signal), D5 to A0 (signal restored), green from a26 to a lower rail (LED path open), undo, swapping yellow with 5V using Wires, undo, applying greater than 600, dimming to complete the repair, and resetting. The browser picker showed 432 destinations. Physical touchscreen testing remains open.

## 2026-12-29 • 13 • Planning

Added CHECKLIST.md and linked it from the README. Replaced the outdated next-work list. Gameplay is unchanged.

## 2026-12-29 • 14 • Detachable jumpers

[Workbench](frontend/main.js) and [connectivity](frontend/wiring.mjs) now distinguish socket IDs, loose ends with mat coordinates and stored wires. A wire conducts only when both ends are plugged in. Drop onto free mat space to unplug, press Esc while dragging to cancel, or choose Loose in either endpoint menu. Dropping outside the mat without a target cancels. Loose plugs stay in place as the boards move. Undo restores the previous endpoints and completion state. Wider plug targets help avoid grabbing components underneath.

## 2026-12-29 • 15 • Inventory and reuse

[Wires panel](frontend/frame.html) lists available colors. [Night Light](projects/night-light/wires.mjs) supplies six spare jumpers in addition to the five installed ones. Select a color to place a loose jumper on the mat. Return any jumper to inventory, including a connected one. Undo reverses both actions. Restart restores the initial supply. This replaces the five-wire limitation in section 11.

## 2026-12-29 • 16 • Verification

- Build succeeded and all ten automated tests passed, including isolated loose contacts, spare substitution, swaps and placement.
- Browser checks covered detaching both ends of yellow, moving the Uno without moving the loose wire, undoing a ground disconnect, adding and returning wires with undo, storing all eleven, reusing yellow and restarting.
- Completed Night Light with a blue spare from A0 to j9, greater than 600 and the room dimmed. The original yellow lead was in inventory.
- Dense sockets are still easier to select with zoom or the Wires menu. Physical touchscreen and Esc mid-drag were not tested. Cables use drawn curves without collision or length simulation. Inventory resets on reload.

## 2026-12-29 • 17 • Wire selection

Click a plug or cable to ring both ends and label their current sockets or Loose. The numbered labels follow the camera and give no answer hints. Click empty space or press Esc to clear them. Selecting a wire leaves the bench visible. Open Wires to edit that selection or choose another jumper. This replaces automatic panel opening from section 10. See [main.js](frontend/main.js) and [frame.html](frontend/frame.html).

## 2026-12-29 • 18 • Dragging the middle

[Wire movement](frontend/wiring.mjs) keeps plugged ends fixed. With both ends plugged in, dragging the middle sets a bend relative to the endpoints. With one loose end, only that end moves. With both loose, the whole jumper slides together. Drag a plug directly to change its socket. Undo restores the previous placement and bend. Reconnecting a plug resets that wire’s bend. Routing uses a single curve adjustment without collision physics.

The build and all 12 automated tests passed. Browser checks covered green D9 and a26 labels, inventory selection, bending with both plugs fixed, undo, removing one yellow plug, moving its loose end and sliding a blue spare across the mat. Physical touch input remains untested.

## 2026-12-29 • 19 • Collapsible notebook

Use the arrow or N to fold the notebook and click its progress tab or press N to reopen it. Dragging near the open paper automatically folds it. The tab updates as objectives change. Inspection temporarily shows part details and restores the previous notebook state on return.

## 2026-12-29 • 20 • Placement checks

[Placement code](frontend/placement.mjs) checks oriented rectangles on the mat. Boards, loose components, the screwdriver, loose plugs and desk props reserve space. A blocked component lifts above the obstacle and displays Space occupied. Releasing returns it to its former position. Original mounting sockets still accept their parts. Adjusted initial breadboard and screwdriver spacing to accommodate their footprints.

The build and 14 automated tests passed. Browser checks covered the toggle, N, automatic folding, live progress after rewiring, inspection return, valid breadboard movement and blocked drops against a resistor, driver, pencil and board. These are approximate tabletop checks. Wires may cross objects, and a low camera angle may still obscure a part. Touchscreen testing remains pending.

## 2026-12-29 • 21 • Project shelf

[Catalog](projects/catalog.mjs) and [shelf scene](frontend/shelf.js) add a wood cabinet, three original 3D models and selectable project briefs. Choose Night Light to play or inspect the Plant Alert and Smart Bin previews. Shelf returns to the cabinet. Resume restores the existing live bench during the same page session. No separate project scene runs for a preview.

## 2026-12-29 • 22 • Earned lamp

Completing Night Light lights the cabinet model and places a small working lamp at the back of the bench. The keepsake responds to room brightness independently of subsequent repairs. The browser stores a completion flag by project ID and version, with session-only fallback. Restart does not revoke an earned lamp. Unfinished work is not persisted across reloads. The [team handoff](docs/Project-shelf-handoff.md) proposes a server contract for Member 4. The three original DOCX briefs are unchanged.

## 2026-12-29 • 23 • Verification

Build and 16 automated tests passed. Browser testing over local HTTP covered all three selections, preview restrictions, a changed A1 sketch, shelf return and resume, a dark-room repair, collection count and persistence after reload. Verified the adjusted cabinet layout on desktop. The offline file was rebuilt but not directly browser-tested in this pass. Touch and narrow layouts remain to verify.

## 2026-12-29 • 24 • Member 4 brief

Updated the [backend DOCX](docs/Member-4-Backend-and-AI-assistance.docx) and checked all three rendered pages. Page 3 specifies the proposed progress payload, earned flags, stale saves, session isolation and acceptance tests. The previous shelf handoff is now included in the brief. No backend service was deployed.

## 2026-12-29 • 25 • Plant Alert

Plant Alert is playable from the shelf. Its [project](projects/plant-alert/project.mjs) and [wiring](projects/plant-alert/wires.mjs) drive the shared checker. The simulated moisture probe reads A2. The LED starts on D9 while the sketch writes D6. The player reroutes the wire, lowers the warning threshold and dries the soil. The plant and soil change appearance as the slider moves. Both projects show their live pin, reading and LED state in the notebook. Lesson text and tasks live in [lessons.mjs](projects/lessons.mjs).

## 2026-12-29 • 26 • Separate attempts and rewards

Switching via Shelf keeps each project's wiring, routes, applied sketch, sensor setting, placements, camera, notebook state and undo history in page memory. Selections clear on switch. Completed projects earn separate keepsakes and local flags by version. Browser reload starts fresh attempts. Smart Bin remains a preview.

## 2026-12-29 • 27 • Playthrough

All 18 tests passed. In a separate browser origin, moved the green lead to D6 and applied a limit of 300. Switched to Night Light, confirmed its original fault and empty undo history, and earned the lamp. Resumed Plant Alert at 500 with the corrected wiring and rule, earned the plant at 200 and verified the LED switched off again at 500. Both awards survived restarting the plant and reloading the shelf. Physical touchscreen validation and backend synchronization remain open.

## 2026-12-29 • 28 • Smart Bin

The third shelf item is playable. Its [lesson](projects/smart-bin/project.mjs) and [seven jumpers](projects/smart-bin/wires.mjs) model a D7 trigger, D8 echo and D5 servo command. The player repairs an incorrect output connection and comparison, then tests the lid at near and far distances. The slider supplies simulated centimetres. The sketch uses a game helper for the distance reading.

## 2026-12-29 • 29 • Animation and file organization

The [bin model](frontend/models/smart-bin.js) rotates the lid and servo arm around the same hinge. The [controller](frontend/controllers/servo.mjs) advances at 140 degrees per second, supports reversal and waits for the actual endpoints before granting credit. A disconnected drive stops motion. Shelf navigation preserves stage and angle in page memory. Completion earns a miniature bin and a versioned collection flag.

The [sketch UI](frontend/controllers/lesson-ui.js), [shared wire inventory](projects/inventory.mjs) and [test suites](frontend/tests/) now have dedicated files. See the README source layout before adding another project.

## 2026-12-29 • 30 • Verification

The build and all 22 automated tests passed. In the browser, a green wire on D6 left the servo idle. D5 and the corrected rule opened the lid at 5 cm. Verified intermediate travel, the 80° stop, switching through both other projects, resuming at 80°, then closing to 0° at 74 cm. The shelf kept the award after reload. The game models distance and hinge motion without physical echo timing, torque or power consumption.

## 2026-12-29 • 31 • Repair notes and optional help

[Repair notes](frontend/controllers/repair-notes.mjs) explain the applied pin, comparison and threshold. The notebook gives an observation first and a targeted suggestion on request. A disconnected input has no reading. A connected dry probe can legitimately read zero. Notes compare two observations from the working circuit or use clearly labeled sample tests if the pair is incomplete.

## 2026-12-29 • 32 • Finished inventions

The [3D showcase](frontend/models/showcase.js) reuses the shelf models and servo hinge. At dusk the lamp glows. Water drops fall, the plant lifts its leaves and the alert goes dark. The bin opens, catches paper and shuts. The [completion controller](frontend/controllers/completion.js) opens once per successful attempt, offers replay and returns to the unchanged bench or shelf. Reduced motion starts on the final frame. The stamped slip lives in [UI](frontend/ui/) and the shelf recognizes a full collection.

## 2026-12-29 • 33 • Verification

The build and 27 tests passed, including [five repair note tests](frontend/tests/completion.test.mjs). Completed all three projects in a desktop browser. The lamp compared 281 and 939, the plant compared 0 and 500, and the bin reported 80° at 2 cm and 0° at 80 cm. Checked replay, continued play, reopening notes, Escape and all three awards after reload. Rebuilt Plant Alert with a threshold of 275 and confirmed the lamp on the probe goes dark after watering. Beginner playtests and physical touchscreen checks remain open.

## 2026-12-29 • 34 • Product assembly bench

Added a 3D [assembly bench](frontend/assembly/bench.js), [product housings](frontend/assembly/products.js), [fitting rules](frontend/assembly/fitting.mjs) and [assembly UI](frontend/ui/assembly.html) between circuit testing and completion. After passing a project's live circuit tests, players fit six physical parts into the device housing in dependency order by dragging from the 3D parts tray or selecting a part and tapping its `+` mount, with undo fit, rotation and a live product trial slider before finishing the build.

Fixed duplicate DOM IDs (`#trayTitle` and `#deviceName` collided with [frame.html](frontend/frame.html), which had blanked assembly headings and broken the Wires inventory count) and switched the parts tray from `<aside>` to `<div id="tray">` so it no longer inherited the opaque notebook styles covering the 3D part previews. Added [three assembly and template tests](frontend/tests/assembly.test.mjs).

## 2026-12-29 • 35 • Verification

The build and all 30 automated tests passed (`npm test` and `npm run build` in `frontend/`). Browser verification across Night Light, Plant Alert and Smart Bin confirmed all three housings, dependency blocking, 3D tray previews, Undo fit, live product trial sliders, returning to the circuit and resuming, Finish build to the completion slip, shelf awards and the Wires panel with zero console errors. Beginner playtests and physical touchscreen checks remain open.

## 2026-12-29 • 36 • Ground-up 8-part product assemblies

Redesigned all three inventions in [products.js](frontend/assembly/products.js) from 6-part add-ons on a pre-built base into full 8-part ground-up hardware builds starting from an empty cutting mat:
- **Night Light:** Weighted base, Uno R3 board with M3 screws, wiring harness + 220Ω resistor, brass gooseneck stem, vented housing, LDR sensor bezel, LED emitter & frosted diffuser, spun enamel shade with reflective liner and finial.
- **Plant Alert:** Terracotta pot & drip saucer, weatherproof electronics bay & gasket, Uno R3 board, D6 alert LED & harness, potting soil with perlite, rooted seedling, dual-prong moisture probe & cable, splashproof faceplate.
- **Smart Bin:** Weighted base & inner frame, outer bin shell, Uno R3 board, HC-SR04 ultrasonic sensor & ribbon, servo motor & mounting bracket, hinged domed lid & pivot, servo linkage arm, louvered rear access cover.

Upgraded [bench.js](frontend/assembly/bench.js), [assembly.html](frontend/ui/assembly.html) and [assembly.css](frontend/ui/assembly.css) with 3D translucent ghost mount silhouettes when a ready part is selected, `230ms` ease-out physical insertion animations along each part's real mount axis (respecting `prefers-reduced-motion`), a progress bar, and distinct locked/ready/fitted tray states. Updated [assembly.test.mjs](frontend/tests/assembly.test.mjs) to cover all three 8-part build graphs. Rebuilt `frontend/index.html`, passed all 30 tests, and verified all three 8-part builds end-to-end in the browser with zero console errors.

## 2026-12-29 • 37 • Rebuild button, product details & live interactivity

Added **Rebuild ↺** buttons on both the [Assembly Bench](frontend/ui/assembly.html) (`#rebuildParts`) and the [Completion Slip](frontend/ui/completion.html) (`#rebuildFromSlip`) so players can tear down and replay the 8-part build anytime while keeping their repaired circuit and earned shelf award.

Added richer hardware details to all three builds in [products.js](frontend/assembly/products.js) (braided power cord, rotary brass switch, glowing filament core and warm light pool on Night Light; decorative clay bands, soil moisture sheen, flower bud, water droplets and nameplate on Plant Alert; stainless foot pedal, upper collar, side carry handles, inner liner rim, clevis pin and pulsing sonar rings on Smart Bin). Added interactive built-product controls in [bench.js](frontend/assembly/bench.js): **Toggle Day / Night** (with dynamic room dimming), **Water / Dry plant** (animated falling droplets), **Wave hand 👋** (animated ultrasonic ping + lid cycle), **X-ray shell** cutaway mode, direct 3D click-to-trigger, vertical camera tilt and scroll zoom. Rebuilt `frontend/index.html`, passed all 30 tests, and verified Night Light and Smart Bin end-to-end in the browser with zero console errors.

## 2026-12-29 • 38 • Web optimization, sound controls & mobile polish

Optimized WebGL startup and web delivery in [main.js](frontend/main.js), [bench.js](frontend/assembly/bench.js), [frame.html](frontend/frame.html) and [build.cjs](frontend/build.cjs):
- Scaled procedural canvas textures (`wood`, `grid`, `pcb`, `holes`, `blueprint`) via `ctx.scale()` (`0.65×` desktop / `0.5×` low-spec or mobile) and tuned wood grain strokes, cutting startup pixel work by ~58–75% and reducing GPU VRAM usage while keeping proportions identical.
- Disposed `PMREMGenerator` and `RoomEnvironment` immediately after generating `S.environment`, removed unused `sun` shadow map setup, added adaptive shadow map sizing (`1024` low-spec / `1536` desktop) and DPR caps (`1.35` / `1.5`), gated `R.shadowMap.needsUpdate` on actual 3D scene changes in Assembly Bench, and hoisted per-frame color allocations.
- Added WebGL unavailable fallback message, `webglcontextlost`/`webglcontextrestored` recovery, meta description/theme-color, inline SVG favicon (zero `/favicon.ico` 404s), and CSS minification in [build.cjs](frontend/build.cjs) (`index.html` is 623 KB uncompressed / 172 KB gzipped).

Completed checklist polish:
- Added [sound.mjs](frontend/controllers/sound.mjs) with synced Mute/Unmute controls (`#mute` in the workbench header and `#assemblyMute` on the Assembly Bench, persisted in `localStorage` with safe fallback).
- Lifted `#pinName` higher above touch pointers (`.touch` + top-edge `.flip`) with a wider `28px` touch snap radius.
- Replaced hardcoded Night Light defaults in [frame.html](frontend/frame.html) and added project-specific `boardDesc` entries in [lessons.mjs](projects/lessons.mjs) and [smart-bin/project.mjs](projects/smart-bin/project.mjs) so inspecting the Uno R3 matches the active project.
- Darkened the right-side scrim on `#finish` in [completion.css](frontend/ui/completion.css) for cleaner repair slip contrast, and ensured `#assemblyTitle h1` stays visible on `< 500px` mobile screens.
- Added [web-polish.test.mjs](frontend/tests/web-polish.test.mjs) (33/33 tests pass) and verified desktop + mobile portrait (`390×844`) layouts in Chromium with zero console or network errors.

## 2026-12-29 • 39 • Industrial 3D craft & Assembly Bench polish

Upgraded all three 8-part builds in [products.js](frontend/assembly/products.js) with higher mechanical & industrial detail:
- Shared micro-hardware: hexagonal brass M3 standoffs, slotted Philips M3 screws with brass washers, DuPont/JST connector plugs, `LatheGeometry` profiles, `TorusGeometry` rolled trim rings, and canvas-stamped metal maker badges (`NIGHT LIGHT · 01`, `DRY ◄ · ► WET`, `SMART BIN · 03`).
- **Night Light:** Stepped lathed base, knurled rotary dimmer, ribbed cord strain-relief & molded plug, mini screw terminal block, 12-fin radial aluminum heatsink, glowing Edison filament loop inside a lathed pear-shaped frosted bulb, and flared lathed enamel shade with vented brass chimney and turned finial (both outer shade and white porcelain liner turn translucent in X-ray mode).
- **Plant Alert:** Lathed terracotta pot & saucer, neoprene gasket & cable gland, Fresnel amber beacon dome, mounded aerated soil bed, multi-petal golden blossom crown, silicone rim clip, and brass lens bezel.
- **Smart Bin:** Corner bumpers, ribbed stainless foot pedal bar, inner liner collar with chrome bail handles, fluted cabinet walls, HC-SR04 quartz crystal canister, detailed micro-servo gearbox + L-bracket, sculpted lid with twin brass hinge knuckles, and 3-piece crank horn + threaded brass push-rod + clevis pin linkage.

Polished [bench.js](frontend/assembly/bench.js), [assembly.html](frontend/ui/assembly.html), and [assembly.css](frontend/ui/assembly.css) with 3-point studio rim lighting, CAD wireframe edge outlines on ghost mounts, a floating 3D directional insertion arrow, part category pills (`CHASSIS`, `ELECTRONICS`, `WIRING`, `MECHANICS`, `OPTICS`, `SENSING`, `BOTANICAL`, `ENCLOSURE`), hover preview spin, and a golden `#snapRing` pulse on fit. Rebuilt `frontend/index.html` (177 KB gzipped), passed all 33 tests, and verified all three builds + mobile (`390×844`) heading visibility in Chromium with zero console errors.

## 2026-12-29 • 40 • Realistic IRL IoT build mode, Blueprint & 3D Guide

Added a full **Build IRL (from scratch)** workflow (default on the Project Shelf alongside **Quick repair**) so players assemble and wire every IoT component on the breadboard just like real-world Arduino prototyping:
- **Start mode picker** (`#modeIrl` / `#modeRepair` in [shelf.js](frontend/shelf.js) & [frame.html](frontend/frame.html)): In **Build IRL**, each project's hardware components (`Light sensor` / `Moisture probe` / `Ultrasonic sensor`, `220Ω resistor`, `LED` / `Smart Bin servo rig`) start unmounted along the front mat with gold target rings on the breadboard and `0` wires connected. Clicking an unmounted component offers **Seat on board** (`#seatNow`) in addition to dragging onto its breadboard ring.
- **Interactive IoT Wiring Blueprint** ([iot-guide.mjs](frontend/controllers/iot-guide.mjs), [blueprint.html](frontend/ui/blueprint.html), [blueprint.css](frontend/ui/blueprint.css)): Live SVG schematic (`UNO R3` / `UNO R3 / BUS` ↔ `BREADBOARD`), real-time hardware seating status (`✓ Seated` / `○ On mat`), color-coded required connections (`✓ Connected` / `○ Open` via electrical net-equivalence), an IRL engineering concept note, and **Highlight next step on bench**.
- **Toggleable 3D Live Guide / Highlight** (`#guideBtn`, `#guideBar`, `#guideMarkers` in [main.js](frontend/main.js)): Draws a glowing cyan 3D arc and pulsing floating beacons between either the unmounted component and its breadboard seat, or the exact `From` and `To` sockets for the next missing wire, with `Select part` / `Seat now` / `Grab wire` / `Place wire` / `Open Sketch` helpers (reusing loose wires of matching color before pulling from inventory).
- Added [iot-guide.test.mjs](frontend/tests/iot-guide.test.mjs) (37/37 tests pass), expanded the duplicate DOM ID guard to include `blueprint.html`, rebuilt `frontend/index.html` (~183 KB gzipped), and verified both Night Light IRL Build and Smart Bin Quick Repair end-to-end in Chromium with zero console errors.

## 2026-12-29 • 41 • Calm, player-driven IRL bench (removed hand-holding)

Acted on playtest feedback that the neon-cyan guide arc, top guide banner, and auto-place buttons were too hand-holding and clashed with the warm workshop mood:
- Projects now open onto a clean, uncluttered workbench with **zero active highlights or tutorial banners** by default — players explore, inspect parts, open **Blueprint** when they want the schematic, and wire circuits themselves.
- Removed the cyan 3D laser arc, `#guideBar`, and auto-solve (`Seat now` / `Place wire`) buttons.
- Replaced them with an opt-in **Peek** (`#guideBtn` / `Peek next pins on bench` in Blueprint) that gently highlights only the relevant warm-amber pin ring(s) and auto-clears as soon as that single step is completed.

## 2026-12-29 • 42 • Full team module integration, board refactor & pre-demo verification

Completed the remaining engineering and pre-demo checklist items across the repository:
- **Shared contracts & fixtures:** Added [contracts.mjs](shared/contracts.mjs) (`FAULTS`, `UNO_R3` pin schema) and [fixtures.mjs](shared/fixtures.mjs) for Night Light, Plant Alert, and Smart Bin.
- **Electronics simulation (`simulation/`):** Built [simulation/index.mjs](simulation/index.mjs) (`sample`, `resolveOutputs`, `contactsForColumns`, bidirectional `trace`) and [simulation.test.mjs](simulation/simulation.test.mjs), then wired [frontend/wiring.mjs](frontend/wiring.mjs) directly to it.
- **Arduino runtime (`runtime/`):** Built [runtime/index.mjs](runtime/index.mjs) (`validateProgram`, `runStep`, `previewWrite`) and [runtime.test.mjs](runtime/runtime.test.mjs), then wired [frontend/gameplay.mjs](frontend/gameplay.mjs) directly to it.
- **Backend & versioned session sync (`backend/` + `frontend/controllers/sync.mjs`):** Built [backend/store.py](backend/store.py) (SQLite transactional store with monotonic `earned` merge & stale revision rejection + staged/fallback `HintService`), [backend/app.py](backend/app.py) (FastAPI), [backend/hints.json](backend/hints.json), [backend/test_backend.py](backend/test_backend.py), and [frontend/controllers/sync.mjs](frontend/controllers/sync.mjs) for offline-first reload restoration and optional `/api/progress` sync.
- **Board geometry extraction:** Extracted Uno R3 + Breadboard 3D geometry and all 432 socket registrations from `main.js` into [frontend/models/boards.js](frontend/models/boards.js).
- **Verification:** **52/52 automated tests pass** (`40` frontend/integration + `8` simulation/runtime + `4` Python SQLite backend), `frontend/index.html` rebuilt cleanly, and Chromium verified both Night Light repair paths (`A0` wire move + `A1` sketch edit), all 4 fault recoveries without restarting (wrong digital pin, missing power/supply fault, loose plug, occupied socket swap + Undo), zoom checks, and Plant Alert reload persistence with zero console errors. Only human playtesting, physical device checks, and recording the demo video remain on [CHECKLIST.md](CHECKLIST.md).

## 2026-12-29 • 43 • Game UI/UX skill & tactile craft polish

Created a reusable workspace skill at `.agents/skills/game-ui-ux/SKILL.md` (with `references/foley-and-feel.md`) based on diegetic workbench craft (*Assemble with Care*, *Unpacking*, Zachtronics) and Steve Swink's *Game Feel*, then applied it to Little Circuit:
- **Synthesized material foley & haptics ([sound.mjs](frontend/controllers/sound.mjs)):** Distinct Web Audio cues for `pick`, metallic pin `plug`, mat `unplug`, two-stage `seat`, muted wooden `blocked` knock, 2-note `upload`, pentatonic `fit(i)` progression across the 8 assembly parts, and a warm major-triad `complete` chord, plus progressive-enhancement mobile vibration.
- **Tactile workbench feedback ([main.js](frontend/main.js), [frame.html](frontend/frame.html)):** Magnetic gold seat ring scaling/brightening on component hover, warm-gold `#benchSnap` ripple on plug/seat commits, diegetic LED status dot inside `#soilRead` (amber active / terracotta fault / olive idle) with `tabular-nums`, quiet `#irlMeta` (`Parts X/Y · Wires X/Y`) in the notebook during IRL builds, and subtle header dividers (`.hSep`).
- **Verification:** **52/52 tests pass** (including mute checks for all 9 `audio.fx` foley methods), `frontend/index.html` rebuilt (`186 KB` gzipped), and Chromium verified Night Light IRL Build and Smart Bin Quick Repair with zero console errors (plus tightened `#soilRead` spacing so `A0 No signal · LED open` fits cleanly without overflow).

## 2026-12-29 • 44 • Realistic screw-by-screw fastening, internal motor/sensor wiring & live code trace

Rebuilt the Assembly Bench around a unified mechanical–electrical–code causal engine ([build-engine.mjs](frontend/assembly/build-engine.mjs), documented in [docs/realistic-build-spec.md](docs/realistic-build-spec.md) and `.agents/skills/game-ui-ux/SKILL.md`) so every current and future invention teaches real hardware engineering:
- **Screw-by-screw fastening:** Load-bearing Uno R3 boards, Smart Bin servo bracket bolts, servo horn spline screw, Plant Alert splash faceplate, and Smart Bin access cover start with backed-out M3 screws that visibly spin and drive flush with ratcheting screwdriver foley (`audio.fx.screw()`). Dependent parts stay locked until screws are torqued flush.
- **Real internal motor, sensor & LED wiring:** Students connect internal leads pin-by-pin (`5V`, `GND`, sensor `AO`/`TRIG`/`ECHO`, and `D9`/`D6`/`D5 PWM`) inside each housing — including Smart Bin's 3-wire servo motor (`5V`, `GND`, `D5 PWM`) so students see how the motor is actually powered and commanded to lift the lid.
- **Educational "Why?" + Live Code + 3D Signal Pulse:** Every part includes an engineering `why` explanation; finished builds display live-highlighted Arduino `if`/`else` execution (`#liveCode`), the full physical `#signalChain`, and a glowing 3D signal pulse riding down the wired control lead in **X-ray shell** mode.
- **Verification:** **53/53 tests pass** (`41` frontend/build-engine + `8` simulation/runtime + `4` Python SQLite backend), `frontend/index.html` rebuilt (`192 KB` gzipped), and fixed the first-frame negative rAF timestamp clamp in `setSignalPulse`, rapid screw-click handling, and `#liveCode` width.

## 2026-12-29 • 43 • Gemini + GPT Co-Engineering & "The Maker's Mark" Game UI/UX

Collaborated across Gemini (3D mechanical/visual hardware, bindings & live playtesting) and GPT via Codex CLI (engineering audit, build/diagnostic engine, unit tests & tactile Game UI/UX surfaces) in two structured rounds:

- **Realistic Hardware & Electrical Integrity Upgrades:**
  - Pin-consistent internal assembly wiring matching the student's breadboard sketch (`A0`–`A5` / `D8`–etc.), 4 separate HC-SR04 wires (`VCC`, `GND`, `TRIG`, `ECHO`), explicit LED cathode return leads + Plant Alert 220Ω axial resistor, and audited physical build dependencies in [products.js](frontend/assembly/products.js).
  - Exact membership validation + saved-state sanitization (`sanitizeBuildState`), mechanical `couple` actions (`coupleMechanism` / `uncoupleMechanism`), interactive 3-step `buildExecutionSteps` with boundary condition callouts, and `g++`-validated full `.ino` sketches in [build-engine.mjs](frontend/assembly/build-engine.mjs).
  - Priority power-short fault diagnostics (`detectPowerShort` + offending jumper isolation) in [iot-guide.mjs](frontend/controllers/iot-guide.mjs) and [main.js](frontend/main.js).
  - Smart Bin mechanical showpiece: true articulated servo crank + push-rod + lid clevis linkage with pre-coupling uncoupled servo test (`#taskTestServo`) and live `Uncouple rod` / `Couple rod` toggle, 3D animated Phillips screwdriver, and persistent non-restarting signal/actuator loops in [bench.js](frontend/assembly/bench.js).

- **Tactile Game UI/UX ("The Maker's Mark", documented in [game-ui-ux-design.md](docs/game-ui-ux-design.md)):**
  - Added [materials.css](frontend/ui/materials.css) (inlined first by [build.cjs](frontend/build.cjs)) unifying oak rims, felt wells, machined brass rivets, bakelite keycaps, enamel verbs, stitched parchment, recessed LCD multimeter bezels, and square-cut cyanotype blueprints.
  - Upgraded Shelf brass nameplates + perforated job ticket + physical mode rocker ([frame.html](frontend/frame.html), [shelf.js](frontend/shelf.js)), independent docked LCD multimeter (`#soilRead`), Arduino pocket folio (`DRAFT` badge + Serial Monitor), oak-and-felt Assembly Dock with Work Order tool badges/pips and Brass Test Rig (`Output history · steps` SVG, step-through debugger, threshold tuner, 3-detent `Solid / Cutaway / Signal` selector), Cyanotype Blueprint ([blueprint.css](frontend/ui/blueprint.css)), and double-rule Bench Inspection Certificate (`PASSED · BENCH CERTIFIED` stamp + honest observed vs sample labels + `Next mission →` in [completion.js](frontend/controllers/completion.js) / [repair-notes.mjs](frontend/controllers/repair-notes.mjs)).
  - Added pure snapshot-diff earned milestone feedback ([bench-feedback.mjs](frontend/controllers/bench-feedback.mjs)) and new tactile Web Audio foley cues (`supply`, `sensor`, `short`, `clear`, `couple`, `certify`) in [sound.mjs](frontend/controllers/sound.mjs).

- **Verification:** All **62 / 62 automated tests pass** (`50` frontend including [feedback.test.mjs](frontend/tests/feedback.test.mjs), `8` simulation/runtime, `4` Python backend), `frontend/index.html` rebuilt offline (`~203 KiB` gzipped), and end-to-end Chromium playtesting across Shelf → Workbench → Cyanotype Blueprint → Arduino Folio → Smart Bin 8-part Assembly Bench → Brass Test Rig → Bench Inspection Certificate passed with **0 console errors**.

## 2026-12-29 · Workbench test controls and project ticket
- Updated frontend/frame.html, shelf.js, main.js, controllers/lesson-ui.js, build.cjs and ui/tester.css. Grouped mode and start controls; moved the meter off mobile wiring and marked the first incomplete goal. Gemini reviewed feedback and tool grouping.
- controllers/conditions.mjs maps sample goals to nearest reachable slider positions, not fabricated readings; tests/conditions.test.mjs covers all three projects.
- 59 JS + 4 Python tests passed. Chromium desktop and 390×844 touch emulation reached assembly via Quick repair with no console errors. Checked moisture and distance presets on desktop. Final certificate screenshot timed out on the rebuilt version; physical device and beginner testing still open.
## 2026-12-29 · One question at a time
- frontend/frame.html, main.js, ui/tester.css, controllers/objective.mjs: replace the full checklist with a single current objective and milestone marks. Keep input pin and device separate. Hold saves a comparison sample without freezing the live simulation. No changes to the wire model, runtime, pass conditions or physical assembly.
- Playtest audit (design judgement, 1–5): world 4, agency 4, tactile feedback 4, hierarchy 3, error clarity 3 before this pass. Reduced competing objectives, made missing input distinct from LED off, and added player-controlled comparisons.
- tests/objective.test.mjs plus existing suites: 62 JS, 4 Python pass. Local Chromium: 1366×768 quick repair through certificate (281 off, 854 on), 390×844 emulated taps through assembly entry. Hold retained its reading after changing conditions. No page or console errors. Physical-device and first-time player testing still open.
## 2026-12-29 · Repair counter, visual pass
- New original robot mark, striped fascia, pegboard, sage mat, ink-outline controls and cream job cards. Nunito and its OFL embedded in offline build. Files: frontend/frame.html, build.cjs, shelf.js, main.js, ui/shop.css, ui/nunito.woff2, ui/Nunito-LICENSE.txt, ui/assembly.html, assembly/bench.js.
- GPT implemented; Gemini reviewed desktop and touch screenshots, requested more room and contrast. Portrait notebook defaults closed, repair view zooms in, assembly camera tilts down and parts tray folds. A0 → A1 preserved as an actual repair. Gemini approved second screenshot review.
- Desktop Night Light quick repair through certificate (281 off / 854 on); mobile 390×844 emulation through assembly, tray hide/show and notebook toggles. JS and Python suites passed. No change to scoring or electrical rules. Physical phone and first-time player testing still open.
