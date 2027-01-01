import test from 'node:test'
import assert from 'node:assert/strict'
import { createProgressSync } from '../../frontend/controllers/sync.mjs'
import { FAULTS } from '../../shared/contracts.mjs'
import { FIXTURES } from '../../shared/fixtures.mjs'
import { preset } from '../playground/projects.mjs'
import * as progress from '../adapters/progress.mjs'

const { projectId, version } = FIXTURES.nightLight
const fresh = () => createProgressSync({storage:null}).load(projectId,version)

test('portable sketch saves preserve V1 gameplay and isolate awards and runtime internals',()=>{
  const sync=createProgressSync({storage:null})
  const attempt={completed:false,links:[['A1','j9']],environment:0,sketch:{pin:'A0',op:'>',limit:600}}
  const previous=sync.save(projectId,version,{earned:true,attempt})
  const draft=preset('Night Light')
  const request=progress.nextProgress(previous,{...draft,ast:{},stack:[1],variables:{},worker:()=>{},earned:false})
  assert.deepEqual(request,{
    projectId,version:1,revision:2,
    state:{collection:{earned:true},attempt:{...attempt,codeLab:draft}}
  })
  draft.values.A0=0
  request.state.attempt.links[0][0]='A2'
  assert.equal(request.state.attempt.codeLab.values.A0,854)
  assert.equal(previous.state.attempt.links[0][0],'A1')
  assert.equal(previous.state.attempt.codeLab,undefined)
})

test('clearing Code Lab never revokes an award or deletes sibling attempt fields',()=>{
  const base=fresh()
  base.state.collection.earned=true
  const saved=progress.nextProgress(base,preset('Night Light'))
  assert.deepEqual(progress.nextProgress(saved,null),{...base,revision:2})
  saved.state.attempt.fitted=['sensor']
  assert.deepEqual(progress.nextProgress(saved,null).state.attempt,{fitted:['sensor']})
  for (const revision of [-1,1.5,Number.MAX_SAFE_INTEGER]) {
    assert.throws(()=>progress.nextProgress({...base,revision},null),/progress/i)
  }
  assert.throws(()=>progress.nextProgress({...base,state:{collection:{earned:1},attempt:null}},null))
  assert.throws(()=>progress.nextProgress(base,{source:'invalid project'}))
})

test('matching newer progress hydrates or resets, equal revisions keep local edits and merge awards',()=>{
  const local=progress.nextProgress(fresh(),preset('Night Light'))
  const remote=progress.nextProgress(fresh(),preset('Blink'))
  remote.state.collection.earned=true
  const tied=progress.mergeProgress(local,remote)
  assert.equal(tied.state.attempt.codeLab.name,'Night Light')
  assert.equal(tied.state.collection.earned,true)
  assert.equal(local.state.collection.earned,false)
  const newer={...remote,revision:3}
  assert.deepEqual(progress.mergeProgress(local,newer),newer)
  const reset={...fresh(),revision:4}
  assert.deepEqual(progress.mergeProgress(tied,reset).state,{collection:{earned:true},attempt:null})
  for (const bad of [null,fresh(),{...newer,projectId:'other'},{...newer,version:2},
    {...newer,revision:2.5},{...newer,state:{collection:{earned:true},attempt:{codeLab:{}}}}]) {
    assert.equal(progress.mergeProgress(local,bad),null)
  }
})

test('hint requests allow only a known project, level, circuit code and optional Uno pins',()=>{
  const issue={...FIXTURES.nightLight,fault:FAULTS.PIN_MISMATCH,wirePin:'A1',inputPin:'A0',
    diagnostic:{message:'private token'},source:'private sketch',serial:['private sample']}
  assert.deepEqual(progress.hintRequest(issue),{projectId,version,level:1,fault:FAULTS.PIN_MISMATCH,
    wirePin:'A1',inputPin:'A0'})
  assert.deepEqual(progress.hintRequest({...FIXTURES.plantAlert,level:2,fault:'WRONG_RULE'}),
    {projectId:'plant-alert',version:1,level:2,fault:'WRONG_RULE'})
  for(const fields of [{level:3},{inputPin:'private'},{wirePin:'D99'},{projectId:'my source'},
    {version:20},{fault:'source text'},{fault:{code:'PIN_MISMATCH'}}]) {
    assert.throws(()=>progress.hintRequest({...issue,...fields}),/hint/i)
  }
})

test('stale save conflicts require an explicit read and hydration sanitizes recognized draft fields',()=>{
  const local=fresh()
  const remote=progress.nextProgress(local,preset('Night Light'))
  remote.state.attempt.codeLab.variables={private:1}
  assert.equal(progress.mergeProgress(local,{...remote,stale:true}),null)
  const result=progress.mergeProgress(local,remote)
  assert.deepEqual(result.state.attempt.codeLab,preset('Night Light'))
  assert.equal(remote.state.attempt.codeLab.variables.private,1)
  assert.throws(()=>progress.mergeProgress(null,remote),/progress/)
})
