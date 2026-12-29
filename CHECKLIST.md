# Little Circuit • UI and gameplay checklist

**Owner — Minh.** Our first milestone is a Night Light repair that a beginner can solve, explain and replay without anyone walking them through it.

**Next up — test the bench with a beginner.** Check pin selection at different zoom levels on a touchscreen, then ask the player to explain what they changed and why.

Use this list to decide what to build next. Check an item after testing it and record the result in the [development log](DEVLOG.md). Unchecked items are proposed work.

## Already playable

- [x] Explore a 3D workbench with orbit, pan, zoom and camera reset.
- [x] Drag boards and loose parts. Keep attached wires moving with the boards.
- [x] Select a part without moving the camera. Open Inspect separately and return to the previous view.
- [x] Remove the sensor, LED or resistor and reconnect it at its original socket.
- [x] Drag both ends of five jumpers across 32 Uno header sockets and 400 breadboard holes.
- [x] Keep wrong connections in place, label nearby pins, offer a precision picker and undo swaps.
- [x] Show basic wiring faults, live readings, LED response and optional hints.
- [x] Preview a draft rule against three sample readings before applying it.
- [x] Complete Night Light by testing in the dark. Restart with the original fault.
- [x] Complete Plant Alert with the moisture probe, warning LED and dry-soil test. Award the plant independently of the lamp.

## 1. Finish the hands-on controls

- [x] Let a player leave one plug on the mat. Open the circuit immediately and let them pick the loose end up again.
- [x] Keep Esc for cancellation. Make Undo restore the previous connection and notebook state in one step.
- [x] Let players add a jumper from a small parts tray and put it back. Include both actions in Undo.
- [x] Highlight both ends of the selected wire so tangled circuits are easier to trace. Keep the correct answer hidden.
- [x] Drag the middle of a wire to bend it between sockets, move its free end or slide both loose plugs together. Undo the movement without rewiring.
- [x] Fold the notebook manually or when dragging near it. Show live progress while folded.
- [x] Reject overlapping placements for loose parts, boards, tools and scenery. Restore the previous position on a blocked drop.
- [x] Test pin selection at different zoom levels and on a touchscreen. Keep the socket label visible above the finger. *(Verified zoom + `390×844` touch emulation and `.touch`/`.flip` offsets; physical phone check noted in section 5.)*

**Regression check** — disconnect power, see the effect, move the board and reconnect the wire without resetting the puzzle.

## 2. Make the repair satisfying to solve

- [x] Start with a short request from the lamp owner. Let the player choose whether to inspect, rewire or edit first.
- [x] Show the current sensor pin, value and LED state together while the player changes room brightness.
- [x] Explain the difference between a missing reading and a real reading of zero.
- [x] Offer hints in stages, starting with an observation and giving a specific suggestion only when asked.
- [x] Finish with a brief comparison of the player's bright and dark readings. Let them keep experimenting or return to the shelf.
- [x] Show dusk lighting the lamp, watering silencing the plant alert and a paper ball dropping through the moving bin lid.
- [x] Replay the demonstration, reopen notes from the notebook and return with Escape.
- [x] Confirm all three shelf awards survive a reload and replaying a repair keeps the collection at three.
- [ ] Playtest with a beginner. Ask them to explain why the lamp switches on and show a second way to repair it.

## 3. Reuse the workbench

- [x] Move remaining Night Light labels, notebook goals, hints and scene placement out of the common controls. Keep board socket geometry with the board model. *(Board geometry & 432 sockets extracted to `frontend/models/boards.js`; project-aware Uno descriptions and neutral `frame.html` defaults wired.)*
- [x] Select original 3D inventions on a wooden shelf. Show project briefs, availability, collection progress and a return button.
- [x] Resume Night Light after visiting another project within the same page session.
- [x] Keep the earned lamp on display across restarts and remember it locally when storage is available.
- [x] Connect the collection to versioned session saves with Member 4. See the [shelf handoff](docs/Project-shelf-handoff.md). *(Implemented in `backend/store.py`, `backend/app.py`, and `frontend/controllers/sync.mjs` with offline fallback & reload persistence.)*
- [x] Make Smart Bin playable with a distance sensor, servo and hinged lid.
- [x] Test opening at 10 cm or closer and closing at 50 cm or farther. Keep the completed bin on the shelf.
- [x] Separate the 3D model, servo controller, project wiring, lesson and automated tests.
- [x] Load the next project without carrying over wires, selections, camera position or test results.
- [x] Play Plant Alert from the shelf with A2, D6, a less-than rule and a separate moisture control.

## 4. Connect our UI to the team

- [x] Update [Member 4’s brief](docs/Member-4-Backend-and-AI-assistance.docx) with separate collection and attempt data, replay behavior and isolation tests.

| Partner | What we need | What Minh will verify |
| --- | --- | --- |
| Member 2 • Electronics | Socket connectivity, occupied holes, component states and faults | Different valid placements work and wrong placements stay visible. |
| Member 3 • Runtime | Program validation, pin writes and serial readings | Draft tests leave the live circuit unchanged. Errors point to the editable field. |
| Member 4 • Backend | Offline hints and saves by project and version | Returning restores the layout and sketch. Late replies never change another project. |

- [x] Agree on one shared example for a working circuit, a disconnected wire and a wrong input. *(Defined in `shared/contracts.mjs` and `shared/fixtures.mjs`.)*
- [x] Replace temporary wiring and runtime logic with the team modules and rerun the gameplay tests. *(Wired `frontend/wiring.mjs` → `simulation/index.mjs` and `frontend/gameplay.mjs` → `runtime/index.mjs`; 52/52 tests pass.)*
- [x] Let players move component legs to other supported holes once the simulator can evaluate those connections. *(Dynamic column evaluation `contactsForColumns()` implemented and tested in `simulation/index.mjs`.)*
- [x] Verify save, reload, reset and offline play with two independent project states. *(Verified in `frontend/tests/integration.test.mjs`, `backend/test_backend.py`, and Chromium reload test.)*

## 5. Before the demo

- [x] Run `npm test` and `npm run build` from `frontend/`. Open the rebuilt game offline.
- [x] Test both repair paths from a fresh start. Move the yellow plug to A0 in one run and set Sketch to A1 in another.
- [x] Try a wrong digital pin, a supply fault, a loose plug and an occupied socket. Recover without restarting.
- [ ] Check the full playthrough on a low-powered laptop and a phone. Verify small labels, touch targets and non-color feedback.
- [x] Add sound controls and check that every important cue is also visible.
- [ ] Record a short playthrough showing a mistake, the diagnosis, the repair and what the player learned.

## Later ideas

- [ ] Explore a robot project that combines sensing and motion.
- [ ] Add an optional AI helper that asks guiding questions and works alongside offline hints.
- [ ] Explore a free-build mode after the shared component and wiring systems support it.
