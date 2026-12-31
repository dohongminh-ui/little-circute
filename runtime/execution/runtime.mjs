import { analyze } from '../language/analyzer.mjs'
import { SemanticError } from '../language/semantic-errors.mjs'
import { Interpreter } from './interpreter.mjs'
import { schedule } from './scheduler.mjs'
import { ExecutionTrace } from './trace.mjs'

/**
 * Build an isolated interpreter. Supply the Uno board to schedule device calls automatically.
 * @param {{operationsPerSlice?:number, maxCallDepth?:number, maxStorageBytes?:number,
 *   maxSourceBytes?:number, maxTokens?:number, maxDepth?:number, maxNodes?:number,
 *   maxArrayLength?:number, board?:'uno-r3'|{id:string}, maxSerialLines?:number,
 *   maxLineLength?:number, debug?:boolean}} [options]
 * @returns {object} Lifecycle, stepping, inspection and host-response methods.
 */
export function createRuntime(options = {}) {
  const { operationsPerSlice = 10000, maxCallDepth = 64, maxStorageBytes = 16384 } = options
  for (const [name, value] of Object.entries({ operationsPerSlice, maxCallDepth, maxStorageBytes })) {
    if (!Number.isSafeInteger(value) || value < 1) {
      throw new RangeError(`${name} must be a positive safe integer.`)
    }
  }
  let program
  const trace = options.debug && options.board !== undefined ? new ExecutionTrace() : null
  let machine
  let status = 'idle'
  let phase = null
  let diagnostic = null
  let location = null
  let pending = null
  let nextId = 1
  let busySlices = 0

  function getCurrentLocation() {
    if (!location) return null
    const { start, end, line, column } = location
    return { start, end, line, column }
  }

  function state(reason = status, operations = 0) {
    return { status, phase, cycles: machine?.cycles ?? 0, reason, operations,
      warning: busySlices >= 8 ? {
        code: 'W_LONG_SLICE_RUN', severity: 'warning', category: 'runtime',
        message: 'Execution has used eight slices without finishing a loop or requesting input. Check long loops.',
        ...getCurrentLocation()
      } : null,
      diagnostic: diagnostic && { ...diagnostic, suggestions: [...diagnostic.suggestions] },
      request: pending && { ...pending, args: [...pending.args], argumentTypes: [...pending.argumentTypes] },
      location: getCurrentLocation(), callStack: machine?.frames.map(frame => frame.name) ?? [],
      storageBytes: machine?.storageBytes ?? 0 }
  }

  function clear(next) {
    machine = null
    phase = null
    location = null
    pending = null
    diagnostic = null
    busySlices = 0
    status = program ? next : 'idle'
    return state()
  }

  function runUntil(goal, limit = operationsPerSlice, stopBeforeDepth = -1) {
    if (pending || (status !== 'running' && !(goal && status === 'paused'))) return state()
    machine.stopBeforeDepth = stopBeforeDepth
    let operations = 0
    let reason = 'budget'
    const cycles = machine.cycles
    try {
      while (operations < limit) {
        operations++
        const event = machine.advance()
        if (!event) continue
        if (event.kind === 'setup') phase = 'loop'
        if (event.node) location = event.node
        if (event.kind === 'breakpoint' || event.kind === 'boundary') {
          // The debug-only yield splits an existing advance. Charge it once on resume.
          if (event.kind === 'breakpoint') trace.record('breakpoint',event.node)
          status = 'paused'
          return state(event.kind,operations-1)
        }
        if (event.kind === 'request') {
          busySlices = 0
          const { name, args, argumentTypes, dataType, receiver } = event
          pending = { id: nextId++, name, args, argumentTypes, dataType, receiver }
          status = 'waiting'
          return state('request', operations)
        }
        if (event.kind === goal || (goal === 'statement' && event.kind === 'loop')) {
          reason = event.kind
          break
        }
      }
      if (reason === 'budget') location = machine.active
      busySlices = reason === 'budget' && cycles === machine.cycles ? busySlices + 1 : 0
      if (goal === 'loop' || goal === 'statement') status = 'paused'
    } catch (error) {
      if (!(error instanceof SemanticError)) throw error
      status = reason = 'error'
      diagnostic = { ...error.issue, category: 'runtime' }
      location = diagnostic
    }
    return state(reason, operations)
  }

  const driver = {
    compile(source) {
      const result = analyze(source, options)
      if (result.valid) {
        program = result.ast
        clear('ready')
      }
      return { success: result.valid, diagnostics: result.diagnostics }
    },
    start() {
      if (status !== 'ready' && status !== 'stopped') return state()
      machine = new Interpreter(program, { maxCallDepth, maxStorageBytes, trace })
      phase = 'setup'
      status = 'running'
      return options.board === undefined ? runUntil('setup') : state()
    },
    runSlice: () => runUntil(null),
    stepLoop: () => runUntil('loop'),
    step: () => runUntil('statement'),
    getCurrentLocation,
    respond(id, value) {
      if (!pending || pending.id !== id) return false
      if (pending.dataType !== 'void' && !Number.isFinite(value)) return false
      machine.result = value
      pending = null
      if (status !== 'paused') status = 'running'
      return true
    },
    pause() {
      if (status === 'running' || status === 'waiting') status = 'paused'
      return state()
    },
    resume() {
      if (status === 'paused') status = pending ? 'waiting' : 'running'
      return state()
    },
    stop: () => clear('stopped'),
    reset: () => clear('ready'),
    getExecutionState: () => state(),
    getVariables: () => machine?.variables() ?? {}
  }
  return options.board === undefined ? driver : schedule(driver, options, runUntil, operationsPerSlice, trace)
}
