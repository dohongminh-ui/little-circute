import test from 'node:test'
import assert from 'node:assert/strict'
import {lessons} from '../../projects/lessons.mjs'
import {buildSchematic,checkConnections,detectPowerShort,nextBuildStep,renderSchematicSvg} from '../controllers/iot-guide.mjs'

test('buildSchematic produces accurate IRL plans for all 3 projects',()=>{
  const [lamp,plant,bin]=lessons
  assert.equal(buildSchematic(lamp,'A0').wires.length,5)
  assert.equal(buildSchematic(plant,'A2').wires.length,5)
  assert.equal(buildSchematic(bin,'D8').wires.length,7)
  assert.equal(buildSchematic(lamp,'A1').wires.find(w=>w.id==='sig').from,'A1')
})

test('checkConnections accepts electrically equivalent breadboard wiring and rejects shorts',()=>{
  const lamp=lessons[0]
  const sch=buildSchematic(lamp,'A0')
  // Wire via breadboard power rails and alternate column holes (f7..j7 share a strip)
  const links=[
    ['5V','Top + 1'],['Top + 5','i7'],
    ['GND1','g8'],
    ['A0','h9'],
    ['GND3','b18'],
    ['D9','c26']
  ]
  const checked=checkConnections(links,sch.wires)
  assert.equal(checked.every(w=>w.connected),true)
  // Shorting 5V to GND invalidates all connections
  const shorted=checkConnections([...links,['5V','GND2']],sch.wires)
  assert.equal(shorted.every(w=>!w.connected),true)
})

test('nextBuildStep walks IRL order: seat parts -> wire nets -> code -> test -> assemble',()=>{
  const lamp=lessons[0]
  const s1=nextBuildStep({
    project:lamp,
    unseated:[{key:'sensor',name:'Light sensor',pins:'f7..f9'}],
    links:[],sketch:{pin:'A0',op:'<',limit:600},rulePass:false,tested:false,built:false
  })
  assert.equal(s1.type,'seat')
  assert.equal(s1.partKey,'sensor')

  const s2=nextBuildStep({
    project:lamp,unseated:[],links:[],
    sketch:{pin:'A0',op:'<',limit:600},rulePass:false,tested:false,built:false
  })
  assert.equal(s2.type,'wire')
  assert.equal(s2.wire.from,'5V')

  const fullLinks=[['5V','j7'],['GND2','j8'],['A0','j9'],['GND1','a18'],['D9','a26']]
  const s3=nextBuildStep({
    project:lamp,unseated:[],links:fullLinks,
    sketch:{pin:'A0',op:'<',limit:600},rulePass:false,tested:false,built:false
  })
  assert.equal(s3.type,'sketch')

  const s4=nextBuildStep({
    project:lamp,unseated:[],links:fullLinks,
    sketch:{pin:'A0',op:'>',limit:600},rulePass:true,tested:false,built:false
  })
  assert.equal(s4.type,'test')

  const s5=nextBuildStep({
    project:lamp,unseated:[],links:fullLinks,
    sketch:{pin:'A0',op:'>',limit:600},rulePass:true,tested:true,built:false
  })
  assert.equal(s5.type,'assemble')
})

test('renderSchematicSvg outputs valid SVG with pin labels',()=>{
  const bin=lessons[2]
  const sch=buildSchematic(bin,'D8')
  const wires=checkConnections([['5V','j7']],sch.wires)
  const svg=renderSchematicSvg(sch,wires)
  assert.match(svg,/^<svg/)
  assert.match(svg,/UNO R3/)
  assert.match(svg,/BREADBOARD/)
  assert.match(svg,/✓ Red/)
  assert.match(svg,/○ Green/)
})

test('short guidance precedes seating and isolates the jumpers joining the rails',()=>{
  const links=[['5V','j7'],['A0','j9'],['g7','Top + 1'],['Top + 5','GND2']]
  const step=nextBuildStep({project:lessons[0],unseated:[{key:'sensor'}],links,sketch:{pin:'A0'}})
  assert.equal(step.type,'short')
  assert.equal(step.badge,'⚠ Short')
  assert.equal(step.title,'Power short: 5V connected to GND')
  assert.equal(step.connectedCount,0)
  assert.deepEqual(step.shortFault,{shorted:true,rails:['5V','GND'],offendingIndices:[0,2,3]})
  assert.deepEqual(detectPowerShort(links.slice(0,3)),{shorted:false,rails:null,offendingIndices:[]})
})

test('parallel shorts flag the affected net and both supply voltages are checked',()=>{
  const parallel=[['5V','GND1'],['D9','a26'],['5V','GND3']]
  assert.deepEqual(detectPowerShort(parallel).offendingIndices,[0,2])
  for(const rails of [['3V3','GND'],['5V','3V3']]){
    assert.deepEqual(detectPowerShort([rails]),{shorted:true,rails,offendingIndices:[0]})
  }
})
