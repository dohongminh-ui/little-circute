import { FAULTS, UNO_R3 } from '../../shared/contracts.mjs'

/** The board owns commanded levels. Physical connectivity belongs to the simulator. */
export class VirtualBoard {
  constructor(profile) {
    if ((profile?.id ?? profile) !== UNO_R3.id) throw new RangeError('Expected board uno-r3.')
    this.outputs = {}
    this.modes = {}
    this.servos = new Map()
    this.inputs = {}
    this.fault = null
  }

  read(channel, valid) {
    this.fault = channel?.fault || (valid(channel?.value) ? null : FAULTS.PIN_MISMATCH)
    return this.fault ? undefined : Number(channel.value)
  }

  release(pin, timestamp, transitions) {
    if (!this.outputs[pin]) return
    delete this.outputs[pin]
    transitions.push({ timestamp, pin, mode: 'released', value: null })
  }

  write(pin, mode, value, timestamp, transitions) {
    const previous = this.outputs[pin]
    if (previous?.mode === mode && previous.value === value) return
    this.outputs[pin] = { mode, value }
    transitions.push({ timestamp, pin, mode, value })
  }

  handle(request, timestamp, transitions) {
    const [pin, value] = request.args
    const key = 'D' + pin
    switch (request.name) {
      case 'analogRead': {
        const alias = UNO_R3.analog[pin >= UNO_R3.digital.length ? pin - UNO_R3.digital.length : pin]
        return this.read(this.inputs.analog?.[alias], n => Number.isInteger(n) && n >= 0 && n <= 1023)
      }
      case 'readCm':
        return this.read(this.inputs.distanceCm?.[key + ':D' + value], n => Number.isFinite(n) && n >= 0 && n <= 32767)
      case 'Servo.attach': {
        const previous = this.servos.get(request.receiver)
        if (previous && previous !== key) this.release(previous, timestamp, transitions)
        this.servos.set(request.receiver, key)
        this.modes[key] = 'OUTPUT'
        return request.receiver - 1
      }
      case 'Servo.write': {
        const attached = this.servos.get(request.receiver)
        if (attached) this.write(attached, 'servo', Math.trunc(pin), timestamp, transitions)
        return
      }
      case 'digitalRead': {
        const channel = this.inputs.digital?.[key]
        if (!channel && this.modes[key] === 'INPUT_PULLUP') {
          this.fault = null
          return 1
        }
        return this.read(channel, n => [false, true, 0, 1].includes(n))
      }
      case 'analogWrite':
        this.modes[key] = 'OUTPUT'
        this.write(key, 'pwm', Math.trunc(value), timestamp, transitions)
        return
      case 'pinMode':
        this.modes[key] = ['INPUT', 'OUTPUT', 'INPUT_PULLUP'][value]
        if (value !== 1) this.release(key, timestamp, transitions)
        return
      case 'digitalWrite':
        this.write(key, 'digital', Boolean(value), timestamp, transitions)
        return
      default: throw new Error('Unhandled operation ' + request.name)
    }
  }
}
