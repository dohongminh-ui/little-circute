import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluate, previewWrite } from '../frontend/gameplay.mjs'
import { createChannel, signalSpec } from '../frontend/controllers/live-signal.mjs'
import { advanceAngle, cycle, travel } from '../frontend/controllers/servo.mjs'
import light from '../projects/night-light/project.mjs'
import bin from '../projects/smart-bin/project.mjs'

test('Night Light samples use the filtered signal even after the target changes', () => {
  const sketch = { pin: 'A1', op: '>', limit: 600 }
  const signal = createChannel(signalSpec(light), { seed: 7 })
  signal.reset(light.reading(light.initial))
  const target = evaluate(light, { wire: 'A1', sketch, environment: light.demo, tested: false })
  assert.equal(target.lit, true)
  assert.equal(target.rule, true)
  signal.setTarget(target.reading)
  assert.deepEqual(previewWrite(sketch, signal.sample(10), light.output), { D9: false })
  assert.deepEqual(previewWrite(sketch, signal.sample(400), light.output), { D9: true })
})

test('Smart Bin completes the near/far cycle only after the servo reaches each target', () => {
  const sketch = { ...bin.sketch, op: '<' }
  let angle = 0
  let stage = 0
  for (const [cm, expectedStage] of [[10, 1], [50, 2]]) {
    const result = evaluate(bin, { wire: bin.wire, sketch, environment: cm, tested: false })
    const target = result.lit ? travel : 0
    angle = advanceAngle(angle, target, 0.1)
    assert.equal(cycle(stage, result.wired, result.rule, cm, angle), stage)
    angle = advanceAngle(angle, target, 1)
    stage = cycle(stage, result.wired, result.rule, cm, angle)
    assert.equal(stage, expectedStage)
  }
})
