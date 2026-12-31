import test from 'node:test'
import assert from 'node:assert/strict'
import { FIXTURES } from '../../shared/fixtures.mjs'
import { FAULTS, UNO_R3 } from '../../shared/contracts.mjs'
import * as adapter from '../adapters/simulation.mjs'
import { lampSketch, plantSketch, binSketch } from '../examples/projects.mjs'

const { nightLight, plantAlert, smartBin } = FIXTURES
const circuit = (fixture, wiring = fixture.working) => ({ ...fixture, links: wiring.links })

test('sample the wired input independently of the sketch and preserve zero', () => {
  const lamp = circuit(nightLight, nightLight.disconnected)
  const input = adapter.sampleCircuit(lamp, 11, 50)
  assert.equal(input.version, 2)
  assert.equal(input.timestamp, 50)
  assert.equal(input.powered, true)
  assert.deepEqual(input.analog.A0, {value:null, fault:FAULTS.PIN_MISMATCH})
  assert.deepEqual(input.analog.A1, {value:854, fault:null})
  assert.equal(lamp.board, 'uno-r3')
  const soil = adapter.sampleCircuit({...circuit(plantAlert), board:UNO_R3}, 0)
  assert.deepEqual(soil.analog.A2, {value:0, fault:null})
  assert.throws(() => adapter.sampleCircuit({...lamp, board:'unknown'}, 11), /board/)
})

test('short, sensor supply, trigger and open path have distinct effects', () => {
  const bin = circuit(smartBin)
  const without = pin => ({ ...bin, links:bin.links.filter(pair => !pair.includes(pin)) })
  const snapshot = adapter.sampleCircuit(bin, 10)
  assert.deepEqual(snapshot.distanceCm['D7:D8'], {value:10, fault:null})
  assert.equal(snapshot.digital.D8, undefined)
  for (const [pin, fault] of [['D7',FAULTS.TRIGGER_DISCONNECTED],['5V',FAULTS.SENSOR_POWER_MISSING]]) {
    const input = adapter.sampleCircuit(without(pin), 10)
    assert.equal(input.powered, true)
    assert.deepEqual(input.distanceCm['D7:D8'], {value:null,fault})
  }
  const open = adapter.sampleCircuit(without('D5'), 20)
  assert.equal(open.fault, FAULTS.OUTPUT_PATH_OPEN)
  assert.equal(open.distanceCm['D7:D8'].value,20)
  const short = adapter.sampleCircuit({...bin,links:[...bin.links,['GND1','5V']]}, 10)
  assert.equal(short.powered,false)
  assert.equal(short.fault,FAULTS.SUPPLY_SHORT)
})

test('boolean resolver receives only valid digital commands and PWM endpoints', () => {
  const plant = circuit(plantAlert)
  for (const [mode,value,on] of [['digital',false,false],['digital',true,true],['pwm',0,false],['pwm',255,true]]) {
    const result = adapter.resolveCircuit(plant,{D6:{mode,value}})
    assert.deepEqual(result.writes,{D6:on})
    assert.deepEqual(result.devices.warningLed,{on})
  }
  for (const [fixture,pin,mode,value] of [[plantAlert,'D6','pwm',127],[smartBin,'D5','servo',80]]) {
    const result = adapter.resolveCircuit(circuit(fixture),{[pin]:{mode,value}})
    assert.deepEqual(result.writes,{})
    assert.deepEqual(result.unsupported,[{pin,mode,value}])
    assert.equal(result.devices[fixture.outputId].on,null)
  }
  assert.throws(() => adapter.resolveCircuit(plant,{D99:{mode:'digital',value:true}}), /D99/)
  assert.throws(() => adapter.resolveCircuit(plant,{D6:{mode:'digital',value:1}}), /D6/)
})

test('replay samples before wake, retaining skipped transitions and exact deadlines', () => {
  const frames = [...adapter.runScenario({
    circuit:circuit(nightLight),
    source:'void setup(){} void loop(){digitalWrite(9,analogRead(A0)>600);delay(10);digitalWrite(9,LOW);delay(10);}',
    samples:[{timestamp:0,environment:11},{timestamp:40,environment:85}]
  })]
  assert.deepEqual(frames.flatMap(f=>f.transitions.map(t=>[t.timestamp,t.value])),
    [[0,true],[10,false],[20,true],[30,false]])
  assert.deepEqual(frames.map(f=>f.devices.lamp.on),[true,false])
  assert.equal(frames[1].input.analog.A0.value,281)
  assert.equal(frames[1].timestamp,40)
})

test('a live repair uses the new circuit only at its timestamp, including across tiny slices', () => {
  const samples = [
    {timestamp:0,environment:11,links:nightLight.disconnected.links},
    {timestamp:5,environment:11,links:nightLight.working.links},
    {timestamp:15,environment:85,links:[...nightLight.working.links,['5V','GND1']]},
    {timestamp:25,environment:11,links:nightLight.working.links}
  ]
  const frames = [...adapter.runScenario({circuit:circuit(nightLight),samples,
    source:'void setup(){} void loop(){digitalWrite(9,analogRead(A0)>600);delay(2);}',
    operationsPerSlice:3})]
  assert.deepEqual(frames.filter(f=>f.reason!=='budget').map(f=>[f.timestamp,f.fault,f.devices.lamp.on]),
    [[0,FAULTS.PIN_MISMATCH,false],[5,null,true],[15,FAULTS.SUPPLY_SHORT,false],[25,null,true]])
  assert.ok(frames.every(f=>f.input.timestamp<=f.timestamp && f.operations<=3))
  assert.deepEqual(frames.flatMap(f=>f.transitions.map(t=>[t.timestamp,t.value])),
    [[5,true],[15,null],[25,true]])
})

test('scenario timelines start at zero and reject duplicates, fractions and missing rows', () => {
  for (const times of [[],[1],[0,0],[0,2,1],[0,0.5],[0,undefined]]) {
    const samples = times.map(timestamp=>({timestamp,environment:11}))
    assert.throws(()=>[...adapter.runScenario({circuit:circuit(nightLight),samples,
      source:'void setup(){} void loop(){}'})], /timestamp/)
  }
})

test('invalid readings cannot look like valid V2 samples and digital LOW stays false', () => {
  const plant = circuit(plantAlert)
  for (const value of [1024,-1,1.5,NaN,null,'0']) {
    assert.deepEqual(adapter.sampleCircuit(plant,value).analog.A2,{value:null,fault:FAULTS.PIN_MISMATCH})
  }
  const button = {...plant, sensorKind:'digital', links:[['D2','j9'],...plant.links.slice(1)]}
  assert.deepEqual(adapter.sampleCircuit(button,false).digital.D2,{value:false,fault:null})
  assert.equal(adapter.sampleCircuit(button,12).digital.D2.fault,FAULTS.PIN_MISMATCH)
  assert.throws(()=>adapter.sampleCircuit(plant,0,-1), /timestamp/)
})

test('Night Light threshold, reversed rule and both repair paths execute real sketches', () => {
  const samples = [281,511,600,601,853,854].map((environment,i)=>({timestamp:i*100,environment}))
  function trial(wiring,source) {
    const fixture = {...circuit(nightLight,wiring),sensorModel:adc=>adc}
    return [...adapter.runScenario({circuit:fixture,source,samples})]
  }
  const expected = [false,false,false,true,true,true]
  const lit = frames => frames.map(f=>f.devices.lamp.on)
  assert.deepEqual(lit(trial(nightLight.working,lampSketch)), expected)
  assert.deepEqual(lit(trial(nightLight.disconnected,lampSketch.replace('A0','A1'))),expected)
  assert.deepEqual(lit(trial(nightLight.working,lampSketch.replace('>','<'))),
    [true,true,false,false,false,false])
  assert.ok(trial(nightLight.disconnected,lampSketch).every(f=>f.fault===FAULTS.PIN_MISMATCH))
})

test('Plant Alert keeps D6 commanded while a misplaced D9 lead leaves the LED off', () => {
  const samples = [0,200,300,500].map((environment,i)=>({timestamp:i*100,environment}))
  for (const wiring of [plantAlert.working,plantAlert.disconnected]) {
    const frames = [...adapter.runScenario({circuit:circuit(plantAlert,wiring),source:plantSketch,samples})]
    assert.deepEqual(frames.map(f=>f.writes),[{D6:true},{D6:true},{D6:false},{D6:false}])
    assert.deepEqual(frames.map(f=>f.devices.warningLed.on),
      wiring===plantAlert.working ? [true,true,false,false] : [false,false,false,false])
  }
})

test('Smart Bin distinguishes an inverted comparison, misplaced lead and trigger loss', () => {
  const bin = circuit(smartBin)
  const wrongLead = bin.links.map(pair=>pair.map(pin=>pin==='D5'?'D4':pin))
  const noTrigger = bin.links.filter(pair=>!pair.includes('D7'))
  const samples = [
    {timestamp:0,environment:10,links:wrongLead},
    {timestamp:100,environment:10,links:bin.links},
    {timestamp:200,environment:20},
    {timestamp:300,environment:10,links:noTrigger},
    {timestamp:400,environment:10,links:bin.links},
    {timestamp:500,environment:50}
  ]
  const trial = source => [...adapter.runScenario({circuit:bin,source,samples})]
  const frames = trial(binSketch)
  assert.deepEqual(frames.map(f=>f.outputs.D5.value),[80,80,0,0,80,0])
  assert.deepEqual(frames.map(f=>f.devices.servo.on),[false,null,null,null,null,null])
  assert.equal(frames[3].fault,FAULTS.TRIGGER_DISCONNECTED)
  assert.deepEqual(trial(binSketch.replace('< 20','> 20')).map(f=>f.outputs.D5.value),[0,0,0,0,0,80])
})

test('compile and execution errors stop replay and expose source diagnostics', () => {
  const samples = [{timestamp:0,environment:0},{timestamp:100,environment:200}]
  for (const source of ['broken','void setup(){int x=1/analogRead(A2);}void loop(){}']) {
    const frames = [...adapter.runScenario({circuit:circuit(plantAlert),source,samples})]
    assert.equal(frames.length,1)
    assert.equal(frames[0].status,'error')
    assert.equal(frames[0].diagnostics[0].line,1)
  }
})

test('digital fixtures leave unrelated pull-ups floating while explicit faults still suspend', () => {
  const button = {...circuit(plantAlert), sensorKind:'digital', inputPin:'D2',
    links:[['D2','j9'],...plantAlert.working.links.slice(1)]}
  const samples = [{timestamp:0,environment:false},
    {timestamp:100,environment:true,links:button.links.slice(1)}]
  const source = 'void setup(){pinMode(3,INPUT_PULLUP);pinMode(2,INPUT_PULLUP);}' +
    'void loop(){digitalWrite(6,digitalRead(3)&&!digitalRead(2));delay(100);}'
  const frames = [...adapter.runScenario({circuit:button,source,samples})]
  assert.equal(frames[0].devices.warningLed.on,true)
  assert.equal(frames[1].fault,FAULTS.PIN_MISMATCH)
  assert.equal(frames[1].request.args[0],2)
})

test('invalid trigger pins and absent brightness cannot become usable readings', () => {
  const bin = circuit(smartBin)
  for (const triggerPin of ['D99',undefined,'A0']) {
    assert.throws(()=>adapter.sampleCircuit({...bin,contacts:{...bin.contacts,triggerPin}},10),/trigger/)
  }
  for (const environment of [null,undefined,false,'0']) {
    const frame = [...adapter.runScenario({circuit:circuit(nightLight),source:lampSketch,
      samples:[{timestamp:0,environment}]})][0]
    assert.equal(frame.fault,FAULTS.PIN_MISMATCH)
    assert.deepEqual(frame.outputs,{})
  }
})

test('unsupported pulse reports survive between samples and do not repeat across slices', () => {
  const source = 'void setup(){delay(2);analogWrite(6,127);delay(5);analogWrite(6,0);}void loop(){}'
  for (const operationsPerSlice of [1,10000]) {
    const frames = [...adapter.runScenario({circuit:circuit(plantAlert),source,operationsPerSlice,
      samples:[{timestamp:0,environment:0},{timestamp:10,environment:0}]})]
    assert.deepEqual(frames.flatMap(f=>f.unsupported),
      [{timestamp:2,pin:'D6',mode:'pwm',value:127}])
    assert.equal(frames.at(-1).devices.warningLed.on,false)
  }
})
