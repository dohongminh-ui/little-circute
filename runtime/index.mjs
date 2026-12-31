import { FAULTS, UNO_R3, isValidInputPin, isValidOutputPin } from '../shared/contracts.mjs'

export { createRuntime } from './execution/runtime.mjs'

/**
 * @typedef {{analog: string[], digital: string[], ops: string[], readingMin: number, readingMax: number}} Board
 * @typedef {{pin?: string, inputPin?: string, outputPin?: string, op: string, threshold?: number, limit?: number}} Sketch
 * @typedef {{field: string, message: string}} Issue
 * @typedef {{writes: Record<string, boolean>, serial: string, fault: string|null, errors?: Issue[]}} Step
 */

function validPins(pins) {
  if (!Array.isArray(pins)) return false
  // Iteration visits holes, which includes(undefined) could otherwise match.
  for (const pin of pins) {
    if (typeof pin !== 'string' || !pin.trim()) return false
  }
  return true
}

function resolveBoard(board) {
  if (board === UNO_R3.id) return UNO_R3
  if (!validPins(board?.analog) || !validPins(board.digital)) return null
  if (!Array.isArray(board.ops) || !board.ops.length) return null
  for (const op of board.ops) {
    if (op !== '<' && op !== '>') return null
  }
  const { readingMin, readingMax } = board
  if (!Number.isInteger(readingMin) || !Number.isInteger(readingMax) || readingMin > readingMax) {
    return null
  }
  return board
}

function normalize(sketch, outputPin) {
  if (!sketch || typeof sketch !== 'object' || Array.isArray(sketch)) return null
  return {
    inputPin: sketch.inputPin ?? sketch.pin,
    outputPin,
    op: sketch.op,
    threshold: sketch.threshold ?? sketch.limit
  }
}

function issues(program, board) {
  if (!board) return [{ field: 'board', message: 'Unknown or invalid board profile.' }]
  if (!program) {
    return [{ field: 'program', message: 'Program must be an object.' }]
  }

  const errors = []
  const { inputPin, outputPin, threshold } = program
  if (!isValidInputPin(inputPin, board)) {
    errors.push({ field: 'inputPin', message: typeof inputPin === 'string'
      ? `Unsupported input pin "${inputPin}".` : 'An input pin name is required.' })
  }
  if (!isValidOutputPin(outputPin, board)) {
    errors.push({ field: 'outputPin', message: typeof outputPin === 'string'
      ? `Unsupported output pin "${outputPin}".` : 'An output pin name is required.' })
  }
  if (!board.ops.includes(program.op)) {
    errors.push({ field: 'op', message: `Operator must be one of ${board.ops.join(', ')}.` })
  }
  if (!Number.isInteger(threshold) || threshold < board.readingMin || threshold > board.readingMax) {
    errors.push({
      field: 'threshold',
      message: `Threshold must be a whole number from ${board.readingMin} to ${board.readingMax}.`
    })
  }
  return errors
}

/**
 * Validate a complete rule, including the output supplied by the project.
 * @param {Sketch} program
 * @param {Board|string} [board]
 * @returns {{valid: boolean, errors: Issue[]}}
 */
export function validateProgram(program, board = UNO_R3) {
  const errors = issues(normalize(program, program?.outputPin), resolveBoard(board))
  return { valid: errors.length === 0, errors }
}

function validReading(value, board) {
  return Number.isFinite(value) && value >= board.readingMin && value <= board.readingMax
}

function compare({ op, threshold }, reading) {
  return op === '>' ? reading > threshold : reading < threshold
}

/**
 * Preview one example without modifying the applied rule. Invalid drafts have no write.
 * @param {Sketch} sketch
 * @param {number|null} reading
 * @param {string} outputPin
 * @param {Board|string} [board]
 * @returns {Record<string, boolean>}
 */
export function previewWrite(sketch, reading, outputPin, board = UNO_R3) {
  const profile = resolveBoard(board)
  const rule = normalize(sketch, outputPin)
  if (issues(rule, profile).length) return {}
  return { [outputPin]: validReading(reading, profile) && compare(rule, reading) }
}

/**
 * Execute a valid rule even when it is the wrong answer to the puzzle.
 * @param {Sketch} program
 * @param {{reading: number|null, fault?: string|null}} sample
 * @param {Board|string} [board]
 * @returns {Step}
 */
export function runStep(program, sample, board = UNO_R3) {
  const profile = resolveBoard(board)
  const rule = normalize(program, program?.outputPin)
  const errors = issues(rule, profile)
  const outputPin = rule?.outputPin
  if (errors.length) {
    return {
      writes: profile && isValidOutputPin(outputPin, profile) ? { [outputPin]: false } : {},
      serial: `Invalid sketch: ${errors[0].message}`,
      fault: FAULTS.INVALID_PROGRAM,
      errors
    }
  }

  const { inputPin } = rule
  if (sample?.fault || !validReading(sample?.reading, profile)) {
    const fault = sample?.fault || FAULTS.PIN_MISMATCH
    return {
      writes: { [outputPin]: false },
      serial: `${inputPin} No signal (${fault})`,
      fault
    }
  }

  const high = compare(rule, sample.reading)
  return {
    writes: { [outputPin]: high },
    serial: `${inputPin} ${sample.reading} ${outputPin} ${high ? 'HIGH' : 'LOW'}`,
    fault: null
  }
}
