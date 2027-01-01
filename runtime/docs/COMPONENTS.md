# Several fixtures on one virtual Uno

The [component adapter](../adapters/components.mjs) combines the team’s [independent fixtures](../../shared/fixtures.mjs) with one scheduled sketch. It uses [Member 2’s simulator](../../simulation/index.mjs) through the existing [single-circuit adapter](SIMULATION.md). Each circuit has its own breadboard graph. The board, power status, clock and Uno pins are shared. This is a local proposal for team review.

## Try the combined fixture

Run `node --test runtime/tests/team-components.test.mjs` from the repository root. The following example also runs as a Node ES module from that directory.

```js
import { FIXTURES } from './shared/fixtures.mjs'
import { createRuntime } from './runtime/index.mjs'
import { sampleComponents, resolveComponents } from './runtime/adapters/components.mjs'

const circuits = [FIXTURES.nightLight, FIXTURES.plantAlert, FIXTURES.smartBin].map(fixture => ({
  ...fixture,
  links: fixture.working.links,
  inputPin: fixture.working.program.inputPin
}))
const runtime = createRuntime({ board: 'uno-r3' })
const upload = runtime.compile(`#include <Servo.h>
Servo lid;
void setup() {
  pinMode(9, OUTPUT);
  lid.attach(5);
}
void loop() {
  digitalWrite(9, analogRead(A0) > 600);
  analogWrite(6, analogRead(A2) / 4);
  lid.write(readCm(7, 8) < 20 ? 80 : 0);
  delay(100);
}`)
if (!upload.success) throw Error(upload.diagnostics[0].message)
runtime.setInputs(sampleComponents(circuits, {lamp:11, warningLed:0, servo:10}, 0))
console.log(resolveComponents(circuits, runtime.start()))
runtime.setInputs(sampleComponents(circuits, {lamp:85, warningLed:512, servo:50}, 100))
console.log(resolveComponents(circuits, runtime.tick(100)))
```

At time zero the light reading is 854, so D9 goes HIGH. D6 has zero duty and the lid command is 80°. At 100 ms D9 goes LOW, D6 requests 128 and the lid command changes to 0°. The boolean resolver cannot establish intermediate brightness or shaft position.

## Integration contract

- Give each circuit a unique `outputId`, an explicit `inputPin` and `outputPin`, active `links`, `contacts`, and the Uno profile or its ID. Use `sensorKind: 'digital'` for a digital sensor. A trigger contact selects the distance helper, with `inputPin` as echo. Keep assigned pins and physical Uno leads exclusive to their circuit. Rails and local breadboard rows can repeat. Update the assignment when moving a sensor to a new channel.
- Call `sampleComponents(circuits, environments, timestamp)` with one environment value per output ID. Use the fixture’s numeric `rawReading` override for an already filtered measurement. The complete sample includes only the assigned input channels. Zero and LOW survive. Missing readings and disconnected triggers carry channel faults. A detected supply short powers down every component.
- Call `resolveComponents(circuits, frame)` with the wiring active at that frame’s timestamp. It returns the timestamp, a copy of typed outputs, power and fault status, boolean writes, unsupported commands and a device map. An open output flags the affected device. A connected device whose command has no boolean equivalent reports `on: null`. A short suppresses all writes even when a stale frame still contains commands. Conflicting configurations and commands on reserved sensor pins throw a RangeError.
- Retain the original frame for its serial, diagnostics and transitions. Keep each intermediate transition when stepping across multiple deadlines. The adapter resolves the end state of a frame. Feed one command source to the game for each device. Minh owns animation and mission scoring.

If an output lead moves, the input snapshot still describes the original assignment. When a sketch drives the relocated socket, the resolved device identifies both `assignedPin` and `commandPin`. The resolved frame clears the open-path fault for that device even for a LOW command. A genuinely disconnected device remains off.

**Member 2 handoff.** Confirm the trigger and echo key, typed device resolution and board power beyond detected shorts before adopting shared changes. The adapter models separate fixture graphs and cannot infer a short spanning two independent graphs. It leaves the game, scoring and shared files unchanged.
