import { expect, expectTypeOf, test } from "vitest"
import { samples } from "./examples"
import type { SampleResult, SensorInput } from "./simulation"

test("zero is a valid reading and a missing signal has no reading", () => {
  expect(samples.zero).toEqual({ reading: 0, fault: null })
  expect(samples.missing).toEqual({ reading: null, fault: "PIN_MISMATCH" })
  expectTypeOf<{ reading: 0; fault: "PIN_MISMATCH" }>().not.toMatchTypeOf<SampleResult>()
  expectTypeOf<{ reading: null; fault: null }>().not.toMatchTypeOf<SampleResult>()
})

test("a sensor accepts either environmental or raw input", () => {
  expectTypeOf<{ raw: number }>().toMatchTypeOf<SensorInput>()
  expectTypeOf<{ value: number }>().toMatchTypeOf<SensorInput>()
  expectTypeOf<{ value: number; raw: number }>().not.toMatchTypeOf<SensorInput>()
})
