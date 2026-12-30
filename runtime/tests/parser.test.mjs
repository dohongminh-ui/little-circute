import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../language/parser.mjs'

function tree(source, options) {
  const { ast, diagnostics } = parse(source, options)
  assert.deepEqual(diagnostics, [], source + ': ' + JSON.stringify(diagnostics))
  return ast
}

function error(source, code, options) {
  const { ast, diagnostics } = parse(source, options)
  assert.equal(ast === null, true, 'An invalid sketch must not return a partial tree')
  assert.equal(diagnostics.length, 1)
  assert.equal(diagnostics[0].code, code)
  return diagnostics[0]
}

test('preserves the source range and spelling of a global declaration', () => {
  const source = '  int light = 854;'
  const ast = tree(source)
  assert.equal(ast.type, 'Program')
  const [decl] = ast.body
  assert.equal(decl.type, 'VariableDeclaration')
  assert.equal(decl.dataType, 'int')
  assert.equal(decl.name, 'light')
  assert.equal(decl.init.type, 'Literal')
  assert.equal(decl.init.raw, '854')
  assert.equal(source.slice(decl.start, decl.end), 'int light = 854;')
  assert.equal(decl.init.column, 15)
  assert.deepEqual(tree('').body, [])
})

test('propagates lexical errors and reports syntax errors at the offending token or EOF', () => {
  assert.equal(error('int a = 1e;', 'E_NUMBER').category, 'lexical')
  const issue = error('int a = 1\r\nint b;', 'E_EXPECTED')
  assert.deepEqual([issue.category, issue.severity, issue.line, issue.column, issue.start, issue.end],
    ['syntax', 'error', 2, 1, 11, 14])
  assert.match(issue.message, /;/)
  assert.equal(error('int x', 'E_EXPECTED').start, 5)
  error('int = 1;', 'E_NAME')
  error('x = 1;', 'E_TYPE')
  error('int x = ;', 'E_EXPRESSION')
})

test('constructs a function call and keeps member access, index and literal nodes distinct', () => {
  const [light, print] = tree('int light = analogRead(A0); int n = Serial.print("x", a[i], true, \'c\');').body
  assert.equal(light.init.type, 'CallExpression')
  assert.equal(light.init.callee.name, 'analogRead')
  assert.equal(light.init.arguments[0].name, 'A0')
  assert.equal(print.init.callee.object.name, 'Serial')
  assert.equal(print.init.callee.property, 'print')
  const [text, index, bool, char] = print.init.arguments
  assert.equal(index.type, 'IndexExpression')
  assert.equal(index.index.name, 'i')
  assert.deepEqual([text.kind, bool.kind, char.kind], ['STRING', 'BOOLEAN', 'CHAR'])
  error('int n = read(1,);', 'E_EXPRESSION')
})

test('binary precedence, grouping, unary and updates build the right subtrees', () => {
  const [a, b, c] = tree('int a = 8 - 2 - 3 * 4; bool b = !ready || x << 1 < 4 && y == 2; int c = -(i++ + ++j);').body
  assert.equal(a.init.left.operator, '-')
  assert.equal(a.init.right.operator, '*')
  assert.equal(b.init.operator, '||')
  assert.equal(b.init.left.operator, '!')
  assert.equal(b.init.right.operator, '&&')
  assert.equal(b.init.right.left.left.operator, '<<')
  assert.equal(b.init.right.right.operator, '==')
  assert.equal(c.init.type, 'UnaryExpression')
  const sum = c.init.argument.expression
  assert.equal(sum.left.prefix, false)
  assert.equal(sum.right.prefix, true)
})

test('accepts implicit int widths and places bitwise operations between comparisons and logic', () => {
  const [a, b] = tree('signed a; unsigned b = ok && a | mask ^ flags & x == 0;').body
  assert.equal(a.dataType, 'signed int')
  assert.equal(b.dataType, 'unsigned int')
  const operators = []
  for (let node = b.init; node.type === 'BinaryExpression'; node = node.right) {
    operators.push(node.operator)
  }
  assert.deepEqual(operators, ['&&', '|', '^', '&', '=='])
})

test('assignment and conditional expressions associate from the right', () => {
  const expr = tree('int v = a = b += ok ? x : y ? 1 : 0;').body[0].init
  assert.equal(expr.type, 'AssignmentExpression')
  assert.equal(expr.right.operator, '+=')
  assert.equal(expr.right.right.test.name, 'ok')
  assert.equal(expr.right.right.alternate.test.name, 'y')
  error('int x = ok ? 1;', 'E_EXPECTED')
})

test('parses qualifiers, integer widths and fixed arrays, with explicit subset boundaries', () => {
  const [a, b, c] = tree('static const unsigned long int a = 0UL; signed int b[3] = {0, 1, 2}; Servo lid;').body
  assert.deepEqual(a.qualifiers, ['static', 'const'])
  assert.equal(a.dataType, 'unsigned long')
  assert.equal(b.dataType, 'signed int')
  assert.equal(b.size.raw, '3')
  assert.deepEqual(b.init.elements.map(e => e.raw), ['0', '1', '2'])
  assert.equal(c.dataType, 'Servo')
  assert.equal(tree('int a[2] = {1, 2,};').body[0].init.elements.length, 2)
  assert.equal(tree('int b[3] = {};').body[0].init.elements.length, 0)
  error('int a[2] = {1,,};', 'E_EXPRESSION')
  error('int a[2][3];', 'E_ARRAY_DIMENSION')
  error('int *ptr;', 'E_INDIRECTION')
  error('int &ref = x;', 'E_INDIRECTION')
  error('const const int x;', 'E_QUALIFIER')
})

test('function bodies preserve typed parameters, declarations, returns and nested calls', () => {
  const [setup, loop, helper] = tree(`
    void setup(void) { Serial.begin(9600); }
    void loop() { int light = analogRead(A0); digitalWrite(9, isDark(light, 600)); return; }
    bool isDark(int light, const int limit) { return light > limit; }
  `).body
  assert.equal(setup.type, 'FunctionDeclaration')
  assert.equal(setup.params.length, 0)
  assert.equal(loop.body.body[1].expression.arguments[1].callee.name, 'isDark')
  assert.equal(loop.body.body[2].argument, null)
  assert.equal(helper.params[1].name, 'limit')
  assert.equal(helper.body.body[0].argument.operator, '>')
  assert.match(error('void loop(){', 'E_EXPECTED').message, /}/)
  error('void loop() { int inner() {} }', 'E_EXPECTED')
})

test('attaches else to the nearest if, preserving else-if chains and independent blocks', () => {
  const [outer, block] = tree(`void loop() {
    if (a) if (b) on(); else if (c) off(); else ;
    { int a = 0; }
  }`).body[0].body.body
  assert.equal(outer.type, 'IfStatement')
  assert.equal(outer.alternate, null)
  assert.equal(outer.consequent.alternate.test.name, 'c')
  assert.equal(outer.consequent.alternate.alternate.type, 'EmptyStatement')
  assert.equal(block.type, 'BlockStatement')
})

test('models loop clauses, jumps and optional for fields', () => {
  const body = tree(`void loop(){
    for (int i = 0; i < 5; i++) { if (a[i]) continue; else break; }
    while (busy) wait();
    do { x--; } while (x);
    for (;;) ;
    for (x = 0; x; --x) ;
  }`).body[0].body.body
  const [loop, pre, post, forever, assigned] = body
  assert.equal(loop.init.name, 'i')
  assert.equal(loop.update.operator, '++')
  assert.equal(loop.body.body[0].consequent.type, 'ContinueStatement')
  assert.equal(loop.body.body[0].alternate.type, 'BreakStatement')
  assert.equal(pre.type, 'WhileStatement')
  assert.equal(post.type, 'DoWhileStatement')
  assert.equal(forever.test, null)
  assert.equal(assigned.init.type, 'AssignmentExpression')
  error('void f(){ do {} while(true) }', 'E_EXPECTED')
})

test('reads Servo includes and single-line constants without consuming the next declaration', () => {
  const source = `#include <Servo.h>
#define LIMIT (10 + 10)
Servo lid;
void setup() { lid.attach(5); }
void loop() { lid.write(readCm(7, 8) < LIMIT ? 80 : 0); }`
  const [include, define, , , loop] = tree(source).body
  assert.equal(include.library, 'Servo.h')
  assert.equal(define.name, 'LIMIT')
  assert.equal(define.value.expression.operator, '+')
  assert.equal(loop.body.body[0].expression.arguments[0].type, 'ConditionalExpression')
  assert.equal(tree('#include "Servo.h"').body[0].library, 'Servo.h')
  error('#include <Other.h>', 'E_INCLUDE')
  error('#include <Servo . h>', 'E_INCLUDE')
  error('#include <Servo/**/.h>', 'E_INCLUDE')
  error('#define F(x) x', 'E_MACRO')
  error('#define X 1 extra', 'E_DIRECTIVE')
  const incomplete = error('#define X\nint a;', 'E_EXPRESSION')
  assert.deepEqual([incomplete.line, incomplete.column, incomplete.start, incomplete.end], [1, 10, 9, 9])
  error('#ifdef LED', 'E_DIRECTIVE')
  error('int x; #define Y 1', 'E_DIRECTIVE')
})

test('counts all AST nodes including Program and forwards lexer budgets', () => {
  const source = 'int x = 1;'
  assert.equal(tree(source, { maxNodes: 3 }).type, 'Program')
  error(source, 'E_NODE_LIMIT', { maxNodes: 2 })
  error(source, 'E_TOKEN_LIMIT', { maxTokens: 3 })
  error(source, 'E_SOURCE_LIMIT', { maxSourceBytes: 1 })
  assert.throws(() => parse('', { maxNodes: -1 }), RangeError)
})

test('bounds recursive descent and the final tree, even for left-associated chains', () => {
  for (const value of ['!'.repeat(6000) + 'x', 'x='.repeat(4000) + '1',
    '('.repeat(4000) + '1' + ')'.repeat(4000), 'x+'.repeat(4000) + '1',
    'x' + '.p'.repeat(4000), 'f('.repeat(2000) + '0' + ')'.repeat(2000)]) {
    error('int a = ' + value + ';', 'E_DEPTH_LIMIT')
  }
  error('void loop(){' + 'if (true) '.repeat(1500) + ';}', 'E_DEPTH_LIMIT')
  error('int x = 1;', 'E_DEPTH_LIMIT', { maxDepth: 2 })
  assert.equal(tree('int x = 1;', { maxDepth: 3 }).body[0].name, 'x')
  assert.throws(() => parse('', { maxDepth: 0 }), RangeError)
  assert.throws(() => parse('', { maxDepth: 129 }), RangeError)
  assert.equal(tree('int x = ' + '!'.repeat(125) + 'x;').type, 'Program')
  error('int x = ' + '!'.repeat(126) + 'x;', 'E_DEPTH_LIMIT')
})

test('accepts the full sensor averaging example and keeps every child inside its parent span', () => {
  const source = `const int SENSOR = A0;
int readings[5] = {0, 0, 0, 0, 0};
int index = 0;
int averageLight() {
  int total = 0;
  for (int i = 0; i < 5; i++) total += readings[i];
  return total / 5;
}
void setup() { pinMode(9, OUTPUT); }
void loop() {
  readings[index] = analogRead(SENSOR);
  index = (index + 1) % 5;
  analogWrite(9, map(averageLight(), 0, 1023, 0, 255));
  delay(100);
}`
  function verify(node, start, end) {
    assert.ok(node.start >= start && node.end <= end && node.end > node.start)
    for (const field of Object.values(node)) {
      for (const child of Array.isArray(field) ? field : [field]) {
        if (child?.type) verify(child, node.start, node.end)
      }
    }
  }
  const program = tree(source)
  assert.equal(program.body.length, 6)
  verify(program, 0, source.length)
})
