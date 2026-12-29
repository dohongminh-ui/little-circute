import { expect, test } from "vitest"
import { connectedPin } from "./connections"
import { lightSensor, nightLight } from "./fixtures"

test("lookup follows rewiring and either endpoint order", () => {
  const c = nightLight()
  expect(connectedPin(c, lightSensor)).toBe("A1")
  expect(connectedPin(nightLight("A0"), lightSensor)).toBe("A0")
  expect(connectedPin({...c, wires: c.wires.map(([a,b]) => [b,a])}, lightSensor)).toBe("A1")
  expect(connectedPin({...c, wires: []}, lightSensor)).toBeUndefined()
  expect(connectedPin({...c, board: {id:"uno", pins:{A1:"digitalOutput"}}}, lightSensor)).toBeUndefined()
})
