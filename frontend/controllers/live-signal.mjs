// Live sensor channel: a real sensor never jumps straight to its new value and never reads
// perfectly still. Each project owns its own physics in `project.signal`:
//   tau   — response time constant in ms (photoresistor ≈ 150 ms, soil probe ≈ 600 ms)
//   noise — standard deviation of the reading in counts or centimetres
//   loop  — sketch loop period in ms (how often the board samples and prints to Serial)
// The pure helpers below are deterministic for a given seed so tests can pin their output.

export const DEFAULT_SIGNAL={tau:160,noise:2.5,loop:200}

export function signalSpec(project){
  return {...DEFAULT_SIGNAL,...(project?.signal??{})}
}

// Park–Miller PRNG with a Box–Muller gaussian. Deterministic per seed.
export function createNoise(seed=1){
  let s=(Math.abs(Math.floor(seed))%2147483646)+1
  const next=()=>(s=s*16807%2147483647)/2147483647
  return ()=>{
    const u=Math.max(next(),1e-9),v=next()
    return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)
  }
}

// First-order lag toward the target. dt and tau share units (ms). tau<=0 settles instantly.
export function settle(value,target,dt,tau){
  if(value===null||value===undefined||!(tau>0))return target
  return target+(value-target)*Math.exp(-Math.max(0,dt)/tau)
}

export function quantize(value,{min=0,max=1023}={}){
  return Math.min(max,Math.max(min,Math.round(value)))
}

// One channel per bench. `target(null)` models a disconnected input: the reading disappears.
export function createChannel(spec,{seed=7,min=0,max=1023,instant=false}={}){
  const gauss=createNoise(seed)
  let smooth=null,goal=null,shown=null
  return {
    get target(){return goal},
    get value(){return shown},
    // Settled once the lag is buried under the sensor's own jitter.
    get settled(){return goal===null||smooth===null||Math.abs(smooth-goal)<Math.max(.5,spec.noise)},
    reset(target=null){goal=target;smooth=target;shown=target===null?null:quantize(target,{min,max})},
    setTarget(target){
      goal=target
      if(target===null){smooth=null;shown=null}
      else if(smooth===null||instant){smooth=target;shown=quantize(target,{min,max})}
    },
    // Advance by dt ms and draw a fresh noisy sample, as analogRead would.
    sample(dt){
      if(goal===null){shown=null;return null}
      smooth=instant?goal:settle(smooth,goal,dt,spec.tau)
      shown=quantize(smooth+gauss()*spec.noise,{min,max})
      return shown
    }
  }
}

// Serial Monitor ring buffer with Arduino-style millis() stamps.
export function serialLine(ms,text){
  const t=(Math.max(0,ms)/1000).toFixed(2).padStart(7,' ')
  return `${t}s  ${text}`
}
export function pushSerial(log,line,max=4){
  const next=log.concat(line)
  return next.length>max?next.slice(next.length-max):next
}

// Real electrical telemetry derived from the live reading and output state:
// - 5.00 V 10-bit Uno ADC: V = (reading / 1023) * 5.00 V
// - HC-SR04 echo round-trip: t = 2 * d / 0.0343 cm/µs ≈ 58.3 µs/cm
// - LED with 220 Ω current-limiting resistor (Vf ≈ 2.0 V): I = (5.0 - 2.0) / 220 ≈ 13.6 mA
// - SG90 micro servo on 5 V rail: ~18 mA holding, ~180 mA moving under load
export function electricalTelemetry({reading,servo=false,connected=false,lit=false,moving=false,outputOpen=false,shorted=false}={}){
  if(shorted)return {inputSub:'0.00 V · fuse open',outputSub:'5V short'}
  let inputSub='Floating'
  if(reading!==null&&reading!==undefined){
    inputSub=servo?`${Math.round(reading*58.3)} µs echo`:`${(reading*5/1023).toFixed(2)} V`
  }
  let outputSub='0.0 mA'
  if(outputOpen)outputSub='Open path'
  else if(servo)outputSub=!connected?'0.0 mA':moving?'~180 mA':'~18 mA'
  else outputSub=lit?'13.6 mA · 220Ω':'0.0 mA'
  return {inputSub,outputSub}
}
