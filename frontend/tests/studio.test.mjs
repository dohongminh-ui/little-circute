import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createBuildState} from '../assembly/build-engine.mjs'
test('lamp remembers trim and rejects bad saved values',()=>{
  assert.equal(createBuildState({trim:496}).trim,496)
  assert.equal(createBuildState({trim:999}).trim,undefined)
})
