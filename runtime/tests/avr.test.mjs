import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRuntime } from '../index.mjs'
import { createRuntimeClient } from '../execution/client.mjs'

test('blocked worker preserves the AVR API',async()=>{
  const client=createRuntimeClient({engine:'avr'},()=>{throw Error('blocked')})
  await client.call('load',read('Blink'))
  assert.equal((await client.call('tick',10)).outputs.D13,true)
  client.close()
})
import { createAVR, parseHex } from '../avr/engine.mjs'

const read = (name,ext='hex') => readFileSync(new URL('../avr/firmware/'+name+'.'+ext,import.meta.url),'utf8')
function boot(name) {
  const avr=createAVR()
  avr.load(read(name))
  return avr
}
function interpreter(name) {
  const r=createRuntime({board:'uno-r3'})
  assert.equal(r.compile(read(name,'ino')).success,true)
  return r
}

test('HEX checks record framing, addresses, overlap, size, entry and EOF',()=>{
  const word=':020000000C945E\n', end=':00000001FF'
  assert.equal(parseHex(':020000040000FA\n'+word+end)[0],0x940c)
  for(const invalid of ['','X'.repeat(140000),word,word+word+end,word+end+'\n'+word,
    end,':020000000C945F\n'+end,':010000000C945E\n'+end,':020000040001F9\n'+word+end,
    ':028000000C94DE\n'+end,':00000006FA\n'+end,':ZZ']) assert.throws(()=>parseHex(invalid))
})
test('Blink transitions agree within 2 ms and failed reload preserves CPU',()=>{
  const a=boot('Blink'), r=interpreter('Blink')
  r.start()
  assert.throws(()=>a.tick(1000))
  assert.equal(a.tick(10).outputs.D13,true)
  assert.throws(()=>a.load('bad'))
  for(let i=0;i<49;i++) a.tick(20)
  const edge=a.tick(20).edges.find(e=>e.pin==='D13'&&!e.value)
  const expected=r.tick(1010).transitions[0]
  assert.equal(edge.value,expected.value)
  assert.ok(Math.abs(edge.timestamp-expected.timestamp)<2)
  assert.equal(a.reset().cycles,0)
})
test('both engines agree on Night Light D9 and AVR serial reports each ADC code',()=>{
  for(const value of [281,511,600,601,854]) {
    const a=boot('NightLight'),r=interpreter('NightLight')
    r.setInputs({analog:{A0:{value}}})
    r.start()
    const f=a.tick(10,{A0:value})
    assert.equal(f.outputs.D9,value>600)
    assert.equal(f.outputs.D9,r.tick(10).outputs.D9.value)
    assert.equal(f.serial.trim(),String(value))
  }
})
test('timer PWM, servo pulses and rising edge interrupt',()=>{
  const fade=boot('Fade'),servo=boot('ServoPulse'),button=boot('Interrupt')
  const pwm=fade.tick(20,{A1:512}).pulses.D6
  assert.ok(Math.abs(pwm.high/pwm.period-0.5)<0.02)
  for(let i=0;i<4;i++) servo.tick(20,{A0:512})
  const pulse=servo.tick(20).pulses.D9
  assert.ok(Math.abs(pulse.period-20000)<2 && Math.abs(pulse.high-1500)<3)
  assert.equal(button.tick(1).outputs.D13,false)
  assert.equal(button.tick(1,{D2:true}).outputs.D13,true)
  assert.equal(button.tick(1,{D2:false}).outputs.D13,true)
  assert.equal(button.tick(1,{D2:true}).outputs.D13,false)
})
