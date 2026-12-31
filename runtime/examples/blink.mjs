import { createRuntime } from '../index.mjs'

const board = createRuntime({ board: 'uno-r3' })
const upload = board.compile(`
  void setup() { pinMode(13, OUTPUT); }
  void loop() {
    digitalWrite(13, HIGH);
    delay(1000);
    digitalWrite(13, LOW);
    delay(1000);
  }
`)
if (!upload.success) throw Error(upload.diagnostics[0].message)

let state = board.start()
for (let i = 0; i < 5; i++) {
  if (i) state = board.tick(500)
  console.log(state.timestamp, 'ms', state.outputs.D13.value ? 'HIGH' : 'LOW')
}
