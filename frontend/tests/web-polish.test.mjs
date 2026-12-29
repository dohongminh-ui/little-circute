import test from 'node:test'
import assert from 'node:assert/strict'
import {createSound} from '../controllers/sound.mjs'
import {lessons} from '../../projects/lessons.mjs'

function memoryStorage(seed={}){
  const map=new Map(Object.entries(seed))
  return {
    getItem:k=>map.has(k)?map.get(k):null,
    setItem:(k,v)=>map.set(k,String(v))
  }
}

test('sound controller persists mute preference and notifies subscribers',()=>{
  const store=memoryStorage()
  const seen=[]
  const sound=createSound(store)
  sound.subscribe(m=>seen.push(m))
  assert.equal(sound.muted,false)
  assert.equal(sound.toggle(),true)
  assert.equal(store.getItem('little-circuit-muted'),'1')
  assert.equal(sound.play(440),false)
  assert.deepEqual(seen,[false,true])
  const reloaded=createSound(store)
  assert.equal(reloaded.muted,true)
})

test('sound controller works gracefully when storage throws and fx respects mute',()=>{
  const broken={getItem(){throw new Error('blocked')},setItem(){throw new Error('blocked')}}
  const sound=createSound(broken)
  assert.equal(sound.muted,false)
  assert.equal(sound.toggle(),true)
  assert.equal(sound.muted,true)
  for(const fn of ['pick','plug','unplug','seat','screw','blocked','upload','fit','complete','step']){
    assert.equal(sound.fx[fn](0),false,`fx.${fn} must stay silent when muted`)
  }
})

test('every lesson defines its own Uno board description without hardcoded Night Light leaks',()=>{
  for(const lesson of lessons){
    assert.ok(lesson.boardDesc&&lesson.boardDesc.length>20,`${lesson.projectId} missing boardDesc`)
  }
  assert.notEqual(lessons[0].boardDesc,lessons[1].boardDesc)
  assert.notEqual(lessons[1].boardDesc,lessons[2].boardDesc)
})
