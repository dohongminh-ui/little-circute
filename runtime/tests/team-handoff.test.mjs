import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

test('offline handoff restores the saved sketch, repairs the live input and resolves the lamp',()=>{
  const entry=fileURLToPath(new URL('../examples/team-handoff.mjs',import.meta.url))
  const output=execFileSync(process.execPath,[entry],{encoding:'utf8',timeout:10000})
  const {hint,readings,revision,earned}=JSON.parse(output)
  assert.equal(revision,1)
  assert.equal(earned,false)
  assert.deepEqual(hint,{projectId:'night-light',version:1,level:1,fault:'PIN_MISMATCH',inputPin:'A0',wirePin:'A1'})
  assert.equal(readings[0].on,false)
  assert.equal(readings.at(-1).on,true)
  assert.equal(readings.at(-1).timestamp,500)
  assert.equal(readings.every(row=>row.on===row.command),true)
})
