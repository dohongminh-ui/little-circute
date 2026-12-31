# Simulation adapters and replay

The [adapter](../adapters/simulation.mjs) connects a single wired sensor and output device from [Member 2’s simulator](../../simulation/index.mjs) to a scheduled sketch. It supports the three [shared fixtures](../../shared/fixtures.mjs). All conversions stay inside the runtime package. The live game still owns its V1 execution path, filtering, animation and scoring.

## Try a wire repair

Run `node runtime/examples/replay.mjs` from the repository root to inspect all three working circuits. For a repair, run the following as a Node ES module from the same directory.

```js
import { FIXTURES } from './shared/fixtures.mjs'
import { lampSketch } from './runtime/examples/projects.mjs'
import { runScenario } from './runtime/adapters/simulation.mjs'

const lamp = FIXTURES.nightLight
const circuit = { ...lamp, links: lamp.disconnected.links }
const samples = [
  { timestamp: 0, environment: 11 },
  { timestamp: 100, environment: 11, links: lamp.working.links },
  { timestamp: 200, environment: 85 }
]
for (const frame of runScenario({ circuit, source: lampSketch, samples })) {
  if (frame.status === 'error') throw Error(frame.diagnostics[0].message)
  console.log(frame.timestamp, frame.fault, frame.outputs.D9, frame.devices.lamp.on)
}
```

At zero the sketch reads A0 while the wire feeds A1. The read waits with PIN_MISMATCH. Moving the lead at 100 ms lets that same read return 854 and the lamp turns on. At 200 ms the reading falls to 281 and the lamp goes off. To try the other repair, keep the original wiring throughout and change A0 to A1 in the source.

**Demo explanation.** “My sketch can command D6 HIGH while the LED stays dark. The simulator checks where the wire actually goes. Moving the lead from D9 to D6 fixes Plant Alert without changing the program.”

## Public functions

- `sampleCircuit(circuit, environment, timestamp = 0)` accepts a fixture with active links and the Uno ID or profile. It uses the simulator’s sensor model with numeric environment values. A numeric rawReading override takes priority. Missing or invalid readings carry a channel fault and null. A supply short powers down the board. An open output path leaves the CPU running.
- Analog is the default. For digital sensors use sensorKind set to digital and specify inputPin to retain explicit faults on a disconnected input. Boolean LOW is valid. Unrelated pins remain available to internal pull-ups. Trigger contacts select the distance helper. The local key D7:D8 pairs the trigger and echo. Distances are in centimetres.
- `resolveCircuit(circuit, outputs)` returns boolean writes, resolved devices and currently unsupported commands. Only digital levels and PWM endpoints pass to the V1 resolver. Intermediate PWM and Servo commands remain typed. An unresolved connected device has on set to null. A disconnected device stays off. Never infer shaft angle or brightness from these flags.
- `runScenario({ circuit, source, samples, operationsPerSlice })` yields one observation per bounded interpreter slice. Start at zero and use strictly increasing whole milliseconds. Each sample provides environment and optionally replaces links until changed again. Inputs at a deadline take effect before the sketch resumes. Replay ends at the last sample or the first execution error.
- Inspect status and diagnostics first. A compile failure yields a single error with no board state. For successful slices, input, outputs, devices and writes describe the current instant. Collect transitions, serial and unsupported from **every** slice, including budget yields. Replay reports unsupported transitions once each, even between samples. For a table with one row per sample, display the final slice after any budget yields. In an interactive host, return control between slices.

## Team handoff

Member 2 and Lâm still need to agree on distance keys, physical Servo and PWM resolution, release events and explicit board power beyond a detected supply short. Minh owns live execution selection, acceptance windows, scoring and actual servo travel. Keep exactly one active output writer. No shared schema, save data or backend change is required to run these examples.
