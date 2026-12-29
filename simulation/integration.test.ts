import { expect, test } from "vitest"
import { nightLight, plantAlert, sample, resolveOutputs } from "./index"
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
