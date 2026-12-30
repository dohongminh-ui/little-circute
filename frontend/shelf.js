import {buildBin} from './models/smart-bin.js'
import * as T from 'three'
import {catalog,collection} from '../projects/catalog.mjs'

export function createShelf({sessions,R,S,table,group,mat,mesh,box,cyl,wire,wood,brass,black,iron,shadow,enter,renderBench}){
  const $=id=>document.getElementById(id)
  const room=new T.Scene(), camera=new T.OrthographicCamera()
  room.environment=S.environment
  room.environmentIntensity=.25
  room.background=new T.Color(0x9b6041)
  const plank=mat(0xffe2b9), trim=mat(0xa36440),cream=mat(0xffdfae),teal=mat(0x135954,.18,.31)
  plank.map=wood
  function sphere(p,m,x,y,z,w,h=w,d=w){
    const o=mesh(p,new T.SphereGeometry(1,36,22),m,x,y,z)
    o.scale.set(w,h,d)
    return o
  }
  function facing(p,m,x,y,z,r,h){
    const o=cyl(p,m,x,y,z,r,h);o.rotation.x=Math.PI/2;return o
  }
  function lamp(parent){
    const g=group(parent,0,0,0,-.22)
    const glass=mat(0xffe2aa,0,.45)
    for(const [m,y,r,h] of [[black,.09,1.16,.14],[brass,.2,1.2,.12],[teal,.35,1.16,.24],[brass,.51,.56,.15],[teal,.66,.46,.16],[brass,1.19,.19,1],[teal,1.68,.34,.22]]){
      cyl(g,m,0,y,0,r,h)
    }
    facing(g,brass,0,.35,1.17,.113,.1)
    sphere(g,glass,0,2.1,0,1.23,.68,1.23)
    mesh(g,new T.SphereGeometry(1.62,56,28,0,Math.PI*2,0,Math.PI/2),teal,0,2.14,0).scale.y=.85
    cyl(g,teal,0,2.13,0,1.62,.22)
    cyl(g,brass,0,2.015,0,1.63,.07)
    cyl(g,brass,0,3.53,0,.19,.12)
    sphere(g,brass,0,3.63,0,.115)
    for(let i=0;i<12;i++)sphere(g,brass,.96,1.97-i*.084,.73,.034)
    sphere(g,brass,.96,.91,.73,.075,.13,.075)
    const bulb=new T.PointLight(0xffad45,0,6,2)
    bulb.position.set(0,1.44,.4);g.add(bulb)
    return {g,light(on){glass.emissive.set(on?0xffb138:0x160900);glass.emissiveIntensity=on?2.2:1;bulb.intensity=on?8:0}}
  }
  const stages=catalog.map((p,i)=>group(room,(i-1)*5,0,0))
  const sample=lamp(stages[0]),keepsake=lamp(table)
  keepsake.g.position.set(-1.05,0,-7.1);keepsake.g.scale.setScalar(.58)
  keepsake.g.visible=false
  const plant=group(stages[1],0,0,0,-.19),clay=mat(0xb9502b)
  cyl(plant,clay,0,.86,0,.93,1.56,1.24)
  cyl(plant,clay,0,1.56,0,1.33,.33)
  cyl(plant,cream,0,1.34,0,1.21,.065)
  cyl(plant,0x341e13,0,1.73,0,1.17,.045)
  for(let i=0;i<11;i++){
    const a=i*2.4,r=i<6?1.05:.57,y=i<6?2.45+i*.085:3.25+(i%3)*.19
    const x=Math.cos(a)*r,z=Math.sin(a)*r*.70
    wire(plant,0x385b26,.036,[0,1.72,0],[x*.4,y-.38,z*.4],[x,y,z])
    const leaf=sphere(plant,[0x569347,0x82ae48,0x296749][i%3],x,y,z,.38,.83,.16)
    leaf.rotation.order='YXZ';leaf.rotation.y=-a;leaf.rotation.z=i<6?-1:-.43
  }
  box(plant,teal,.76,2,.94,.16,1.1,.14)
  box(plant,cream,.76,2.43,1.1,.83,.54,.27,.08)
  facing(plant,black,.76,2.43,1.245,.18,.04)
  facing(plant,0xe9a336,.76,2.43,1.28,.115,.045)
  const souvenir=plant.clone()
  table.add(souvenir)
  souvenir.position.set(1.48,0,-7.12);souvenir.scale.setScalar(.55)
  const tools={group,mat,box,cyl,brass,black,iron}
  const displayBin=buildBin(stages[2],tools)
  displayBin.bin.rotation.y=-.3
  displayBin.setAngle(16)
  const miniBin=buildBin(table,tools)
  miniBin.bin.position.set(-3.65,0,-7.1)
  miniBin.bin.scale.setScalar(.54)
  miniBin.bin.rotation.y=-.3
  // Recessed wooden cabinet with individual display plinths.
  // Painted pegboard, cut from one repeating tile to avoid extra geometry.
  const tile=document.createElement('canvas');tile.width=tile.height=96
  const ink=tile.getContext('2d')
  ink.fillStyle='#91b8ad';ink.fillRect(0,0,96,96)
  for(const [y,colour] of [[50,'#c2dbbf'],[47,'#668f87']]){
    ink.fillStyle=colour;ink.beginPath();ink.arc(48,y,6,0,Math.PI*2);ink.fill()
  }
  const peg=new T.CanvasTexture(tile);peg.colorSpace=T.SRGBColorSpace
  peg.wrapS=peg.wrapT=T.RepeatWrapping;peg.repeat.set(100,60)
  const wall=mat(0xffffff);wall.map=peg
  box(room,wall,0,1,-3.4,60,36,.4)
  for(const y of [-.43,5.95,-6.2]){
    box(room,plank,0,y,0,60,.46,6.6,.045)
    box(room,trim,0,y-.14,3.32,60,.67,.23,.06)
    box(room,brass,0,y+.13,3.46,60,.035,.035)
  }
  for(const x of [-7.55,-2.5,2.5,7.55])box(room,plank,x,2.8,0,.22,6.1,6.65,.035)
  for(let i=-5;i<=5;i++){
    for(let j=0;j<3;j++){
      const x=i*3.15,y=-2.25-1.42*j
      box(room,plank,x,y,.14,3.08,1.35,5.6,.06)
      box(room,brass,x,y,3,.97,.46,.12,.04)
      box(room,cream,x,y+.045,3.08,.81,.26,.03)
      box(room,iron,x,y-.17,3.16,.78,.09,.23,.04)
    }
  }
  for(const g of stages){
    cyl(g,trim,0,-.11,0,1.96,.17)
    cyl(g,brass,0,-.03,0,1.86,.055)
    cyl(g,0x506d70,0,.005,0,1.8,.045)
    shadow(g,0,.04,0,3.6,3.6)
  }
  const key=new T.DirectionalLight(0xffefd8,2.1)
  key.position.set(-5,9,7);key.castShadow=true
  Object.assign(key.shadow.camera,{left:-11,right:11,top:10,bottom:-10})
  key.shadow.camera.updateProjectionMatrix();key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.02
  const spot=new T.PointLight(0xffe0a3,28,12,2)
  room.add(key,spot,new T.HemisphereLight(0xfff4e7,0xb79777,1.65))
  const records=collection(()=>localStorage)
  let active=false,selected=0,current=0,saved=true,buildMode='irl'
  const earned=catalog.map(p=>p.playable&&records.has(p))
  keepsake.g.visible=!!earned[0]
  souvenir.visible=!!earned[1]
  miniBin.bin.visible=!!earned[2]
  const indicator=plant.children.at(-1)
  indicator.material=indicator.material.clone()
  souvenir.children.at(-1).material=indicator.material.clone()
  function plants(on){
    indicator.material.emissive.set(earned[1]?0xf97916:0x000000)
    souvenir.children.at(-1).material.emissive.set(on?0xff6800:0x000000)
  }
  plants(false)
  let demo=false
  const demoLabels=[['Dim the room','Bring back daylight'],['Dry the soil','Water the plant'],['Move a hand closer','Move the hand away']]
  $('shelfDemo').onclick=()=>{demo=!demo;draw()}
  function draw(){
    if(!active)return
    const portrait=innerHeight>innerWidth*1.3
    const width=portrait?Math.max(5.25,(selected===2?15:12)*innerWidth/innerHeight):Math.max(16.5,11.4*innerWidth/innerHeight)
    const height=width*innerHeight/innerWidth
    const center=portrait?(selected-1)*5:0
    const rise=portrait?height*(selected===2?.117:.14):0
    Object.assign(camera,{left:-width/2,right:width/2,top:height/2,bottom:-height/2,near:.1,far:80})
    camera.position.set(center,5.25-rise,23);camera.lookAt(center,1.1-rise,0);camera.updateProjectionMatrix()
    spot.position.set((selected-1)*5,4.38,2.4)
    $('shelfDemo').textContent=demoLabels[selected][Number(demo)]
    $('shelfDemo').setAttribute('aria-pressed',String(demo))
    sample.light(selected===0?demo:earned[0])
    indicator.material.emissive.set((selected===1?demo:earned[1])?0xff6000:0)
    indicator.material.emissiveIntensity=3
    indicator.material.color.set(selected===1&&!demo?0x67492f:0xe9a336)
    displayBin.setAngle(selected===2?(demo?80:0):16)
    key.intensity=selected===0&&demo?.32:2.1
    R.shadowMap.needsUpdate=true
    R.render(room,camera)
    const unit=innerWidth/width
    if(portrait){
      $('choices').style.width='98%'
      $('choices').style.top='56%'
      $('choices').style.height='54px'
      return
    }
    $('choices').style.width=unit*15+'px'
    $('choices').style.top=innerHeight/2-4*unit+'px'
    $('choices').style.height=6.04*unit+Math.max(0,42-unit*.83)+'px'
  }
  function choose(i,mode){
    if(selected!==i)demo=false
    selected=i
    const p=catalog[i]
    buildMode=mode??sessions.lastMode(p.id)??buildMode
    const inProgress=sessions.started(p.id,buildMode)
    const modeTag=buildMode==='irl'?'Loose parts':'Faulty circuit'
    $('shelfName').textContent=p.title
    $('shelfMeta').textContent='Job 0'+(i+1)+'  /  '+p.topic
    $('shelfBrief').textContent=earned[i]?p.reward:buildMode==='repair'?p.brief:[
      'Make a lamp that wakes up when the room goes dark.',
      'Wire a soil probe so the light comes on only when the plant needs water.',
      'Make the lid open for a nearby hand and close when it moves away.'
    ][i]
    $('begin').hidden=!p.playable
    $('begin').textContent=inProgress?`Resume · ${modeTag}`:earned[i]?(buildMode==='irl'?'Build again':'Repair again'):(buildMode==='irl'?'Start building →':'Start repair →')
    $('modeIrl').setAttribute('aria-pressed',String(buildMode==='irl'))
    $('modeRepair').setAttribute('aria-pressed',String(buildMode==='repair'))
    const hintEl=$('modeHint')
    if(hintEl)hintEl.textContent=buildMode==='irl'?'Seat the parts, wire the board, then assemble.':'Find the fault in a wired circuit.'
    $('previewNote').hidden=!!p.playable
    $('shelfCount').textContent=earned.every(Boolean)?'✓ Collection complete':earned.filter(Boolean).length+' of '+catalog.length+' built'
    $('sessionNote').hidden=saved
    Array.from($('choices').children).forEach((el,j)=>{
      el.setAttribute('aria-pressed',String(i===j))
      el.classList.toggle('is-built',!!earned[j])
      el.lastChild.textContent=!catalog[j].playable?'Preview':earned[j]?'✓ Built':sessions.lastMode(catalog[j].id)?'In progress':i===j?'Selected':'Ready'
    })
    draw()
  }
  catalog.forEach((p,i)=>{
    const el=document.createElement('button')
    el.innerHTML='<b></b><span></span>'
    el.firstChild.textContent=p.title
    el.onclick=()=>i===selected?$('shelfDemo').click():choose(i)
    $('choices').append(el)
  })
  function nextUnbuilt(fromId){
    const startIdx=Math.max(0,catalog.findIndex(p=>p.id===fromId))
    for(let offset=1;offset<=catalog.length;offset++){
      const idx=(startIdx+offset)%catalog.length
      if(catalog[idx].playable&&!earned[idx])return idx
    }
    return -1
  }
  function open(focusIndex=null){
    active=true;demo=false
    document.body.classList.add('browsing')
    $('shelf').hidden=false
    $('bench').inert=true
    choose(focusIndex!=null&&focusIndex>=0&&focusIndex<catalog.length?focusIndex:current)
    document.title='Little Circuit — Project shelf'
  }
  $('shelf').addEventListener('click',e=>{
    if(e.target===$('shelf')&&innerHeight>innerWidth*1.3&&e.clientY>innerHeight*.1&&e.clientY<innerHeight*.52)$('shelfDemo').click()
  })
  $('modeIrl').onclick=()=>choose(selected,'irl')
  $('modeRepair').onclick=()=>choose(selected,'repair')
  $('begin').onclick=()=>{
    demo=false;draw();active=false;current=selected
    $('shelf').hidden=true
    $('bench').inert=false
    document.body.classList.remove('browsing')
    R.shadowMap.needsUpdate=true
    document.title='Little Circuit — '+catalog[current].title
    enter(catalog[current].id,buildMode);renderBench()
  }
  return {open,draw,nextUnbuilt,art:{makeLamp:lamp,plant},get active(){return active},get earned(){return earned},
    moveBin:miniBin.setAngle,
    update(done,dark,dry){
      if(done&&!earned[current]){
        earned[current]=true
        saved=records.award(catalog[current])&&saved
        keepsake.g.visible=!!earned[0]
        souvenir.visible=!!earned[1]
        miniBin.bin.visible=!!earned[2]
        R.shadowMap.needsUpdate=true
      }
      keepsake.light(earned[0]&&dark)
      plants(dry)
    }}
}