import { expect, test } from "vitest"
import { nightLight, plantAlert, sample, resolveOutputs } from "./index.ts"
import { rawMoisture, brightRoom } from "../shared/examples"

test("alternating projects use the same API without retaining state", () => {
  for (let i = 0; i < 3; i++) {
    const light = nightLight()
    const bright = sample(light, "A1", brightRoom)
    expect(bright.reading).toBe(281)
    expect(resolveOutputs(light, {D9:bright.reading !== null && bright.reading > 600}).lamp?.on).toBe(false)
    const plant = plantAlert()
    const soil = sample(plant, "A2", rawMoisture)
    expect(soil).toEqual({reading:200,fault:null})
    expect(resolveOutputs(plant, {D6:true})).toEqual({warningLed:{on:true}})
    const dark = sample(light, "A1", {lightSensor:{value:11}})
    expect(dark.reading).toBe(854)
    expect(resolveOutputs(light, {D9:dark.reading !== null && dark.reading > 600}).lamp?.on).toBe(true)
  }
})

test("combined circuits pick the right sensor and immediately follow a moved lead", () => {
  const light = nightLight()
  const plant = plantAlert()
  const wires = [...light.wires, ...plant.wires]
  const circuit = { ...light, components: [...light.components, ...plant.components], wires }
  const environment = { ...brightRoom, ...rawMoisture }
  expect(sample(circuit, "A2", environment).reading).toBe(200)
  expect(sample(circuit, "A1", environment).reading).toBe(281)
  wires[0] = [{componentId:"uno", terminal:"A0"}, {componentId:"lightSensor", terminal:"AO"}]
  expect(sample(circuit, "A1", environment).fault).toBe("PIN_MISMATCH")
  expect(sample(circuit, "A0", environment).reading).toBe(281)
  expect(resolveOutputs(circuit, { D6:true })).toEqual({ lamp:{on:false}, warningLed:{on:true} })
})
