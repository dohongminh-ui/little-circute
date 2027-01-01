# Runtime development log

## Final milestone · AVR8js

**Owner** Lâm, Member 3 · **Starting revision** `a94564d` on `Lam`

The [firmware console](docs/AVR.md) executes five locally compiled Uno examples or a validated flash HEX file offline. CLI 1.5.0 could not resolve its installed packages directory. The direct AVR GCC build used core 1.8.8. The alternative CLI script path remains unverified. No physical hardware was tested.

Computer Use in Chrome exposed a stale Running label behind the console. The retest showed Suspended and a frozen 4,443 ms sketch clock until close. Pin states now have text labels. Review also caught an interpreter fallback when AVR worker startup failed and a browser assertion that accepted the initial LOW as a full blink. Both have regression checks.

All 157 runtime tests passed inside 249 JavaScript checks. Instrumented lines reached 99.75%. The 21 offline browser tests passed in both Chrome and Edge. Four backend tests passed. Codex and review agents assisted with implementation, QA and the [project record](docs/Little-Circuit-Progress.pdf). The team’s live game remains unchanged.

## Team integration · local handoff

**Owner** Lâm, Member 3 · **Starting revision** `91b840e` on `Lam`

The [handoff example](examples/team-handoff.mjs) connects the team’s real lesson, frontend signal filter, simulator and progress record to a portable Code Lab sketch. [Workbench](docs/WORKBENCH.md), [component](docs/COMPONENTS.md) and [progress](docs/PROGRESS.md) guides describe the three opt-in boundaries. Review found that a device driven through a relocated lead could be reported as both on and disconnected. Resolution now identifies the command socket separately from the assigned one.

All 20 new integration tests passed. The 152 runtime tests and 244 combined JavaScript tests include those cases. Instrumented module line coverage reached 99.78%. Four existing Python backend tests passed. A separate local check fed JavaScript payloads into the Python store and hint service, confirming an exact in-memory SQLite round trip, stale-revision rejection and a level-two authored hint. No network requests or persistent backend writes were made.

Lâm requested parallel integration work while completing the debugger. Codex and three integration subagents assisted with implementation, review and documentation. The inherited live game, shared files, simulation and backend remain unchanged. Live activation, scoring, richer physical outputs and save-schema adoption still need team agreement. The existing frontend module-type warning remains.

## Milestone 9 · Code Lab 2.0

**Owner** Lâm, Member 3 · **Starting revision** `2744d3f` on `Lam`

[Open the offline lab](playground/dist/index.html) and follow the [debugger experiment](docs/CODE-LAB.md). An opt-in execution trace records actual converted comparisons, decisions, calls and assignments. The panel exposes source-linked events, call frames, read-only watches and a virtual logic analyzer based on command transitions. The scheduler supports breakpoints and depth-aware stepping.

Review found extra virtual work charged for breakpoint stops, a ternary decision recorded after its selected operand, and Step Out running the first statement of a conditional branch. Regression tests cover all three, including a comparison of identical commands and timestamps with and without 1,000 breakpoint stops. Browser checks caught double padding that displaced the gutter click target.

The Code Lab revision passed 132 Node runtime tests, 224 combined JavaScript tests including those runtime tests, and all 19 offline browser tests in both Chrome and Edge on one Windows machine. Layout checks covered 320–1280 px widths. A second device, other browser engines and physical hardware remain unverified. Team integration tests are counted separately.

Codex assisted with implementation, testing, review and documentation. No new dependencies. The debugger observes the educational interpreter and retains bounded history. Physical waveforms, time travel and compiled AVR debugging are outside this milestone.

## Milestone 8 · Code Lab 1.5

**Owner** Lâm, Member 3 · **Starting revision** `dd634dd` on `Lam`

[Open Code Lab](playground/dist/index.html) or follow the [moving average demonstration](docs/CODE-LAB.md). The searchable example browser includes ten lessons with editable copies. The sketchbook keeps named drafts and suspends inactive sessions. Configure assigns sensor and output pins. The Serial Plotter displays measured samples with time windows, scale, threshold, cursor inspection, Hold and CSV export. The version 2 project format includes wiring and lesson settings. Older compatible files and the 1.0 recovery slot migrate locally.

Review identified inconsistent pin conflict validation, lost undo history and a plot that could mix readings from consecutive runs. Shared validation and per-sketch editor and plot state now cover those cases. Regression tests also verify a paused clock and held plot across sketch changes, independent duplicated drafts, and a custom wiring round trip without overwriting the original.

Node passed 125 runtime tests and 217 combined JavaScript tests including the runtime suite. Core line coverage was 99.70% and excludes the UI. All 16 offline Playwright tests passed in both Chrome and Edge on one Windows machine. Layout checks included 320–1280 px widths. The existing frontend module-type warning remains. A second physical device and other browser engines remain unverified.

Codex assisted with implementation, review, tests and documentation under Lâm’s approved plan. No new dependencies or edits outside runtime. The fixture models commands. It does not simulate physical travel or replace the game. Export each project separately for portability. Browser storage is limited and transient sessions end when the page closes.

## Milestone 7 · Code Lab 1.0

**Owner** Lâm, Member 3 · **Starting revision** `6624483` on `Lam`

[Open the offline build](playground/dist/index.html) or follow the [demo and build guide](docs/CODE-LAB.md). CodeMirror 6 edits sketches with inline diagnostics. A bundled worker runs the educational interpreter with a synchronous fallback. The scheduler accepts an optional paused start and opt-in delay stepping. Existing callers retain their defaults. The simulated bench displays commanded levels and requested angles.

Review found that oversize exports could fail to reopen, sensor pins could overlap outputs and switching sketches could retain the earlier serial display. Tests cover all three fixes. Responsive checks also caught a collapsed console when hiding the bench. All nine offline browser tests passed in Chrome and Edge on the same Windows machine. Tests exercised local file URLs, phone dimensions, keyboard use with reduced motion, blocked storage, worker fallback and file round trips. Layout checks covered widths from 320 through 1440 pixels. A second physical device, hardware and other browser engines remain unverified.

Node v26.13.1 passed 121 runtime tests and 213 combined JavaScript tests including the runtime suite. Core line coverage was 99.70%. Browser tests are separate from the coverage count. The existing frontend module-type warning remains.

Lâm approved the design and scope. Codex assisted with the original bench illustration, implementation, review, testing and documentation. CodeMirror, Lezer, related packages and fonts are credited with bundled licenses under Help. esbuild and Playwright are development tools. All new dependencies and files stay under runtime. The live game, team simulator, shared contracts and backend remain unchanged.

## Milestone 6 · Simulation adapters and scenario replay

**Owner** Lâm, Member 3 · **Starting revision** `1f19a7b` on `Lam`

The [local adapter](adapters/simulation.mjs) connects the scheduled Uno to Member 2’s existing simulation functions. The [replay](examples/replay.mjs) runs Night Light, Plant Alert and Smart Bin without changing the game. The [guide](docs/SIMULATION.md) includes a wire repair and team handoff.

Review found that null brightness could be coerced to darkness, invalid triggers could create channels, unrelated pull-ups could receive faults and short PWM pulses could disappear from conversion reports. Regression tests cover each case. The adapter and board share the distance key format and reading limits.

All 120 runtime tests including 14 new adapter tests passed. The combined suite passed 212 tests, including the runtime suite. Runtime line coverage reached 99.70% and the adapter reached 100% lines and 96.04% branches. The frontend bundled in memory. Its existing module-type warning remains. No browser or physical-device test was performed.

Codex assisted with implementation, review, tests and documentation. The shared fixtures and simulator are inherited team work. Each replay models one sensor and one output device. Servo angles and intermediate PWM remain commands pending team agreement on physical resolution. No dependencies, frontend, shared contracts or simulator files changed.

## Milestone 5 · Virtual hardware and scheduling

**Owner** Lâm, Member 3 · **Starting revision** `2a84704` on `Lam`

Select the virtual Uno to drive interpreter requests automatically. [Blink](examples/blink.mjs) demonstrates delays, and the [API guide](docs/RUNTIME-API.md) covers timestamped snapshots, stepping, pause, power loss, worker startup and the manual driver. The [board tests](tests/hardware.test.mjs) exercise Night Light, Plant Alert and Smart Bin independently of the live game.

Review exposed a lost power sample during upload, a double loop after setup delay, stepping stuck at an automatic wake, and missing warnings during polling. A power-cycle trace also showed silent deletion of outputs. Pin releases now produce explicit events. Queue capacity is checked before copying. Serial flooding previously did unbounded work per slice. The runtime charges bytes, overwrites old lines in a ring and caches decoded string literals per interpreter.

Node v26.13.1 on an AMD Ryzen 7 7735HS passed 106 runtime tests including 22 new hardware and worker tests, and 198 combined JavaScript tests including the runtime. Runtime coverage was 99.68% lines and 98.82% branches. The frontend bundled in memory. Its existing module-type warning remains.

Local synchronous timings in milliseconds for 100 calls after 10 warm-ups follow. Night Light read A0 at 854 and drove D9 every 10 ms. The flood repeatedly printed a string of 30,000 escaped newlines in setup. The measurements exclude UI and worker messaging.

| Call | 95th percentile | Maximum |
| --- | ---: | ---: |
| Compile Night Light | 0.305 | 0.625 |
| Advance Night Light by 16 ms | 0.233 | 0.559 |
| One bounded serial flood slice | 1.707 | 2.092 |

Codex assisted with implementation, tests, review and documentation under Lâm’s approved plan. The team’s V1 game, simulator and shared contracts are unchanged. Worker tests used Node worker threads and simulated startup failures. Browser integration, physical devices and UI timing remain unverified. Confirm the proposed distance channel, release events and typed output resolver with Member 2 before game integration.

## Milestone 4 · Resumable interpreter

**Owner** Lâm, Member 3 · **Starting revision** `ccc8ea8` on `Lam`

The public runtime entry now exports createRuntime alongside the V1 functions. The [interpreter](execution/interpreter.mjs) drives a stack of generators, preserving nested expressions, function frames, arrays and static variables across slices. The [API guide](docs/RUNTIME-API.md) documents stepping, source inspection, storage accounting, local math helpers and the request/reply boundary for Milestone 5.

Review found that pause could be lost when a sensor replied, map could hide intermediate overflow and an empty busy loop could warn without a location. All three cases have regression tests. Ternary expressions now use the common numeric type determined during analysis. Character and string literals share an escape decoder.

On Node v26.13.1 the [19 interpreter tests](tests/interpreter.test.mjs), 84 runtime tests and 176 combined JavaScript tests passed. Counts overlap. Execution modules reached 100% line and function coverage. A separate check ran the same recursive array sketch for ten iterations at each budget from 1 through 100. All final snapshots matched. The existing frontend module-type warning remains.

Codex assisted with design, implementation, tests, review and documentation. No dependencies or frontend edits. The [counter demo](examples/counter.mjs) runs without hardware. Virtual time, sensor sampling, physical output resolution, serial buffering and browser worker integration remain separate work.

## Milestone 3 · Semantic analysis

**Owner** Lâm, Member 3 · **Starting revision** `adb9437` on `Lam`

The [analyzer](language/analyzer.mjs) checks a complete sketch after parsing. It collects function signatures before visiting bodies and tracks visible symbols in nested scopes. It checks entry points, return paths, assignments, loop control, array sizes, known indexes, Arduino calls and constant operations. The [language guide](docs/LANGUAGE-SPEC.md) documents signatures, limits, diagnostics and deferred runtime behavior.

Review found that array initializers, call arguments and return values needed the same width checks as scalar declarations. The analyzer now also handles a guaranteed return from the first do-while iteration and detects assignments nested inside conditions. Serial signatures explicitly declare support for text. The typo example reports ligth at line 4, column 9 with light as the suggestion.

On Node v26.13.1, all 16 [semantic tests](tests/analyzer.test.mjs), 65 runtime tests and 157 combined JavaScript tests passed. Counts overlap. The analyzer reached 100% line and function coverage and 99.15% branch coverage. The existing frontend module-type warning remains.

A separate seeded smoke test combined 19 operand forms and 19 operators into 5,000 sketches. It verified result consistency and diagnostic spans, with 2,391 accepted and 2,609 rejected. These checks do not establish correctness for every sketch.

Codex assisted with the code, tests, review and documentation. No new packages or frontend changes. The analyzer runs entirely locally. It does not execute a sketch, make network calls or decide mission success.

## Milestone 2 · Parser and abstract syntax tree

**Owner** Lâm, Member 3 · **Starting revision** `cb563a5` on `Lam`

The [parser](language/parser.mjs) consumes Milestone 1 tokens, builds a source-located tree and returns the first diagnostic on failure. It uses recursive descent and precedence climbing. Both active recursion and output tree height are bounded. An iterative chain of additions can produce a deep tree even when the source has no parentheses.

The [14 parser tests](tests/parser.test.mjs) cover declarations, functions, arrays, loops, operator binding, directives, nested statements, invalid input and resource limits. Review caught overly permissive header spelling, a rejected trailing comma in array initializers and a missing macro value pointing to the following line. Regression cases now cover those inputs.

On Node v26.13.1, all 49 runtime tests and 141 combined JavaScript tests passed. Parser line, function and branch coverage each measured 100%. A separate seeded run checked 5,000 mixed syntax inputs for crashes and out-of-range diagnostics. The existing frontend module-type warning remains.

Codex assisted with implementation, tests, review and documentation. No new dependencies or changes to the game. The [language guide](docs/LANGUAGE-SPEC.md) describes the tree and limits. The parser does not resolve names, validate types, expand directives or run sketches.

## Milestone 1 · Lexer and tokenizer

**Owner** Lâm, Member 3 · **Starting revision** `da74615` on `Lam`

The new [lexer](language/lexer.mjs) exposes `tokenize(source, options)` independently of the V1 engine. A single pass preserves source spelling and locations, skips comments and whitespace, and resolves longer operators first. Diagnostics stop the scan at the first lexical error. The default limits are 64 KiB of UTF-8 input and 20,000 tokens excluding EOF. See the [language guide](docs/LANGUAGE-SPEC.md) for examples and limitations.

The [13 new cases](tests/lexer.test.mjs) include a complete Night Light sketch, CRLF and Unicode locations, malformed literals, resource budgets and explicit signed types. Review found that signed was initially treated as a name. A regression test now distinguishes it from signedValue. Tokens and diagnostics share a source span helper.

On Node v26.13.1, all 35 runtime tests and all 127 combined JavaScript tests passed. The lexer measured 100% line, function and branch coverage. A separate seeded check verified token ordering, source slices and diagnostic bounds on 5,000 generated inputs. Four 64 KiB stress cases exercised long names, numbers and comments. The existing frontend module-type warning remains.

Codex assisted with implementation, tests, review and documentation under Lâm’s approved design. This milestone adds no dependencies. The lexer leaves directive processing, grammar, types and execution to later stages. V1 and the frontend bundle remain unchanged.

## Milestone 0 · V1 audit and foundation

**Owner** Lâm, Member 3 · **Starting revision** `883ba3f` on `Lam` · **Decision** Q102 approved the [master plan](docs/MASTER-PLAN.md).

### Reproduction and changes

The inherited code already implemented all three exports. Three runtime tests and five simulation tests passed. The wider baseline passed 90 tests with one import failure because Three.js was absent. Installing the frontend lockfile with lifecycle scripts disabled restored the baseline to 95 passing tests. No frontend source, dependency declarations or generated HTML were changed.

| Reproduction | Cause | Result after correction |
| --- | --- | --- |
| A0 > 600 at 854, missing output | Optional output validation let a computed property become the string undefined | INVALID_PROGRAM with no write |
| Invalid output X9 | Failure path emitted LOW on any truthy key | No write to unsupported pins |
| Preview with = at 281 against 600 | The comparison fallback treated any other operator as < | Invalid preview returns an empty map |
| Plant Alert with null reading or text 200 | JavaScript comparison coerced the missing or nonnumeric value | LOW, with supplied fault preserved on execution |
| Board ID uno-r3 or an incomplete profile | Pin lookup expected arrays on an object | Resolve the known ID or report a board error |
| Sparse pin or operator array | Array validation skipped holes while inclusion matched undefined | Reject the profile before any output |
| Pin object with a non-callable toString | Interpolating the pin could throw while producing diagnostics | Return a field error without object conversion |
| Draft with inherited editor fields | Object spread lost readable properties | Share normalized rule values between preview and execution |

The optional fourth argument to previewWrite lets custom profiles use the same limits and pins on both paths. Three-argument Uno callers remain supported. V1 uses PIN_MISMATCH as the existing fallback for unusable samples without a specific simulator fault. This avoids adding a new shared fault code. Valid numeric fractions are accepted for readings, while thresholds must be integers.

### Verification

Node v26.13.1. Reproduce with the [README commands](README.md). Counts overlap.

| Suite | Result |
| --- | --- |
| Runtime tests including simulator and workbench boundaries | 22 passed, including 3 inherited tests |
| Frontend, runtime and simulation | 114 passed, 0 failed |
| V1 index.mjs coverage | 100% lines, 98.70% branches, 100% functions |
| Frontend source bundle | esbuild succeeded in memory with write disabled |

[Audit tests](audit.test.mjs) cover validation, aliases, serial output and comparison limits. [Circuit tests](integration.test.mjs) distinguish the pin command from the connected device and verify both lamp repairs, the misplaced Plant Alert lead and Smart Bin trigger recovery. [Workbench tests](workbench.test.mjs) exercise the filtered channel, rule evaluation and ordered servo travel. These are module tests. Browser interaction and physical-device testing remain unverified.

### Handoff

- Minh’s draftState in frontend/controllers/bench-flow.mjs checks the threshold only. The editor currently restricts input and operator choices. For future imported or malformed drafts, call validateProgram with the project output before Apply, display the field error and keep the last valid settings. The runtime already supplies the diagnostics. Frontend changes require coordination.
- The live workbench samples the filtered signal for its command and uses a separate display path. Do not replace that with the raw target used in the rule checker. The existing frontend HTML needs the team’s next rebuild to include the source fixes.
- Member 2’s sample function still expects a board object. Tests pass the Uno profile there and exercise the fixture ID at the runtime boundary. The simulator still accepts boolean commands only.
- The broader suite emits an existing Node module-type warning for frontend/assembly/terminal-pick.js. No frontend package changes were made.

### Attribution

Lâm approved the scope and design decisions. Codex assisted with the audit, implementation, regression tests, review and documentation. The earlier comparison engine, frontend and simulator were inherited from the team. No Level 2 interpreter or AVR engine is claimed here.
