export type ComponentId = string
export type Pin = string

export interface Board {
  readonly id: ComponentId
  readonly pins: Readonly<Record<Pin, "analogInput" | "digitalOutput">>
}

export type Component =
  | { readonly id: ComponentId; readonly kind: "sensor"; readonly terminal: string;
      readonly toReading: (value: number) => number }
  | { readonly id: ComponentId; readonly kind: "led"; readonly terminal: string }

export interface Endpoint {
  readonly componentId: ComponentId
  readonly terminal: string
}

export type Wire = readonly [Endpoint, Endpoint]

export interface Circuit {
  readonly board: Board
  readonly components: readonly Component[]
  readonly wires: readonly Wire[]
}

export type SensorInput =
  | { readonly value: number; readonly raw?: never }
  | { readonly raw: number; readonly value?: never }

export type Environment = Readonly<Record<ComponentId, SensorInput>>
export type SampleResult =
  | { readonly reading: number; readonly fault: null }
  | { readonly reading: null; readonly fault: "PIN_MISMATCH" }

export type Writes = Readonly<Record<Pin, boolean>>
export type DeviceStates = Readonly<Record<ComponentId, { readonly on: boolean }>>

export interface Simulation {
  sample(circuit: Circuit, inputPin: Pin, environment: Environment): SampleResult
  resolveOutputs(circuit: Circuit, writes: Writes): DeviceStates
}
