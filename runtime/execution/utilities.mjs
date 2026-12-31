import { convert, promote } from '../language/numeric.mjs'
import { SemanticError } from '../language/semantic-errors.mjs'

/** Return a per-sketch utility dispatcher. Board-dependent calls return null. */
export function createUtilities() {
  let seed = 1
  return function evaluate(signature, args, node) {
    const [a, b, c, d, e] = args.map(arg => arg.constant)
    let value
    switch (signature.name) {
      case 'abs': value = Math.abs(a); break
      case 'min': value = Math.min(a, b); break
      case 'max': value = Math.max(a, b); break
      case 'constrain': value = Math.min(c, Math.max(b, a)); break
      case 'sqrt': value = Math.sqrt(a); break
      case 'pow': value = Math.pow(a, b); break
      case 'round': value = Math.sign(a) * Math.round(Math.abs(a)); break
      case 'map': {
        const [x, from, to, low, high] = [a, b, c, d, e].map(n => convert('long', n, node))
        if (from === to) throw new SemanticError(node, 'E_DIV_ZERO', 'Use distinct input endpoints for map().')
        const checked = n => convert('long', n, node)
        const product = checked(checked(x - from) * checked(high - low))
        value = checked(product / checked(to - from)) + low
        break
      }
      case 'randomSeed':
        seed = Math.trunc(a) >>> 0
        return { dataType: 'void' }
      case 'random': {
        const low = b === undefined ? 0 : Math.trunc(a)
        const high = Math.trunc(b ?? a)
        // Reproducible educational sequence, independent of browser randomness.
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
        value = low + Math.floor(seed / 4294967296 * Math.max(0, high - low))
        break
      }
      default: return null
    }
    const dataType = signature.dataType === 'numeric'
      ? args.reduce((x, y) => ({ dataType: promote(x, y) })).dataType
      : signature.dataType
    return { dataType, constant: convert(dataType, value, node) }
  }
}
