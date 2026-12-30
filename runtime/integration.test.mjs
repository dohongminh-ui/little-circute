import test from 'node:test'
import assert from 'node:assert/strict'
import { FAULTS, UNO_R3 } from '../shared/contracts.mjs'
import { FIXTURES } from '../shared/fixtures.mjs'
import { sample, resolveOutputs } from '../simulation/index.mjs'
import { runStep } from './index.mjs'

// The simulator accepts a profile object. The runtime also accepts the fixture ID.
function measure(fixture, wiring, environment, program = wiring.program) {
  assert.equal(fixture.board, UNO_R3.id)
  const circuit = { ...fixture, board: UNO_R3, links: wiring.links }
  const input = sample(circuit, program.inputPin, environment)
  const step = runStep(program, input, fixture.board)
  const device = resolveOutputs(circuit, step.writes)[fixture.outputId]
  return { input, step, device }
}

for (const fixture of Object.values(FIXTURES)) {
  test(`${fixture.projectId} passes each working sample through the simulator and runtime`, () => {
    for (const row of fixture.working.cases) {
      const { input, step, device } = measure(fixture, fixture.working, row.environment)
      assert.deepEqual(input, { reading: row.reading, fault: null })
      assert.equal(step.fault, null)
      assert.deepEqual(step.writes, { [fixture.outputPin]: row.lit })
      assert.equal(device.on, row.lit)
    }
  })
}

test('Night Light recovers by changing the selected input or moving the wire', () => {
  const lamp = FIXTURES.nightLight
  const { step } = measure(lamp, lamp.disconnected, 11)
  assert.equal(step.fault, FAULTS.PIN_MISMATCH)
  assert.deepEqual(step.writes, { D9: false })
  const edited = { ...lamp.disconnected.program, inputPin: 'A1' }
  assert.equal(measure(lamp, lamp.disconnected, 11, edited).device.on, true)
  assert.equal(measure(lamp, lamp.working, 11).device.on, true)
})

test('Plant Alert drives D6 at zero even when the LED is wired to D9', () => {
  const plant = FIXTURES.plantAlert
  const { step, device } = measure(plant, plant.disconnected, 0)
  assert.deepEqual(step.writes, { D6: true })
  assert.equal(device.on, false)
})

test('Smart Bin preserves the missing trigger fault and recovers on reconnection', () => {
  const bin = FIXTURES.smartBin
  const links = bin.working.links.filter(pair => !pair.includes(bin.contacts.triggerPin))
  const { step, device } = measure(bin, { ...bin.working, links }, 10)
  assert.equal(step.fault, FAULTS.TRIGGER_DISCONNECTED)
  assert.deepEqual(step.writes, { D5: false })
  assert.equal(device.on, false)
  assert.equal(measure(bin, bin.working, 10).device.on, true)
})
