# Little Circuit

Night Light is an offline WebGL 2 workbench. Plant Alert is a second electronics test fixture.

## Run locally

Use Node.js 24. From the repository root run:

```sh
npm ci
npm run check
npm run build
```

Open the generated index.html in a desktop browser. Rebuild after changing the source.
The checks run strict TypeScript and Vitest. See the [simulation handoff](simulation/README.md).

## Manual test

1. Start at 85% brightness. Sketch should report no sensor on A0.
2. Close Sketch and move the yellow lead to A0. The reading should be 281 and the LED on.
3. In Sketch change the comparison to greater than, keep 600 and apply. The LED should go off.
4. Choose Dim the room. At 11% the reading should be 854 and the LED on.
5. Restart. Repeat with the lead on A1, changing the sketch input to A1 instead of moving the lead.
6. Run `npm test -- simulation/integration.test.ts` to check Plant Alert and repeated project changes.

The prototype still evaluates its own comparison. The separate team runtime is pending.
The existing mission checklist can award completion at 19% with a threshold of 852 even when the LED is off. This remains a UI issue for Minh.

This behavioral model illustrates signals and device states. It does not calculate current or compile Arduino code.
The supplied workbench uses [Three.js](prototype/THREE-LICENSE.txt). AI assistance was used for the simulation, tests, integration and documentation.
