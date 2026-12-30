import { tokenize } from './lexer.mjs'

const MAX_DEPTH = 128

const types = new Set(['int', 'long', 'float', 'byte', 'char', 'bool', 'void', 'Servo'])

// Low to high binding strength. A map avoids interpreting identifier names as operators.
const binary = new Map([
  ['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '<=', '>', '>='],
  ['<<', '>>'], ['+', '-'], ['*', '/', '%']
].flatMap((group, index) => group.map(op => [op, index + 1])))

const assignments = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>='])

const qualifiers = new Set(['const', 'static'])
const signs = new Set(['signed', 'unsigned'])

class ParseError extends Error {
  constructor(code, message, { start, end, line, column }) {
    super(message)
    this.issue = { code, message, start, end, line, column, category: 'syntax', severity: 'error' }
  }
}

class Parser {
  constructor(tokens, { maxNodes = 20000, maxDepth = MAX_DEPTH } = {}) {
    if (!Number.isInteger(maxDepth) || maxDepth < 1 || maxDepth > MAX_DEPTH) {
      throw new RangeError(`maxDepth must be an integer from 1 to ${MAX_DEPTH}.`)
    }
    this.maxDepth = maxDepth
    this.depth = 0
    this.heights = new WeakMap()
    if (!Number.isSafeInteger(maxNodes) || maxNodes < 0) {
      throw new RangeError('maxNodes must be a non-negative safe integer.')
    }
    this.remaining = maxNodes
    this.tokens = tokens
    this.pos = 0
  }

  get current() {
    const token = this.tokens[this.pos]
    if (this.directiveLine && token.line !== this.directiveLine) {
      // Anchor a missing macro value just after the last token of this directive.
      const { start, end, line, column } = this.tokens[this.pos - 1]
      return { type: 'EOF', value: '', start: end, end, line, column: column + end - start }
    }
    return token
  }

  take(value) {
    if (this.current.value !== value) return false
    this.pos++
    return true
  }

  expect(value) {
    if (!this.take(value)) throw new ParseError('E_EXPECTED', `Expected '${value}'.`, this.current)
  }

  name() {
    if (this.current.type !== 'IDENTIFIER') throw new ParseError('E_NAME', 'Expected a name.', this.current)
    return this.tokens[this.pos++].value
  }

  // Guard recursive calls before descending, including unfinished expressions.
  nested(read) {
    if (++this.depth > this.maxDepth) {
      throw new ParseError('E_DEPTH_LIMIT', 'Reduce nested statements or expressions.', this.current)
    }
    const result = read.call(this)
    this.depth--
    return result
  }

  node(type, first, fields = {}) {
    if (this.remaining-- === 0) throw new ParseError('E_NODE_LIMIT', 'Sketch exceeds the AST node budget.', first)
    const { start, line, column } = first
    const end = this.tokens[this.pos - 1]?.end ?? start
    // Iterative parsing can also produce deep trees, e.g. a+b+c+...
    let height = 1
    for (const value of Object.values(fields)) {
      for (const child of Array.isArray(value) ? value : [value]) {
        height = Math.max(height, 1 + (this.heights.get(child) ?? 0))
      }
    }
    if (height > this.maxDepth) {
      throw new ParseError('E_DEPTH_LIMIT', 'Simplify this expression or block.', first)
    }
    const result = { type, start, end, line, column, ...fields }
    this.heights.set(result, height)
    return result
  }

  program() {
    const body = []
    const first = this.current
    while (this.current.type !== 'EOF') {
      body.push(this.current.value === '#' ? this.directive() : this.declaration(true))
    }
    return this.node('Program', first, { body })
  }

  directive() {
    const first = this.current
    if (this.tokens[this.pos - 1]?.line === first.line) {
      throw new ParseError('E_DIRECTIVE', 'Start a directive on its own line.', first)
    }
    this.directiveLine = first.line
    this.pos++
    let result
    if (this.take('include')) {
      const library = this.current
      if (!this.take('"Servo.h"')) {
        const header = ['<', 'Servo', '.', 'h', '>']
        if (!header.every(part => this.take(part)) ||
            this.tokens[this.pos - 1].end - library.start !== '<Servo.h>'.length) {
          throw new ParseError('E_INCLUDE', 'Only Servo.h is supported.', library)
        }
      }
      result = this.node('IncludeDirective', first, { library: 'Servo.h' })
    } else if (this.take('define')) {
      const name = this.name()
      if (this.current.value === '(' && this.current.start === this.tokens[this.pos - 1].end) {
        throw new ParseError('E_MACRO', 'Use an object-like constant or a typed function.', this.current)
      }
      result = this.node('DefineDirective', first, { name, value: this.expression() })
    } else {
      throw new ParseError('E_DIRECTIVE', 'Use #include or #define.', first)
    }
    if (this.current.type !== 'EOF') {
      throw new ParseError('E_DIRECTIVE', 'Unexpected text after directive.', this.current)
    }
    this.directiveLine = null
    return result
  }

  typedName() {
    const modifiers = []
    while (qualifiers.has(this.current.value)) {
      if (modifiers.includes(this.current.value)) {
        throw new ParseError('E_QUALIFIER', 'Remove the repeated qualifier.', this.current)
      }
      modifiers.push(this.tokens[this.pos++].value)
    }
    const sign = signs.has(this.current.value) ? this.tokens[this.pos++].value : ''
    let dataType = this.current.value
    if (this.take('long')) this.take('int')
    else if (this.take('int')) dataType = 'int'
    else if (sign) dataType = 'int'
    else if (types.has(dataType)) this.pos++
    else throw new ParseError('E_TYPE', 'Expected a type.', this.current)
    if (['*', '&'].includes(this.current.value)) {
      throw new ParseError('E_INDIRECTION', 'Pointers and references are unsupported.', this.current)
    }
    const name = this.name()
    return { dataType: sign ? `${sign} ${dataType}` : dataType, qualifiers: modifiers, name }
  }

  declaration(topLevel = false) {
    const first = this.current
    const binding = this.typedName()
    if (topLevel && this.take('(')) {
      if (this.current.value === 'void' && this.tokens[this.pos + 1].value === ')') this.pos++
      const params = this.list(')', () => {
        const start = this.current
        return this.node('Parameter', start, this.typedName())
      })
      const body = this.block()
      return this.node('FunctionDeclaration', first, { ...binding, params, body })
    }
    let size = null
    if (this.take('[')) {
      size = this.expression()
      this.expect(']')
      if (this.current.value === '[') {
        throw new ParseError('E_ARRAY_DIMENSION', 'Use a one-dimensional array.', this.current)
      }
    }
    let init = null
    if (this.take('=')) {
      const start = this.current
      if (size && this.take('{')) {
        const elements = this.list('}', () => this.expression(), { trailingComma: true })
        init = this.node('ArrayInitializer', start, { elements })
      } else init = this.expression()
    }
    this.expect(';')
    return this.node('VariableDeclaration', first, { ...binding, size, init })
  }

  startsDeclaration() {
    const word = this.current.value
    return types.has(word) || qualifiers.has(word) || signs.has(word)
  }

  block() {
    const first = this.current
    this.expect('{')
    const body = []
    while (this.current.type !== 'EOF' && this.current.value !== '}') body.push(this.statement())
    this.expect('}')
    return this.node('BlockStatement', first, { body })
  }

  condition() {
    this.expect('(')
    const test = this.expression()
    this.expect(')')
    return test
  }

  statement() {
    return this.nested(this.readStatement)
  }

  readStatement() {
    const first = this.current
    if (first.value === '{') return this.block()
    if (this.startsDeclaration()) return this.declaration()
    if (this.take('if')) {
      const test = this.condition()
      const consequent = this.statement()
      const alternate = this.take('else') ? this.statement() : null
      return this.node('IfStatement', first, { test, consequent, alternate })
    }
    if (this.take('for')) {
      this.expect('(')
      let init = null
      if (this.startsDeclaration()) init = this.declaration()
      else if (!this.take(';')) {
        init = this.expression()
        this.expect(';')
      }
      const test = this.current.value === ';' ? null : this.expression()
      this.expect(';')
      const update = this.current.value === ')' ? null : this.expression()
      this.expect(')')
      const body = this.statement()
      return this.node('ForStatement', first, { init, test, update, body })
    }
    if (this.take('while')) {
      const test = this.condition()
      return this.node('WhileStatement', first, { test, body: this.statement() })
    }
    if (this.take('do')) {
      const body = this.statement()
      this.expect('while')
      const test = this.condition()
      this.expect(';')
      return this.node('DoWhileStatement', first, { body, test })
    }
    if (this.take('break') || this.take('continue')) {
      this.expect(';')
      return this.node(first.value === 'break' ? 'BreakStatement' : 'ContinueStatement', first)
    }
    if (this.take('return')) {
      const argument = this.current.value === ';' ? null : this.expression()
      this.expect(';')
      return this.node('ReturnStatement', first, { argument })
    }
    if (this.take(';')) return this.node('EmptyStatement', first)
    const expression = this.expression()
    this.expect(';')
    return this.node('ExpressionStatement', first, { expression })
  }

  expression() {
    return this.nested(this.readExpression)
  }

  readExpression() {
    const left = this.binaryExpression(1)
    if (this.take('?')) {
      const consequent = this.expression()
      this.expect(':')
      const alternate = this.expression()
      return this.node('ConditionalExpression', left, { test: left, consequent, alternate })
    }
    if (assignments.has(this.current.value)) {
      const operator = this.tokens[this.pos++].value
      const right = this.expression()
      return this.node('AssignmentExpression', left, { operator, left, right })
    }
    return left
  }

  binaryExpression(min) {
    let left = this.unary()
    while (binary.get(this.current.value) >= min) {
      const operator = this.tokens[this.pos++].value
      const right = this.binaryExpression(binary.get(operator) + 1)
      left = this.node('BinaryExpression', left, { operator, left, right })
    }
    return left
  }

  unary() {
    const first = this.current
    const operator = first.value
    if (!['!', '~', '+', '-', '++', '--'].includes(operator)) return this.postfix()
    this.pos++
    const argument = this.nested(this.unary)
    if (operator === '++' || operator === '--') {
      return this.node('UpdateExpression', first, { operator, argument, prefix: true })
    }
    return this.node('UnaryExpression', first, { operator, argument })
  }

  list(close, read, { trailingComma = false } = {}) {
    const entries = []
    if (!this.take(close)) {
      do {
        entries.push(read())
      } while (this.take(',') && !(trailingComma && this.current.value === close))
      this.expect(close)
    }
    return entries
  }

  postfix() {
    let expr = this.primary()
    while (true) {
      if (this.take('(')) {
        const args = this.list(')', () => this.expression())
        expr = this.node('CallExpression', expr, { callee: expr, arguments: args })
      } else if (this.take('[')) {
        const index = this.expression()
        this.expect(']')
        expr = this.node('IndexExpression', expr, { object: expr, index })
      } else if (this.take('.')) {
        expr = this.node('MemberExpression', expr, { object: expr, property: this.name() })
      } else if (this.take('++') || this.take('--')) {
        const operator = this.tokens[this.pos - 1].value
        expr = this.node('UpdateExpression', expr, { operator, argument: expr, prefix: false })
      } else return expr
    }
  }

  primary() {
    const first = this.current
    if (this.take('(')) {
      const expression = this.expression()
      this.expect(')')
      return this.node('GroupExpression', first, { expression })
    }
    if (first.type === 'IDENTIFIER') return this.node('Identifier', first, { name: this.name() })
    const kind = ['true', 'false'].includes(first.value) ? 'BOOLEAN' : first.type
    if (!['NUMBER', 'STRING', 'CHAR', 'BOOLEAN'].includes(kind)) {
      throw new ParseError('E_EXPRESSION', 'Expected an expression.', first)
    }
    this.pos++
    return this.node('Literal', first, { raw: first.value, kind })
  }
}

/**
 * @typedef {{start:number, end:number, line:number, column:number}} Span
 * @typedef {Span & {type:string, [field:string]:unknown}} AstNode
 * @typedef {Span & {type:'Program', body:AstNode[]}} Program
 * @typedef {Span & {severity:'error', category:'lexical'|'syntax', code:string, message:string}} Diagnostic
 */

/**
 * Parse one sketch. The first error discards the tree, including incomplete declarations.
 * @param {string} source
 * @param {{maxDepth?:number, maxNodes?:number, maxTokens?:number, maxSourceBytes?:number}} [options]
 * @returns {{ast:Program|null, diagnostics:Diagnostic[]}}
 */
export function parse(source, options) {
  const { tokens, diagnostics } = tokenize(source, options)
  if (diagnostics.length) return { ast: null, diagnostics }
  try {
    return { ast: new Parser(tokens, options).program(), diagnostics }
  } catch (error) {
    if (!(error instanceof ParseError)) throw error
    return { ast: null, diagnostics: [error.issue] }
  }
}
