import type { Circuit, Component } from "../shared/simulation"

export function connectedPin(circuit: Circuit, device: Component) {
  const { board, wires } = circuit
  const capability = device.kind === "sensor" ? "analogInput" : "digitalOutput"
  for (const pair of wires) {
    for (const [end, other] of [pair, [pair[1], pair[0]] as const]) {
      if (end.componentId === device.id && end.terminal === device.terminal &&
          other.componentId === board.id && board.pins[other.terminal] === capability)
        return other.terminal
    }
  }
  return undefined
}
