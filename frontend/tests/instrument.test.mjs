import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createBuildState} from '../assembly/build-engine.mjs'
import {probe,shaft} from '../assembly/instrument.mjs'
test('partial contact attenuates reading, immersed probe retains lesson samples',()=>{
 assert.equal(probe(500,0),0);assert.equal(probe(500,65),500);assert.equal(probe(500,100),500);assert.ok(probe(500,30)<250)
})
test('travel limited, calibration survives reload; reject corrupt settings',()=>{
 assert.equal(shaft(.5,65),40);assert.equal(shaft(1,55),55)
 assert.equal(createBuildState({depth:74}).depth,74);assert.equal(createBuildState({travel:60}).travel,60);assert.equal(createBuildState({travel:-1}).travel,undefined)
})
