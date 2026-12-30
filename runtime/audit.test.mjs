import test from 'node:test'
import assert from 'node:assert/strict'
import { FAULTS, UNO_R3 } from '../shared/contracts.mjs'
import { FIXTURES } from '../shared/fixtures.mjs'
import { previewWrite, runStep, validateProgram } from './index.mjs'

const lamp = FIXTURES.nightLight.working.program

test('preview uses the same readable properties as validation and execution', () => {
  const sketch = Object.create({ pin: 'A0', op: '>', limit: 600 })
  sketch.outputPin = 'D9'
  assert.equal(validateProgram(sketch).valid, true)
  assert.deepEqual(previewWrite(sketch, 854, 'D9'), { D9: true })
  assert.deepEqual(runStep(sketch, { reading: 854 }).writes, { D9: true })
})

test('malformed pin values report the offending field without coercing objects', () => {
  for (const field of ['inputPin', 'outputPin']) {
    const result = runStep({ ...lamp, [field]: { toString: null } }, { reading: 854 })
    assert.equal(result.fault, FAULTS.INVALID_PROGRAM)
    assert.equal(result.errors[0].field, field)
  }
})

test('missing or unsupported outputs never become write keys', () => {
  for (const outputPin of [undefined, null, '', 'X9', 'A1', 'GND1']) {
    const result = runStep({ ...lamp, outputPin }, { reading: 854 })
    assert.equal(result.fault, FAULTS.INVALID_PROGRAM)
    assert.equal(result.errors[0].field, 'outputPin')
    assert.deepEqual(result.writes, {})
  }
})

test('preview rejects malformed rules instead of guessing a comparison', () => {
  const draft = { pin: 'A0', op: '<', limit: 600 }
  for (const sketch of [null, { ...draft, op: '=' }, { ...draft, limit: 600.5 },
      { ...draft, limit: '600' }, { ...draft, pin: 'X1' }]) {
    assert.deepEqual(previewWrite(sketch, 281, 'D9'), {})
  }
  assert.deepEqual(previewWrite(draft, 281, undefined), {})
  assert.deepEqual(previewWrite(draft, 281, 'A0'), {})
})

test('invalid readings never activate the output and explicit faults take priority', () => {
  const plant = FIXTURES.plantAlert.working.program
  for (const reading of [null, undefined, '200', false, NaN, Infinity, -1, 1024]) {
    const result = runStep(plant, { reading })
    assert.deepEqual(result.writes, { D6: false })
    assert.equal(result.fault, FAULTS.PIN_MISMATCH)
    assert.deepEqual(previewWrite(plant, reading, 'D6'), { D6: false })
  }
  const fault = FAULTS.SENSOR_POWER_MISSING
  const failed = runStep(plant, { reading: 0, fault })
  assert.equal(failed.fault, fault)
  assert.deepEqual(failed.writes, { D6: false })
  assert.equal(failed.serial, 'A2 No signal (SENSOR_POWER_MISSING)')
})

test('fixture board IDs resolve and malformed profiles fail without throwing or writing', () => {
  const sample = { reading: 854 }
  assert.deepEqual(runStep(lamp, sample, FIXTURES.nightLight.board), runStep(lamp, sample))
  for (const board of [null, 'unknown', {}, { ...UNO_R3, analog: 'A0' },
    { ...UNO_R3, digital: [undefined] }, { ...UNO_R3, readingMax: NaN },
    { ...UNO_R3, readingMin: 1024 }, { ...UNO_R3, ops: ['='] }]) {
    const result = runStep(lamp, sample, board)
    assert.equal(result.fault, FAULTS.INVALID_PROGRAM)
    assert.equal(result.errors[0].field, 'board')
    assert.deepEqual(result.writes, {})
  }
})

test('preview and execution agree on custom pins, limits and supported operations', () => {
  const board = { analog: ['IN'], digital: ['OUT'], ops: ['>'], readingMin: 0, readingMax: 4095 }
  const draft = { pin: 'IN', op: '>', limit: 3000 }
  const program = { ...draft, outputPin: 'OUT' }
  assert.deepEqual(previewWrite(draft, 3001, 'OUT', board), { OUT: true })
  assert.deepEqual(runStep(program, { reading: 3001 }, board).writes, { OUT: true })
  assert.equal(validateProgram({ ...program, op: '<' }, board).valid, false)
  assert.equal(validateProgram({ ...program, limit: 4096 }, board).valid, false)
})

test('an empty slot in a board pin array cannot authorize an absent output', () => {
  const board = { ...UNO_R3, digital: Array(1) }
  const result = runStep({ pin: 'A0', op: '>', limit: 600 }, { reading: 854 }, board)
  assert.deepEqual(result.writes, {})
  assert.equal(result.fault, FAULTS.INVALID_PROGRAM)
})

test('missing operators cannot match a hole in a board operation list', () => {
  const board = { ...UNO_R3, ops: Array(1) }
  const result = runStep({ ...lamp, op: undefined }, { reading: 281 }, board)
  assert.deepEqual(result.writes, {})
  assert.equal(result.fault, FAULTS.INVALID_PROGRAM)
})

test('editor aliases, preview and serial agree at strict Night Light boundaries', () => {
  for (const pin of ['A0', 'A1']) {
    const draft = { pin, op: '>', limit: 600 }
    for (const [reading, high] of [[281, false], [511, false], [600, false],
      [601, true], [853, true], [854, true]]) {
      const step = runStep({ ...draft, outputPin: 'D9' }, { reading })
      assert.deepEqual(step.writes, { D9: high })
      assert.equal(step.serial, `${pin} ${reading} D9 ${high ? 'HIGH' : 'LOW'}`)
      assert.deepEqual(previewWrite(draft, reading, 'D9'), step.writes)
    }
  }
})

test('Uno thresholds include both endpoints and reject fractional or out-of-range values', () => {
  for (const threshold of [0, 1023]) {
    assert.equal(validateProgram({ ...lamp, threshold }).valid, true)
  }
  for (const threshold of [-1, 0.1, 1024, NaN, '600']) {
    const result = runStep({ ...lamp, threshold }, { reading: 854 })
    assert.deepEqual(result.writes, { D9: false })
    assert.equal(result.errors[0].field, 'threshold')
    assert.match(result.serial, /Invalid sketch/)
  }
  assert.equal(validateProgram(null).errors[0].field, 'program')
  assert.deepEqual(runStep(lamp).writes, { D9: false })
})
