import test from 'node:test'
import assert from 'node:assert/strict'
import {lessons} from '../../projects/lessons.mjs'
import {conditions} from '../controllers/conditions.mjs'

test('bench presets approximate each sample in slider order with the real slider',()=>{
  for(const project of lessons){
    const presets=conditions(project)
    assert.equal(presets.length,project.cases.length)
    presets.forEach(({setting,label,expected},i)=>{
      assert.ok(setting>=(project.min??0)&&setting<=project.max)
      const ref=project.cases.find(c=>c.label===label)
      assert.equal(ref.expected,expected)
      assert.ok(Math.abs(project.reading(setting)-ref.reading)<=(project.axis==='Room'?3:0))
      if(i)assert.ok(setting>presets[i-1].setting)
    })
  }
})
