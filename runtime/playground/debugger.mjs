const $=id=>document.getElementById(id)
const short=(source,e)=>source.slice(e.start,Math.min(e.end,e.start+100)).replace(/\s+/g,' ')
const truth=e=>e.left+' '+e.operator+' '+e.right+' → '+e.result
function describe(source,e) {
  const code=short(source,e)
  switch (e.kind) {
    case 'comparison': return code+' · '+truth(e)
    case 'assignment': return code+' ← '+e.value
    case 'branch': return code+' → '+e.taken
    case 'fault': return code+' · '+e.fault
    case 'breakpoint': return 'Breakpoint · '+code
    case 'enter': return 'Enter '+e.name+'()'
    case 'leave': return 'Leave '+e.name+'()'
    case 'call': {
      if (e.name==='digitalWrite') return 'D'+e.args[0]+' ← '+(e.args[1]?'HIGH':'LOW')
      if (e.name==='analogWrite') return 'D'+e.args[0]+' ← PWM '+e.args[1]
      if (e.name==='Servo.write') return code+' → requested '+e.args[0]+'°'
      if (e.name.startsWith('Serial.print')) return code+' → '+e.value+' bytes'
      return code+(e.value===undefined?'':' → '+e.value)
    }
  }
}

function level(e) {
  if (e.mode==='released') return 'released'
  if (e.mode==='digital') return e.value?'HIGH':'LOW'
  return e.mode==='pwm'?'PWM '+e.value+'/255':'Servo '+e.value+'°'
}

/** Render command changes at their recorded virtual times, including sub-frame edges. */
function waveform(history) {
  const {edges,now,baseline}=history
  const pins=[...new Set([...baseline.keys(),...edges.map(e=>e.pin)])]
  const canvas=$('waveform')
  canvas.hidden=!pins.length
  $('edgeList').textContent=edges.slice(-100).reverse().map(e=>e.timestamp+' ms   '+e.pin+' '+level(e)).join('\n') ||
    'Run a sketch that writes to an output pin.'
  if (!pins.length || !canvas.clientWidth) return
  const width=canvas.clientWidth,height=pins.length*52+30,ratio=window.devicePixelRatio||1
  canvas.width=width*ratio
  canvas.height=height*ratio
  canvas.style.height=height+'px'
  const ctx=canvas.getContext('2d')
  ctx.scale(ratio,ratio)
  const start=baseline.size?edges[0].timestamp:0
  const x=t=>54+(width-70)*(t-start)/Math.max(1,now-start)
  ctx.font='12px Plex, monospace'
  ctx.fillStyle='#c3d7cb'
  ctx.fillText(start+' ms',54,height-6)
  ctx.textAlign='right'
  ctx.fillText(now+' ms',width-12,height-6)
  ctx.textAlign='left'
  pins.forEach((pin,i)=>{
    const y=44+i*52
    ctx.fillText(pin,5,y-12)
    ctx.fillStyle='#26463d'
    ctx.fillRect(54,y,width-70,1)
    ctx.fillRect(54,y-32,width-70,1)
    ctx.fillStyle='#c3d7cb'
    ctx.beginPath()
    let last=null
    const sample=(t,e)=>{
      const v=e.mode==='pwm'?e.value/255:e.mode==='servo'?e.value/180:Number(e.value)
      const next=y-32*v
      if (last!==null) ctx.lineTo(x(t),last)
      if (e.mode==='released') {last=null;return}
      if (last===null) ctx.moveTo(x(t),next)
      else ctx.lineTo(x(t),next)
      last=next
    }
    if (baseline.has(pin)) sample(start,baseline.get(pin))
    for (const e of edges) if (e.pin===pin) sample(e.timestamp,e)
    if (last!==null) ctx.lineTo(width-16,last)
    ctx.strokeStyle=i%2?'#efc078':'#8fdfbb'
    ctx.lineWidth=2
    ctx.stroke()
  })
}

function empty() {
  return {events:[],edges:[],baseline:new Map(),omitted:0,now:0,watches:new Set(),vars:{},stack:[]}
}

/** Per-project history. Observation never evaluates or rewinds the program. */
export function debuggerPanel(editor,open) {
  let history=empty(),source='',matches=true,lastDraw=0,timer
  const tool=$('tool')
  function rows(id,events) {
    const box=$(id)
    const items=events.map(e=>{
      const button=document.createElement('button')
      button.disabled=!matches
      const tag=document.createElement('span')
      tag.textContent=e.timestamp+' ms · L'+e.line
      button.append(tag,describe(source,e))
      button.onclick=()=>{editor.goto(e.start);open()}
      return button
    })
    box.replaceChildren(...items)
    if (!events.length) box.textContent='Run or step to record execution.'
  }
  function explain() {
    const {events}=history
    const cycle=events.findLastIndex(e=>e.kind==='enter' && e.name==='loop')
    const recent=events.slice(Math.max(0,cycle))
    const comparison=history.fault?null:recent.findLast(e=>e.kind==='comparison')
    const hero=$('comparison')
    hero.hidden=!comparison
    if (comparison) {
      $('expression').textContent=short(source,comparison)
      $('evaluated').textContent=truth(comparison)
      $('evaluated').dataset.result=comparison.result
      $('when').textContent='Last comparison · '+comparison.timestamp+' ms · Line '+comparison.line
    }
    const evidence=recent.filter(e=>!['enter','leave','comparison'].includes(e.kind))
    const signals=evidence.filter(e=>e.kind!=='call'||(!e.name.startsWith('Serial.')&&!['delay','millis'].includes(e.name)))
    rows('evidence',(signals.length?signals:evidence).slice(-8).reverse())
  }

  function watches() {
    $('stack').textContent=history.stack.join(' → ') || 'No active function'
    $('watches').replaceChildren()
    for (const key of history.watches) {
      const [,name,index]=/^(\w+)(?:\[(\d+)\])?$/.exec(key)
      const variable=Object.hasOwn(history.vars,name)?history.vars[name]:undefined
      const value=index===undefined?variable:Array.isArray(variable)?variable[Number(index)]:undefined
      const row=document.createElement('div')
      const remove=document.createElement('button')
      remove.textContent='×'
      remove.setAttribute('aria-label','Remove '+key)
      remove.onclick=()=>{history.watches.delete(key);watches()}
      row.append(key+' = '+(JSON.stringify(value)??'unavailable'),remove)
      $('watches').append(row)
    }
  }
  $('watchForm').onsubmit=event=>{
    event.preventDefault()
    const key=$('watchName').value.trim()
    if (!/^[a-zA-Z_]\w*(?:\[\d+\])?$/.test(key) || history.watches.size>=16) {
      $('watchError').textContent='Enter a variable or array element. Maximum 16 watches.'
      return
    }
    history.watches.add(key)
    $('watchName').value=''
    $('watchError').textContent=''
    watches()
  }
  function draw() {
    clearTimeout(timer)
    if ($('debug').hidden) return
    lastDraw=performance.now()
    for (const section of document.querySelectorAll('#debug section')) section.hidden=section.id!==tool.value
    $('traceNote').textContent=!matches?'Showing uploaded code · Run to update':
      history.omitted?history.omitted+' earlier events omitted':''
    if (tool.value==='explain') explain()
    if (tool.value==='timeline') rows('timeline',history.events.slice().reverse())
    if (tool.value==='logic') waveform(history)
    if (tool.value==='inspect') watches()
  }
  tool.onchange=draw
  new ResizeObserver(()=>{if(tool.value==='logic') draw()}).observe($('debug'))
  return {
    draw,
    snapshot:()=>history,
    restore(saved) {history=saved??empty();draw()},
    reset() {history={...empty(),watches:history.watches};draw()},
    variables(vars) { history.vars=vars;if (!$('debug').hidden && tool.value==='inspect') watches() },
    changed() {matches=false;draw()},
    record(frame,uploaded,draft) {
      source=uploaded??''
      matches=!uploaded || uploaded===draft
      history.now=frame.timestamp
      history.fault=frame.fault
      history.stack=frame.callStack
      const events=frame.events??[]
      history.events.push(...events)
      history.omitted+=(frame.dropped??0)+Math.max(0,history.events.length-256)
      if(history.events.length>256) history.events.splice(0,history.events.length-256)
      history.edges.push(...frame.transitions)
      if(history.edges.length>2048) {
        for(const e of history.edges.splice(0,history.edges.length-2048)) history.baseline.set(e.pin,e)
      }
      if ($('debug').hidden || (!events.length && !frame.transitions.length && frame.status==='running' && tool.value!=='logic')) return
      if (frame.status==='paused' || performance.now()-lastDraw>=125) draw()
      else {
        clearTimeout(timer)
        timer=setTimeout(draw,130)
      }
    }
  }
}
