# Little Circuit — Arduino runtime and Code Lab

**Master specification · Member 3 · Lâm · Cosmo Hacks 2026**
**Approved baseline 1** · Decisions Q1–Q80 and Q90–Q101 · Approved by Lâm at Q102

## 1. Release decision

A student should be able to change a sensor value, see the line of code that responds, and explain why the device changed. The first demonstration uses Night Light. With A0 connected and the rule `light > 600`, a reading of 600 leaves D9 LOW and 601 drives it HIGH. Disconnecting A0 must produce an identifiable fault. A real reading of zero must remain a number.

| Commitment | What counts as delivered |
| --- | --- |
| Level 1 · preserve and repair | The existing editor, preview and runtime still work for all three projects. Confirmed defects have regression tests. |
| Level 2 · required | The documented Arduino subset runs offline in a bounded interpreter. Code Lab lets students edit, test, inspect and save sketches. Sections 3–8 define the scope and release checks. |
| Level 3 · stretch | A separate AVR8js engine runs compiled Uno R3 firmware. Demonstrate Blink first, then compare sensor-driven behavior across engines. |
| Deferred | Q81–Q89 and Levels 4–6. No time travel, processor inspector, compiled source debugger, generated control-flow diagrams, additional boards, physical board connection or learning platform in this release. |

The cap preserves the Level 2 debugger and execution explanations. The first Code Lab release needs basic stepping and inspection. Richer visualization is scheduled separately. Missing required features must be reported as gaps. Changing the baseline requires Lâm’s decision.

**Review guide.** Start with [the release checks](#8-release-checks), [the schedule](#9-delivery-plan) and [the approval boundary](#10-ownership-and-approval). The V2 interfaces below are proposals for teammates. Lâm’s approval authorizes independent work in `runtime/` and does not establish team acceptance.

## 2. Starting point and ownership

The [original brief](../../docs/Member-3-Arduino-runtime.docx) requests TypeScript and Vitest. The repository already uses JavaScript ES modules and Node testing. Keep that toolchain, add JSDoc for public interfaces and preserve the existing entry point. The [architecture overview](../../docs/architecture.md) still labels several implemented modules as pending. Use source and verified behavior to establish the baseline.

| Owner | Responsibility | Handoff |
| --- | --- | --- |
| Lâm · Member 3 | Language, runtime, timing, virtual board APIs, commands, diagnostics, tests, adapters and Code Lab | Document results and limitations with runnable examples |
| Minh · frontend | Game editor, scenes, animation, project data, scoring, awards and game controls | Consume runtime observations and decide mission success |
| Member 2 · simulation | Wiring, power, physical connectivity, sensor models and device responses | Supply samples and resolve pin commands against real project wiring |
| Member 4 · backend | Progress storage, revisions and optional hint service | Agree on saved fields and minimal diagnostic payloads |
| Team | Board capabilities and shared data contracts | Review V2 proposals before changing shared files |

### Baseline audit

- Keep [the runtime exports](../index.mjs) and [existing tests](../runtime.test.mjs). Preserve valid V1 calls, including editor aliases `pin` and `limit`. Minh supplies the output pin for an executable program.
- Reproduce the confirmed missing-output defect. A program with A0, `>` and 600 but no output currently writes a key named `undefined`. Reject it before execution. Never emit a write for an invalid pin.
- Audit unsupported operators, bad sample types, invalid boards, bounds, serial text and preview consistency. The current preview treats any operator other than `>` as `<`. An invalid draft should show a diagnostic and leave the applied program intact.
- [Gameplay](../../frontend/gameplay.mjs) calls `runStep`, while [the live workbench](../../frontend/main.js) also uses a filtered reading and `previewWrite`. Test both paths. Preserve existing signal smoothing, servo travel and scoring. Avoid two competing writers for the same output.
- Resolve the string board ID in [fixtures](../../shared/fixtures.mjs) to the profile in [shared contracts](../../shared/contracts.mjs) before calling an API that expects an object. Unknown boards get a clear error.
- The original brief includes a returned reading. Current V1 returns writes, serial text and fault, with errors on invalid input. Preserve that contract and use the supplied sample for the reading. Document the difference for Minh before adding any public field.

## 3. Architecture and public behavior

```text
Existing sketch fields → V1 adapter → comparison → boolean writes
Source → lexer → parser → syntax tree → semantic checks → resumable interpreter
Compiled HEX → optional AVR8js engine
                         ↓
       Virtual board, clock, serial and diagnostic events
                         ↓
       Code Lab fixtures or team integration adapters
```

Keep the three execution paths distinct. Share observable behavior where compatible. Keep mission names, expected answers, pin assignments and calibration in fixtures or project data.

| Area under runtime/ | Responsibility |
| --- | --- |
| index.mjs and adapters/ | V1 exports, V2 entry point and conversion at integration boundaries |
| language/ | Handwritten lexer, recursive-descent parser, expression precedence, source spans and semantic analyzer |
| execution/ | Resumable syntax-tree interpreter, scopes, stack, scheduler, budgets and instance lifecycle |
| hardware/ | Board profiles, pin modes, Arduino functions, serial buffer and approved library adapters |
| diagnostics/ | Stable codes, severity, source locations, messages and suggestions |
| playground/ | Code Lab source, local assets, worker adapter and standalone distribution |
| examples/, tests/, docs/ | Reproducible sketches, fixtures, automated checks and handoff guides |

Create modules as needed. Keep the engine independent of the DOM, Three.js and editor packages. Avoid global mutable execution state, dynamic JavaScript evaluation and arbitrary code imports. Each project owns an isolated instance. Run advanced sketches in a Web Worker where supported, with the same bounded core available synchronously for tests and fallback.

**V1.** Keep `validateProgram(program, board)`, `previewWrite(sketch, reading, outputPin)` and `runStep(program, sample, board)`. Check supported pins, strict comparisons and whole thresholds in the board range. Run valid but incorrect rules faithfully. A missing reading preserves its fault and keeps the valid commanded output LOW.

**V2 proposal.** Provide `createRuntime`, `compile`, `start`, `setInputs`, `tick`, `pause`, `resume`, `step`, `stop` and `reset`. Expose time, current source location, variables, pin states, serial history and execution state. Advertise capabilities per engine. A source compilation failure leaves the running program intact. A new compiled sketch is activated only on successful upload.

## 4. Level 2 language contract

| Area | Accepted behavior |
| --- | --- |
| Structure | Arduino-style setup() once and loop() repeatedly, comments, typed declarations, const, static locals and block scope |
| Types | bool, byte and char at one byte, signed and unsigned int at two bytes, signed and unsigned long at four bytes, four-byte float, void returns and string literals for serial output |
| Expressions | Arithmetic and remainder, comparisons, short-circuit logic, assignment and compound assignment, prefix/postfix increment and decrement, bitwise operations, shifts and ternary expressions with C++ precedence |
| Control flow | if, else if, else, for, while, do-while, nested loops, break, continue and return |
| Functions | Typed parameters, return values, void functions and calls to functions defined later in the same sketch |
| Arrays | Fixed-size one-dimensional arrays, initialization, indexing and bounds checks |
| Preprocessing | Simple object-like constant definitions and explicitly supported includes |
| Extensions | Controlled library registry with Servo.h first. Support attach and write. Document readCm(trigger, echo) as a Little Circuit helper. |

Use Uno-width arithmetic, integer division toward zero and unsigned wrapping. Report signed overflow, integer division by zero, uninitialized local reads and out-of-range indexing. Globals and static locals persist across loop iterations. Ordinary locals follow their block lifetime. A suspicious but legal assignment inside a condition warrants a warning and retains its actual meaning.

**Built-ins.** Support `pinMode`, `digitalRead`, `digitalWrite`, `analogRead`, `analogWrite`, `delay`, `millis`, `Serial.begin`, `Serial.print`, `Serial.println`, `map`, `constrain`, `min`, `max`, `abs`, `round`, `sqrt`, `pow`, `random` and `randomSeed`. Seed random behavior reproducibly. Recognize standard board pin symbols, pin modes and HIGH/LOW.

**Explicit exclusions.** Diagnose unsupported pointers, references, dynamic allocation, dynamic String objects, general classes and structures, templates, overloads, multidimensional arrays, multiple source files, function-like macros, conditional compilation, arbitrary libraries, inline assembly and hardware interrupts. The supported Servo object is a targeted exception.

**Diagnostics.** Distinguish errors, warnings, suggestions and information. Include stable code, category, severity, line, column, relevant source span and actionable guidance where available. Distinguish language errors from circuit faults. Keep diagnostics local, including typo suggestions. Never let hint text change evaluation.

## 5. Execution, time and protection

| Event | Required behavior |
| --- | --- |
| Successful upload | Reset clock, globals, static locals, stack, pin configuration and outputs. Preserve wiring, environment and serial history with a restart marker. Run setup once. |
| Normal execution | Consume timestamped inputs at virtual time. Repeatedly run loop within deterministic budgets independent of display frame rate. Yield regularly. No cycle-accuracy claim. |
| delay(ms) | Suspend at the call until the wake time. Preserve outputs and PWM while the simulation continues. A tick crossing a deadline must resume at the deadline. |
| millis() | Return the low 32 bits of virtual milliseconds. Test rollover from 4294967295 to zero using a wider internal clock. |
| Pause and resume | Freeze execution and virtual time. Preserve remaining delay or input wait. Resume from the same position. Workbench Hold only captures a displayed value. |
| Stop and reset | Stop terminates active execution. Reset restores initial program state. Release old workers, timers and listeners on replacement. |
| Inactive project or hidden tab | Suspend without wall-clock catch-up. Keep project instances in memory and restore their prior running or paused state on return. |
| Board power lost | Suspend and disable physical outputs. Reboot through setup when power returns. Use the simulator’s board power status. |
| Missing V2 input | Suspend at the failed read, preserve the precise fault, show prior commands and retry when the signal returns. Never fabricate zero. This is an educational simplification. |
| Open output path | Continue executing. Distinguish the commanded pin value from the disconnected device’s actual state. |

Budget all loops and nested expressions. Yield on exhaustion, warn after prolonged lack of progress and keep Pause and Stop responsive. A busy loop can be intentional. Enforce limits before expensive allocations. Test the worker and synchronous fallback.

| Provisional protection | Starting value |
| --- | --- |
| Source / tokens / syntax-tree nodes | 64 KiB / 20,000 / 20,000 |
| Parser nesting / call depth | 128 / 64 |
| Array length / total simulated variable storage | 1,024 elements / 16 KiB |
| Operations per scheduling slice | 10,000 |
| Serial history / line length | 1,000 lines / 2,048 characters |

These configurable limits protect the host. They do not represent Uno memory capacity. Profile and tune against a typical sketch compile time below 100 ms, normal UI feedback below 100 ms and main-thread slices below 4 ms. Record test hardware and actual measurements.

## 6. Integration contract for team review

Use [the current simulation](../../simulation/index.mjs) through adapters. Develop the following V2 shape locally until teammates agree. The sample shows an independent multi-device test fixture.

```json
{
  "version": 2,
  "timestamp": 1500,
  "powered": true,
  "fault": null,
  "analog": {
    "A0": { "value": 854, "fault": null },
    "A2": { "value": null, "fault": "PIN_MISMATCH" }
  },
  "digital": { "D2": { "value": false, "fault": null } }
}
```

Return timestamped commands with typed values. Keep serial, diagnostics and transitions available as separate observations.

```json
{
  "timestamp": 1500,
  "outputs": {
    "D9": { "mode": "digital", "value": true },
    "D6": { "mode": "pwm", "value": 0 },
    "D5": { "mode": "servo", "value": 80 }
  }
}
```

- Normalize pin numbers against the active profile. For Uno R3 use A0–A5 for analog input, D0–D13 for digital I/O and D3, D5, D6, D9, D10 and D11 for PWM. Use 0–1023 for ADC, 0–255 for PWM and 0–180° for servo commands.
- The existing resolver tests truthiness. Never send it command objects. Pass booleans for supported V1 actions. A zero PWM value must stay off. Preserve intermediate duty cycles and angles in V2. Report unsupported conversions instead of inventing physical behavior.
- Smart Bin uses a D7 trigger and D8 echo in the working fixture. Carry distance in centimetres through a sensor-specific helper. A digital HIGH or LOW cannot encode centimetres. Keep the helper payload and angle resolution on the team handoff list.
- Scenario tests feed timestamped inputs and capture observable transitions. Minh supplies project expectations, acceptance windows and scoring. Keep live readings, preview cases, requested servo angles and actual shaft positions distinct.
- Save version, engine, board, source and settings locally. Recompile after reload. Exclude syntax trees, workers, stack and transient variables. Preserve awards separately from attempts. Coordinate optional online saves and revision handling with Member 4. Keep source out of AI requests by default.
- Integration decisions for teammates include richer input models, typed output resolution, the active game execution path, timing of mission checks and the save schema. Verify independently with fixtures until these are agreed.

## 7. Code Lab and optional AVR execution

### Little Circuit — Code Lab

Deliver a separate offline HTML build at `runtime/playground/dist/index.html`. Bundle CodeMirror 6, scripts, fonts, assets and licenses locally. Use the [workshop palette](../../frontend/ui/materials.css), restrained brass controls, dark green editor, readable monospace code and LCD-style measurements. Keep editor dependencies out of the core.

| Stage | Experience |
| --- | --- |
| 1.0 · essential | Verify, run, pause, resume, step, reset and stop. Edit with syntax highlighting, line numbers, indentation, bracket matching and inline diagnostics. Adjust sensors, see LED brightness and servo commands, inspect variables and pins, and read buffered serial output. |
| 1.5 · high priority | Example browser, configurable virtual components, sketch management and serial plotter. Include offline import and export in the release gate even if other enhancements slip. |
| 2.0 · selective showcase | Explain Execution, richer debugger, execution timeline and virtual logic analyzer. Prioritize explaining a comparison before extra panels. No Level 4 dependency. |

**Editor and debugging.** Provide undo/redo, search and replace, folding, bracket closing, font sizing, API-aware completion and signatures. Highlight the current statement. Plan breakpoint markers, step into/over/out, loop stepping, call stack and read-only watches after basic stepping. Explain Execution uses actual events to show how a value such as 854 makes `light > 600` true.

**Instruments.** Configure LED, button, switch, potentiometer, light, moisture, ultrasonic, servo and board pin displays. Check conflicts and pin capabilities. Label simplified fixtures. Use lightweight SVG or canvas. Speed choices are 0.1×, 0.5×, 1×, 2×, 5× and 10×. Game speed defaults to 1×.

**Serial and plotting.** Accept valid baud settings, timestamp lines and batch display updates. Bit-level transmission timing is outside Level 2. Plan multi-series plots, pause, scaling, time windows, cursor inspection, threshold guides and CSV export. Label recorded events and requested PWM values accurately.

**Learning and files.** Offer beginner and advanced views over the same project. Include Blink, Fade, button, serial, thresholds, averaging, timing, project examples and broken exercises. Supply objectives, component presets, expected behavior and optional challenges. Keep solutions separate from normal missions. Support new, rename, duplicate, autosave, recovery, validated .ino import/export and versioned .lclab projects with source, board and components. Provide explicit export if storage is blocked.

**Access.** Use a desktop editor with collapsible side panels and bottom console. Adapt to tablet panels and switchable phone views. Support keyboard use, visible focus, 44 px controls, non-color fault cues, accessible diagnostics, text resizing and reduced motion.

### Level 3 stretch

Keep the educational interpreter selected by default. Offer a distinct Uno R3 / ATmega328P engine using [AVR8js](https://github.com/wokwi/avr8js). It executes precompiled firmware. Follow the [Arduino sketch build process](https://docs.arduino.cc/arduino-cli/sketch-build-process/) using a local Arduino CLI setup for developers. Record compiler, core and library versions. The standalone browser can run supplied firmware offline without compiling C++.

1. Validate Intel HEX records, checksums, sizes and addresses. Demonstrate Blink on D13 with visible transitions.
2. Connect GPIO, timers, ADC, serial and PWM. Explore interrupts and servo behavior after fundamentals work. Defer EEPROM, SPI and I²C devices.
3. Run compatible code in both engines with equivalent snapshots. Compare observable transitions with documented timing tolerances. Test 281, 511, 600, 601 and 854 against the same Night Light rule.
4. Keep ELF-based source debugging deferred. Local services, browser compilation and online compilation are outside the initial build. No external compilation requests.

## 8. Release checks

All boxes start open. A passing result needs recorded evidence. Existing test results are a baseline only.

### Required project cases

| Fixture | Observations to verify |
| --- | --- |
| Night Light | With matched A0 or A1 and > 600, D9 is LOW at 281, 511 and 600, HIGH at 601, 853 and 854. The starter < 600 rule runs in reverse away from equality. A1 wire with A0 selection produces PIN_MISMATCH. Verify both repair paths. |
| Plant Alert | A2 and < 300 drive D6 HIGH at 0 and 200, LOW at 300 and 500. No D9 command. A device wired only to D9 stays off. |
| Smart Bin | Preserve the starter D4 lead and inverted comparison as repair tasks. With the lead on D5 and < 20, open at 10 cm and close at 20 and 50 cm. Test trigger disconnection and the ordered near/far trial. |

### Required acceptance checklist

- [ ] Test valid V1 behavior, invalid pins, missing output, wrong operators, 0 and 1023 boundaries, 1024, fractions, missing signals, custom boards and serial data. Verify the three cases above without mission-specific runtime logic.
- [ ] Execute positive and negative examples for every supported language feature and API. Verify scope, return values, array bounds and arithmetic diagnostics.
- [ ] Run Blink at 0, 500, 1000, 1500 and 2000 ms. Expect HIGH, HIGH, LOW, LOW and HIGH. Verify rollover, deterministic replay, program isolation and upload recovery.
- [ ] Verify runaway-program controls, allocation limits, serial flooding, hidden-tab suspension, power loss and repeated uploads without leaked instances.
- [ ] Demonstrate editing, running, pause/step/reset, sensor changes, LED/PWM/servo output, variable inspection, serial output, errors and file round trips.
- [ ] Open the standalone build directly offline. Test blocked storage, worker fallback, keyboard navigation, small screens, reduced motion and a second device where available.
- [ ] Run runtime, simulation and relevant frontend tests. Add browser checks and record failures separately from unavailable dependencies. Aim for at least 90% line coverage in the interpreter core. Report uncovered behavior.
- [ ] Document limitations, AI assistance, dependencies, licenses, team integration status and demo instructions. Verify unrelated teammate files remain untouched.

**Optional evidence.** Track Level 3 results separately. Missing HEX, Blink, ADC or differential tests cannot block a stable Level 2 release.

**Baseline commands from the repository root** (PowerShell)

```powershell
node --test runtime/runtime.test.mjs
node --test runtime/*.test.mjs simulation/*.test.mjs
Push-Location frontend
node --test --test-isolation=none tests/*.test.mjs ../runtime/*.test.mjs ../simulation/*.test.mjs
Pop-Location
```

Add a runtime package test script that includes nested suites once introduced. Earlier checks passed three runtime and five simulation tests. The wider suite encountered a missing `three` dependency. Follow [operations](../../docs/operations.md) for frontend dependencies in an isolated setup. The frontend build overwrites the generated HTML file.

## 9. Delivery plan

Dates are targets for December 2026 and January 2027. Reassess after every milestone.

| Dates | Outcome and evidence |
| --- | --- |
| Dec 30–31 | Preserve work, inventory existing behavior, write failing regressions, repair V1 and document the baseline. |
| Jan 1–3 | Tokenize and parse sketches, retain source locations and check semantic errors. |
| Jan 4–6 | Execute variables, branches, loops, functions and arrays. Verify persistent state and resumable control flow. |
| Jan 7–8 | Connect virtual hardware, timing, safety limits and fixtures. |
| Jan 9–11 | Deliver the first offline Code Lab build. Coordinate the team’s Jan 9 second-laptop test using the latest playable build. |
| Jan 12–13 | Exercise all three projects, collect beginner feedback, review playtest notes and prepare the explanation demo. |
| Jan 14–15 | Attempt AVR Blink and ADC comparison only if the required work is stable. Otherwise fix Level 2 gaps. |
| Jan 16 | Feature freeze, integration regression run, accessibility and performance checks. |
| Jan 17 | Handoff, demo rehearsal and team submission target. |
| Jan 18 | Contingency for critical fixes and submission support. |

The [official deadline](https://cosmohacks.devpost.com/rules) is January 18, 2027 at 4 PM CST, January 19 at 5 AM in Vietnam. Follow the [Devpost submission instructions](https://cosmohacks.devpost.com/) for the division introduction, 2–3 minute team demo, repository history, attribution, prior work and AI disclosure.

**Demo sequence.** Show the broken lamp, trace the missing signal, repair the pin, observe the wrong comparison, step through the corrected rule and move from bright to dark. Ask a beginner to explain the result and demonstrate the second repair path. Show AVR comparison only if verified.

## 10. Ownership and approval

- Work on `Lam` tracking `origin/Lam`. Recheck Git status before builds and preserve any local changes to `frontend/index.html`. Never stage unrelated work. Use small local milestone commits after approval. Push, PR creation, merge, external publication, destructive actions and major scope changes remain under Lâm’s control.
- Use JavaScript ES modules, JSDoc and Node tests. Isolate package manifests, lockfile and dependencies in `runtime/`. Add CodeMirror, esbuild, AVR8js and development tools only at the relevant milestone.
- Start each defect or feature with a failing test, implement the smallest correct change, refactor and rerun regressions. Use the agreed code-review, diagnosing-bugs and TDD workflows during implementation. Check visual behavior in a browser.
- Maintain `runtime/README.md`, `runtime/DEVLOG.md` and focused guides under `runtime/docs/` as work lands. Cover architecture, language, runtime API, diagnostics, testing, decisions, roadmap and teammate integration. Keep documentation in English. Distinguish inherited code, Lâm’s contributions, AI assistance and verified outcomes.
- Teach each milestone through the concept, theory, implementation, verification, a small experiment and a short explanation Lâm can use in the demo.

### Decision record

| Accepted questions | Specification coverage |
| --- | --- |
| Q1–Q6 | Scope, ownership, mentorship and workflow |
| Q7–Q14 | Offline interpreter, multi-pin programs, diagnostics and playground |
| Q15–Q23 | Architecture, compatibility, worker isolation and engine boundaries |
| Q24–Q35 | Language, data types, libraries and exclusions |
| Q36–Q48 | Virtual time, state, scheduling, faults and limits |
| Q49–Q59 | V1 and V2 integration, team handoff and persistence |
| Q60–Q74 | Code Lab experience and staged delivery |
| Q75–Q80 | Optional compiled AVR execution and comparison |
| Q81–Q89 | Deferred by Lâm |
| Q90–Q101 | Engineering standards, verification, delivery and acceptance |

**Q102 approved.** Milestone 0 begins in `runtime/` with a reproducible audit and regression tests for inherited behavior. Local milestone commits are approved. Team-wide contract changes remain subject to coordination.
