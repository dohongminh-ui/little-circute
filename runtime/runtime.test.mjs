import test from 'node:test'
import assert from 'node:assert/strict'
import {FAULTS} from '../shared/contracts.mjs'
import {FIXTURES} from '../shared/fixtures.mjs'
import {validateProgram,runStep} from './index.mjs'

test('validateProgram checks pin capabilities, operator and 0..1023 threshold bounds',()=>{
  assert.equal(validateProgram({inputPin:'A0',outputPin:'D9',op:'>',threshold:600}).valid,true)
  assert.equal(validateProgram({inputPin:'A2',outputPin:'D6',op:'<',threshold:300}).valid,true)
  assert.equal(validateProgram({inputPin:'D8',outputPin:'D5',op:'<',threshold:20}).valid,true)

  const badPin=validateProgram({inputPin:'X9',outputPin:'D9',op:'>',threshold:600})
  assert.equal(badPin.valid,false)
  assert.equal(badPin.errors[0].field,'inputPin')

  const badThreshold=validateProgram({inputPin:'A0',outputPin:'D9',op:'>',threshold:1500})
  assert.equal(badThreshold.valid,false)
  assert.equal(badThreshold.errors[0].field,'threshold')
})

test('runStep evaluates Night Light, Plant Alert and Smart Bin without shared logic edits',()=>{
  const nl=FIXTURES.nightLight
  assert.equal(runStep(nl.working.program,{reading:854,fault:null}).writes.D9,true)
  assert.equal(runStep(nl.working.program,{reading:281,fault:null}).writes.D9,false)

  // Valid-but-wrong inverted rule still runs faithfully
  assert.equal(runStep(nl.wrongInput.program,{reading:281,fault:null}).writes.D9,true)

  const pa=FIXTURES.plantAlert
  assert.equal(runStep(pa.working.program,{reading:200,fault:null}).writes.D6,true)
  assert.equal(runStep(pa.working.program,{reading:300,fault:null}).writes.D6,false)
  assert.equal(runStep(pa.working.program,{reading:0,fault:null}).writes.D6,true)

  const sb=FIXTURES.smartBin
  assert.equal(runStep(sb.working.program,{reading:10,fault:null}).writes.D5,true)
  assert.equal(runStep(sb.working.program,{reading:20,fault:null}).writes.D5,false)
})

test('runStep propagates missing-input fault and keeps output LOW',()=>{
  const res=runStep({inputPin:'A0',outputPin:'D9',op:'>',threshold:600},{reading:null,fault:FAULTS.PIN_MISMATCH})
  assert.equal(res.writes.D9,false)
  assert.equal(res.fault,FAULTS.PIN_MISMATCH)
  assert.match(res.serial,/No signal/)
})
