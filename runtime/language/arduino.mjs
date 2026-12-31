import { UNO_R3 } from '../../shared/contracts.mjs'
import { SemanticError } from './semantic-errors.mjs'
import { pwmPins } from '../hardware/uno.mjs'

// Signatures describe the educational subset. Hardware behavior belongs to the runtime.
function signature(name, dataType, minArgs, maxArgs = minArgs) {
  return { type: 'Builtin', name, dataType, minArgs, maxArgs }
}

const functions = [
  signature('pinMode', 'void', 2),
  signature('digitalWrite', 'void', 2),
  signature('digitalRead', 'int', 1),
  signature('analogWrite', 'void', 2),
  signature('analogRead', 'int', 1),
  signature('readCm', 'int', 2),
  signature('millis', 'unsigned long', 0),
  signature('delay', 'void', 1),
  signature('randomSeed', 'void', 1),
  signature('random', 'long', 1, 2),
  signature('map', 'long', 5),
  signature('round', 'long', 1),
  signature('pow', 'float', 2),
  signature('sqrt', 'float', 1),
  signature('abs', 'numeric', 1),
  signature('min', 'numeric', 2),
  signature('max', 'numeric', 2),
  signature('constrain', 'numeric', 3)
]

const methods = [
  signature('Servo.attach', 'byte', 1),
  signature('Servo.write', 'void', 1),
  signature('Serial.begin', 'void', 1),
  { ...signature('Serial.print', 'unsigned int', 1, 2), acceptsText: true },
  { ...signature('Serial.println', 'unsigned int', 0, 2), acceptsText: true }
]

const digital = UNO_R3.digital.map(name => Number(name.slice(1)))
const analog = UNO_R3.analog.flatMap((_, index) => [index, digital.length + index])
const pinsByCall = new Map([
  ['pinMode', [digital]], ['digitalWrite', [digital]], ['digitalRead', [digital]],
  ['analogRead', [analog]], ['analogWrite', [pwmPins]], ['readCm', [digital, digital]],
  ['Servo.attach', [digital]]
])

/** Check static Uno capabilities only. The electronics simulator owns connectivity. */
export function checkHardware(name, nodes, args) {
  if (name === 'Serial.begin' && (args[0].dataType === 'float' || args[0].constant <= 0)) {
    throw new SemanticError(nodes[0], 'E_BAUD', 'Choose a positive whole-number baud rate.')
  }
  const pins = pinsByCall.get(name) ?? []
  pins.forEach((allowed, i) => {
    if (args[i].dataType === 'float') {
      throw new SemanticError(nodes[i], 'E_INTEGER', 'Use a whole-number pin.')
    }
    if (args[i].constant !== undefined && !allowed.includes(args[i].constant)) {
      throw new SemanticError(nodes[i], 'E_PIN', `Unsupported pin for ${name}. Choose from ${allowed.join(', ')}.`)
    }
  })
  if (name === 'pinMode' && args[1].constant !== undefined && ![0, 1, 2].includes(args[1].constant)) {
    throw new SemanticError(nodes[1], 'E_PIN_MODE', 'Use INPUT, INPUT_PULLUP or OUTPUT.')
  }
  if (name === 'analogWrite' || name === 'Servo.write') {
    const index = name === 'analogWrite' ? 1 : 0
    const max = index === 1 ? 255 : 180
    const value = args[index].constant
    if (value < 0 || value > max) {
      throw new SemanticError(nodes[index], 'E_OUTPUT_RANGE', `Choose a value between 0 and ${max}.`)
    }
  }
}

/** Resolve a supported device method without calling it. */
export function methodFor(receiver, property) {
  const name = `${receiver}.${property}`
  return methods.find(method => method.name === name)
}

/** Build a private symbol table for each independent analysis. */
export function arduinoSymbols() {
  const symbols = new Map(functions.map(fn => [fn.name, fn]))
  symbols.set('Serial', { dataType: 'Serial' })
  const constants = { INPUT: 0, OUTPUT: 1, INPUT_PULLUP: 2, HIGH: 1, LOW: 0 }
  const pins = [...UNO_R3.digital, ...UNO_R3.analog]
  pins.forEach((name, index) => { constants[name] = index })
  for (const [name, constant] of Object.entries(constants)) {
    symbols.set(name, { dataType: 'int', qualifiers: ['const'], constant })
  }
  return symbols
}
