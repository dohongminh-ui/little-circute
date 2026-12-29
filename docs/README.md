# Documentation index

Technical documentation for **Little Circuit**, written for the team that maintains it and for Cosmo Hacks 2026 judges who want to read the technical side. Start with [architecture.md](architecture.md) or [tech-stack.md](tech-stack.md).

## Documents

| Document | Purpose |
| --- | --- |
| [tech-stack.md](tech-stack.md) | Every technology, library, browser API, build tool, and planned backend/simulator stack we use, why each was chosen, and web performance budgets. |
| [architecture.md](architecture.md) | Components, state ownership, system and update flow diagrams (Mermaid), the "simulator evaluates, hints explain" principle, trust boundaries, and 4-member integration contracts. |
| [frontend.md](frontend.md) | Module map, screen flow, 3D rendering & procedural texture pipeline, wiring & placement engines, pointer/touch drag system, motion, accessibility, and `localStorage` keys. |
| [projects-and-assembly.md](projects-and-assembly.md) | Reusable lesson/project schema, all three playable inventions (Night Light, Plant Alert, Smart Bin), the 8-part ground-up Assembly Bench builds, live interactive trials, and how to add a 4th project. |
| [realistic-build-spec.md](realistic-build-spec.md) | Mandatory engineering standard for all current and future objects: screw-by-screw fastening, real internal power/signal/motor wiring, mechanical linkages, and live executing code trace. |
| [operations.md](operations.md) | Local setup, running tests, building the single-file offline bundle, serving locally, browser QA checklist, and troubleshooting. |
| [Project-shelf-handoff.md](Project-shelf-handoff.md) | Proposed server persistence contract between Minh (frontend) and Member 4 (backend) for keeping earned shelf inventions separate from unfinished attempts. |

Team development briefs (DOCX in `docs/`):

| File | Owner | Scope |
| --- | --- | --- |
| `Member-2-Electronics-simulation.docx` | Member 2 | General socket connectivity, sensor models, `sample()` and `resolveOutputs()` in `simulation/` (TypeScript + Vitest). |
| `Member-3-Arduino-runtime.docx` | Member 3 | Editable sketch validation and `runStep()` execution in `runtime/`. |
| `Member-4-Backend-and-AI-assistance.docx` | Member 4 | FastAPI + SQLite progress persistence and staged offline/AI hints in `backend/`. |

Outside `docs/`:

| File | Purpose |
| --- | --- |
| [../README.md](../README.md) | Project overview, quick start, team ownership, and integration tests. |
| [../DEVLOG.md](../DEVLOG.md) | Chronological engineering log (entries `01` through `38`) with verification notes. |
| [../CHECKLIST.md](../CHECKLIST.md) | Active UI, gameplay, team integration, and pre-demo checklist. |
| [../prototype/README.md](../prototype/README.md) | Notes on the preserved single-file Night Light prototype. |

## Suggested reading order

- **New teammate / maintainer:** [../README.md](../README.md) → [tech-stack.md](tech-stack.md) → [architecture.md](architecture.md) → [frontend.md](frontend.md) or your Member brief → [operations.md](operations.md).
- **Hackathon judge (technical review):** [tech-stack.md](tech-stack.md) → [architecture.md](architecture.md) → [projects-and-assembly.md](projects-and-assembly.md) → [../DEVLOG.md](../DEVLOG.md).
- **Adding a new invention/project:** [projects-and-assembly.md](projects-and-assembly.md#6-how-to-add-a-fourth-project).

## Conventions used in these documents

- File paths are relative to `little-circuit/` (for example, `frontend/main.js` or `projects/smart-bin/project.mjs`).
- Every claim about implemented behavior was checked directly against the source code and test suite. Features designed in the team briefs (`simulation/`, `runtime/`, `backend/`, `shared/`) that are not yet wired into code are explicitly marked **Planned / Pending** rather than implied to be live.
- Repository counts at the time of writing: **3 playable inventions**, **24 physical 3D assembly parts** (8 per invention), **432 interactive bench sockets** (32 Uno header pins + 400 breadboard holes), **33 automated tests** across 5 test suites, and a **172 KB gzipped** single-file offline build (`frontend/index.html`).

## Glossary

| Term | Meaning |
| --- | --- |
| **Workbench** | The main 3D circuit desk (`#bench`) where players inspect parts, move jumper wires across the Uno R3 and breadboard, edit the sketch, and test live sensor readings. |
| **Project Shelf** | The 3D wooden cabinet (`#shelf`) displaying all three inventions, their briefs, build status, and earned keepsakes. |
| **Assembly Bench** | The 3D hardware build mode (`#assembly`) that opens after passing the circuit test, where players fit 8 physical parts from an empty mat to build the real product. |
| **Completion Slip** | The stamped repair card (`#finish`) shown beside a 3D working showcase once the product is built, comparing measured before/after readings with options to Replay, Rebuild, Keep tinkering, or View shelf. |
| **Socket** | Any of the 432 addressable electrical connection points: 32 Uno R3 header pins (`A0`–`A5`, `D0`–`D13`, `5V`, `GND1`–`GND3`, etc.) and 400 breadboard holes (`a1`–`j30` + top/bottom `+`/`-` rails). |
| **Jumper / Lead** | A 2-ended virtual wire. Each project provides 11 color-coded jumpers (5 or 7 installed at start, the rest in the spare inventory). A wire conducts only when both ends are plugged into sockets. |
| **Loose end** | An unplugged jumper endpoint resting on the cutting mat (`{x, z}` coordinates). Electrically isolated even if placed next to another loose end. |
| **PIN_MISMATCH** | Diagnostic fault when the sketch reads a pin that has no sensor wired to it. Always paired with a `null` reading — never `0`, because `0` is a valid sensor reading (e.g., bone-dry soil). |
| **Sketch** | The editable simulation rule `{ pin, op, limit }` evaluated against live sensor readings and three sample preview rows before applying. |
| **Draft preview** | Live evaluation of edited Sketch settings against three sample cases inside `#edit`. Never changes the live circuit until **Apply sketch** is pressed. |
| **Ghost mount** | A translucent amber 3D silhouette rendered directly on the Assembly Bench target coordinates when a ready part is selected. |
| **X-ray shell** | Cutaway toggle (`#cutaway`) in the finished Assembly Bench that turns outer housings/enclosures translucent so the Uno R3, wiring harness, LED filament, and servo linkage are visible working inside. |
| **Keepsake / Award** | A miniature working version of a completed invention placed at the back of the workbench and marked `✓ Built` on the Project Shelf. Stored locally by `projectId` + `version`; restarting a puzzle does not revoke it. |
| **Attempt** | The editable in-progress state of one project (wires, bends, sketch, slider, fitted parts, undo stack). Kept separate from collection awards. |
