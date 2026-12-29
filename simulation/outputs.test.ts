import { expect, test } from "vitest"
import { nightLight, plantAlert, resolveOutputs, lamp } from "./index"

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
