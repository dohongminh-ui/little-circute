import { SemanticError } from './semantic-errors.mjs'

const predicates = new Set(['<', '>', '<=', '>=', '==', '!=', '&&', '||'])
const widths = { char: 8, byte: 8, int: 16, 'unsigned int': 16, long: 32, 'unsigned long': 32 }
const signed = type => type.replace(/^signed /, '')
const unsigned = type => type.startsWith('unsigned') || type === 'byte'

function promoted(type) {
  return ['bool', 'byte', 'char'].includes(type) ? 'int' : signed(type)
}

/** Common arithmetic type after Uno integer promotions. */
export function promote(a, b) {
  const pair = [promoted(a.dataType), promoted(b.dataType)]
  return ['float', 'unsigned long', 'long', 'unsigned int', 'int'].find(type => pair.includes(type))
}

/** Convert a known scalar to its destination width. Dynamic values stay unknown. */
export function convert(type, value, node) {
  if (value === undefined) return undefined
  if (type === 'bool') return Number(Boolean(value))
  if (type === 'float') return Math.fround(value)
  const modulus = 2 ** widths[signed(type)]
  const n = Math.trunc(value)
  if (unsigned(type)) return ((n % modulus) + modulus) % modulus
  if (n < -modulus / 2 || n >= modulus / 2) {
    throw new SemanticError(node, 'E_OVERFLOW', 'This value exceeds the signed ' + type + ' range.')
  }
  return n
}

/** Decode escapes already validated by the lexer for a string or character. */
export function decodeQuoted(raw) {
  const escapes = { n: '\n', r: '\r', t: '\t', a: '\x07', b: '\b', v: '\v', f: '\f', 0: '\0' }
  return raw.slice(1, -1).replace(/\\(.)/g, (_, ch) => escapes[ch] ?? ch)
}

/** Resolve raw literal spelling without evaluating JavaScript source. */
export function literal(node) {
  if (node.kind === 'STRING') return { dataType: 'string' }
  if (node.kind === 'BOOLEAN') return { dataType: 'bool', constant: Number(node.raw === 'true') }
  if (node.kind === 'CHAR') {
    const value = decodeQuoted(node.raw).charCodeAt(0)
    if (value > 255) throw new SemanticError(node, 'E_LITERAL_RANGE', 'Use a single-byte character.')
    return { dataType: 'char', constant: value > 127 ? value - 256 : value }
  }
  if (!/^0x/i.test(node.raw) && /[.e]/i.test(node.raw)) {
    const constant = Math.fround(Number(node.raw.replace(/f$/i, '')))
    if (!Number.isFinite(constant)) throw new SemanticError(node, 'E_LITERAL_RANGE', 'Float literal is too large.')
    return { dataType: 'float', constant }
  }
  const digits = node.raw.replace(/[ul]+$/i, '')
  const constant = /^0[0-7]+$/.test(digits) ? parseInt(digits, 8) : Number(digits)
  if (constant > 0xffffffff) throw new SemanticError(node, 'E_LITERAL_RANGE', 'Use at most 32 bits.')
  const u = /u/i.test(node.raw)
  const nonDecimal = /^0./.test(digits)
  if (!/l/i.test(node.raw)) {
    if (!u && constant <= 32767) return { dataType: 'int', constant }
    if ((u || nonDecimal) && constant <= 65535) return { dataType: 'unsigned int', constant }
  }
  return { dataType: u || constant > 2147483647 ? 'unsigned long' : 'long', constant }
}

/** Fold scalar unary operators, retaining the promoted type for dynamic operands. */
export function unary(node, operand) {
  const op = node.operator
  const dataType = op === '!' ? 'bool' : promoted(operand.dataType)
  const x = operand.constant
  if (x === undefined) return { dataType }
  const value = op === '!' ? !x : op === '~' ? ~x : op === '-' ? -x : x
  return { dataType, constant: convert(dataType, value, node) }
}

function calculate(op, a, b, type) {
  switch (op) {
    case '+': return a + b
    case '-': return a - b
    case '*': return type === 'unsigned long' ? Math.imul(a, b) : a * b
    case '/': return a / b
    case '%': return a % b
    case '<<': return a * 2 ** b
    case '>>': return unsigned(type) ? a >>> b : a >> b
    case '&': return a & b
    case '|': return a | b
    case '^': return a ^ b
    case '==': return a === b
    case '!=': return a !== b
    case '<': return a < b
    case '>': return a > b
    case '<=': return a <= b
    case '>=': return a >= b
    case '&&': return a && b
    case '||': return a || b
  }
}

/** Infer the binary result and fold it only when the inputs are known. */
export function binary(node, left, right, skip = false, trace = null) {
  const op = node.operator
  const shift = op === '<<' || op === '>>'
  const type = shift ? promoted(left.dataType) : promote(left, right)
  const dataType = predicates.has(op) ? 'bool' : type
  if (skip) return { dataType }
  const a = convert(type, left.constant, node.left)
  const b = shift ? right.constant : convert(type, right.constant, node.right)
  if (type !== 'float' && b === 0 && (op === '/' || op === '%')) {
    throw new SemanticError(node.right, 'E_DIV_ZERO', 'Use a nonzero divisor.')
  }
  if (shift && (b < 0 || b >= widths[type])) {
    throw new SemanticError(node.right, 'E_SHIFT', 'Shift count must be within the operand width.')
  }
  if (a === undefined || b === undefined) return { dataType }
  const constant = convert(dataType, calculate(op, a, b, type), node)
  if (trace && predicates.has(op) && op !== '&&' && op !== '||') trace.comparison(node,a,b,constant)
  return { dataType, constant }
}
