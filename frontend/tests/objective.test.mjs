import test from 'node:test'
import assert from 'node:assert/strict'
import {benchObjective} from '../controllers/objective.mjs'
const normal={checks:[true,false,false],tasks:['Input','Logic','Test'],mode:'repair'}
test('a short outranks a stale pass and a loose part',()=>{
  assert.equal(benchObjective({...normal,short:true,loose:true,tested:true}).title,'Clear the short')
})
test('physical work comes before software, regardless of mode',()=>{
  assert.equal(benchObjective({...normal,loose:true}).title,'Seat the parts')
  assert.equal(benchObjective({...normal,outputOpen:true}).title,'Trace the output')
  assert.equal(benchObjective(normal).title,'Logic')
})
test('a single matching reading is not a completed field test',()=>{
  assert.equal(benchObjective({...normal,checks:[true,true,false]}).title,'Test')
  assert.equal(benchObjective({...normal,tested:true}).title,'Ready for assembly')
})
