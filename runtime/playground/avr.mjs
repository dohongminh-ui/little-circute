import { createRuntimeClient } from '../execution/client.mjs'
import { maxHexBytes } from '../avr/engine.mjs'

const hints={
  Blink:'Watch D13 change every second.',
  NightLight:'Move A0 above 600 to light D9. Serial prints the sampled value every 100 ms.',
  Fade:'Move A1 to change the PWM duty on D6.',
  Interrupt:'Switch D2 from LOW to HIGH to toggle D13.',
  ServoPulse:'Move A0 to vary the D9 pulse from 1 to 2 ms every 20 ms.'
}

export function setupAVR(spawn,onOpen) {
  const $=id=>document.getElementById(id)
  const dialog=$('avr'), picker=$('firmware'), file=$('hexFile')
  const pins=Array.from({length:14},(_,i)=>{
    const el=document.createElement('span')
    el.dataset.pin='D'+i
    $('avrPins').append(el)
    return el
  })
  const inputs={D2:false}
  for(const pin of ['A0','A1']) {
    const slider=$('avr'+pin)
    slider.oninput=()=>slider.nextElementSibling.value=inputs[pin]=slider.valueAsNumber
    slider.oninput()
  }
  $('avrD2').onclick=()=>{
    inputs.D2=!inputs.D2
    $('avrD2').setAttribute('aria-pressed',inputs.D2)
    $('avrD2').textContent=inputs.D2?'D2 HIGH':'D2 LOW'
  }

  let client, running=false, busy=false, current='Blink', history=[], cycles=0
  function controls() {
    $('avrRun').textContent=running?'Pause':cycles?'Resume':'Run'
    $('avrStep').disabled=running||busy
    $('avrStatus').textContent=running?'Running':cycles?'Paused':'Ready'
  }
  function paint(frame) {
    cycles=frame.cycles
    $('avrTime').textContent=frame.timestamp.toFixed(2)+' ms · '+cycles.toLocaleString()+' cycles'
    pins.forEach(el=>{
      const pin=el.dataset.pin
      const state=frame.outputs[pin]===undefined?'IN':frame.outputs[pin]?'HIGH':'LOW'
      el.dataset.level=state
      el.textContent=pin+' '+state
      el.title=pin+' '+state
    })
    $('avrPulse').textContent=Object.entries(frame.pulses).map(([pin,{period,high}])=>
      pin+' · '+(100*high/period).toFixed(1)+'% · '+high.toFixed(1)+' µs high / '+period.toFixed(1)+' µs').join('\n')
    if(!cycles) history=[]
    for(const e of frame.edges) history.push(e.timestamp.toFixed(3)+'   '+e.pin+(e.value?' ↑ HIGH':' ↓ LOW'))
    if(frame.dropped) history.push(frame.dropped+' more edges omitted')
    history=history.slice(-5)
    $('avrEdges').textContent=history.join('\n')
    const serial=$('avrSerial')
    serial.textContent=frame.serial
    serial.scrollTop=serial.scrollHeight
  }
  let queue=Promise.resolve()
  function action(task) {
    const owner=client
    queue=queue.then(async()=>{
      if(owner!==client) return
      try {
        const frame=await task(owner)
        if(owner===client) paint(frame)
      } catch(error) {
        if(owner!==client) return
        running=false
        picker.value=current
        $('avrError').textContent=error.message
      } finally { controls() }
    })
    return queue
  }
  function load(name,custom) {
    running=false
    controls()
    action(async owner=>{
      if(custom?.size>maxHexBytes) throw Error('Choose an Uno HEX file up to 128 KiB.')
      const item=LAB_FIRMWARE[name]
      const frame=await owner.call('load',custom?await custom.text():item.hex)
      if(owner!==client) return frame
      current=name
      if(custom) {
        savedFile=custom
        picker.querySelector('[value=custom]')?.remove()
        picker.add(new Option(custom.name,'custom'))
      }
      picker.value=current
      $('avrError').textContent=''
      $('avrHint').textContent=hints[name]||'Uno firmware · A0, A1 and D2 are adjustable.'
      $('avrDetails').hidden=!!custom
      $('avrSource').textContent=item?.source||''
      return frame
    })
  }
  picker.onchange=()=>{
    if(picker.value==='custom') load('custom',savedFile)
    else load(picker.value)
  }
  let savedFile
  $('avrImport').onclick=()=>file.click()
  file.onchange=()=>{
    const chosen=file.files[0]
    if(!chosen) return
    file.value=''
    load('custom',chosen)
  }
  $('avrReset').onclick=()=>{
    running=false
    $('avrError').textContent=''
    action(owner=>owner.call('reset'))
  }
  $('avrRun').onclick=()=>{ running=!running; controls() }
  function step(ms) {
    busy=true
    action(owner=>owner.call('tick',ms,inputs)).finally(()=>{busy=false;controls()})
  }
  $('avrStep').onclick=()=>step(20)
  let last=0
  function animate(now) {
    if(!dialog.open) return
    if(running&&!busy&&!document.hidden) {
      step(Math.min(20,Math.max(1,Math.round(now-last))))
      last=now
    }
    requestAnimationFrame(animate)
  }
  $('openAVR').onclick=()=>{
    dialog.showModal()
    onOpen(true)
    client=createRuntimeClient({engine:'avr'},spawn)
    load(current,current==='custom'?savedFile:null)
    requestAnimationFrame(animate)
  }
  $('avrClose').onclick=()=>dialog.close()
  dialog.onclose=()=>{
    running=false
    client.close()
    client=null
    onOpen(false)
  }
}
