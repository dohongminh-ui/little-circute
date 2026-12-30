const keywords = new Set([
  'bool', 'byte', 'char', 'int', 'signed', 'unsigned', 'long', 'float', 'void', 'const', 'static',
  'true', 'false', 'if', 'else', 'for', 'while', 'do', 'break', 'continue', 'return'
])

const operators = new Set([
  '<<=', '>>=', '++', '--', '==', '!=', '<=', '>=', '&&', '||', '<<', '>>',
  '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', ...'+-*/%=<>!~&|^?:'
])

/**
 * @typedef {{start: number, end: number, line: number, column: number}} Span
 * @typedef {'KEYWORD'|'IDENTIFIER'|'NUMBER'|'STRING'|'CHAR'|'OPERATOR'|'PUNCTUATION'|'EOF'} TokenType
 * @typedef {Span & {type: TokenType, value: string}} Token
 * @typedef {Span & {category: 'lexical', severity: 'error', code: string, message: string}} Diagnostic
 */

/**
 * Scan a sketch up to its first lexical error. Values preserve the original text.
 * Offsets are zero-based UTF-16 indices with exclusive ends. Lines and columns start at 1.
 * @param {string} source
 * @param {{maxSourceBytes?: number, maxTokens?: number}} [options]
 * @returns {{tokens: Token[], diagnostics: Diagnostic[]}}
 * @throws {RangeError} For invalid host limits.
 */
export function tokenize(source, { maxSourceBytes = 65536, maxTokens = 20000 } = {}) {
  if (!Number.isSafeInteger(maxSourceBytes) || maxSourceBytes < 0 ||
      !Number.isSafeInteger(maxTokens) || maxTokens < 0) {
    throw new RangeError('Lexer limits must be non-negative safe integers.')
  }
  const tokens = []
  const diagnostics = []
  let offset = 0
  let line = 1
  let lineStart = 0

  function span(start, end) {
    return { start, end, line, column: start - lineStart + 1 }
  }

  function report(code, message, end, start = offset) {
    diagnostics.push({
      code, message, severity: 'error', category: 'lexical',
      ...span(start, end)
    })
  }

  function emit(type, end) {
    if (type !== 'EOF' && tokens.length >= maxTokens) {
      return report('E_TOKEN_LIMIT', `Sketch exceeds ${maxTokens} tokens.`, end)
    }
    tokens.push({
      type, value: source.slice(offset, end),
      ...span(offset, end)
    })
    offset = end
  }

  function skip() {
    const ch = source[offset++]
    if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && source[offset] === '\n') offset++
      line++
      lineStart = offset
    }
  }

  function quoted(quote) {
    let end = offset + 1
    let count = 0
    while (end < source.length && !/[\r\n]/.test(source[end])) {
      if (source[end] === quote) {
        if (quote === "'" && count !== 1) {
          return report('E_CHAR_LENGTH', 'Use one character between single quotes.', end + 1)
        }
        return emit(quote === '"' ? 'STRING' : 'CHAR', end + 1)
      }
      if (source[end] === '\\') {
        end++
        if (end === source.length || /[\r\n]/.test(source[end])) break
        if (!"\\\"'nrt0abfv?".includes(source[end])) {
          return report('E_ESCAPE', 'Unsupported escape sequence.', end + 1, end - 1)
        }
      }
      end++
      count++
    }
    report('E_QUOTE', 'Close the literal before the end of this line.', end)
  }

  if (typeof source !== 'string') {
    report('E_SOURCE', 'Expected sketch source text.', 0)
    source = ''
  } else if (source.length > maxSourceBytes ||
      new TextEncoder().encode(source).length > maxSourceBytes) {
    report('E_SOURCE_LIMIT', `Sketch exceeds ${maxSourceBytes} UTF-8 bytes.`, 0)
  }

  // Sticky matches begin exactly at the cursor. Reject partial literals such as 12abc.
  const word = /[a-zA-Z_]\w*/y
  const integer = /(?:0x[\da-f]+|0b[01]+|0[0-7]*|[1-9]\d*)(?:ul?|lu?)?(?![\w.])/iy
  const float = /(?:(?:\d+\.\d*|\.\d+)(?:e[+-]?\d+)?|\d+e[+-]?\d+)f?(?![\w.])/iy
  while (!diagnostics.length && offset < source.length) {
    const ch = source[offset]
    if (/\s/.test(ch)) {
      skip()
      continue
    }
    if (source.startsWith('//', offset)) {
      while (offset < source.length && !/[\r\n]/.test(source[offset])) skip()
      continue
    }
    if (source.startsWith('/*', offset)) {
      const end = source.indexOf('*/', offset + 2)
      if (end === -1) {
        report('E_COMMENT', 'Close the block comment with */.', source.length)
        break
      }
      while (offset < end + 2) skip()
      continue
    }
    if (ch === '"' || ch === "'") {
      quoted(ch)
      continue
    }
    word.lastIndex = offset
    const name = word.exec(source)
    if (name) {
      emit(keywords.has(name[0]) ? 'KEYWORD' : 'IDENTIFIER', word.lastIndex)
      continue
    }
    if (/\d/.test(ch) || (ch === '.' && /\d/.test(source[offset + 1]))) {
      float.lastIndex = integer.lastIndex = offset
      if (float.test(source)) emit('NUMBER', float.lastIndex)
      else if (integer.test(source)) emit('NUMBER', integer.lastIndex)
      else {
        const malformed = /(?:[eE][+-]|[\w.])+/y
        malformed.lastIndex = offset
        malformed.test(source)
        report('E_NUMBER', 'Check the digits, decimal point and numeric suffix.', malformed.lastIndex)
        break
      }
      continue
    }
    if ('(){}[],;.#'.includes(ch)) {
      emit('PUNCTUATION', offset + 1)
      continue
    }
    if (operators.has(ch)) {
      let end = Math.min(source.length, offset + 3)
      while (!operators.has(source.slice(offset, end))) end--
      emit('OPERATOR', end)
      continue
    }
    const symbol = String.fromCodePoint(source.codePointAt(offset))
    report('E_CHARACTER', `Unexpected character "${symbol}".`, offset + symbol.length)
    break
  }
  emit('EOF', offset)
  return { tokens, diagnostics }
}
