# Realistic Build & Educational Design Spec

This specification defines the **mandatory engineering standard** for all three current inventions
(**Night Light**, **Plant Alert**, **Smart Bin**) and **every future invention** added to
**Little Circuit** for Cosmo Hacks 2026.

## Core Philosophy

Students should feel like they are **building a real working IoT device by hand** — not snapping
symbolic toy blocks together. Every assembly must connect four real-world engineering layers in
one continuous causal chain:

```
Mechanical Chassis & Fasteners  →  Internal Power & Signal Wiring  →  Actuator / Linkage  →  Live Arduino Code
(standoffs, M3 screws, brackets)    (5V, GND, sensor & PWM leads)      (LED, servo horn)     (real if/else trace)
```

## Required Interactive Layers (For Every Object)

| Layer | Action Kind | What the Student Physically Does | What the Student Learns |
| --- | --- | --- | --- |
| **1. Structure & Seating** | `seat` | Places the base, chassis, PCB, sensor, actuator, and housing onto physical mounts in real build order (enforced by prerequisites). | Why enclosures, standoffs, gaskets, and sensor windows are placed in sequence. |
| **2. Screw-by-Screw Fastening** | `fasten` | Tightens each individual M3 screw (`screws[]`) — each screw starts raised out of its threads and physically **rotates and drives flush** with a mechanical ratcheting sound. | Why boards need standoffs/screws (no shorting on metal chassis) and why motors/servos must be bolted rigidly (Newton's 3rd law torque reaction). |
| **3. Real Internal Wiring** | `wire` | Connects each internal terminal pair (`wires[]`) — e.g., `5V`, `GND`, sensor signal, and actuator/motor control (`D9`, `D6`, `D5 PWM`) — watching each colored wire physically route inside the housing. | Why actuators like servos need dedicated `5V` + shared `GND` + `PWM` signal, and why LEDs need a `220Ω` series resistor. |
| **4. Mechanical Coupling & Live Code** | `couple` + live trace | Couples moving linkages (e.g., servo spline horn + push-rod + hinged lid) and tests the finished product while watching the **live highlighted Arduino code** drive a **visible 3D signal pulse** along the wired control lead into the actuator. | Exact cause-and-effect from environmental stimulus → sensor reading → `if`/`else` code branch → electrical signal → physical motion/light. |

## Contract for Adding Any Future Object

Every new object registered in `projects/` and `frontend/assembly/products.js` MUST provide:

1. **8+ real hardware parts** starting from an empty cutting mat, with explicit `needs[]`, `stage`,
   and a concise student-facing **`why`** engineering explanation on every part.
2. **At least two `fasten` steps** with individually interactive 3D screw meshes (`screws[]`) that
   drive down into threads when tightened.
3. **At least one `wire` step** with individually connectable 3D internal leads (`wires[]`: `{ id, color, from, to, role, mesh }`) linking the Uno R3 to the real sensor and actuator/motor.
4. **Live code trace support** via `frontend/assembly/build-engine.mjs` (`formatLiveCode`) and a
   visible 3D signal pulse (`pulseSignal`) traveling down the control wire when the actuator fires.
5. **Cutaway (`X-ray shell`) visibility** so students can watch their screws, internal wires,
   signal pulses, and motor/LED mechanics operating inside the finished enclosure.
