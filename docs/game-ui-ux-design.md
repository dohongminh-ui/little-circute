# Little Circuit · "The Maker's Mark" — Joint GPT + Gemini Game UI/UX Design

> Co-designed by GPT (Lead Game UI/UX) and Gemini (3D Hardware & Game-Feel Co-Director) for Cosmo Hacks 2026.

## Core Theme: One Numbered Job Ticket from Shelf to Stamp
Carry one numbered job ticket (`01` Night Light, `02` Plant Alert, `03` Smart Bin) from the Workshop Shelf → Electronics Field Notebook → Assembly Work Order → Bench Inspection Certificate (`PASSED · BENCH CERTIFIED`).

## 1. Unified Tactile Material System (`frontend/ui/materials.css`)
- **Warm Workshop Palette:** Oak (`#855133` / `#4B2D20`), green cutting-mat felt (`#243E37`), machined brass (`#B78642` / `#F3D999` / `#70502C`), bakelite keycaps (`#302923` / `#171512`), enamel primary verbs (`#20564C` / `#275F47`), stitched parchment (`#F5E6C4` / `#34281E`), recessed multimeter LCD (`#C8D3AA` / `#182F27`), fault red (`#922E20`), cyanotype blueprint (`#15394C` / `#E1F1E9`).
- **Tactile Keycap Physics:** 1px top highlight, 3px bottom lip, 65ms press-down (2px drop + `scale(.97)`), 160ms `cubic-bezier(.23,1,.32,1)` release, dual light/dark focus ring, `prefers-reduced-motion` safety.

## 2. Gemini's Review & Reinforcements on GPT's Proposal
1. **Committed Write vs Moving Shaft Angle:** The Assembly Test Rig exposes both the committed command (`D5 → 80°` / `HIGH`) and actual moving shaft angle (`Shaft 42° → 80°`), plus a rolling 48-step inline SVG `Output history · steps` trace.
2. **Restoring Uncoupled Rod Before Showcase:** Closing an assembly finish always restores `linkageLiveCoupled = true` and `model.setCoupled(true)` so the Completion Certificate 3D showcase always demonstrates the coupled working Smart Bin.
3. **Mode Persistence on Resume:** Shelf tracks the actual saved mode (`Build IRL` vs `Quick repair`) per project so resuming never misleads the player or silently discards progress.
4. **Assembly Dock Width Balance:** Uses `clamp(290px, 26vw, 355px)` on desktop (`~74–76%` open 3D play area) so both 2-column 3D part wells and live Arduino code lines remain crisp and uncramped.
5. **Honest Telemetry Labeling:** Completion Certificate explicitly labels measured bench observations (`Measured on bench`) vs fallback predictions (`Sample predictions`).

## 3. Earned Bench Feedback & Foley (`bench-feedback.mjs` + `sound.mjs`)
Snapshot-diffed transitions fire only on real committed state changes (never on load, resume, reset, drag, or undo):
- `⚠ SHORT` (110ms filtered buzz + LCD alarm) > `Short cleared` (release clack) > `Code verified` (upload chirp) > `Sensor alive` (contact tick) > `Supply connected` (relay click) > `Part seated` (seat latch).
- Assembly adds screw ratchet torque lock, jumper plug click, double metal linkage snap (`couple`), and ink-stamp paper thunk (`certify`).
