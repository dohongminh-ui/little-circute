import {probe,shaft} from './instrument.mjs'
import {mountTerminals} from './terminal-pick.js'
import {createPlayback} from './playback.mjs'
import * as T from 'three'
import {product} from './products.js'
import {
  allComplete,
  buildExecutionSteps,
  connectInternalWire,
  coupleMechanism,
  createBuildState,
  formatLiveCode,
  missingPrerequisite,
  partComplete,
  pendingTask,
  sanitizeBuildState,
  tightenScrew,
  uncoupleMechanism,
  undoLastBuildAction
} from './build-engine.mjs'
import {previewWrite} from '../gameplay.mjs'

export function createAssembly(tools){
  const {R,S,wood,plane,box,mat,sound,audio}=tools
  const $=id=>document.getElementById(id),panel=$('assembly'),hint=$('assemblyHint'),target=$('mount'),stageEl=$('assemblyStage'),snapRing=$('snapRing'),whyEl=$('assemblyWhy')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const scene=new T.Scene(),tray=new T.Scene(),camera=new T.OrthographicCamera(),flat=new T.OrthographicCamera()
  const ghostMat=new T.MeshBasicMaterial({color:0xffd984,transparent:true,opacity:.2,depthWrite:false})
  const edgeMat=new T.LineBasicMaterial({color:0xffe9aa,transparent:true,opacity:.72})
  const arrowMat=new T.MeshBasicMaterial({color:0xffdf8a,transparent:true,opacity:.9})
  const cache=new Map()
  let model,lesson,sketch,liveSketch,build,chosen=-1,hovered=-1,drag,angle,tilt=.32,zoom=1,scale,point
  let frame,seatFrame,demoFrame,spinFrame,screwFrame,wireFrame,pulseFrame,camFrame,servoTestFrame
  let hoveredScrew=-1
  let value=0,targetValue=0,inspectMode='solid',shadowDirty=true
  let pulseKey='',pulseRunning=false,pulseCfg={active:false,phase:'both',servoHold:false}
  let linkageLiveCoupled=true,outputHistory=[]
  let sceneKey,sceneHemi,sceneRim

  for(const s of [scene,tray]){
    s.environment=S.environment;s.environmentIntensity=.54
    const key=new T.DirectionalLight(0xffe5c0,2.5)
    key.position.set(-4,7,5);key.castShadow=s===scene;key.shadow.normalBias=.012
    const rim=new T.DirectionalLight(0xb6dcff,1.15)
    rim.position.set(6,6,-6)
    const hemi=new T.HemisphereLight(0xfff5dd,0x724628,.95)
    if(s===tray){hemi.intensity=1.65;key.intensity=3.3}
    s.add(key,rim,hemi)
    if(s===scene){sceneKey=key;sceneHemi=hemi;sceneRim=rim}
  }
  scene.background=new T.Color(0x283b38)
  plane(scene,wood,0,-.11,0,60,60)
  const green=mat(0x275354)
  box(scene,green,0,-.063,0,12,.12,8,.05)
  for(let i=-11;i<=11;i++){
    box(scene,0x48706b,i*.5,0,0,.009,.003,7.8)
    if(Math.abs(i)<8)box(scene,0x48706b,0,0,i*.5,11.8,.003,.009)
  }
  box(scene,0x263e39,0,5,-6,65,11,.3)
  for(let i=-17;i<=17;i++)box(scene,0x192b26,i*1.6,5,-5.8,.05,11,.1)
  box(scene,0x774223,0,.34,-5.7,60,.9,.4)

  const guideArrow=new T.Group()
  const arrowShaft=new T.Mesh(new T.CylinderGeometry(.045,.045,.42,12),arrowMat)
  arrowShaft.position.y=.28
  const arrowHead=new T.Mesh(new T.ConeGeometry(.13,.24,14),arrowMat)
  arrowHead.rotation.x=Math.PI
  guideArrow.add(arrowShaft,arrowHead)
  guideArrow.visible=false
  scene.add(guideArrow)

  function prepare(id,pin){
    const key=`${id}:${pin}`
    if(cache.has(key))return cache.get(key)
    const m=product(id,tools,{pin})
    for(const p of m.parts){
      const copy=p.g.clone();copy.position.setScalar(0)
      const bounds=new T.Box3().setFromObject(copy)
      p.center=bounds.getCenter(new T.Vector3())
      p.size=Math.max(.1,...bounds.getSize(new T.Vector3()).toArray())
      copy.position.sub(p.center)
      p.preview=new T.Group();p.preview.add(copy)
      p.preview.rotation.set(.36,-.38,0)
      p.preview.traverse(o=>{if(o.isLight)o.intensity=0})

      const ghost=p.g.clone()
      const edgesToAdd=[]
      ghost.traverse(o=>{
        if(o.isLight)o.intensity=0
        if(o.isMesh){
          o.material=ghostMat;o.castShadow=false;o.receiveShadow=false
          if(o.geometry){
            const line=new T.LineSegments(new T.EdgesGeometry(o.geometry,28),edgeMat)
            edgesToAdd.push([o,line])
          }
        }
      })
      for(const [o,line] of edgesToAdd)o.add(line)
      ghost.visible=false
      m.root.add(ghost)
      p.ghost=ghost
    }
    cache.set(key,m);return m
  }

  function setRoomLight(factor){
    sceneKey.intensity=.52+1.98*factor
    sceneRim.intensity=.28+.87*factor
    sceneHemi.intensity=.3+.65*factor
    scene.environmentIntensity=.16+.38*factor
    scene.background.setRGB(.06+.1*factor,.09+.14*factor,.09+.13*factor)
  }

  function isBinCoupled(){
    if(!model||lesson?.projectId!=='smart-bin')return true
    const linkPart=model.parts[6]
    if(!linkPart?.couplings?.length)return true
    const cid=linkPart.couplings[0].id
    const buildCoupled=(build.couplings?.[6]??[]).includes(cid)
    return allComplete(model.parts,build)?linkageLiveCoupled:buildCoupled
  }

  function syncPartInternals(){
    const task=pendingTask(model.parts,build)
    model.parts.forEach((p,i)=>{
      const placed=build.placed.includes(i)
      const tightened=build.screws[i]??[]
      p.screws.forEach((s,si)=>{
        const done=tightened.includes(si)
        s.head.position.y=done?0:s.out
        if(done)s.head.rotation.y=0
      })
      const wired=build.wires[i]??[]
      p.wires.forEach(w=>{
        const isWired=placed&&wired.includes(w.id)
        w.mesh.visible=isWired
        if(isWired&&w.tubeMesh?.geometry)w.tubeMesh.geometry.setDrawRange(0,w.totalCount)
        if(w.extrasGroup)w.extrasGroup.visible=isWired
        const isNextWire=task?.kind==='wire'&&task.partIndex===i&&!isWired
        if(w.startPin)w.startPin.visible=isNextWire
        if(w.endPin)w.endPin.visible=isNextWire
        if(w.guideLine)w.guideLine.visible=false
      })
    })
    model.setCoupled(isBinCoupled())
    if(task?.kind==='fasten'){
      const targetSi=(hoveredScrew>=0&&!(build.screws[task.partIndex]??[]).includes(hoveredScrew)&&hoveredScrew<task.part.screws.length)?hoveredScrew:task.screwIndex
      const s=task.part.screws[targetSi]
      if(s)model.setScrewdriver(s,0,.55)
    }else model.setScrewdriver(null)
  }

  function frameCameraTo(focus){
    if(!focus||reduced.matches)return
    cancelAnimationFrame(camFrame)
    const startA=angle,startT=tilt
    const targetA=focus.angle??angle,targetT=focus.tilt??tilt
    if(Math.abs(targetA-startA)<.05&&Math.abs(targetT-startT)<.04)return
    const start=performance.now(),dur=360
    function step(now){
      const t=Math.min(1,Math.max(0,(now-start)/dur))
      const ease=1-Math.pow(1-t,3)
      angle=startA+(targetA-startA)*ease
      tilt=startT+(targetT-startT)*ease
      shadowDirty=true;draw()
      if(t<1)camFrame=requestAnimationFrame(step)
    }
    camFrame=requestAnimationFrame(step)
  }

  function updateGuideArrow(p){
    const dirVec=new T.Vector3(...p.dir)
    const len=dirVec.length()
    if(len<.05){guideArrow.visible=false;return}
    dirVec.normalize()
    const tipWorld=p.g.localToWorld(p.center.clone())
    const rotQ=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),angle)
    const worldDir=dirVec.clone().applyQuaternion(rotQ)
    guideArrow.position.copy(tipWorld).addScaledVector(worldDir,Math.max(.55,p.size*.55))
    guideArrow.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),worldDir)
    guideArrow.visible=true
  }

  // Project physical sockets into the same viewport as the assembly camera.
  const glass=document.createElement('div'),opticsBar=document.createElement('div')
  glass.id='socketGlass';opticsBar.id='optics';panel.append(glass,opticsBar)
  opticsBar.innerHTML='<button aria-label="Zoom out">−</button><button>Fit</button><button aria-label="Zoom in">+</button>'
  let cable=null,focusKey='',offsetX=0,offsetY=0
  const clamp=T.MathUtils.clamp
  function lens(f,x=0,y=0){
    const next=clamp(zoom*f,.65,4.5),ratio=next/zoom
    offsetX=x+(offsetX-x)*ratio;offsetY=y+(offsetY-y)*ratio;zoom=next;draw()
  }
  opticsBar.children[0].onclick=()=>lens(.8)
  opticsBar.children[1].onclick=()=>{zoom=1;offsetX=offsetY=0;draw()}
  opticsBar.children[2].onclick=()=>lens(1.25)
  const lead=document.createElementNS('http://www.w3.org/2000/svg','svg')
  lead.innerHTML='<path fill="none" stroke="#2c2118" stroke-width="8"/><path fill="none" stroke="#ffad40" stroke-width="5"/>'
  const routes=lead.cloneNode(false);glass.append(routes,lead)
  function drop(){cable=null;for(const p of lead.children)p.removeAttribute('d')}
  function socketsAt(task,w,h,cx,cy){
    const live=task?.kind==='wire',key=live?String(task.partIndex):''
    if(key!==focusKey){
      drop();focusKey=key
      if(live){
        const points=task.part.wires.flatMap(a=>[a.startPin,a.endPin]).map(n=>n.getWorldPosition(new T.Vector3()).project(camera))
        const xs=points.map(p=>(1+p.x)*w/2-cx-offsetX),ys=points.map(p=>(1-p.y)*h/2-cy-offsetY)
        const mid=a=>(Math.min(...a)+Math.max(...a))/2,span=a=>Math.max(...a)-Math.min(...a)
        const f=Math.min(2.35/zoom,(w<h?.63:.41)*w/(span(xs)||1),h*(w<h?.23:.46)/(span(ys)||1))
        offsetX=-mid(xs)*f;offsetY=-mid(ys)*f;zoom*=f
      }else{offsetX=offsetY=0;zoom=1}
      requestAnimationFrame(draw);return
    }
    const seen=new Set(),spots=[];routes.replaceChildren()
    if(live)for(const a of task.part.wires){
      if(build.wires[task.partIndex]?.includes(a.id))continue
      for(const side of ['from','to']){
        const n=side==='from'?a.startPin:a.endPin,p=n.getWorldPosition(new T.Vector3()).project(camera)
        const x=(1+p.x)*w/2,y=(1-p.y)*h/2,k=a.id+':'+side
        let btn=[...glass.querySelectorAll('button')].find(b=>b.dataset.key===k)
        if(!btn){
          btn=document.createElement('button');btn.dataset.key=k;btn.textContent=a[side];glass.append(btn)
          btn.choose=()=>{if($('taskList').querySelector('[data-mismatch=true]'))$('taskList').querySelector('.terminal-head button')?.click();terminals.pick(a.id,side);draw()}
          btn.onclick=e=>{if(e.detail===0)btn.choose()}
          btn.onpointerdown=e=>{
            if(e.button||cable)return
            e.preventDefault();btn.setPointerCapture(e.pointerId);cable={btn,x:btn.pinX,y:btn.pinY,sx:e.clientX,sy:e.clientY}
          }
          btn.onpointermove=e=>{
            if(cable?.btn!==btn)return
            for(const path of lead.children)path.setAttribute('d',`M${cable.x} ${cable.y} Q${(cable.x+e.clientX)/2} ${Math.max(cable.y,e.clientY)+34} ${e.clientX} ${e.clientY}`)
          }
          btn.onpointercancel=btn.onlostpointercapture=()=>{if(cable?.btn===btn)drop()}
          btn.onpointerup=e=>{
            if(cable?.btn!==btn)return
            const under=document.elementFromPoint(e.clientX,e.clientY),end=under?.socket||under?.closest('#socketGlass button')
            const tap=Math.hypot(e.clientX-cable.sx,e.clientY-cable.sy)<9;drop()
            if(tap)btn.choose()
            else if(end&&end!==btn){$('taskList').querySelector('.terminal-head button')?.click();btn.choose();end.choose()}
          }
        }
        seen.add(btn)
        const left=side==='from',phone=w<h
        const X=phone?(left?53:w-53):(left?Math.max(124,cx-w*.205):Math.min(w*.68-53,cx+w*.205))
        const count=task.part.wires.filter(t=>!build.wires[task.partIndex]?.includes(t.id)).length
        const Y=cy+(Math.floor(spots.length/2)-(count-1)/2)*(phone?50:59)
        spots.push({X,Y});btn.style.left=X+'px';btn.style.top=Y+'px'
        btn.pinX=x;btn.pinY=y
        const line=document.createElementNS(lead.namespaceURI,'path'),dot=document.createElementNS(lead.namespaceURI,'circle')
        line.setAttribute('d',`M${X} ${Y} L${x} ${y}`);line.setAttribute('stroke','#ffdda1');line.setAttribute('stroke-width','1.5')
        dot.setAttribute('cx',x);dot.setAttribute('cy',y);dot.setAttribute('r',7);dot.setAttribute('fill','#ffc153');dot.setAttribute('stroke','#301d0d')
        dot.socket=btn;dot.style.pointerEvents='all';dot.style.cursor='crosshair';dot.onpointerdown=btn.onpointerdown
        routes.append(line,dot)
      }
    }
    for(const btn of glass.querySelectorAll('button'))if(!seen.has(btn))btn.remove()
  }
  function draw(){
    if(panel.hidden)return
    const w=innerWidth,h=innerHeight,narrow=w<h
    const expanded=narrow&&trayFolded&&!$('tray').hidden
    scale=(narrow?Math.min(w/(expanded?4.9:5.6),h*(expanded?.59:.42)/5.7):Math.min(w*.56/6,h*.7/5.9))*zoom*(lesson?.actuator==='servo'?.89:1)
    const cx=w*(narrow?.5:.32),cy=h*(expanded?.395:narrow?.29:.47)
    const camDist=14.6
    camera.position.set(0,2+Math.sin(tilt)*camDist,Math.cos(tilt)*camDist)
    camera.lookAt(0,2,0)
    Object.assign(camera,{left:-(cx+offsetX)/scale,right:(w-cx-offsetX)/scale,top:(cy+offsetY)/scale,bottom:(cy+offsetY-h)/scale,near:.1,far:65})
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    model.root.rotation.y=angle
    model.root.updateMatrixWorld(true)
    Object.assign(flat,{left:0,right:w,top:h,bottom:0,near:.1,far:3000})
    flat.position.z=1500;flat.updateProjectionMatrix()
    guideArrow.visible=false

    const task=pendingTask(model.parts,build)
    model.parts.forEach((p,i)=>{
      const isPlaced=build.placed.includes(i)
      const held=drag?.index===i&&drag.moved
      const ready=!isPlaced&&!task&&missingPrerequisite(model.parts,build,i)===undefined
      const liveHover=held&&ready&&point!=null
      let prox=1
      if(liveHover){
        const d=Math.hypot(drag.x-point.x,drag.y-point.y)
        prox=T.MathUtils.clamp((d-point.r)/(point.r*2.4),0,1)
        const [bx,by,bz]=p.base,[dx,dy,dz]=p.dir
        const lift=d<=point.r?.14:(.2+prox*1.05)
        p.g.position.set(bx+dx*lift,by+dy*lift,bz+dz*lift)
        p.g.rotation.y=p.spinSeat?lift*2.2:0
      }else if(!seatFrame){
        p.g.position.set(...p.base)
        p.g.rotation.y=0
      }
      p.g.visible=isPlaced||liveHover
      p.preview.visible=!isPlaced&&!task&&!trayFolded&&!(liveHover&&prox<.45)
      const showGhost=!isPlaced&&!task&&i===chosen&&missingPrerequisite(model.parts,build,i)===undefined
      p.ghost.visible=showGhost
      if(isPlaced||!p.button)return
      const rect=p.button.getBoundingClientRect()
      const size=held?Math.min(scale*p.size,scale*2.2):Math.min(rect.width*.62,(rect.height-24)*.72)
      p.preview.scale.setScalar(Math.max(1,size)/p.size)
      p.preview.position.set(held?drag.x:rect.left+rect.width/2,h-(held?drag.y:rect.top+rect.height/2-11),held?400:0)
      if(i===chosen&&!task){
        const pos=p.g.localToWorld(p.center.clone()).project(camera)
        if(!liveHover)point={x:(pos.x+1)*w/2,y:(1-pos.y)*h/2,r:Math.max(40,scale*.6)}
        target.style.left=point.x+'px';target.style.top=point.y+'px'
        target.classList.toggle('near',!!held&&distance(drag)<=point.r)
        if(showGhost&&!liveHover)updateGuideArrow(p)
      }
    })

    // On-model interactive screw head target
    const screwBtn=$('screwTarget')
    if(task?.kind==='fasten'){
      const s=task.part.screws[task.screwIndex]
      const wp=s.head.getWorldPosition(new T.Vector3()).project(camera)
      screwBtn.hidden=false
      screwBtn.style.left=((wp.x+1)*w/2)+'px'
      screwBtn.style.top=((1-wp.y)*h/2)+'px'
      screwBtn.setAttribute('aria-label','Tighten '+s.label)
    }else screwBtn.hidden=true

    // On-model interactive wire terminal / mechanical coupling target
    const wireBtn=$('wireTarget')
    if(task?.kind==='couple'&&task.coupling){
      const wp=model.root.localToWorld(task.coupling.anchor.clone()).project(camera)
      wireBtn.hidden=false
      wireBtn.textContent='+'
      wireBtn.style.left=((wp.x+1)*w/2)+'px'
      wireBtn.style.top=((1-wp.y)*h/2)+'px'
      wireBtn.title=task.coupling.label
      wireBtn.setAttribute('aria-label',task.coupling.label)
    }else wireBtn.hidden=true

    if(shadowDirty){R.shadowMap.needsUpdate=true;shadowDirty=false}
    socketsAt(task,w,h,cx,cy)
    R.render(scene,camera)
    R.autoClear=false;R.clearDepth();R.render(tray,flat);R.autoClear=true
  }

  function startPreviewSpin(){
    cancelAnimationFrame(spinFrame)
    if(reduced.matches||panel.hidden)return
    let last=performance.now()
    function tick(now){
      if(panel.hidden||pendingTask(model.parts,build))return
      const activeIdx=hovered>=0&&!build.placed.includes(hovered)?hovered:(chosen>=0&&!build.placed.includes(chosen)?chosen:-1)
      if(activeIdx<0)return
      const dt=Math.min(.05,(now-last)/1000);last=now
      model.parts[activeIdx].preview.rotation.y+=dt*1.35
      draw()
      spinFrame=requestAnimationFrame(tick)
    }
    spinFrame=requestAnimationFrame(tick)
  }

  // Persistent signal loop: never cancels/restarts while the logical pulse configuration stays active!
  function syncSignalLoop(cfg){
    pulseCfg=cfg
    const wantRun=!reduced.matches&&!panel.hidden&&(cfg.active||cfg.servoHold||cfg.phase==='sensor')
    const nextKey=`${wantRun}:${cfg.active}:${cfg.phase}:${cfg.servoHold}`
    if(!wantRun){
      if(pulseRunning){cancelAnimationFrame(pulseFrame);pulseRunning=false}
      pulseKey=''
      model?.setSignalPulse(0,{active:false,phase:'none',servoHold:false})
      return
    }
    if(pulseRunning&&pulseKey===nextKey)return
    pulseKey=nextKey
    if(pulseRunning)return
    pulseRunning=true
    const start=performance.now()
    function tick(now){
      if(panel.hidden||!pulseRunning){model?.setSignalPulse(0,{active:false,phase:'none',servoHold:false});return}
      const period=pulseCfg.active?920:1450
      const t=(Math.max(0,now-start)/period)%1
      model.setSignalPulse(t,pulseCfg)
      draw()
      pulseFrame=requestAnimationFrame(tick)
    }
    pulseFrame=requestAnimationFrame(tick)
  }

  function stopSignalLoop(){
    if(pulseRunning){cancelAnimationFrame(pulseFrame);pulseRunning=false}
    pulseKey=''
    model?.setSignalPulse(0,{active:false,phase:'none',servoHold:false})
  }

  function renderOutputTrace(){
    const svg=$('outputTrace')
    if(!svg)return
    const samples=outputHistory.length?outputHistory:[0]
    const n=samples.length,w=240,h=42,padY=7
    const stepX=n>1?w/(n-1):w
    let d=''
    samples.forEach((v,i)=>{
      const x=+(i*stepX).toFixed(1)
      const y=+(v?padY:h-padY).toFixed(1)
      if(i===0)d=`M0 ${y} L${x} ${y}`
      else{
        const prevY=+(samples[i-1]?padY:h-padY).toFixed(1)
        d+=` L${x} ${prevY} L${x} ${y}`
      }
    })
    if(n===1)d=`M0 ${samples[0]?padY:h-padY} L${w} ${samples[0]?padY:h-padY}`
    const hiLabel=lesson?.actuator==='servo'?'80°':'HIGH'
    const loLabel=lesson?.actuator==='servo'?'0°':'LOW'
    svg.innerHTML=`<line x1="0" y1="${padY}" x2="${w}" y2="${padY}" stroke="#182f2726" stroke-dasharray="3 3"/><line x1="0" y1="${h-padY}" x2="${w}" y2="${h-padY}" stroke="#182f2726" stroke-dasharray="3 3"/><path d="${d}" fill="none" stroke="#183f33" stroke-width="2.2" stroke-linejoin="miter"/><text x="4" y="${padY+8}" font-size="8.5" font-family="monospace" fill="#182f27a8">${hiLabel}</text><text x="4" y="${h-padY-2}" font-size="8.5" font-family="monospace" fill="#182f27a8">${loLabel}</text>`
  }

  function recordOutputSample(on){
    const bit=on?1:0
    outputHistory.push(bit)
    if(outputHistory.length>48)outputHistory.shift()
    renderOutputTrace()
  }

  function updateResultLabel(env,n,on){
    const servo=lesson.actuator==='servo'
    const coupled=isBinCoupled()
    const shaftDeg=shaft(value,build.travel)
    const devLabel=servo
      ?(on?(coupled?`Cmd 80° · Shaft ${shaftDeg}° · ${shaftDeg<80?(shaftDeg===(build.travel??80)?'At stop':'Rising'):'Open'}`:`Cmd 80° · Shaft ${shaftDeg}° · Rod uncoupled`):`Cmd 0° · Shaft ${shaftDeg}° · ${!coupled?'Rod uncoupled':shaftDeg?'Closing':'Closed'}`)
      :(on?'D'+lesson.output.slice(1)+' HIGH · LED ON':'D'+lesson.output.slice(1)+' LOW · LED OFF')
    $('result').textContent=`${liveSketch.pin} · ${n}${servo?' cm':''}  /  ${devLabel}`
  }

  // Smooth persistent actuator driver: updates target smoothly without restarting from zero on every frame!
  let actuatorRunning=false,lastActTime=0
  function driveActuator(nextTarget,env){
    targetValue=nextTarget
    if(reduced.matches){
      value=targetValue;model.run(value,env);shadowDirty=true;draw();return
    }
    if(actuatorRunning)return
    actuatorRunning=true
    lastActTime=performance.now()
    const servo=lesson.actuator==='servo'
    const speed=servo?1/0.46:1/0.12
    function step(now){
      if(panel.hidden||!actuatorRunning){actuatorRunning=false;return}
      const dt=Math.min(.05,Math.max(.001,(now-lastActTime)/1000));lastActTime=now
      const diff=targetValue-value
      const envNow=Number($('trial').value)
      if(Math.abs(diff)<=dt*speed){
        value=targetValue
        model.run(value,envNow)
        if(servo){
          shadowDirty=true
          const nNow=lesson.reading(envNow)
          updateResultLabel(envNow,nNow,!!targetValue)
        }
        draw()
        actuatorRunning=false
        return
      }
      value+=Math.sign(diff)*dt*speed
      model.run(value,envNow)
      if(servo){
        shadowDirty=true
        const nNow=lesson.reading(envNow)
        updateResultLabel(envNow,nNow,!!targetValue)
      }
      draw()
      frame=requestAnimationFrame(step)
    }
    frame=requestAnimationFrame(step)
  }

  function pulseSnap(x,y){
    if(reduced.matches||!snapRing)return
    snapRing.style.left=x+'px';snapRing.style.top=y+'px'
    snapRing.classList.remove('pop')
    void snapRing.offsetWidth
    snapRing.classList.add('pop')
  }

  function animateSeat(p,snapPt){
    cancelAnimationFrame(seatFrame);seatFrame=0
    const [bx,by,bz]=p.base,[dx,dy,dz]=p.dir
    if(reduced.matches){p.g.position.set(bx,by,bz);p.g.rotation.y=0;shadowDirty=true;draw();return}
    const start=performance.now(),dur=p.spinSeat?420:280
    let midTick=false
    function step(now){
      const t=Math.min(1,Math.max(0,(now-start)/dur))
      if(p.spinSeat){
        // Threaded parts (stem, bulb diffuser, shade finial) visibly spin down along their threads!
        const ease=1-Math.pow(1-t,3)
        const rem=1-ease
        p.g.position.set(bx+dx*rem*.85,by+dy*rem*.85,bz+dz*rem*.85)
        p.g.rotation.y=rem*Math.PI*2.5
        if(!midTick&&t>.48){midTick=true;audio?.fx.pick?.()}
      }else{
        // Two-beat press-fit: smooth alignment descent followed by firm mechanical seat home.
        const ease=t<.78?(1-Math.pow(1-t/.78,2.6))*.93:(.93+((t-.78)/.22)*.07)
        const rem=1-ease
        p.g.position.set(bx+dx*rem,by+dy*rem,bz+dz*rem)
        p.g.rotation.y=0
      }
      shadowDirty=true;draw()
      if(t<1)seatFrame=requestAnimationFrame(step)
      else{seatFrame=0;p.g.position.set(bx,by,bz);p.g.rotation.y=0;if(snapPt)pulseSnap(snapPt.x,snapPt.y)}
    }
    seatFrame=requestAnimationFrame(step)
  }

  function animateScrew(partIndex,screwIndex){
    if(!tightenScrew(build,partIndex,screwIndex))return
    hoveredScrew=-1
    const s=model.parts[partIndex].screws[screwIndex]
    const wp=s.head.getWorldPosition(new T.Vector3()).project(camera)
    const snapPt={x:(wp.x+1)*innerWidth/2,y:(1-wp.y)*innerHeight/2}
    audio?.fx.screw()
    cancelAnimationFrame(screwFrame)
    const validDone=(build.screws[partIndex]??[]).filter(si=>si>=0&&si<model.parts[partIndex].screws.length).length
    const left=model.parts[partIndex].screws.length-validDone
    refresh(left?`${s.label} driven flush (${left} left).`:`${model.parts[partIndex].name} fastened securely!`)
    if(reduced.matches){
      if(!left&&!model.parts[partIndex].wires.length&&!model.parts[partIndex].couplings.length)audio?.fx.seat()
      pulseSnap(snapPt.x,snapPt.y);return
    }
    const start=performance.now(),dur=440
    let secondClick=false
    function step(now){
      const t=Math.min(1,Math.max(0,(now-start)/dur))
      // 3-beat mechanical screw drive: engage tip (0..0.18) -> helical turns (0.18..0.86) -> torque lock & lift (0.86..1)
      let approach=0,drive=0
      if(t<.18){
        approach=(1-t/.18)*.55
        drive=0
      }else if(t<.86){
        const u=(t-.18)/.68
        drive=1-Math.pow(1-u,2.2)
        if(!secondClick&&u>.52){secondClick=true;audio?.fx.screw()}
      }else{
        drive=1
        approach=((t-.86)/.14)*.45
      }
      s.head.position.y=s.out*(1-drive)
      s.head.rotation.y=drive*Math.PI*4.5
      if(t<1&&!allComplete(model.parts,build)){
        model.setScrewdriver(s,drive,approach)
        shadowDirty=true;draw()
        screwFrame=requestAnimationFrame(step)
      }else{
        s.head.position.y=0
        s.head.rotation.y=0
        const nextTask=pendingTask(model.parts,build)
        if(nextTask?.kind==='fasten')model.setScrewdriver(nextTask.part.screws[nextTask.screwIndex],0,.55)
        else model.setScrewdriver(null)
        if(!left&&!model.parts[partIndex].wires.length&&!model.parts[partIndex].couplings.length)audio?.fx.seat()
        pulseSnap(snapPt.x,snapPt.y)
        shadowDirty=true;draw()
      }
    }
    step(start)
  }

  function connectWire(partIndex,wireRec){
    if(!connectInternalWire(build,partIndex,wireRec.id))return
    const wp=model.root.localToWorld(wireRec.endPt.clone()).project(camera)
    const snapPt={x:(wp.x+1)*innerWidth/2,y:(1-wp.y)*innerHeight/2}
    audio?.fx.plug()
    syncPartInternals()
    shadowDirty=true
    const validIds=new Set(model.parts[partIndex].wires.map(w=>w.id))
    const doneCount=(build.wires[partIndex]??[]).filter(id=>validIds.has(id)).length
    const left=model.parts[partIndex].wires.length-doneCount
    refresh(left?`Routed ${wireRec.color} (${wireRec.from} → ${wireRec.to}).`:`${model.parts[partIndex].name} fully wired!`)
    if(reduced.matches||!wireRec.tubeMesh?.geometry){
      if(!left)audio?.fx.upload()
      pulseSnap(snapPt.x,snapPt.y);return
    }
    // Progressive 3D wire threading: physically sweeps the insulated lead along its route before snapping home!
    cancelAnimationFrame(wireFrame)
    const geo=wireRec.tubeMesh.geometry,total=wireRec.totalCount
    if(wireRec.extrasGroup)wireRec.extrasGroup.visible=false
    const start=performance.now(),dur=320
    function step(now){
      const t=Math.min(1,Math.max(0,(now-start)/dur))
      const ease=1-Math.pow(1-t,2.4)
      geo.setDrawRange(0,Math.max(3,Math.floor(total*ease)))
      shadowDirty=true;draw()
      if(t<1)wireFrame=requestAnimationFrame(step)
      else{
        geo.setDrawRange(0,total)
        if(wireRec.extrasGroup)wireRec.extrasGroup.visible=true
        if(!left)audio?.fx.upload()
        pulseSnap(snapPt.x,snapPt.y)
        shadowDirty=true;draw()
      }
    }
    step(start)
  }

  function doCouple(partIndex,couplingRec){
    if(!coupleMechanism(build,partIndex,couplingRec.id))return
    cancelAnimationFrame(servoTestFrame)
    const wp=model.root.localToWorld(couplingRec.anchor.clone()).project(camera)
    pulseSnap((wp.x+1)*innerWidth/2,(1-wp.y)*innerHeight/2)
    if(audio?.fx.couple)audio.fx.couple()
    else audio?.fx.complete()
    linkageLiveCoupled=true
    syncPartInternals()
    shadowDirty=true
    refresh(`Coupled ${couplingRec.from} → ${couplingRec.to}! Servo torque now lifts the hinged lid.`)
    // Run a short confirmation sweep so the player immediately sees the lid lift!
    if(!reduced.matches&&lesson.projectId==='smart-bin'){
      const start=performance.now(),dur=900
      function sweep(now){
        const t=Math.min(1,Math.max(0,(now-start)/dur))
        const v=Math.sin(t*Math.PI)
        model.run(v,lesson.initial)
        shadowDirty=true;draw()
        if(t<1)servoTestFrame=requestAnimationFrame(sweep)
      }
      servoTestFrame=requestAnimationFrame(sweep)
    }
  }

  function runUncoupledServoTest(){
    if(!model||lesson?.projectId!=='smart-bin')return
    cancelAnimationFrame(servoTestFrame)
    model.setCoupled(false)
    audio?.fx.step?.()
    hint.textContent='The servo motor is spinning to 80°, but the lid stays shut! Couple the push-rod to transfer motion.'
    const start=performance.now(),dur=reduced.matches?1:1150
    function step(now){
      const t=Math.min(1,Math.max(0,(now-start)/dur))
      const v=Math.sin(t*Math.PI)
      model.run(v,lesson.initial)
      shadowDirty=true;draw()
      if(t<1)servoTestFrame=requestAnimationFrame(step)
    }
    servoTestFrame=requestAnimationFrame(step)
  }

  const distance=e=>Math.hypot(e.x-point.x,e.y-point.y)

  const playback=createPlayback((mode,event)=>{
    const running=mode==='running'
    $('stepAuto').setAttribute('aria-pressed',String(running))
    $('stepAuto').textContent=running?'Pause':'Run slowly'
    if(event==='live')return
    if(event==='next'||event==='tick')audio?.fx.step?.()
    if(event!=='toggle'||running)trial()
  })
  function stepControl(event){
    if(!allComplete(model.parts,build)||held||(model.trimTarget&&$('finishBuild').disabled))return
    cancelAnimationFrame(demoFrame)
    model.pulse(0)
    playback.send(event)
    if(event==='live')trial()
  }

  function renderLiveCode(n,on){
    const stepIdx=playback.index
    const coupled=isBinCoupled()
    const trace=formatLiveCode(lesson,liveSketch,n,on,{coupled,activeStep:stepIdx})
    const steps=buildExecutionSteps(lesson,liveSketch,n,on,{coupled})
    const curStep=stepIdx>=0&&stepIdx<steps.length?steps[stepIdx]:null

    $('codeCaption').textContent=trace.caption||'Simplified live loop'
    $('liveCode').replaceChildren(...trace.lines.map((l,idx)=>{
      const div=document.createElement('div')
      const isStepLine=curStep&&curStep.lineIndex===idx
      div.className='codeLine '+l.state+(isStepLine?' stepActive':'')
      div.textContent=(isStepLine?'▶ ':'  ')+l.text
      return div
    }))
    $('signalChain').textContent=trace.signalChain
    if(trace.fullSketch)$('fullSketchCode').textContent=trace.fullSketch

    const noteEl=$('stepNote')
    if(curStep){
      noteEl.hidden=false
      noteEl.textContent=`${curStep.label}: ${curStep.detail}${curStep.boundaryNote?' '+curStep.boundaryNote:''}`
      $('stepLive').hidden=false
    }else{
      noteEl.hidden=true
      $('stepLive').hidden=true
    }
    return curStep
  }

  let terminals,held=null,turn=null
  function distanceTo(node,e){
    const pt=node.getWorldPosition(new T.Vector3()).project(camera)
    return Math.hypot((pt.x+1)*innerWidth/2-e.clientX,(1-pt.y)*innerHeight/2-e.clientY)
  }
  function setRail(v){
    const supply=model.setSupply(v)
    $('railTrim').value=v
    $('railValue').textContent=supply.volts.toFixed(2)+' V'
    $('railTrim').setAttribute('aria-valuetext',$('railValue').textContent)
    $('railNote').textContent=supply.ok?'4.90–5.10 V  /  Drag the brass slot':'Output isolated · return to 4.90–5.10 V'
    $('railControl').classList.toggle('trip',!supply.ok)
    $('finishBuild').disabled=!supply.ok
    if(!supply.ok){
      cancelAnimationFrame(frame);cancelAnimationFrame(demoFrame);actuatorRunning=false
      value=targetValue=0;stopSignalLoop();playback.send('live')
      $('result').textContent='Supply isolated · LED off'
      $('liveCode').replaceChildren();$('signalChain').textContent='Controller offline'
      $('stepNote').hidden=true
      outputHistory=[];renderOutputTrace()
    }
    shadowDirty=true;draw()
  }
  function adjust(v){
    build.trim=Math.min(550,Math.max(450,Math.round(v)))
    setRail(build.trim);trial();tools.onProgress?.()
  }
  $('railTrim').oninput=e=>adjust(e.target.valueAsNumber)
  function press(id){
    if(held||turn||panel.hidden||!allComplete(model.parts,build))return
    cancelAnimationFrame(demoFrame);playback.send('live')
    held={id,previous:$('trial').value}
    $('trial').value=lesson.demo
    trial()
  }
  function release(id){
    if(!held||held.id!==id)return
    $('trial').value=held.previous;held=null;trial()
  }
  const hold=$('holdSensor')
  hold.onpointerdown=e=>{if(!e.button){hold.setPointerCapture(e.pointerId);press(e.pointerId)}}
  hold.onpointerup=hold.onpointercancel=hold.onlostpointercapture=e=>release(e.pointerId)
  hold.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();press('key')}}
  hold.onkeyup=()=>release('key')
  hold.onblur=()=>release('key')
  window.addEventListener('blur',()=>{if(held)release(held.id);turn=null})
  function adjustMechanism(){
    const plant=lesson.projectId==='plant-alert'
    if(!plant&&lesson.projectId!=='smart-bin')return
    const val=plant?model.setProbeDepth(build.depth):model.setServoLimit(build.travel)
    $('mechanical').value=val
    $('adjustValue').textContent=val+(plant?'%':'°')
    $('effectLabel').textContent=plant?(val<65?'Too shallow. Even wet soil can read dry.':'Both tines in soil. Pull the probe up to test contact.'):
      (val<80?'The stop limits travel, not the command. Restore 80° for a full lift.':'Move the stop, then bring a hand close to compare travel.')
    $('normalSetting').textContent=plant?'Seat probe':'Restore travel'
    shadowDirty=true
  }
  function changeMechanism(reset){
    const plant=lesson.projectId==='plant-alert'
    build[plant?'depth':'travel']=reset?(plant?100:80):$('mechanical').valueAsNumber
    adjustMechanism();trial();draw();tools.onProgress?.()
  }
  $('mechanical').oninput=()=>changeMechanism(false)
  $('normalSetting').onclick=()=>changeMechanism(true)
  function trial(){
    if(model.trimTarget&&$('finishBuild').disabled)return
    const env=Number($('trial').value),n=lesson.projectId==='plant-alert'?probe(lesson.reading(env),build.depth):lesson.reading(env)
    const on=previewWrite(liveSketch,n,lesson.output)[lesson.output]
    const servo=lesson.actuator==='servo'
    if(lesson.projectId==='night-light')setRoomLight(.12+.88*(env/100))
    else setRoomLight(1)

    const curStep=renderLiveCode(n,on)
    // In step-through mode, hold output until the write instruction executes!
    if(curStep){
      if(curStep.phase==='sensor'){
        syncSignalLoop({active:true,phase:'sensor',servoHold:false})
        driveActuator(targetValue,env)
      }else if(curStep.phase==='cpu'){
        syncSignalLoop({active:false,phase:'none',servoHold:false})
        driveActuator(targetValue,env)
      }else{
        recordOutputSample(on)
        syncSignalLoop({active:on,phase:'actuator',servoHold:servo})
        driveActuator(Number(on),env)
      }
    }else{
      recordOutputSample(on)
      syncSignalLoop({active:on,phase:'both',servoHold:servo})
      driveActuator(Number(on),env)
    }
    // Reduced motion settles synchronously. While stepping, report the last
    // executed write until the actuator instruction actually runs.
    updateResultLabel(env,n,!!targetValue)
    if(!model.trimTarget){
      const valid=servo?isBinCoupled()&&(build.travel??80)===80:(build.depth??100)>=65
      $('finishBuild').disabled=!valid
      hint.textContent=valid?'Hold the sensor to test its response. Release to restore the reading.':servo?'Reconnect the rod and restore full travel to finish.':'Seat both tines before finishing.'
    }
  }

  function runInteractiveAction(){
    if(!allComplete(model.parts,build)||held||(model.trimTarget&&$('finishBuild').disabled))return
    cancelAnimationFrame(demoFrame)
    playback.send('live')
    const slider=$('trial')
    const id=lesson.projectId
    if(id==='night-light'){
      const targetVal=Number(slider.value)>40?8:88
      if(reduced.matches){slider.value=targetVal;trial();return}
      const startVal=Number(slider.value),start=performance.now(),dur=520
      sound(targetVal<40?520:720)
      function step(now){
        const t=Math.max(0,Math.min(1,(now-start)/dur))
        const ease=1-Math.pow(1-t,3)
        slider.value=Math.round(startVal+(targetVal-startVal)*ease)
        trial()
        if(t<1)demoFrame=requestAnimationFrame(step)
      }
      step(start)
    }else if(id==='plant-alert'){
      const startVal=Number(slider.value),targetVal=startVal>650?140:820
      if(reduced.matches){slider.value=targetVal;trial();return}
      const watering=targetVal>startVal,start=performance.now(),dur=1100
      sound(watering?640:420)
      function step(now){
        const t=Math.max(0,Math.min(1,(now-start)/dur))
        const ease=1-Math.pow(1-t,3)
        slider.value=Math.round(startVal+(targetVal-startVal)*ease)
        model.pulse(watering?t:0)
        trial()
        if(t<1)demoFrame=requestAnimationFrame(step)
        else{model.pulse(0);draw()}
      }
      step(start)
    }else{
      if(reduced.matches){slider.value=Number(slider.value)>10?6:70;trial();return}
      const start=performance.now(),dur=1800
      sound(580)
      function step(now){
        const t=Math.max(0,Math.min(1,(now-start)/dur))
        const cm=t<.4?Math.round(70-64*(t/.4)):t<.72?6:Math.round(6+64*((t-.72)/.28))
        slider.value=cm
        model.pulse(t<.75?t/.75:0)
        trial()
        if(t<1)demoFrame=requestAnimationFrame(step)
        else{model.pulse(0);draw()}
      }
      step(start)
    }
  }

  function setInspectMode(mode){
    inspectMode=mode==='signal'||mode==='cutaway'?mode:'solid'
    model?.setInspectMode(inspectMode)
    const btn=$('cutaway')
    if(btn){
      btn.classList.toggle('on',inspectMode!=='solid')
      btn.setAttribute('aria-pressed',String(inspectMode!=='solid'))
      btn.textContent=inspectMode==='solid'?'View: Solid':inspectMode==='cutaway'?'View: Cutaway':'View: Signal flow'
    }
    const detents=$('viewDetents')
    if(detents){
      detents.querySelectorAll('button[data-view]').forEach(b=>{
        b.setAttribute('aria-pressed',String(b.dataset.view===inspectMode))
      })
    }
    draw()
  }

  function setStageBadge(label){
    stageEl.hidden=!label
    if(label)stageEl.textContent=label
  }

  function setWhy(text){
    whyEl.hidden=!text
    const toggle=$('whyToggle')
    toggle.hidden=!text
    if(!text){
      whyEl.classList.remove('open')
      toggle.setAttribute('aria-expanded','false')
      return
    }
    whyEl.textContent='Why: '+text
  }

  function renderTaskPanel(task){
    const panelEl=$('taskCard'),list=$('taskList'),testBtn=$('taskTestServo')
    if(!task){panelEl.hidden=true;testBtn.hidden=true;return}
    panelEl.hidden=false
    testBtn.hidden=!(task.kind==='couple'&&lesson.projectId==='smart-bin')
    const toolEl=$('taskToolBadge')
    if(toolEl){
      toolEl.textContent=task.kind==='fasten'?'⊕ Phillips #1':task.kind==='wire'?'Leads':'Clevis'
    }
    const pipsEl=$('taskPips')
    if(pipsEl){
      pipsEl.replaceChildren(...Array.from({length:task.total},(_,idx)=>{
        const pip=document.createElement('span')
        pip.className='pip'+(idx<task.done?' done':'')
        return pip
      }))
    }
    if(task.kind==='fasten'){
      $('taskEyebrow').textContent=`FASTEN SCREWS · ${task.done} / ${task.total}`
      $('taskTitle').textContent=task.part.name
      $('taskWhy').textContent=task.part.why
      const tightened=build.screws[task.partIndex]??[]
      list.replaceChildren(...task.part.screws.map((s,si)=>{
        const done=tightened.includes(si)
        const btn=document.createElement('button')
        btn.className='taskItem'+(done?' done':'')
        btn.disabled=done
        btn.innerHTML=`<span><b>${done?'✓':'⊕'} ${s.label}</b><small>${done?'Torqued flush':'Tap screw head or click to tighten'}</small></span>`
        btn.onclick=()=>animateScrew(task.partIndex,si)
        return btn
      }))
    }else if(task.kind==='wire'){
      $('taskEyebrow').textContent=`WIRE INTERNALS · ${task.done} / ${task.total}`
      $('taskTitle').textContent=task.part.name
      $('taskWhy').textContent=task.part.why
      const wired=build.wires[task.partIndex]??[]
      terminals=mountTerminals(list,task.part.wires,wired,w=>connectWire(task.partIndex,w))
    }else{
      $('taskEyebrow').textContent=`COUPLE MECHANISM · ${task.done} / ${task.total}`
      $('taskTitle').textContent=task.part.name
      $('taskWhy').textContent=task.part.why
      const coupledList=build.couplings?.[task.partIndex]??[]
      list.replaceChildren(...task.part.couplings.map(c=>{
        const done=coupledList.includes(c.id)
        const btn=document.createElement('button')
        btn.className='taskItem'+(done?' done':'')
        btn.disabled=done
        const text=document.createElement('span')
        const b=document.createElement('b');b.textContent=`${done?'✓ ':''}${c.label}`
        const sm=document.createElement('small');sm.textContent=`${c.from} → ${c.to} · ${c.role}`
        text.append(b,sm)
        btn.append(text)
        btn.onclick=()=>doCouple(task.partIndex,c)
        return btn
      }))
    }
  }

  function refresh(message){
    chosen=-1;hovered=-1;drag=null;target.hidden=true
    cancelAnimationFrame(demoFrame);cancelAnimationFrame(spinFrame);cancelAnimationFrame(servoTestFrame)
    model.pulse(0)
    syncPartInternals()

    const total=model.parts.length
    const completedCount=model.parts.filter((p,i)=>partComplete({index:i,...p},build)).length
    const all=allComplete(model.parts,build)
    const task=all?null:pendingTask(model.parts,build)

    $('tray').hidden=all||!!task
    $('tryProduct').hidden=$('finishBuild').hidden=!all
    renderTaskPanel(task)
    $('unfit').disabled=!build.placed.length
    $('rebuildParts').hidden=!build.placed.length
    $('assemblyTrayTitle').textContent='Parts built  ·  '+completedCount+' / '+total
    const trailEl=$('assemblyTrail')
    if(trailEl)trailEl.textContent=all?'1. Circuit ✓  ›  2. Assembly ✓  ›  3. Test & Certify':`1. Circuit ✓  ›  2. Assembly (${completedCount}/${total})  ›  3. Certify`
    $('assemblyProgress').style.transform=`scaleX(${completedCount/total})`

    for(const [i,p] of model.parts.entries()){
      const isComplete=partComplete({index:i,...p},build)
      const isPlaced=build.placed.includes(i)
      const isLocked=!isPlaced&&missingPrerequisite(model.parts,build,i)!==undefined
      p.button.disabled=isComplete
      p.button.className=isLocked?'locked':''
      const badgeTxt=''
      p.button.textContent=(isComplete?'✓ ':'')+p.name+(isComplete?'':badgeTxt)
      p.button.title=p.button.textContent
      p.preview.rotation.set(.36,-.38,0)
      if(isPlaced)p.g.position.set(...p.base)
    }
    tools.onProgress?.()

    if(all){
      cancelAnimationFrame(screwFrame)
      model.setScrewdriver(null)
      setStageBadge('COMPLETE')
      setWhy('')
      const id=lesson.projectId
      hold.textContent=id==='night-light'?'Hold to shade the sensor':id==='plant-alert'?'Hold to test dry soil':'Hold a hand near the sensor'
      $('railControl').hidden=id!=='night-light'
      $('mechanism').hidden=id==='night-light'
      $('adjustLabel').textContent=id==='plant-alert'?'Probe insertion':'Servo stop'
      Object.assign($('mechanical'),id==='plant-alert'?{min:0,max:100,step:1}:{min:20,max:80,step:1})
      adjustMechanism()
      $('finishBuild').disabled=false
      if(model.trimTarget)setRail(build.trim??500)
      $('tryAction').textContent=id==='night-light'?'Toggle Day / Night':id==='plant-alert'?'Water / Dry plant':'Wave hand'
      const linkBtn=$('toggleLinkage')
      linkBtn.hidden=id!=='smart-bin'
      linkBtn.setAttribute('aria-pressed',String(linkageLiveCoupled))
      linkBtn.textContent=linkageLiveCoupled?'Uncouple rod':'Couple rod'
      $('liveLimitOp').textContent=`(${liveSketch.op})`
      $('liveLimit').value=liveSketch.limit
      hint.textContent='Hold the sensor on the model to test it. Release to restore the previous reading.'
      trial()
    }else if(task){
      stopSignalLoop();playback.send('live')
      setRoomLight(1)
      setStageBadge(task.kind==='fasten'?'FASTEN':task.kind==='wire'?'WIRE':'COUPLE')
      // #taskWhy inside #taskCard already shows the engineering explanation clearly.
      setWhy('')
      hint.textContent=message||(task.kind==='fasten'
        ?`Tighten each screw on ${task.part.name} (${task.done}/${task.total}) — tap any screw head or use the panel.`
        :task.kind==='wire'
          ?'Drag a lead between the labeled pins, or tap both ends.'
          :`Test the bare servo motor if you like, then couple ${task.coupling.from} → ${task.coupling.to}.`)
      if(task.part.focus)frameCameraTo(task.part.focus)
      cancelAnimationFrame(frame);actuatorRunning=false;value=0;targetValue=0;model.run(0,lesson.initial);shadowDirty=true;draw()
    }else{
      stopSignalLoop();playback.send('live')
      setRoomLight(1)
      if(inspectMode!=='solid')setInspectMode('solid')
      cancelAnimationFrame(frame);actuatorRunning=false;value=0;targetValue=0;model.run(0,lesson.initial);shadowDirty=true
      const nextReady=model.parts.findIndex((_,i)=>!build.placed.includes(i)&&missingPrerequisite(model.parts,build,i)===undefined)
      if(nextReady>=0){
        select(nextReady,message)
      }else{
        setStageBadge('')
        setWhy('')
        hint.textContent=message||'Select a ready part to inspect its mount and engineering role, then drag or tap + to fit it.'
        draw()
      }
    }
  }

  function select(i,keepMessage){
    if(pendingTask(model.parts,build))return
    const p=model.parts[i],need=missingPrerequisite(model.parts,build,i)
    chosen=i
    model.parts.forEach(q=>q.button.classList.toggle('on',p===q))
    setStageBadge(need==null?p.stage:'LOCKED')
    setWhy(need==null?p.why:'')
    hint.textContent=keepMessage||(need==null?p.hint:'Complete '+model.parts[need].name.toLowerCase()+' first.')
    target.hidden=need!=null
    target.textContent='+';target.setAttribute('aria-label','Fit '+p.name)
    draw();startPreviewSpin()
  }

  function hitTaskTarget(clientX,clientY){
    const task=pendingTask(model.parts,build)
    if(!task)return false
    const w=innerWidth,h=innerHeight
    if(task.kind==='fasten'){
      const tightened=build.screws[task.partIndex]??[]
      let best=-1,bestD=34
      task.part.screws.forEach((s,si)=>{
        if(tightened.includes(si))return
        const wp=s.head.getWorldPosition(new T.Vector3()).project(camera)
        const d=Math.hypot((wp.x+1)*w/2-clientX,(1-wp.y)*h/2-clientY)
        if(d<bestD){best=si;bestD=d}
      })
      if(best>=0){animateScrew(task.partIndex,best);return true}
    }else if(task.kind==='wire'&&task.wire){
      const wired=build.wires[task.partIndex]??[]
      let nearest=null,best=24
      for(const wire of task.part.wires){
        if(wired.includes(wire.id))continue
        for(const [side,node] of [['from',wire.startPin],['to',wire.endPin]]){
          const d=distanceTo(node,{clientX,clientY})
          if(d<best){best=d;nearest={id:wire.id,side}}
        }
      }
      if(nearest){terminals.pick(nearest.id,nearest.side);return true}
    }else if(task.kind==='couple'&&task.coupling){
      const wp=model.root.localToWorld(task.coupling.anchor.clone()).project(camera)
      if(Math.hypot((wp.x+1)*w/2-clientX,(1-wp.y)*h/2-clientY)<40){
        doCouple(task.partIndex,task.coupling);return true
      }
    }
    return false
  }

  function fit(d){
    if(chosen<0||pendingTask(model.parts,build))return
    const canFit=!build.placed.includes(chosen)&&missingPrerequisite(model.parts,build,chosen)===undefined&&d<=point.r
    if(canFit){
      const p=model.parts[chosen],snapPt={x:point.x,y:point.y}
      const stepIdxPlaced=build.placed.length
      build.placed.push(chosen)
      if(allComplete(model.parts,build))audio?.fx.complete()
      else if(audio)audio.fx.fit(stepIdxPlaced)
      else sound(440+build.placed.length*52)
      const nextMsg=p.screws.length
        ?`${p.name} seated — now tighten its ${p.screws.length} screw${p.screws.length>1?'s':''}.`
        :p.wires.length
          ?`${p.name} seated — now wire its ${p.wires.length} internal connection${p.wires.length>1?'s':''}.`
          :p.couplings.length
            ?`${p.name} seated — now couple its mechanical linkage.`
            :`${p.name} fitted. Choose the next part.`
      refresh(nextMsg)
      animateSeat(p,snapPt)
    }else if(!target.hidden){audio?.fx.blocked();hint.textContent='Missed the mount. Drop on the glowing guide or tap +.';draw()}
    else draw()
  }

  panel.onpointerdown=e=>{
    if(e.button!==0||drag||held||turn)return
    if(e.target===panel&&allComplete(model.parts,build)){
      const sensor=model.parts[lesson.projectId==='night-light'?5:lesson.projectId==='plant-alert'?6:3].g
      const d=distanceTo(sensor,e)
      const screw=model.trimTarget?distanceTo(model.trimTarget,e):Infinity
      if(screw<22&&screw<d){
        panel.setPointerCapture(e.pointerId);turn={id:e.pointerId,x:e.clientX,v:build.trim??500};return
      }
      if(d<Math.max(25,scale*.34)){panel.setPointerCapture(e.pointerId);press(e.pointerId);return}
    }
    const i=model.parts.findIndex(p=>p.button===e.target)
    if(i<0&&e.target!==panel)return
    if(i>=0&&(build.placed.includes(i)||pendingTask(model.parts,build)))return
    cancelAnimationFrame(camFrame)
    if(i>=0)select(i)
    drag={index:i,x:e.clientX,y:e.clientY,start:e.clientX,sy:e.clientY,angle,tilt,id:e.pointerId}
    e.target.setPointerCapture(e.pointerId)
  }
  panel.onpointermove=e=>{
    if(turn?.id===e.pointerId){adjust(turn.v+(e.clientX-turn.x)/2);return}
    if(held)return
    if(!drag){
      const task=pendingTask(model.parts,build)
      if(task?.kind==='fasten'){
        const tightened=build.screws[task.partIndex]??[]
        let best=-1,bestD=34
        task.part.screws.forEach((s,si)=>{
          if(tightened.includes(si))return
          const wp=s.head.getWorldPosition(new T.Vector3()).project(camera)
          const d=Math.hypot((wp.x+1)*innerWidth/2-e.clientX,(1-wp.y)*innerHeight/2-e.clientY)
          if(d<bestD){best=si;bestD=d}
        })
        panel.style.cursor=best>=0?'pointer':'grab'
        if(best!==hoveredScrew){
          hoveredScrew=best
          const targetSi=best>=0?best:task.screwIndex
          const s=task.part.screws[targetSi]
          if(s){model.setScrewdriver(s,0,.55);draw()}
        }
      }else panel.style.cursor='grab'
      return
    }
    if(drag.id!==e.pointerId)return
    drag.x=e.clientX;drag.y=e.clientY
    if(Math.hypot(drag.start-drag.x,drag.sy-drag.y)>5)drag.moved=true
    if(drag.index<0){
      angle=drag.angle+(drag.x-drag.start)/135
      tilt=T.MathUtils.clamp(drag.tilt+(drag.y-drag.sy)/260,.08,.78)
      shadowDirty=true
    }
    draw()
  }
  panel.onpointerup=e=>{
    if(turn?.id===e.pointerId){turn=null;return}
    if(held?.id===e.pointerId){release(e.pointerId);return}
    if(!drag||drag.id!==e.pointerId)return
    const d=drag;drag=null
    if(d.index>=0&&d.moved)fit(distance(e))
    else if(d.index<0&&!d.moved){
      if(hitTaskTarget(e.clientX,e.clientY))return
      if(allComplete(model.parts,build))runInteractiveAction()
    }
  }
  panel.onpointercancel=panel.onlostpointercapture=e=>{
    if(turn?.id===e.pointerId)turn=null
    release(e.pointerId)
    if(drag?.id!==e.pointerId)return
    drag=null;draw()
  }
  panel.onwheel=e=>{
    if(panel.hidden||e.target?.closest?.('#taskCard,#tryProduct,#tray'))return
    e.preventDefault()
    lens(Math.exp(-e.deltaY*.0015),e.clientX-innerWidth*(innerWidth<innerHeight?.5:.32),e.clientY-innerHeight*(innerWidth<innerHeight?.29:.47))
  }
  target.onclick=()=>fit(0)
  $('screwTarget').onclick=()=>{
    const task=pendingTask(model.parts,build)
    if(task?.kind==='fasten')animateScrew(task.partIndex,task.screwIndex)
  }
  $('wireTarget').onclick=()=>{
    const task=pendingTask(model.parts,build)
    if(task?.kind==='couple'&&task.coupling)doCouple(task.partIndex,task.coupling)
  }
  $('taskTestServo').onclick=runUncoupledServoTest
  $('whyToggle').onclick=()=>{
    const isOpen=whyEl.classList.toggle('open')
    $('whyToggle').setAttribute('aria-expanded',String(isOpen))
  }
  $('turnDevice').onclick=()=>{cancelAnimationFrame(camFrame);angle+=Math.PI/4;shadowDirty=true;draw()}
  $('unfit').onclick=()=>{
    cancelAnimationFrame(seatFrame);cancelAnimationFrame(screwFrame);cancelAnimationFrame(wireFrame);cancelAnimationFrame(servoTestFrame);seatFrame=0
    const undone=undoLastBuildAction(model.parts,build)
    if(undone){
      shadowDirty=true;audio?.fx.unplug()
      refresh(undone.kind==='couple'?'Mechanical linkage uncoupled.':undone.kind==='wire'?'Internal wire unplugged.':undone.kind==='fasten'?'Screw backed out.':'Part returned to the tray.')
    }
  }
  $('rebuildParts').onclick=()=>{
    cancelAnimationFrame(seatFrame);cancelAnimationFrame(demoFrame);cancelAnimationFrame(screwFrame);cancelAnimationFrame(wireFrame);cancelAnimationFrame(servoTestFrame);seatFrame=0;stopSignalLoop();playback.send('live')
    build.placed.length=0
    for(const k of Object.keys(build.screws))delete build.screws[k]
    for(const k of Object.keys(build.wires))delete build.wires[k]
    for(const k of Object.keys(build.couplings))delete build.couplings[k]
    linkageLiveCoupled=true
    shadowDirty=true;audio?.fx.unplug()
    refresh('All parts, screws, wires and couplings cleared. Ready to build from scratch!')
  }
  if(audio){
    const muteBtn=$('assemblyMute')
    muteBtn.onclick=()=>audio.toggle()
    audio.subscribe(muted=>{
      muteBtn.setAttribute('aria-pressed',String(muted))
      muteBtn.setAttribute('aria-label',muted?'Unmute sound':'Mute sound')
      muteBtn.textContent=muted?'Sound off':'Sound on'
    })
  }
  $('tryAction').onclick=runInteractiveAction
  $('cutaway').onclick=()=>{
    const next=inspectMode==='solid'?'cutaway':inspectMode==='cutaway'?'signal':'solid'
    setInspectMode(next)
  }
  if($('viewDetents')){
    $('viewDetents').onclick=e=>{
      const btn=e.target.closest('button[data-view]')
      if(btn)setInspectMode(btn.dataset.view)
    }
  }
  $('toggleLinkage').onclick=()=>{
    if(!allComplete(model.parts,build)||lesson.projectId!=='smart-bin')return
    linkageLiveCoupled=!linkageLiveCoupled
    model.setCoupled(linkageLiveCoupled)
    const btn=$('toggleLinkage')
    btn.setAttribute('aria-pressed',String(linkageLiveCoupled))
    btn.textContent=linkageLiveCoupled?'Uncouple rod':'Couple rod'
    audio?.fx.plug()
    hint.textContent=linkageLiveCoupled
      ?'Push-rod coupled! Wave hand to watch the servo lift the lid again.'
      :'Push-rod uncoupled! Wave hand now — the servo spins to 80°, but the lid stays shut.'
    shadowDirty=true;trial()
  }
  $('liveLimit').oninput=()=>{
    const v=$('liveLimit').valueAsNumber
    if(!Number.isInteger(v)||v<0||v>1023)return
    liveSketch={...liveSketch,limit:v}
    trial()
  }
  $('liveLimitReset').onclick=()=>{
    liveSketch={...sketch}
    $('liveLimit').value=liveSketch.limit
    trial()
  }
  $('traceDrawer').ontoggle=()=>{if(!$('traceDrawer').open&&!panel.hidden&&allComplete(model.parts,build))stepControl('live')}
  $('stepNext').onclick=()=>stepControl('next')
  $('stepAuto').onclick=()=>stepControl('toggle')
  $('stepLive').onclick=()=>stepControl('live')
  $('trial').oninput=()=>{cancelAnimationFrame(demoFrame);model.pulse(0);trial()}

  function close(finish){
    held=turn=null
    cancelAnimationFrame(frame);cancelAnimationFrame(seatFrame);cancelAnimationFrame(demoFrame);cancelAnimationFrame(spinFrame);cancelAnimationFrame(screwFrame);cancelAnimationFrame(wireFrame);cancelAnimationFrame(camFrame);cancelAnimationFrame(servoTestFrame)
    seatFrame=0;hoveredScrew=-1
    stopSignalLoop();playback.send('live');actuatorRunning=false
    drag=null;hovered=-1;linkageLiveCoupled=true;panel.hidden=true;guideArrow.visible=false
    document.body.classList.remove('assembling');$('bench').inert=false
    model.setCoupled(true);model.setInspectMode('solid');model.setScrewdriver(null);model.pulse(0);model.setSignalPulse(0,{active:false,phase:'none',servoHold:false});inspectMode='solid'
    scene.remove(model.root)
    for(const p of model.parts){p.ghost.visible=false;tray.remove(p.preview)}
    R.shadowMap.needsUpdate=true
    if(finish)tools.finish()
    else{tools.resume();$('action').focus()}
  }
  $('circuitBack').onclick=()=>close(false)
  $('finishBuild').onclick=()=>{if(!$('finishBuild').disabled&&allComplete(model.parts,build))close(true)}
  panel.onkeydown=e=>{
    if(e.key==='Escape'){e.stopPropagation();if(chosen>=0)refresh();else close(false)}
  }

  let trayFolded=false
  function foldTray(value){
    trayFolded=value
    $('tray').classList.toggle('stowed',value)
    $('trayToggle').textContent=value?'Show parts':'Hide parts'
    $('trayToggle').setAttribute('aria-expanded',String(!value))
  }
  $('trayToggle').onclick=()=>{foldTray(!trayFolded);draw()}
  function open(project,rule,history){
    foldTray(false)
    lesson=project;sketch={...rule};liveSketch={...rule}
    focusKey='';offsetX=offsetY=0;drop()
    angle=-.33;tilt=innerWidth<innerHeight?.67:.32;zoom=1;inspectMode='solid';shadowDirty=true;linkageLiveCoupled=true;outputHistory=[]
    model=prepare(lesson.projectId,sketch.pin)
    const clean=sanitizeBuildState(model.parts,createBuildState(history))
    build=history&&typeof history==='object'&&!Array.isArray(history)?Object.assign(history,clean):clean
    if(model.trimTarget)model.setSupply(build.trim??500)
    model.setProbeDepth(build.depth);model.setServoLimit(build.travel)
    model.setInspectMode('solid');model.setScrewdriver(null);model.setSignalPulse(0,{active:false,phase:'none',servoHold:false});scene.add(model.root)
    panel.hidden=false;document.body.classList.add('assembling');$('bench').inert=true
    $('assemblyDevice').textContent=lesson.title
    $('trialLabel').textContent=lesson.control
    Object.assign($('trial'),{min:lesson.min??0,max:lesson.max,value:lesson.initial})
    $('traceDrawer').open=false
    $('fullSketchBox').open=false
    $('modules').replaceChildren(...model.parts.map((p,i)=>{
      tray.add(p.preview)
      const button=p.button=document.createElement('button')
      button.onclick=e=>{if(!e.detail)select(i)}
      button.onpointerenter=()=>{hovered=i;startPreviewSpin()}
      button.onpointerleave=()=>{if(hovered===i)hovered=-1}
      return button
    }))
    setInspectMode('solid')
    refresh();$('circuitBack').focus({preventScroll:true})
  }
  return {open,draw,get active(){return !panel.hidden}}
}