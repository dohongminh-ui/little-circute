# Little Circuit state machines

This map covers the playable frontend and optional backend. Paths are relative to frontend unless prefixed by ../. The prototype is a separate historical reference. Rows describe independent lifecycles that can overlap. A rendering flag or a derived reading alone does not need its own controller.

## Following a player action

Start at the input handler in main.js, shelf.js or assembly/bench.js. Follow the transition below, then check the rendered controls, undo and persistence. Edit source and run `npm test && npm run build` in frontend. The browser runs the generated index.html.

| Lifecycle | Transitions and constraints | Owner |
| --- | --- | --- |
| Screen | Shelf → bench → assembly → repair slip. Back resumes the bench. Slip can also reopen assembly, browse the shelf or select the next unbuilt project. Check active, hidden, inert and focus together. | shelf.js, main.js celebrate, assembly/bench.js close, controllers/completion.js leave |
| Shelf selection | Choose a project → preview its last entered mode or the current default → optionally change mode → Begin. Previewing leaves the live bench untouched. | shelf.js choose |
| Attempt | Begin returns current for the same project and mode. Switching snapshots the live bench, then starts or resumes the destination. Reset replaces the current work without revoking credit. | controllers/sessions.mjs, main.js activate and reset |
| Collection | Unearned → earned once per project. Storage failure leaves a session-only award. Next skips earned projects. | ../projects/catalog.mjs, shelf.js update and nextUnbuilt |
| Local progress | No record → save increasing revisions → reset attempt or replace it. Failed writes fall back to a memory snapshot. Both modes share one durable attempt per project/version. Only matching unfinished data can restore. | main.js persistProgress and activate, controllers/sync.mjs |
| Optional sync | Set active key → request → merge or ignore after local edits or project switch. Only the current request may apply. A newer revision can clear the attempt, equal revisions preserve local work, and older revisions are discarded. Remote hydration is not invoked by main.js. The API establishes a session and rejects older revisions. | controllers/sync.mjs, ../backend/app.py and store.py |
| Bench pointer | Idle → press → click or drag after 6 px. Orbit, pan, move part, pull plug and bend cable share pointer ownership. Release commits or cancels. Part and cable previews stay out of durable progress. | main.js canvas handlers and finish |
| Part | Seated, loose or parked → moving → snap, free placement or rollback on collision/cancel. Parked components do not count as missing. | controllers/bench-flow.mjs dropOutcome, main.js movePart and seatPart, placement.mjs |
| Selection and inspection | Select → inspect copy with saved camera → return and restore. Selection and wire tracing clear on screen changes. | controllers/bench-flow.mjs escapeAction, main.js selectPart, inspect, markWire |
| Jumper | Inventory → deployed with loose or connected ends → replug, swap occupied ends, reshape or return. Route and socket state travel together in history. | wiring.mjs, main.js connect, finishBend and refreshWires |
| Undo | Empty → record committed edits → pop pose or wiring snapshot. Restore test progress only for the same applied sketch and suppress duplicate reward feedback. | controllers/bench-flow.mjs recordMove and undoProgress, main.js syncLayout |
| Notebook and help | Expanded ↔ folded. Hint → more help → hide. Guide markers and blueprint depend on the current build step and visible screen. | main.js foldNotebook, showHint, guideOn, controllers/iot-guide.mjs |
| Sketch | Open draft → invalid or valid preview → cancel or apply. Apply clears readings, test stage and automatic celebration latch. | controllers/bench-flow.mjs draftState, main.js edit and apply |
| Tester | Live → held → clear. A short prevents a new hold but allows clearing an existing one. Held text is independent of the environment slider. Switching attempts clears it. | controllers/bench-flow.mjs testerState, main.js renderHold |
| Electrical test | Wiring and seating gate rule checks. Passing examples plus the live condition establish tested. A spoiled circuit can invalidate progress. | gameplay.mjs, main.js state, controllers/objective.mjs |
| Bin mechanism | Drive toward target → settle. Stage 0 → 1 at full open within 10 cm → 2 at closed from 50 cm. Invalid connection or rule resets stage. | controllers/servo.mjs cycle and createServo |
| Reward | Tested and eligible → delayed prompt (650 ms) → assembly or notes. Recheck eligibility at delivery. An editor, guide blueprint, wire panel or help blocks automatic navigation. The player can use the manual action after dismissal. shown suppresses automatic repeats while manual access remains. | controllers/bench-flow.mjs rewardPhase and createInvitation, main.js celebrate |
| Assembly part | Prerequisites met → select and fit → satisfy required screws, wires and couplings → complete. Undo or rebuild rolls back progress. Finish requires every part complete. | assembly/fitting.mjs, assembly/build-engine.mjs |
| Assembly interaction | Pick or drag → preview → reject or seat. Camera, tray folding, task hints and solid/cutaway/signal views change independently of fitted parts. | assembly/bench.js |
| Assembly simulation | Live → paused step or running → live. Next stops automatic stepping. Only running owns a timer. Trial threshold, actuator travel, signal pulse and linkage tests affect the preview. Close stops playback. | assembly/playback.mjs, assembly/bench.js trial and close |
| Repair slip | Closed → playing or reduced-motion final frame → replay or leave. Fresh certification triggers one seal cue. Missing evidence uses sample tests. | controllers/completion.js and repair-notes.mjs |
| Feedback | Previous snapshot → diff → cue or suppression. A direct seat or upload suppresses the matching second cue. Timed messages replace earlier ones. | controllers/bench-feedback.mjs, main.js note |
| Sound | Muted ↔ audible across screens. Persist the preference when storage is available. Audio initialization occurs on demand. | controllers/sound.mjs |

## Change and verification guide

Use the smallest owner that can enforce the transition. Keep independent state such as mute, camera and notebook folding out of the navigation state. A shelf preview cannot activate a session. A drag cannot commit a preview. A delayed action must still belong to the current interaction when it fires.

| Workflows | Decision | Regression coverage in frontend/tests |
| --- | --- | --- |
| Screen, shelf selection, attempt | Keep the shared session controller. Recheck the active screen before automatic navigation. | sessions, flow, browser walk |
| Collection, local progress, optional sync | Keep versioned awards. Give in-flight reads an identity and guard unavailable storage. | gameplay, integration, flow, backend/test_backend.py |
| Bench pointer, part, jumper, undo | Keep geometry and wiring in their own modules. Centralize drop decisions and history. Save a reshaped jumper on commit. | gameplay, flow, browser walk |
| Selection and inspection, notebook and help | Keep camera and fold state local. Resolve Escape by foreground priority. | flow, iot-guide, browser walk |
| Sketch, tester, electrical test, bin mechanism | Share validation between preview and apply. Derive Hold controls from held text and power. Keep existing evaluate and cycle transitions. | flow, gameplay, conditions, smart-bin, objective, runtime and simulation suites |
| Reward, repair slip | Guard timer delivery. Keep dialog focus and replay local to completion. | flow, completion, browser walk |
| Assembly part, interaction, simulation | Keep the prerequisite engine. Ignore unrelated pointer cancellation. Isolate playback and stop the demo when stepping. | assembly, flow, browser walk |
| Feedback, sound | Filter repeated cues at dispatch. Keep the existing mute controller. | feedback, web-polish |

Run `node --test --test-isolation=none tests/*.test.mjs ../runtime/*.test.mjs ../simulation/*.test.mjs` from frontend with Node 24 for individual test counts. Run `python3 -m unittest` from backend. Remote sync tests use simulated responses.

## Regression walk

Build first. The optional browser checks run from frontend with Playwright and its Chromium browser available.

- `node tests/projects.browser.mjs` runs all three Quick repairs on desktop (1200 × 740) and touch (390 × 844) with reduced motion. It uses clicks or taps for assembly, drives range inputs with input events, checks both output states and the Smart Bin linkage, then checks measured slips and collection persistence after reload. During code stepping the read and compare instructions leave the output unchanged until the write executes.
- `node tests/repair.browser.mjs` checks Night Light undo, interrupted auto-navigation, playback and mode switching. It exercises DOM handlers after shelf entry.

Use the manual walk below for drag targets and visual feedback.

1. Start loose parts, move a part and change the slider. Return to the shelf and select Quick repair. Expect a start action and a wired bench.
2. Change the repair slider, visit another project and return. Resume each mode and check its own slider, layout and Undo. Reload separately to check the single persisted attempt.
3. Solve a circuit, leave assembly midway, return and finish. Replay, rebuild and reset. Check that the collection retains credit. Repeat with reduced motion and muted sound.
