import test from 'node:test'
import assert from 'node:assert/strict'
import { createRuntime } from '../index.mjs'
import { UNO_R3, FAULTS } from '../../shared/contracts.mjs'

function boot(source, inputs, options = {}) {
  const r = createRuntime({ board: 'uno-r3', ...options })
  const result = r.compile(source)
  assert.ok(result.success, JSON.stringify(result.diagnostics))
  if (inputs) r.setInputs(inputs)
  r.start()
  return r
}

const blink = `
  void setup() { pinMode(13, OUTPUT); }
  void loop() {
    digitalWrite(13, HIGH); delay(1000);
    digitalWrite(13, LOW); delay(1000);
  }`

test('Blink holds its output through delays and switches at exact deadlines', () => {
  const r = boot(blink)
  for (const [timestamp, high] of [[0,true], [500,true], [1000,false], [1500,false], [2000,true]]) {
    const state = r.tick(timestamp - r.getTime())
    assert.equal(state.timestamp, timestamp)
    assert.deepEqual(state.outputs.D13, { mode: 'digital', value: high })
    assert.equal(state.status, 'waiting')
  }
  const big = boot(blink, null, { board: UNO_R3 })
  assert.deepEqual(big.tick(3500).transitions.map(t => [t.timestamp, t.pin, t.value]),
    [[1000,'D13',false], [2000,'D13',true], [3000,'D13',false]])
  assert.throws(() => createRuntime({ board: 'unknown' }), RangeError)
})

test('millis uses unsigned rollover and exact time even across a large tick', () => {
  const r = boot('unsigned long t; void setup(){delay(4294967295UL);} void loop(){t=millis();delay(1);}')
  assert.equal(r.tick(4294967295).timestamp, 4294967295)
  assert.equal(r.getVariables().t, 4294967295)
  r.tick(1)
  assert.equal(r.getVariables().t, 0)
  assert.equal(r.getTime(), 4294967296)
  assert.throws(() => r.tick(-1), RangeError)
  assert.throws(() => r.tick(Infinity), RangeError)
  assert.throws(() => r.tick(0.5), RangeError)
})

test('no-delay loops and busy polling make deterministic progress without unbounded ticks', () => {
  const src = 'int n; void setup(){} void loop(){ n++; digitalWrite(9,n%2); }'
  const a = boot(src)
  const b = boot(src)
  assert.equal(a.getVariables().n, 1)
  a.tick(10)
  for (let i=0;i<10;i++) b.tick(1)
  assert.equal(a.getVariables().n, 11)
  assert.deepEqual(a.getVariables(), b.getVariables())
  const spin = boot('int n; void setup(){} void loop(){while(millis()<3){} n++; delay(100);}')
  assert.equal(spin.getVariables().n, 0)
  spin.tick(4)
  assert.equal(spin.getVariables().n, 1)
  const tiny = boot(src, null, { operationsPerSlice: 8 })
  let state = tiny.tick(10)
  assert.equal(state.reason, 'budget')
  for(let i=0;i<200 && state.reason==='budget';i++) {
    assert.ok(state.operations <= 8)
    state = tiny.tick(0)
  }
  assert.equal(state.timestamp, 10)
  assert.equal(tiny.getVariables().n, 11)
})

test('Plant Alert waits on missing data, preserves zero and resumes without repeating reads', () => {
  const plant = boot(`int reads; int soil;
    void setup() {pinMode(6, OUTPUT);}
    void loop(){ soil=analogRead(2 + reads++ * 0); digitalWrite(6, soil < 300); delay(100); }`,
    { analog:{ A2:{ value:0 } } })
  assert.equal(plant.getPinStates().D6.value, true)
  const missing = { timestamp:100, analog:{A2:{ value:null, fault:FAULTS.SENSOR_POWER_MISSING }} }
  plant.setInputs(missing)
  const wait = plant.tick(200)
  assert.equal(wait.fault, FAULTS.SENSOR_POWER_MISSING)
  assert.equal(wait.reason, 'input')
  assert.equal(wait.outputs.D6.value, true)
  const sample = { timestamp:250, analog:{ A2:{ value:300 } } }
  plant.setInputs(sample)
  sample.analog.A2.value = 0
  const recovered = plant.tick(100)
  assert.equal(recovered.fault, null)
  assert.equal(recovered.transitions[0].timestamp, 250)
  assert.equal(recovered.outputs.D6.value, false)
  assert.equal(plant.getVariables().reads, 2)
  assert.equal(plant.setInputs(missing), false)
})

test('queued snapshots are consumed at the right deadline in timestamp order', () => {
  const src = 'int light; void setup(){} void loop(){light=analogRead(A0);digitalWrite(9,light>600);delay(10);}'
  const r = boot(src)
  assert.equal(r.getExecutionState().fault, FAULTS.PIN_MISMATCH)
  r.setInputs({timestamp:30, analog:{A0:{value:600}}})
  r.setInputs({timestamp:10, analog:{A0:{value:601}}})
  assert.deepEqual(r.tick(40).transitions.map(t => [t.timestamp,t.value]), [[10,true],[30,false]])
  assert.equal(r.getVariables().light,600)
})

test('digital LOW, pull-ups, PWM zero and commanded pin modes stay distinct', () => {
  const r = boot(`void setup(){pinMode(2,INPUT_PULLUP);pinMode(3,OUTPUT);}
    void loop(){
      bool pressed=digitalRead(2)==LOW;
      analogWrite(3,pressed ? 180 : 0);
      digitalWrite(9,pressed); delay(20);
    }`)
  const before = r.getExecutionState()
  assert.equal(before.modes.D2,'INPUT_PULLUP')
  assert.deepEqual(before.outputs.D3,{mode:'pwm',value:0})
  r.setInputs({digital:{D2:{value:false}}})
  const state = r.tick(20)
  assert.equal(state.outputs.D3.value,180)
  assert.equal(state.outputs.D9.value,true)
  state.outputs.D3.value=0
  assert.equal(r.getPinStates().D3.value,180)
  r.setInputs({digital:{D2:{value:null,fault:'WIRE_OPEN'}}})
  assert.equal(r.tick(20).fault,'WIRE_OPEN')
  const normal=boot('void setup(){pinMode(2,INPUT);}void loop(){digitalWrite(6,digitalRead(2));}')
  assert.equal(normal.getExecutionState().fault,FAULTS.PIN_MISMATCH)
  normal.setInputs({digital:{D2:{value:1}}})
  assert.equal(normal.tick(0).outputs.D6.value,true)
})

test('Smart Bin reads centimetres from a trigger/echo pair and preserves servo angles', () => {
  const r = boot(`#include <Servo.h>
    Servo lid; Servo arm;
    void setup(){lid.attach(5);arm.attach(6);arm.write(37);}
    void loop(){int cm=readCm(7,8);lid.write(cm<20?80:0);delay(50);}`,
    {digital:{D8:{value:true}}})
  assert.equal(r.getExecutionState().fault,FAULTS.PIN_MISMATCH)
  assert.deepEqual(r.getPinStates().D6,{mode:'servo',value:37})
  r.setInputs({distanceCm:{'D7:D8':{value:10}}})
  assert.deepEqual(r.tick(0).outputs.D5,{mode:'servo',value:80})
  r.setInputs({distanceCm:{'D7:D8':{value:20}}})
  assert.equal(r.tick(50).outputs.D5.value,0)
  r.setInputs({distanceCm:{'D7:D8':{value:null,fault:FAULTS.TRIGGER_DISCONNECTED}}})
  assert.equal(r.tick(50).fault,FAULTS.TRIGGER_DISCONNECTED)
})

test('Serial buffers partial prints, formats values and timestamps completed lines', () => {
  const r = boot(String.raw`void setup(){Serial.begin(9600);Serial.print("Light: ");}
    void loop(){Serial.println(analogRead(A0));Serial.print('X');Serial.print(255,16);
      Serial.println(2.5,1);delay(100);}`)
  assert.equal(r.getExecutionState().serialPartial,'Light: ')
  r.setInputs({analog:{A0:{value:0}}})
  assert.deepEqual(r.tick(0).serial,[{timestamp:0,text:'Light: 0'},{timestamp:0,text:'XFF2.5'}])
  r.tick(100)
  assert.equal(r.getSerialOutput()[2].timestamp,100)
  assert.equal(r.getExecutionState().baud,9600)
  const lines = r.getSerialOutput()
  lines[0].text='bad'
  assert.equal(r.getSerialOutput()[0].text,'Light: 0')
})

test('Serial caps line length and retained history, including embedded newlines', () => {
  const r = boot(String.raw`void setup(){Serial.begin(115200);Serial.println("abcd\nb");}
    void loop(){Serial.println();delay(100);}`, null, {maxSerialLines:2,maxLineLength:3})
  assert.deepEqual(r.getSerialOutput().map(row=>row.text),['b',''])
  const capped = boot('void setup(){Serial.print("abcdef");}void loop(){delay(100);}',null,{maxLineLength:3})
  assert.equal(capped.getExecutionState().serialPartial,'abc')
})

test('pause and project visibility preserve delays and explicit pause', () => {
  const r = boot(blink)
  r.tick(400)
  r.pause()
  r.setActive(false)
  r.tick(5000)
  r.setActive(true)
  assert.equal(r.tick(5000).status, 'paused')
  r.resume()
  assert.equal(r.tick(599).outputs.D13.value, true)
  assert.equal(r.tick(1).outputs.D13.value, false)
  r.stop()
  assert.equal(r.tick(100).status, 'stopped')
  assert.equal(r.reset().timestamp, 0)
  assert.deepEqual(r.getPinStates(), {})
  assert.equal(r.start().outputs.D13.value, true)
})

test('power loss disables commands and restoration reboots with the same environment', () => {
  const r = boot(`void setup(){Serial.println(millis()); analogWrite(9,analogRead(A0));}
    void loop(){delay(100);}`, { analog:{A0:{value:100}} })
  r.setInputs({timestamp:5, powered:false, fault:FAULTS.SUPPLY_SHORT})
  r.setInputs({timestamp:20, powered:true, fault:'OUTPUT_PATH_OPEN', analog:{A0:{value:200}}})
  assert.deepEqual(r.tick(10).outputs, {})
  assert.equal(r.getExecutionState().fault, FAULTS.SUPPLY_SHORT)
  const state = r.tick(11)
  assert.equal(state.outputs.D9.value, 200)
  assert.equal(state.fault, 'OUTPUT_PATH_OPEN')
  assert.equal(state.wake, 120)
  assert.deepEqual(r.getSerialOutput().map(line=>line.text), ['0','--- restart ---','0'])
  assert.equal(r.compile('broken').success, false)
  assert.equal(r.tick(1).timestamp, 22)
  r.compile('void setup(){Serial.println(analogRead(A0));} void loop(){}')
  assert.equal(r.start().timestamp, 0)
  assert.equal(r.getSerialOutput().at(-1).text,'200')
})

test('scheduled steps retry input while paused and stop at the next loop boundary', () => {
  const r = boot('int x; void setup(){x=analogRead(A0);}void loop(){x++;}')
  r.pause()
  r.setInputs({analog:{A0:{value:12}}})
  assert.equal(r.step().status, 'paused')
  assert.equal(r.getVariables().x, 12)
  assert.ok(r.getCurrentLocation().line)
  assert.equal(r.stepLoop().cycles, 1)
  assert.equal(r.getVariables().x, 13)
  assert.equal(r.getCapabilities().board, 'uno-r3')
  r.resume()
  assert.equal(r.tick(1).cycles, 2)
})

test('a setup delay does not give an untimed loop two turns at its first timestamp', () => {
  const r = boot('int n; void setup(){delay(10);} void loop(){n++;}')
  assert.equal(r.tick(10).cycles, 1)
})

test('upload retains current power and debugger steps can cross loop boundaries', () => {
  const r = createRuntime({board:'uno-r3'})
  r.setInputs({powered:false})
  r.compile('int n; void setup(){digitalWrite(9,1);} void loop(){n++;}')
  assert.equal(r.start().powered, false)
  assert.deepEqual(r.getPinStates(), {})
  r.setInputs({powered:true})
  r.tick(0)
  assert.equal(r.stepLoop().cycles, 2)
  assert.equal(r.stepLoop().timestamp, 2)
  assert.equal(r.getVariables().n, 3)
})

test('queue capacity is checked before copying and existing timestamps can be replaced', () => {
  const r = boot(blink)
  for (let timestamp=1; timestamp<=1024; timestamp++) assert.ok(r.setInputs({timestamp}))
  assert.equal(r.setInputs({timestamp:1025, get analog(){throw Error('should not copy')}}),false)
  assert.ok(r.setInputs({timestamp:1,powered:false}))
  assert.equal(r.tick(1).powered,false)
})

test('serial floods yield, polling warns, and invalid baud rates have diagnostics', () => {
  const flood = boot('void setup(){while(true){Serial.print(' +
    JSON.stringify('\n'.repeat(12000)) + ');}}void loop(){}')
  const slice = flood.tick(100)
  assert.equal(slice.reason, 'budget')
  assert.equal(slice.serial.length, 1000)
  assert.ok(slice.timestamp < 2)
  assert.equal(flood.stop().status,'stopped')
  const spin = boot('void setup(){while(true){millis();}}void loop(){}',null,{operationsPerSlice:100})
  for(let i=0;i<10;i++) spin.tick(10)
  assert.equal(spin.getExecutionState().warning.code,'W_LONG_SLICE_RUN')
  const failed = spin.compile('void setup(){Serial.begin(-1);}void loop(){}')
  assert.equal(failed.diagnostics[0].code,'E_BAUD')
  const dynamic = boot('int b=0;void setup(){Serial.begin(b);}void loop(){}')
  assert.equal(dynamic.getExecutionState().diagnostic.code,'E_BAUD')
})

test('a tick crossing a power cycle records both release and reboot', () => {
  const r = boot(blink)
  r.setInputs({timestamp:5,powered:false})
  r.setInputs({timestamp:8,powered:true})
  assert.deepEqual(r.tick(10).transitions.map(t=>[t.timestamp,t.mode,t.value]),
    [[5,'released',null],[8,'digital',true]])
})

test('switching a driven pin to input releases its command', () => {
  const r = boot('void setup(){digitalWrite(9,1);delay(5);pinMode(9,INPUT);}void loop(){}')
  assert.deepEqual(r.tick(5).transitions, [{timestamp:5,pin:'D9',mode:'released',value:null}])
})

test('Night Light replays the same transitions across independent budgets and uploads', () => {
  const source = 'void setup(){} void loop(){digitalWrite(9,analogRead(A1)>600);delay(10);}'
  for (const operationsPerSlice of [1, 7, 10000]) {
    const r = createRuntime({board:'uno-r3',operationsPerSlice})
    for (let pass = 0; pass < 3; pass++) {
      assert.ok(r.compile(source).success)
      for (const [i,value] of [281,511,600,601,853,854,281].entries()) {
        r.setInputs({timestamp:i*10,analog:{A1:{value}}})
      }
      const trace = r.start().transitions
      let state = r.tick(60)
      for (let i=0; i<500; i++) {
        trace.push(...state.transitions)
        if (state.reason !== 'budget') break
        state = r.runSlice()
      }
      assert.equal(state.timestamp,60)
      assert.deepEqual(trace.map(t=>[t.timestamp,t.value]),[[0,false],[30,true],[60,false]])
    }
  }
})
