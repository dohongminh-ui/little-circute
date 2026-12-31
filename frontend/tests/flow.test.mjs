import test from 'node:test'
import assert from 'node:assert/strict'
import {rewardPhase,createInvitation,testerState,draftState,dropOutcome,escapeAction,recordMove,undoProgress} from '../controllers/bench-flow.mjs'
import {createPlayback} from '../assembly/playback.mjs'
import {createProgressSync} from '../controllers/sync.mjs'

test('an automatic invitation respects new overlays, reset and manual access',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const bench={tested:false}
  const phase=()=>rewardPhase(bench)
  const opened=[]
  const invite=createInvitation(phase,()=>opened.push(phase()))
  assert.equal(phase(),'testing')
  bench.tested=true
  invite.update()
  t.mock.timers.tick(649)
  bench.busy=true
  t.mock.timers.tick(1)
  bench.busy=false
  invite.update();invite.cancel()
  t.mock.timers.tick(650)
  assert.deepEqual(opened,[])
  invite.update();invite.update()
  t.mock.timers.tick(650)
  bench.shown=true
  assert.equal(phase(),'manual')
  invite.update()
  t.mock.timers.tick(650)
  bench.shown=false;bench.built=true
  invite.update()
  t.mock.timers.tick(650)
  assert.deepEqual(opened,['assembly','notes'])
})

test('Escape dismisses the foreground interaction before the selection',()=>{
  const context={edit:true,traced:0,focus:true}
  assert.equal(escapeAction(context),'edit')
  assert.equal(escapeAction({...context,drag:{}}),'cancel')
  assert.equal(escapeAction({...context,blueprint:true}),'blueprint')
  assert.equal(escapeAction({...context,edit:false}),'trace')
  assert.equal(escapeAction({focus:true}),'inspect')
  assert.equal(escapeAction({wires:true}),'wires')
  assert.equal(escapeAction({help:true,wires:true}),'help')
  assert.equal(escapeAction({}),'deselect')
})

test('cancel or obstruction overrides snapping',()=>{
  assert.equal(dropOutcome(true,false,true),'restore')
  assert.equal(dropOutcome(false,true,false),'restore')
  assert.equal(dropOutcome(false,false,true),'seat')
  assert.equal(dropOutcome(false,false,false),'place')
})

test('a held reading stays clearable during a short',()=>{
  assert.deepEqual(testerState('0 cm',true),{label:'Clear',disabled:false,text:'0 cm'})
  assert.equal(testerState(null,true).disabled,true)
  assert.equal(testerState(null,false).disabled,false)
})

test('sketch validation covers unchanged, dirty, invalid and endpoints',()=>{
  const sketch={pin:'A0',op:'>',limit:0}
  assert.equal(draftState(sketch,sketch),'unchanged')
  for(const limit of [-1,1024,NaN,1.1])assert.equal(draftState(sketch,{...sketch,limit}),'invalid')
  for(const change of [{limit:1023},{pin:'A1'},{op:'<'}])assert.equal(draftState(sketch,{...sketch,...change}),'changed')
})

test('automatic steps wrap and stop on manual next, pause and close',t=>{
  t.mock.timers.enable({apis:['setInterval']})
  const playback=createPlayback(()=>{})
  playback.send('toggle')
  assert.equal(playback.index,0)
  t.mock.timers.tick(1150)
  assert.equal(playback.index,1)
  playback.send('next')
  t.mock.timers.tick(1150)
  assert.equal(playback.index,2)
  assert.equal(playback.mode,'paused')
  playback.send('toggle')
  t.mock.timers.tick(1150)
  assert.equal(playback.index,0)
  playback.send('toggle')
  assert.equal(playback.mode,'paused')
  playback.send('toggle');playback.send('live')
  t.mock.timers.tick(1150)
  assert.equal(playback.index,-1)
  assert.equal(playback.mode,'live')
})

test('unavailable storage preserves session credit and snapshots',()=>{
  const storage={getItem(){throw Error()},setItem(){throw Error()}}
  const sync=createProgressSync({storage})
  const attempt={links:[1]}
  sync.save('a',1,{earned:true,attempt})
  attempt.links.push(2)
  assert.deepEqual(sync.load('a',1).state.attempt.links,[1])
  assert.equal(sync.resetAttempt('a',1).state.collection.earned,true)
})

test('hydration rejects stale, superseded, mismatched and malformed records and accepts a newer reset',async()=>{
  const pending=[]
  const sync=createProgressSync({storage:null,endpoint:'test',fetchImpl:(_,opts)=>
    opts.method==='POST'?Promise.resolve():new Promise(resolve=>pending.push(data=>resolve({ok:true,json:async()=>data})))})
  const get=()=>sync.hydrateRemote('a',1)
  const remote={projectId:'a',version:1,revision:4,state:{collection:{earned:false},attempt:null}}
  sync.setActive('a',1)
  const old=get()
  sync.setActive('b',1);sync.setActive('a',1)
  pending.shift()(remote)
  assert.equal(await old,null)
  const editing=get()
  sync.save('a',1,{earned:true,attempt:{pin:'A1'}})
  pending.shift()(remote)
  assert.equal(await editing,null)
  for(const change of [{revision:0},{projectId:'b'},{version:2},{state:null}]){
    const p=get();pending.shift()({...remote,...change});assert.equal(await p,null)
  }
  const first=get(),last=get()
  pending.shift()(remote);pending.shift()(remote)
  assert.equal(await first,null)
  assert.deepEqual((await last).state,{collection:{earned:true},attempt:null})
})

test('undo retains the physical move but never restores credit after Apply',()=>{
  const history=[],sketch={pin:'A1'}
  for(let index=0;index<61;index++)recordMove(history,{index,tested:true,stage:2},sketch)
  assert.equal(history.length,60)
  assert.equal(history[0].index,1)
  const move=history.pop()
  assert.deepEqual(undoProgress(move,sketch),{tested:true,stage:2})
  assert.deepEqual(undoProgress(move,{...sketch}),{tested:false,stage:0})
})
