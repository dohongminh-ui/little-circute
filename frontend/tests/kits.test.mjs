import test from 'node:test'
import assert from 'node:assert/strict'
import * as kit from '../kits/state.mjs'
test('fan requires safe wiring and hysteresis cycle',()=>{
 const s=kit.start('desk-fan','repair')
 assert.match(kit.fault(s),/diode/i)
 ;[s.links[4],s.links[5]]=[s.links[5],s.links[4]]
 assert.equal(kit.fault(s),'')
 s.power=true
 for(const [v,run,step] of [[30,true,1],[29,true,2],[27,false,3],[29,false,3]]){
  kit.sample(s,v);assert.equal(s.running,run);assert.equal(s.step,step)
 }
})
test('reed can swap ends; only an armed opening rings',()=>{
 const s=kit.start('door-chime','repair')
 assert.match(kit.fault(s),/pull-up/i)
 s.links=[1,0,2,3,4,5];assert.equal(kit.fault(s),'')
 s.power=true;assert.ok(!kit.sample(s,20));assert.equal(s.step,1)
 kit.sample(s,2);s.armed=true;assert.ok(kit.sample(s,20));assert.equal(s.step,2)
 assert.ok(!kit.sample(s,21));kit.sample(s,2);assert.equal(s.step,3)
})
test('live kits resume paused without losing wiring or settings',()=>{
 for(const id of ['desk-fan','door-chime']){
  const saved={...kit.start(id,'repair'),links:[0,1,2,3,4,5],power:true,
   running:id==='desk-fan',armed:id==='door-chime',target:32,step:1}
  const {state,paused}=kit.restore(id,'repair',saved)
  assert.equal(paused,true)
  assert.deepEqual(state,{...saved,power:false,running:false,armed:false})
  assert.equal(kit.restore(id,'repair',state).paused,false)
 }
})
test('editing the fan threshold holds the prior output inside the band',()=>{
 const s={...kit.start('desk-fan','repair'),power:true,links:[0,1,2,3,4,5]}
 kit.sample(s,30)
 for(const [target,running] of [[31,true],[32,true],[33,false],[31,false],[30,true]]){
  kit.sample(s,30,target)
  assert.equal(s.running,running)
  assert.equal(s.step,target===30?1:0)
 }
})
