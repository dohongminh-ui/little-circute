# Little Circuit

[Documentation index](docs/README.md) · [Tech stack](docs/tech-stack.md) · [UI and gameplay checklist](CHECKLIST.md) · [Development log](DEVLOG.md) · [State machines](docs/state-machines.md)

Little Circuit is a browser game where students learn electronics by inspecting a device, tracing its wiring, changing a small program and seeing how it responds to the room. We want the satisfaction of fixing a real object, with room to experiment and undo mistakes.

**Build a reusable core.** Night Light is our first playable example. A second project should be able to change the sensor, pins, rule, artwork and objectives without copying the game or adding a mission-specific branch to a shared module.

## Project shelf

Choose a 3D object to read its brief. Night Light, Plant Alert and Smart Bin are all playable. Use Shelf to return without losing the current bench during the same page session. Completing a repair adds its invention to the desk and marks it built on the shelf. Restarting a puzzle keeps the invention. Each mode keeps its own bench during the page session. With browser storage available, reload can restore the last unfinished attempt for a project when its mode matches, along with collection status.

[Team handoff for shelf progress](docs/Project-shelf-handoff.md)

## Finishing a repair

Complete the notebook tests to open the 3D **Assembly bench**, where you fit the six physical parts into the device housing, test the finished build with the live slider, and click **Finish build** to watch the invention work. The repair slip shows your rule and two readings. If one reading is missing, the slip labels the pair as sample tests. Choose **Replay** to see the demonstration again, **Keep tinkering** or **Esc** to resume, or **View shelf** to see your collection. Reopen the slip with **View repair notes** on a completed bench.

The [assembly bench](frontend/assembly/bench.js) and [product models](frontend/assembly/products.js) handle physical assembly. The [controller](frontend/controllers/completion.js) handles timing and navigation. Edit [showcase.js](frontend/models/showcase.js) for 3D scenes, [repair-notes.mjs](frontend/controllers/repair-notes.mjs) for hints and comparisons, and [ui](frontend/ui/) for the assembly and slip layouts. Rebuild after editing source files.

## What works today

Open [the current game](frontend/index.html) or read [the development log](DEVLOG.md). Play in a WebGL 2 browser. Press N or use the notebook arrow to fold it into a progress tab. Occupied drops return the part to its previous spot. Drag empty space to orbit, scroll to zoom and drag parts to rearrange the mat. Select a part and choose Inspect to examine it. Undo reverses a move. Press Esc to put it back. Drag either end of a jumper to any socket or leave it loose on the blue mat. Open Wires and choose a color to add a spare. Select a jumper and choose Return to inventory to store it. Each project has eleven jumpers. Smart Bin starts with seven connected and the other two projects start with five. Click a wire to highlight both ends. Drag its middle to reshape a connected wire or move loose ends. Open Wires for precise placement. An occupied socket swaps plugs. Undo restores both. Sketch uses analog inputs for the lamp and plant, and a digital echo input for the bin. Apply the rule and move the slider to test it.

The earlier prototype combines rendering and puzzle logic in [main.js](prototype/main.js). Its hardcoded values are a reference for tests. Keep it playable while extracting the core. The editor currently supports three settings. It does not compile arbitrary Arduino programs or simulate a complete electrical network.

To rebuild the current game from this folder, run:

```sh
cd frontend
npm ci
npm test
npm run build
```

## Who owns what

The folders below are starting points. The shared interfaces are proposals, not implemented APIs.

| Owner | Folder | First deliverable |
| --- | --- | --- |
| Minh | frontend/ and projects/ | Render the workbench, handle interactions, load project data, run objective checks and update the notebook. |
| [Member 2](docs/Member-2-Electronics-simulation.docx) | simulation/ | Model connections and components. Turn the environment into readings and board outputs into component states. |
| [Member 3](docs/Member-3-Arduino-runtime.docx) | runtime/ | Validate and run small programs against the simulated board. Return writes and serial data. |
| [Member 4](docs/Member-4-Backend-and-AI-assistance.docx) | backend/ | Serve project hints, persist progress per session and project, and provide offline hint data. |
| All four | shared/ | Agree on types, fault codes and example inputs and outputs before integrating. |

## Where new features belong

- **Project folder** such as projects/night-light/ holds component instances, starting connections, scene layout, editable program, examples, hints, completion criteria and assets. Store a stable projectId and version.
- **Component library** defines reusable behaviors. A sensor model describes how an environmental input becomes a reading. Board definitions list valid pins. A new sensor may need a new model, but existing missions should continue working.
- **Runtime** reads the configured pin and evaluates the player's saved rule. An incorrect rule should still run if it is valid. Only Minh’s objective checker scores the result.
- **Backend** stores versioned state and selects hints by project and diagnostic code. The game must work without a network connection.

## One update through the system

1. Minh supplies the current project, connections, environment and applied program. A slider change, wire edit or applied sketch triggers a new update.
2. Member 2 returns a reading for the requested input or a fault with a null reading.
3. Member 3 returns pin writes and serial data. For a missing input, propagate the fault and keep the demo output low.
4. Member 2 resolves the writes into device states. Minh draws those states and evaluates the configured objectives. Keep simulated test cases separate from the live scene.
5. When the player requests help, Minh sends the diagnostic context to Member 4. Save progress asynchronously. A delayed response from a previous project must never overwrite the current one.

## First integration test

Start Night Light with the yellow lead on A1 and the program reading A0. Expect PIN_MISMATCH in the checker and “No signal on A0” on the bench. Moving the lead to A0 or changing the program to read A1 should both restore the signal. With the rule “greater than 600,” the LED on D9 stays off at brightness 85% (reading 281) and lights up at 11% (854). The separate scoring examples are 281 off, 511 off and 853 on. Complete the final test below 20% brightness. Reset must restore the original fault.

## Prove we can reuse the core

Plant Alert uses a simulated moisture reading on A2. Move the green wire from D9 to D6, set the rule to “less than 300” and move the slider toward Dry. A reading of 200 turns the warning on. At 300 and 500 it stays off. The scale is a teaching model and does not represent a calibrated real probe.

Switch between projects in the same tab and rerun Night Light. Server-backed restoration of unfinished attempts is pending. Reject changes that put A0, D9, 600, the light formula or either project name into generic control flow. A component model may contain its own physical constants. Each project owns its calibration and goals.

## Smart Bin playthrough

Move the green signal lead from D4 to D5. The simulated ultrasonic module uses D7 for trigger and D8 for echo. Change the comparison to less than 20 cm. Move Near to 10 cm or closer and wait for 80°. Move Far to 50 cm or farther and wait for 0°. The project checks both positions in order. The distance helper and power circuit are simplified for the game.

## Source layout

- [Project folders](projects/) own the lesson and wiring for each invention. The catalog, lesson registry and inventory are shared.
- [Models](frontend/models/) hold reusable geometry. The same bin appears on the shelf, the workbench and the completed collection.
- [Controllers](frontend/controllers/) manage servo motion and sketch controls.
- [Tests](frontend/tests/) contain shared and project-specific checks. Run them with `npm test` from frontend.
- [Game entry](frontend/main.js) connects the scene, inputs and project state. Build [index.html](frontend/index.html) from the sources using `npm run build`.

## Documentation

| Document | Purpose |
| --- | --- |
| [docs/README.md](docs/README.md) | Documentation index, reading order, repo counts, and glossary |
| [docs/tech-stack.md](docs/tech-stack.md) | Every technology, library, browser API, build tool, and web performance budget |
| [docs/architecture.md](docs/architecture.md) | System components, state ownership, Mermaid diagrams, trust boundaries, and 4-member contracts |
| [docs/frontend.md](docs/frontend.md) | Frontend module map, screens, rendering/texture pipeline, drag & touch, motion, accessibility, and `localStorage` |
| [docs/projects-and-assembly.md](docs/projects-and-assembly.md) | Project registry, all 3 inventions, 8-part ground-up Assembly Bench builds, live interactive controls, and adding a 4th project |
| [docs/operations.md](docs/operations.md) | Setup, tests (33/33), single-file offline build, bundle budgets, QA checklist, and troubleshooting |
| [docs/Project-shelf-handoff.md](docs/Project-shelf-handoff.md) | Proposed server persistence contract between frontend and Member 4 |

## First team handoff

Send Minh one runnable example, the test command and expected output for both fixtures. Agree on changes to shared fields together. Integrate the offline repair first. Full firmware execution, more boards, AI-generated hints and free building can follow once the two fixtures pass.

## Member 2 direct-wire tests

The playable game in `frontend/` uses the breadboard simulator in `simulation/index.mjs`.
The [TypeScript direct-wire model](simulation/README.md) in `simulation/index.ts`
uses a different circuit format and runs in the original Night Light prototype.
From the root, run `npm ci`, `npm run check` and `npm run build` to test it and
generate the prototype at `/index.html`. Use `frontend/index.html` for the full game.
