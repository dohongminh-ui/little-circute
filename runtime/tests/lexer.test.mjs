import test from 'node:test'
import assert from 'node:assert/strict'
import { tokenize } from '../language/lexer.mjs'

function scan(source) {
  const result = tokenize(source)
  assert.deepEqual(result.diagnostics, [])
  return result.tokens
}

test('separates keywords from identifiers and anchors EOF after the final character', () => {
  assert.deepEqual(scan('int intensity'), [
    { type: 'KEYWORD', value: 'int', start: 0, end: 3, line: 1, column: 1 },
    { type: 'IDENTIFIER', value: 'intensity', start: 4, end: 13, line: 1, column: 5 },
    { type: 'EOF', value: '', start: 13, end: 13, line: 1, column: 14 }
  ])
})

test('skips whitespace and both comment forms while tracking CRLF, CR and LF', () => {
  const source = ' // first\r\n\tvoid /* a\nb */\r  loop // last'
  const [first, second, eof] = scan(source)
  assert.deepEqual([first.value, first.line, first.column], ['void', 2, 2])
  assert.deepEqual([second.value, second.line, second.column], ['loop', 4, 3])
  assert.equal(eof.start, source.length)
  assert.equal(scan('')[0].type, 'EOF')
})

test('chooses the longest operator and preserves punctuation, directives and member access', () => {
  const operators = [
    '<<=', '>>=', '++', '--', '<=', '>=', '==', '!=', '&&', '||', '<<', '>>',
    '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '+', '-', '*', '/', '%', '=',
    '>', '<', '!', '~', '|', '^', '&', '?', ':'
  ]
  const tokens = scan(operators.join(' ')).slice(0, -1)
  assert.deepEqual(tokens.map(t => t.value), operators)
  assert.ok(tokens.every(t => t.type === 'OPERATOR'))
  const source = '#include <Servo.h>\n#define LED A0\nvoid loop(){Serial.println(a[i++]>>=x);}'
  assert.deepEqual(scan(source).map(t => t.value), [
    '#', 'include', '<', 'Servo', '.', 'h', '>', '#', 'define', 'LED', 'A0',
    'void', 'loop', '(', ')', '{', 'Serial', '.', 'println', '(', 'a', '[', 'i',
    '++', ']', '>>=', 'x', ')', ';', '}', ''
  ])
})

test('preserves number spelling, base and suffix and leaves unary signs to the parser', () => {
  const values = ['0', '600', '010', '0xFF', '0XffUL', '0b101', '42u', '3L', '1lu',
    '.5', '3.', '1.25f', '0.25E+2', '2e-3F', '4294967295UL']
  const numbers = scan(values.join(' ')).slice(0, -1)
  assert.ok(numbers.every(t => t.type === 'NUMBER'))
  assert.deepEqual(numbers.map(t => t.value), values)
  assert.deepEqual(scan('x=-1+2;').map(t => t.value), ['x', '=', '-', '1', '+', '2', ';', ''])
})

test('malformed numbers report one error with the source range before stopping', () => {
  for (const bad of ['0x', '0b2', '09', '42abc', '1.0.2', '1e+', '12UU']) {
    const { diagnostics, tokens } = tokenize('int x =\r\n  ' + bad + ';')
    assert.equal(diagnostics.length, 1)
    const error = diagnostics[0]
    assert.deepEqual([error.code, error.category, error.severity], ['E_NUMBER', 'lexical', 'error'])
    assert.deepEqual([error.line, error.column, error.start, error.end], [2, 3, 11, 11 + bad.length])
    assert.ok(error.message)
    assert.equal(tokens.at(-1).type, 'EOF')
  }
})

test('unexpected Unicode characters and unterminated comments point at the offending span', () => {
  for (const [source, code, end] of [
    ['\n  @', 'E_CHARACTER', 4],
    ['\n  💡', 'E_CHARACTER', 5],
    ['\n  /* x\nz', 'E_COMMENT', 9]
  ]) {
    const [error] = tokenize(source).diagnostics
    assert.deepEqual([error.code, error.start, error.end, error.line, error.column],
      [code, 3, end, 2, 3])
  }
})

test('quoted literals preserve escapes, comment markers and Unicode text', () => {
  const source = String.raw`Serial.print("Lâm // \"ok\" /* */"); char c = '\n';`
  const literals = scan(source).filter(t => ['STRING', 'CHAR'].includes(t.type))
  assert.deepEqual(literals.map(t => t.value), ['"Lâm // \\"ok\\" /* */"', "'\\n'"])
  assert.equal(scan('""')[0].type, 'STRING')
  assert.equal(scan("'a'")[0].type, 'CHAR')
})

test('invalid literal lengths, unsupported escapes and missing quotes fail on the current line', () => {
  for (const [raw, code] of [
    ["''", 'E_CHAR_LENGTH'], ["'ab'", 'E_CHAR_LENGTH'], ['"a\\q"', 'E_ESCAPE'],
    ['"open', 'E_QUOTE'], ["'x", 'E_QUOTE'], ['"x\\', 'E_QUOTE'], ['"x\nnext"', 'E_QUOTE']
  ]) {
    const [issue] = tokenize(raw).diagnostics
    assert.equal(issue?.code, code, raw)
    assert.ok(issue.end <= raw.length)
  }
})

test('enforces the UTF-8 source budget before scanning and handles invalid input', () => {
  assert.equal(tokenize(null).diagnostics[0].code, 'E_SOURCE')
  const full = '//' + 'é'.repeat(32767)
  assert.equal(scan(full)[0].start, full.length)
  assert.equal(tokenize(full + 'x').diagnostics[0].code, 'E_SOURCE_LIMIT')
  assert.equal(tokenize(' '.repeat(65537)).diagnostics[0].code, 'E_SOURCE_LIMIT')
  assert.equal(tokenize('é', { maxSourceBytes: 1 }).diagnostics[0].code, 'E_SOURCE_LIMIT')
})

test('token limit excludes comments, whitespace and the final EOF sentinel', () => {
  const exact = ';'.repeat(20000)
  assert.equal(scan(exact + ' // tail').length, 20001)
  const overflow = tokenize(exact + ';')
  assert.equal(overflow.tokens.length, 20001)
  assert.equal(overflow.diagnostics[0].code, 'E_TOKEN_LIMIT')
  assert.equal(overflow.diagnostics[0].start, 20000)
  const small = tokenize('int /* skip */ x;', { maxTokens: 1 })
  assert.deepEqual(small.tokens.map(t => t.type), ['KEYWORD', 'EOF'])
  assert.equal(small.diagnostics[0].start, 15)
})

test('invalid host limits cannot silently disable resource checks', () => {
  for (const invalid of [NaN, Infinity, -1, 1.5, null, '50']) {
    assert.throws(() => tokenize('x', { maxTokens: invalid }), RangeError)
    assert.throws(() => tokenize('x', { maxSourceBytes: invalid }), RangeError)
  }
})

test('recognizes explicit signed and unsigned types without reserving similar names', () => {
  const tokens = scan('signed int a; signed long b; unsigned long signedValue;')
  assert.deepEqual(tokens.filter(t => t.type === 'KEYWORD').map(t => t.value),
    ['signed', 'int', 'signed', 'long', 'unsigned', 'long'])
  assert.equal(tokens.at(-3).type, 'IDENTIFIER')
})

test('Night Light keeps the exact Arduino spelling and offsets through a complete sketch', () => {
  const source = `const byte LED = 9;
void setup() {
  pinMode(LED, OUTPUT);
}
void loop() {
  int light = analogRead(A0);
  digitalWrite(LED, light > 600 ? HIGH : LOW);
  delay(100UL);
}`
  const tokens = scan(source)
  assert.deepEqual(tokens.filter(t => t.line === 7).map(t => t.value),
    ['digitalWrite', '(', 'LED', ',', 'light', '>', '600', '?', 'HIGH', ':', 'LOW', ')', ';'])
  assert.equal(tokens.find(t => t.value === 'A0').type, 'IDENTIFIER')
  assert.equal(tokens.at(-1).start, source.length)
  for (const token of tokens) {
    assert.equal(source.slice(token.start, token.end), token.value)
  }
})
