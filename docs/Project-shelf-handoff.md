# Project shelf • team handoff

The shelf belongs to Minh. Night Light, Plant Alert and Smart Bin are playable. For smart-bin version 1, include the distance in centimetres, current lid angle and completed test stage in the attempt.

## Members 2 and 3

Your current briefs still apply. Return component states, readings, faults and program outputs for the active project. Minh evaluates the goals. Keep shelf visuals and collection ownership in the frontend.

## Member 4 • proposed addition to progress saves

Please keep the existing project and version keys. Store the earned invention separately from the current attempt inside the saved state. An example for a player who earned a lamp and then started over is

```json
{
  "projectId": "night-light",
  "version": 1,
  "state": {
    "collection": { "earned": true },
    "attempt": { "completed": false }
  }
}
```

The attempt above is abbreviated. Keep the wiring, sketch, layout and environment fields agreed for the project. Preserve an earned flag once set within the same session, project and version, even if an older save arrives late. Use the existing progress reads for playable entries. No extra endpoint is needed for this small collection.

## Integration check

1. Start Night Light, apply a change, switch to Plant Alert and open Smart Bin, then resume. Confirm the change remains.
2. Complete the dark test and verify one lamp appears. Restart, save and reload. The lamp stays and the attempt starts unfinished.
3. Confirm another session and another project version inherit no award. Ignore delayed responses after switching projects.

Today the browser stores completion locally when storage is available. In-progress work lasts only while the page stays open. Server synchronization is pending.
