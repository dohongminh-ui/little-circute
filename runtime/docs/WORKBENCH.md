# Live workbench handoff for Minh

The [workbench adapter](../adapters/workbench.mjs) connects a real [lesson](../../projects/lessons.mjs), Minh’s existing [filtered signal](../../frontend/controllers/live-signal.mjs), Member 2’s wiring simulator and Lâm’s scheduled interpreter. It is opt-in. No frontend import, scoring code, shared contract or generated game build has changed.

## Run the integration locally

From the repository root, run `node --test runtime/tests/team-workbench.test.mjs`. To inspect one cycle, use this ES module from the same directory.

```js
import { lessons } from './projects/lessons.mjs'
import { createChannel, signalSpec } from './frontend/controllers/live-signal.mjs'
import { lampSketch } from './runtime/examples/projects.mjs'
import { createWorkbench } from './runtime/adapters/workbench.mjs'

const project = lessons[0]
const links = project.kit.leads.map(([, , a, b]) => [a, b])
const bench = createWorkbench({project})
const channel = createChannel(signalSpec(project), {seed:7})
try {
  channel.reset(bench.target({links,environment:project.initial}))
  const upload = await bench.upload(lampSketch, {links,reading:channel.value})
  if (!upload.success) throw Error(upload.diagnostics[0].message)
  console.log(upload.frame.fault)
  links[0][0] = 'A0'
  await bench.advance(0, {links,reading:channel.value})
  channel.setTarget(bench.target({links,environment:project.demo}))
  for (let i=0; i<5; i++) {
    const reading = channel.sample(100)
    const frame = await bench.advance(100, {links,reading})
    console.log(frame.timestamp, reading, frame.outputs.D9, frame.device)
  }
} finally {
  bench.close()
}
```

The starter sensor feeds A1. The sketch initially waits for A0 with PIN_MISMATCH. Moving the plug resumes the pending read. The bright-to-dark change moves the target immediately while the filtered value rises over several samples. Try replacing A0 with A1 in the uploaded source and leaving the wire on A1.

## One owner per live output

1. Keep one bridge per project, using the full lesson record with its kit. Keep the existing comparison path as the default. Supply source only when a player explicitly chooses a sketch. An invalid compile returns `{success:false, diagnostics}` and preserves the previous writer, sketch and clock. A successful upload starts at time zero and returns `{success:true, diagnostics, frame}`.
2. In [frontend/main.js](../../frontend/main.js), use the same ownership choice in both `state()` and `liveTick()`. When `bench.ownsOutput` is true, display the latest frame and skip the legacy `commanded(n)` assignment in both places. Otherwise keep the original path. Render a frame once, without advancing the sketch during a repaint. Keep `evaluate` and `checkExamples` separate for V1 previews. Minh must decide the mission checks and acceptance windows for source mode before enabling it for scored play.
3. On a target or wiring change, pass `bench.target({links,environment,sensorMissing})` to the existing channel’s `setTarget`. Target uses the project calibration and actual wiring independently of the comparison editor's selected pin. Keep the existing channel instance, smoothing, noise and limits. For upload use its current value. On each live tick take one filtered sample and call `await bench.advance(dt,{links,reading,sensorMissing,outputMissing})`. The optional removal flags represent lifted components or a missing output resistor. Pass actual socket pairs, including moved leads, instead of the project’s initial leads. A zero sample remains valid. Null waits for a signal.
4. Use nonnegative milliseconds. Fractional time carries forward. The new sample and wiring take effect at the end of that interval, before deadlines at that exact moment. Pass zero for an immediate change. Ignore wall time spent hidden. The frontend owns elapsed-time measurement and any frame clamp.
5. Consume `frame.transitions` and `frame.serial` on every slice. If `bench.needsDrain` is true, yield to the host and call `await bench.drain()` on the next turn, even if no milliseconds remain. Submit another sample only after the budget backlog clears. The bridge rejects overlapping calls. Check `bench.busy` and await lifecycle operations. Do not pump unbounded slices inside a single UI callback.

## Reading a frame

- `timestamp` is virtual time. `input` is the active V2 snapshot. `outputs` contains typed digital levels, PWM duty or requested Servo angle. `transitions` records intermediate command changes with their timestamps. The final snapshot can miss a short pulse.
- `writes` contains only lossless boolean conversions for the V1 resolver. `device.on` is resolved using the real links and output presence. A disconnected path stays off. For a connected intermediate PWM or Servo command, `device.on` is null and `unsupported` lists current commands requiring richer resolution. Never cast the command object to a boolean or use the requested angle as actual shaft position. Keep Minh’s travel model and wait for the agreed device contract.
- Inspect `fault` and individual input faults separately from language diagnostics. A missing read preserves prior commands. A supply short releases outputs and power restoration reboots setup. A runtime error yields `status === 'error'` and a source-located `diagnostic`. The old writer stays disabled until explicit release or another successful upload.

## Lifecycle and packaging

The input snapshot reports connectivity at the lesson’s assigned output. For a relocated lead driven by a different sketch pin, the resolved device exposes `assignedPin` and `commandPin`. Use the resolved frame for display. Keep the lesson’s original pin requirement separate for scoring.

Await `pause()`, `resume()` and `setActive(false/true)` when switching sessions or hiding the page. Host-side Hold remains a display operation. Inactive, paused or errored advances return null. Explicit `stop()` or `reset()` releases output ownership. Call `close()` on permanent disposal. Reject stale callbacks by checking the active project before rendering. Do not copy transient worker state into saves.

The bridge uses the [runtime worker client](../execution/client.mjs) and its bounded fallback. Native modules can use its default worker. A single-file frontend build must supply a local `workerFactory` bundling the runtime worker, as in [Code Lab](../playground/app.mjs). The integration tests exercise the synchronous fallback and a Node module worker. Live game activation, scoring, hardware movement and browser packaging of the game bridge remain team decisions.
