import test from 'node:test'
import assert from 'node:assert/strict'
import { createRuntime } from '../index.mjs'

test('the lab can start paused and step over a delay without running the next statement', () => {
  const r = createRuntime({board:'uno-r3'})
  r.compile('int n;void setup(){n=1;delay(500);n=2;}void loop(){n++;}')
  assert.equal(r.start({paused:true}).status,'paused')
  r.step({advanceDelay:true})
  assert.equal(r.getVariables().n,0)
  r.step({advanceDelay:true})
  assert.equal(r.getVariables().n,1)
  const next = r.step({advanceDelay:true})
  assert.equal(next.timestamp,500)
  assert.equal(next.status,'paused')
  assert.equal(r.getVariables().n,1)
  r.step({advanceDelay:true})
  assert.equal(r.getVariables().n,2)
})
