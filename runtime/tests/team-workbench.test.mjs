import test from 'node:test'
import assert from 'node:assert/strict'
import { Worker } from 'node:worker_threads'
import { lessons } from '../../projects/lessons.mjs'
import { createChannel, signalSpec } from '../../frontend/controllers/live-signal.mjs'
import { previewWrite } from '../../frontend/gameplay.mjs'
import { FAULTS } from '../../shared/contracts.mjs'
import { lampSketch, plantSketch, binSketch } from '../examples/projects.mjs'
import { createWorkbench } from '../adapters/workbench.mjs'

const [lamp,plant,bin] = lessons

test('a sketch can drive the actual lead on a different output from the lesson',async t=>{
  const bench=createWorkbench({project:plant})
  t.after(()=>bench.close())
  const {frame}=await bench.upload('void setup(){digitalWrite(9,HIGH);}void loop(){}',{links:wires(plant),reading:0})
  assert.equal(frame.device.on,true)
  assert.equal(frame.device.commandPin,'D9')
  assert.equal(frame.device.assignedPin,'D6')
  assert.equal(frame.fault,null)
})
const wires = project => project.kit.leads.map(([, , a, b]) => [a,b])

test('the live bridge takes over only on successful upload and uses the same filtered signal as V1', async t => {
  const bench = createWorkbench({ project:lamp })
  t.after(() => bench.close())
  const links = wires(lamp)
  const channel = createChannel(signalSpec(lamp))
  channel.reset(lamp.reading(lamp.initial))
  channel.setTarget(lamp.reading(lamp.demo))
  const sample = {links,reading:channel.sample(10)}
  const rule = {pin:'A1',op:'>',limit:600}
  assert.equal(bench.ownsOutput,false)
  const rejected = await bench.upload('broken',sample)
  assert.equal(rejected.success,false)
  assert.equal(bench.ownsOutput,false)
  assert.equal(rejected.diagnostics[0].line,1)
  const upload = await bench.upload(lampSketch.replace('A0','A1'),sample)
  assert.equal(upload.success,true)
  assert.equal(bench.ownsOutput,true)
  assert.deepEqual(upload.frame.writes,previewWrite(rule,sample.reading,lamp.output))
  assert.equal(upload.frame.device.on,false)
  assert.equal(upload.frame.input.analog.A1.value,sample.reading)
  const settled = {links,reading:channel.sample(1000)}
  assert.equal((await bench.upload('still broken',settled)).success,false)
  const changed = await bench.advance(100,settled)
  assert.equal(changed.device.on,true)
  assert.equal(changed.timestamp,100)
  assert.deepEqual(changed.transitions,[{timestamp:100,pin:'D9',mode:'digital',value:true}])
})

test('Plant Alert observes zero, component removal, wiring repair and supply loss', async t => {
  const bench = createWorkbench({project:plant})
  t.after(() => bench.close())
  const sample = {links:wires(plant),reading:0}
  const {frame} = await bench.upload(plantSketch,sample)
  assert.equal(frame.outputs.D6.value,true)
  assert.equal(frame.device.on,false)
  assert.equal(frame.fault,FAULTS.OUTPUT_PATH_OPEN)
  sample.links[3][0] = 'D6'
  const repaired = await bench.advance(0,sample)
  assert.equal(repaired.device.on,true)
  const missing = await bench.advance(100,{...sample,sensorMissing:true})
  assert.equal(missing.fault,FAULTS.SENSOR_POWER_MISSING)
  assert.equal(missing.outputs.D6.value,true)
  const removed = await bench.advance(0,{...sample,outputMissing:true})
  assert.equal(removed.fault,FAULTS.OUTPUT_PATH_OPEN)
  assert.equal(removed.device.on,false)
  const short = await bench.advance(100,{...sample,links:[...sample.links,['5V','GND1']]})
  assert.equal(short.fault,FAULTS.SUPPLY_SHORT)
  assert.deepEqual(short.outputs,{})
  const reboot = await bench.advance(1,sample)
  assert.equal(reboot.device.on,true)
  assert.equal(reboot.fault,null)
})

test('budget yields never expose future wiring and a delay switches on the deadline', async t => {
  const bench = createWorkbench({project:plant,operationsPerSlice:3})
  t.after(() => bench.close())
  const sample = {links:wires(plant),reading:0}
  sample.links[3][0]='D6'
  let {frame} = await bench.upload(plantSketch,sample)
  assert.equal(frame.reason,'budget')
  await assert.rejects(bench.advance(100,sample),/drain/)
  while (frame.reason==='budget') frame=await bench.drain()
  assert.equal(frame.device.on,true)
  assert.equal((await bench.advance(0.75,sample)).timestamp,0)
  sample.links[3][0]='D9'
  sample.reading=300
  const pending = bench.advance(199.25,sample)
  sample.links[3][0]='D6'
  frame=await pending
  const transitions=[]
  for (let i=0; i<100; i++) {
    assert.ok(frame.operations<=3)
    assert.ok(frame.input.timestamp<=frame.timestamp)
    assert.equal(frame.device.on,frame.timestamp<200)
    transitions.push(...frame.transitions)
    if (frame.reason!=='budget') break
    frame=await bench.drain()
  }
  assert.equal(frame.timestamp,200)
  assert.deepEqual(transitions,[{timestamp:200,pin:'D6',mode:'digital',value:false}])
  assert.equal(frame.fault,FAULTS.OUTPUT_PATH_OPEN)
  await assert.rejects(bench.advance(-0.1,sample),RangeError)
})

test('one writer, one call at a time, with explicit suspension and release', async () => {
  const bench = createWorkbench({project:bin})
  const sample = {links:wires(bin),reading:10}
  sample.links[3][0]='D5'
  await assert.rejects(bench.advance(100,sample),/upload/)
  const upload = bench.upload(binSketch,sample)
  await assert.rejects(bench.advance(100,sample),/busy/)
  const {frame} = await upload
  assert.equal(frame.device.on,null)
  assert.equal(frame.outputs.D5.value,80)
  assert.deepEqual(frame.writes,{})
  await bench.pause()
  await bench.setActive(false)
  assert.equal(await bench.advance(200,sample),null)
  await bench.setActive(true)
  assert.equal(await bench.advance(200,sample),null)
  await bench.resume()
  const closed = await bench.advance(100,{...sample,reading:50})
  assert.equal(closed.timestamp,100)
  assert.equal(closed.outputs.D5.value,0)
  await bench.stop()
  assert.equal(bench.ownsOutput,false)
  await bench.upload(binSketch,sample)
  assert.equal((await bench.reset()).timestamp,0)
  assert.equal(bench.ownsOutput,false)
  await bench.upload(binSketch,sample)
  bench.close()
  assert.equal(bench.ownsOutput,false)
  await assert.rejects(bench.advance(100,sample),/closed/)
})

test('runtime errors preserve the active writer, source location, and serial history until repair', async t => {
  const bench=createWorkbench({project:plant})
  t.after(() => bench.close())
  const sample={links:wires(plant),reading:0}
  const {frame}=await bench.upload(`void setup(){Serial.println(42);}
void loop(){int x=1/analogRead(A2);}`,sample)
  assert.equal(frame.status,'error')
  assert.equal(frame.diagnostic.line,2)
  assert.deepEqual(frame.serial,[{timestamp:0,text:'42'}])
  assert.equal(bench.ownsOutput,true)
  assert.equal(await bench.advance(100,sample),null)
  assert.equal((await bench.upload(plantSketch,sample)).frame.outputs.D6.value,true)
})

test('a source upload can read a rewired input even when the old comparison draft points elsewhere', async t => {
  const bench=createWorkbench({project:lamp})
  t.after(() => bench.close())
  const links=wires(lamp)
  assert.equal(bench.target({links,environment:11}),854)
  assert.equal(bench.target({links,environment:null}),null)
  assert.equal(bench.target({links:links.slice(1),environment:11}),null)
  assert.equal(bench.target({links,environment:11,sensorMissing:true}),null)
  const {frame}=await bench.upload(lampSketch,{links,reading:854})
  assert.equal(frame.fault,FAULTS.PIN_MISMATCH)
  links[0][0]='A0'
  assert.equal((await bench.advance(0,{links,reading:854})).device.on,true)
  const servo=createWorkbench({project:bin})
  t.after(() => servo.close())
  const leads=wires(bin)
  assert.equal(servo.target({links:leads,environment:10}),10)
  assert.equal(servo.target({links:leads.filter(pair=>!pair.includes('D7')),environment:10}),null)
})

test('a worker reports exact PWM and null device state without sending command objects to V1', async t => {
  function workerFactory() {
    const worker = new Worker(new URL('./fixtures/worker.mjs',import.meta.url))
    worker.on('message', data => worker.onmessage?.({data}))
    worker.on('error', error => worker.onerror?.(error))
    return worker
  }
  const bench=createWorkbench({project:plant,workerFactory})
  t.after(() => bench.close())
  const sample={links:wires(plant),reading:128}
  sample.links[3][0]='D6'
  const {frame}=await bench.upload('void setup(){} void loop(){analogWrite(6,analogRead(A2));delay(10);}',sample)
  assert.equal(frame.device.on,null)
  assert.deepEqual(frame.unsupported,[{pin:'D6',mode:'pwm',value:128}])
  assert.deepEqual(frame.writes,{})
  const off=await bench.advance(10,{...sample,reading:0})
  assert.deepEqual(off.writes,{D6:false})
  assert.equal(off.device.on,false)
})
