import { createRuntime } from '../index.mjs'

const sketch = `int counter = 0;

void setup() {
  counter = 10;
}

void loop() {
  counter++;
}`

const runtime = createRuntime()
const upload = runtime.compile(sketch)
if (!upload.success) throw new Error(upload.diagnostics.map(d => d.message).join('\n'))

function show(state) {
  if (state.diagnostic) throw new Error(state.diagnostic.message)
  const label = state.cycles ? `Loop ${state.cycles}` : 'After setup'
  console.log(`${label}: counter = ${runtime.getVariables().counter}`)
}

show(runtime.start())
for (let i = 0; i < 3; i++) show(runtime.stepLoop())
