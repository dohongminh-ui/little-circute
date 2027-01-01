import { FAULTS, UNO_R3 } from '../../shared/contracts.mjs'
import { trace } from '../../simulation/index.mjs'
import { distanceKey } from '../hardware/uno.mjs'
import { sampleCircuit, resolveCircuit, resolvedFault } from './simulation.mjs'

function connections(circuits, timestamp) {
  if (!Array.isArray(circuits) || !circuits.length) throw new RangeError('Provide at least one circuit.')
  if (!Number.isSafeInteger(timestamp) || timestamp < 0) throw new RangeError('Invalid timestamp.')
  const ids = new Set()
  const pins = new Set()
  const routes = circuits.map(circuit => {
    const { board, inputPin, outputId, outputPin, contacts, links } = circuit
    if ((board?.id ?? board) !== UNO_R3.id) throw new RangeError('Expected board uno-r3.')
    if (typeof outputId !== 'string' || !outputId.trim() || ids.has(outputId)) {
      throw new RangeError('Missing or duplicate output ID ' + outputId)
    }
    ids.add(outputId)
    const kind = contacts.trigger ? 'distanceCm' : circuit.sensorKind ?? 'analog'
    if (!['analog','digital','distanceCm'].includes(kind) || (kind === 'distanceCm' && !contacts.trigger)) {
      throw new RangeError('Invalid sensor configuration for ' + outputId)
    }
    const assigned = new Set()
    function assign(pin, allowed) {
      if (!allowed.includes(pin)) throw new RangeError('Unsupported pin ' + pin)
      if (assigned.has(pin)) throw new RangeError('Pin conflict on ' + pin)
      assigned.add(pin)
    }
    assign(inputPin, kind === 'analog' ? UNO_R3.analog : UNO_R3.digital)
    assign(outputPin, UNO_R3.digital)
    if (contacts.trigger) assign(contacts.triggerPin, UNO_R3.digital)
    // A relocated lead also occupies its physical socket. Local breadboard rows and rails may repeat.
    for (const end of links.flat()) {
      if (UNO_R3.digital.includes(end) || UNO_R3.analog.includes(end)) assigned.add(end)
    }
    for (const pin of assigned) {
      if (pins.has(pin)) throw new RangeError('Pin conflict on ' + pin)
      pins.add(pin)
    }
    const key = contacts.trigger ? distanceKey(contacts.triggerPin, inputPin) : inputPin
    const path = trace(links, contacts, inputPin, outputPin)
    return { circuit, kind, key, path }
  })
  const powered = !routes.some(({path}) => path.faultCode === FAULTS.SUPPLY_SHORT)
  const open = routes.some(({path}) => !path.lamp)
  const fault = !powered ? FAULTS.SUPPLY_SHORT : open ? FAULTS.OUTPUT_PATH_OPEN : null
  return { routes, powered, fault }
}

/** Build a complete V2 sample from independent sensor/output pairs sharing one Uno. */
export function sampleComponents(circuits, environments = {}, timestamp = 0) {
  const { routes, powered, fault } = connections(circuits, timestamp)
  const input = {
    version: 2, timestamp, powered, fault,
    analog: {}, digital: {}, distanceCm: {}
  }
  for (const { circuit, kind, key } of routes) {
    const { outputId } = circuit
    const environment = Object.hasOwn(environments, outputId) ? environments[outputId] : undefined
    input[kind][key] = powered
      ? sampleCircuit(circuit, environment, timestamp)[kind][key]
      : { value: null, fault }
  }
  return input
}

/** Resolve one command snapshot against each wire graph. Keep typed commands separate. */
export function resolveComponents(circuits, { timestamp, outputs }) {
  const { routes, powered, fault } = connections(circuits, timestamp)
  for (const { circuit } of routes) {
    const reserved = [circuit.inputPin, circuit.contacts.triggerPin]
    for (const pin of reserved) {
      if (pin && Object.hasOwn(outputs, pin)) throw new RangeError('Sensor pin conflict on ' + pin)
    }
  }
  const results = routes.map(({ circuit }) => resolveCircuit(circuit, outputs))
  // The V1 projection is board-wide. Only the device response depends on wiring.
  const { writes, unsupported } = results[0]
  const devices = Object.fromEntries(routes.map(({ circuit, path }, i) => {
    const id = circuit.outputId
    if (!powered) return [id, { on: false, fault }]
    const device = results[i].devices[id]
    if (!path.lamp && resolvedFault(fault,device)) device.fault = fault
    return [id, device]
  }))
  const deviceFault=Object.values(devices).find(device=>device.fault)?.fault ?? null
  return { timestamp, outputs: structuredClone(outputs), powered, fault:deviceFault,
    writes: powered ? writes : {}, unsupported, devices }
}
