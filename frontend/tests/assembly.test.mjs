import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {fits,missing} from '../assembly/fitting.mjs'
import {
  allComplete,
  buildExecutionSteps,
  coupleMechanism,
  partComplete,
  sanitizeBuildState,
  uncoupleMechanism,
  connectInternalWire,
  createBuildState,
  formatLiveCode,
  missingPrerequisite,
  pendingTask,
  tightenScrew,
  undoLastBuildAction
} from '../assembly/build-engine.mjs'
import {lessons} from '../../projects/lessons.mjs'

const nightLight=[
  {name:'Weighted base',needs:[],screws:[],wires:[]},
  {name:'Uno R3 board',needs:[0],screws:[{label:'s1'},{label:'s2'}],wires:[]},
  {name:'Internal wiring',needs:[1],screws:[],wires:[{id:'pwr'},{id:'gnd'},{id:'sig'},{id:'led'}]},
  {name:'Brass stem',needs:[0],screws:[],wires:[]},
  {name:'Vented housing',needs:[1,2,3],screws:[],wires:[]},
  {name:'LDR sensor bezel',needs:[2,4],screws:[],wires:[]},
  {name:'LED diffuser',needs:[2,3],screws:[],wires:[]},
  {name:'Enamel shade',needs:[6],screws:[],wires:[]}
]

test('missing and fits enforce prerequisite order, drop radius and duplicates',()=>{
  assert.equal(missing(nightLight,[],0),undefined)
  assert.equal(missing(nightLight,[0,1],4),2)
  assert.equal(fits(nightLight,[],4,0,40),false)
  assert.equal(fits(nightLight,[],0,45,40),false)
  assert.equal(fits(nightLight,[],0,40,40),true)
})

test('build engine requires screws tightened and internal wires connected before unlocking dependent parts',()=>{
  const state=createBuildState()
  state.placed.push(0,1)
  // Part 1 (Uno) is seated, but its 2 screws are not tightened yet -> Part 2 (Internal wiring) stays locked
  assert.equal(missingPrerequisite(nightLight,state,2),1)
  let task=pendingTask(nightLight,state)
  assert.equal(task.kind,'fasten')
  assert.equal(task.partIndex,1)
  assert.equal(task.screwIndex,0)

  tightenScrew(state,1,0)
  task=pendingTask(nightLight,state)
  assert.equal(task.screwIndex,1)
  assert.equal(missingPrerequisite(nightLight,state,2),1)

  tightenScrew(state,1,1)
  assert.equal(pendingTask(nightLight,state),null)
  assert.equal(missingPrerequisite(nightLight,state,2),undefined)

  // Place Part 2 (Internal wiring) -> must wire all 4 internal leads before Part 4 unlocks
  state.placed.push(2,3)
  assert.equal(missingPrerequisite(nightLight,state,4),2)
  for(const wid of ['pwr','gnd','sig','led']){
    const wt=pendingTask(nightLight,state)
    assert.equal(wt.kind,'wire')
    assert.equal(wt.wire.id,wid)
    connectInternalWire(state,2,wid)
  }
  assert.equal(missingPrerequisite(nightLight,state,4),undefined)
  assert.equal(allComplete(nightLight,state),false)

  // Undo backs out in exact physical order: last wire -> remaining wires -> part
  const u1=undoLastBuildAction(nightLight,state)
  assert.deepEqual(u1,{kind:'part',partIndex:3})
  const u2=undoLastBuildAction(nightLight,state)
  assert.deepEqual(u2,{kind:'wire',partIndex:2,wireId:'led'})
})

test('formatLiveCode highlights active branch and signal chain for LED and servo builds',()=>{
  const [lamp,plant,bin]=lessons
  const lampOn=formatLiveCode(lamp,{pin:'A0',op:'>',limit:600},862,true)
  assert.equal(lampOn.lines[1].state,'true')
  assert.equal(lampOn.lines[2].state,'exec')
  assert.match(lampOn.signalChain,/D9 5V.*LED ON/)

  const plantOff=formatLiveCode(plant,{pin:'A2',op:'<',limit:300},500,false)
  assert.equal(plantOff.lines[1].state,'false')
  assert.equal(plantOff.lines[4].state,'exec')

  const binOpen=formatLiveCode(bin,{pin:'D8',op:'<',limit:20},6,true)
  assert.match(binOpen.lines[2].text,/lidServo\.write\(80\)/)
  assert.match(binOpen.signalChain,/D5 PWM.*Servo 80°.*Lid OPEN/)
})

test('assembled HTML templates have no duplicate element IDs',()=>{
  const seen=new Map()
  for(const rel of ['../frame.html','../ui/assembly.html','../ui/completion.html','../ui/blueprint.html']){
    const html=fs.readFileSync(new URL(rel,import.meta.url),'utf8')
    for(const [,id] of html.matchAll(/\bid=["']?([a-zA-Z0-9_-]+)/g)){
      assert.equal(seen.has(id),false,`Duplicate DOM id "${id}" in ${rel} and ${seen.get(id)}`)
      seen.set(id,rel)
    }
  }
})

test('obsolete history cannot substitute for required screws, wires or couplings',()=>{
  const part={index:0,screws:[{},{}],wires:[{id:'a'},{id:'b'}],couplings:[{id:'rod'}]}
  const parts=[part]
  const saved={placed:[0,0,-1,1,0.5,'0'],screws:{0:[1,1,-1,2,'0'],1:[0]},
    wires:{0:['a','old','a'],1:['b']},couplings:{0:['old'],1:['rod']}}
  const state=createBuildState(saved)
  assert.notEqual(state.placed,saved.placed)
  assert.notEqual(state.wires,saved.wires)
  function check(kind,done){
    assert.equal(partComplete(part,state),false)
    assert.equal(allComplete(parts,state),false)
    const task=pendingTask(parts,state)
    assert.equal(task.kind,kind)
    assert.equal(task.done,done)
    return task
  }
  assert.equal(check('fasten',1).screwIndex,0)
  tightenScrew(state,0,0)
  assert.equal(check('wire',1).wire.id,'b')
  connectInternalWire(state,0,'b')
  assert.equal(check('couple',0).coupling.id,'rod')
  assert.equal(sanitizeBuildState(parts,state),state)
  assert.deepEqual(state,{placed:[0],screws:{0:[1,0]},wires:{0:['a','b']},couplings:{}})
})

test('couplings gate completion and undo follows reverse assembly order',()=>{
  const part={index:0,screws:[{}],wires:[{id:'sig'}],couplings:[{id:'arm'},{id:'rod'}]}
  const parts=[part]
  const state=createBuildState([0])
  tightenScrew(state,0,0)
  connectInternalWire(state,0,'sig')
  assert.equal(coupleMechanism(state,0,'arm'),true)
  assert.equal(coupleMechanism(state,0,'arm'),false)
  assert.deepEqual(pendingTask(parts,state),{
    kind:'couple',partIndex:0,part,coupling:part.couplings[1],done:1,total:2
  })
  coupleMechanism(state,0,'rod')
  assert.equal(partComplete(part,state),true)
  assert.equal(uncoupleMechanism(state,0,'rod'),true)
  assert.equal(uncoupleMechanism(state,0,'rod'),false)
  assert.equal(partComplete(part,state),false)
  coupleMechanism(state,0,'rod')
  assert.equal(pendingTask(parts,state),null)
  assert.equal(allComplete(parts,state),true)
  assert.deepEqual(Array.from({length:6},()=>undoLastBuildAction(parts,state)),[
    {kind:'couple',partIndex:0,couplingId:'rod'},{kind:'couple',partIndex:0,couplingId:'arm'},
    {kind:'wire',partIndex:0,wireId:'sig'},{kind:'fasten',partIndex:0,screwIndex:0},
    {kind:'part',partIndex:0},null
  ])
})

test('LED execution preserves analog pins and explains strict equality',()=>{
  const args=[lessons[1],{pin:'A2',op:'<',limit:300},300,false]
  const steps=buildExecutionSteps(...args)
  assert.deepEqual(steps.map(s=>[s.id,s.lineIndex,s.phase]),[
    ['read',0,'sensor'],['compare',1,'cpu'],['actuate',4,'actuator']
  ])
  assert.equal(steps[1].expr,'300 < 300 → FALSE')
  assert.equal(steps[1].boundaryNote,'Boundary: 300 equals 300, so strict "<" is FALSE.')
  assert.match(steps[2].detail,/LED OFF/)
  const {lines,caption,signalChain,fullSketch}=formatLiveCode(...args,{activeStep:2})
  assert.equal(lines.length,6)
  assert.equal(lines[4].active,true)
  assert.equal(lines[0].text,'int n = analogRead(A2); // 300')
  assert.equal(lines[4].text,'  digitalWrite(6, LOW);  // D6 0V')
  assert.equal(caption,'Simplified live loop')
  assert.match(signalChain,/0V → 220Ω → LED OFF/)
  assert.match(fullSketch,/void setup\(\).*pinMode\(6, OUTPUT\).*void loop\(\).*analogRead\(A2\).*digitalWrite\(6, HIGH\)/s)
  assert.doesNotMatch(fullSketch,/Servo|D6/)
})

test('Smart Bin distinguishes servo motion from lid motion',()=>{
  const sketch={pin:'D8',op:'<',limit:20}
  for(const [active,coupled,motion] of [
    [true,true,'80° → Push-rod → Lid OPEN'],[false,true,'0° hold → Lid CLOSED'],
    [true,false,'80° (linkage uncoupled — lid stays shut)'],[false,false,'0° (linkage uncoupled — lid stays shut)']
  ]){
    const args=[lessons[2],sketch,active?6:50,active,{coupled}]
    const {lines,signalChain,fullSketch}=formatLiveCode(...args)
    const steps=buildExecutionSteps(...args)
    assert.equal(steps[1].boundaryNote,'')
    assert.equal(steps[2].lineIndex,active?2:4)
    assert.equal(steps[2].coupled,coupled)
    assert.ok(steps[2].detail.endsWith(motion))
    assert.ok(signalChain.endsWith('Servo '+motion))
    assert.match(lines[0].text,/readCm\(7, 8\); .* cm$/)
    assert.equal(lines[4].text,'  lidServo.write(0);  // D5 PWM 0° (hold)')
    assert.match(fullSketch,/#include <Servo.h>.*int readCm\(.*pulseIn\(.*void setup\(\).*lidServo.attach\(5\).*void loop\(\).*readCm\(7, 8\)/s)
    assert.doesNotMatch(fullSketch,/\bD\d+/)
  }
})
