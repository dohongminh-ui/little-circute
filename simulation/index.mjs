// Member 2: Electronics simulation module.
// Pure, board-driven connectivity, sensor sampling, and output resolution with zero hardcoded project pins.
import {FAULTS,UNO_R3} from '../shared/contracts.mjs'

export const isSocket=end=>typeof end==='string'

export function storeWire(links,index,ends=null){
  return links.map((pair,i)=>i===index?ends:pair)
}

export function freePositions(links,clear){
  const occupied=links.flat().filter(p=>p&&!isSocket(p))
  const available=p=>clear(p)&&occupied.every(o=>Math.hypot(p.x-o.x,p.z-o.z)>.65)
  for(const z of [4.6,5.6,3.6,-4.4,-5.5,6.45,-6.4,2,-2,0]){
    for(const x of [2.4,5.6,0,8.3,-4.4,-8.3]){
      const pair=[{x:x-1.65,z},{x:x+1.65,z}]
      if(pair.every(available)&&clear({x,z}))return pair
    }
  }
  return null
}

// Each jumper is bidirectional. Relocating to an occupied socket exchanges plugs.
export function relocate(links,index,end,target){
  const next=links.map(pair=>pair?.slice()??null)
  const old=links[index][end]
  for(const pair of next)if(pair)for(let i=0;i<2;i++)if(pair[i]===target)pair[i]=old
  next[index][end]=target
  return next
}

export function strip(pin){
  if(/^GND[123]$/.test(pin))return 'GND'
  if(/^[a-j]\d+$/.test(pin))return (pin[0]<='e'?'upper':'lower')+pin.slice(1)
  if(/^(Top|Bottom) [+-] /.test(pin))return pin.split(' ').slice(0,2).join(' ')
  return pin
}

function buildGraph(links){
  const nets=new Map()
  function root(pin){
    let key=strip(pin)
    while(nets.has(key))key=nets.get(key)
    return key
  }
  for(const pair of links){
    if(!pair||!pair.every(isSocket))continue
    const l=root(pair[0]),r=root(pair[1])
    if(l!==r)nets.set(l,r)
  }
  return (a,b)=>root(a)===root(b)
}

// Compute dynamic component contact sockets when component legs are moved to alternate breadboard columns.
export function contactsForColumns(baseContacts,{sensorCol,outputCol,returnCol}={}){
  const next={...baseContacts}
  if(Number.isInteger(sensorCol)&&sensorCol>=1&&sensorCol<=27){
    next.supply='f'+sensorCol
    next.ground='f'+(sensorCol+1)
    next.signal='f'+(sensorCol+2)
    if(baseContacts.trigger)next.trigger='f'+(sensorCol+3)
  }
  if(Number.isInteger(outputCol)&&outputCol>=1&&outputCol<=30){
    next.output='e'+outputCol
  }
  if(Number.isInteger(returnCol)&&returnCol>=1&&returnCol<=30){
    next.return='e'+returnCol
    if(baseContacts.driveSupply)next.driveSupply='e'+(returnCol+1)
  }
  return next
}

export function trace(links,contacts,input,output){
  const joins=buildGraph(links)
  const short=joins('5V','GND')||joins('3V3','GND')||joins('5V','3V3')
  const power=!short&&joins('5V',contacts.supply)&&joins('GND',contacts.ground)
  const triggered=!contacts.trigger||joins(contacts.triggerPin,contacts.trigger)
  const sensor=power&&triggered&&joins(input,contacts.signal)
  const lamp=!short&&(!contacts.driveSupply||joins('5V',contacts.driveSupply))&&joins(output,contacts.output)&&joins('GND',contacts.return)
  const faultCode=short?FAULTS.SUPPLY_SHORT:!power?FAULTS.SENSOR_POWER_MISSING:!triggered?FAULTS.TRIGGER_DISCONNECTED:!sensor?FAULTS.PIN_MISMATCH:!lamp?FAULTS.OUTPUT_PATH_OPEN:null
  const fault=short?'Supply short':!power?'Sensor power missing':!triggered?'Trigger disconnected':!sensor?'No signal on '+input:!lamp?(contacts.device??'LED')+' path open':null
  return {sensor,lamp,fault,faultCode}
}

// Member 2 core API: sample(circuit, inputPin, environment) -> { reading, fault }
// Never returns 0 for a missing signal; 0 is a legitimate sensor reading.
export function sample(circuit,inputPin,environment){
  const board=circuit.board??UNO_R3
  const supported=board.analog.includes(inputPin)||board.digital.includes(inputPin)
  if(!supported)return {reading:null,fault:FAULTS.PIN_MISMATCH}
  const t=trace(circuit.links,circuit.contacts,inputPin,circuit.outputPin)
  if(!t.sensor){
    return {reading:null,fault:t.faultCode??FAULTS.PIN_MISMATCH}
  }
  const reading=typeof circuit.rawReading==='number'
    ?circuit.rawReading
    :typeof circuit.sensorModel==='function'
      ?circuit.sensorModel(environment)
      :environment
  return {reading,fault:null}
}

// Member 2 core API: resolveOutputs(circuit, writes) -> { [deviceId]: { on: boolean } }
export function resolveOutputs(circuit,writes){
  const id=circuit.outputId??'lamp'
  const joins=buildGraph(circuit.links)
  const short=joins('5V','GND')||joins('3V3','GND')||joins('5V','3V3')
  if(short)return {[id]:{on:false,fault:FAULTS.SUPPLY_SHORT}}
  const powered=(!circuit.contacts.driveSupply||joins('5V',circuit.contacts.driveSupply))&&joins('GND',circuit.contacts.return)
  let driven=false
  if(powered){
    for(const [pin,val] of Object.entries(writes||{})){
      if(val&&joins(pin,circuit.contacts.output)){driven=true;break}
    }
  }
  return {[id]:{on:driven}}
}

// Movement of the cable jacket never changes a socket assignment.
export function moveCable(pair,route,dx,dz,clear){
  if(pair.every(isSocket)){
    const offset={x:(route?.x??0)+dx,z:(route?.z??0)+dz}
    return {pair,route:offset}
  }
  const next=pair.map(end=>isSocket(end)?end:{x:end.x+dx,z:end.z+dz})
  return next.every(end=>isSocket(end)||clear(end))?{pair:next,route}:null
}
