import { binary, convert, decodeQuoted, literal, unary } from '../language/numeric.mjs'
import { arduinoSymbols, checkHardware, methodFor } from '../language/arduino.mjs'
import { SemanticError } from '../language/semantic-errors.mjs'
import { createUtilities } from './utilities.mjs'

function read(cell, node) {
  if (cell.value === undefined) {
    throw new SemanticError(node, 'E_UNINITIALIZED', 'Initialize this value before reading it.')
  }
  return { dataType: cell.dataType, constant: cell.value }
}

function ungroup(node) {
  while (node.type === 'GroupExpression') node = node.expression
  return node
}

/** Internal execution state for a single validated program. Use createRuntime externally. */
export class Interpreter {
  constructor(program, { maxCallDepth, maxStorageBytes, trace }) {
    this.trace = trace
    this.maxCallDepth = maxCallDepth
    this.maxStorageBytes = maxStorageBytes
    this.storageBytes = 0
    this.program = program
    this.active = program
    this.functions = new Map(program.body.filter(n => n.type === 'FunctionDeclaration').map(n => [n.name, n]))
    this.globals = new Map()
    this.constants = arduinoSymbols()
    this.strings = new Map()
    this.scopes = [this.globals]
    this.statics = new Map()
    this.frames = []
    this.stack = [this.execute()]
    this.cycles = 0
    this.nextDevice = 1
    this.utility = createUtilities()
  }

  // Resume exactly one generator. A child generator runs on the next advance,
  // so a budget boundary can suspend even a deeply nested expression.
  advance() {
    const { done, value } = this.stack.at(-1).next(this.result)
    this.result = undefined
    if (done) {
      this.stack.pop()
      this.result = value
    } else if (value.next) this.stack.push(value)
    else return value
  }

  *execute() {
    for (const node of this.program.body) {
      if (node.type === 'DefineDirective') this.constants.set(node.name, yield this.expression(node.value))
      if (node.type === 'VariableDeclaration') yield this.statement(node)
    }
    yield this.invoke(this.functions.get('setup'), [])
    yield { kind: 'setup' }
    while (true) {
      yield this.invoke(this.functions.get('loop'), [])
      this.cycles++
      yield { kind: 'loop' }
    }
  }

  reserve(node, length = 1) {
    const width = ['char', 'byte', 'bool', 'Servo'].includes(node.dataType) ? 1 :
      node.dataType.includes('long') || node.dataType === 'float' ? 4 : 2
    const bytes = width * length
    if (this.storageBytes + bytes > this.maxStorageBytes) {
      throw new SemanticError(node, 'E_STORAGE_LIMIT', 'Variable storage limit reached.')
    }
    this.storageBytes += bytes
    return node.qualifiers.includes('static') ? 0 : bytes
  }

  leaveScope() {
    for (const cell of this.scopes.pop().values()) this.storageBytes -= cell.release
  }

  *invoke(fn, args) {
    if (this.frames.length >= this.maxCallDepth) {
      throw new SemanticError(fn, 'E_CALL_DEPTH', 'Too many nested calls. Check recursive functions.')
    }
    this.frames.push({ name: fn.name, caller: this.scopes })
    this.trace?.record('enter',fn,{name:fn.name})
    this.scopes = [this.globals, new Map()]
    for (const [i, param] of fn.params.entries()) {
      const value = convert(param.dataType, args[i].constant, param)
      this.scopes[1].set(param.name, { dataType: param.dataType, value, release: this.reserve(param) })
    }
    const result = yield this.statement(fn.body)
    this.leaveScope()
    this.scopes = this.frames.pop().caller
    this.trace?.record('leave',fn,{name:fn.name})
    if (fn.dataType === 'void') return { dataType: 'void' }
    return { dataType: fn.dataType, constant: convert(fn.dataType, result.value.constant, result.node) }
  }

  *scoped(body) {
    this.scopes.push(new Map())
    const flow = yield this.statement(body)
    this.leaveScope()
    return flow
  }

  *loop(node) {
    if (node.init?.type === 'VariableDeclaration') yield this.statement(node.init)
    else if (node.init) yield this.expression(node.init)
    let first = true
    while (true) {
      this.active = node
      if (node.test && !(first && node.type === 'DoWhileStatement')) {
        const test = yield this.expression(node.test)
        if (!test.constant) break
      }
      first = false
      const flow = yield this.scoped(node.body)
      if (flow?.kind === 'return') return flow
      if (flow?.kind === 'break') break
      if (node.update) yield this.expression(node.update)
    }
  }

  *allocate(node) {
    const { dataType, init } = node
    const initial = init || this.scopes.length === 1 || node.qualifiers.includes('static') ? 0 : undefined
    if (node.size) {
      const length = (yield this.expression(node.size)).constant
      const release = this.reserve(node, length)
      const elements = Array.from({ length }, () => ({ dataType, value: initial }))
      for (const [i, item] of (init?.elements ?? []).entries()) {
        elements[i].value = convert(dataType, (yield this.expression(item)).constant, item)
      }
      return { dataType, elements, release }
    }
    const release = this.reserve(node)
    if (dataType === 'Servo') return { dataType, value: this.nextDevice++, release }
    const value = init ? (yield this.expression(init)).constant : initial
    return { dataType, value: convert(dataType, value, node), release }
  }

  *statement(node) {
    if (node.type !== 'BlockStatement') {
      this.active = node
      if (this.trace?.breakpoints.has(node.line)) yield { kind:'breakpoint',node }
      else if (this.frames.length<=this.stopBeforeDepth) yield {kind:'boundary',node}
    }
    const flow = yield this.executeStatement(node)
    if (node.type !== 'BlockStatement') yield { kind: 'statement', node }
    return flow
  }

  *executeStatement(node) {
    switch (node.type) {
      case 'BreakStatement': return { kind: 'break' }
      case 'ContinueStatement': return { kind: 'continue' }
      case 'ForStatement':
      case 'WhileStatement':
      case 'DoWhileStatement': {
        this.scopes.push(new Map())
        const flow = yield this.loop(node)
        this.leaveScope()
        return flow
      }
      case 'VariableDeclaration': {
        let cell = this.statics.get(node)
        if (!cell) {
          cell = yield this.allocate(node)
          if (node.qualifiers.includes('static')) this.statics.set(node, cell)
        }
        this.scopes.at(-1).set(node.name, cell)
        break
      }
      case 'BlockStatement': {
        this.scopes.push(new Map())
        let flow
        for (const child of node.body) {
          flow = yield this.statement(child)
          if (flow) break
        }
        this.leaveScope()
        return flow
      }
      case 'ReturnStatement':
        return { kind: 'return', node, value: node.argument ? yield this.expression(node.argument) : null }
      case 'IfStatement': {
        const condition = yield this.expression(node.test)
        this.trace?.record('branch',node.test,{taken:Boolean(condition.constant)})
        const branch = condition.constant ? node.consequent : node.alternate
        if (branch) return yield this.scoped(branch)
        break
      }
      case 'ExpressionStatement':
        yield this.expression(node.expression)
        break
    }
  }

  lookup(node) {
    const { name } = node
    for (let i = this.scopes.length - 1; i >= 0; i--) {
      if (this.scopes[i].has(name)) return this.scopes[i].get(name)
    }
    if (!this.constants.has(name)) {
      throw new SemanticError(node, 'E_UNINITIALIZED', `'${name}' is not initialized yet.`)
    }
  }

  *reference(target) {
    const node = ungroup(target)
    if (node.type === 'Identifier') return this.lookup(node)
    const array = this.lookup(ungroup(node.object))
    const index = yield this.expression(node.index)
    if (!Number.isInteger(index.constant) || index.constant < 0 || index.constant >= array.elements.length) {
      throw new SemanticError(node.index, 'E_ARRAY_BOUNDS', `Index must be between 0 and ${array.elements.length - 1}.`)
    }
    return array.elements[index.constant]
  }

  *expression(node) {
    switch (node.type) {
      case 'Literal':
        if (node.kind === 'STRING') {
          if (!this.strings.has(node)) this.strings.set(node, decodeQuoted(node.raw))
          return { dataType: 'string', constant: this.strings.get(node) }
        }
        return literal(node)
      case 'CallExpression': {
        const args = []
        for (const arg of node.arguments) args.push(yield this.expression(arg))
        const callee = ungroup(node.callee)
        const fn = this.functions.get(callee.name)
        if (fn) return yield this.invoke(fn, args)
        let signature = this.constants.get(callee.name)
        let receiver = null
        if (callee.type === 'MemberExpression') {
          const object = ungroup(callee.object)
          const device = this.lookup(object) ?? this.constants.get(object.name)
          signature = methodFor(device.dataType, callee.property)
          receiver = device.value ?? null
        }
        const { name, dataType } = signature
        const value = this.utility(signature, args, node)
        if (value) return value
        checkHardware(name, node.arguments, args)
        const response = yield {
          kind: 'request', node, name, dataType, receiver,
          args: args.map(a => a.constant), argumentTypes: args.map(a => a.dataType)
        }
        return { dataType, constant: dataType === 'void' ? undefined : convert(dataType, response, node) }
      }
      case 'IndexExpression':
      case 'Identifier': {
        const binding = yield this.reference(node)
        if (!binding) return this.constants.get(node.name)
        return read(binding, node)
      }
      case 'GroupExpression': return yield this.expression(node.expression)
      case 'UnaryExpression': return unary(node, yield this.expression(node.argument))
      case 'BinaryExpression': {
        const left = yield this.expression(node.left)
        if (node.operator === '&&' && !left.constant) return { dataType: 'bool', constant: 0 }
        if (node.operator === '||' && left.constant) return { dataType: 'bool', constant: 1 }
        return binary(node, left, yield this.expression(node.right), false, this.trace)
      }
      case 'ConditionalExpression': {
        const test = yield this.expression(node.test)
        this.trace?.record('branch',node.test,{taken:Boolean(test.constant)})
        const chosen = yield this.expression(test.constant ? node.consequent : node.alternate)
        return { dataType: node.resultType, constant: convert(node.resultType, chosen.constant, node) }
      }
      case 'AssignmentExpression': {
        const binding = yield this.reference(node.left)
        const right = yield this.expression(node.right)
        const value = node.operator === '=' ? right : binary(
          { ...node, operator: node.operator.slice(0, -1) },
          read(binding, node.left), right)
        binding.value = convert(binding.dataType, value.constant, node)
        this.trace?.record('assignment',node.left,{value:binding.value})
        return { dataType: binding.dataType, constant: binding.value }
      }
      case 'UpdateExpression': {
        const binding = yield this.reference(node.argument)
        const old = read(binding, node.argument).constant
        binding.value = convert(binding.dataType, old + (node.operator === '++' ? 1 : -1), node)
        this.trace?.record('assignment',node.argument,{value:binding.value})
        return { dataType: binding.dataType, constant: node.prefix ? binding.value : old }
      }
    }
  }

  variables() {
    return Object.fromEntries(this.scopes.flatMap(scope => [...scope]).map(([name, cell]) =>
      [name, cell.elements ? cell.elements.map(item => item.value) : cell.value]))
  }
}
