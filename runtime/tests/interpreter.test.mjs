import test from 'node:test'
import assert from 'node:assert/strict'
import { createRuntime } from '../index.mjs'

function boot(source, options) {
  const runtime = createRuntime(options)
  const result = runtime.compile(source)
  assert.equal(result.success, true, JSON.stringify(result.diagnostics))
  runtime.start()
  return runtime
}

const counter = 'int count = 0; void setup(){ count = 10; } void loop(){ count++; }'

test('initializes globals, runs setup once and isolates persistent loop state', () => {
  const runtime = boot(counter)
  assert.deepEqual(runtime.getVariables(), { count: 10 })
  for (let cycle = 1; cycle <= 3; cycle++) {
    assert.equal(runtime.stepLoop().cycles, cycle)
    assert.equal(runtime.getVariables().count, 10 + cycle)
  }
  assert.equal(boot(counter).getVariables().count, 10)
})

test('evaluates typed arithmetic, updates, comparisons, ternaries and short-circuit conditions', () => {
  const r = boot(`
    #define LIMIT 600
    int light = 854; int out; int n; float volts; byte b = 255;
    void setup(){ volts = 5.0 * light / 1023; }
    void loop(){
      int old = n++;
      if (light > LIMIT && !(false || old)) out = HIGH;
      else out = LOW;
      b++;
      if (false && (++n > 0)) n = 99;
      if (true || ++n) light -= 300;
      n += old ? -7 / 2 : (1 << 2) | 1;
    }`)
  r.stepLoop()
  assert.deepEqual(r.getVariables(), {
    light: 554, out: 1, n: 6, volts: Math.fround(4270 / 1023), b: 0
  })
  r.stepLoop()
  assert.equal(r.getVariables().out, 0)
  assert.equal(r.getVariables().n, 4)
})

test('functions use lexical scopes, typed parameters, recursion and persistent static locals', () => {
  const r = boot(`
    int x = 9; int answer; int total;
    void setup(){}
    void loop(){
      int x = 4;
      answer = factorial(x) + readGlobal();
      total += count(258);
      { int x = 10; answer += x; }
    }
    int readGlobal(){return x;}
    int factorial(int n){ if(n <= 1) return 1; return n * factorial(n-1); }
    int count(byte step){ static int saved; saved += step; return saved; }
  `)
  r.stepLoop()
  assert.deepEqual(r.getVariables(), { x: 9, answer: 43, total: 2 })
  r.stepLoop()
  assert.equal(r.getVariables().total, 6)
})

test('handles for updates after continue, do-while checks, nested breaks and early returns', () => {
  const r = boot(`
    int sum; int found;
    void setup(){}
    int find(){for(;;){while(true){return 7;}}}
    void loop(){
      for(int i=0;i<5;i++){
        if (i==2) continue;
        int j=0;
        while (true){ if(++j>2) break; sum+=i; }
      }
      do { sum++; if (sum < 19) continue; } while(sum < 18);
      found=find();
      return;
      sum=0;
    }`)
  assert.equal(r.stepLoop().cycles, 1)
  assert.deepEqual(r.getVariables(), { sum: 18, found: 7 })
})

test('arrays zero-fill partial initializers, evaluate indexes once and snapshot by value', () => {
  const r = boot(`
    const int N=4; int a[N]={1,2}; int sum;
    void setup(){}
    void loop(){
      int i=0;
      (a[i++]) += 2;
      ++a[i];
      a[2]=a[1]++;
      (sum) = 0;
      for(int k=0;k<N;k++) sum+=a[k];
    }`)
  r.stepLoop()
  const view = r.getVariables()
  assert.deepEqual(view, { N: 4, a: [3,4,3,0], sum: 10 })
  view.a[0] = 99
  assert.equal(r.getVariables().a[0], 3)
})

test('dynamic faults stop execution at the offending source span before later writes', () => {
  for (const [body, code, fragment] of [
    ['int n; result=n;', 'E_UNINITIALIZED', 'n'],
    ['int a[2]; result=a[1];', 'E_UNINITIALIZED', 'a[1]'],
    ['int n; n+=2;', 'E_UNINITIALIZED', 'n'],
    ['int n; ++n;', 'E_UNINITIALIZED', 'n'],
    ['int i=-1; int a[2]={}; result=a[i];', 'E_ARRAY_BOUNDS', 'i'],
    ['int i=2; int a[2]; a[i]=0;', 'E_ARRAY_BOUNDS', 'i'],
    ['int n=0; result=1/n;', 'E_DIV_ZERO', 'n'],
    ['int n=32767; n++;', 'E_OVERFLOW', 'n++'],
    ['int n=16; result=1<<n;', 'E_SHIFT', 'n']
  ]) {
    const source = 'int result; void setup(){} void loop(){' + body + ' result=99;}'
    const r = boot(source)
    const state = r.stepLoop()
    assert.equal(state.status, 'error', body)
    assert.equal(state.diagnostic.code, code)
    assert.equal(state.diagnostic.category, 'runtime')
    assert.equal(source.slice(state.diagnostic.start, state.diagnostic.end), fragment)
    assert.equal(r.getVariables().result, 0)
    assert.equal(r.stepLoop().cycles, 0)
  }
})

test('resumes mid-expression on small budgets, pauses runaway loops and keeps good uploads', () => {
  const r = createRuntime({ operationsPerSlice: 5 })
  assert.equal(r.start().status, 'idle')
  assert.equal(r.compile(counter).success, true)
  assert.equal(r.getExecutionState().status, 'ready')
  r.start()
  for (let i=0; i<100 && !r.getExecutionState().cycles; i++) r.stepLoop()
  assert.equal(r.getVariables().count, 11)
  assert.equal(r.compile('bad sketch').success, false)
  assert.equal(r.getExecutionState().status, 'paused')
  assert.equal(r.getVariables().count, 11)
  r.resume()
  assert.equal(r.runSlice().operations, 5)
  r.pause()
  assert.equal(r.runSlice().operations, 0)
  assert.equal(r.stop().status, 'stopped')
  assert.deepEqual(r.getVariables(), {})
  assert.equal(r.reset().status, 'ready')
  r.compile('int x; void setup(){} void loop(){while(true) x++;}')
  r.start()
  r.resume()
  for(let i=0;i<100;i++) assert.equal(r.runSlice().reason, 'budget')
  assert.ok(r.getVariables().x > 0)
  assert.equal(r.pause().status, 'paused')
  assert.equal(r.stop().cycles, 0)
  assert.throws(() => createRuntime({ operationsPerSlice: 0 }), RangeError)
})

test('limits recursion and live storage, releasing ordinary locals and charging statics once', () => {
  const recurse = boot('void setup(){} void loop(){f();} void f(){f();}', { maxCallDepth: 4 })
  assert.equal(recurse.stepLoop().diagnostic.code, 'E_CALL_DEPTH')
  const source = 'int x; void setup(){} void loop(){ static byte s; long a[2]={}; x++; s++; }'
  const small = boot(source, { maxStorageBytes: 10 })
  assert.equal(small.stepLoop().diagnostic.code, 'E_STORAGE_LIMIT')
  const r = boot(source, { maxStorageBytes: 11 })
  for(let i=1;i<=100;i++) assert.equal(r.stepLoop().storageBytes, 3)
  assert.equal(r.getVariables().x, 100)
  assert.equal(r.reset().storageBytes, 0)
  const params = boot('void setup(){} void loop(){f(1);} void f(long x){}', { maxStorageBytes: 3 })
  assert.equal(params.stepLoop().diagnostic.code, 'E_STORAGE_LIMIT')
  assert.throws(() => createRuntime({ maxCallDepth: -1 }), RangeError)
  assert.throws(() => createRuntime({ maxStorageBytes: NaN }), RangeError)
})

test('statement steps expose source ranges, visible locals and call stack without leaking references', () => {
  const source = 'int n; void setup(){} void loop(){int x=4; n=twice(x); } int twice(int y){int z=y*2;return z;}'
  const r = boot(source)
  const first = r.step()
  assert.equal(first.status, 'paused')
  assert.equal(source.slice(first.location.start, first.location.end), 'int x=4;')
  assert.deepEqual(r.getVariables(), {n:0,x:4})
  const second = r.step()
  assert.deepEqual(second.callStack, ['loop','twice'])
  assert.deepEqual(r.getVariables(), {n:0,y:4,z:8})
  second.location.line = 777
  assert.equal(r.getCurrentLocation().line, 1)
  r.stepLoop()
  assert.deepEqual(r.getVariables(), {n:8})
  r.reset()
  assert.equal(r.getCurrentLocation(), null)
  assert.equal(r.start().status, 'running')
  assert.equal(r.getVariables().n, 0)
  assert.equal(boot('void setup(){} void loop(){}').step().cycles, 1)
})

test('hardware calls wait for one matching reply without replaying argument side effects', () => {
  const r = boot(`int n; int light;
    void setup(){pinMode(9,OUTPUT);}
    void loop(){
      light = analogRead(n++);
      digitalWrite(9, light>600 ? HIGH : LOW);
      delay(100);
    }`)
  const setup = r.getExecutionState()
  assert.equal(setup.status, 'waiting')
  assert.equal(setup.request.name, 'pinMode')
  assert.deepEqual(setup.request.args, [9, 1])
  assert.equal(r.runSlice().operations, 0)
  assert.equal(r.respond(setup.request.id), true)
  const read = r.stepLoop().request
  assert.deepEqual(read.args, [0])
  assert.equal(r.getVariables().n, 1)
  assert.equal(r.respond(setup.request.id, 900), false)
  assert.equal(r.respond(read.id, NaN), false)
  assert.equal(r.respond(read.id, 854), true)
  const write = r.stepLoop().request
  assert.equal(write.name, 'digitalWrite')
  assert.deepEqual(write.args, [9, 1])
  assert.equal(r.respond(write.id), true)
  const wait = r.stepLoop().request
  assert.equal(wait.name, 'delay')
  assert.equal(r.respond(wait.id), true)
  assert.equal(r.stepLoop().cycles, 1)
  assert.deepEqual(r.getVariables(), { n: 1, light: 854 })
  r.reset()
  r.start()
  assert.equal(r.respond(setup.request.id), false)
})

test('Serial requests carry decoded text and Servo requests identify distinct instances', () => {
  const r = boot('#include <Servo.h>\n' + String.raw`
    Servo a; Servo b;
    void setup(){Serial.print("Light:\n");}
    void loop(){a.attach(5); b.attach(6); a.write(80); Serial.println('x');}
  `)
  const print = r.getExecutionState().request
  assert.equal(print.name, 'Serial.print')
  assert.deepEqual(print.args, ['Light:\n'])
  assert.equal(r.respond(print.id, 7), true)
  const a = r.stepLoop().request
  assert.equal(a.name, 'Servo.attach')
  assert.ok(a.receiver)
  r.respond(a.id, 1)
  const b = r.stepLoop().request
  assert.notEqual(b.receiver, a.receiver)
  r.respond(b.id, 2)
  const write = r.stepLoop().request
  assert.equal(write.receiver, a.receiver)
  assert.deepEqual(write.args, [80])
  r.respond(write.id)
  assert.deepEqual(r.stepLoop().request.argumentTypes, ['char'])
  const bad = boot('int p=4; void setup(){} void loop(){analogWrite(p,32);}')
  assert.equal(bad.stepLoop().diagnostic.code, 'E_PIN')
})

test('pure Arduino utilities run locally and seeded random sequences replay after reset', () => {
  const r = boot(`
    long scaled; int a; int b; float power; long rounded; long first; long second;
    void setup(){randomSeed(17);}
    void loop(){
      scaled=map(511,0,1023,0,255); a=abs(-7); b=constrain(max(3,min(12,10)),0,8);
      power=pow(sqrt(9),2); rounded=round(-2.5); first=random(100); second=random(10,20);
    }`)
  assert.equal(r.stepLoop().cycles, 1)
  const values = r.getVariables()
  assert.deepEqual([values.scaled, values.a, values.b, values.power, values.rounded], [127,7,8,9,-3])
  assert.ok(values.first >= 0 && values.first < 100)
  assert.ok(values.second >= 10 && values.second < 20)
  r.reset()
  r.start()
  r.stepLoop()
  assert.deepEqual(r.getVariables(), values)
  const bad = boot('void setup(){} void loop(){map(1,0,0,0,10);}')
  assert.equal(bad.stepLoop().diagnostic.code, 'E_DIV_ZERO')
})

test('conditional expressions preserve their common numeric type without running the unused arm', () => {
  const r = boot(`float result; int n;
    void setup(){}
    void loop(){result = (true ? 1 : 2.5) / 2; n = false ? ++n : 4;}`)
  r.stepLoop()
  assert.equal(r.getVariables().result, 0.5)
  assert.equal(r.getVariables().n, 4)
})

test('a helper called during global initialization cannot read storage that is not ready', () => {
  for (const body of ['return later;', 'later=1;return 1;', 'return list[0];']) {
    const r = boot('int first=f(); int later; int list[2]; int f(){' + body + '} void setup(){} void loop(){}')
    assert.equal(r.getExecutionState().diagnostic.code, 'E_UNINITIALIZED')
  }
})

test('repeated full slices without a loop boundary warn without terminating the program', () => {
  const r = boot('void setup(){} void loop(){for(;;);}', { operationsPerSlice: 50 })
  for(let i=0;i<10;i++) r.runSlice()
  const state = r.getExecutionState()
  assert.equal(state.status, 'running')
  assert.equal(state.warning.code, 'W_LONG_SLICE_RUN')
  assert.equal(state.warning.severity, 'warning')
  assert.equal(r.reset().warning, null)
  assert.equal(r.compile(counter).success, true)
  r.start()
  r.runSlice()
  assert.ok(r.getExecutionState().cycles > 0)
})

test('map checks signed long intermediates before cancellation or division', () => {
  for (const args of ['2147483647L,-1L,1L,0,0', '0L,-2147483647L,2147483647L,0,1',
    '0,0,1,-2147483647L,2147483647L']) {
    const r = boot('long x; void setup(){x=map(' + args + ');} void loop(){}')
    assert.equal(r.getExecutionState().diagnostic.code, 'E_OVERFLOW')
  }
})

test('pause retains a pending input and replies cannot implicitly resume a paused sketch', () => {
  const r = boot('int n; void setup(){} void loop(){n=analogRead(A0);}')
  const a = r.stepLoop().request
  assert.equal(r.pause().status, 'paused')
  assert.equal(r.step().operations, 0)
  assert.equal(r.resume().status, 'waiting')
  r.pause()
  assert.equal(r.respond(a.id, 123), true)
  assert.equal(r.getExecutionState().status, 'paused')
  assert.equal(r.runSlice().operations, 0)
  assert.equal(r.getVariables().n, 0)
  r.stepLoop()
  assert.equal(r.getVariables().n, 123)
})

test('busy-loop warnings locate the active loop even if its body has no statements', () => {
  const source = 'void setup(){}\nvoid loop(){while(true){}}'
  const r = boot(source, { operationsPerSlice: 20 })
  for (let i = 0; i < 8; i++) r.runSlice()
  const { warning } = r.getExecutionState()
  assert.equal(warning.line, 2)
  assert.equal(source.slice(warning.start, warning.end), 'while(true){}')
})

test('successful uploads reset locals and globals, failed ones preserve pending requests', () => {
  const r = boot('int x; void setup(){x=analogRead(A0);} void loop(){}')
  const request = r.getExecutionState().request
  assert.equal(r.compile('void loop(){}').success, false)
  assert.equal(r.getExecutionState().request.id, request.id)
  const result = r.compile('int x; void setup(){if(x=1) x++;} void loop(){}')
  assert.equal(result.success, true)
  assert.equal(result.diagnostics[0].severity, 'warning')
  assert.equal(r.respond(request.id, 999), false)
  assert.equal(r.start().phase, 'loop')
  assert.equal(r.getVariables().x, 2)
})
