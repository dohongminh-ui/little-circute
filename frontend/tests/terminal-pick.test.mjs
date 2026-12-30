import test from 'node:test'
import assert from 'node:assert/strict'
import {mountTerminals} from '../assembly/terminal-pick.js'

// Minimal DOM for the dependency-free Node suite.
class Element {
  ownerDocument = {createElement: tag => new Element(tag)}
  children = []
  attributes = {}
  constructor(tag) { this.tag = tag }
  replaceChildren(...nodes) { this.children = nodes }
  append(...nodes) { this.children.push(...nodes) }
  setAttribute(key, value) { this.attributes[key] = String(value) }
  click() { if (!this.disabled) this.onclick() }
  all() { return [this, ...this.children.flatMap(node => node.all())] }
}

const red = {id:'supply', color:'Red', from:'Battery +', to:'Board VCC'}
const black = {id:'return', color:'Black', from:'Battery −', to:'Board GND'}
function setup(done = []) {
  const host = new Element('div'), calls = []
  const {pick} = mountTerminals(host, [red, black], done, wire => calls.push(wire))
  const button = label => host.all().find(n => n.tag === 'button' && n.textContent === label)
  const status = () => host.all().find(n => n.attributes.role === 'status').textContent
  return {pick, calls, button, status, host}
}

test('projected leads connect in reverse order only after two distinct ends', () => {
  const {pick, calls} = setup()
  pick(red.id, 'to')
  pick(red.id, 'to')
  assert.deepEqual(calls, [])
  pick(red.id, 'from')
  assert.deepEqual(calls, [red])
  assert.equal(calls[0], red)
})

test('named panel buttons share selection with projected leads without revealing a target', () => {
  const {pick, calls, button, status} = setup()
  assert.match(status(), /either end/i)
  const start = button(red.from)
  assert.equal(start.type, 'button')
  assert.match(start.attributes['aria-label'], /Red.*Battery \+/)
  start.click()
  assert.equal(start.attributes['aria-pressed'], 'true')
  assert.ok(!status().includes(red.to))
  pick(red.id, 'to')
  pick(black.id, 'to')
  button(black.from).click()
  assert.deepEqual(calls, [red, black])
})

test('wrong pair stays visible until Undo removes the last pick', () => {
  const {pick, calls, button, status} = setup()
  pick(red.id, 'from')
  button(black.to).click()
  pick(red.id, 'to')
  assert.deepEqual(calls, [])
  assert.match(status(), /Battery \+.*Board GND.*different/i)
  for (const label of [red.from, black.to]) assert.equal(button(label).attributes['aria-pressed'], 'true')
  button('Undo').click()
  assert.equal(button(black.to).attributes['aria-pressed'], 'false')
  button(red.to).click()
  assert.deepEqual(calls, [red])
  pick(black.id, 'to')
  button('Undo').click()
  assert.match(status(), /either end/i)
})

test('saved and newly completed wires ignore further picks without editing parent state', () => {
  const done = Object.freeze([red.id])
  const {pick, calls, button, status} = setup(done)
  assert.equal(button(red.from).disabled, true)
  for (const id of [red.id, 'unknown', black.id, black.id]) {
    pick(id, 'from')
    pick(id, 'to')
  }
  assert.deepEqual(calls, [black])
  assert.equal(button(black.to).disabled, true)
  assert.match(status(), /all.*connected/i)
})

test('panel scopes its scroll limit and distinguishes mismatches from a neutral selection', () => {
  const {host, pick} = setup()
  const css = host.all().find(n => n.tag === 'style')?.textContent || ''
  assert.match(css, /\.terminal-pick\s*\{[^}]*max-height:[^}]*overflow-y:\s*auto/)
  const panel = host.children.at(-1)
  pick(red.id, 'from')
  assert.equal(panel.attributes['data-mismatch'], 'false')
  pick(black.id, 'from')
  assert.equal(panel.attributes['data-mismatch'], 'true')
})
test('two labeled connections to a common bus are interchangeable',()=>{
  const calls=[],a={...black,to:'Common GND bus'},b={id:'led',color:'Grey',from:'Cathode',to:a.to}
  const {pick}=mountTerminals(new Element('div'),[a,b],[],w=>calls.push(w.id))
  pick(b.id,'to');pick(a.id,'from');assert.deepEqual(calls,[a.id])
})
