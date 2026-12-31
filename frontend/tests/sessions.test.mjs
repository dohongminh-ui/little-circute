import test from 'node:test'
import assert from 'node:assert/strict'
import {createSessions} from '../controllers/sessions.mjs'

test('selecting the live attempt preserves it without taking a snapshot',()=>{
  const sessions=createSessions()
  assert.equal(sessions.active,false)
  assert.equal(sessions.enter('lamp','irl',assert.fail).kind,'start')
  assert.equal(sessions.active,true)
  assert.equal(sessions.enter('lamp','irl',assert.fail).kind,'current')
  assert.equal(sessions.started('lamp','repair'),false)
  assert.equal(sessions.lastMode('lamp'),'irl')
})

test('each project and mode resumes its own bench and undo history',()=>{
  const sessions=createSessions()
  const loose={history:['seat']},repair={history:['connect']},plant={history:[]}
  sessions.enter('lamp','irl',assert.fail)
  assert.equal(sessions.enter('lamp','repair',()=>loose).kind,'start')
  assert.equal(sessions.enter('plant','repair',()=>repair).kind,'start')
  assert.equal(sessions.lastMode('lamp'),'repair')
  assert.deepEqual(sessions.enter('lamp','irl',()=>plant),{kind:'resume',saved:loose})
  assert.equal(sessions.enter('lamp','repair',()=>loose).saved,repair)
  assert.equal(sessions.enter('plant','repair',()=>repair).saved,plant)
})
