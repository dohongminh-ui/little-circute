import { parse } from './parser.mjs'
import { arduinoSymbols, checkHardware, methodFor } from './arduino.mjs'

import { diagnostic, SemanticError } from './semantic-errors.mjs'
import { binary, convert, literal, promote, unary } from './numeric.mjs'

// One insertion, deletion, substitution or adjacent transposition. No distance matrix.
function closeName(a, b) {
  if (a.length > b.length) return closeName(b, a)
  if (b.length - a.length > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1)
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
}

function scalar(node, info) {
  if (info.length !== undefined || ['void', 'string', 'Servo', 'Serial'].includes(info.dataType)) {
    throw new SemanticError(node, 'E_TYPE_MISMATCH', `Expected a numeric or boolean value, got ${info.dataType}.`)
  }
  return info
}

const integerOps = new Set(['%', '<<', '>>', '&', '|', '^'])

function integer(node, info) {
  if (info.dataType === 'float') throw new SemanticError(node, 'E_INTEGER', 'Use a whole-number operand.')
  return info
}

function ungroup(node) {
  while (node.type === 'GroupExpression') node = node.expression
  return node
}

// A branch may leave a statement in more than one way. Only NEXT reaches its sibling.
const NEXT = 1
const RETURN = 2
const JUMP = 4

class Analyzer {
  globals = arduinoSymbols()
  loopDepth = 0
  unevaluated = false
  inCondition = false
  scopes = [this.globals]
  warnings = []

  constructor({ maxArrayLength = 1024 } = {}) {
    if (!Number.isSafeInteger(maxArrayLength) || maxArrayLength < 1) {
      throw new RangeError('maxArrayLength must be a positive integer.')
    }
    this.maxArrayLength = maxArrayLength
  }

  check(program) {
    for (const node of program.body) {
      if (node.type !== 'FunctionDeclaration') continue
      if (node.dataType === 'Servo') {
        throw new SemanticError(node, 'E_TYPE_MISMATCH', 'Servo instances cannot be returned by value.')
      }
      for (const param of node.params) {
        if (param.qualifiers.includes('static')) {
          throw new SemanticError(param, 'E_PARAMETER', 'Remove static from this parameter.')
        }
        scalar(param, param)
      }
      this.declare(node)
    }
    for (const name of ['setup', 'loop']) {
      const fn = this.globals.get(name)
      if (!fn) throw new SemanticError(program, 'E_ENTRY_MISSING', `Add void ${name}() to this sketch.`)
      if (fn.dataType !== 'void' || fn.params.length) {
        throw new SemanticError(fn, 'E_ENTRY_SIGNATURE', `Use void ${name}() without parameters.`)
      }
    }
    for (const node of program.body) {
      if (node.type !== 'FunctionDeclaration') this.statement(node)
      else this.scoped(() => {
        this.fn = node
        for (const param of node.params) this.declare(param)
        if (this.sequence(node.body.body) !== RETURN && node.dataType !== 'void') {
          throw new SemanticError(node, 'E_MISSING_RETURN', `Return a value on every path through '${node.name}'.`)
        }
      })
    }
  }

  scoped(check) {
    this.scopes.push(new Map())
    const result = check()
    this.scopes.pop()
    return result
  }

  declare(node, binding = node) {
    const scope = this.scopes.at(-1)
    if (scope.has(node.name)) {
      throw new SemanticError(node, 'E_DUPLICATE', `Duplicate name '${node.name}'.`)
    }
    scope.set(node.name, binding)
  }

  lookup(node) {
    for (let i = this.scopes.length - 1; i >= 0; i--) {
      const binding = this.scopes[i].get(node.name)
      if (binding) return binding
    }
    const suggestions = []
    for (const scope of this.scopes) {
      for (const name of scope.keys()) {
        if (closeName(name, node.name) && !suggestions.includes(name)) suggestions.push(name)
        if (suggestions.length === 3) break
      }
      if (suggestions.length === 3) break
    }
    const hint = suggestions.length ? ` Did you mean '${suggestions[0]}'?` : ''
    throw new SemanticError(node, 'E_UNDECLARED_IDENTIFIER', `Unknown name '${node.name}'.${hint}`, suggestions)
  }

  sequence(nodes) {
    let exits = NEXT
    for (const node of nodes) {
      const result = this.statement(node)
      if (exits & NEXT) exits = (exits & ~NEXT) | result
    }
    return exits
  }

  variable(node) {
    const { qualifiers, dataType, size, init } = node
    scalar(node, node)
    const binding = { qualifiers, dataType }
    const immutable = qualifiers.includes('const')
    if (immutable && !init) {
      throw new SemanticError(node, 'E_CONST_INIT', 'Initialize this constant when declaring it.')
    }
    if (size) {
      const count = integer(size, this.value(size)).constant
      if (!Number.isSafeInteger(count) || count < 1 || count > this.maxArrayLength) {
        throw new SemanticError(size, 'E_ARRAY_SIZE', `Use a constant array length from 1 to ${this.maxArrayLength}.`)
      }
      binding.length = count
      if (init) {
        if (init.type !== 'ArrayInitializer' || init.elements.length > count) {
          throw new SemanticError(init, 'E_ARRAY_INIT', `Use braces with at most ${count} initializers.`)
        }
        for (const element of init.elements) this.converted(dataType, element)
      }
    } else if (init) {
      const constant = this.converted(dataType, init)
      if (immutable) binding.constant = constant
    }
    this.declare(node, binding)
  }

  element(node) {
    const array = this.expression(node.object)
    if (array.length === undefined) throw new SemanticError(node.object, 'E_NOT_ARRAY', 'Index an array here.')
    const index = integer(node.index, this.value(node.index)).constant
    if (!this.unevaluated && index !== undefined && (index < 0 || index >= array.length)) {
      throw new SemanticError(node.index, 'E_ARRAY_BOUNDS', `Use an index from 0 to ${array.length - 1}.`)
    }
    return { dataType: array.dataType, qualifiers: array.qualifiers }
  }

  statement(node) {
    switch (node.type) {
      case 'BlockStatement':
        return this.scoped(() => this.sequence(node.body))
      case 'IncludeDirective':
        this.servoIncluded = true
        break
      case 'DefineDirective': {
        const value = this.value(node.value)
        if (value.constant === undefined) {
          throw new SemanticError(node.value, 'E_CONSTANT', 'Use a constant expression for #define.')
        }
        this.declare(node, { dataType: value.dataType, constant: value.constant, qualifiers: ['const'] })
        break
      }
      case 'VariableDeclaration':
        if (node.dataType === 'Servo') {
          if (!this.servoIncluded) {
            throw new SemanticError(node, 'E_SERVO_INCLUDE', 'Add #include <Servo.h> before declaring a Servo.')
          }
          if (node.init || node.size || node.qualifiers.includes('const')) {
            throw new SemanticError(node, 'E_TYPE_MISMATCH', 'Declare a single Servo device without an initializer.')
          }
          this.declare(node)
          break
        }
        this.variable(node)
        break
      case 'ExpressionStatement':
        this.expression(node.expression)
        break
      case 'IfStatement': {
        this.condition(node.test)
        const yes = this.scoped(() => this.statement(node.consequent))
        const no = node.alternate ? this.scoped(() => this.statement(node.alternate)) : NEXT
        return yes | no
      }
      case 'ForStatement':
      case 'WhileStatement':
      case 'DoWhileStatement':
        return this.scoped(() => {
          if (node.init?.type === 'VariableDeclaration') this.statement(node.init)
          else if (node.init) this.expression(node.init)
          const runs = node.test ? this.condition(node.test).constant : 1
          if (node.update) this.expression(node.update)
          this.loopDepth++
          const exits = node.body.type === 'BlockStatement' ? this.sequence(node.body.body) : this.statement(node.body)
          this.loopDepth--
          return (node.type === 'DoWhileStatement' || runs) && exits === RETURN ? RETURN : NEXT
        })
      case 'BreakStatement':
      case 'ContinueStatement':
        if (!this.loopDepth) throw new SemanticError(node, 'E_LOOP_CONTROL', 'Use this jump inside a loop.')
        return JUMP
      case 'ReturnStatement':
        if ((this.fn.dataType === 'void') === Boolean(node.argument)) {
          throw new SemanticError(node, 'E_RETURN', `Check the return value for ${this.fn.dataType} ${this.fn.name}().`)
        }
        if (node.argument) this.converted(this.fn.dataType, node.argument)
        return RETURN
    }
    return NEXT
  }

  condition(node) {
    const previous = this.inCondition
    this.inCondition = true
    const info = this.value(node)
    this.inCondition = previous
    return info
  }

  target(node) {
    const target = ungroup(node)
    if (!['Identifier', 'IndexExpression'].includes(target.type)) {
      throw new SemanticError(node, 'E_TARGET', 'Assign to a variable or array element.')
    }
    const info = this.value(target)
    if (info.qualifiers.includes('const')) {
      throw new SemanticError(target, 'E_READ_ONLY', 'Cannot modify a constant.')
    }
    return info
  }

  // A skipped operand must still have a valid name and type.
  branch(node, skip) {
    const previous = this.unevaluated
    this.unevaluated = previous || skip
    const value = this.value(node)
    this.unevaluated = previous
    return value
  }

  converted(dataType, node) {
    return convert(dataType, this.value(node).constant, node)
  }

  value(node) {
    return scalar(node, this.expression(node))
  }

  callable(node) {
    if (node.type === 'Identifier') return this.lookup(node)
    if (node.type === 'MemberExpression') {
      const receiver = this.expression(node.object)
      const method = methodFor(receiver.dataType, node.property)
      if (!method) throw new SemanticError(node, 'E_MEMBER', `Unknown method '${node.property}' on ${receiver.dataType}.`)
      return method
    }
    throw new SemanticError(node, 'E_NOT_CALLABLE', 'Expected a function or method name.')
  }

  call(node) {
    const fn = this.callable(ungroup(node.callee))
    if (!isFunction(fn)) {
      throw new SemanticError(node.callee, 'E_NOT_CALLABLE', 'Expected a function name.')
    }
    const min = fn.minArgs ?? fn.params.length
    const max = fn.maxArgs ?? min
    if (node.arguments.length < min || node.arguments.length > max) {
      const count = min === max ? min : `${min} to ${max}`
      throw new SemanticError(node, 'E_ARGUMENT_COUNT', `${fn.name} expects ${count} argument(s).`)
    }
    const args = node.arguments.map((arg, i) => {
      const info = this.expression(arg)
      if (i === 0 && fn.acceptsText && info.dataType === 'string') return info
      scalar(arg, info)
      if (fn.params && !this.unevaluated) convert(fn.params[i].dataType, info.constant, arg)
      return info
    })
    if (fn.type === 'Builtin') checkHardware(fn.name, node.arguments, args)
    if (fn.dataType === 'numeric') {
      return { dataType: args.reduce((a, b) => ({ dataType: promote(a, b) })).dataType }
    }
    return { dataType: fn.dataType }
  }

  expression(node) {
    switch (node.type) {
      case 'MemberExpression':
      case 'Identifier': {
        const binding = this.callable(node)
        if (isFunction(binding)) {
          throw new SemanticError(node, 'E_FUNCTION_VALUE', 'Call this function using parentheses.')
        }
        return binding
      }
      case 'IndexExpression': return this.element(node)
      case 'CallExpression': return this.call(node)
      case 'Literal': return literal(node)
      case 'GroupExpression': return this.expression(node.expression)
      case 'UpdateExpression': return this.target(node.argument)
      case 'UnaryExpression': {
        const operand = this.value(node.argument)
        if (node.operator === '~') integer(node.argument, operand)
        return unary(node, this.unevaluated ? { dataType: operand.dataType } : operand)
      }
      case 'ConditionalExpression': {
        const { constant } = this.condition(node.test)
        const yes = this.branch(node.consequent, constant === 0)
        const no = this.branch(node.alternate, Boolean(constant))
        const dataType = promote(yes, no)
        // Execution visits only one arm, so retain the promotion computed from both.
        node.resultType = dataType
        const chosen = constant === undefined ? undefined : constant ? yes : no
        return { dataType, constant: convert(dataType, chosen?.constant, node) }
      }
      case 'AssignmentExpression':
      case 'BinaryExpression': {
        const assignment = node.type === 'AssignmentExpression'
        if (this.inCondition && node.operator === '=') {
          this.warnings.push(diagnostic(node, 'W_ASSIGN_CONDITION',
            'This assigns a value inside a condition. Did you mean ==?', 'warning', ['==']))
        }
        const left = assignment ? this.target(node.left) : this.value(node.left)
        const op = assignment ? node.operator.slice(0, -1) : node.operator
        const skip = (op === '&&' && left.constant === 0) || (op === '||' && Boolean(left.constant))
        const right = this.branch(node.right, skip)
        if (integerOps.has(op)) {
          integer(node.left, left)
          integer(node.right, right)
        }
        if (skip) return { dataType: 'bool', constant: Number(op === '||') }
        if (assignment) {
          if (op) binary({ ...node, operator: op }, left, right, this.unevaluated)
          else if (!this.unevaluated) convert(left.dataType, right.constant, node.right)
          return { dataType: left.dataType }
        }
        return binary(node, left, right, this.unevaluated)
      }
    }
  }
}

function isFunction(binding) {
  return binding.type === 'FunctionDeclaration' || binding.type === 'Builtin'
}

/**
 * Validate one complete Uno sketch. Return the analyzed syntax tree only on success.
 * Warnings do not block execution. The first error stops analysis.
 * @param {string} source
 * @param {{maxSourceBytes?:number, maxTokens?:number, maxDepth?:number, maxNodes?:number, maxArrayLength?:number}} [options]
 * @returns {{valid:boolean, ast:ReturnType<typeof parse>['ast'], diagnostics:object[]}}
 */
export function analyze(source, options) {
  const { ast, diagnostics } = parse(source, options)
  if (!ast) return { valid: false, ast: null, diagnostics }
  const analyzer = new Analyzer(options)
  try {
    analyzer.check(ast)
    return { valid: true, ast, diagnostics: analyzer.warnings }
  } catch (error) {
    if (!(error instanceof SemanticError)) throw error
    return { valid: false, ast: null, diagnostics: [...analyzer.warnings, error.issue] }
  }
}
