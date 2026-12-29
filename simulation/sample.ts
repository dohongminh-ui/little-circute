import type { Simulation } from "../shared/simulation"
import { connectedPin } from "./connections"

export const sample: Simulation["sample"] = (circuit, pin, environment) => {
  for (const device of circuit.components) {
    if (device.kind !== "sensor" || connectedPin(circuit, device) !== pin) continue
    const input = environment[device.id]
    if (!input) throw new Error("Missing environment for " + device.id)
    return { reading: input.raw ?? device.toReading(input.value), fault: null }
  }
  return { reading: null, fault: "PIN_MISMATCH" }
}
