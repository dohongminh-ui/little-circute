import { expect, test } from "vitest"
import { nightLight, plantAlert, resolveOutputs, lamp } from "./index.ts"

test.each([true,false])("LED state %s follows only its own pin", on => {
  expect(resolveOutputs(nightLight(), {D9:on})).toEqual({lamp:{on}})
  for (const D9 of [true,false])
    expect(resolveOutputs(plantAlert(), {D6:on,D9})).toEqual({warningLed:{on}})
})
test("absent writes and disconnected devices are off", () => {
  expect(resolveOutputs(nightLight(), {})).toEqual({lamp:{on:false}})
  expect(resolveOutputs({...nightLight(), wires:[]}, {D9:true})).toEqual({lamp:{on:false}})
})
test("independent outputs by arbitrary IDs", () => {
  const c = nightLight()
  expect(resolveOutputs({...c, components:[...c.components,{...lamp,id:"other"}],
    wires:[...c.wires,[{componentId:"other",terminal:"IN"},{componentId:"uno",terminal:"D6"}]]
  }, {D6:true,D9:false})).toEqual({lamp:{on:false},other:{on:true}})
})

test("large circuits ignore invalid terminals and preserve arbitrary device IDs", () => {
  const ids = ["__proto__", "constructor", ...Array.from({length:126}, (_,i) => "lamp"+i)]
  const components = ids.map(id => ({...lamp, id}))
  const wires = components.flatMap(({id}, i) => ["wrong", "IN"].map(terminal =>
    [{componentId:id, terminal}, {componentId:"uno", terminal:i % 2 ? "D6" : "D9"}] as const))
  const circuit = {...nightLight(), components, wires}
  const states = resolveOutputs(circuit, {D9:true})
  expect(Object.keys(states)).toHaveLength(ids.length)
  expect(Object.getPrototypeOf(states)).toBe(Object.prototype)
  ids.forEach((id, i) => expect(states[id]?.on).toBe(i % 2 === 0))
  wires.length = 0
  expect(Object.values(resolveOutputs(circuit, {D9:true, D6:true})).every(s => !s.on)).toBe(true)
})
