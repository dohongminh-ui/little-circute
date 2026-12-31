const list = value => Array.isArray(value) ? value : []
const validIndex = length => i => Number.isInteger(i) && i >= 0 && i < length

export function createBuildState(savedHistory) {
  const saved = Array.isArray(savedHistory) ? {placed: savedHistory} : savedHistory ?? {}
  return {
    ...(Number.isInteger(saved.trim)&&saved.trim>=450&&saved.trim<=550?{trim:saved.trim}:{}),
    ...(Number.isInteger(saved.depth)&&saved.depth>=0&&saved.depth<=100?{depth:saved.depth}:{}),
    ...(Number.isInteger(saved.travel)&&saved.travel>=20&&saved.travel<=80?{travel:saved.travel}:{}),
    placed: [...list(saved.placed)],
    screws: {...saved.screws},
    wires: {...saved.wires},
    couplings: {...saved.couplings}
  }
}

export function sanitizeBuildState(parts, state) {
  state.placed = [...new Set(list(state.placed).filter(validIndex(parts.length)))]
  for (const key of ['screws', 'wires', 'couplings']) {
    const cleaned = {}
    for (const i of state.placed) {
      const items = parts[i][key] ?? []
      const valid = key === 'screws' ? validIndex(items.length) : id => items.some(item => item.id === id)
      const entries = list(state[key]?.[i]).filter(valid)
      if (entries.length) cleaned[i] = [...new Set(entries)]
    }
    state[key] = cleaned
  }
  return state
}

export function partComplete(part, state) {
  return state.placed.includes(part.index)
    && (part.screws ?? []).every((_, si) => (state.screws?.[part.index] ?? []).includes(si))
    && (part.wires ?? []).every(w => (state.wires?.[part.index] ?? []).includes(w.id))
    && (part.couplings ?? []).every(c => (state.couplings?.[part.index] ?? []).includes(c.id))
}

export function missingPrerequisite(parts, state, index) {
  return parts[index]?.needs?.find(i => !partComplete({...parts[i], index: i}, state))
}

export function allComplete(parts, state) {
  return parts.every((part, index) => partComplete({...part, index}, state))
}

export function pendingTask(parts, state) {
  for (const [partIndex, part] of parts.entries()) {
    if (!state.placed.includes(partIndex)) continue
    const {screws = [], wires = [], couplings = []} = part
    const tightened = (_, i) => state.screws?.[partIndex]?.includes(i)
    const screwIndex = screws.findIndex((s, i) => !tightened(s, i))
    if (screwIndex !== -1) return {
      kind: 'fasten', partIndex, part, screwIndex, done: screws.filter(tightened).length, total: screws.length
    }
    const wired = w => state.wires?.[partIndex]?.includes(w.id)
    const wire = wires.find(w => !wired(w))
    if (wire) return {
      kind: 'wire', partIndex, part, wire, done: wires.filter(wired).length, total: wires.length
    }
    const coupled = c => state.couplings?.[partIndex]?.includes(c.id)
    const coupling = couplings.find(c => !coupled(c))
    if (coupling) return {
      kind: 'couple', partIndex, part, coupling, done: couplings.filter(coupled).length, total: couplings.length
    }
  }
  return null
}

function addOnce(map, index, id) {
  const entries = map[index] ??= []
  if (entries.includes(id)) return false
  entries.push(id)
  return true
}

export function tightenScrew(state, partIndex, screwIndex) {
  return addOnce(state.screws ??= {}, partIndex, screwIndex)
}

export function connectInternalWire(state, partIndex, wireId) {
  return addOnce(state.wires ??= {}, partIndex, wireId)
}

export function coupleMechanism(state, partIndex, couplingId) {
  return addOnce(state.couplings ??= {}, partIndex, couplingId)
}

export function uncoupleMechanism(state, partIndex, couplingId) {
  const entries = state.couplings?.[partIndex] ?? []
  const index = entries.indexOf(couplingId)
  if (index === -1) return false
  entries.splice(index, 1)
  return true
}

export function undoLastBuildAction(parts, state) {
  if (!state.placed.length) return null
  const partIndex = state.placed.at(-1)
  const couplings = state.couplings?.[partIndex]
  const wires = state.wires?.[partIndex]
  const screws = state.screws?.[partIndex]
  if (couplings?.length) return {kind: 'couple', partIndex, couplingId: couplings.pop()}
  if (wires?.length) return {kind: 'wire', partIndex, wireId: wires.pop()}
  if (screws?.length) return {kind: 'fasten', partIndex, screwIndex: screws.pop()}
  state.placed.pop()
  return {kind: 'part', partIndex}
}

function servoMotion(active, coupled) {
  if (!coupled) return `${active ? '80°' : '0°'} (linkage uncoupled — lid stays shut)`
  return active ? '80° → Push-rod → Lid OPEN' : '0° hold → Lid CLOSED'
}

export function buildExecutionSteps(lesson, sketch, reading, active, {coupled = true} = {}) {
  const servo = lesson.actuator === 'servo'
  const {pin, op, limit} = sketch
  const expr = `${reading} ${op} ${limit} → ${active ? 'TRUE' : 'FALSE'}`
  return [
    {
      id: 'read', lineIndex: 0, phase: 'sensor', label: '1. Read sensor',
      detail: servo ? `The Uno times the echo on ${pin} and calculates a distance of ${reading} cm.`
        : `The Uno reads ${reading} from the ${lesson.sensor} on ${pin}.`
    },
    {
      id: 'compare', lineIndex: 1, phase: 'cpu', label: '2. Check rule', expr,
      boundaryNote: reading === limit ? `Boundary: ${reading} equals ${limit}, so strict "${op}" is FALSE.` : '',
      detail: `${expr}. The Uno runs the ${active ? 'if' : 'else'} branch.`
    },
    {
      id: 'actuate', lineIndex: active ? 2 : 4, phase: 'actuator', label: '3. Drive output', active, coupled,
      detail: servo ? `${lesson.output} PWM → Servo ${servoMotion(active, coupled)}`
        : `${lesson.output} goes ${active ? 'HIGH' : 'LOW'}, turning the LED ${active ? 'ON' : 'OFF'}.`
    }
  ]
}

const servoHeader = `#include <Servo.h>

Servo lidServo;

int readCm(int trigger, int echo) {
  digitalWrite(trigger, LOW);
  delayMicroseconds(2);
  digitalWrite(trigger, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigger, LOW);
  unsigned long us = pulseIn(echo, HIGH, 30000UL);
  return us ? us / 58 : 999; // Treat a missing echo as out of range.
}

`

export function formatLiveCode(lesson, sketch, reading, active, {coupled = true, activeStep = -1} = {}) {
  const isServo = lesson.actuator === 'servo'
  const {pin, op, limit} = sketch
  const pinNum = pin.replace(/^D/, '')
  const outNum = lesson.output.replace(/^D/, '')
  const steps = buildExecutionSteps(lesson, sketch, reading, active, {coupled})
  const read = isServo ? `int cm = readCm(7, ${pinNum});` : `int n = analogRead(${pin});`
  const condition = `if (${isServo ? 'cm' : 'n'} ${op} ${limit}) {`
  const on = isServo ? 'lidServo.write(80);' : `digitalWrite(${outNum}, HIGH);`
  const off = isServo ? 'lidServo.write(0);' : `digitalWrite(${outNum}, LOW);`
  const lines = [
    {text: `${read} // ${reading}${isServo ? ' cm' : ''}`, state: 'read'},
    {text: `${condition} // ${steps[1].expr}`, state: active ? 'true' : 'false'},
    {text: `  ${on} // ${lesson.output} ${isServo ? 'PWM 80°' : '5V'}`, state: active ? 'exec' : 'idle'},
    {text: '} else {', state: 'muted'},
    {text: `  ${off}  // ${lesson.output} ${isServo ? 'PWM 0° (hold)' : '0V'}`, state: active ? 'idle' : 'exec'},
    {text: '}', state: 'muted'}
  ]
  if (steps[activeStep]) lines[steps[activeStep].lineIndex].active = true
  const signalChain = isServo
    ? `HC-SR04 (${reading} cm) → Uno ${pin} → ${steps[2].detail}`
    : `${lesson.sensor} (${reading}) → Uno ${pin} → ${lesson.output} ${active ? '5V' : '0V'} → 220Ω → LED ${active ? 'ON' : 'OFF'}`
  const setup = isServo
    ? `pinMode(7, OUTPUT);
  pinMode(${pinNum}, INPUT);
  lidServo.attach(${outNum});
  lidServo.write(0);`
    : `pinMode(${pin}, INPUT);
  pinMode(${outNum}, OUTPUT);`
  const fullSketch = `${isServo ? servoHeader : ''}void setup() {
  ${setup}
}

void loop() {
  ${read}
  ${condition}
    ${on}
  } else {
    ${off}
  }
  delay(100);
}
`
  return {lines, signalChain, fullSketch, caption: 'Simplified live loop'}
}