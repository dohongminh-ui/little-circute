import { FAULTS, UNO_R3 } from '../../shared/contracts.mjs'
import { createRuntimeClient } from '../execution/client.mjs'
import { resolveCircuit, sampleCircuit, resolvedFault } from './simulation.mjs'

/** One filtered sample, detached from the frontend's mutable links. */
function capture(project, { links, reading, sensorMissing, outputMissing }, timestamp) {
  const circuit = {
    board:UNO_R3, outputId:project.projectId, outputPin:project.output,
    links:structuredClone(links), contacts:{...project.kit.contacts}
  }
  const input = sampleCircuit(circuit, reading, timestamp)
  // A component can be lifted off the breadboard without moving any jumper.
  if (sensorMissing && input.powered) {
    for (const channels of [input.analog,input.digital,input.distanceCm ?? {}]) {
      for (const key of Object.keys(channels)) {
        channels[key] = {value:null,fault:FAULTS.SENSOR_POWER_MISSING}
      }
    }
  }
  if (outputMissing && input.powered) input.fault = FAULTS.OUTPUT_PATH_OPEN
  return { circuit, input, outputMissing }
}

/**
 * Opt in to a scheduled sketch for one frontend lesson. The host owns filtering,
 * presentation, mission checks and the choice of output writer.
 * @param {{project:object, operationsPerSlice?:number, workerFactory?:Function}} options
 */
export function createWorkbench({ project, operationsPerSlice, workerFactory }) {
  const client = createRuntimeClient({board:UNO_R3.id,operationsPerSlice},workerFactory)
  const { call, close } = client
  let now = 0
  let fraction = 0
  let current
  let pending
  let needsDrain = false
  let status = 'idle'
  let active = true
  let busy = false
  let closed = false

  // Never queue wall time or allow a worker reply to outlive the bench.
  function exclusive(action) {
    return async (...args) => {
      if (closed || client.mode==='closed') throw Error('Workbench closed.')
      if (busy) throw Error('Workbench busy. Await the previous operation.')
      busy = true
      try {
        const result = await action(...args)
        if (closed) throw Error('Workbench closed.')
        return result
      } finally {
        busy = false
      }
    }
  }

  function release(method) {
    return exclusive(async () => {
      const frame = await call(method)
      status = frame.status
      needsDrain = false
      current = pending = null
      return frame
    })
  }

  function observe(frame) {
    status = frame.status
    now = frame.timestamp
    needsDrain = frame.reason==='budget'
    if (pending && pending.input.timestamp<=now) {
      current = pending
      pending = null
    }
    const {circuit,input,outputMissing} = current
    const {devices,writes,unsupported} = resolveCircuit(circuit,frame.outputs)
    const device = devices[circuit.outputId]
    if (outputMissing) device.on = false
    const fault=outputMissing ? frame.fault : resolvedFault(frame.fault,device)
    return {...frame,fault,input:structuredClone(input),device,writes,unsupported}
  }

  return {
    /** Feed this target into Minh's existing channel before sampling its filtered value. */
    target({links,environment,sensorMissing}) {
      if (sensorMissing || !Number.isFinite(environment)) return null
      const {input} = capture(project,{links,reading:project.reading(environment)},0)
      const channels = input.distanceCm ?? input.analog
      return Object.values(channels).find(channel=>!channel.fault)?.value ?? null
    },
    get ownsOutput() { return !closed && client.mode!=='closed' && Boolean(current) },
    get busy() { return busy },
    get needsDrain() { return !closed && needsDrain },
    upload:exclusive(async (source, sample) => {
      if (!active) throw Error('Activate the bench before uploading.')
      const first = capture(project,sample,0)
      const result = await call('compile',source)
      if (!result.success) return result
      fraction = 0
      current = first
      pending = null
      await call('setInputs',first.input)
      return {...result,frame:observe(await call('start'))}
    }),
    advance:exclusive(async (ms,sample) => {
      if (!current) throw Error('First upload a valid sketch.')
      if (!active || status==='paused' || status==='error') return null
      if (needsDrain) throw Error('Call drain() before submitting another sample.')
      if (!Number.isFinite(ms) || ms<0) throw new RangeError('Expected nonnegative milliseconds.')
      const elapsed = fraction + ms
      const delta = Math.floor(elapsed)
      const next = capture(project,sample,now+delta)
      if (!await call('setInputs',next.input)) throw Error('Sample rejected.')
      fraction = elapsed-delta
      pending = next
      return observe(await call('tick',delta))
    }),
    drain:exclusive(async () => {
      if (!active || status==='paused' || status==='error') return null
      if (!needsDrain) throw Error('No pending slice.')
      return observe(await call('runSlice'))
    }),
    setActive:exclusive(async value => {
      const frame = await call('setActive',Boolean(value))
      active = frame.active
      return frame
    }),
    pause:exclusive(async () => {
      const frame = await call('pause')
      status = frame.status
      return frame
    }),
    resume:exclusive(async () => {
      const frame = await call('resume')
      status = frame.status
      return frame
    }),
    stop:release('stop'),
    reset:release('reset'),
    close() {
      closed = true
      close()
    }
  }
}
