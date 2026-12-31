import test from 'node:test'
import assert from 'node:assert/strict'
import {FIXTURES} from '../../shared/fixtures.mjs'
import {sample,resolveOutputs} from '../wiring.mjs'
import {runStep} from '../gameplay.mjs'
import {createProgressSync} from '../controllers/sync.mjs'

function memoryStorage(){
  const map=new Map()
  return {
    getItem:k=>map.has(k)?map.get(k):null,
    setItem:(k,v)=>map.set(k,String(v))
  }
}

test('full pipeline integrates simulation -> runtime -> output resolver across Night Light, Plant Alert and Smart Bin',()=>{
  for(const fixture of [FIXTURES.nightLight,FIXTURES.plantAlert,FIXTURES.smartBin]){
    const circuit={
      links:fixture.working.links,
      contacts:fixture.contacts,
      outputId:fixture.outputId,
      outputPin:fixture.outputPin,
      sensorModel:fixture.sensorModel
    }
    for(const c of fixture.working.cases){
      const s=sample(circuit,fixture.working.program.inputPin,c.environment)
      assert.equal(s.fault,null)
      assert.equal(s.reading,c.reading)
      const step=runStep(fixture.working.program,s)
      assert.equal(step.fault,null)
      const devices=resolveOutputs(circuit,step.writes)
      assert.equal(devices[fixture.outputId].on,c.lit)
    }
  }
})

test('progress sync handles save, reload, reset and offline play across two independent projects',()=>{
  const store=memoryStorage()
  const sync1=createProgressSync({storage:store})
  sync1.setActive('night-light',1)
  sync1.save('night-light',1,{earned:true,attempt:{completed:true,sketch:{pin:'A0',op:'>',limit:600}}})
  sync1.setActive('plant-alert',1)
  sync1.save('plant-alert',1,{earned:false,attempt:{completed:false,sketch:{pin:'A2',op:'<',limit:300}}})

  // Simulate full browser reload with a fresh sync client
  const sync2=createProgressSync({storage:store})
  const nl=sync2.load('night-light',1)
  const pa=sync2.load('plant-alert',1)
  assert.equal(nl.state.collection.earned,true)
  assert.equal(nl.state.attempt.sketch.limit,600)
  assert.equal(pa.state.collection.earned,false)
  assert.equal(pa.state.attempt.sketch.limit,300)

  // Resetting Night Light clears attempt while keeping earned=true
  const reset=sync2.resetAttempt('night-light',1)
  assert.equal(reset.state.collection.earned,true)
  assert.equal(reset.state.attempt,null)
})

test('late remote response from a previous project never overwrites the active project',async()=>{
  const store=memoryStorage()
  let resolveFetch
  const fakeFetch=()=>new Promise(r=>{resolveFetch=r})
  const sync=createProgressSync({storage:store,endpoint:'http://localhost:8000',fetchImpl:fakeFetch})
  sync.setActive('night-light',1)
  let applied=false
  const pending=sync.hydrateRemote('night-light',1,()=>{applied=true})
  // User switches to Plant Alert before Night Light response arrives
  sync.setActive('plant-alert',1)
  resolveFetch({ok:true,json:async()=>({projectId:'night-light',version:1,revision:5,state:{collection:{earned:true},attempt:{completed:true}}})})
  const result=await pending
  assert.equal(result,null)
  assert.equal(applied,false)
})
