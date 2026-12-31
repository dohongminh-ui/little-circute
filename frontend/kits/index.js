import {fan,chime,start,restore,sample,fault} from './state.mjs'
import {model} from './model.js'

export function openKit(id,mode,onExit,onWin){
  const isFan=id==='desk-fan',d=isFan?fan:chime,key=`lc:bench:v1:${id}:${mode}`
  let data,pick='',audio,toast,saved=true
  try{data=JSON.parse(localStorage.getItem(key))}catch{}
  let {state:s,paused}=restore(id,mode,data)
  const host=document.createElement('div'),root=host.attachShadow({mode:'open'})
  document.body.append(host)
  const btn=(action,label)=>`<button id="${action}">${label}</button>`
  root.innerHTML=`<style>
  *{box-sizing:border-box}dialog{margin:0;border:none;padding:0;width:100vw;height:100dvh;max-width:none;max-height:none;background:#153e37;color:#ffedcd;font:600 15px/1.35 Nunito,'Nunito Sans',sans-serif}
  dialog[open]{display:grid;grid-template-rows:auto minmax(0,1fr)}header,footer,.line{display:flex;align-items:center;gap:8px;justify-content:space-between}
  header{padding:12px 4%;border-bottom:1px solid #c69a54}h1{font:normal clamp(24px,4vw,38px) Georgia,serif;margin:0}small{font-size:12px;color:#f0c481;letter-spacing:.07em}
  main{display:grid;grid-template-columns:1fr clamp(325px,33vw,440px);min-height:0}
  section{min-height:0;min-width:0;position:relative;background:radial-gradient(ellipse at 50% 81%,#2916069c,transparent 32%),repeating-linear-gradient(2deg,#7037161c 0 2px,transparent 3px 9px),linear-gradient(110deg,#995333,#e4aa68 55%,#a56238)}
  canvas{width:100%;height:100%;display:block}aside{overflow:auto;padding:18px;background:#204d43;overscroll-behavior:contain}
  article{background:#112f2b;padding:14px;border:1px solid #bf9e62;border-radius:10px;margin-bottom:12px;min-height:86px}
  button{background:#ffe7bb;border:1px solid #daad6d;border-radius:8px;padding:8px 12px;min-height:42px;color:#183c34;font:inherit;cursor:pointer}
  button:hover,button[aria-pressed=true]{background:#fab961}button:focus-visible,input:focus-visible{outline:3px solid #fff;outline-offset:2px}
  button:disabled{opacity:.52;cursor:default}#home{position:absolute;right:10px;bottom:10px;background:#163930dd;color:ivory}
  #fit,#power{width:100%;background:#f9be69}p{margin:10px 0}#board{display:grid;grid-template-columns:1.3fr 1fr;gap:6px 14px;margin:10px 0}
  #board button{text-align:left;padding:6px;font-size:14px;border-left:7px solid var(--wire,#b5996d)}input{width:100%;accent-color:#ffbd68;margin:12px 0;height:26px}
  footer{margin-top:15px;flex-wrap:wrap}footer button,#undo,#mute{background:#163c36;color:#ffedcd}#meter{font:bold 17px monospace;color:#b0ffce;margin:5px 0}
  @media(max-width:720px) and (orientation:portrait){main{grid-template-columns:100%;grid-template-rows:39% 61%}header{padding:6px 14px}aside{padding:10px 14px}article{min-height:0;padding:9px}#home{font-size:12px;padding:4px;min-height:36px}}
  @media(max-height:500px){header{padding:3px 12px}h1{font-size:20px}header small{display:none}main{grid-template-columns:1fr min(53%,340px)}aside{padding:8px}}
  </style><dialog aria-labelledby="title"><header><div><small>${mode==='repair'?'QUICK REPAIR':'FROM SCRATCH'} · 5 V DC</small><h1 id="title">${isFan?'Desk Fan':'Door Chime'}</h1></div>${btn('exit','← Shelf')}</header>
  <main><section><canvas aria-label="Drag to rotate. Tap the ghost part to fit it, or use the controls."></canvas>${btn('home','Reset view')}</section>
  <aside><article aria-live="polite"><small id="stage"></small><div id="meter"></div><div id="note"></div></article>
  <div id="assembly"><p>Rotate by dragging. Tap the translucent part to mount it, or use the button.</p>${btn('fit','')}</div>
  <div id="panel"><div id="wiring"><small>LEAD → SOCKET</small><p id="hint"></p><div id="board">${d.leads.map((name,i)=>btn('l'+i,name)+btn('r'+i,d.sockets[i])).join('')}</div></div>
  ${btn('power','')}
  <div id="test">${isFan?`<p>Warm the probe, then cool it through the 3 °C hold band. Tap the fan to cycle conditions.</p><label>Room <b id="temp"></b><input type="range" id="room" min="16" max="42"></label><label>Start threshold <b id="set"></b><input type="range" id="target" min="24" max="36"></label>`:`<p>Tap the door or move the magnet. Within 6 mm the reed closes and grounds IN.</p><div class="line">${btn('arm','')}${btn('try','')}${btn('mute','')}</div><label>Magnet gap<input id="room" type="range" min="2" max="26"></label>`}</div></div>
  <footer>${btn('undo','Remove last part')}<small id="save"></small>${btn('reset','Start over')}</footer></aside></main></dialog>`
  const $=id=>root.getElementById(id),dialog=root.querySelector('dialog'),aside=root.querySelector('aside')
  const view=model(root.querySelector('canvas'),isFan,act)
  const colors=['#e86245','#ffcc46','#5ac2cb','#8595ff','#f49eab','#a8d768']
  function ring(){
    clearTimeout(toast);toast=setTimeout(()=>{toast=null;draw()},850)
    if(s.mute)return
    try{
      audio ||= new AudioContext();audio.resume()
      const t=audio.currentTime
      for(const hz of [885,1372,2213]){
        const o=audio.createOscillator(),v=audio.createGain();o.frequency.value=hz
        v.gain.setValueAtTime(.055,t);v.gain.exponentialRampToValueAtTime(.0001,t+.65)
        o.connect(v).connect(audio.destination);o.start(t);o.stop(t+.66)
      }
    }catch{}
  }
  function draw(){
    try{localStorage.setItem(key,JSON.stringify(s))}catch{saved=false}
    $('save').textContent=saved?'Saved locally':'Session only'
    const fitting=s.count<6,error=fault(s),low=s.target-3,open=s.value>6
    $('stage').textContent=fitting?`ASSEMBLY · ${s.count}/6`:s.power?`LIVE TEST · ${s.step}/3`:paused?'TEST PAUSED · POWER OFF':'PATCH BAY · POWER OFF'
    $('meter').textContent=fitting?d.parts[s.count]:!s.power?error?'Check circuit':'Continuity OK':isFan?`${s.value} °C · ${s.running?'SPINNING':'STOPPED'}`:`${s.value} mm · ${open?'HIGH 5 V':'LOW 0 V'} · ${toast?'DING!':s.armed?'ARMED':'QUIET'}`
    $('note').textContent=fitting?['Seat the mounting pins.','Align the moving part.',isFan?'Secure the protective housing.':'Align the reed with the magnet.','Seat the control module.','Press into the keyed socket.',isFan?'Fit the protection component.':'Seat the bias resistor.'][s.count]:!s.power?error||'Apply power to try the device.':s.step===3?'✓ Bench test passed. Keep experimenting or return to the shelf.':isFan?[`Heat to ${s.target} °C to start.`,s.running?`Hold at ${low+1}–${s.target-1} °C while spinning.`:`Reheat to ${s.target} °C before holding.`, `Cool to ${low} °C to stop.`][s.step]:[s.armed?'Disarm first.':open?'Close, then open while disarmed.':'Open while disarmed. Listen for silence.',open?'Close the door before arming.':s.armed?'Open the door to ring.':'Arm with the door closed.',s.armed?'Close to reset the reed.':'Arm and close again.'][s.step]
    $('assembly').hidden=!fitting;$('panel').hidden=fitting;$('undo').hidden=!s.count||s.power
    $('fit').textContent='Fit '+d.parts[s.count];$('wiring').hidden=s.power;$('test').hidden=!s.power
    $('hint').textContent=pick?`Pick a ${pick[0]==='l'?'socket':'lead'} to route. Tap again to unplug.`:'Choose either end first. Occupied sockets swap leads.'
    for(let i=0;i<6;i++)for(const side of ['l','r']){
      const el=$(side+i),left=side==='l',j=left?i:s.links.indexOf(i)
      el.style.setProperty('--wire',colors[j]||'#b5996d');el.setAttribute('aria-pressed',pick===el.id)
      el.textContent=left?`${i+1} ${d.leads[i]}`:`${d.sockets[i]}  ${j<0?'·':'← '+(j+1)}`
    }
    $('power').disabled=!!error;$('power').textContent=s.power?'Power off · edit wiring':'Power on · test'
    $('room').value=s.value
    if(isFan){$('temp').textContent=s.value+' °C';$('target').value=s.target;$('set').textContent=`${s.target} °C · off at ${low} °C`}
    else{$('arm').textContent=s.armed?'Disarm':'Arm';$('arm').disabled=open&&!s.armed;$('try').textContent=open?'Close':'Open';$('mute').textContent=s.mute?'Unmute':'Mute'}
    view.sync(s,!!toast)
  }
  function act(a){
    if(a==='exit'){close();return}
    if(a==='home'){view.home();return}
    const old=s.step
    if(a==='reset'){
      if(!confirm('Reset this bench and its saved progress?'))return
      paused=false;s=start(id,mode);pick='';aside.scrollTop=0
    }else if(a==='fit'&&s.count<6)s.count++
    else if(a==='undo'&&!s.power&&s.count){s.count--;pick=''}
    else if(a==='power'&&!fault(s)){
      paused=false;s.power=!s.power;s.armed=false;pick='';aside.scrollTop=0
      if(!s.power){s.step=0;s.running=false;s.value=isFan?22:2}
    }else if(!s.power&&s.count===6&&/^[lr]\d$/.test(a)){
      if(a===pick){const i=a[0]==='l'?+a[1]:s.links.indexOf(+a[1]);if(i>=0)s.links[i]=null;pick=''}
      else if(!pick||pick[0]===a[0])pick=a
      else{
        const [l,r]=[a,pick].sort(),i=+l[1],j=+r[1],k=s.links.indexOf(j)
        if(k>=0)s.links[k]=s.links[i];s.links[i]=j;pick=''
      }
    }else if(s.power){
      if(a==='mute')s.mute=!s.mute
      if(a==='arm'&&(s.armed||s.value<=6))s.armed=!s.armed
      const target=a==='target'?+$('target').value:s.target
      let v=s.value
      if(a==='room')v=+$('room').value
      if(a==='try')v=isFan?s.running?s.value>=s.target?s.target-1:s.target-3:s.target:s.value>6?2:26
      if(sample(s,v,target))ring()
    }
    draw()
    if(old!==3&&s.step===3)onWin?.()
  }
  dialog.onclick=e=>{if(e.target.tagName==='BUTTON')act(e.target.id)}
  dialog.oninput=e=>act(e.target.id)
  function close(){
    if(!host.isConnected)return
    dialog.close();clearTimeout(toast);audio?.close();view.dispose();host.remove();onExit?.()
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()})
  dialog.addEventListener('close',close,{once:true})
  dialog.showModal();draw()
}