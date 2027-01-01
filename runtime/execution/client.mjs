import { createRuntime } from './runtime.mjs'

function spawn() {
  return new Worker(new URL('./worker-entry.mjs', import.meta.url), { type: 'module' })
}

/** One client per project. Fall back only before the worker has accepted a sketch. */
export function createRuntimeClient(options = { board: 'uno-r3' }, factory = spawn) {
  let mode = 'starting'
  let worker
  let local
  let sequence = 0
  const pending = new Map()

  function send(payload) {
    return new Promise((resolve, reject) => {
      const id = sequence++
      pending.set(id, { resolve, reject })
      try {
        worker.postMessage({ id, ...payload })
      } catch (error) {
        pending.delete(id)
        reject(error)
      }
    })
  }

  function close() {
    mode = 'closed'
    if (worker) {
      worker.onmessage = worker.onerror = null
      worker.terminate()
      worker = null
    }
    local = null
    for (const job of pending.values()) job.reject(Error('Runtime closed'))
    pending.clear()
  }

  async function init() {
    try {
      worker = factory()
      worker.onmessage = ({ data }) => {
        const job = pending.get(data.id)
        if (!job) return
        pending.delete(data.id)
        if (data.error) job.reject(Error(data.error))
        else job.resolve(data.result)
      }
      worker.onerror = () => {
        if (mode === 'starting') pending.get(0)?.reject(Error('Worker unavailable'))
        else close()
      }
      await send({ options })
      if (mode !== 'closed') mode = 'worker'
    } catch {
      if (mode === 'closed') return
      const fallback=options?.engine==='avr' ? (await import('../avr/engine.mjs')).createAVR : createRuntime
      if(mode==='closed') return
      close()
      local = fallback(options)
      mode = 'fallback'
    }
  }

  const ready = init()
  return {
    get mode() { return mode },
    async call(method, ...args) {
      await ready
      if (mode === 'closed') throw Error('Runtime closed')
      if (worker) return send({ method, args })
      if (!Object.hasOwn(local, method)) throw Error('Unknown runtime method')
      return local[method](...args)
    },
    close
  }
}
