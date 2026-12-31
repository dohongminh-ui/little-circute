import { FIXTURES } from '../../shared/fixtures.mjs'
import { runScenario } from '../adapters/simulation.mjs'
import { distanceKey } from '../hardware/uno.mjs'
import { lampSketch, plantSketch, binSketch } from './projects.mjs'

for (const [fixture, source] of [
  [FIXTURES.nightLight, lampSketch],
  [FIXTURES.plantAlert, plantSketch],
  [FIXTURES.smartBin, binSketch]
]) {
  const { working, outputId, outputPin, contacts } = fixture
  const circuit = { ...fixture, links: working.links }
  const samples = working.cases.map(({ environment }, i) => ({ timestamp: i * 100, environment }))
  const rows = []
  for (const frame of runScenario({ circuit, source, samples })) {
    if (frame.status === 'error') throw Error(frame.diagnostics[0].message)
    if (frame.reason === 'budget') continue
    const pin = working.program.inputPin
    const channel = contacts.trigger
      ? frame.input.distanceCm[distanceKey(contacts.triggerPin, pin)]
      : frame.input.analog[pin]
    const command = frame.outputs[outputPin]
    rows.push({
      ms: frame.timestamp,
      [pin]: channel.value,
      [outputPin]: command ? command.mode + ' ' + command.value : 'waiting',
      [outputId]: frame.devices[outputId].on ?? 'unresolved',
      fault: frame.fault ?? 'none'
    })
  }
  console.log(fixture.projectId)
  console.table(rows)
}
