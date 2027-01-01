# Little Circuit · Arduino runtime

Member 3 · Lâm · [Approved plan](docs/MASTER-PLAN.md) · [Audit log](DEVLOG.md)

The runtime supports **V1 comparison rules** and a standalone **Arduino subset interpreter**. The core has no external dependencies. V1 consumes a sensor sample, evaluates the player's rule and returns a commanded pin state. The simulator determines what a connected device does. Minh’s frontend decides whether the project passes.

## Open Code Lab 2.0

Open [playground/dist/index.html](playground/dist/index.html) directly in a desktop browser. The single file contains the editor, interpreter, worker, fonts, drawing and license notices. It works offline without installation. Press **Run**, change Light from 854 to 600, then check the LED and Serial Monitor.

Select **Debug** to explain the last comparison. Click an executable line number to set a breakpoint, then inspect variables and the call stack. Choose **Logic analyzer** for the history of commanded pin levels.

Open **Examples** and choose **Smooth Light**. Run it, open **Plotter** and drag the light sensor. Compare each raw sample with its four-reading mean. Use **Sketchbook** to keep a separate copy of an experiment and **Configure** to reassign sensor and output pins.

See the [Code Lab guide](docs/CODE-LAB.md) for the demo, file migration, CSV export, build commands and offline browser tests. Only rebuilding and testing the UI need development dependencies.

## Rehearse team integration

From the repository root, run the [local handoff demonstration](examples/team-handoff.mjs).

```powershell
node runtime/examples/team-handoff.mjs
```

The demonstration reloads a portable Night Light sketch from a simulated progress record. It generates a minimal hint request, repairs A1 to A0 and feeds the frontend’s filtered signal through the scheduled interpreter and simulator. At 200 ms the sensor already reads 700. The lamp stays off until the sketch samples 830 at 500 ms. No award is granted and no network request is sent.

| Handoff | Local implementation | Before live activation |
| --- | --- | --- |
| [Minh · workbench](docs/WORKBENCH.md) | Upload, filtered inputs, lifecycle and a single output owner | Choose the active writer, bundle the worker and define source-mode mission checks |
| [Member 2 · components](docs/COMPONENTS.md) | Independent circuit graphs on one Uno and typed command resolution | Agree on distance channels, shared power and physical PWM and Servo behavior |
| [Member 4 · progress](docs/PROGRESS.md) | Portable project validation, revisions, award preservation and limited hints | Agree on preserving the proposed nested field and using one revision owner |

These opt-in adapters leave the live game and shared contracts unchanged. Run `node --test runtime/tests/team-*.test.mjs` for their regression suite.

## Run the interpreter

From the repository root, run the [counter demo](examples/counter.mjs) to see setup initialize the counter at 10 and loop advance it to 11, 12 and 13.

```powershell
node runtime/examples/counter.mjs
```

Run [Blink](examples/blink.mjs) to see the virtual Uno switch D13 every second of simulated time.

```powershell
node runtime/examples/blink.mjs
```

The [runtime API guide](docs/RUNTIME-API.md) explains board selection, stepping, virtual time, typed commands, serial output, worker fallback and manual host replies.

## Replay the three project circuits

Run the [fixture replay](examples/replay.mjs) from the repository root.

```powershell
node runtime/examples/replay.mjs
```

The [Arduino sketches](examples/projects.mjs) read the simulated sensors. Compare the commanded pin with the connected device in each table. Smart Bin shows the requested angle and leaves the shaft position unresolved. See the [simulation adapter guide](docs/SIMULATION.md) for a wiring experiment and integration limits.

## Check a complete sketch

From the repository root, try this in PowerShell. Replace `ligth` with `light` and run it again.

```powershell
node --input-type=module -e "import { analyze } from './runtime/language/analyzer.mjs'; const result = analyze('void setup(){} void loop(){int light = analogRead(A0); if(ligth > 600) digitalWrite(9,HIGH);}'); console.log(result.valid, result.diagnostics)"
```

Use `analyze` for complete sketches, `parse` for syntax and `tokenize` to inspect source spelling. The [semantic tests](tests/analyzer.test.mjs) include Arduino API examples, incorrect programs and assignment warnings.

## Tokenize a sketch

Run this from the repository root in PowerShell.

```powershell
node --input-type=module -e "import { tokenize } from './runtime/language/lexer.mjs'; console.table(tokenize('int light = analogRead(A0);').tokens)"
```

## Inspect a syntax tree

Run this from the same directory to see how the parser groups those tokens.

```powershell
node --input-type=module -e "import { parse } from './runtime/language/parser.mjs'; console.dir(parse('int light = analogRead(A0);'), { depth: null })"
```

See the [language guide](docs/LANGUAGE-SPEC.md) for source spans, syntax trees and semantic diagnostics. The analyzer inspects source without executing it.

Open [Code Lab](playground/dist/index.html) and select **AVR8js** for precompiled Uno firmware. Read the [AVR guide](docs/AVR.md) or [ten-page project record](docs/Little-Circuit-Progress.pdf).

## Run the tests

From the repository root in PowerShell with Node 24 or newer and npm installed:

```powershell
npm.cmd --prefix runtime test
npm.cmd --prefix runtime run coverage
node --test runtime/*.test.mjs simulation/*.test.mjs
```

The runtime suite includes [simulation integration cases](integration.test.mjs), [lexer tests](tests/lexer.test.mjs), [parser tests](tests/parser.test.mjs) and [interpreter tests](tests/interpreter.test.mjs). Coverage measures the V1 entry point, language and execution modules. For the full frontend suite, install its locked dependencies if missing using the [project instructions](../docs/operations.md), then run the following from the repository root.

```powershell
node --test --test-isolation=none frontend/tests/*.test.mjs runtime/*.test.mjs runtime/tests/*.test.mjs simulation/*.test.mjs
```

## Use the three V1 functions

```js
import { validateProgram, previewWrite, runStep } from './runtime/index.mjs'

const sketch = { pin: 'A0', op: '>', limit: 600 }
const program = { ...sketch, outputPin: 'D9' }

validateProgram(program) // { valid: true, errors: [] }
previewWrite(sketch, 600, 'D9') // { D9: false }
runStep(program, { reading: 601, fault: null })
// { writes: { D9: true }, serial: 'A0 601 D9 HIGH', fault: null }
```

Pass the complete program to validation before applying a draft. Use `errors[].field` and `errors[].message` for feedback. Keep the last applied settings if validation fails. The project provides the output. Canonical `inputPin` and `threshold` take precedence over editor aliases `pin` and `limit` when present.

All three functions accept an optional final board argument. Omit it for Uno R3, pass `'uno-r3'` or supply a profile with analog and digital pin lists, supported operators, and integer reading bounds. The simulator separately requires a profile object.

| Condition | Observable behavior |
| --- | --- |
| Invalid draft | Preview returns an empty write map. Validate separately for details. |
| Invalid board or output | Execution returns INVALID_PROGRAM and no pin write. |
| Other invalid program with valid output | Execution returns INVALID_PROGRAM and drives the known output LOW. |
| Missing, nonnumeric, nonfinite or out-of-range reading | Valid output stays LOW. Execution preserves a supplied fault or defaults to PIN_MISMATCH. |
| Reading of zero | Compared normally. Zero is a valid measurement on the Uno. |
| Valid but incorrect rule | Runs as written. Equality is false for both strict comparisons. |

**Try it.** Change `>` to `<` and compare readings 0, 600 and 601. Then pass `null` as the reading. At zero the inverted rule commands HIGH. With no signal it commands LOW. Checking the sample before comparison prevents JavaScript from converting a missing value into zero.
