import test from 'node:test'
import assert from 'node:assert/strict'
import {checkExamples, evaluate} from '../gameplay.mjs'
import light from '../../projects/night-light/project.mjs'
import plant from '../../projects/plant-alert/project.mjs'

const run = (p, changes={}) => evaluate(p, {wire:p.wire, sketch:p.sketch, environment:p.initial, tested:false, ...changes})
const fixed = {...light.sketch, pin:'A1', op:'>'}
test('missing input, either repair path and reset',()=>{
  assert.deepEqual(run(light),{wired:false,reading:null,lit:false,rule:false,complete:false,fault:'PIN_MISMATCH'})
  assert.equal(run(light,{wire:'A0'}).reading,281)
  assert.equal(run(light,{sketch:fixed}).reading,281)
  assert.equal(run(light,{tested:true}).complete,false)
})
test('preview never changes the live sketch, wrong rules still run',()=>{
  assert.deepEqual(checkExamples(light,fixed).map(x=>x.actual),[false,false,true])
  assert.equal(run(light,{wire:'A0'}).lit,true)
  assert.equal(run(light,{wire:'A0'}).rule,false)
})
test('boundary cases and final live test',()=>{
  for(const limit of [510,511,852,853]){
    assert.equal(run(light,{sketch:{...fixed,limit}}).rule,[511,852].includes(limit))
  }
  const live = environment=>run(light,{sketch:fixed,environment})
  assert.equal(live(20).complete,false)
  assert.equal(live(11).reading,854)
  assert.equal(live(11).complete,true)
  assert.equal(live(85).lit,false)
  assert.equal(run(light,{sketch:fixed,tested:true}).complete,true)
})
test('plant fixture uses D6 and independent readings',()=>{
  assert.equal(run(plant).rule,false)
  const sketch={...plant.sketch,limit:300}
  assert.equal(run(plant,{sketch}).lit,false)
  assert.equal(run(plant,{sketch,environment:200}).complete,true)
  assert.ok(checkExamples(plant,plant.sketch,(_,n)=>({D6:n<300})).every(x=>x.pass))
  assert.equal(run(light).fault,'PIN_MISMATCH')
})

import {trace,relocate} from '../wiring.mjs'
import {contacts,leads} from '../../projects/night-light/wires.mjs'
const original=leads.map(l=>l.slice(2,4))
const check=(links,pin='A0')=>trace(links,contacts,pin,light.output)
const repaired=relocate(original,0,0,'A0')
test('wrong digital and power pins remain in place, all six analog inputs can work',()=>{
  for(const pin of ['D0','D13','VIN','3V3','RST']){
    const wrong=relocate(original,0,0,pin)
    assert.equal(wrong[0][0],pin)
    assert.equal(check(wrong).sensor,false)
  }
  for(const pin of light.inputs)assert.equal(check(relocate(original,0,0,pin),pin).fault,null)
  assert.equal(original[0][0],'A1')
})
test('independent ends, connected strips, rails and shared grounds',()=>{
  assert.equal(check(relocate(repaired,0,1,'h9')).fault,null)
  assert.equal(check(relocate(repaired,0,1,'a9')).sensor,false)
  assert.equal(check(relocate(repaired,3,0,'D8')).lamp,false)
  assert.equal(check(relocate(repaired,2,0,'GND3')).fault,null)
  const bridge=relocate(relocate(repaired,1,1,'Top + 2'),2,1,'Top + 3')
  assert.equal(check(bridge).fault,'Supply short')
  assert.notEqual(check(relocate(bridge,2,1,'Bottom + 3')).fault,'Supply short')
})
test('occupied holes swap reversibly, either end can go on either board',()=>{
  const swapped=relocate(repaired,0,0,'5V')
  assert.equal(swapped[1][0],'A0')
  assert.deepEqual(relocate(swapped,0,0,'A0'),repaired)
  assert.equal(check(relocate(repaired,0,0,'j15')).sensor,false)
  assert.equal(check(relocate(repaired,1,1,'GND3')).fault,'Supply short')
  assert.equal(check(repaired.map(pair=>pair.slice().reverse())).fault,null)
})

import {storeWire,freePositions} from '../wiring.mjs'
test('loose ends are electrically isolated even at identical positions',()=>{
  const pos={x:2,z:5}
  const loose=relocate(repaired,1,0,pos)
  assert.equal(check(loose).fault,'Sensor power missing')
  const second=relocate(loose,1,1,{x:0,z:4})
  assert.equal(check(second).sensor,false)
  assert.equal(check([...loose,['5V',pos]]).sensor,false)
  assert.equal(check(relocate(loose,1,0,'5V')).fault,null)
  assert.equal(check(repaired).fault,null)
})
test('store every lead, add a spare, reuse it and undo without mutating snapshots',()=>{
  const start=[...repaired,null]
  const stored=storeWire(start,0)
  assert.equal(check(stored).sensor,false)
  const added=storeWire(stored,5,freePositions(stored,()=>true))
  const half=relocate(added,5,1,'A0')
  const full=relocate(half,5,0,'h9')
  assert.equal(check(full).fault,null)
  assert.equal(check(half).sensor,false)
  assert.equal(check(storeWire(full,5)).sensor,false)
  assert.equal(start[5],null)
  assert.equal(check(Array(11).fill(null)).fault,'Sensor power missing')
})
test('spare plugs get separate spaces and occupied sockets exchange loose ends',()=>{
  let links=Array(11).fill(null)
  for(let i=0;i<11;i++)links=storeWire(links,i,freePositions(links,()=>true))
  assert.equal(new Set(links.flat().map(p=>JSON.stringify(p))).size,22)
  const moved=relocate(relocate(links,0,0,'D9'),1,0,'D9')
  assert.deepEqual(moved[0][0],links[1][0])
  assert.equal(moved[1][0],'D9')
})

import {moveCable} from '../wiring.mjs'
test('moving a connected cable bends it without changing the circuit',()=>{
  const moved=moveCable(repaired[0],{x:1,z:2},-2,3)
  assert.deepEqual(moved.route,{x:-1,z:5})
  assert.deepEqual(check([moved.pair,...repaired.slice(1)]),check(repaired))
})
test('middle drag translates loose plugs together and keeps a plugged end fixed',()=>{
  const ends=[{x:1,z:4},{x:3,z:4}]
  const clear=p=>p.x<8
  assert.deepEqual(moveCable(ends,null,2,1,clear).pair,[{x:3,z:5},{x:5,z:5}])
  assert.equal(moveCable(ends,null,6,0,clear),null)
  assert.deepEqual(moveCable(['5V',ends[1]],null,1,-1,clear).pair,['5V',{x:4,z:3}])
  assert.deepEqual(ends,[{x:1,z:4},{x:3,z:4}])
})

import {footprint as shape,overlaps,obstructed} from '../placement.mjs'
test('a tool blocks drops along its rotated shaft but leaves empty corners accessible',()=>{
  const tool=shape(0,0,.5,6,Math.PI/4)
  assert.ok(overlaps(tool,shape(1.6,1.6,.4,.4)))
  assert.ok(!overlaps(tool,shape(-1.6,1.6,.4,.4)))
})
test('collision checks work in both directions for small parts and boards',()=>{
  const board=[shape(0,0,7,5),shape(-4,0,1.5,1)]
  for(const loose of [shape(0,1,1,1),shape(-4,0,.4,.4)]){
    assert.ok(obstructed(board,[loose]))
    assert.ok(obstructed([loose],board))
  }
  assert.ok(!obstructed(board,[shape(5,0,1,1)]))
})

import {catalog,collection} from '../../projects/catalog.mjs'
test('awards persist by project and version with previews excluded',()=>{
  const data=new Map(),store=()=>({setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)})
  const records=collection(store)
  assert.equal(records.award({id:"preview",playable:false}),false)
  assert.equal(records.award(catalog[0]),true)
  assert.ok(collection(store).has(catalog[0]))
  assert.ok(!records.has({...catalog[0],version:2}))
})
test('blocked storage still allows a session collection',()=>{
  const records=collection(()=>{throw Error('blocked')})
  assert.equal(records.award(catalog[0]),false)
  assert.ok(records.has(catalog[0]))
})

import {lessons} from '../../projects/lessons.mjs'
test('Plant Alert starts on the wrong output and requires both wiring and calibration',()=>{
  const p=lessons.find(l=>l.projectId==='plant-alert')
  const wires=p.kit.leads.map(l=>l.slice(2,4))
  const sample=w=>trace(w,p.kit.contacts,p.sketch.pin,p.output)
  assert.equal(sample(wires).fault,'LED path open')
  assert.equal(sample(relocate(wires,3,0,'D6')).fault,null)
  assert.equal(run(p,{environment:200}).complete,false)
  for(const [environment,lit,complete] of [[0,true,true],[200,true,true],[300,false,false],[500,false,false]]){
    const result=run(p,{sketch:{...p.sketch,limit:300},environment})
    assert.equal(result.lit,lit);assert.equal(result.complete,complete)
  }
})
test('both shelf rewards survive a reload independently',()=>{
  const data=new Map(),store=()=>({setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)})
  collection(store).award(catalog[1])
  assert.equal(collection(store).has(catalog[0]),false)
  collection(store).award(catalog[0])
  assert.deepEqual(catalog.map(p=>collection(store).has(p)),[true,true,false])
})
