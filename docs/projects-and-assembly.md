# Projects & Product Assembly

This document details the reusable project data schema in `projects/`, the three playable
inventions, the 8-part ground-up **Product Assembly Bench**, and how to add a fourth project
without modifying shared engine logic.

Related documents: [architecture.md](architecture.md), [frontend.md](frontend.md),
[tech-stack.md](tech-stack.md).

## 1. Project registry layout

```
projects/
├── catalog.mjs          Shelf order, display titles, briefs, availability flags
├── lessons.mjs          Combines project configs with wiring kits, tasks, hints & boardDesc
├── inventory.mjs        Builds the 11-jumper kit (installed + spares) per project
├── night-light/
│   ├── project.mjs      Night Light pins, initial sketch, reading formula, sample cases
│   └── wires.mjs        5 initial jumpers + contact groups
├── plant-alert/
│   ├── project.mjs      Plant Alert pins, initial sketch, moisture reading, sample cases
│   └── wires.mjs        5 initial jumpers + contact groups
└── smart-bin/
    ├── project.mjs      Smart Bin pins, D7/D8 ultrasonic + D5 servo, near/far cases
    └── wires.mjs        7 initial jumpers + contact groups
```

## 2. The three playable inventions

| Field | `01` Night Light | `02` Plant Alert | `03` Smart Bin |
| --- | --- | --- | --- |
| **`projectId` / `version`** | `night-light` / `1` | `plant-alert` / `1` | `smart-bin` / `1` |
| **Sketch file** | `NightLight.ino` | `PlantAlert.ino` | `SmartBin.ino` |
| **Sensor & input pin(s)** | LDR light sensor (`A0`–`A5`) | Moisture probe (`A0`–`A5`, wired `A2`) | Ultrasonic HC-SR04 (`D7` trig, `D8` echo) |
| **Actuator & output pin** | Amber LED on `D9` | Warning LED on `D6` | Hinged lid servo on `D5` |
| **Initial wiring fault** | Yellow signal lead on `A1` while sketch reads `A0` (`PIN_MISMATCH`) | Green LED lead on `D9` while sketch drives `D6` | Green servo lead on `D4` while sketch drives `D5` |
| **Initial sketch** | `analogRead(A0) < 600` | `analogRead(A2) < 600` | `readCm(D8) > 20` |
| **Valid repair** | Move yellow wire to `A0` **or** edit sketch to `A1`; change `<` to `>` with threshold `511`–`852` | Move green wire to `D6`; lower threshold to `201`–`300` (with `<`) | Move green wire to `D5`; change `>` to `<` (with `20`) |
| **Reading scale** | `Math.round(939 - 774 * b / 100)` (`0–100%` brightness) | Direct `0–1000` simulated moisture | Direct `2–80 cm` simulated hand distance |
| **Scoring sample cases** | `281` off, `511` off, `853` on | `200` on, `300` off, `500` off | `10 cm` open, `20 cm` shut, `50 cm` shut |
| **Live final test** | Dim below `20%` brightness | Move slider to `≤ 200` (Dry) | Ordered: Near `≤ 10 cm` (`80°`) → Far `≥ 50 cm` (`0°`) |
| **Jumpers (installed / total)** | `5 / 11` | `5 / 11` | `7 / 11` |

## 3. Ground-up 8-part Product Assembly Bench

Once a project's live circuit passes, the **Assembly Bench** (`frontend/assembly/bench.js` +
`frontend/assembly/products.js`) opens with an **empty cutting mat** so the player builds the
complete physical product from the ground up rather than snapping tokens onto a pre-built figurine.

Each part defines:
- Local mount coordinates `base: [x, y, z]`
- Prerequisites `needs: number[]` enforced by `missing()` and `fits()` in `frontend/assembly/fitting.mjs`
- Physical insertion vector `dir: [dx, dy, dz]` used for the `230 ms` cubic ease-out seating animation
- A matching translucent amber **3D ghost mount** rendered at `base` when selected and unlocked

### Night Light — Bedside Desk Lamp (8 parts)

| # | Part | Needs | Insertion | Key physical details |
| --- | --- | --- | --- | --- |
| `0` | **Weighted base** | — | Top drop | Rubber grip feet, brass rotary switch, rear grommet + braided power cord, 4 brass M3 standoffs, warm light pool |
| `1` | **Uno R3 board** | `[0]` | Front seat | Cloned Uno R3 PCB + 4 M3 mounting screws |
| `2` | **Wiring harness** | `[1]` | Drop in | 3-wire sensor lead + 2-wire LED driver + inline 220Ω striped resistor |
| `3` | **Brass stem** | `[0]` | Top slide | Knurled base collar, curved brass gooseneck tube, joint rings, top socket |
| `4` | **Vented housing** | `[1, 2, 3]` | Top lower | Teal aluminum shell (cutaway-capable), front louvers, copper side trim, power status LED |
| `5` | **LDR sensor bezel** | `[2, 4]` | Front press | Photoresistor module + brass/steel aperture ring in the housing cutout |
| `6` | **LED diffuser** | `[2, 3]` | Upward screw | Finned aluminum star heatsink, glowing filament core, translucent frosted glass globe |
| `7` | **Enamel shade** | `[6]` | Top lower | Spun teal dome (cutaway-capable), white reflective liner, rolled brass rim, copper/brass finial |

### Plant Alert — Smart Terracotta Planter (8 parts)

| # | Part | Needs | Insertion | Key physical details |
| --- | --- | --- | --- | --- |
| `0` | **Terracotta pot** | — | Top drop | Glazed clay drip saucer, tapered pot, decorative cream & copper rim bands |
| `1` | **Electronics bay** | `[0]` | Front clamp | Weatherproof teal rear housing, dark rubber splash gasket, 4 brass standoffs |
| `2` | **Uno R3 board** | `[1]` | Front seat | Vertically mounted Uno R3 PCB + 4 M3 screws |
| `3` | **LED & harness** | `[2]` | Front plug | Internal wire loom + panel-mount amber warning LED bezel |
| `4` | **Potting soil** | `[0]` | Top fill | Aerated potting bed with perlite granules; darkens and glistens with moisture |
| `5` | **Seedling** | `[4]` | Top plant | Rooted leafy seedling + flower bud (scales with moisture) + animated falling water droplets |
| `6` | **Moisture probe** | `[4, 2]` | Top push | Dual gold-plated tines, sensor head with status LED, rubber gland, 3-wire cable over rim |
| `7` | **Splash faceplate** | `[3]` | Front seal | Chamfered cover (cutaway-capable), nameplate, brass viewing ring, 4 corner screws |

### Smart Bin — Motorized Touchless Trash Bin (8 parts)

| # | Part | Needs | Insertion | Key physical details |
| --- | --- | --- | --- | --- |
| `0` | **Bin base frame** | — | Top drop | Non-slip rubber base, stainless foot pedal bar, 4 corner posts, inner liner collar |
| `1` | **Outer bin shell** | `[0]` | Top lower | Brushed slate-blue body (cutaway-capable), stainless top rim, side carry handles, rear bay standoffs |
| `2` | **Uno R3 board** | `[1]` | Front seat | Uno R3 PCB + 4 M3 screws inside the rear electronics bay |
| `3` | **Ultrasonic sensor** | `[1, 2]` | Front mount | Twin metallic HC-SR04 barrels, power LED, 4-wire ribbon harness, animated cyan sonar ping rings |
| `4` | **Servo & bracket** | `[1, 2]` | Side bolt | Orange micro-servo in black L-bracket with side screws + routed 3-wire lead |
| `5` | **Hinged lid** | `[1]` | Top rest | Cream domed lid, brass handle, rubber bumper pads, rear pivot shaft & twin brass hinge knuckles |
| `6` | **Servo linkage** | `[4, 5]` | Side snap | Mechanical crank horn + brass push-rod + steel clevis pin coupled to the lid (`0°` ↔ `80°`) |
| `7` | **Access cover** | `[2]` | Front close | Louvered service door (cutaway-capable) with 4 corner screws |

## 4. Built-product interactivity & Rebuild flow

When all 8 parts are fitted, the tray swaps to **Try it out** (`#tryProduct`):
- **Live slider (`#trial`):** Runs the player's actual repaired Sketch rule (`previewWrite`) against the assembled 3D product.
- **Interactive quick-action (`#tryAction` or clicking directly on the 3D product):**
  - **Night Light — `Toggle Day / Night`:** Smoothly animates brightness between daylight (`88%`) and night (`8%`), dynamically dimming the Assembly Bench lighting so the glowing filament and warm glow pool light up the dark mat.
  - **Plant Alert — `Water / Dry plant`:** Animates 3D falling water droplets into the pot while transitioning soil moisture, perking up the seedling/bud, darkening the soil, and toggling the alert LED.
  - **Smart Bin — `Wave hand 👋`:** Emits pulsing 3D cyan sonar rings from the ultrasonic sensor, sweeps distance to `6 cm` (swinging the lid to `80°` via the servo linkage), holds, and sweeps back to `70 cm` (`0°`).
- **Cutaway inspect (`#cutaway` — `X-ray shell` / `Solid shell`):** Sets outer housing materials translucent (`opacity: 0.24`, `depthWrite: false`) so players can inspect the Uno R3, wiring harness, LED filament, and servo linkage working inside.
- **3D inspection:** Drag horizontally & vertically to orbit/tilt around the build, scroll to zoom (`0.75×`–`1.55×`), or click **Rotate ↻**.
- **Rebuild anytime (`Rebuild ↺`):** Available both inside `#assemblyBar` (`#rebuildParts`) and on the Completion Slip (`#rebuildFromSlip`). Clears fitted parts back to `0 / 8` without resetting the circuit or revoking the earned shelf award.

## 5. Completion showcase & repair notes

Clicking **Finish build →** opens `#finish` (`frontend/controllers/completion.js`):
- Plays a 3-second 3D working demonstration (`frontend/models/showcase.js`) with captions.
- Displays a stamped **Repair Slip** (`frontend/controllers/repair-notes.mjs`) showing the applied rule and two measured observations (or clearly labeled `Sample tests` if one reading wasn't captured during play).
- Persists the earned award in `localStorage` by `projectId` + `version` and places a miniature working keepsake on the workbench shelf.

## 6. How to add a fourth project

1. Create `projects/<new-id>/project.mjs` and `projects/<new-id>/wires.mjs` following `night-light/` or `smart-bin/` (include `projectId`, `version`, `inputs`, `output`, `sketch`, `reading`, `cases`, `finalTest`, `tasks`, and `boardDesc`).
2. Register the project in `projects/catalog.mjs` and `projects/lessons.mjs`.
3. Add its 8-part build definition in `frontend/assembly/products.js` (returning `root`, `parts`, `run`, `setCutaway`, `pulse`) and its completion animation in `frontend/models/showcase.js`.
4. Add unit tests for its wiring, rule evaluation, and 8-part assembly dependencies under `frontend/tests/`.
5. Run `npm test && npm run build` in `frontend/`.
