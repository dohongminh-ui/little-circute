import test from 'node:test'
import assert from 'node:assert/strict'
import {repairNotes,repairHint} from '../controllers/repair-notes.mjs'
import {lessons} from '../../projects/lessons.mjs'

test('night report reflects the chosen input and the measured bright and dark readings',()=>{
  const report=repairNotes(lessons[0],{pin:'A1',op:'>',limit:650},[281,916])
  assert.match(report.rule,/A1 reads above 650/)
  assert.deepEqual(report.rows,[['Bright','281','Light off'],['Dark','916','Light on']])
})
test('a zero moisture reading remains a real reading',()=>{
  const report=repairNotes(lessons[1],{pin:'A2',op:'<',limit:300},[0,500])
  assert.deepEqual(report.rows,[['Dry','0','Light on'],['Wet','500','Light off']])
})
test('bin recap uses degrees and actual hand distances',()=>{
  const report=repairNotes(lessons[2],{pin:'D8',op:'<',limit:20},[5,74])
  assert.deepEqual(report.rows,[['Near','5 cm','Open · 80°'],['Far','74 cm','Closed · 0°']])
})
test('help distinguishes missing signals from zero before giving the wire hint',()=>{
  const issue={project:lessons[0],circuit:{fault:'No signal on A0',sensor:false}}
  assert.match(repairHint({...issue,level:1}),/Zero/)
  assert.match(repairHint({...issue,level:2}),/yellow/)
})
test('sample comparisons use the lesson cases when a reading is missing',()=>{
  const report=repairNotes(lessons[1],{pin:'A2',op:'<',limit:250},null)
  assert.deepEqual(report.rows,[['Dry','200','Light on'],['Wet','500','Light off']])
})
