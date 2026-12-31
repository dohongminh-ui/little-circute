# Milestone 4 · Running a sketch

Use [createRuntime](../execution/runtime.mjs) from the public [runtime entry point](../index.mjs). Each instance owns its variables, random seed, call frames and pending request. No background timer or worker starts. The existing V1 functions remain available.

## Run one iteration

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

The interpreter stops at board I/O, timing, Serial and Servo calls. Milestone 5 will provide pin and time models. For now a test host can supply a sample and inspect the output command.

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
