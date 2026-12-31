import test from 'node:test'
import assert from 'node:assert/strict'
import { createRuntime } from '../index.mjs'

function debug(source,options={}) {
  const r=createRuntime({board:'uno-r3',debug:true,...options})
  assert.equal(r.compile(source).success,true)
  return r
}

test('explain records real operands, reads and writes at their virtual timestamps',()=>{
  const source=`int light; void setup(){}
void loop(){
  light=analogRead(A0);
  digitalWrite(9,light > 600);
  delay(10);
}`
  const r=debug(source)
  r.setInputs({analog:{A0:{value:600}}})
  r.setInputs({timestamp:10,analog:{A0:{value:601}}})
  const events=[...r.start().events,...r.tick(10).events]
  const comparisons=events.filter(e=>e.kind==='comparison')
  assert.deepEqual(comparisons.map(e=>[e.timestamp,source.slice(e.start,e.end),e.left,e.operator,e.right,e.result]),
    [[0,'light > 600',600,'>',600,false],[10,'light > 600',601,'>',600,true]])
  assert.deepEqual(events.filter(e=>e.name==='analogRead').map(e=>e.value),[600,601])
  assert.deepEqual(events.filter(e=>e.name==='digitalWrite').map(e=>e.args),[[9,0],[9,1]])
  assert.equal(r.getExecutionState().events.length,0)
})

test('stop before the assignment, step into the helper then return without running the next line',()=>{
  const r=debug(`int n;
int twice(int x){
  int temp=x*2;
  return temp;
}
void setup(){}
void loop(){
  n=twice(4);
  n++;
  delay(10);
}`)
  r.setBreakpoints([8])
  let s=r.start()
  assert.equal(s.reason,'breakpoint')
  assert.equal(s.status,'paused')
  assert.equal(r.getVariables().n,0)
  assert.equal(r.step().location.line,3)
  assert.deepEqual(r.getExecutionState().callStack,['loop','twice'])
  assert.equal(r.getVariables().temp,8)
  assert.equal(r.step({mode:'out'}).location.line,8)
  assert.equal(r.getVariables().n,8)
  r.resume()
  s=r.tick(100)
  assert.equal(s.reason,'breakpoint')
  assert.equal(s.timestamp,10)
  assert.equal(s.remainingMs,0)
  assert.equal(r.step({mode:'over'}).location.line,8)
  assert.equal(r.getVariables().n,8)
  r.setBreakpoints([])
  assert.equal(r.stepLoop({advanceDelay:true}).reason,'loop')
  assert.equal(r.getVariables().n,9)
})

test('waits and branches preserve actual control flow without evaluating skipped expressions',()=>{
  const r=debug(`int n;
void setup(){}
void loop(){
  n=analogRead(A0);
  if(n>0 && ++n>1) digitalWrite(9,HIGH);
  delay(20);
}`)
  const wait=r.start()
  assert.equal(wait.events.at(-1).kind,'fault')
  assert.equal(r.tick(10).events.length,0)
  r.setInputs({analog:{A0:{value:0}}})
  const s=r.tick(0)
  assert.equal(s.events.filter(e=>e.kind==='comparison').length,1)
  assert.equal(s.events.find(e=>e.kind==='branch').taken,false)
  assert.equal(s.events.find(e=>e.kind==='assignment').value,0)
  assert.equal(r.getVariables().n,0)
  assert.deepEqual(s.transitions,[])
})

test('trace buffers remain bounded, do not change virtual timing and are opt-in',()=>{
  const program='void setup(){} void loop(){for(int i=0;i<100;i++){digitalWrite(9,i%2);}}'
  function run(enabled){
    const r=debug(program,{debug:enabled})
    const start=r.start()
    return [start,r.tick(100)]
  }
  const [a,b]=run(true), [plain,normal]=run(false)
  assert.equal(plain.events,undefined)
  assert.equal(b.events.length,256)
  assert.ok(b.dropped>0)
  assert.deepEqual(a.transitions,plain.transitions)
  assert.deepEqual(b.transitions,normal.transitions)
})

test('observing every iteration cannot advance the virtual clock or alter a command',()=>{
  function execute(lines){
    const r=debug('int n; void setup(){} void loop(){while(n<1000){\n n++;\n } digitalWrite(9,millis()>91);delay(1000);}')
    r.setBreakpoints(lines)
    let s=r.start()
    for(let i=0;i<1050 && !s.outputs.D9;i++){
      if(s.reason==='breakpoint') assert.notEqual(r.resume().reason,'breakpoint')
      s=r.tick(100)
    }
    return s.transitions[0]
  }
  assert.deepEqual(execute([2]),execute([]))
})

test('out of a condition stops before executing its selected branch',()=>{
  const r=debug('int n; bool helper(){\n return true;\n}\nvoid setup(){} void loop(){if(helper()){\n n++;\n}}')
  r.setBreakpoints([2])
  assert.equal(r.start().reason,'breakpoint')
  const s=r.step({mode:'out'})
  assert.deepEqual(s.callStack,['loop'])
  assert.equal(s.location.line,5)
  assert.equal(r.getVariables().n,0)
  r.step()
  assert.equal(r.getVariables().n,1)
})

test('a conditional decision precedes the chosen helper and its delay',()=>{
  const r=debug('int f(){delay(10);return 1;} void setup(){int n=1>0?f():0;}void loop(){}')
  const events=r.start().events
  assert.deepEqual(events.filter(e=>e.kind==='branch'||e.name==='f').map(e=>[e.kind,e.timestamp]),
    [['branch',0],['enter',0]])
})
