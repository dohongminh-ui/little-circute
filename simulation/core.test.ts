import { expect, test } from "vitest"
import { nightLight, plantAlert } from "./fixtures"

test("fixtures use named endpoints on supported pins", () => {
  for (const c of [nightLight(), nightLight("A0"), plantAlert()]) {
    expect(c.wires).toHaveLength(2)
    for (const endpoint of c.wires.flat()) {
      if (endpoint.componentId === c.board.id)
        expect(c.board.pins[endpoint.terminal]).toBeDefined()
      else expect(c.components.find(x => x.id === endpoint.componentId)?.terminal).toBe(endpoint.terminal)
    }
  }
})
