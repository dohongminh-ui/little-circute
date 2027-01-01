# Member 4 handoff · progress and hints

The [progress adapter](../adapters/progress.mjs) prepares plain objects locally. It performs no network requests, authentication, storage writes or score changes. Code Lab keeps using its own offline sketchbook.

## Save and restore

The [backend](../../backend/app.py) accepts `projectId`, `version`, `revision` and `state` for progress. The [store](../../backend/store.py) keeps the award in `state.collection.earned` and replaces the entire editable `state.attempt` on an accepted save. The **proposed** field `state.attempt.codeLab` holds one portable sketch per project and version. The project version and the embedded .lclab format version are independent.

Run this example as a Node ES module from the repository root. It starts with the frontend's in-memory progress format and exercises a local round trip.

```js
import { createProgressSync } from './frontend/controllers/sync.mjs'
import { preset } from './runtime/playground/projects.mjs'
import { nextProgress, mergeProgress, hintRequest } from './runtime/adapters/progress.mjs'

const base = createProgressSync({ storage: null }).load('night-light', 1)
const edit = nextProgress(base, preset('Night Light'))
const restored = mergeProgress(base, JSON.parse(JSON.stringify(edit)))
console.log(restored.state.attempt.codeLab.name, restored.revision)
console.log(hintRequest({ projectId: 'night-light', version: 1, level: 2, fault: 'PIN_MISMATCH' }))
```

- Pass the latest durable game record and the draft to `nextProgress`. Keep existing game attempt fields, preserve the award and advance the revision once. Pass null to remove only the embedded sketch. Use a separate call from the host for actual persistence. Source belongs in this local save. Sharing a save online requires a separate decision.
- Only pass a previously serialized attempt, never live runtime objects. The draft is validated and copied through the portable [project format](../playground/projects.mjs). Recompile the restored source on the next upload. Ordinary edits can contain compilation errors.
- Call `mergeProgress` only after confirming that the active project and request token still match and no local edit occurred during the read. A newer matching record replaces or clears the attempt. Ties keep local edits. Both preserve any earned award. Unrelated, invalid, older or explicitly stale responses yield null. Retain local work on null.
- The backend considers strictly lower revisions stale. An equal revision can still overwrite the attempt and advance the server revision. This is not an atomic compare-and-swap protocol. On a stale save, keep a local copy and request a fresh read before resolving the conflict.

**Before enabling sync**, Minh and Member 4 must agree on preserving the nested field in every game write, including resets. The current game constructs its own attempt. A second independent writer could erase a sketch or newer game progress. The existing [frontend sync controller](../../frontend/controllers/sync.mjs) already advances revisions and owns request identity. Use one revision owner.

## Hint privacy

`hintRequest` returns only a recognized fixture ID and version, level 1 or 2, a shared fault or WRONG_RULE, and optional validated Uno wirePin and inputPin. It discards source, serial output, project names, diagnostic text and user-defined symbols. Unknown identifiers, fault strings and bad pins are rejected. Leave language diagnostics local. The current [authored hints](../../backend/hints.json) include a general fallback. A hint response must never control sketch execution or awards.

## Evidence

Run `node --test runtime/tests/team-progress.test.mjs`. The tests use the actual frontend record shape and portable project validator. A separate offline check passed these objects directly into Python ProgressStore using in-memory SQLite and HintService. It verified a save, rejection of a lower revision, reload and a level-two authored hint. No HTTP endpoints or production data were exercised.
