import { createRuntimeClient } from '../execution/client.mjs'
import { analyze } from '../language/analyzer.mjs'
import { createEditor } from './editor.mjs'
import { icon } from './icons.mjs'
import { drawing } from './bench.mjs'
import { plotter } from './plotter.mjs'
import { debuggerPanel } from './debugger.mjs'
import { sockets, optionsFor, lessons, pinConflict, channels, pins, sketches, inputs, preset, validate } from './projects.mjs'
import { restore, persist, availableName, sketchbook } from './library.mjs'

const $ = id=>document.getElementById(id)
const all = selector=>[...document.querySelectorAll(selector)]
const show = (id,text)=>{ if ($(id).textContent!==text) $(id).textContent=text }
const message = text=>show('message',text)
const {drafts,current}=restore()
let project=current
const sessions=new Map()
const editorStates=new WeakMap()
show('saved','Local sketch')
function save() {
  try { validate(project) } catch {
    show('saved','Unsaved · 64 KiB limit')
    return
  }
  try {
    persist(drafts,project.name)
    show('saved','Saved locally')
  } catch { show('saved','Export to save') }
}

import { setupAVR } from './avr.mjs'
function spawnWorker() {
  const url=URL.createObjectURL(new Blob([LAB_WORKER],{type:'text/javascript'}))
  try { return new Worker(url) } finally { URL.revokeObjectURL(url) }
}
const makeClient = ()=>createRuntimeClient({board:'uno-r3',debug:true},spawnWorker)
let client=makeClient()
const call=(...args)=>client.call(...args)
let state = {timestamp:0,outputs:{},modes:{},status:'idle'}
let live = null, running = false, editing, font = 15
const editor = createEditor($('editor'),project.source,text=>{
  project.source=text
  debug.changed()
  if (live!==null) enqueue(()=>call('setBreakpoints',[]))
  clearTimeout(editing)
  editing=setTimeout(()=>{save(); verify(false)},350)
  message('Draft changed · Run to upload')
  queueMicrotask(()=>editor.mark(null))
},lines=>{
  if (live===project.source) enqueue(()=>call('setBreakpoints',lines))
  message(lines.length?'Breakpoints · '+lines.join(', '):'Breakpoints cleared')
})
$('breakpoint').onclick=()=>editor.toggle()
$('scene').innerHTML=drawing
for (const rate of [0.1,0.5,1,2,5,10]) $('speed').add(new Option(rate+'×',rate,false,rate===1))
for (const id of ['servoPin','ledPin']) for (const pin of pins) $(id).add(new Option(pin,pin))
const components={...sockets,led:'LED',servo:'Servo'}
$('configure').onclick=()=>{
  $('wires').replaceChildren()
  show('wireError','')
  for (const [key,name] of Object.entries(components)) {
    const label=document.createElement('label')
    label.textContent=name
    const control=document.createElement('select')
    control.id='wire-'+key
    if (key in sockets) control.add(new Option('Disconnected',''))
    for (const pin of optionsFor(key)) control.add(new Option(pin,pin))
    control.value=project.wiring[key] ?? project[key]
    label.append(control)
    $('wires').append(label)
  }
  $('connections').showModal()
}
$('connect').onclick=()=>{
  const next=structuredClone(project)
  for (const key of Object.keys(components)) {
    const pin=$('wire-'+key).value
    if (key in sockets) next.wiring[key]=pin
    else next[key]=pin
  }
  const conflict=pinConflict(next)
  if (conflict) return show('wireError',conflict)
  pinWarning=null
  Object.assign(project,next)
  dirty=true
  setupControls()
  outputs()
  save()
  $('connections').close()
}
function setupControls() {
  showLesson()
  $('channel').replaceChildren()
  for (const [pin,[name]] of Object.entries(channels)) {
    $('channel').add(new Option(name+' · '+(project.wiring[pin]||'Off'),pin))
  }
  $('example').replaceChildren()
  for (const name of new Set([...drafts.keys(),...Object.keys(sketches)])) {
    $('example').add(new Option(name+'.ino',name))
  }
  $('example').value=project.name
  $('channel').value=project.sensor
  $('ledPin').value=project.led
  $('servoPin').value=project.servo
  sensor()
}
function sensor() {
  const pin=project.sensor
  const [,max]=channels[pin]
  const value=project.values[pin]
  $('sensor').max=max
  $('sensor').value=value
  $('sensor').style.setProperty('--value',value/max*100+'%')
  show('min',max===1?'LOW':'0')
  show('max',max===1?'HIGH':String(max))
  show('reading',max===1?(value?'HIGH':'LOW'):String(value)+(pin==='D8'?' cm':''))
  show('sensorLabel',project.wiring[pin]||'—')
}
let pinWarning=null
function outputs() {
  const led=state.outputs[project.led], servo=state.outputs[project.servo]
  const level=led?.mode==='pwm'?led.value/255:led?.mode==='digital'?Number(led.value):0
  show('lamp',Math.round(level*100)+'%')
  show('angle',servo?.mode==='servo'?servo.value+'°':'—')
  show('ledLabel',project.led)
  $('halo').style.opacity=level
  document.querySelector('.meter div').style.width=level*100+'%'
  const input=Object.values(project.wiring).find(pin=>pin && state.outputs[pin])
  const conflict=led?.mode==='servo' || (servo && servo.mode!=='servo')
  show('notice',pinWarning ?? (input?'Pin conflict · '+input+' is reserved for a sensor':
    conflict?'Output conflict · choose separate matching pins':
    state.fault?'Waiting for '+state.request?.name+' · '+state.fault:
    state.warning?.message || 'Simplified fixture · commanded outputs'))
}
let dirty=true
$('sensor').oninput=()=>{
  project.values[project.sensor]=Number($('sensor').value)
  dirty=true
  sensor()
}
$('sensor').onchange=save
$('channel').onchange=e=>{project.sensor=e.target.value;sensor();save()}
for (const name of ['led','servo']) $(name+'Pin').onchange=e=>{
  pinWarning=pinConflict({...project,[name]:e.target.value})
  if (pinWarning) {
    e.target.value=project[name]
    outputs()
    return
  }
  project[name]=e.target.value
  outputs()
  save()
}
function mobile(view) {
  document.body.dataset.view=view
  for (const b of all('[data-view] button[data-view]')) b.setAttribute('aria-pressed',b.dataset.view===view)
  editor.resize()
}
for (const b of all('#mobile button')) b.onclick=()=>mobile(b.dataset.view)
let tab='serial'
const plot=plotter()
const debug=debuggerPanel(editor,()=>mobile('code'))
function selectTab(name) {
  tab=name
  for (const b of all('[data-tab]')) {
    b.setAttribute('aria-pressed',b.dataset.tab===name)
    $(b.dataset.tab).hidden=b.dataset.tab!==name
  }
  $('clear').hidden=name!=='serial'
  document.body.classList.toggle('plotting',name==='plot'||name==='debug')
  if (name==='debug') debug.draw()
  if (name==='plot') plot.refresh()
  document.body.classList.remove('folded')
  editor.resize()
}
for (const b of all('[data-tab]')) b.onclick=()=>selectTab(b.dataset.tab)
$('fold').onclick=()=>{document.body.classList.toggle('folded');editor.resize()}
$('toggleBench').onclick=()=>{document.body.classList.toggle('wide');editor.resize()}
for (const [id,delta] of [['smaller',-1],['larger',1]]) $(id).onclick=()=>{
  font=Math.min(26,Math.max(12,font+delta))
  $('editor').style.fontSize=font+'px'
  editor.resize()
}
function problems(issues) {
  editor.diagnose(issues)
  $('issues').replaceChildren()
  if (!issues.length) show('issues','No problems found.')
  for (const issue of issues) {
    const b=document.createElement('button')
    b.textContent=issue.severity+' · Line '+issue.line+' · '+issue.message
    b.onclick=()=>{mobile('code');editor.goto(issue.start)}
    $('issues').append(b)
  }
}
function reportError(issues) {
  const issue=issues.find(d=>d.severity==='error')
  message('Line '+issue.line+' · '+issue.message)
  return issue
}
function verify(explicit) {
  const result=analyze(project.source)
  problems(result.diagnostics)
  if (!result.valid) {
    const issue=reportError(result.diagnostics)
    if (explicit) {selectTab('issues');editor.goto(issue.start)}
  } else if (explicit) message('Verified · '+(result.diagnostics.length?result.diagnostics.length+' warning(s)':'No errors'))
  return result.valid
}
$('verify').onclick=()=>{clearTimeout(editing);save();verify(true)}
let serial=[],partial=''
function monitor(frame) {
  if (frame) {
    serial.push(...frame.serial)
    plot.append(frame.serial)
    if (serial.length>1000) serial.splice(0,serial.length-1000)
    if (!frame.serial.length && frame.serialPartial===partial) return
    partial=frame.serialPartial
  }
  const box=$('serial')
  const bottom=box.scrollTop+box.clientHeight>=box.scrollHeight-10
  const rows=serial.map(s=>String(s.timestamp).padStart(6)+' ms   '+s.text)
  if (partial) rows.push('          '+partial)
  show('serial',rows.length?rows.join('\n'):'Run the sketch to see serial output.')
  if (bottom) box.scrollTop=box.scrollHeight
}
$('clear').onclick=()=>{serial=[];partial='';plot.reset();monitor()}
function render(frame) {
  state=frame
  debug.record(frame,live,project.source)
  if (frame.status==='error') {
    running=false
    if (project.source===live) problems([frame.diagnostic])
    message(frame.diagnostic.message)
    selectTab('issues')
  }
  const paused=frame.status==='paused'
  if (frame.reason==='breakpoint') {
    message('Breakpoint · line '+frame.location.line)
    selectTab('debug')
  }
  if (paused) running=false
  for (const button of all('[data-step]')) button.disabled=running
  show('status',frame.status==='error'?'Error':paused?'Paused':running?(frame.fault?'Waiting':'Running'):
    frame.status==='stopped'?'Stopped':'Ready')
  document.body.classList.toggle('running',running)
  show('time',frame.timestamp.toLocaleString('en-US')+' ms')
  $('pause').disabled=$('stop').disabled=!running&&!paused
  $('step').disabled=running
  const action=paused?'Resume':'Pause'
  if ($('pause').textContent!==action) {
    show('pause',action)
    icon($('pause'),paused?'play':'pause')
    $('pause').title=action
  }
  editor.mark(live===project.source?frame.location:null,paused)
  outputs()
  monitor(frame)
  const records=Object.entries({...frame.modes,...frame.outputs}).map(([pin,v])=>
    pin.padEnd(6)+(typeof v==='string'?v:v.mode.padEnd(10)+v.value))
  show('pins',records.join('\n') || 'No configured pins.')
}
async function inspect() {
  const vars=await call('getVariables')
  debug.variables(vars)
  show('variables',Object.entries(vars).map(([k,v])=>k+' = '+JSON.stringify(v)).join('\n') || 'No variables in scope.')
}

// Serialize UI actions with ticks. Never queue animation frames behind a busy worker.
let chain=Promise.resolve(), pending=0, last=0, carry=0
function enqueue(task) {
  pending++
  chain=chain.then(task).catch(err=>{running=false;message(err.message)}).finally(()=>pending--)
}
async function sendInputs() {
  if (!dirty) return
  dirty=false
  await call('setInputs',inputs(project))
}
async function start(paused=false) {
  clearTimeout(editing)
  save()
  const source=project.source
  const result=await call('compile',source)
  if (source===project.source) problems(result.diagnostics)
  if (!result.success) {
    reportError(result.diagnostics)
    selectTab('issues')
    return false
  }
  live=source
  await call('setBreakpoints',editor.breakpoints())
  plot.reset()
  debug.reset()
  running=!paused
  dirty=true
  await sendInputs()
  render(await call('start',{paused}))
  last=performance.now()
  carry=0
  if (state.status!=='error' && state.reason!=='breakpoint') message('Uploaded · Uno R3')
  await inspect()
  return true
}
$('run').onclick=()=>enqueue(()=>start())
$('pause').onclick=()=>enqueue(async()=>{
  const resume=state.status==='paused'
  running=resume
  render(await call(resume?'resume':'pause'))
  last=performance.now()
  await inspect()
})
function step(mode) {
  enqueue(async()=>{
    if (running) return
    if (state.status!=='paused' && !await start(true)) return
    await sendInputs()
    render(await call(mode==='loop'?'stepLoop':'step',{advanceDelay:true,mode}))
    if (state.reason!=='breakpoint' && state.status==='paused') {
      message(state.reason==='budget'?'Slice complete · step again':'Paused · '+state.reason)
    }
    await inspect()
  })
}
$('step').onclick=()=>step('into')
for (const button of all('[data-step]')) button.onclick=()=>step(button.dataset.step)
async function halt(method) {
  running=false
  if (method==='reset') debug.reset()
  render(await call(method))
  await inspect()
  message(method==='reset'?'Board reset':'Execution stopped')
}
for (const id of ['stop','reset']) $(id).onclick=()=>enqueue(()=>halt(id))
function animate(now) {
  if (running && !pending && !document.hidden && !$('avr').open && now-last>=25) {
    const elapsed=Math.min(100,now-last)*Number($('speed').value)+carry
    last=now
    const delta=state.reason==='budget'?0:Math.floor(elapsed)
    carry=elapsed-Math.floor(elapsed)
    enqueue(async()=>{
      await sendInputs()
      render(await call('tick',delta))
      if (tab==='variables'||tab==='debug'||state.status==='paused') await inspect()
    })
  }
  requestAnimationFrame(animate)
}
document.addEventListener('visibilitychange',()=>{
  const active=!document.hidden && !$('avr').open
  last=performance.now()
  enqueue(()=>call('setActive',active))
})
window.addEventListener('pagehide',event=>{save();if (!event.persisted) {
    client.close()
    for (const session of sessions.values()) session.client.close()
  }})
$('help').onclick=()=>{
  show('engine','Engine · educational interpreter · '+client.mode)
  $('guide').showModal()
}
async function load(next) {
  if (next===project) return
  clearTimeout(editing)
  try {validate(project)} catch {
    $('example').value=project.name
    message('Reduce the sketch to 64 KiB before switching.')
    return
  }
  const previous=project
  await call('setActive',false)
  editorStates.set(previous,editor.snapshot())
  if (live!==null) sessions.set(previous,{client,state,live,running,serial,partial,plot:plot.snapshot(),carry,debug:debug.snapshot()})
  else client.close()
  project=next
  drafts.set(next.name,next)
  const restored=sessions.get(next)
  sessions.delete(next)
  client=restored?.client ?? makeClient()
  live=restored?.live ?? null
  running=restored?.running ?? false
  serial=restored?.serial ?? []
  plot.restore(restored?.plot)
  debug.restore(restored?.debug)
  partial=restored?.partial ?? ''
  dirty=true
  pinWarning=null
  editor.replace(next.source,editorStates.get(next))
  setupControls()
  selectTab('serial')
  show('cursor','Ln 1   Col 1')
  verify(false)
  const frame=await call('setActive',!document.hidden)
  render({...frame,reason:restored?.state.reason ?? frame.reason})
  monitor()
  await inspect()
  last=performance.now()
  carry=restored?.carry ?? 0
  save()
  if (frame.status!=='error') message(restored?'Sketch restored':'Ready to run')
}
function activate(next) { enqueue(()=>load(next)) }
function showLesson() {
  const tip=lessons[project.lesson]
  $('lesson').hidden=!project.guided
  show('viewMode',project.guided?'Beginner':'Advanced')
  $('viewMode').title=project.guided?'Switch to advanced view':'Switch to beginner view'
  show('lesson',tip ? tip.goal+' '+tip.expected+' Try this · '+tip.challenge :
    'Verify checks your code. Run starts the virtual board. Pause and Step to inspect each statement.')
  editor.resize()
}
$('viewMode').onclick=()=>{project.guided=!project.guided;showLesson();save()}
function cards() {
  const query=$('findLesson').value.toLowerCase().trim()
  $('cards').replaceChildren()
  for (const [name,lesson] of Object.entries(lessons)) {
    if (![name,...Object.values(lesson)].join(' ').toLowerCase().includes(query)) continue
    const button=document.createElement('button')
    button.setAttribute('aria-label','Open '+name)
    const heading=document.createElement('strong')
    heading.textContent=name
    const topic=document.createElement('small')
    topic.textContent=lesson.topic
    button.append(topic,heading,lesson.goal)
    button.onclick=()=>{
      $('catalog').close()
      activate({...preset(name),name:availableName(name,drafts),guided:true})
    }
    $('cards').append(button)
  }
  if (!$('cards').childElementCount) show('cards','No matching examples.')
}
$('examples').onclick=()=>{
  $('findLesson').value=''
  cards()
  $('catalog').showModal()
  $('findLesson').focus()
}
$('findLesson').oninput=cards
sketchbook(drafts,()=>project,activate,name=>{
  drafts.delete(project.name)
  project.name=name
  drafts.set(name,project)
  setupControls()
  save()
})
$('example').onchange=e=>{
  const name=e.target.value
  activate(drafts.get(name) ?? preset(name))
}
$('import').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if (!file) return
  try {
    if (file.size>524288 || !/\.(ino|lclab)$/i.test(file.name)) throw Error('Choose a valid .ino or .lclab file')
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    const next=validate(/\.ino$/i.test(file.name)?{...project,lesson:null,name:file.name.slice(0,-4),source:text}:JSON.parse(text))
    const same=drafts.get(next.name)
    if (same && JSON.stringify(validate(same))===JSON.stringify(next)) activate(same)
    else activate({...next,name:availableName(next.name,drafts)})
  } catch {message('Import failed · check file type, size and project format')}
}
$('export').onclick=()=>{
  try { validate(project) } catch {
    message('Reduce the sketch to 64 KiB before exporting.')
    mobile('code')
    return
  }
  $('download').returnValue=''
  $('download').showModal()
}
$('download').onclose=()=>{
  const ext=$('download').returnValue
  if (!['ino','lclab'].includes(ext)) return
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([ext==='ino'?project.source:JSON.stringify(project)],{type:'text/plain'}))
  link.download=project.name+'.'+ext
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
let previousStatus
setupAVR(spawnWorker,open=>{
  last=performance.now()
  enqueue(async()=>{
    if(open) previousStatus=$('status').textContent
    show('status',open?'Suspended':previousStatus)
    await call('setActive',!open&&!document.hidden)
  })
})
setupControls()
outputs()
mobile('code')
selectTab('serial')
monitor()
show('variables','No variables in scope.')
show('pins','No configured pins.')
show('cursor','Ln 1   Col 1')
verify(false)
requestAnimationFrame(animate)
