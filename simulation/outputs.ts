import type { Simulation } from "../shared/simulation"
import { connectedPin } from "./connections"

export const resolveOutputs: Simulation["resolveOutputs"] = (circuit, writes) =>
  Object.fromEntries(circuit.components.filter(device => device.kind === "led").map(device => {
    const pin = connectedPin(circuit, device)
    return [device.id, { on: pin !== undefined && writes[pin] === true }]
  }))
