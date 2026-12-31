import type { Board, Circuit, Component, Wire } from "../shared/simulation"

function matchingPin(board: Board, device: Component, wire: Wire) {
  const boardFirst = wire[0].componentId === board.id
  const socket = boardFirst ? wire[0] : wire[1]
  const end = boardFirst ? wire[1] : wire[0]
  if (socket.componentId !== board.id || end.componentId !== device.id ||
      end.terminal !== device.terminal) return undefined
  const capability = device.kind === "sensor" ? "analogInput" : "digitalOutput"
  return board.pins[socket.terminal] === capability ? socket.terminal : undefined
}

export function connectedPin(circuit: Circuit, device: Component) {
  for (const wire of circuit.wires) {
    const pin = matchingPin(circuit.board, device, wire)
    if (pin !== undefined) return pin
  }
  return undefined
}

// Small circuits are cheaper to scan directly. For larger ones, index once
// per operation so a moved wire is always visible on the next call.
export function pinLookup(circuit: Circuit, kind: Component["kind"]) {
  if (circuit.components.length <= 2)
    return (device: Component) => connectedPin(circuit, device)

  const devices = new Map<string, Component>()
  for (const device of circuit.components)
    if (device.kind === kind) devices.set(device.id, device)

  const pins = new Map<Component, string>()
  for (const wire of circuit.wires) {
    const end = wire[0].componentId === circuit.board.id ? wire[1] : wire[0]
    const device = devices.get(end.componentId)
    if (!device || pins.has(device)) continue
    const pin = matchingPin(circuit.board, device, wire)
    if (pin !== undefined) pins.set(device, pin)
    if (pins.size === devices.size) break
  }
  return (device: Component) => pins.get(device)
}
