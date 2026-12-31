export const fan = {
  parts:['Motor & cradle','Propeller','Wire guard','Thermostat','MOSFET driver','Flyback diode'],
  leads:['Probe +','Probe out','Motor +','Motor −','Diode stripe','Diode A'],
  sockets:['5 V','TEMP','5 V','DRAIN','5 V','DRAIN'],
  advice:['Power the probe from 5 V.','Feed the probe into TEMP.','Supply the motor from 5 V.','Switch motor − through the MOSFET drain.','Diode reversed? Stripe to 5 V, anode to drain to catch switch-off spikes.','Return the diode anode to DRAIN.']
}
export const chime={
  parts:['Door & hinges','Latch magnet','Reed capsule','Tone driver','Piezo bell','10 kΩ pull-up'],
  leads:['Reed A','Reed B','Bell +','Bell −','10 kΩ A','10 kΩ B'],
  sockets:['IN','GND','TONE','GND','5 V','IN']
}
export function start(id,mode){
  const door=id==='door-chime'
  const repair=mode==='repair'
  return {id,count:repair?6:0,links:repair?door?[0,1,2,4,3,5]:[0,1,2,3,5,4]:Array(6).fill(null),
    power:false,running:false,step:0,value:door?2:22,target:30,armed:false,mute:false}
}
export function restore(id,mode,x){
  if(x?.id===id&&Number.isInteger(x.count)&&x.count>=0&&x.count<=6&&Array.isArray(x.links)&&x.links.length===6&&x.links.every(i=>i===null||Number.isInteger(i)&&i>=0&&i<6)&&Number.isFinite(x.value)&&Number.isFinite(x.target)){
    return {state:{...x,power:false,running:false,armed:false},paused:!!(x.power||x.running||x.armed)}
  }
  return {state:start(id,mode),paused:false}
}
export function fault(s){
  if(s.count<6)return 'Finish assembly first.'
  if(s.links.includes(null))return 'Connect every lead.'
  if(s.id==='door-chime'){
    const nets=s.links.map(i=>chime.sockets[i])
    const pair=i=>nets.slice(i,i+2).sort().join('/')
    if(pair(4)!=='5 V/IN')return 'Fit the pull-up between IN and 5 V so the open input cannot float.'
    if(pair(0)!=='GND/IN')return 'The closed reed should ground IN.'
    return nets[2]==='TONE'&&nets[3]==='GND'?'':'Drive bell + from TONE and return − to GND.'
  }
  const d=fan
  return d.advice[d.sockets.findIndex((net,i)=>net!==d.sockets[s.links[i]])]||''
}
export function sample(s,value,target=s.target){
  if(target!==s.target){s.target=target;s.step=0}
  const before=s.value
  s.value=value
  if(!s.power||fault(s)){s.running=false;return}
  if(s.id==='door-chime'){
    const edge=before<=6&&value>6
    if(edge&&!s.armed&&!s.step)s.step=1
    if(edge&&s.armed&&s.step===1)s.step=2
    if(value<=6&&s.armed&&s.step===2)s.step=3
    return edge&&s.armed
  }
  if(value>=s.target){s.running=true;if(!s.step)s.step=1}
  else if(value<=s.target-3){s.running=false;if(s.step===2)s.step=3}
  else if(s.running&&s.step===1)s.step=2
}
