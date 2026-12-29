import test from 'node:test'
import assert from 'node:assert/strict'
import bin from '../../projects/smart-bin/project.mjs'
import {inventory} from '../../projects/inventory.mjs'
import {trace,relocate} from '../wiring.mjs'
import {evaluate} from '../gameplay.mjs'
import {advanceAngle,cycle} from '../controllers/servo.mjs'
const links=bin.kit.leads.map(l=>l.slice(2,4))
const repaired=relocate(links,3,0,'D5')
const check=w=>trace(w,bin.kit.contacts,'D8','D5')
test('both sensor lines, servo signal, ground and supply are required',()=>{
  assert.equal(new Set(inventory(bin.kit).map(l=>l[0])).size,11)
  assert.equal(check(links).fault,'Servo path open')
  assert.equal(check(repaired).fault,null)
  for(const i of links.keys())assert.ok(check(relocate(repaired,i,0,{x:1,z:1})).fault)
})
test('near opens, boundary and far close',()=>{
  for(const environment of [10,20,50]){
    const v=evaluate(bin,{wire:'D8',environment,sketch:{...bin.sketch,op:'<'},tested:false})
    assert.equal(v.lit,environment===10)
    assert.ok(v.rule)
  }
})
test('travel reverses without jumping or overshooting',()=>{
  assert.equal(advanceAngle(0,80,.2),28)
  assert.equal(advanceAngle(28,0,.1),14)
  assert.equal(advanceAngle(14,0,1),0)
  assert.equal(advanceAngle(75,80,1),80)
})
test('both endpoints must be reached in order with a valid circuit',()=>{
  assert.equal(cycle(0,true,true,60,0),0)
  assert.equal(cycle(0,true,true,10,70),0)
  assert.equal(cycle(0,true,true,10,80),1)
  assert.equal(cycle(1,true,true,60,25),1)
  assert.equal(cycle(1,true,true,50,0),2)
  assert.equal(cycle(1,false,true,50,0),0)
  assert.equal(cycle(1,true,false,50,0),0)
})
