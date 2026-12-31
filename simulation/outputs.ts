import type { Simulation } from "../shared/simulation"
import { pinLookup } from "./connections"

export const resolveOutputs: Simulation["resolveOutputs"] = (circuit, writes) => {
  const pinFor = pinLookup(circuit, "led")
  const states: Record<string, { on: boolean }> = {}
  for (const device of circuit.components) {
    if (device.kind !== "led") continue
    const pin = pinFor(device)
    const state = { on: pin !== undefined && writes[pin] === true }
    // Preserve arbitrary component IDs without invoking the prototype setter.
    if (device.id === "__proto__")
      Object.defineProperty(states, device.id, { value: state, enumerable: true, writable: true, configurable: true })
    else states[device.id] = state
  }
  return states
}
