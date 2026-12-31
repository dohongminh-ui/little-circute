# Running a sketch

Use [createRuntime](../execution/runtime.mjs) from the public [runtime entry point](../index.mjs). Each instance owns its variables, random seed, call frames and pending request. No background timer or worker starts. The existing V1 functions remain available.

## Virtual Uno · Milestone 5

```js
import { createRuntime } from './runtime/index.mjs'

const r = createRuntime({ board: 'uno-r3' })
const result = r.compile(`
  void setup() { pinMode(9, OUTPUT); }
  void loop() { digitalWrite(9, analogRead(A0) > 600); delay(100); }
`)
if (!result.success) throw Error(result.diagnostics[0].message)
r.setInputs({ analog: { A0: { value: 600 } } })
r.setInputs({ timestamp: 100, analog: { A0: { value: 601 } } })
console.log(r.start().outputs.D9)         // digital, false
console.log(r.tick(150).transitions)      // D9 goes HIGH at 100 ms
```

The board answers interpreter requests automatically. Use `getCapabilities()` to inspect the profile. Upload with compile followed by start. A successful compile resets time, outputs, globals and queued future samples. It retains the current environment and bounded serial history, marking a restart after a run. Invalid edits preserve execution. Starting again after stop also resets. Reset leaves the sketch ready.

### Scheduling and inspection

Use `createRuntime({ board: 'uno-r3', debug: true })` for opt-in debugging. Call `setBreakpoints([12, 15])` with one-based statement lines or pass an empty array to clear. A breakpoint returns a paused frame before the statement. Resume does not consume the unused portion of the interrupted tick. Debug-only stops cost zero simulated instructions.

Collect `events` from each returned frame. The latest 256 events per slice carry virtual timestamps, line and source offsets. The `dropped` count covers earlier events in that slice. Comparisons report the converted operands and actual Boolean result. No expression is evaluated a second time. Transitions remain a separate record of changed output commands. The UI keeps a bounded history independent of the runtime.

Pass `mode` as `into`, `over` or `out` to `step`. Both `step` and `stepLoop` accept `{ advanceDelay: true }`. A boundary pause indicates a return to the caller before its next statement.

For an interactive debugger, `start({ paused: true })` prepares the scheduled runtime before the first statement. Use `step({ advanceDelay: true })` to cross a pending sketch delay and stop at the completed statement. The scheduler processes intervening sensor and power events. Missing inputs still suspend execution. The manual host API and scheduled defaults are unchanged.

- `start()` runs the first slice at time zero. `tick(ms)` adds nonnegative whole milliseconds to the requested target. Consume transitions and serial after every call. When reason is budget, yield to the host and continue with `tick(0)` or `runSlice()`, even if remainingMs is zero. A slice can end in an expression or before serving a request.
- `getTime()` returns the scenario timestamp. The scheduler visits inputs before wakes at the same instant. It allows 256 interpreter operations per virtual millisecond and spaces loop starts at least one millisecond apart. Delays jump to a deadline when possible. These educational timing choices make replay deterministic. CPU cycles and transmission speeds are outside this model.
- `pause()` freezes the clock. Resume and tick to proceed. Explicit `step()` and `stepLoop()` pause after one statement or loop, subject to the slice budget. They can cross the automatic scheduling interval. Resume and advance time to cross a sketch delay. A failed read needs a corrected sample. `setActive(false)` suspends a project independently of pause. The host should reactivate with true and discard elapsed wall time.
- Read `getExecutionState()`, `getCurrentLocation()`, `getVariables()` and `getPinStates()` for snapshots. A tick reports timestamp, wake, powered, fault, modes, outputs and changed commands. A release has mode `released` and value null in the transition list. The pin disappears from outputs.
- `getSerialOutput()` returns retained lines with timestamp and text. The serial field on a tick contains newly retained lines. Inspect serialPartial for unfinished text. Configure maxSerialLines (1,000) and maxLineLength (2,048 characters). Extra characters are discarded. Serial.begin accepts positive whole-number rates. Output bytes consume slice budget. One print is atomic.

### Local V2 fixture

The [simulation adapter](SIMULATION.md) builds these snapshots from a wired circuit and replays timestamped scenarios through the same scheduled runtime.

Use complete snapshots with `setInputs(sample)`. Omitted timestamp means now. The last snapshot at a timestamp wins. Past or invalid timestamps and new entries beyond 1,024 queued instants return false. Omitted powered means true. A powered-down board releases commands. Restoring power reruns setup and restarts the 32-bit millis counter while scenario time continues.

Analog keys A0–A5 take integer values 0–1023. Digital keys D0–D13 take booleans or 0/1. An absent INPUT_PULLUP signal reads HIGH. An explicit channel fault takes priority. Missing readings suspend the current call with PIN_MISMATCH. Supply a channel like `{value:null, fault:'SENSOR_POWER_MISSING'}` to retain a specific fault. The proposed Little Circuit helper `readCm(7,8)` consumes `distanceCm: { 'D7:D8': { value: 10 } }`.

Digital commands carry booleans, PWM commands 0–255 and Servo commands 0–180 degrees. An open output path can report a board fault while commands continue. Physical connectivity, shaft travel and scoring belong to the simulator and frontend. Keep typed objects away from the V1 boolean resolver. The distance payload and release events need team agreement.

### Worker client

```js
import { createRuntimeClient } from './runtime/execution/client.mjs'
const client = createRuntimeClient({ board: 'uno-r3' })
try {
  const upload = await client.call('compile', 'void setup(){} void loop(){delay(10);}')
  if (upload.success) console.log(await client.call('start'), client.mode)
} finally {
  client.close()
}
```

Send one call at a time. The client uses a module worker when available. Startup failure selects the synchronous fallback behind the same asynchronous API. A later worker crash closes the client. Close the old client when replacing a project to release resources.

**Experiment.** In [Blink](../examples/blink.mjs), change both delays to 250 ms. The 500 ms samples now all read HIGH. Inspect each tick’s transitions to see the intervening LOW. For the demo, explain that the virtual board visits deadlines between screen updates, so a slow display can miss changes the runtime still records.

## Manual host · Milestone 4

```js
import { createRuntime } from './runtime/index.mjs'

const runtime = createRuntime()
const upload = runtime.compile('int n; void setup(){n=10;} void loop(){n++;}')
if (!upload.success) throw new Error(upload.diagnostics[0].message)
runtime.start()
runtime.stepLoop()
console.log(runtime.getVariables()) // { n: 11 }
```

The [counter demo](../examples/counter.mjs) shows the initial state and three iterations. Change `counter++` to `counter += 3` to see 10, 13, 16 and 19. Moving the declaration into loop instead would make the variable local and unavailable after that call returns.

## Lifecycle

| Method | Result |
| --- | --- |
| compile(source) | Returns success and diagnostics. Successful analysis installs a new program in ready state. Invalid edits preserve the prior program, including its pending request. |
| start() | Starts a ready or stopped program with fresh storage. Runs up to setup completion, a host request, an error or the operation limit. Calling start while running does not restart the program. |
| runSlice() | Advances a running program for at most one operation budget. It can complete several iterations. |
| step() | Advances to the next completed non-block statement, a loop boundary, a request, an error or the operation limit. Can stop in a helper. |
| stepLoop() | Advances toward the next completed loop iteration. Check cycles and reason before assuming completion. |
| pause() / resume() | Pause preserves the pending request and stack. Resume restores waiting if a reply is outstanding. Resume alone does not execute instructions. |
| stop() / reset() | Discard live state and outstanding requests. Stop enters stopped. Reset returns to ready. Call start to initialize again. |
| getVariables() | Copies globals and visible locals for the current function, with nearer names winning. Arrays are copied. Uninitialized local values appear as undefined. |
| getCurrentLocation() | Returns a copied source span or null. Statement stepping points at the completed statement. Requests point at their call. |
| getExecutionState() | Returns status, phase, cycles, current location, callStack, storageBytes, pending request, warning and runtime diagnostic. |

Execution methods also return `operations` for the current call and a stop `reason`. A budget yield can occur halfway through an expression. Resume a step with another step, or resume normal execution with resume and runSlice. A host should yield control to the browser between slices.

## Respond to a hardware request

Without a board option, the interpreter stops at board I/O, timing, Serial and Servo calls. A test host can supply a sample and inspect the output command.

```js
import { createRuntime } from './runtime/index.mjs'

const runtime = createRuntime()
runtime.compile('void setup(){} void loop(){digitalWrite(9, analogRead(A0) > 600);}')
runtime.start()
const read = runtime.stepLoop().request
runtime.respond(read.id, 854)
const write = runtime.stepLoop().request
console.log(write.name, write.args) // digitalWrite [9, 1]
runtime.respond(write.id)
console.log(runtime.stepLoop().cycles) // 1
```

- Requests carry id, name, args, argumentTypes, return dataType and receiver. A Servo receiver identifies a particular instance. A0–A5 are the numeric aliases 14–19. Booleans use 0 and 1.
- Reply on the originating runtime with `respond(id, value)`. Non-void calls require a finite number. Use `respond(id)` for void commands. Rejected replies return false. A valid reply resumes on the next driver call, without repeating argument side effects. A paused runtime stays paused.
- Leave a request outstanding if a signal is missing. Do not substitute zero. Delay requests need a host reply after the requested simulated interval. Nothing waits on real time here.
- The example deliberately supplies a reading by hand. No wiring, physical LED, elapsed time or serial history is simulated by these methods.

## How execution works

The interpreter walks the syntax tree using generator functions. Each nested expression yields a child generator to an explicit stack. One operation resumes the top generator once. Its return value is passed to its parent on a later advance. This lets the engine pause in nested calls and limits recursion independently of the JavaScript call stack.

A function sees its parameters, local scopes and globals. Static locals persist per declaration. Globals, statics and omitted elements of initialized arrays start at zero. Reading uninitialized automatic storage produces E_UNINITIALIZED. A helper cannot read a global before its declaration has been initialized during startup.

Arithmetic reuses the analyzer's Uno-width helpers. Logical operators and ternaries evaluate only the necessary operand. Assignment targets are resolved once. Independent operands and arguments evaluate from left to right in this educational subset. Avoid expressions that depend on evaluation order when moving code to hardware.

Math helpers run locally, including map, constrain, min, max, abs, round, sqrt and pow. Random and randomSeed use a deterministic educational sequence. It does not promise identical values to a physical board.

## Protection and diagnostics

| Option | Default | Effect |
| --- | ---: | --- |
| operationsPerSlice | 10,000 | Yield on exhaustion. Eight consecutive budget yields without a loop completion or host request trigger W_LONG_SLICE_RUN. |
| maxCallDepth | 64 | Count active sketch functions including setup or loop. Excess depth raises E_CALL_DEPTH. |
| maxStorageBytes | 16,384 | Bound live variable and array payloads, including parameters and persistent locals. Exceeding the limit raises E_STORAGE_LIMIT. |

These options accept positive safe integers. The compiler also accepts the [language limits](LANGUAGE-SPEC.md). Variable accounting measures simulated payload bytes, excluding JavaScript overhead. A Servo handle is charged one byte. Operations are interpreter work units, not CPU cycles or milliseconds.

Runtime faults retain source locations and stop the affected instance. Dynamic bounds, overflow, division, shift and hardware errors reuse language diagnostic codes with category runtime. Reset or upload a corrected program before restarting. The synchronous driver does not guarantee a wall-clock frame time.
