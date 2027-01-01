import test from 'node:test'
import assert from 'node:assert/strict'
import { FIXTURES } from '../../shared/fixtures.mjs'
import { FAULTS, UNO_R3 } from '../../shared/contracts.mjs'
import { createRuntime } from '../index.mjs'
import * as bridge from '../adapters/components.mjs'

function active(fixture) {
  const { links, program } = fixture.working
  return { ...fixture, links, inputPin: program.inputPin }
}
const lamp = active(FIXTURES.nightLight)

test('a relocated but driven output reports the actual command pin without a false open circuit',()=>{
  const moved={...lamp,links:lamp.links.map(pair=>pair.map(pin=>pin==='D9'?'D6':pin))}
  for(const value of [false,true]) {
    const result=bridge.resolveComponents([moved],{timestamp:0,outputs:{D6:{mode:'digital',value}}})
    assert.deepEqual(result.devices.lamp,{on:value,assignedPin:'D9',commandPin:'D6'})
    assert.equal(result.fault,null)
  }
})
const soil = active(FIXTURES.plantAlert)
const bin = active(FIXTURES.smartBin)
const button = {
  ...soil, sensorKind: 'digital', inputPin: 'D2', outputPin: 'D3', outputId: 'buttonLed',
  links: [['D2','j9'], ['5V','j7'], ['GND2','j8'], ['D3','a26'], ['GND1','a18']]
}

test('one V2 snapshot samples independent circuits without overwriting valid zero or LOW', () => {
  const inputs = bridge.sampleComponents([lamp, { ...soil, board: UNO_R3 }, bin, button],
    { lamp: 11, warningLed: 0, servo: 10, buttonLed: false }, 1500)
  assert.deepEqual(inputs, {
    version: 2, timestamp: 1500, powered: true, fault: null,
    analog: { A0: {value: 854, fault: null}, A2: {value: 0, fault: null} },
    digital: { D2: {value: false, fault: null} },
    distanceCm: { 'D7:D8': {value: 10, fault: null} }
  })
  const missing = bridge.sampleComponents([lamp, soil], {warningLed: 300})
  assert.deepEqual(missing.analog.A0, {value: null, fault: FAULTS.PIN_MISMATCH})
  assert.equal(missing.analog.A2.value, 300)
})

test('a single sketch drives multiple outputs without guessing brightness or shaft position', () => {
  const circuits = [lamp, soil, bin]
  const r = createRuntime({board: UNO_R3})
  assert.equal(r.compile(`#include <Servo.h>
    Servo lid;
    void setup(){lid.attach(5);}
    void loop(){
      digitalWrite(9, analogRead(A0)>600);
      analogWrite(6, analogRead(A2)/4);
      lid.write(readCm(7,8)<20 ? 80 : 0);
      delay(20);
    }`).success, true)
  r.setInputs(bridge.sampleComponents(circuits, {lamp:11,warningLed:0,servo:10}))
  const frame = r.start()
  const first = bridge.resolveComponents(circuits, frame)
  assert.equal(first.timestamp, 0)
  assert.deepEqual(first.writes, {D9:true, D6:false})
  assert.deepEqual(first.devices, {lamp:{on:true}, warningLed:{on:false}, servo:{on:null}})
  assert.deepEqual(first.unsupported, [{pin:'D5',mode:'servo',value:80}])
  assert.deepEqual(first.outputs, frame.outputs)
  first.outputs.D5.value = 12
  assert.equal(frame.outputs.D5.value, 80)

  r.setInputs(bridge.sampleComponents(circuits, {lamp:85,warningLed:512,servo:50}, 20))
  const next = bridge.resolveComponents(circuits, r.tick(20))
  assert.equal(next.timestamp, 20)
  assert.deepEqual(next.writes, {D9:false})
  assert.deepEqual(next.devices, {lamp:{on:false}, warningLed:{on:null}, servo:{on:null}})
  assert.deepEqual(next.unsupported, [
    {pin:'D6',mode:'pwm',value:128}, {pin:'D5',mode:'servo',value:0}
  ])
})

test('both directions reject conflicting IDs, signal pins and relocated leads before routing', () => {
  const invalid = [
    [[], /circuit/i],
    [[lamp,{...soil,outputId:lamp.outputId}], /lamp/],
    [[lamp,{...soil,inputPin:'A0'}], /A0/],
    [[lamp,{...soil,outputPin:'D9'}], /D9/],
    [[lamp,{...soil,links:soil.disconnected.links}], /D9/],
    [[bin,{...button,outputPin:'D7'}], /D7/],
    [[{...bin,inputPin:'D7'}], /D7/],
    [[{...soil,inputPin:'A8'}], /A8/],
    [[{...lamp,outputPin:'A1'}], /A1/],
    [[{...lamp,board:'fake'}], /board/i],
    [[{...bin,contacts:{...bin.contacts,triggerPin:'D20'}}], /D20/]
  ]
  for (const [circuits, expected] of invalid) {
    assert.throws(() => bridge.sampleComponents(circuits, {}), expected)
    assert.throws(() => bridge.resolveComponents(circuits, {timestamp:0,outputs:{}}), expected)
  }
  assert.throws(() => bridge.resolveComponents([lamp], {timestamp:-1,outputs:{}}), /timestamp/i)
  assert.throws(() => bridge.resolveComponents([lamp], {timestamp:0,outputs:{D9:{mode:'pwm',value:256}}}), /D9/)
})

test('open output and missing trigger stay local while a supply short disables every device', () => {
  const open = {...lamp, links:lamp.links.filter(pair => !pair.includes('D9'))}
  const unplugged = {...bin, links:bin.links.filter(pair => !pair.includes('D7'))}
  const circuits = [open, soil, unplugged]
  const environments = {lamp:11, warningLed:0, servo:10}
  const snapshot = bridge.sampleComponents(circuits, environments, 100)
  assert.equal(snapshot.powered, true)
  assert.equal(snapshot.fault, FAULTS.OUTPUT_PATH_OPEN)
  assert.deepEqual(snapshot.distanceCm['D7:D8'], {value:null, fault:FAULTS.TRIGGER_DISCONNECTED})
  assert.equal(snapshot.analog.A0.value,854)
  const frame = {timestamp:100,outputs:{
    D9:{mode:'digital',value:true}, D6:{mode:'pwm',value:255}, D5:{mode:'servo',value:80}
  }}
  const local = bridge.resolveComponents(circuits,frame)
  assert.deepEqual(local.devices.lamp,{on:false,fault:FAULTS.OUTPUT_PATH_OPEN})
  assert.equal(local.devices.warningLed.on,true)
  assert.equal(local.devices.servo.on,null)

  const short = {...bin,links:[...bin.links,['GND1','5V']]}
  const off = bridge.sampleComponents([lamp,soil,short],environments,100)
  assert.equal(off.powered,false)
  assert.equal(off.fault,FAULTS.SUPPLY_SHORT)
  assert.deepEqual(off.analog.A0,{value:null,fault:FAULTS.SUPPLY_SHORT})
  const stale = bridge.resolveComponents([lamp,soil,short],frame)
  assert.deepEqual(stale.writes,{})
  assert.deepEqual(stale.outputs,frame.outputs)
  for (const device of Object.values(stale.devices)) {
    assert.deepEqual(device,{on:false,fault:FAULTS.SUPPLY_SHORT})
  }
})

test('command routing rejects a sketch that also drives a reserved sensor pin', () => {
  for (const pin of ['D2','D7','D8']) {
    assert.throws(() => bridge.resolveComponents([button, bin], {
      timestamp:0, outputs:{[pin]:{mode:'digital',value:false}}
    }), new RegExp(pin))
  }
  const unconnected = bridge.resolveComponents([button,bin], {
    timestamp:0, outputs:{D13:{mode:'digital',value:true}}
  })
  assert.deepEqual(unconnected.writes, {D13:true})
  assert.equal(unconnected.devices.buttonLed.on,false)
})
