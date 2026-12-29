import { expect, test } from "vitest"
import { nightLight, plantAlert } from "./fixtures"
import { sample } from "./sample"
import { samples, brightRoom } from "../shared/examples"

test.each([[0,939],[11,854],[50,552],[85,281],[100,165]] as const)("brightness %i", (value, reading) => {
  for (const pin of ["A0","A1"] as const)
    expect(sample(nightLight(pin), pin, {lightSensor:{value}})).toEqual({reading, fault:null})
})
test("mismatch and disconnection", () => {
  expect(sample(nightLight(), "A0", brightRoom)).toEqual(samples.missing)
  expect(sample({...nightLight(), wires:[]}, "A1", {lightSensor:{raw:0}})).toEqual(samples.missing)
})
test("raw injection bypasses calibration and preserves zero", () => {
  expect(sample(nightLight(), "A1", {lightSensor:{raw:0}})).toEqual(samples.zero)
  expect(sample(plantAlert(), "A2", {soilSensor:{raw:200}}).reading).toBe(200)
})
