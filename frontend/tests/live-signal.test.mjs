import test from 'node:test'
import assert from 'node:assert/strict'
import {createChannel,createNoise,settle,quantize,serialLine,pushSerial,signalSpec,DEFAULT_SIGNAL,electricalTelemetry} from '../controllers/live-signal.mjs'
import {lessons} from '../../projects/lessons.mjs'

test('noise is deterministic per seed and roughly zero-mean',()=>{
  const a=createNoise(3),b=createNoise(3)
  const xs=Array.from({length:2000},a)
  assert.deepEqual(xs.slice(0,5),Array.from({length:5},b))
  const mean=xs.reduce((s,x)=>s+x,0)/xs.length
  assert.ok(Math.abs(mean)<.1,'mean '+mean)
})

test('first-order lag approaches the target without overshoot',()=>{
  let v=281
  for(let i=0;i<5;i++){const next=settle(v,854,100,150);assert.ok(next>v&&next<854);v=next}
  assert.ok(854-v<30)
  assert.equal(settle(null,500,100,150),500)
  assert.equal(settle(100,500,100,0),500)
})

test('quantize clamps to the ADC range',()=>{
  assert.equal(quantize(-4),0)
  assert.equal(quantize(1030.2),1023)
  assert.equal(quantize(12.6,{min:2,max:400}),13)
})

test('channel lags behind a step, jitters a little, and settles',()=>{
  const ch=createChannel({tau:150,noise:2.5},{seed:11})
  ch.reset(281)
  ch.setTarget(854)
  const first=ch.sample(100)
  assert.ok(first>281&&first<800,'lagging '+first)
  for(let i=0;i<40;i++)ch.sample(100)
  assert.ok(ch.settled)
  const tail=Array.from({length:50},()=>ch.sample(100))
  assert.ok(tail.every(v=>Math.abs(v-854)<=12),'noise bounded')
  assert.ok(new Set(tail).size>1,'reading is not frozen')
})

test('a disconnected input has no reading, never a fake zero',()=>{
  const ch=createChannel({tau:150,noise:2.5})
  ch.reset(500)
  ch.setTarget(null)
  assert.equal(ch.sample(100),null)
  assert.equal(ch.value,null)
  ch.setTarget(300)
  assert.ok(Math.abs(ch.value-300)<=0)
})

test('every project declares sensor physics within sensible bounds',()=>{
  for(const p of lessons){
    const s=signalSpec(p)
    assert.ok(s.tau>0&&s.tau<2000,p.projectId)
    assert.ok(s.noise>0&&s.noise<10,p.projectId)
    assert.ok(s.loop>=50&&s.loop<=1000,p.projectId)
    assert.notDeepEqual(s,DEFAULT_SIGNAL,p.projectId+' should own its calibration')
  }
})

test('noise stays well inside the gap between the final test and the neighbouring sample',()=>{
  for(const p of lessons){
    const s=signalSpec(p)
    const readings=p.cases.map(c=>c.reading).sort((a,b)=>a-b)
    const gap=Math.min(...readings.slice(1).map((r,i)=>r-readings[i]))
    assert.ok(s.noise*6<gap,p.projectId+' noise would blur the samples')
  }
})

test('serial monitor keeps the latest lines with millis stamps',()=>{
  let log=[]
  for(let i=0;i<6;i++)log=pushSerial(log,serialLine(i*250,'A0 '+i),4)
  assert.equal(log.length,4)
  assert.match(log[0],/0\.50s  A0 2$/)
  assert.match(log.at(-1),/1\.25s  A0 5$/)
})

test('electrical telemetry derives real ADC voltage, echo timing, and Ohm-law current',()=>{
  assert.deepEqual(electricalTelemetry({reading:1023,lit:true}),{inputSub:'5.00 V',outputSub:'13.6 mA · 220Ω'})
  assert.deepEqual(electricalTelemetry({reading:512,lit:false}),{inputSub:'2.50 V',outputSub:'0.0 mA'})
  assert.deepEqual(electricalTelemetry({reading:null,outputOpen:true}),{inputSub:'Floating',outputSub:'Open path'})
  assert.deepEqual(electricalTelemetry({reading:10,servo:true,connected:true,moving:true}),{inputSub:'583 µs echo',outputSub:'~180 mA'})
  assert.deepEqual(electricalTelemetry({reading:55,servo:true,connected:true,moving:false}),{inputSub:'3207 µs echo',outputSub:'~18 mA'})
  assert.deepEqual(electricalTelemetry({reading:null,shorted:true}),{inputSub:'0.00 V · fuse open',outputSub:'5V short'})
})
