import test from 'node:test'
import assert from 'node:assert/strict'
import { Worker } from 'node:worker_threads'
import { createRuntimeClient } from '../execution/client.mjs'

function spawn() {
  const worker = new Worker(new URL('./fixtures/worker.mjs', import.meta.url))
  worker.on('message', data => worker.onmessage?.({ data }))
  worker.on('error', error => worker.onerror?.(error))
  return worker
}

test('worker load failure falls back and closing during startup cancels pending work', async () => {
  const failed = { postMessage() { queueMicrotask(() => this.onerror()) }, terminate() {} }
  const client = createRuntimeClient({ board:'uno-r3' }, () => failed)
  assert.equal(await client.call('getTime'), 0)
  assert.equal(client.mode, 'fallback')
  client.close()
  const pending = createRuntimeClient(undefined, () => ({ postMessage() {}, terminate() {} }))
  const result = pending.call('getTime')
  pending.close()
  await assert.rejects(result, /closed/)
})

for (const [name, factory] of [['worker', spawn], ['fallback', () => { throw Error('blocked') }]]) {
  test(name + ' executes the same bounded board API and releases its instance', async t => {
    const client = createRuntimeClient({ board:'uno-r3' }, factory)
    t.after(() => client.close())
    const call = client.call
    const result = await call('compile','void setup(){delay(20);} void loop(){digitalWrite(9,HIGH);}')
    assert.ok(result.success)
    assert.equal(client.mode, name)
    await call('start')
    assert.equal((await call('tick',20)).outputs.D9.value, true)
    await assert.rejects(call('tick',-1), /nonnegative/)
    await assert.rejects(call('constructor'), /Unknown/)
    client.close()
    await assert.rejects(call('getTime'), /closed/)
  })
}
