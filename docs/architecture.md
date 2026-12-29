# Architecture

This document describes how **Little Circuit** is put together: its components, who owns which
state, how one player edit flows through the system, where the trust boundaries sit, and how the
four team modules fit together. Everything described as *live* was checked directly in `frontend/`
and `projects/`; planned modules are labeled **Pending**.

Related documents: [tech-stack.md](tech-stack.md), [frontend.md](frontend.md),
[projects-and-assembly.md](projects-and-assembly.md), [operations.md](operations.md),
[Project-shelf-handoff.md](Project-shelf-handoff.md).

## 1. What the system is

Little Circuit is an offline-capable 3D browser game where learners repair and assemble virtual
Arduino-controlled inventions in two phases per project:

1. **Circuit & Code Workbench (`#bench`):** Inspect hardware parts, trace and move jumper wires
   across 32 Uno R3 header pins and 400 breadboard holes, edit a 3-parameter sketch (`pin`, `op`,
   `limit`), preview draft rules against sample cases, and test the live circuit against an
   environmental slider (room brightness, soil moisture, or hand distance).
2. **Product Assembly Bench (`#assembly`) & Showcase (`#finish`):** Once the live circuit passes,
   assemble the actual 8-part physical product from an empty mat using 3D ghost mount guides, test
   the built invention interactively (with X-ray cutaway view), and earn a permanent shelf keepsake.

Today, the entire playable game runs client-side in `frontend/index.html` (built from `frontend/`
and `projects/`). The architecture is explicitly designed around a **reusable core** so adding a
new invention never requires hardcoding pin numbers (`A0`, `D9`, `D6`, `D5`), thresholds, or
mission names into shared modules.

## 2. Components and responsibilities

```mermaid
flowchart LR
  subgraph Browser["Browser (Single-file offline bundle: frontend/index.html)"]
    Shelf["Project Shelf<br/>frontend/shelf.js"]
    Bench["3D Workbench & Input<br/>frontend/main.js<br/>placement.mjs, servo.mjs"]
    Wiring["Circuit Connectivity (Temp)<br/>frontend/wiring.mjs"]
    Eval["Rule & Goal Checker<br/>frontend/gameplay.mjs"]
    Asm["8-Part Assembly Bench<br/>assembly/bench.js, products.js, fitting.mjs"]
    Done["Completion & Hints<br/>completion.js, showcase.js, repair-notes.mjs"]
    Data[("Project Definitions<br/>projects/catalog.mjs, lessons.mjs<br/>night-light/, plant-alert/, smart-bin/")]
    LS[("localStorage<br/>shelf awards, mute pref")]

    Shelf --> Bench
    Bench --> Wiring
    Bench --> Eval
    Bench --> Asm
    Asm --> Done
    Data --> Shelf
    Data --> Bench
    Data --> Eval
    Shelf --> LS
  end

  subgraph Planned["Planned Team Modules (Briefs Ready / Folders Reserved)"]
    Sim["Member 2: simulation/<br/>sample() & resolveOutputs()"]
    Run["Member 3: runtime/<br/>validate & runStep()"]
    API["Member 4: backend/<br/>FastAPI + SQLite<br/>/api/progress & /api/ai/hint"]
    AI["Optional LLM Provider<br/>(behind FastAPI)"]
    API --> AI
  end

  Wiring -. "replaces temp logic" .-> Sim
  Eval -. "delegates execution" .-> Run
  Done -. "optional online sync" .-> API
```

| Component | File(s) | Status | Responsibility |
| --- | --- | --- | --- |
| **Project definitions** | `projects/catalog.mjs`, `lessons.mjs`, `inventory.mjs`, `night-light/`, `plant-alert/`, `smart-bin/` | Live | Per-project pin lists, initial wires, contact groups, sensor reading conversion, sample cases, final test criteria, tasks, and Uno board descriptions. |
| **3D Workbench** | `frontend/main.js`, `frontend/frame.html` | Live | Three.js workbench scene, 432 registered sockets, pointer/touch drag, wire bending, undo stack, part inspection, Sketch editor, and session switching. |
| **Temporary connectivity** | `frontend/wiring.mjs` | Live (temp for Member 2) | Bidirectional graph trace across jumpers, 5-hole breadboard strips, independent power rails, and shared Uno grounds (`GND1`–`GND3`). Detects missing supply, short circuits, open LED/servo paths, and `PIN_MISMATCH`. |
| **Rule & goal checker** | `frontend/gameplay.mjs` | Live (splits w/ Member 3) | Evaluates `{ pin, op, limit }` against live readings and 3 draft sample rows (`checkExamples`), scores mission completion, and keeps valid-but-wrong sketches running. |
| **Collision & placement** | `frontend/placement.mjs` | Live | Oriented bounding-box (OBB / SAT) overlap checks for boards, tools, loose parts, and loose plugs on the mat. |
| **Servo kinematics** | `frontend/controllers/servo.mjs` | Live | Continuous angular travel (`140°/s`) with reversal, endpoint clamping (`0°`–`80°`), and ordered two-stage test cycle for Smart Bin. |
| **Assembly Bench** | `frontend/assembly/bench.js`, `products.js`, `fitting.mjs`, `ui/assembly.*` | Live | Ground-up 8-part 3D hardware builds, prerequisite enforcement, 3D ghost mounts, animated seating, cutaway shell mode, live trials, and rebuild flow. |
| **Completion & authored hints** | `frontend/controllers/completion.js`, `repair-notes.mjs`, `models/showcase.js`, `ui/completion.*` | Live | Staged offline hints, measured vs. sample comparison slip, and 3D animated working invention showcase. |
| **Audio controller** | `frontend/controllers/sound.mjs` | Live | Web Audio API tone synthesis, mute state persistence, and subscriber sync across screens. |
| **Electronics simulator** | `simulation/` | Pending (Member 2) | Generalized component library, arbitrary leg occupancy, `sample()` and `resolveOutputs()`. |
| **Arduino runtime** | `runtime/` | Pending (Member 3) | Board-validated program runner returning pin writes and serial strings via `runStep()`. |
| **Backend & AI hints** | `backend/` | Pending (Member 4) | FastAPI + SQLite session saves (`/api/progress`) and staged/AI-rephrased hints (`/api/ai/hint`) with offline fallback. |

## 3. Who owns which state

| State | Owner (Current) | Storage | Survives Reload? |
| --- | --- | --- | --- |
| **Earned shelf awards** (`projectId` + `version`) | Frontend (`shelf.js`) | `localStorage` (session-memory fallback if storage blocked) | Yes (unless storage blocked) |
| **Mute preference** (`little-circuit-muted`) | Frontend (`sound.mjs`) | `localStorage` (session-memory fallback if storage blocked) | Yes |
| **In-progress project attempt** (wires, bends, sketch, slider, placements, undo stack, camera, fitted parts, servo stage) | Frontend (`sessions` Map in `main.js`) | In-page memory (preserved when switching via Shelf) | No (planned via Member 4 `POST /api/progress`) |
| **Draft sketch edits** (inside `#edit` before Apply) | Frontend (`main.js`) | DOM inputs (`#pin`, `#op`, `#limit`) | No (discarded on Close) |
| **Project definitions & scoring criteria** | Frontend (`projects/`) | Static ES modules bundled into `index.html` | Immutable |

Key design invariant (also enforced in `docs/Project-shelf-handoff.md`): **earned collection awards are stored separately from the active attempt**. Restarting a workbench puzzle or clicking **Rebuild ↺** clears the attempt/fitted parts while preserving the earned invention on the shelf.

## 4. Core principle: deterministic core evaluates, hints only explain

Correctness is never decided by an AI or hint string:

1. **Circuit wiring & fault detection** (`wiring.mjs`, later `simulation/`) deterministically traces electrical continuity from power/ground/sensor terminals to board pins. A missing signal always produces `{ reading: null, fault: 'PIN_MISMATCH' }` — never `0`, because `0` is a real reading (e.g., completely dry soil).
2. **Sketch execution** (`gameplay.mjs`, later `runtime/`) runs any syntactically valid rule — even an inverted or miscalibrated one — so players can observe the wrong behavior on the 3D LED or servo and diagnose it themselves.
3. **Objective scoring** stays in Minh's frontend checker (`gameplay.mjs` + `main.js`).
4. **Hints** (`repair-notes.mjs`, later `backend/` `/api/ai/hint`) receive the diagnostic context *after* evaluation and offer staged guidance (observation first, concrete check only on second request). If a backend or AI model times out or is offline, the game plays identically using local authored hints.

## 5. One update through the system

```mermaid
sequenceDiagram
  autonumber
  actor P as Player
  participant UI as Workbench (main.js)
  participant Sim as Connectivity / Sim (wiring.mjs → simulation/)
  participant Run as Evaluator / Runtime (gameplay.mjs → runtime/)
  participant Hint as Hints / Backend (repair-notes.mjs → backend/)

  P->>UI: Drag jumper, move slider, or apply Sketch
  UI->>Sim: trace(links, contacts, sketch.pin, project.output)
  Sim-->>UI: { signalPin, lamp/servo ok, fault } + reading (or null)
  UI->>Run: evaluate(project, { wire, environment, sketch, tested })
  Run-->>UI: { reading, lit/targetAngle, rulePass, testPass }
  UI->>UI: Update 3D LED/servo/plant, notebook checks, serial readout
  opt Player clicks "Show hint" / "More help"
    UI->>Hint: repairHint({ project, missing, circuit, rule, level, stage })
    Hint-->>UI: Staged observation or targeted check
  end
  opt Circuit test passes (!built)
    UI->>UI: Open 8-part Assembly Bench → Completion Slip → Award shelf keepsake
  end
```

## 6. Trust boundaries (Current & Planned)

- **Current offline app:** Runs 100% locally in the browser with zero network calls. Every UI string from project data or user inputs is inserted via `textContent` (never `innerHTML`), preventing script injection.
- **Planned Member 4 backend boundary:**
  - `POST /api/progress` scopes saves strictly by `(anonymous session cookie, projectId, version)`.
  - Stale or delayed responses from a previously open project must be ignored on the client and rejected via revision checks on the server; an older save can never overwrite `collection.earned: true` back to `false`.
  - API keys / LLM credentials live exclusively on the FastAPI server; the browser never sees them.

## 7. Open integration items

- `simulation/`, `runtime/`, `backend/`, and `shared/` are currently empty directories awaiting team deliverables.
- `frontend/main.js` still mounts the bench breadboard/Uno/props directly rather than loading board geometry from a separate board module.
- Server-backed restoration of unfinished attempts across browser reloads awaits Member 4's `/api/progress` endpoint.
