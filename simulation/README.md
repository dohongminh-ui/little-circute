# Little Circuit electronics | Member 2 handoff

Use Node.js 24. From the workspace root run `npm ci` and then `npm run check`.
The latter runs strict TypeScript checks (including type assertions) and Vitest.
Import sample, resolveOutputs, uno, lightSensor, soilSensor, lamp, warningLed, nightLight and plantAlert from simulation/index.ts.

## Integration

See [shared types](../shared/simulation.ts) and [sample data](../shared/examples.ts).
Minh supplies a circuit with unique board and component IDs. A wire pairs two
endpoints in either order. Use the board ID and pin name for a board endpoint.
For example, the yellow wire pairs lightSensor/AO with uno/A1.

1. Minh calls `sample(circuit, "A1", brightRoom)` with the wire on A1.
   Expect `samples.bright`. Reading A0 instead gives `samples.missing`.
2. Member 3 checks the fault before evaluating the program. A zero reading is valid.
   Use all three sample objects to exercise the runtime independently.
3. Minh passes the runtime writes to `resolveOutputs(circuit, lampHigh)`.
   With the lamp on D9, expect `lampOn`. Device keys are component IDs.

Proposed conventions for review with Minh and Member 3 include named pins,
sensor inputs keyed by ID, one signal terminal per device, and complete writes
per update with omitted outputs off. A raw input skips calibration only after
checking connectivity. Confirm missing-signal handling, invalid inputs and
ambiguous wiring before integration. No additional fault codes are defined.

## Fixture examples

Use these calls with the imports above and the data in shared/examples.ts.

```ts
const start = nightLight() // wire on A1
sample(start, "A0", brightRoom) // missing
sample(start, "A1", brightRoom) // 281
const moved = nightLight("A0")
sample(moved, "A0", { lightSensor: { value: 11 } }) // 854
resolveOutputs(moved, { D9: true }) // lamp on

const plant = plantAlert()
sample(plant, "A2", rawMoisture) // 200
resolveOutputs(plant, { D6: true, D9: false }) // warningLed on
```

The Uno definition covers the five fixture pins. Use direct wires, one source per input,
one pin per output, valid brightness from 0 to 100 and a complete write map.
Missing environment data for a connected sensor throws a configuration error.
Disconnected LEDs and omitted writes resolve to off. The controller must check for
a fault before evaluating the sketch. The prototype writes D9 low on a mismatch.
