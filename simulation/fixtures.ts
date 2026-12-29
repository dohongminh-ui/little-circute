import type { Board, Circuit, Component } from "../shared/simulation"

export const uno: Board = {
  id: "uno",
  pins: {
    A0: "analogInput", A1: "analogInput", A2: "analogInput",
    D6: "digitalOutput", D9: "digitalOutput"
  }
}

export const lightSensor: Component = {
  id: "lightSensor", kind: "sensor", terminal: "AO",
  toReading: b => Math.round(939 - 774 * b / 100)
}
export const soilSensor: Component = {
  id: "soilSensor", kind: "sensor", terminal: "AO",
  toReading: value => value // Already in raw units
}
export const lamp: Component = { id: "lamp", kind: "led", terminal: "IN" }
export const warningLed: Component = { id: "warningLed", kind: "led", terminal: "IN" }

function circuit(sensor: Component, input: string, led: Component, output: string): Circuit {
  return {
    board: uno, components: [sensor, led],
    wires: [
      [{ componentId: sensor.id, terminal: sensor.terminal }, { componentId: uno.id, terminal: input }],
      [{ componentId: uno.id, terminal: output }, { componentId: led.id, terminal: led.terminal }]
    ]
  }
}

export const nightLight = (pin: "A0" | "A1" = "A1") => circuit(lightSensor, pin, lamp, "D9")
export const plantAlert = () => circuit(soilSensor, "A2", warningLed, "D6")
