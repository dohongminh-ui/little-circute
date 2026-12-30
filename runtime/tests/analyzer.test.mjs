import test from 'node:test'
import assert from 'node:assert/strict'
import { analyze } from '../language/analyzer.mjs'

const sketch = body => `void setup() {} void loop() { ${body} }`

function valid(source, options) {
  const result = analyze(source, options)
  assert.equal(result.valid, true, JSON.stringify(result.diagnostics))
  assert.equal(result.ast.type, 'Program')
  return result
}

function invalid(source, code, options) {
  const result = analyze(source, options)
  assert.equal(result.valid, false, source)
  assert.equal(result.ast, null)
  const error = result.diagnostics.find(issue => issue.severity === 'error')
  assert.equal(error.code, code, JSON.stringify(error))
  return error
}

test('requires setup and loop with void return and no parameters while preserving earlier errors', () => {
  valid(sketch(''))
  invalid('', 'E_ENTRY_MISSING')
  invalid('void setup() {}', 'E_ENTRY_MISSING')
  invalid('int setup() {} void loop() {}', 'E_ENTRY_SIGNATURE')
  invalid('void setup() {} void loop(int x) {}', 'E_ENTRY_SIGNATURE')
  invalid('void setup() {} void loop() {} void loop() {}', 'E_DUPLICATE')
  assert.equal(invalid('int x = ;', 'E_EXPRESSION').category, 'syntax')
  assert.equal(invalid('@', 'E_CHARACTER').category, 'lexical')
  invalid(sketch(''), 'E_TOKEN_LIMIT', { maxTokens: 1 })
})

test('suggests a visible name for a transposed identifier at the exact source range', () => {
  const source = `void setup() {}
void loop() {
    int light = 854;
    if (ligth > 600) {}
}`
  const issue = invalid(source, 'E_UNDECLARED_IDENTIFIER')
  assert.equal(issue.category, 'semantic')
  assert.deepEqual([issue.line, issue.column], [4, 9])
  assert.equal(source.slice(issue.start, issue.end), 'ligth')
  assert.deepEqual(issue.suggestions, ['light'])
  assert.match(issue.message, /light/)
})

test('blocks, parameters, global declarations and branches have lexical scope', () => {
  valid('int n = 0; void setup(){ int n = 1; { int n = 2; } } void loop(){ int copy = n; }')
  invalid(sketch('int x; int x;'), 'E_DUPLICATE')
  invalid(sketch('{ int x = 1; } int copy = x;'), 'E_UNDECLARED_IDENTIFIER')
  invalid(sketch('if (true) int y; else int z = y;'), 'E_UNDECLARED_IDENTIFIER')
  invalid(sketch('int copy = later; int later = 1;'), 'E_UNDECLARED_IDENTIFIER')
  invalid(sketch('') + 'void f(int a){int a;}', 'E_DUPLICATE')
  invalid(sketch('') + 'void f(int a, int a){}', 'E_DUPLICATE')
  invalid(sketch('') + 'int loop;', 'E_DUPLICATE')
  invalid('void setup(){int t;} void loop(){int x = t;}', 'E_UNDECLARED_IDENTIFIER')
})

test('checks calls to later definitions, scalar values, returns and all-path fallthrough', () => {
  const helper = 'bool dark(int light){ if(light > 600) return true; else return false; }'
  valid(sketch('bool on = dark(854);') + helper)
  invalid(sketch('dark();') + helper, 'E_ARGUMENT_COUNT')
  invalid(sketch('dark("text");') + helper, 'E_TYPE_MISMATCH')
  invalid(sketch('int x = setup();'), 'E_TYPE_MISMATCH')
  invalid(sketch('int x = dark;') + helper, 'E_FUNCTION_VALUE')
  invalid(sketch('int x; x();'), 'E_NOT_CALLABLE')
  invalid(sketch('return 1;'), 'E_RETURN')
  invalid(sketch('') + 'int x(){return;}', 'E_RETURN')
  invalid(sketch('') + 'int x(int a){if(a) return a;}', 'E_MISSING_RETURN')
  invalid(sketch('') + 'int x(){return "bad";}', 'E_TYPE_MISMATCH')
  invalid(sketch('') + 'void f(void x){}', 'E_TYPE_MISMATCH')
  invalid(sketch('void value;'), 'E_TYPE_MISMATCH')
})

test('const, lvalue and operator rules distinguish legal suspicious assignments from errors', () => {
  const source = sketch('int x; if ((x = 600)) { x += 1; }')
  const [warning] = valid(source).diagnostics
  assert.equal(warning.severity, 'warning')
  assert.equal(warning.code, 'W_ASSIGN_CONDITION')
  assert.equal(source.slice(warning.start, warning.end), 'x = 600')
  assert.deepEqual(valid(sketch('int x; if(x == 600) x = 1;')).diagnostics, [])
  valid(sketch('int x = 0; float y = -0.5; x = x > 0 ? ++x : ~x;'))
  invalid(sketch('const int x;'), 'E_CONST_INIT')
  invalid(sketch('const int x = 1; x++;'), 'E_READ_ONLY')
  invalid(sketch('int x; (x + 1) = 4;'), 'E_TARGET')
  invalid(sketch('++3;'), 'E_TARGET')
  invalid(sketch('float f; f %= 2;'), 'E_INTEGER')
  invalid(sketch('int x = 1.25 & 2;'), 'E_INTEGER')
  invalid(sketch('int x = ~2e3;'), 'E_INTEGER')
  invalid(sketch('int x = true ? 1 : "a";'), 'E_TYPE_MISMATCH')
  invalid(sketch('int x = 1 + setup();'), 'E_TYPE_MISMATCH')
})

test('loop scope includes the update and body, and jumps require a loop', () => {
  valid(sketch('for (int i=0; i<3; i++) { if(i) continue; else break; } for(;;) break;'))
  valid(sketch('int n=3; for(n=0;n<5;n++); while(n) --n; do {n++;} while(n<3);'))
  invalid(sketch('for(int i=0;i<5;i++){} i++;'), 'E_UNDECLARED_IDENTIFIER')
  invalid(sketch('while(false) int temp; temp++;'), 'E_UNDECLARED_IDENTIFIER')
  invalid(sketch('break;'), 'E_LOOP_CONTROL')
  invalid(sketch('while(true) break; continue;'), 'E_LOOP_CONTROL')
  invalid(sketch('do {} while(missing);'), 'E_UNDECLARED_IDENTIFIER')
})

test('checks Arduino signatures, constants and the complete Night Light sketch', () => {
  valid(`const int LED = 9;
    void setup(){ pinMode(LED, OUTPUT); Serial.begin(9600); }
    void loop(){
      int light = analogRead(A0);
      digitalWrite(LED, light > 600 ? HIGH : LOW);
      Serial.print("Light: "); Serial.println(light); Serial.println(); delay(100UL);
    }`)
  valid(sketch(`pinMode(2, INPUT_PULLUP); bool b = digitalRead(2);
    unsigned long t = millis(); randomSeed(t);
    int n = constrain(map(analogRead(A2),0,1023,0,255),0,255);
    analogWrite(6,n); int a = max(min(random(10), random(0,20)), abs(-2));
    float x = sqrt(pow(2, 4)); int y = round(x); Serial.println(x, 2);`))
  invalid(sketch('digitalWrite(9);'), 'E_ARGUMENT_COUNT')
  invalid(sketch('Serial.print();'), 'E_ARGUMENT_COUNT')
  invalid(sketch('analogRead("A0");'), 'E_TYPE_MISMATCH')
  invalid(sketch('Serial.noSuchMethod();'), 'E_MEMBER')
  invalid(sketch('HIGH = 0;'), 'E_READ_ONLY')
  invalid(sketch('int x = A6;'), 'E_UNDECLARED_IDENTIFIER')
  invalid(sketch('delay(Serial.begin(9600));'), 'E_TYPE_MISMATCH')
  invalid(sketch('int x; x.start();'), 'E_MEMBER')
  invalid(sketch('int x = Serial;'), 'E_TYPE_MISMATCH')
  invalid(sketch('int v = Serial.print;'), 'E_FUNCTION_VALUE')
  invalid(sketch('int a = 1; (a + 1)();'), 'E_NOT_CALLABLE')
})

test('Servo requires its header, handles named instances and checks the Smart Bin sketch', () => {
  valid(`#include <Servo.h>
    #define LIMIT 20
    Servo lid;
    void setup(){ lid.attach(5); }
    void loop(){ int cm = readCm(7, 8); lid.write(cm < LIMIT ? 80 : 0); delay(100); }`)
  invalid('Servo lid;' + sketch(''), 'E_SERVO_INCLUDE')
  invalid('#include <Servo.h>\nServo lid;' + sketch('lid.write();'), 'E_ARGUMENT_COUNT')
  invalid('#include <Servo.h>\nServo lid;' + sketch('lid = 0;'), 'E_TYPE_MISMATCH')
  invalid('#include <Servo.h>\nServo lid;' + sketch('lid.read();'), 'E_MEMBER')
  invalid('#define LIMIT 20\n' + sketch('LIMIT++;'), 'E_READ_ONLY')
  invalid('#define X millis()\n' + sketch(''), 'E_CONSTANT')
})

test('array lengths and literal indices use constant values without evaluating dynamic sensors', () => {
  valid(`#define BASE 2
    const int N = BASE + 3;
    int readings[N] = {0, 1, 2};
    int averageLight() {
      int total = 0;
      for (int i = 0; i < N; i++) total += readings[i];
      return total / N;
    }
    void setup(){}
    void loop(){ readings[N - 1] = analogRead(A0); Serial.println(averageLight()); }`)
  valid(sketch('int a[0b10]; int b[010]; int c[0xE]; a[1]++; b[7]=1; c[13]=1;'))
  invalid(sketch('int data[0];'), 'E_ARRAY_SIZE')
  invalid(sketch('int data[1025];'), 'E_ARRAY_SIZE')
  invalid(sketch('int size = 2; int data[size];'), 'E_ARRAY_SIZE')
  invalid(sketch('int data[2] = {1, 2, 3};'), 'E_ARRAY_INIT')
  invalid(sketch('int data[2] = 1;'), 'E_ARRAY_INIT')
  invalid(sketch('int data[2]; data[1 + 1] = 7;'), 'E_ARRAY_BOUNDS')
  invalid(sketch('int data[2]; data[-1]++;'), 'E_ARRAY_BOUNDS')
  invalid(sketch('const int data[2] = {1}; data[0] = 4;'), 'E_READ_ONLY')
  invalid(sketch('int data[2]; data[0.5] = 1;'), 'E_INTEGER')
  invalid(sketch('int data; data[0] = 1;'), 'E_NOT_ARRAY')
  invalid(sketch('int data[2]; int x = data;'), 'E_TYPE_MISMATCH')
  invalid(sketch('int data[3];'), 'E_ARRAY_SIZE', { maxArrayLength: 2 })
  assert.throws(() => analyze(sketch(''), { maxArrayLength: -1 }), RangeError)
})

test('folds constant dimensions and catches invalid constant arithmetic', () => {
  valid(`#define WIDTH (1 << 2)
#define SIZE (WIDTH * 3 / 2)
#define SENSOR A2
const byte N = (SIZE > 2) ? SIZE : 1;
int values[N];
void setup(){}
void loop(){values[5] = analogRead(SENSOR);}`)
  valid(sketch('const int n = 5 / 2; int data[n]; data[1] = 0;'))
  valid(sketch('int a[(2 | 4) ^ 1]; int b[(16 >> 1) & 3 | 1]; int c[(8 % 3) + 1];'))
  invalid(sketch('int data[3]; data[2 * 2]++;'), 'E_ARRAY_BOUNDS')
  invalid(sketch('int n = 12 / 0;'), 'E_DIV_ZERO')
  invalid(sketch('int n = 8 % 0;'), 'E_DIV_ZERO')
  invalid(sketch('int n = 32767 + 1;'), 'E_OVERFLOW')
  invalid(sketch('int n = 1 << 16;'), 'E_SHIFT')
  invalid(sketch('unsigned long n = 4294967296UL;'), 'E_LITERAL_RANGE')
  valid(sketch('unsigned long t = 4294967295UL + 1UL; int a = -32768;'))
  valid(sketch('const byte a = 258; int b[a]; b[1] = 1;'))
  invalid(sketch('const byte a = 258; int b[a]; b[2] = 1;'), 'E_ARRAY_BOUNDS')
})

test('short-circuit and ternary branches still check names but skip unreachable arithmetic', () => {
  valid(sketch('bool a = false && (1 / 0); bool b = true || (1 / 0); int x = true ? 2 : 32767 + 1;'))
  valid(sketch('int n = 0 ? 1 / 0 : 2; int values[(false && millis()) + 1];'))
  invalid(sketch('bool a = false && missing;'), 'E_UNDECLARED_IDENTIFIER')
  invalid(sketch('bool b = true && (1 / 0);'), 'E_DIV_ZERO')
  invalid(sketch('int x = 2; x /= 0;'), 'E_DIV_ZERO')
  invalid(sketch('int x = 2; x <<= 16;'), 'E_SHIFT')
})

test('Uno capabilities check known pin arguments while allowing dynamic and miswired programs', () => {
  valid(sketch('digitalWrite(D9, LOW); int n = analogRead(0); digitalWrite(n, HIGH);'))
  valid(sketch('int soil = analogRead(A2); digitalWrite(6, soil > 300);'))
  invalid(sketch('analogRead(9);'), 'E_PIN')
  invalid(sketch('digitalWrite(14, LOW);'), 'E_PIN')
  invalid(sketch('analogWrite(4, 128);'), 'E_PIN')
  invalid(sketch('readCm(7, 28);'), 'E_PIN')
  invalid(sketch('pinMode(2.5, INPUT);'), 'E_INTEGER')
  invalid(sketch('pinMode(2, 5);'), 'E_PIN_MODE')
  invalid(sketch('analogWrite(9, 256);'), 'E_OUTPUT_RANGE')
  invalid('#include <Servo.h>\nServo lid;' + sketch('lid.write(181);'), 'E_OUTPUT_RANGE')
  invalid('#include <Servo.h>\nServo lid;' + sketch('lid.attach(99);'), 'E_PIN')
})

test('checks constant conversion at array, function call and return boundaries', () => {
  invalid(sketch('int a[2] = {40000, 2};'), 'E_OVERFLOW')
  invalid(sketch('') + 'int bad(){ return 50000; }', 'E_OVERFLOW')
  invalid(sketch('f(50000);') + 'void f(int n){}', 'E_OVERFLOW')
  invalid(sketch('') + 'Servo invalid(){ return 0; }', 'E_TYPE_MISMATCH')
  invalid(sketch('') + 'void f(static int x){}', 'E_PARAMETER')
  invalid('#include <Servo.h>\nServo a[2];' + sketch(''), 'E_TYPE_MISMATCH')
  valid(sketch('f(1);') + 'long f(int n){return 40000L;}')
})

test('accounts for guaranteed first iterations, branch exits and the for initializer scope', () => {
  valid(sketch('') + 'int f(){do{return 3;}while(false);}')
  valid(sketch('') + 'int f(){for(;;){return 2;}}')
  valid(sketch('') + 'int f(){while(true){return 2;}}')
  invalid(sketch('') + 'int f(int x){do{if(x)break;return 3;}while(false);}', 'E_MISSING_RETURN')
  invalid(sketch('') + 'int f(int x){do{if(x)continue;return 3;}while(false);}', 'E_MISSING_RETURN')
  invalid(sketch('') + 'int f(int x){while(x){return 2;}}', 'E_MISSING_RETURN')
  invalid(sketch('for(int k=0;k<3;k++){int k;}'), 'E_DUPLICATE')
  valid(sketch('for(int k=0;k<3;k++){ { int k; } }'))
})

test('warnings find nested assignments, preserve valid trees and stay isolated across sketches', () => {
  const source = sketch('int x; if(true && (x=1)) {} while((x=0) || false) break; x=3;')
  const result = valid(source)
  assert.deepEqual(result.diagnostics.map(d => source.slice(d.start, d.end)), ['x=1', 'x=0'])
  assert.deepEqual(valid(sketch('')).diagnostics, [])
  const invalidResult = analyze(sketch('int x; if(x=0) missing();'))
  assert.deepEqual(invalidResult.diagnostics.map(d => d.severity), ['warning', 'error'])
})

test('handles literal widths, characters and signed comparisons across integer promotions', () => {
  valid(sketch("char c = 'a'; char nl = '\\n'; char quote = '\\''; float y = 1e-3f;"))
  valid(sketch('int a[(1 < 2) && (4 >= 2) && (3 != 4) && (1 <= 2) && (2 == 2)];'))
  valid(sketch('const unsigned int n = 65535U + 2U; int a[n];'))
  valid(sketch('const long n = 1L; int a[n]; int mask = ~0; bool b = !false;'))
  valid(sketch('const unsigned long n = 0xffffffffUL * 0xffffffffUL; int a[n];'))
  valid(sketch('int a[8U >> 1]; int b[1 || 0]; int c[0 || 1];'))
  invalid(sketch("char c = 'λ';"), 'E_LITERAL_RANGE')
  invalid(sketch('float x = 1e70;'), 'E_LITERAL_RANGE')
  invalid(sketch('int n = 32768;'), 'E_OVERFLOW')
  invalid(sketch('int n = -32769;'), 'E_OVERFLOW')
})
