import test from 'node:test'
import assert from 'node:assert/strict'
import { inputs,preset,validate } from '../playground/projects.mjs'

test('1.0 saves migrate and custom components round-trip with pin checks',()=>{
  const original=preset('Night Light')
  delete original.wiring
  original.version=1
  const upgraded=validate(original)
  assert.equal(upgraded.wiring.A0,'A0')
  const wiring={...upgraded.wiring,A0:'A5',D2:'D12',D7:'D10',D8:'D11',D4:''}
  const sample=inputs(validate({...upgraded,wiring}))
  assert.equal(sample.analog.A5.value,854)
  assert.equal(sample.analog.A0,undefined)
  assert.equal(sample.digital.D12.value,false)
  assert.equal(sample.digital.D4,undefined)
  assert.equal(sample.distanceCm['D10:D11'].value,10)
  for(const A0 of ['D9','A6',null]) assert.throws(()=>validate({...upgraded,wiring:{...wiring,A0}}))
})

import { createRuntime } from '../index.mjs'
import * as catalog from '../playground/projects.mjs'

test('guided examples run with their own presets and include a repair exercise',()=>{
  const topics=new Set()
  for (const [name,source] of Object.entries(catalog.sketches)) {
    const lesson=catalog.lessons[name]
    assert.ok(lesson.goal && lesson.expected && lesson.challenge,name)
    topics.add(lesson.topic)
    const r=createRuntime({board:'uno-r3'})
    assert.equal(r.compile(source).success,true,name)
    r.setInputs(inputs(preset(name)))
    const frame=r.start()
    assert.equal(frame.fault,lesson.topic==='Repair'?'PIN_MISMATCH':null,name)
    assert.notEqual(r.tick(1000).status,'error',name)
  }
  for (const topic of ['Serial','Timing','Averaging','Repair','Thresholds']) assert.ok(topics.has(topic))
})

import { parseSeries, csv } from '../playground/plot-data.mjs'

test('plotting reads named and positional data, skips chatter and exports blanks for absent values',()=>{
  const points=parseSeries([
    {timestamp:0,text:'Boot 1 ready'},
    {timestamp:10,text:'Light = 854'},
    {timestamp:20,text:'Light:0, Dial:-2.5'},
    {timestamp:30,text:'42  3.5e1'},
    {timestamp:40,text:'=2+2'},
    {timestamp:50,text:'1e999'}
  ])
  assert.deepEqual(points.map(p=>p.timestamp),[10,20,30])
  assert.equal(csv(points),'time_ms,Light,Dial,Value 1,Value 2\r\n10,854,,,\r\n20,0,-2.5,,\r\n30,,,42,35')
})

test('project validation rejects assignments the bench cannot apply',()=>{
  const project=preset('Blink')
  for(const led of ['D2','D7','D8','D5']) assert.throws(()=>validate({...project,led}),/conflict/)
})
