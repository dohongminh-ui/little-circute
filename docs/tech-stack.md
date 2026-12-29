# Tech stack

This document lists every technology, library, browser API, and build tool used in **Little Circuit**,
why each was chosen, where it lives in the codebase, and what is planned for the remaining team
modules (`simulation/`, `runtime/`, `backend/`).

Related documents: [architecture.md](architecture.md), [frontend.md](frontend.md),
[operations.md](operations.md).

## 1. Summary matrix

| Layer | Technology | Version / Spec | Status | Where used |
| --- | --- | --- | --- | --- |
| **3D Engine** | Three.js | `0.180.0` | Live | `frontend/main.js`, `frontend/shelf.js`, `frontend/assembly/*`, `frontend/models/*` |
| **Graphics API** | WebGL 2 + HTML5 Canvas 2D | Browser built-in | Live | 3D scene rendering (`WebGLRenderer`) + procedural textures (`CanvasTexture`) |
| **UI & Styling** | Vanilla HTML5, CSS3, ES Modules | No UI framework | Live | `frontend/frame.html`, `frontend/ui/*.html`, `frontend/ui/*.css` |
| **Audio** | Web Audio API | Browser built-in | Live | `frontend/controllers/sound.mjs` (synthesized triangle-wave tones, zero audio files) |
| **Local Persistence** | `window.localStorage` | Browser built-in | Live | Collection awards (`shelf.js`), mute preference (`sound.mjs`) |
| **Bundler** | esbuild | `0.28.2` | Live | `frontend/build.cjs` → single self-contained `frontend/index.html` |
| **Test Runner** | Node.js built-in test runner (`node:test`) | Node 24+ | Live | `frontend/tests/*.test.mjs` (33 tests, zero external test deps) |
| **Electronics Simulator** | TypeScript + Vitest | Planned (Member 2) | Brief ready | `simulation/` (temporary logic currently in `frontend/wiring.mjs`) |
| **Arduino Runtime** | TypeScript / JS module | Planned (Member 3) | Brief ready | `runtime/` (temporary evaluator currently in `frontend/gameplay.mjs`) |
| **Backend & AI Hints** | Python FastAPI + SQLite + optional LLM | Planned (Member 4) | Brief ready | `backend/` (offline authored hints currently in `frontend/controllers/repair-notes.mjs`) |

## 2. Frontend & 3D rendering stack (Live)

### Three.js (`0.180.0`) over WebGL 2
- **Why:** Allows every board, breadboard hole, jumper curve, shelf cabinet, and 8-part product housing to be constructed procedurally in code — no multi-megabyte `.glb` downloads, no external asset server, and instant single-file offline distribution.
- **Submodules used:**
  - `three` core (`WebGLRenderer`, `PerspectiveCamera`, `OrthographicCamera`, `PCFSoftShadowMap`, `PMREMGenerator`, `CatmullRomCurve3`, `TubeGeometry`, `Raycaster`, `Box3`).
  - `three/examples/jsm/geometries/RoundedBoxGeometry.js` for chamfered housings, PCBs, breadboards, and enclosures.
  - `three/examples/jsm/environments/RoomEnvironment.js` baked once via `PMREMGenerator` into `S.environment` for realistic metallic/brass reflections, then immediately disposed to free GPU memory.
- **Dual-pass orthographic rendering (Assembly Bench):** `frontend/assembly/bench.js` renders the 3D workbench product with an `OrthographicCamera` (`scene`), clears depth without clearing color (`R.autoClear = false; R.clearDepth()`), and renders the 8 interactive 3D part previews (`tray`) aligned directly to DOM button bounding boxes using a pixel-space `OrthographicCamera` (`flat`).

### Procedural Canvas 2D textures (`CanvasTexture`)
- **Why:** Zero external PNG/JPG image requests, deterministic appearance across devices (seeded LCG PRNG in `main.js`), and crisp silkscreen typography on the Uno R3, cutting mat, breadboard, and desk blueprint.
- **Web optimization:** The five largest procedural canvases (`wood`, `grid`, `pcb`, `holes`, `blueprint`) are scaled dynamically via `ctx.scale(texScale, texScale)` (`0.65×` on desktop, `0.5×` on low-core/mobile devices), reducing startup pixel-noise iterations and GPU texture VRAM by 58–75% without shifting any drawing coordinates.

### Vanilla HTML / CSS / ES Modules (zero UI framework)
- **Why:** Keeps runtime overhead tiny, gives direct control over pointer capture, WebGL canvas layering, keyboard focus traps, and `inert` modal isolation without React/Vue reconciliation overhead during 60 fps Three.js drags.
- **CSS craft:** Uses CSS Grid/Flexbox, custom ease-out curves (`cubic-bezier(.23, 1, .32, 1)`), GPU-composited `transform`/`opacity` transitions, `@media (hover: hover) and (pointer: fine)` touch-safe hover gating, portrait/landscape responsive rules, and `@media (prefers-reduced-motion: reduce)` fallbacks.

### Web Audio API (`frontend/controllers/sound.mjs`)
- **Why:** Generates crisp, tactile feedback tones (wire snap, swap, sketch apply, part fit pitch escalation, rebuild reset) using a short `triangle` oscillator with exponential gain decay (`150 ms`) — zero audio file downloads and full offline support.
- **Mute persistence:** Stores preference in `localStorage` (`little-circuit-muted`), guarded in `try/catch` so private/sandboxed browsers still work, and syncs across `#mute` (workbench header) and `#assemblyMute` (Assembly Bench).

## 3. Build, bundling & testing stack (Live)

### esbuild (`0.28.2`) single-file offline bundler (`frontend/build.cjs`)
- **How it works:** Bundles `frontend/main.js` and all imported ES modules (including tree-shaken Three.js and `projects/*`) with `minify: true, target: 'es2020'`, minifies `ui/assembly.css` + `ui/completion.css`, injects `ui/assembly.html` + `ui/completion.html` into `frame.html`, and writes one standalone `frontend/index.html`.
- **Why single-file HTML:** Teachers, students, and hackathon judges can double-click `frontend/index.html` directly from disk (`file://`) or host it on any static web host with **1 HTTP request**, **0 external CDNs**, and **0 network failures**.
- **Web budget (measured):**

| Metric | Current Value | Budget Target | Status |
| --- | --- | --- | --- |
| Built `frontend/index.html` (raw) | `623 KB` | — | Single self-contained file |
| Built `frontend/index.html` (gzip) | `172 KB` | `< 200 KB` | Pass |
| Network requests on page load | `1` (inline SVG favicon) | Minimal | Pass (`0` 404s) |
| External runtime dependencies | `0` | `0` (offline-first) | Pass |
| Automated unit tests | `33 / 33` (~280–400 ms) | `100%` pass | Pass |

### Node.js built-in test runner (`node:test` + `node:assert/strict`)
- **Why:** Zero extra devDependencies or build-step transpilation for pure `.mjs` game logic modules (`wiring.mjs`, `gameplay.mjs`, `placement.mjs`, `fitting.mjs`, `servo.mjs`, `repair-notes.mjs`, `sound.mjs`). Runs the entire 33-test suite in under 0.4 seconds.

## 4. Planned team modules (Pending integration)

These stacks are defined in the team briefs under `docs/` and have reserved top-level directories:

| Module | Directory | Planned Stack | Contract Summary |
| --- | --- | --- | --- |
| **Electronics simulation** | `simulation/` | TypeScript + Vitest | `sample(circuit, inputPin, environment)` and `resolveOutputs(circuit, writes)` with generic component/board definitions and fault codes (`PIN_MISMATCH`, never `0` for missing signal). |
| **Arduino runtime** | `runtime/` | TypeScript / JS | Validates `{ inputPin, outputPin, op, threshold }` against board pin capabilities and executes `runStep(program, sample)` returning pin writes and serial output. |
| **Backend & AI hints** | `backend/` | Python FastAPI + SQLite + optional LLM | `POST /api/ai/hint` (staged authored hints with optional AI rephrasing and timeout fallback) and `POST`/`GET /api/progress` keyed by anonymous session cookie + `projectId` + `version`. |
| **Shared contracts** | `shared/` | JSON schemas / TS types / fixtures | Agreed fault codes, pin schemas, and golden fixtures for Night Light, Plant Alert, and Smart Bin. |

## 5. Web performance optimizations & adaptive quality

Built directly into `frontend/main.js` and `frontend/assembly/bench.js` so the game stays smooth on school Chromebooks, low-powered laptops, and phones:

- **Adaptive low-spec detection:** `lowSpec = (navigator.hardwareConcurrency || 4) <= 4 || Math.min(innerWidth, innerHeight) < 768`.
- **Adaptive shadow maps & DPR:** `1024×1024` shadows and `1.35×` max DPR on low-spec/mobile devices (`1536×1536` and `1.5×` on desktop); antialiasing disabled on low-spec devices where fill rate matters most.
- **On-demand rendering:** Neither the Shelf, Workbench, nor Assembly Bench runs an idle `requestAnimationFrame` loop. Frames render only on pointer input, slider changes, window resize, or active short animations (servo travel, part seating, product trials, completion showcase).
- **WebGL resilience:** Handles missing WebGL 2 with an in-page fallback message and listens for `webglcontextlost` / `webglcontextrestored` to recover cleanly on backgrounded mobile tabs.
