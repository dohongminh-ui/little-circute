// Agreed shared contracts between Frontend (Minh), Simulation (Member 2),
// Runtime (Member 3), and Backend (Member 4).

export const FAULTS=Object.freeze({
  PIN_MISMATCH:'PIN_MISMATCH',
  SUPPLY_SHORT:'SUPPLY_SHORT',
  SENSOR_POWER_MISSING:'SENSOR_POWER_MISSING',
  TRIGGER_DISCONNECTED:'TRIGGER_DISCONNECTED',
  OUTPUT_PATH_OPEN:'OUTPUT_PATH_OPEN',
  INVALID_PROGRAM:'INVALID_PROGRAM',
  WRONG_RULE:'WRONG_RULE'
})

export const UNO_R3=Object.freeze({
  id:'uno-r3',
  analog:['A0','A1','A2','A3','A4','A5'],
  digital:['D0','D1','D2','D3','D4','D5','D6','D7','D8','D9','D10','D11','D12','D13'],
  power:['5V','3V3','VIN'],
  ground:['GND1','GND2','GND3'],
  readingMin:0,
  readingMax:1023,
  ops:['<','>']
})

export function isValidInputPin(pin,board=UNO_R3){
  return board.analog.includes(pin)||board.digital.includes(pin)
}

export function isValidOutputPin(pin,board=UNO_R3){
  return board.digital.includes(pin)
}
