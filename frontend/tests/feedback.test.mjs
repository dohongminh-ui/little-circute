import test from 'node:test'
import assert from 'node:assert/strict'
import {createBenchSnapshot,diffBenchFeedback,playFeedback} from '../controllers/bench-feedback.mjs'
import {createSound} from '../controllers/sound.mjs'
import {repairNotes} from '../controllers/repair-notes.mjs'
import {lessons} from '../../projects/lessons.mjs'

test('bench feedback prioritizes power short, clears cleanly, and suppresses rewards on undo',()=>{
  const s0=createBenchSnapshot({seatedCount:1,supplyConnected:false,sensorAlive:false,rulePass:false})
  const sSeat=createBenchSnapshot({seatedCount:2,supplyConnected:false,sensorAlive:false,rulePass:false})
  const ev1=diffBenchFeedback(s0,sSeat)
  assert.equal(ev1.kind,'partSeated')
  assert.equal(ev1.fx,'seat')

  const sSupply=createBenchSnapshot({seatedCount:2,supplyConnected:true,sensorAlive:false,rulePass:false})
  const ev2=diffBenchFeedback(sSeat,sSupply)
  assert.equal(ev2.kind,'supplyConnected')
  assert.equal(ev2.fx,'supply')

  const sSensor=createBenchSnapshot({seatedCount:2,supplyConnected:true,sensorAlive:true,rulePass:false})
  const ev3=diffBenchFeedback(sSupply,sSensor)
  assert.equal(ev3.kind,'sensorAlive')
  assert.equal(ev3.fx,'sensor')

  // Short takes immediate urgent priority
  const sShort=createBenchSnapshot({shorted:true,rails:['5V','GND'],seatedCount:2,supplyConnected:false,sensorAlive:false,rulePass:false})
  const ev4=diffBenchFeedback(sSensor,sShort)
  assert.equal(ev4.kind,'short')
  assert.equal(ev4.fx,'short')
  assert.equal(ev4.urgent,true)
  assert.match(ev4.message,/5V ↔ GND/)

  // Repeated renders in the same shorted state never re-trigger the alarm
  assert.equal(diffBenchFeedback(sShort,sShort),null)

  // Clearing the short emits shortCleared
  const ev5=diffBenchFeedback(sShort,sSensor)
  assert.equal(ev5.kind,'shortCleared')
  assert.equal(ev5.fx,'clear')

  // Undo / suppressRewards suppresses non-fault milestones
  assert.equal(diffBenchFeedback(s0,sSeat,{suppressRewards:true}),null)
})

test('sound controller exposes all tactile workshop foley cues safely when muted',()=>{
  const audio=createSound(null)
  audio.setMuted(true)
  for(const key of ['pick','plug','unplug','seat','supply','sensor','short','clear','screw','couple','certify','blocked','upload','fit','complete','step']){
    assert.equal(typeof audio.fx[key],'function')
    assert.equal(audio.fx[key](),false)
  }
})

test('repairNotes labels observed bench readings separately from sample predictions',()=>{
  const lamp=lessons[0]
  const sample=repairNotes(lamp,{pin:'A0',op:'>',limit:600},null)
  assert.equal(sample.evidenceLabel,'Sample predictions')
  const observed=repairNotes(lamp,{pin:'A0',op:'>',limit:600},[240,860])
  assert.equal(observed.evidenceLabel,'Measured on bench')
})

test('one cue per seat or upload while distinct safety cues still play',()=>{
  const heard=[]
  const audio={fx:Object.fromEntries(['upload','seat','short'].map(fx=>[fx,()=>heard.push(fx)]))}
  playFeedback(audio,{fx:'seat'},'seat')
  playFeedback(audio,{fx:'upload'},'upload')
  playFeedback(audio,{fx:'short'},'seat')
  playFeedback(audio,{fx:'upload'})
  assert.deepEqual(heard,['short','upload'])
})
