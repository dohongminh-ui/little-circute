import { createRuntime } from './runtime.mjs'
import { createAVR } from '../avr/engine.mjs'

let runtime
self.onmessage = ({ data: { id, options, method, args } }) => {
  try {
    if (!runtime) {
      runtime = options?.engine==='avr' ? createAVR() : createRuntime(options)
      self.postMessage({ id })
      return
    }
    if (!Object.hasOwn(runtime, method)) throw Error('Unknown runtime method')
    self.postMessage({ id, result: runtime[method](...args) })
  } catch (error) {
    self.postMessage({ id, error: error.message })
  }
}
