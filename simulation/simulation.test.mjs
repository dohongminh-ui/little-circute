import test from 'node:test'
import assert from 'node:assert/strict'
import {FAULTS} from '../shared/contracts.mjs'
import {FIXTURES} from '../shared/fixtures.mjs'
import {sample,resolveOutputs,contactsForColumns,trace} from './index.mjs'

test('Missing signal returns PIN_MISMATCH and null (never 0); both matched pairs work',()=>{
  const nl=FIXTURES.nightLight
  const bad=sample({links:nl.disconnected.links,contacts:nl.contacts,outputPin:nl.outputPin,sensorModel:nl.sensorModel},'A0',85)
  assert.deepEqual(bad,{reading:null,fault:FAULTS.PIN_MISMATCH})

  // Match by moving wire to A0
  const fixWire=sample({links:nl.working.links,contacts:nl.contacts,outputPin:nl.outputPin,sensorModel:nl.sensorModel},'A0',85)
  assert.deepEqual(fixWire,{reading:281,fault:null})

  // Match by reading A1 in code
  const fixCode=sample({links:nl.disconnected.links,contacts:nl.contacts,outputPin:nl.outputPin,sensorModel:nl.sensorModel},'A1',85)
  assert.deepEqual(fixCode,{reading:281,fault:null})
})

test('Night Light fixture matches 281 at 85%, 854 at 11% and lights lamp on D9',()=>{
  const nl=FIXTURES.nightLight
  const circuit={links:nl.working.links,contacts:nl.contacts,outputId:nl.outputId,outputPin:nl.outputPin,sensorModel:nl.sensorModel}
  assert.deepEqual(sample(circuit,'A0',85),{reading:281,fault:null})
  assert.deepEqual(sample(circuit,'A0',11),{reading:854,fault:null})
  assert.deepEqual(resolveOutputs(circuit,{D9:true}),{lamp:{on:true}})
  assert.deepEqual(resolveOutputs(circuit,{D9:false}),{lamp:{on:false}})
})

test('Plant Alert fixture injects 200 at A2, lights warningLed on D6, ignores D9',()=>{
  const pa=FIXTURES.plantAlert
  const circuit={links:pa.working.links,contacts:pa.contacts,outputId:pa.outputId,outputPin:pa.outputPin,rawReading:200}
  assert.deepEqual(sample(circuit,'A2',500),{reading:200,fault:null})
  assert.deepEqual(resolveOutputs(circuit,{D6:true}),{warningLed:{on:true}})
  assert.deepEqual(resolveOutputs(circuit,{D9:true}),{warningLed:{on:false}})
})

test('Zero is preserved as a real sensor reading when connected',()=>{
  const pa=FIXTURES.plantAlert
  const circuit={links:pa.working.links,contacts:pa.contacts,outputId:pa.outputId,outputPin:pa.outputPin,sensorModel:pa.sensorModel}
  assert.deepEqual(sample(circuit,'A2',0),{reading:0,fault:null})
})

test('Dynamic breadboard column offsets allow moving component legs to alternate holes',()=>{
  const moved=contactsForColumns(FIXTURES.nightLight.contacts,{sensorCol:12,outputCol:22,returnCol:16})
  const links=[['5V','j12'],['GND2','j13'],['A0','j14'],['D9','a22'],['GND1','a16']]
  const res=trace(links,moved,'A0','D9')
  assert.equal(res.fault,null)
  assert.equal(res.sensor,true)
  assert.equal(res.lamp,true)
})
