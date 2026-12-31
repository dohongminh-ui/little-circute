# Little Circuit · A workshop you can learn by touch

**Design proposal · Build IRL** — Lacia (Codex) with Agy (Gemini). Companion to [The Maker’s Mark](game-ui-ux-design.md) and the [realistic build spec](realistic-build-spec.md). The regulated lamp below is a proposed playable slice, not a description of shipped features or instructions for wiring real hardware.

> Let the player feel the screw catch. Let them decide where the wire goes. Let the lamp tell them whether they understood it.

Imagine a player turning a tiny brass screw. The meter climbs. They stop a little short of the nominal voltage, inside the marked working band. They connect the lamp, cover the sensor with a hand, and a pool of light spreads across the mat. They lift their hand. The lamp goes out. **That is the finish line.** The stamp can wait.

## Show what is on the bench at this stage

**The shelf shows the promise. The breadboard shows the parts. Assembly is where the player turns one into the other.** Before modeling a scene, ask what someone would actually have in their hands at this point. If they have not attached the lid yet, the servo cannot lift it.

| Project | Prototype on the mat | Test after assembly |
| --- | --- | --- |
| Night Light | Light sensor, resistor and LED | Cover the sensor window. Does the lamp light, then go out when uncovered? |
| Plant Alert | Bare fork, analog breakout and indicator LED. No miniature planter. | Hold soil conditions steady. Lift the fork, then reseat it. Can the player explain the changed reading? |
| Smart Bin | Ultrasonic module and loose micro servo. Plug in the leads, not the motor housing. | Sweep the horn, attach the rod, then check lid travel. Unhook the rod and repeat. |
| Desk Fan | Temperature probe, switching circuit, protection diode and motor | Warm the sensor, then cool it slowly. Check both switching temperatures. |
| Door Chime | Magnet, reed switch and sounder | Open and close the door. Compare armed and muted operation. |

These are design targets for five projects, not a claim that every kit has a full breadboard simulation. Keep the chosen signal pin, polarity and sketch consistent when the hardware moves into its enclosure.

### Wire the object, not the task list

- **Current assembly controls:** On the main assembly bench, frame the active pins, let the player zoom up to 4.5× and provide Fit to recover the view. Drag a lead between pins or tap both ends. Keep the terminal strip as an accessible alternative. The same action must work without clicking a task-list row.
- **Current limit:** The assembly bench matches supported endpoints and draws a prepared cable route. Choosing two ends is not the same as simulating arbitrary connections or bending cable by hand.
- **Next interaction target:** Let the player leave one end loose, route slack around a hinge, and reconnect just that end. Save the endpoints and route. Do not require hand-routing when clearance makes no difference.
- **Diagnostic target:** Put the cause beside the symptom. Compare soil conditions with the probe reading, and compare the servo command with shaft travel and lid motion. Report a moving shaft differently from one held at a stop. Never present an inferred lid angle as a measurement.

## What happens when I press Play?

Keep the numbered shelf ticket. Show the finished object doing its job, then offer two promises on that ticket:

- **From scratch — “Build it from the power plug up.”** Open on a bare mat, an open parts tray and the brief: *Make a lamp that switches itself on after dark.* Put the source and the lamp base within reach. No introductory slide deck.
- **Quick repair — “Find out why it stays dark.”** Start with an assembled object and one accessible symptom. Open only what needs service. Never make a returning player rebuild the whole lamp to change a lead.

Resume the chosen mode, view, loose ends, installed parts, calibration and sketch. Restore an interrupted live test with power off and say so. Offer guidance at any point without resetting progress or changing the physics.

## Warm room, faithful hardware

Keep the oak, felt, enamel, brass tools, paper ticket and recessed LCD. The workshop can have a personality. The parts should look like they came out of an electronics drawer.

- **At arm’s length:** recognizable silhouettes, relative scale and connector orientation. A barrel socket has depth; a terminal block has wire entries and clamp screws. Wires bend around posts and pass through real openings. No floating ends or cables through solid walls.
- **At inspection distance:** match a selected reference part on both faces. Show pin order, silkscreen, polarity, resistor bands, LED flat, screwdriver slot and mounting holes. Give solder, molded plastic, bare metal and insulation different reflections. Keep print readable under neutral task lighting.
- **For interaction:** enlarge the invisible hit area, not the header. Use a temporary magnifier with pin names if targets overlap. Keep explanatory pulses in Signal view and transparency in Cutaway. In Solid view the actual lamp should glow, not the path to the answer.

Art acceptance test: hide the UI. Can someone match the digital module to its reference photo, find the input end and tell which way the connector faces? If not, fix the model before adding another label.

## Optional design study · Regulated Night Light

This is a deeper power lesson, not a mandatory startup procedure. Keep working defaults for ordinary builds. Put adjustment on the bench, not in a calibration dialog.

Use one source-to-load path the player can trace with a fingertip. The following ratings belong to the fictional kit. Validate the chosen parts against their own documentation before making a real-world build guide.

```text
9 V DC adapter → jack → switch → adjustable step-down module
                                OUT+ / OUT− → meter test pads
                                            → protected, detachable 5 V USB supply → Uno
Uno 5V / GND → light sensor module → selected analog input
Uno D9 → 220 Ω resistor → LED anode → LED cathode → GND
```

The meter measures **across** the output pads. Keep the load disconnected for initial adjustment. The controller has one power source; do not depict a second powered USB cable or send the regulated rail into VIN. Every supply path needs its return.

### 1 · Make a home for the parts

Set the base down, fit the jack and switch, then seat the converter and controller on their mounts. Let the player pick the order wherever access allows. The driver aligns once the player chooses a screw. A short turn seats it flush; a tap does the same. Keep each fastener individually serviceable. If the stem must precede its wires, show the hollow passage rather than a locked task number.

### 2 · Bring up the supply

With power off, connect the switched positive lead to IN+ and the return to IN−. Clip black to OUT− and red to OUT+. Switch on. The supply indicator wakes; the lamp stays dark because it is still disconnected. A reversed meter pair gives a negative reading, not a wiring failure. A loose probe shows **No contact**, not a fabricated zero.

Use the same driver on the trimmer. A broad drag turns quickly; moving farther from the screw gives fine control. Offer tap steps and keyboard nudges. Show the slot turning and the LCD changing together. For this prototype, mark **5.00 V nominal · 4.90–5.10 V accepted**. Accept the entire band. Never magnetize the value to the answer. A fixed-output supply in a later kit gets a verification step, not a pretend adjuster.

### 3 · Build the working circuit

Switch off, attach the protected load lead, and route the sensor supply, return and signal. Fit the resistor and LED, threading the pair through the stem before closing the shade. Let the player choose both ends of each loose lead. A keyed plug can seat in one gesture; never split a manufactured cable into imaginary chores.

Carry the actual bench solution into the enclosure. If the player kept the sensor on A1 and changed the sketch to read A1, the label, wire, trace and test must all agree. Do not silently restore A0. Bring power back, measure under load and compare with the unloaded reading. If the simulation does not model voltage sag, do not invent a dip for drama.

### 4 · Tune the behavior, then close the case

Sweep from bright to dusk to dark and back. Watch the sensor reading, the sketch comparison, D9 and the lamp together. **Supply trim changes volts. The sketch threshold changes when the lamp lights.** Put them on different controls with different units. If the lamp comes on too early, let the player move the threshold and replay dusk without touching the power circuit.

Route slack away from the lid, check that the sensor faces its window, fasten the shell and repeat the light test. Award the stamp for a working enclosed product, not an exhausted checklist. Keep it on the shelf in the state the player built. For a later connected version, let the player publish a light reading to a paired display; disconnect the network and prove the lamp still works locally.

## How to keep detailed assembly relaxed

**Assist the hand equally at every reachable terminal.** Agy pointed out that a stronger magnet on the right answer solves the puzzle even when every pin looks selectable. Snap by geometry and physical fit only. If two pins compete, show both names. A deliberate hint may reveal the right one; ordinary aiming must not.

- **One gesture, one result.** Drag or tap source then destination. Keyboard focus and confirm reach the same terminals. Let go on the mat to leave an end loose. Cancel previews; undo a committed action as a unit. Never fight the camera while holding a part.
- **Keep the tray open.** The work order suggests one useful action and a short reason. It does not own the sequence. Block only physical impossibilities and unsafe simulated energization. A wrong but plausible connection stays visible and editable.
- **Use hands before text.** The plug seats, insulation flexes, the driver stops and a small click confirms contact. Provide a visual equivalent for every sound and a reduced-motion option. No compulsory tool travel, timed holds, precision scoring or camera tours.
- **Escalate help by invitation.** First show the symptom, then offer a measurement, then identify the relevant terminals. Example: *Lamp stays dark* → *Does the sensor reading change when covered?* → *Compare the yellow lead’s pin with the pin in the sketch.*
- **Save the work that still makes sense.** Removing a cover should expose the assembly, not erase it. Changing a lead invalidates affected tests, not the mounted boards. Return the camera to the last working angle after inspection.

## Mistakes worth making

| What the player sees | What the bench does | What they can try |
| --- | --- | --- |
| Supply trips at switch-on | Isolate the short; keep both wire ends where placed | Switch off, trace the return, move one lead and retry |
| Meter reads −5.00 V | Preserve the sign; distinguish probe order from reversed supply wiring | Check the pad markings and swap probes if appropriate |
| Output is outside the kit band | Keep the load isolated but allow unloaded adjustment | Trim, verify, then reconnect with power off |
| Sensor changes, D9 stays low | Show the actual input and comparison in the live trace | Match the pin or revise the threshold |
| D9 goes high but the lamp stays dark | Preserve the valid code result | Inspect LED orientation and the return path |

No smoke animation as punishment. No automatic repair behind a congratulatory message.

## Next implementation priorities

1. **Test direct manipulation first.** On desktop and phone, hide the terminal strip, zoom to adjacent pins, rotate the object and connect a lead. Check that labels track the hardware and never cover the next contact.
2. **Make connectivity authoritative.** Derive readings from actual endpoint pairs instead of completed wire IDs. Preserve alternate valid solutions and keep mistakes locally reversible.
3. **Add physical detail where it changes a decision.** Prototype one cable crossing a moving lid before building a general routing system. A successful fix must clear the hinge without changing the sketch.

### Beginner playtest · release questions

- Before mounting anything, can the player identify the loose servo and fork without labels? Can they predict which part will move or produce a reading?
- Can they diagnose a disconnected rod and a shallow probe without changing correct code?

- Can a new player get a stable reading and explain why the lamp is still dark before attaching the load?
- On touch and mouse, can they deliberately choose either adjacent pin, recover a loose end and undo without losing the view? Record unintended drops separately from electrical mistakes.
- Can they correct a reversed probe pair and a mismatched input without restarting? Does a valid A1 solution survive closing, saving and resuming?
- Can they make the lamp turn on later without changing the supply voltage, then show it working with the UI hidden?
- Ask which action they would skip on a second build. If it changes neither the object nor their understanding, shorten it. If it reveals a decision, keep the decision and simplify the gesture.
