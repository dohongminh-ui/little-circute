import { sample, trace, resolveOutputs } from '../../simulation/index.mjs'
import { FAULTS, UNO_R3 } from '../../shared/contracts.mjs'
import { createRuntime } from '../execution/runtime.mjs'
import { distanceKey, pwmPins, validReading } from '../hardware/uno.mjs'

function normalize(circuit) {
  if ((circuit.board?.id ?? circuit.board) !== UNO_R3.id) throw new RangeError('Unknown board. Expected uno-r3.')
  return { ...circuit, board: UNO_R3 }
}

/** Sample one wired sensor independently of the sketch's selected input. */
export function sampleCircuit(circuit, environment, timestamp = 0) {
  if (!Number.isSafeInteger(timestamp) || timestamp < 0) throw new RangeError('Invalid timestamp.')
  const device = normalize(circuit)
  const snapshot = { version: 2, timestamp, powered: true, fault: null, analog: {}, digital: {} }
  const { links, contacts, outputPin } = device
  const path = trace(links, contacts, contacts.signal, outputPin)
  snapshot.powered = path.faultCode !== FAULTS.SUPPLY_SHORT
  if (!snapshot.powered) snapshot.fault = FAULTS.SUPPLY_SHORT
  else if (!path.lamp) snapshot.fault = FAULTS.OUTPUT_PATH_OPEN

  const kind = contacts.trigger ? 'distanceCm' : device.sensorKind ?? 'analog'
  if (!['digital', 'analog', 'distanceCm'].includes(kind)) throw new RangeError('Unknown sensor kind.')
  if (kind === 'distanceCm') {
    if (!contacts.trigger || !UNO_R3.digital.includes(contacts.triggerPin)) {
      throw new RangeError('Expected a wired Uno trigger pin.')
    }
    snapshot.distanceCm = {}
  }
  // Bypass sensor models that would coerce absent brightness to zero.
  const supplied = Number.isFinite(environment) || (kind === 'digital' && typeof environment === 'boolean')
  if (!supplied && typeof device.rawReading !== 'number') device.rawReading = NaN
  for (const pin of kind === 'analog' ? UNO_R3.analog : UNO_R3.digital) {
    const { reading, fault } = sample(device, pin, environment)
    if (kind === 'digital' && fault && pin !== device.inputPin) continue
    const key = kind === 'distanceCm' ? distanceKey(contacts.triggerPin, pin) : pin
    snapshot[kind][key] = !fault && validReading[kind](reading)
      ? { value: reading, fault:null }
      : { value:null, fault:fault ?? FAULTS.PIN_MISMATCH }
  }
  return snapshot
}

function booleanValue(pin, command) {
  const { mode, value } = command ?? {}
  if (UNO_R3.digital.includes(pin)) {
    if (mode === 'digital' && typeof value === 'boolean') return value
    if (mode === 'pwm' && pwmPins.includes(Number(pin.slice(1))) &&
        Number.isInteger(value) && value >= 0 && value <= 255) {
      return value === 0 || value === 255 ? value === 255 : null
    }
    if (mode === 'servo' && Number.isInteger(value) && value >= 0 && value <= 180) return null
  }
  throw new RangeError('Invalid command for ' + pin)
}

/** Project only lossless commands into the simulator's boolean resolver. */
export function resolveCircuit(circuit, outputs) {
  const device = normalize(circuit)
  const writes = {}
  const unsupported = []
  for (const [pin, command] of Object.entries(outputs)) {
    const on = booleanValue(pin, command)
    if (on === null) unsupported.push({ pin, mode:command.mode, value:command.value })
    else writes[pin] = on
  }

  const devices = resolveOutputs(device, writes)
  const output = devices[device.outputId ?? 'lamp']
  const connected=pin=>trace(device.links,device.contacts,device.contacts.signal,pin).lamp
  if (device.outputPin && !connected(device.outputPin)) {
    const actual=Object.keys(outputs).find(connected)
    if (actual) {
      output.assignedPin=device.outputPin
      output.commandPin=actual
    }
  }
  // A disconnected device is known to be off even if its command has no V1 equivalent.
  if (!output.on && unsupported.some(({pin})=>connected(pin))) {
    output.on = null
  }
  return { devices, writes, unsupported }
}

/** An assigned path can be open while a different commanded socket drives the device. */
export function resolvedFault(fault,device) {
  return fault===FAULTS.OUTPUT_PATH_OPEN && device.commandPin ? null : fault
}

/** Yield one observation per bounded slice, including work before the next sample. */
export function* runScenario({ circuit, source, samples, operationsPerSlice }) {
  if (!Array.isArray(samples) || samples[0]?.timestamp !== 0) {
    throw new RangeError('Start the scenario at timestamp 0.')
  }
  const runtime = createRuntime({ board:normalize(circuit).board, operationsPerSlice })
  const upload = runtime.compile(source)
  if (!upload.success) {
    yield { status:'error', timestamp:0, diagnostics:upload.diagnostics }
    return
  }
  let previous
  for (const row of samples) {
    if (!Number.isSafeInteger(row?.timestamp) || row.timestamp <= (previous?.input.timestamp ?? -1)) {
      throw new RangeError('Use strictly increasing integer timestamps.')
    }
    if (row.links) circuit = { ...circuit, links:row.links }
    const input = sampleCircuit(circuit, row.environment, row.timestamp)
    if (!runtime.setInputs(input)) throw new RangeError('Invalid sample timestamp')
    let state = previous ? runtime.tick(row.timestamp - runtime.getTime()) : runtime.start()
    while (true) {
      const active = state.timestamp < input.timestamp ? previous : { input, circuit }
      const diagnostics = state.diagnostic ? [state.diagnostic] : upload.diagnostics
      const { writes, devices } = resolveCircuit(active.circuit, state.outputs)
      // Report each unsupported edge exactly once, even if a later edge replaces it.
      const unsupported = state.transitions.filter(event =>
        event.mode !== 'released' && booleanValue(event.pin, event) === null)
      yield {
        ...state, fault:resolvedFault(state.fault,devices[active.circuit.outputId ?? 'lamp']),
        diagnostics: structuredClone(diagnostics),
        input: structuredClone(active.input),
        devices, writes, unsupported
      }
      if (state.status === 'error') return
      if (state.reason !== 'budget') break
      state = runtime.runSlice()
    }
    previous = { input, circuit }
  }
}
