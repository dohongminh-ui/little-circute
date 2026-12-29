import type { DeviceStates, Environment, SampleResult, Writes } from "./simulation"

export const brightRoom = { lightSensor: { value: 85 } } satisfies Environment
export const rawMoisture = { soilSensor: { raw: 200 } } satisfies Environment

export const samples = {
  bright: { reading: 281, fault: null },
  missing: { reading: null, fault: "PIN_MISMATCH" },
  zero: { reading: 0, fault: null }
} satisfies Record<string, SampleResult>

export const lampHigh = { D9: true } satisfies Writes
export const lampOn = { lamp: { on: true } } satisfies DeviceStates
