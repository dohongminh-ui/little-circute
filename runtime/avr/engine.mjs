import { CPU, avrInstruction, AVRIOPort, portBConfig, portCConfig, portDConfig,
  AVRTimer, timer0Config, timer1Config, timer2Config, AVRADC, adcConfig,
  AVRUSART, usart0Config, PinState } from 'avr8js'

export const maxHexBytes = 131072
const cyclesPerMs = 16000

/** Decode a flash-only Intel HEX image, with explicit little-endian word order. */
export function parseHex(text) {
  if (typeof text !== 'string' || text.length > maxHexBytes) throw Error('Expected HEX up to 128 KiB.')
  const bytes = new Int16Array(32768).fill(-1)
  let base=0, ended=false
  for (const [i,line] of text.trim().split(/\r?\n/).entries()) {
    const fail = message => { throw Error('HEX line '+(i+1)+' · '+message) }
    if (ended || line.length>521 || !/^:(?:[\da-f]{2}){5,}$/i.test(line)) fail('Invalid record.')
    const record=line.slice(1).match(/../g).map(pair=>parseInt(pair,16))
    const [count,hi,lo,type,...data]=record
    const offset=hi*256+lo
    if (record.length!==count+5) fail('Incorrect length.')
    if (record.reduce((sum,n)=>sum+n,0)%256) fail('Checksum mismatch.')
    if (type===0) {
      const start=base+offset
      if (start+count>bytes.length) fail('Outside Uno flash.')
      for(let n=0;n<count;n++) {
        if(bytes[start+n]!==-1) fail('Overlapping data.')
        bytes[start+n]=data[n]
      }
    } else if(type===1 && !offset && !count) ended=true
    else if((type===2 || type===4) && !offset && count===2) {
      base=(data[0]*256+data[1])*(type===2?16:65536)
      if(base>=bytes.length) fail('Outside Uno flash.')
    } else fail('Expected flash data, extended address or end record.')
  }
  if(!ended || bytes[0]<0 || bytes[1]<0) throw Error('HEX needs a reset word and an end record.')
  const flash=new Uint16Array(bytes.length/2)
  for(let i=0;i<flash.length;i++) flash[i]=(bytes[2*i]&255)|((bytes[2*i+1]&255)<<8)
  return flash
}

function board(flash) {
  const cpu=new CPU(flash,2048)
  const d=new AVRIOPort(cpu,portDConfig), b=new AVRIOPort(cpu,portBConfig)
  new AVRIOPort(cpu,portCConfig)
  for(const config of [timer0Config,timer1Config,timer2Config]) new AVRTimer(cpu,config)
  const adc=new AVRADC(cpu,adcConfig)
  const uart=new AVRUSART(cpu,usart0Config,16000000)
  let serial='', deadline=0, edges=[], dropped=0
  uart.onByteTransmit=byte=>{ serial=(serial+String.fromCharCode(byte)).slice(-2048) }
  const outputs={}, pulses={}, rises={}, falls={}
  function observe(port,offset,count) {
    port.addListener(()=>{
      for(let i=0;i<count;i++) {
        const pin='D'+(offset+i), state=port.pinState(i)
        if(state!==PinState.High && state!==PinState.Low) {
          delete outputs[pin]
          delete rises[pin]
          delete falls[pin]
          delete pulses[pin]
          continue
        }
        const value=state===PinState.High
        if(outputs[pin]===value) continue
        outputs[pin]=value
        if(edges.length<256) edges.push({pin,value,timestamp:cpu.cycles/cyclesPerMs})
        else dropped++
        const us=cpu.cycles/16
        if(value) {
          const period=us-rises[pin]
          if(period>0 && period<=25000 && falls[pin]>rises[pin])
            pulses[pin]={period,high:falls[pin]-rises[pin]}
          rises[pin]=us
        } else falls[pin]=us
      }
    })
  }
  observe(d,0,8)
  observe(b,8,6)
  return function tick(ms,inputs={}) {
    if(!Number.isInteger(ms)||ms<0||ms>20) throw RangeError('Use a 0–20 ms slice.')
    for(const [pin,value] of Object.entries(inputs)) {
      if(/^A[0-5]$/.test(pin) && Number.isInteger(value) && value>=0 && value<=1023)
        adc.channelValues[Number(pin[1])]=(value+0.5)*5/1024
      else if(/^D([0-9]|1[0-3])$/.test(pin) && typeof value==='boolean') {
        const index=Number(pin.slice(1))
        ;(index<8?d:b).setPin(index%8,value)
      } else throw RangeError('Invalid input for '+pin)
    }
    edges=[]
    dropped=0
    deadline+=ms*cyclesPerMs
    while(cpu.cycles<deadline) {
      if(!(cpu.pc>=0 && cpu.pc<flash.length)) throw Error('Program left Uno flash. Reset or load different firmware.')
      avrInstruction(cpu)
      cpu.tick()
    }
    for(const pin in pulses) if(cpu.cycles/16-rises[pin]>pulses[pin].period*2) delete pulses[pin]
    return {cycles:cpu.cycles,timestamp:cpu.cycles/cyclesPerMs,outputs:{...outputs},
      pulses:structuredClone(pulses),edges,dropped,serial}
  }
}

export function createAVR() {
  let image, advance
  function reset() {
    if(!image) throw Error('Load Uno firmware first.')
    advance=board(image.slice())
    return advance(0)
  }
  return {
    load(text) { image=parseHex(text); return reset() },
    reset,
    tick(ms,inputs) {
      if(!advance) throw Error('Load Uno firmware first.')
      return advance(ms,inputs)
    }
  }
}
