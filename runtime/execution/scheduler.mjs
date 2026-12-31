import { VirtualBoard } from '../hardware/board.mjs'
import { SerialBuffer } from '../hardware/serial.mjs'

// Limit work at one virtual timestamp even when a sketch busy-polls millis().
const QUANTUM = 256

/** Resolve suspended calls in simulated time. No wall-clock timers are involved. */
export function schedule(driver, options, runUntil, budget, trace) {
  let board = new VirtualBoard(options.board)
  let active = true
  let paused = false
  const serial = new SerialBuffer(options)
  const queue = []
  let now = 0
  let epoch = 0
  let started = false
  let target = 0
  let wake = null
  let cycleStart = 0
  let left = QUANTUM
  let busyWork = 0
  let current = driver.getExecutionState()

  function setInputs(sample) {
    const timestamp = sample.timestamp ?? now
    if (!Number.isSafeInteger(timestamp) || timestamp < now) return false
    const i = queue.findIndex(item => item.timestamp >= timestamp)
    if (queue.length >= 1024 && queue[i]?.timestamp !== timestamp) return false
    const entry = { ...structuredClone(sample), timestamp }
    if (i === -1) queue.push(entry)
    else queue.splice(i, Number(queue[i].timestamp === timestamp), entry)
    return true
  }

  function snapshot(transitions = [], operations = 0, reason = current.reason, from = serial.count) {
    return {
      ...structuredClone(current), active,
      ...trace?.drain(),
      warning: busyWork >= 8 * budget ? {
        code: 'W_LONG_SLICE_RUN', severity: 'warning', category: 'runtime',
        message: 'Check for a long loop without a delay or input wait.', ...driver.getCurrentLocation()
      } : current.warning && { ...current.warning },
      status: paused ? 'paused' : current.status === 'paused' ? 'running' : current.status,
      timestamp: now, wake, transitions, operations, reason, remainingMs: target - now,
      serial: serial.since(from), serialPartial: serial.partial, baud: serial.baud,
      outputs: structuredClone(board.outputs), modes: { ...board.modes },
      powered: board.inputs.powered !== false, fault: board.fault ?? board.inputs.fault ?? null
    }
  }

  function reset() {
    current = driver.reset()
    const inputs = queue[0]?.timestamp === now ? queue[0] : board.inputs
    board = new VirtualBoard(options.board)
    board.inputs = inputs
    queue.length = 0
    now = target = cycleStart = epoch = 0
    busyWork = 0
    if (started) serial.restart(now)
    started = false
    wake = null
    left = QUANTUM
    paused = false
    return snapshot()
  }

  function applyInputs(transitions) {
    if (queue[0]?.timestamp === now) {
      const inputs = queue.shift()
      if (inputs.powered === false) {
        for (const pin of Object.keys(board.outputs)) board.release(pin, now, transitions)
        busyWork = 0
        board = new VirtualBoard(options.board)
        wake = null
      } else if (board.inputs.powered === false) {
        driver.reset()
        current = driver.start()
        epoch = cycleStart = now
        left = QUANTUM
        serial.restart(now)
      }
      board.inputs = inputs
    }
  }

  // A wake without a request is the scheduler pacing an untimed loop.
  function serveRequest(transitions) {
    if (wake !== null) {
      if (wake > now) return 0
      wake = null
    } else if (current.request?.name === 'delay') {
      const delay = current.request.args[0] >>> 0
      if (delay) {
        trace?.record('call',current.location,{name:'delay',args:[delay]})
        wake = now + delay
        return 0
      }
    }

    const request = current.request
    if (!request) return 0
    const previousFault=board.fault
    let response
    let bytes = 0
    if (request.name === 'millis') response = (now - epoch) >>> 0
    else if (request.name.startsWith('Serial.')) {
      response = serial.handle(request, now)
      // Charge bytes against host work without changing the virtual clock.
      bytes = response ?? 0
    } else if (request.name !== 'delay') response = board.handle(request, now, transitions)
    if (board.fault && previousFault!==board.fault) {
      trace?.record('fault',current.location,{name:request.name,fault:board.fault})
    }
    if (!board.fault) {
      if (trace && request.name !== 'delay') {
        const args=request.args.map(a=>typeof a==='string'?a.slice(0,80):a)
        trace.record('call',current.location,{name:request.name,args,value:response})
      }
      if (!driver.respond(request.id, response)) throw new Error('Invalid reply for ' + request.name)
      current = driver.getExecutionState()
    }
    return bytes
  }

  function tick(delta, step = null, advanceDelay = false) {
    if (!Number.isSafeInteger(target + delta) || !Number.isSafeInteger(delta) || delta < 0) {
      throw new RangeError('Advance time by a nonnegative safe integer number of milliseconds.')
    }
    if (!active || (paused && !step) || ['idle', 'ready', 'stopped', 'error'].includes(current.status)) return snapshot()
    if (step) paused = true
    const depth = current.callStack.length
    const stopDepth = step==='out' ? Math.max(0,depth-1) : step==='over' ? Math.max(1,depth) : Infinity
    target += delta
    const transitions = []
    const from = serial.count
    let operations = 0
    let reason = 'budget'
    while (operations < budget) {
      if (trace) trace.timestamp=now
      applyInputs(transitions)
      if (board.inputs.powered === false) {
        if (!step && queue[0]?.timestamp <= target) {
          now = queue[0].timestamp
          continue
        }
        if (!step) now = target
        reason = 'power'
        break
      }
      const cost = Math.min(serveRequest(transitions), budget - operations)
      operations += cost
      busyWork += cost
      if (wake !== null || board.fault || left === 0) {
        if (wake !== null || board.fault) busyWork = 0
        const next = Math.min(queue[0]?.timestamp ?? Infinity, wake ?? (board.fault ? Infinity : now + 1))
        const blocked = current.request && !(advanceDelay && wake !== null)
        if (step && !blocked) target = Math.max(target, next)
        if (next > target || (step && blocked)) {
          if (!step && target > now) left = QUANTUM
          if (!step) now = target
          reason = board.fault ? 'input' : current.request ? 'delay' : 'clock'
          break
        }
        now = next
        left = QUANTUM
        continue
      }
      if (operations === budget) break
      const setup = current.phase === 'setup'
      const goal = step && step !== 'loop' && stopDepth>0 ? 'statement' : setup ? 'setup' : 'loop'
      current = runUntil(goal, Math.min(left, budget - operations),step==='out'?stopDepth:-1)
      if (setup && current.phase === 'loop') cycleStart = now
      operations += current.operations
      busyWork += current.operations
      left -= current.operations
      if (current.reason === 'breakpoint' || current.reason === 'boundary') {
        paused = true
        target = now
        reason = current.reason
        break
      }
      if (current.status === 'error') {
        paused = false
        reason = 'error'
        break
      }
      if (current.reason === 'loop') {
        busyWork = 0
        cycleStart = Math.max(now, cycleStart + 1)
        if (cycleStart > now) wake = cycleStart
      }
      if (step && (current.reason === 'loop' ||
        (current.reason === 'setup' && stopDepth===0) ||
        (current.reason === 'statement' && current.callStack.length<=stopDepth))) {
        reason = current.reason
        break
      }
    }
    return snapshot(transitions, operations, reason, from)
  }

  return {
    compile(source) {
      const result = driver.compile(source)
      if (result.success) reset()
      return result
    },
    start({ paused: startPaused = false } = {}) {
      if (current.status === 'stopped') reset()
      if (current.status !== 'ready') return snapshot()
      started = true
      current = driver.start()
      paused = startPaused
      return tick(0)
    },
    tick: delta => tick(delta),
    runSlice: () => tick(0),
    step: ({ advanceDelay = false, mode = 'into' } = {}) => tick(0, mode, advanceDelay),
    stepLoop: ({ advanceDelay = false } = {}) => tick(0, 'loop', advanceDelay),
    setBreakpoints(lines) {
      if (!trace || !Array.isArray(lines) || lines.some(n=>!Number.isSafeInteger(n)||n<1)) return false
      trace.breakpoints=new Set(lines)
      return true
    },
    getCurrentLocation: driver.getCurrentLocation,
    pause() {
      if (['running', 'waiting', 'paused'].includes(current.status)) paused = true
      return snapshot()
    },
    resume() {
      paused = false
      if (['breakpoint','boundary'].includes(current.reason)) current.reason='running'
      return snapshot()
    },
    setActive(value) { active = Boolean(value); return snapshot() },
    stop() {
      current = driver.stop()
      paused = false
      wake = null
      target = now
      busyWork = 0
      return snapshot()
    },
    reset,
    setInputs,
    getTime: () => now,
    getCapabilities: () => ({
      engine: 'interpreter', board: 'uno-r3', virtualTime: true,
      outputs: ['digital', 'pwm', 'servo'], inputs: ['analog', 'digital', 'distanceCm'],
      serial: true, stepping: true
    }),
    getSerialOutput: () => serial.since(),
    getPinStates: () => structuredClone(board.outputs),
    getExecutionState: () => snapshot(),
    getVariables: driver.getVariables
  }
}
