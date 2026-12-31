# Operations

Setup, testing, single-file offline building, local serving, browser verification, and
troubleshooting for **Little Circuit**.

Related documents: [tech-stack.md](tech-stack.md), [architecture.md](architecture.md),
[frontend.md](frontend.md).

## 1. Prerequisites

- **Node.js** (tested on **Node 24**; any Node 20+ with `node --test` works) and **npm**.
- **Desktop or mobile browser with WebGL 2** to play.
- **Python 3** (optional) for serving `frontend/` over localhost HTTP during development.

## 2. Install, test, and build

All frontend commands run from `little-circuit/frontend/`:

```bash
cd little-circuit/frontend
npm ci            # installs exact Three.js 0.180.0 and esbuild 0.28.2
npm test          # runs all 33 automated tests via Node's built-in runner
npm run build     # compiles frontend/main.js + HTML/CSS into frontend/index.html
```

Never edit `frontend/index.html` by hand — `npm run build` overwrites it completely from
`frame.html`, `main.js`, `ui/*.html`, and `ui/*.css`.

## 3. Running the game locally

- **Offline file mode:** Open `little-circuit/frontend/index.html` directly in a browser. No local
  server or internet connection is required.
- **Local HTTP server (recommended for development & browser testing):**

```bash
python3 -m http.server 5173 --bind 127.0.0.1 --directory little-circuit/frontend
```

Then open **http://127.0.0.1:5173/**. Rebuild with `npm run build` after any source edit and
refresh the tab.

## 4. Automated test suite (`npm test`)

Runs `node --test tests/*.test.mjs` across 5 suites (**33 tests total**, ~280–400 ms):

| Test file | Count | What it verifies |
| --- | --- | --- |
| `frontend/tests/gameplay.test.mjs` | 18 | Night Light & Plant Alert rules, `PIN_MISMATCH` vs. real `0`, draft preview isolation, threshold boundaries, bidirectional breadboard/rail/ground tracing, plug swaps, loose ends, spare wire inventory, cable bending, OBB placement collisions, and shelf persistence with blocked storage fallback. |
| `frontend/tests/completion.test.mjs` | 5 | Repair notes for Night Light, Plant Alert (`0` moisture vs. missing signal), Smart Bin degree/distance recaps, staged hints, and sample fallback comparisons. |
| `frontend/tests/smart-bin.test.mjs` | 4 | Smart Bin 7-wire continuity checks, near/boundary/far evaluation, `140°/s` servo travel & reversal without overshoot, and ordered 2-stage completion. |
| `frontend/tests/assembly.test.mjs` | 3 | Prerequisite blocking (`missing`), drop-radius & duplicate guards (`fits`) across all three 8-part build graphs, and a DOM template guard verifying zero duplicate element `id`s across `frame.html`, `ui/assembly.html`, and `ui/completion.html`. |
| `frontend/tests/web-polish.test.mjs` | 3 | Sound mute persistence & subscriber notifications (`sound.mjs`), blocked-storage resilience, and unique per-project `boardDesc` definitions in `lessons.mjs`. |

## 5. Checking bundle size & web budget

Check uncompressed and gzipped size of the single-file bundle from `little-circuit/frontend/`:

```bash
ls -lh index.html && gzip -c index.html | wc -c
```

Current baseline: **`623 KB` raw / `176,125 B` (~`172 KB`) gzipped**, served in **1 HTTP request**
with **0 external assets** and **0 console/404 errors**.

## 6. Browser QA checklist before demo / release

1. Run `npm test && npm run build` and confirm 33/33 tests pass.
2. Test **Night Light** via both repair paths on fresh runs: moving yellow wire to `A0`, and keeping
   it on `A1` while changing Sketch input to `A1`.
3. Test **Plant Alert** (`Green` `D9 → D6`, Sketch `< 300`, Dry `≤ 200`) and **Smart Bin** (`Green`
   `D4 → D5`, Sketch `< 20`, Near `≤ 10 cm` then Far `≥ 50 cm`).
4. On the **Assembly Bench**, verify 3D tray previews, ghost mounts, 8-part fitting, **X-ray shell**,
   product interactive buttons (`Toggle Day / Night`, `Water / Dry plant`, `Wave hand 👋`), and both
   **Rebuild ↺** buttons (Assembly Bench + Completion Slip).
5. Toggle **Mute / Unmute** (`#mute` and `#assemblyMute`) and verify state persists on reload.
6. Check desktop and mobile portrait (`390×844`) layouts plus a physical touchscreen phone and
   low-powered laptop.

## 7. Troubleshooting

| Symptom | Cause & Fix |
| --- | --- |
| Edits to `main.js` or CSS don't appear in browser | Run `npm run build` inside `frontend/` and hard-reload (`Ctrl/Cmd + Shift + R`). |
| Blank screen with `"WebGL 2 is required..."` | Browser hardware acceleration is off or WebGL 2 is unsupported. Enable hardware acceleration or test in Chrome/Firefox/Edge. |
| Shelf awards reset on reload | Browser is blocking `localStorage` (private mode or strict `file://` origin policy). The game falls back to session-only storage and shows `"Collection saved for this session only."` on the shelf; serve via `http://127.0.0.1:5173/` for persistent local testing. |
| Duplicate ID test fails in `assembly.test.mjs` | Two templates among `frame.html`, `ui/assembly.html`, and `ui/completion.html` share an `id=""`. Prefix new IDs with `assembly*` or `finish*` to avoid collisions. |
| Preserved prototype needed for visual reference | Open `little-circuit/prototype/index.html` — it is kept untouched as the original Night Light reference. |
