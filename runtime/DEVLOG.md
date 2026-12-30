# Runtime development log

## Milestone 0 · V1 audit and foundation

**Owner** Lâm, Member 3 · **Starting revision** `883ba3f` on `Lam` · **Decision** Q102 approved the [master plan](docs/MASTER-PLAN.md).

### Reproduction and changes

The inherited code already implemented all three exports. Three runtime tests and five simulation tests passed. The wider baseline passed 90 tests with one import failure because Three.js was absent. Installing the frontend lockfile with lifecycle scripts disabled restored the baseline to 95 passing tests. No frontend source, dependency declarations or generated HTML were changed.

| Reproduction | Cause | Result after correction |
| --- | --- | --- |
| A0 > 600 at 854, missing output | Optional output validation let a computed property become the string undefined | INVALID_PROGRAM with no write |
| Invalid output X9 | Failure path emitted LOW on any truthy key | No write to unsupported pins |
| Preview with = at 281 against 600 | The comparison fallback treated any other operator as < | Invalid preview returns an empty map |
| Plant Alert with null reading or text 200 | JavaScript comparison coerced the missing or nonnumeric value | LOW, with supplied fault preserved on execution |
| Board ID uno-r3 or an incomplete profile | Pin lookup expected arrays on an object | Resolve the known ID or report a board error |
| Sparse pin or operator array | Array validation skipped holes while inclusion matched undefined | Reject the profile before any output |
| Pin object with a non-callable toString | Interpolating the pin could throw while producing diagnostics | Return a field error without object conversion |
| Draft with inherited editor fields | Object spread lost readable properties | Share normalized rule values between preview and execution |

The optional fourth argument to previewWrite lets custom profiles use the same limits and pins on both paths. Three-argument Uno callers remain supported. V1 uses PIN_MISMATCH as the existing fallback for unusable samples without a specific simulator fault. This avoids adding a new shared fault code. Valid numeric fractions are accepted for readings, while thresholds must be integers.

### Verification

Node v26.13.1. Reproduce with the [README commands](README.md). Counts overlap.

| Suite | Result |
| --- | --- |
| Runtime tests including simulator and workbench boundaries | 22 passed, including 3 inherited tests |
| Frontend, runtime and simulation | 114 passed, 0 failed |
| V1 index.mjs coverage | 100% lines, 98.70% branches, 100% functions |
| Frontend source bundle | esbuild succeeded in memory with write disabled |

[Audit tests](audit.test.mjs) cover validation, aliases, serial output and comparison limits. [Circuit tests](integration.test.mjs) distinguish the pin command from the connected device and verify both lamp repairs, the misplaced Plant Alert lead and Smart Bin trigger recovery. [Workbench tests](workbench.test.mjs) exercise the filtered channel, rule evaluation and ordered servo travel. These are module tests. Browser interaction and physical-device testing remain unverified.

### Handoff

- Minh’s draftState in frontend/controllers/bench-flow.mjs checks the threshold only. The editor currently restricts input and operator choices. For future imported or malformed drafts, call validateProgram with the project output before Apply, display the field error and keep the last valid settings. The runtime already supplies the diagnostics. Frontend changes require coordination.
- The live workbench samples the filtered signal for its command and uses a separate display path. Do not replace that with the raw target used in the rule checker. The existing frontend HTML needs the team’s next rebuild to include the source fixes.
- Member 2’s sample function still expects a board object. Tests pass the Uno profile there and exercise the fixture ID at the runtime boundary. The simulator still accepts boolean commands only.
- The broader suite emits an existing Node module-type warning for frontend/assembly/terminal-pick.js. No frontend package changes were made.

### Attribution

Lâm approved the scope and design decisions. Codex assisted with the audit, implementation, regression tests, review and documentation. The earlier comparison engine, frontend and simulator were inherited from the team. No Level 2 interpreter or AVR engine is claimed here.
