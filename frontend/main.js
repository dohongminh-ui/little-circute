import {rewardPhase,createInvitation,testerState,draftState,dropOutcome,escapeAction,recordMove,undoProgress} from './controllers/bench-flow.mjs'
import {createSessions} from './controllers/sessions.mjs'
import {benchObjective} from './controllers/objective.mjs'
import {conditions} from './controllers/conditions.mjs'
import {createAssembly} from './assembly/bench.js'
import {createBuildState} from './assembly/build-engine.mjs'
import {createCompletion} from './controllers/completion.js'
import {createBenchSnapshot,diffBenchFeedback,playFeedback} from './controllers/bench-feedback.mjs'
import {createSound} from './controllers/sound.mjs'
import {createProgressSync,browserStorage} from './controllers/sync.mjs'
import {nextBuildStep,renderSchematicSvg} from './controllers/iot-guide.mjs'
import {repairHint} from './controllers/repair-notes.mjs'
import {createShelf} from './shelf.js'
import {buildBoards} from './models/boards.js'
import {footprint,obstructed} from './placement.mjs'
import {inventory} from '../projects/inventory.mjs'
import {buildRanger} from './models/smart-bin.js'
import {createServo,cycle} from './controllers/servo.mjs'
import {configureSketch,exampleText} from './controllers/lesson-ui.js'
import {trace,relocate,storeWire,isSocket,freePositions,moveCable} from './wiring.mjs'
import {lessons} from '../projects/lessons.mjs'
let project=lessons[0], presets=[]
import {checkExamples,evaluate,previewWrite} from './gameplay.mjs'
import {createChannel,signalSpec,serialLine,pushSerial,electricalTelemetry} from './controllers/live-signal.mjs'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
const $=s=>document.getElementById(s),cv=$('game')
const lowSpec=(navigator.hardwareConcurrency||4)<=4||Math.min(innerWidth,innerHeight)<768
const texScale=lowSpec?.5:.65
let R
try{R=new T.WebGLRenderer({canvas:cv,antialias:!lowSpec,powerPreference:'high-performance'})}catch{
  $('load').textContent='WebGL 2 is required to run Little Circuit. Please try a modern browser with hardware acceleration enabled.'
  throw new Error('WebGL unavailable')
}
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();$('msg').textContent='Graphics context paused — restoring…';$('msg').hidden=false})
cv.addEventListener('webglcontextrestored',()=>{$('msg').hidden=true;R.shadowMap.needsUpdate=true;resize()})
const S=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.05,150),V=(...a)=>new T.Vector3(...a),pi=Math.PI
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.shadowMap.autoUpdate=false;R.shadowMap.needsUpdate=true
S.background=new T.Color(0x261b13)
const pmrem=new T.PMREMGenerator(R),envScene=new RoomEnvironment()
S.environment=pmrem.fromScene(envScene,.04).texture;S.environmentIntensity=.52
envScene.dispose();pmrem.dispose()
let sun=new T.DirectionalLight(0xffdfaf,2.2),sky=new T.HemisphereLight(0xe4edff,0xab846c,1.2),rim=new T.DirectionalLight(0xa0caff,.9)
S.add(sun,sky,rim);rim.position.set(-6,4,-6);sun.position.set(7,12,-5)
let seed=7701;function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const group=(parent,x=0,y=0,z=0,a=0)=>{let o=new T.Group;parent.add(o);o.position.set(x,y,z);o.rotation.y=a;return o}
const mat=(color,metalness=0,roughness=.6)=>new T.MeshStandardMaterial({color,metalness,roughness})
const cache={},metal=mat(0xbcc0c0,.81,.27),iron=mat(0x3c4044,.68,.36),black=mat(0x191919,.12),gold=mat(0xffbf51,.74,.28),white=mat(0xe4dfcf),brass=mat(0xa1692d,.7)
function mesh(p,g,m,x,y,z,shadow=true){let o=new T.Mesh(g,m.isMaterial?m:cache[m]??=mat(m));p.add(o);o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true;return o}
const cube=new T.BoxGeometry()
function box(p,m,x,y,z,w,h,d,r=0){let o=mesh(p,r?new RoundedBoxGeometry(w,h,d,2,r):cube,m,x,y,z);if(!r)o.scale.set(w,h,d);return o}
function cyl(p,m,x,y,z,r,h,rt=r){return mesh(p,new T.CylinderGeometry(rt,r,h,32),m,x,y,z)}
function wire(p,m,r,...a){return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(a.map(x=>V(...x))),36,r,9),m,0,0,0)}
const maxAniso=Math.min(4,R.capabilities.getMaxAnisotropy())
function texture(w,h,fn,s=1){let c=document.createElement('canvas');c.width=Math.max(32,Math.round(w*s));c.height=Math.max(32,Math.round(h*s));let ctx=c.getContext('2d');if(s!==1)ctx.scale(s,s);fn(ctx,w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=maxAniso;return t}
function noise(c,w,h,s){let cw=c.canvas.width,ch=c.canvas.height,im=c.getImageData(0,0,cw,ch),d=im.data;for(let i=0;i<d.length;i+=4){let f=(rand()-.5)*s;d[i]+=f;d[i+1]+=f;d[i+2]+=f}c.putImageData(im,0,0)}
function line(c,s,x,y,X,Y,d=1){c.strokeStyle=s;c.lineWidth=d;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
function print(c,s,x,y,sz,col='#fff',font='monospace'){c.font='bold '+sz+'px '+font;c.fillStyle=col;c.textAlign='center';c.fillText(s,x,y)}
function plane(p,t,x,y,z,w,d,transparent=false){let o=mesh(p,new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({map:t,transparent,roughness:.72,depthWrite:!transparent}),x,y,z,false);o.rotation.x=-pi/2;return o}
function stamp(p,s,x,y,z,w,d){plane(p,texture(512,72,(c)=>print(c,s,256,58,Math.min(60,775/s.length),'#ccccbf')),x,y,z,w,d,true)}
const table=group(S)
let wood=texture(2048,1536,(c,w,h)=>{
for(let k=0;k<12;k++){c.fillStyle=['#815038','#8b5432','#795034','#72422b'][Math.floor(rand()*4)];c.fillRect(0,k*128,w,128)
for(let i=0;i<320;i++){let x=rand()*w-450,y=k*128+rand()*128;c.strokeStyle=rand()<.55?'#30120026':'#ffbc731d';c.lineWidth=rand()*2;c.beginPath();for(let j=0;j<=55;j++)c.lineTo(x+j*13,y+2*Math.sin((x+j*13)/82+y*.03)+.6*rand());c.stroke()}
line(c,'#261707',0,k*128,w,k*128,3);line(c,'#bf8854',0,k*128+2,w,k*128+2)}
noise(c,w,h,20)},texScale)
plane(table,wood,0,-.17,0,68,51)
let grid=texture(2200,1400,(c,w,h)=>{
c.fillStyle='#416969';c.fillRect(0,0,w,h)
for(let i=0;i<=40;i++){let x=100+50*i,cl=i%5?'#bddad453':'#def5db8c'
line(c,cl,x,100,x,h-100,i%5?1.6:2.5);if(i<=24)line(c,cl,100,x,w-100,x,i%5?1.6:2.5)
for(let j=0;j<5;j++){let a=x+j*10,b=j?8:20;if(i<40){line(c,cl,a,100,a,100-b,2);line(c,cl,a,1300,a,1300+b,2)}if(i<24){line(c,cl,100,a,100-b,a,2);line(c,cl,2100,a,2100+b,a,2)}}
if(i%2===0){print(c,i,x,70,21,'#bcd4d8');print(c,i,x,1345,21,'#bcd4d8');if(i<=24){print(c,i,58,x+6,21,'#bcd4d8');print(c,i,2142,x+6,21,'#bcd4d8')}}}
for(let a=1;a<4;a++)line(c,'#b9d7db99',100,1300,100+900*Math.cos(a*pi/12),1300-900*Math.sin(a*pi/12),1.6)
for(let i=0;i<360;i++){let x=rand()*w,y=rand()*h;line(c,rand()<.5?'#00113733':'#cee5e422',x,y,x+rand()*360-120,y+rand()*270-135,rand()*1.5)}
noise(c,w,h,16)},texScale)
box(table,0x274844,0,-.1,0,22,.16,14,.07);plane(table,grid,0,-.017,0,21.94,13.94)
let ao=texture(128,128,c=>{let g=c.createRadialGradient(64,64,1,64,64,64);g.addColorStop(0,'#080917e3');g.addColorStop(.6,'#08081794');g.addColorStop(1,'#08081700');c.fillStyle=g;c.fillRect(0,0,128,128)})
function shadow(p,x,y,z,w,d){let o=plane(p,ao,x,y,z,w,d,true);o.material=new T.MeshBasicMaterial({map:ao,transparent:true,depthWrite:false})}
let parts=[]
function part(name,desc,x,z,ang,w,d){let p=group(table,x,0,z,ang);p.userData={name,desc,w,d};parts.push(p);shadow(p,0,0,0,w*1.55,d*1.5);return p}
const {uno,bread,sockets,boardLeds}=buildBoards({part,box,cyl,plane,stamp,texture,line,print,noise,rand,mat,black,gold,metal,iron,white,V,pi,texScale})
const hole=id=>sockets.get(id).local
const colStep=hole('f8').x-hole('f7').x
function world(id){
  if(!isSocket(id))return V(id.x,.13,id.z)
  const socket=sockets.get(id)
  return socket.parent.localToWorld(socket.local.clone())
}
// Exact breadboard-aligned Amber LED: Cathode (-) in e18, Anode (+) in e20 (midpoint at e19).
const ledPos=hole('e19')
const led=group(bread,ledPos.x,ledPos.y,ledPos.z);led.userData={name:'Amber LED',desc:'An LED emits light when current flows from Anode (+) in e20 to Cathode (−) in e18. The 220 Ω resistor in col 20→26 limits that current.',w:1.05,d:.95};parts.push(led)
wire(led,metal,.024,[-.09,.62,0],[-.12,.45,0],[-colStep,.28,0],[-colStep,-.07,0])
wire(led,metal,.024,[.09,.62,0],[.12,.45,0],[colStep,.28,0],[colStep,-.07,0])
let amber=mat(0xef5b09,.08,.21);cyl(led,amber,0,.64,0,.35,.12);cyl(led,amber,0,.9,0,.305,.52);mesh(led,new T.SphereGeometry(.305,32,20),amber,0,1.16,0)
let glow=new T.PointLight(0xff821a,0,4);led.add(glow);glow.position.y=1.46
let halo=new T.Sprite(new T.SpriteMaterial({map:texture(128,128,c=>{let g=c.createRadialGradient(64,64,1,64,64,64);g.addColorStop(0,'#fffba0');g.addColorStop(.22,'#ff851990');g.addColorStop(1,'#ff770000');c.fillStyle=g;c.fillRect(0,0,128,128)}),transparent:true,blending:T.AdditiveBlending,depthWrite:false}));halo.position.y=1.52;halo.material.depthTest=false;halo.scale.setScalar(3.2);led.add(halo)
// Exact breadboard-aligned sensor module: 3 gold header pins drop straight into f7 (VCC), f8 (GND), f9 (AO).
const sensorPos=hole('f8')
let sensor=group(bread,sensorPos.x,sensorPos.y,sensorPos.z);sensor.userData={name:'Light sensor',desc:'A photoresistor changes resistance with light. Its 3 pins seat directly in f7 (VCC), f8 (GND), and f9 (AO).',w:1.2,d:1.6};parts.push(sensor)
box(sensor,0x166289,0,.36,-.44,1.14,.14,1.34,.04)
for(let i=-1;i<=1;i++){
  box(sensor,gold,i*colStep,.14,0,.055,.42,.055)
  box(sensor,black,i*colStep,.19,0,.18,.12,.18)
}
stamp(sensor,'VCC GND AO',0,.44,-.04,.84,.16)
const photo=group(sensor,0,0,-.46)
cyl(photo,metal,0,.67,-.14,.46,.44);cyl(photo,0xecb884,0,.9,-.14,.42,.04)
plane(photo,texture(192,192,c=>{for(let j=0;j<6;j++){let y=j*22+40,x=j===0||j===5?48:18;line(c,'#963f21',x,y,192-x,y,10);if(j<5)line(c,'#963f21',j%2?44:147,y,j%2?44:147,y+24,10)}}),0,.93,-.14,.82,.82,true)
// Loose resistive fork on a three-pin analog breakout, not the finished planter.
const forkBoard=group(sensor,0,.44,-.65)
box(forkBoard,black,-.19,.07,0,.31,.13,.5,.018)
for(let i=0;i<4;i++)for(const x of [-.39,.01])box(forkBoard,metal,x,.045,i*.12-.18,.105,.052,.055)
for(const z of [-.14,.16]){
 box(forkBoard,metal,.32,.03,z,.24,.066,.11)
 box(forkBoard,black,.32,.045,z,.14,.07,.11)
}
box(forkBoard,0x9e2321,0,.01,-.67,.91,.082,.49,.04)
stamp(forkBoard,'SOIL   +   −',0,.055,-.68,.79,.16)
for(const x of [-.264,.264]){
 box(forkBoard,0x9e2321,x,.01,-1.69,.29,.08,1.68,.035)
 for(const y of [-.032,.052]){
  box(forkBoard,gold,x,y,-1.68,.231,.009,1.56)
  for(let i=0;i<13;i++)box(forkBoard,0x932722,x,y+(y>0?.006:-.006),-1-i*.115,.14,.005,.021)
 }
 cyl(forkBoard,metal,x,.064,-.49,.086,.045)
}
const rSpan=(hole('c26').x-hole('c20').x)/2
function resistor(p,x,y,z,a,half=rSpan){let q=group(p,x,y,z,a);q.userData={name:'220 Ω resistor',desc:'Red, red and brown give 220 ohms (5% gold band). Its legs seat in c20 and c26, linking D9/D6 in col 26 to the LED Anode in col 20.',w:half*2+.16,d:.32};parts.push(q)
wire(q,metal,.025,[-half,-.28,0],[-half,-.04,0],[-half+.06,0,0],[half-.06,0,0],[half,-.04,0],[half,-.28,0])
cyl(q,0xd9af77,0,0,0,.135,.88).rotation.z=pi/2
;[0xb42b19,0xab2318,0x694326,gold].forEach((m,i)=>cyl(q,m,[-.31,-.16,.01,.3][i],0,0,.141,.072).rotation.z=pi/2);return q}
const c20=hole('c20'),c26=hole('c26')
const series=resistor(bread,(c20.x+c26.x)/2,c20.y+.22,c20.z,0,rSpan)
const parked=new T.Group()
const ledParts=[...led.children],ledInfo={...led.userData}
const servoRigGroup=group(parked,0,0,0)
// Bare servo with mounting ears and a drilled horn on the offset output spline.
const micro=group(servoRigGroup,.55,-ledPos.y,3.42)
box(micro,0x1745a3,0,.69,0,1.36,1.37,.72,.055)
for(const y of [.16,1.13,1.34])box(micro,0x0c307c,0,y,0,1.385,.048,.74,.012)
for(const x of [-.8,.8]){
 box(micro,0x285ad0,x,1.08,0,.3,.096,.68,.03)
 cyl(micro,black,x,1.131,0,.082,.008)
}
cyl(micro,0x2153bf,-.32,1.44,0,.35,.19)
cyl(micro,0x2153bf,.03,1.44,0,.195,.18)
box(micro,black,.33,1.38,0,.62,.029,.54)
stamp(micro,'SG90',.33,1.397,0,.55,.22)
const horn=group(micro,-.32,1.61,0)
cyl(horn,0xfffcea,0,0,0,.156,.194)
box(horn,0xfffcea,.39,.05,0,1.02,.092,.21,.04)
cyl(horn,metal,0,.115,0,.084,.048)
for(let i=0;i<5;i++)cyl(horn,0x343641,.255+.136*i,.097,0,.035,.009)
const rig={setAngle(deg){horn.rotation.y=deg*Math.PI/180}}
// Real 3-wire servo pigtail plugging directly into e18 (GND), e19 (VCC), and e26 (SIG).
const e18x=hole('e18').x-ledPos.x,e19x=0,e26x=hole('e26').x-ledPos.x
for(const [px,col] of [[e18x,0x582f20],[e19x,0xe63c24],[e26x,0xf6821a]]){
  box(servoRigGroup,black,px,.18,0,.18,.34,.18)
  box(servoRigGroup,gold,px,-.02,0,.05,.16,.05)
  const z=3.42+(px===0?0:px<0?-.092:.092)
  wire(servoRigGroup,col,.036,[px,.34,0],[px,.64,.38],[px*.6,.56,1.7],[-.54,.32,2.58],[-.56,.15,2.94],[-.48,micro.position.y+.31,z],[-.11,micro.position.y+.31,z])
}
const ranger=buildRanger(parked,{group,box,cyl,metal,gold,black,stamp,colStep})
const analogParts=sensor.children.filter(child=>child!==photo&&child!==forkBoard)
let stage=0
const motorMode=()=>project.actuator==='servo'
function changeDevices(soil){
  const servo=motorMode()
  for(const child of [...analogParts,photo,forkBoard,ranger])parked.add(child)
  if(servo)sensor.add(ranger)
  else sensor.add(...analogParts,soil?forkBoard:photo)
  for(const child of ledParts)(servo?parked:led).add(child)
  ;(servo?led:parked).add(servoRigGroup)
  if(servo)parked.add(series)
  Object.assign(led.userData,servo?{name:'SG90 micro servo',w:3.15,d:2.85,desc:'The three-wire servo plugs into e18 (GND), e19 (5V), and e26 (SIG). D5 sends 0° to park and 80° to turn the horn.'}:ledInfo)
  Object.assign(sensor.userData,{name:soil?'Soil probe · AO':project.sensor,desc:soil?'The two exposed electrodes measure conductivity. The breakout sends an analog signal from f9.':project.description,w:servo?1.85:soil?1.45:1.2})
  uno.userData.desc=servo?'D7 triggers the distance sensor. The echo returns on a digital input. D5 controls the lid servo.':'The controller reads the '+project.sensor.toLowerCase()+' on an analog pin and switches the LED with '+project.output+'.'
  sheet.visible=!soil&&!servo
  updateSeatRings()
}

S.updateMatrixWorld(true)
let sketch=project.sketch,lit=false,tested=false
let leads=inventory(project.kit)
let buildMode='irl',guideOn=false,peekKey=null,lastStep=null,guideTargets=null
const initialLinks=()=>buildMode==='irl'?leads.map(()=>null):leads.map(l=>l.length>2?l.slice(2,4):null)
const labelEnd=id=>isSocket(id)?id:'Loose'
const props=[]
function occupiedBy(p){
  const {x,z}=p.position
  const a=p.rotation.y
  if(p===uno)return [footprint(x,z,6.85,5.3,a),
    footprint(x-4.45,z-.76,2.6,1.24,.08),footprint(x-3.6,z+2,.88,1)]
  return [footprint(x,z,p.userData.w,p.userData.d,a)]
}
function obstacles(except){
  return props.concat(parts.filter(p=>p!==except&&p.parent===table).flatMap(occupiedBy))
}
function plugSpace(p){return footprint(p.x,p.z,.75,.75)}
const onMat=p=>Math.abs(p.x)<10.55&&Math.abs(p.z)<6.55&&!obstructed([plugSpace(p)],obstacles())
function blockedPlacement(part){
  const loose=links.flat().filter(p=>p&&!isSocket(p)).map(plugSpace)
  return obstructed(occupiedBy(part),obstacles(part).concat(loose))
}
let links=initialLinks(),floating=null,traced=null,routes=[]
const usb=group(table),origin=uno.position.clone(),cables=group(table)
function empty(bundle){
  for(const o of bundle.children)if(o.geometry!==cube)o.geometry.dispose()
  bundle.clear()
}
function drawLeads(){
  empty(cables)
  links.forEach((pair,index)=>{
    if(!pair)return
    const [,color,,,bend=.45,high=2.5]=leads[index]
    const ends=pair.map((id,end)=>floating?.index===index&&floating.end===end?floating.point:world(id))
    const [a,b]=ends.map((v,end)=>{
      const loose=v.y<.2
      const axis=loose?ends[1-end].clone().sub(v).setY(0).normalize():V(0,1,0)
      if(!axis.lengthSq())axis.x=1
      function piece(material,distance,width,length){
        const at=v.clone().addScaledVector(axis,distance)
        const item=box(cables,material,at.x,at.y,at.z,width,length,width)
        item.quaternion.setFromUnitVectors(V(0,1,0),axis)
        item.userData={index,end}
      }
      const offset=loose?-.29:0
      piece(black,offset+.29,.21,.58)
      piece(color,offset+.51,.22,.13)
      if(loose)piece(metal,-.48,.068,.4)
      return v.clone().addScaledVector(axis,offset+.56)
    })
    const flat=a.y<.2&&b.y<.2
    const h=flat ? .135:high
    const arc=flat ? .38:bend
    const {x:dx,z:dz}=routes[index]??{x:0,z:0}
    const cord=wire(cables,color,.066,a.toArray(),
      [a.x+.08+dx*.38,flat?h:h-.3,a.z+(arc+dz)*.38],
      [(a.x+b.x)*.5+dx,h,(a.z+b.z)*.5+arc+dz],
      [b.x-.08+dx*.38,flat?h:h-.41,b.z+(arc+dz)*.32],b.toArray())
    cord.userData={index,samples:cord.geometry.parameters.path.getSpacedPoints(36)}
  })
  R.shadowMap.needsUpdate=true
}
function redo(){
  drawLeads()
  empty(usb)
const dx=uno.position.x-origin.x,dz=uno.position.z-origin.z
wire(usb,0x23262b,.24,[-8.8+dx,1,-.65+dz],[-10+dx,1,-.5+dz],[-12+dx,.31,-1.62+dz],[-14,.16,-4],[-20,.1,-6])
box(usb,black,-9.6+dx,.94,-.62+dz,1.15,.72,.88,.13).rotation.y=.08
for(let i=0;i<4;i++)box(usb,black,-10.23-.12*i+dx,.91-i*.035,-.6+dz,.08,.57,.69,.025)
R.shadowMap.needsUpdate=true
}
redo()
function driver(x,z,a){
let q=part('Precision driver','A small crosshead screwdriver for opening the enclosure. Match the tip to the screw head to avoid stripping it.',x,z,a,1.16,7.7)
function seg(m,z,r,h,t=r){let v=cyl(q,m,0,.54,z,r,h,t);v.rotation.x=pi/2}
seg(black,-1.7,.56,2.95,.49);seg(0xd98924,-3.38,.51,.43,.54);seg(0xe6a334,-.1,.515,.27,.48);seg(iron,.26,.38,.48,.22);seg(metal,2,.114,3.3);seg(iron,3.68,.12,.32,.048)
for(let i=0;i<14;i++){let a=i*pi/7;box(q,0x3a3530,.51*Math.sin(a),.54+.51*Math.cos(a),-1.64,.07,.077,2.54,.03).rotation.z=-a}
for(let j=0;j<4;j++)seg(iron,-2.97+j*.16,.56,.06)}
driver(8.45,-1.7,.31)
for(let i=0;i<3;i++){let q=resistor(table,-6.9+i*.86,.21,4.18+i*.49,.23+i*.07);shadow(q,0,-.205,0,2.8,.51)}
for(let [x,z] of [[5,-4.37],[5.66,-4],[4.8,-3.7],[-9.41,3.58]]){props.push(footprint(x,z,.48,.48));let g=group(table,x,0,z,rand()*4);cyl(g,iron,0,.145,0,.234,.24);cyl(g,metal,0,.29,0,.23,.066,.18);for(let i=0;i<2;i++)box(g,black,0,.331,0,.3,.01,.056).rotation.y=i*pi/2;shadow(g,0,0,0,.9,.82)}
let pencil=group(table,-3.7,0,-5.04,.12)
for(let [m,x,r,len,r2] of [[0xe09b20,0,.147,7],[0xd7a875,3.85,.15,.7,.03],[black,4.24,.048,.19,.003],[metal,-3.68,.155,.49],[0xab5150,-4.06,.147,.32]])cyl(pencil,m,x,.151,0,r,len,r2).rotation.z=-pi/2
shadow(pencil,0,.01,0,11,.53)
let spool=group(table,-10.4,0,-5.6);for(let h of [.2,1.72])cyl(spool,black,0,h,0,1.44,.26)
for(let i=0;i<15;i++)cyl(spool,mat(0xb36233,.76,.27),0,.34+i*.09,0,1.23+rand()*.05,.093)
cyl(spool,0xe7d3a9,0,1.86,0,1.21,.02);cyl(spool,black,0,1.88,0,.49,.04)
stamp(spool,'COPPER   0.5',0,1.89,.8,1.55,.21)
for(let j=0;j<2;j++){let book=group(table,12.6,-.12+j*.43,1,-.17+j*.1);box(book,0x513229,0,.2,0,4.1,.42,6.6,.08);box(book,0xc2a572,0,.21,0,4.18,.31,6.47)}
props.push(footprint(-3.7,-5.04,8.7,.32,.12),footprint(-10.4,-5.6,2.88,2.88),
  footprint(12.6,1,4.18,6.6,-.17),footprint(12.6,1,4.18,6.6,-.07))
const darkwood=mat(0x523521);darkwood.map=wood
box(table,darkwood,0,2,-14,50,5,8)
for(let i=-4;i<5;i++){
let x=i*4.85
for(let j=0;j<3;j++){
let y=j*1.51+.66
box(table,0x623f29,x,y,-9.54,4.8,1.5,2.5,.05)
box(table,0x452818,x,y,-8.26,4.72,1.43,.1,.04)
box(table,0x7e4d2c,x,y,-8.16,4.54,1.28,.15,.07)
box(table,brass,x,y,-8.03,1.83,.75,.14,.05)
box(table,0xdbc496,x,y+.11,-7.945,1.57,.38,.04)
box(table,iron,x,y-.23,-7.82,1.41,.16,.45,.045)
for(let f of [-1,1])box(table,brass,x+.67*f,y-.16,-7.85,.12,.19,.42)
}}
let sheet=group(table,-12.8,.016,5.4,-.12)
let blueprint=texture(800,533,(c,w,h)=>{
 c.fillStyle='#e8d8b2';c.fillRect(0,0,w,h)
 for(let i=0;i<40;i++){line(c,'#51747833',0,i*20,w,i*20);line(c,'#51747833',i*20,0,i*20,h)}
 print(c,'LIGHT SENSOR     /     01',280,73,31,'#243848')
 c.strokeStyle='#284459';c.lineWidth=4;c.strokeRect(75,152,203,215);c.strokeRect(491,171,213,185)
 print(c,'UNO R3',176,248,29,'#284459');print(c,'LDR',596,232,28,'#284459')
 for(let j=0;j<3;j++){let y=274+j*27;line(c,['#b74e36','#284459','#ab7625'][j],279,y,492,y,5);print(c,['5V','GND','A0 / A1'][j],202,y+6,19,'#284459');print(c,['VCC','GND','AO'][j],535,y+6,19,'#284459')}
 print(c,'analogRead(  )',223,456,28,'#284459')
 noise(c,w,h,15)
},texScale)
plane(sheet,blueprint,0,.006,0,7.2,4.8)
let lamp=new T.PointLight(0xffda98,95,20,2);lamp.position.set(4.6,8,-2);S.add(lamp)
let cast=new T.DirectionalLight(0xffe2ae,1.95);cast.position.set(6,10,-7);cast.castShadow=true
const shadowRes=lowSpec?1024:1536
Object.assign(cast.shadow.camera,{left:-13,right:13,bottom:-13,top:13,near:.2,far:35});cast.shadow.camera.updateProjectionMatrix();cast.shadow.mapSize.set(shadowRes,shadowRes);cast.shadow.bias=-.00022;cast.shadow.normalBias=.008;S.add(cast)

let focus=null,copy=null,yaw=0,pitch=1.02,zoom=1,cx=0,cz=0,drag=null,timer
function render(){
if(assembly.active)return assembly.draw()
if(completion.active)return completion.draw()
if(shelf.active)return shelf.draw()
let aspect=innerWidth/innerHeight;cam.aspect=aspect
let center=V(cx+(aspect>1.22?.95:0),0,cz),dist=Math.max(23.3/aspect,14.25)/.65/zoom
if(focus){center=V(0,0,0);dist=14;cam.position.set(0,7,12);copy.rotation.order='YXZ';copy.rotation.y=yaw;copy.rotation.x=pitch-.42;cam.zoom=zoom;cam.setViewOffset(innerWidth,innerHeight,innerWidth>.95*innerHeight?innerWidth*.095:0,innerWidth<680?innerHeight*.1:0,innerWidth,innerHeight)}
else{cam.clearViewOffset();cam.zoom=1;cam.position.copy(center).add(V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(dist))}
cam.lookAt(center);cam.updateProjectionMatrix();if(focus)R.shadowMap.needsUpdate=true;R.render(S,cam);updateMarkers();updateGuideMarkers()}
function resize(){R.setPixelRatio(Math.min(devicePixelRatio,lowSpec?1.35:1.5));R.setSize(innerWidth,innerHeight,false);render()}
function note(s){clearTimeout(timer);$('msg').textContent=s;$('msg').hidden=false;timer=setTimeout(()=>$('msg').hidden=true,3200)}
const audio=createSound(browserStorage()),sound=f=>audio.play(f)
$('mute').onclick=()=>{audio.toggle();note(audio.muted?'Sound muted':'Sound on')}
audio.subscribe(muted=>{
  const b=$('mute')
  b.classList.toggle('muted',muted)
  b.setAttribute('aria-pressed',String(muted))
  b.setAttribute('aria-label',muted?'Unmute sound':'Mute sound')
  b.querySelector('.wave').style.display=muted?'none':''
})
$('light').value=project.initial
$('pin').replaceChildren(...project.inputs.map(pin=>new Option(pin,pin)))
document.querySelectorAll('.output').forEach(el=>el.textContent=project.output.slice(1))
let folded=false
function showNotebook(){
  const compact=folded&&!focus
  $('notebook').hidden=compact
  $('unfold').hidden=!compact
  $('fold').hidden=!!focus
}
function foldNotebook(value,keyboard=false){
  folded=value
  showNotebook()
  if(keyboard)$(value?'unfold':'fold').focus({preventScroll:true})
}
$('fold').onclick=e=>foldNotebook(true,e.detail===0)
$('unfold').onclick=e=>foldNotebook(false,e.detail===0)
function clearNotebook(e){
  if(folded||focus)return
  const r=$('notebook').getBoundingClientRect()
  if(e.clientX>=r.left-32&&e.clientY>=r.top-32)foldNotebook(true)
}
const emptyBuild=()=>createBuildState()
let fitted=emptyBuild(),built=false,readings=[],shown=false,benchSnap=null,suppressReward=false,freshCertify=false
// Live sensor physics: the reading lags, jitters and is sampled by loop() like real hardware.
const live={channel:null,spec:signalSpec(project),ctx:{ok:false,short:false,outputOpen:false,moving:false},cmd:false,lit:false,settled:true,log:[],boot:performance.now(),printed:0,last:performance.now(),txTimer:0,uploadTimer:0}
function setBoardLed(matLed,on,colorHex=0xffaa1d){
  if(!matLed)return
  matLed.emissive.setHex(on?colorHex:0x000000)
  matLed.emissiveIntensity=on?1.6:0
}
function pulseTx(){
  if(reducedMotion.matches||live.ctx.short||shelf.active||assembly.active||completion.active||focus)return
  clearTimeout(live.txTimer)
  setBoardLed(boardLeds.tx,true,0xffaa1d)
  render()
  live.txTimer=setTimeout(()=>{
    setBoardLed(boardLeds.tx,false)
    if(!shelf.active&&!assembly.active&&!completion.active)render()
  },75)
}
function flashUpload(){
  if(reducedMotion.matches||live.ctx.short)return
  clearTimeout(live.uploadTimer)
  const steps=[[1,0,0],[0,1,0],[1,1,0],[0,1,1],[0,0,1],[0,0,0]]
  let i=0
  const tick=()=>{
    const [rx,tx,l]=steps[i++]
    setBoardLed(boardLeds.rx,!!rx,0xffaa1d)
    setBoardLed(boardLeds.tx,!!tx,0xffaa1d)
    setBoardLed(boardLeds.l,!!l,0xffb326)
    if(!shelf.active&&!assembly.active&&!completion.active)render()
    if(i<steps.length)live.uploadTimer=setTimeout(tick,60)
  }
  tick()
}
function resetLive(){
  live.spec=signalSpec(project)
  live.channel=createChannel(live.spec,{seed:project.projectId.length*97+13,min:live.spec.min??0,max:live.spec.max??1023,instant:reducedMotion.matches})
  live.log=[];live.boot=performance.now();live.printed=0
  paintSerial()
}
function commanded(reading){return reading!==null&&!!previewWrite(sketch,reading,project.output)[project.output]}
function serialText(reading){
  if(live.ctx.short)return 'FAULT: USB fuse tripped'
  const pin=sketch.pin,out=project.output
  if(reading===null)return `${pin}=--     ${out}=LOW`
  if(motorMode())return `${pin}=${String(reading).padStart(3)}cm  ${out}=${live.cmd?'80°':' 0°'}`
  return `${pin}=${String(reading).padStart(4)}   ${out}=${live.cmd?'HIGH':'LOW'}`
}
function printSerial(text,blink=true){
  live.log=pushSerial(live.log,serialLine(performance.now()-live.boot,text),4)
  paintSerial()
  if(blink)pulseTx()
}
function paintSerial(){const el=$('serialLog');if(el)el.textContent=live.log.join('\n')}
function updateElec(reading){
  const elIn=$('inElec'),elOut=$('outElec')
  if(!elIn||!elOut)return
  const {inputSub,outputSub}=electricalTelemetry({
    reading,servo:motorMode(),connected:live.ctx.ok,lit:live.lit,moving:live.ctx.moving,outputOpen:live.ctx.outputOpen,shorted:live.ctx.short
  })
  elIn.textContent=inputSub
  elOut.textContent=outputSub
}
const invitation=createInvitation(()=>rewardPhase({
  tested,shown,built,busy:focus||drag||shelf.active||assembly.active||completion.active||
    ['edit','help','blueprint','wires'].some(id=>!$(id).hidden)
}),celebrate)
function celebrate(isFresh=false){
  if(shelf.active||assembly.active||completion.active||!tested||focus||drag)return
  invitation.cancel()
  shown=true
  motor.stop()
  closeWires();markWire(null);selectPart(null)
  $('blueprint').hidden=true;$('guideMarkers').hidden=true
  $('edit').hidden=$('help').hidden=$('msg').hidden=$('tip').hidden=true
  if(!built)return assembly.open(project,sketch,fitted)
  const awards=shelf.earned
  const newlyCertified=isFresh||freshCertify
  freshCertify=false
  completion.open(project,sketch,readings[0]!=null&&readings[1]!=null?readings:null,awards.filter(Boolean).length,awards.length,newlyCertified)
}
function getUnseated(){
  const list=[]
  if(sensor.parent!==bread&&sensor.parent!==parked)list.push({key:'sensor',name:sensor.userData.name,part:sensor,pins:motorMode()?'VCC (f7), GND (f8), ECHO (f9), TRIG (f10)':'VCC (f7), GND (f8), AO (f9)'})
  if(!motorMode()&&series.parent!==bread&&series.parent!==parked)list.push({key:'series',name:'220Ω resistor',part:series,pins:'c20 → c26 (links D9/D6 to LED Anode)'})
  if(led.parent!==bread&&led.parent!==parked)list.push({key:'led',name:led.userData.name,part:led,pins:motorMode()?'GND (e18), VCC (e19), SIG (e26)':'Cathode (−) e18, Anode (+) e20'})
  return list
}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
function snapRipple(pt){
  if(reducedMotion.matches||!pt)return
  const v=pt.clone().project(cam)
  if(v.z<-1||v.z>1)return
  const el=$('benchSnap')
  el.style.left=((v.x+1)*innerWidth/2)+'px'
  el.style.top=((1-v.y)*innerHeight/2)+'px'
  el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop')
}
function seatPart(p){
  if(!seats.has(p)||p.parent===bread||p.parent===parked)return
  const before=Object.assign(pose(p),{tested,stage})
  recordMove(moves,before,sketch)
  restore(seats.get(p).place)
  audio.fx.seat()
  snapRipple(bread.localToWorld(seats.get(p).place.position.clone()).add(V(0,.35,0)))
  selectPart(null);syncLayout(p,'seat')
  note(p.userData.name+' seated on breadboard')
}
function updateGuideMarkers(){
  const box=$('guideMarkers')
  if(!guideOn||!guideTargets||focus||shelf.active||assembly.active||completion.active){box.hidden=true;return}
  box.hidden=false
  for(let i=0;i<2;i++){
    const el=$('gMark'+i),entry=guideTargets[i]
    if(!entry){el.hidden=true;continue}
    const [pt,label]=entry
    const v=pt.clone().project(cam)
    const visible=v.z>=-1&&v.z<=1
    el.hidden=!visible
    if(!visible)continue
    const x=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2
    el.style.left=T.MathUtils.clamp(x,46,innerWidth-46)+'px'
    el.style.top=T.MathUtils.clamp(y,46,innerHeight-46)+'px'
    el.firstChild.textContent=label
  }
}
function renderBlueprint(step){
  const {schematic,wires}=step
  const eyebrow=$('bpEyebrow')
  if(eyebrow)eyebrow.textContent=`JOB ${project.number} · WIRING BLUEPRINT`
  $('bpTitle').textContent=schematic.title
  $('bpSub').textContent=schematic.subtitle
  $('bpDiagram').innerHTML=renderSchematicSvg(schematic,wires)
  const unseatedList=getUnseated()
  const unseatedKeys=new Set(unseatedList.map(u=>u.key))
  const partsDone=schematic.parts.length-unseatedList.length
  const wiresDone=wires.filter(w=>w.connected).length
  const allReady=partsDone===schematic.parts.length&&wiresDone===wires.length&&step.type!=='short'
  const pill=$('bpProgress')
  if(pill){
    pill.textContent=allReady?'✓ Wiring complete':`${partsDone}/${schematic.parts.length} parts · ${wiresDone}/${wires.length} wires`
    pill.classList.toggle('complete',allReady)
  }
  if($('bpPartsCount'))$('bpPartsCount').textContent=`${partsDone}/${schematic.parts.length}`
  if($('bpWiresCount'))$('bpWiresCount').textContent=`${wiresDone}/${wires.length}`
  const nextPartKey=step.type==='seat'?step.partKey:null
  const nextWireId=step.type==='wire'?step.wire?.id:null

  $('bpParts').replaceChildren(...schematic.parts.map(p=>{
    const ok=!unseatedKeys.has(p.key)
    const isNext=!ok&&p.key===nextPartKey
    const row=document.createElement(ok?'div':'button')
    if(!ok)row.type='button'
    row.className='bpRow'+(ok?' ok':isNext?' next':'')
    const info=document.createElement('div');info.className='bpRowMain'
    const b=document.createElement('b');b.textContent=p.name
    const sm=document.createElement('small');sm.textContent=p.pins
    info.append(b,sm)
    const st=document.createElement('span');st.className='bpStatus';st.textContent=ok?'✓ Seated':isNext?'NEXT':'Peek'
    row.append(info,st)
    if(!ok){
      row.title='Highlight target holes on bench'
      row.onclick=()=>{
        const entry=unseatedList.find(u=>u.key===p.key)
        $('blueprint').hidden=true
        if(entry){
          guideOn=true;peekKey='seat:'+p.key
          const toPt=bread.localToWorld(seats.get(entry.part).place.position.clone()).add(V(0,.35,0))
          guideTargets=[[toPt,entry.name]]
          $('guideBtn').classList.add('on');$('guideBtn').setAttribute('aria-pressed','true')
          updateGuideMarkers();note('Seat '+entry.name+' on the highlighted holes')
        }
      }
    }
    return row
  }))

  $('bpWires').replaceChildren(...wires.map(w=>{
    const ok=w.connected
    const isNext=!ok&&w.id===nextWireId
    const row=document.createElement(ok?'div':'button')
    if(!ok)row.type='button'
    row.className='bpRow'+(ok?' ok':isNext?' next':'')
    const sw=document.createElement('span');sw.className='bpSwatch';sw.style.background=w.hex
    const info=document.createElement('div');info.className='bpRowMain'
    const titleLine=document.createElement('div');titleLine.className='bpRowTitle'
    const b=document.createElement('b');b.textContent=w.color
    const pair=document.createElement('span');pair.className='bpPinPair';pair.textContent=`${w.from} → ${w.to}`
    titleLine.append(b,pair)
    const sm=document.createElement('small');sm.textContent=w.purpose
    info.append(titleLine,sm)
    const st=document.createElement('span');st.className='bpStatus';st.textContent=ok?'✓ Connected':isNext?'NEXT':'Peek'
    row.append(sw,info,st)
    if(!ok){
      row.title=`Highlight ${w.from} and ${w.to} on bench`
      row.onclick=()=>{
        $('blueprint').hidden=true
        guideOn=true;peekKey='wire:'+w.id
        guideTargets=[[world(w.from),w.from],[world(w.to),w.to]]
        $('guideBtn').classList.add('on');$('guideBtn').setAttribute('aria-pressed','true')
        updateGuideMarkers();note(`Connect ${w.color}: ${w.from} → ${w.to}`)
      }
    }
    return row
  }))

  const noteEl=$('bpNote')
  noteEl.classList.toggle('warn',step.type==='short')
  noteEl.textContent=step.type==='short'?'⚠ '+step.title+' — '+step.detail:'Engineering Note: '+schematic.irlNote
}
function stepKey(step){
  return step.type==='short'?'short':step.type==='seat'?'seat:'+step.partKey:step.type==='wire'?'wire:'+step.wire.id:step.type
}
function updateWorkflowNav(step){
  const flowEl=$('flowSteps'),nextBtn=$('nextToolBtn')
  if(!flowEl||!nextBtn)return
  const isIrl=buildMode==='irl'
  const stages=isIrl
    ?[{id:'seat',label:'Parts'},{id:'wire',label:'Wire'},{id:'sketch',label:'Code'},{id:'test',label:'Test'},{id:'assemble',label:'Build'}]
    :[{id:'wire',label:'Wire'},{id:'sketch',label:'Code'},{id:'test',label:'Test'},{id:'assemble',label:'Build'}]
  const activeKey=step.type==='short'||step.type==='seat'?(isIrl?'seat':'wire'):step.type==='done'?'done':step.type
  const activeIdx=activeKey==='done'?stages.length:Math.max(0,stages.findIndex(s=>s.id===activeKey))
  flowEl.replaceChildren(...stages.map((st,idx)=>{
    const chip=document.createElement('button')
    chip.type='button'
    const done=idx<activeIdx
    const current=idx===activeIdx
    chip.className='flowChip'+(done?' done':current?' current':'')
    chip.textContent=(done?'✓ ':'')+st.label
    chip.onclick=()=>{
      if(st.id==='seat'||st.id==='wire')$('blueprintBtn').click()
      else if(st.id==='sketch')edit()
      else if(st.id==='test'){
        const el=$('tester');el.classList.remove('pulse');void el.offsetWidth;el.classList.add('pulse')
        $('light').focus({preventScroll:true})
      }else if(st.id==='assemble'&&tested)celebrate()
    }
    return chip
  }))
  // Highlight the relevant header tool subtly so the player always sees where to go next.
  $('blueprintBtn').classList.toggle('nextCue',!tested&&(step.type==='seat'||step.type==='wire'))
  $('code').classList.toggle('nextCue',!tested&&step.type==='sketch')
  $('guideBtn').classList.toggle('nextCue',!tested&&step.type==='short')
  if(tested){
    nextBtn.hidden=true
  }else if(step.type==='short'){
    nextBtn.hidden=false;nextBtn.textContent='Locate shorted wire →'
    nextBtn.onclick=()=>togglePeek(true)
  }else if(step.type==='seat'){
    nextBtn.hidden=false;nextBtn.textContent='Show target holes →'
    nextBtn.onclick=()=>togglePeek(true)
  }else if(step.type==='wire'){
    nextBtn.hidden=false;nextBtn.textContent=guideOn?'Open Wiring Blueprint →':'Peek next wire pins →'
    nextBtn.onclick=()=>guideOn?$('blueprintBtn').click():togglePeek(true)
  }else if(step.type==='sketch'){
    nextBtn.hidden=false;nextBtn.textContent='Open '+project.file+' →'
    nextBtn.onclick=()=>edit()
  }else if(step.type==='test'){
    nextBtn.hidden=false;nextBtn.textContent='Test with slider above ↑'
    nextBtn.onclick=()=>{
      const el=$('tester');el.classList.remove('pulse');void el.offsetWidth;el.classList.add('pulse')
      $('light').focus({preventScroll:true})
    }
  }else nextBtn.hidden=true
}
function updateGuide(step){
  lastStep=step
  const key=stepKey(step)
  if(guideOn&&peekKey&&peekKey!==key){guideOn=false;peekKey=null}
  guideTargets=null
  $('guideBtn').classList.toggle('on',guideOn)
  $('guideBtn').setAttribute('aria-pressed',String(guideOn))
  if(!$('blueprint').hidden)renderBlueprint(step)
  if(!guideOn||focus||shelf.active||assembly.active||completion.active)return
  if(step.type==='short'){
    const badIdx=step.shortFault?.offendingIndices?.[0]
    const pair=badIdx!=null?links[badIdx]:null
    if(pair&&pair.every(isSocket)){
      guideTargets=[[world(pair[0]),'Remove '+pair[0]],[world(pair[1]),'Remove '+pair[1]]]
    }
  }else if(step.type==='seat'){
    const entry=getUnseated().find(u=>u.key===step.partKey)
    if(entry){
      const toPt=bread.localToWorld(seats.get(entry.part).place.position.clone()).add(V(0,.35,0))
      guideTargets=[[toPt,entry.name]]
    }
  }else if(step.type==='wire'){
    guideTargets=[[world(step.wire.from),step.wire.from],[world(step.wire.to),step.wire.to]]
  }else{
    guideOn=false;peekKey=null
    $('guideBtn').classList.remove('on');$('guideBtn').setAttribute('aria-pressed','false')
  }
}
function state(playedFx=null){
showNotebook()

const environment=Number($('light').value),soil=project.axis==='Soil'
const servo=motorMode(),bright=soil||servo ? .83:environment/100
const circuit=trace(links,project.kit.contacts,sketch.pin,project.output)
const result=evaluate(project,{wire:circuit.sensor?sketch.pin:null,sketch,environment,tested})
const {wired,rule}=result
const sensorMissing=sensor.parent!==bread&&sensor.parent!==parked
const outputMissing=(led.parent!==bread&&led.parent!==parked)||(!servo&&series.parent!==bread&&series.parent!==parked)
const missing=mounted.find(o=>o.parent!==bread&&o.parent!==parked)
const isShortCircuit=circuit.faultCode==='SUPPLY_SHORT'
// Real Arduino ON LED dims out when a 5V<->GND short trips the USB polyfuse.
setBoardLed(boardLeds.on,!isShortCircuit,0x88ff26)
// The board acts on what the sensor actually reports right now, not on the slider position.
if(!live.channel)resetLive()
live.channel.setTarget(!isShortCircuit&&wired&&!sensorMissing?result.reading:null)
const n=live.channel.value
live.cmd=commanded(n)
lit=!outputMissing&&circuit.lamp&&wired&&!sensorMissing&&live.cmd
live.lit=lit
live.settled=live.channel.settled
const connected=!missing&&wired&&circuit.lamp
live.ctx={ok:connected,short:isShortCircuit,outputOpen:outputMissing||!circuit.lamp,moving:servo&&connected&&Math.abs(motor.angle-(lit?80:0))>1}
if(servo){
  motor.drive(connected,lit)
  stage=cycle(stage,connected,rule,environment,motor.angle)
  tested=stage===2
}else tested=!missing&&circuit.lamp&&result.complete&&(tested||lit)
if(connected&&rule&&!drag&&live.channel.settled){
  if(servo){
    if(stage===1&&environment<=10&&motor.angle===80)readings[0]=n
    if(tested&&environment>=50&&motor.angle===0)readings[1]=n
  }else if(soil){
    if(environment<=200)readings[0]=Math.min(readings[0]??n,n)
    if(environment>=300)readings[1]=Math.max(readings[1]??n,n)
  }else{
    if(!lit&&environment>=60)readings[0]=Math.min(readings[0]??n,n)
    if(lit&&environment<20)readings[1]=Math.max(readings[1]??n,n)
  }
}
invitation.update()
shelf.update(built,bright<.3,soil&&environment<300)
const value=wired&&!sensorMissing&&n!==null?n+(servo?' cm':''):'No signal'
const device=servo?'Servo '+(connected?Math.round(motor.angle)+'°':'idle'):'LED '+(outputMissing||!circuit.lamp?'open':lit?'on':'off')
$('inLabel').textContent=sketch.pin+' / INPUT'
$('outLabel').textContent=project.output+' / DEVICE'
$('soilText').textContent=value
$('liveDevice').textContent=device
updateElec(n)
const hasFault=sensorMissing||outputMissing||!wired||!circuit.lamp
const isActive=servo?(connected&&motor.angle>10):lit
$('soilRead').classList.toggle('active',isActive)
$('soilRead').classList.toggle('fault',hasFault)
$('light').setAttribute('aria-valuetext',servo?environment+' centimetres':soil?String(environment):environment+'%')
sun.intensity=.22+bright*2.25;sky.intensity=.62+bright*.77;S.environmentIntensity=.095+bright*.105;cast.intensity=.2+bright*1.93;lamp.intensity=7+bright*61;rim.intensity=.35;sun.intensity=.02;sky.intensity=.25+bright*.16

glow.intensity=!servo&&lit?4:0;halo.visible=!servo&&lit;amber.emissive.set(lit?0xffe777:0x300700)
$('read').textContent='Serial   '+sketch.pin+'   '+value+'   '+device
const checks=servo?[connected,stage>=1,tested]:[!missing&&wired&&(!soil||circuit.lamp),!missing&&wired&&rule&&(!soil||circuit.lamp),tested]
document.querySelectorAll('.step').forEach((el,i)=>el.classList.toggle('done',checks[i]))
$('progress').textContent=document.querySelectorAll('.step.done').length+'/'+document.querySelectorAll('.step').length
const step=nextBuildStep({project,unseated:getUnseated(),links,sketch,rulePass:rule,tested,built,stage})
const isShort=step.type==='short'
$('tester').classList.toggle('paused',isShort)
renderHold(isShort)
const objective=benchObjective({tasks:project.tasks,checks,short:isShort,loose:!!missing,
  outputOpen:!circuit.lamp&&wired,tested,built})
$('phase').textContent=objective.phase
$('objective').textContent=objective.title
if(isShort){
  $('soilText').textContent='⚠ SHORT ('+step.shortFault.rails.join(' ↔ ')+') · Power paused'
  $('soilRead').classList.add('fault')
  $('soilRead').classList.remove('active')
}
const sample=presets.findIndex(p=>p.setting===environment)
const unit=servo?' cm':soil?'':'%'
$('testAxis').textContent=project.axis+' · '+environment+unit
$('targetState').textContent=sample<0?'Free test':'Goal: '+(servo?(presets[sample].expected?'open':'closed'):(presets[sample].expected?'LED on':'LED off'))
Array.from($('presets').children).forEach((button,i)=>button.setAttribute('aria-pressed',String(i===sample)))
const showIrlMeta=isShort||(buildMode==='irl'&&(step.seatedCount<step.schematic.parts.length||step.connectedCount<step.wires.length))
$('irlMeta').hidden=!showIrlMeta||!!focus
if(showIrlMeta)$('irlMeta').textContent=isShort?`⚠ ${step.title}`:`Parts ${step.seatedCount}/${step.schematic.parts.length}  ·  Wires ${step.connectedCount}/${step.wires.length}`
if(!focus){
  const irlIdle=getUnseated().length?'Place the parts from the mat onto the breadboard. Open Blueprint anytime for the schematic.':null
  const irlHint=isShort?`${step.title}. ${step.detail}`:
    (showHint===2&&!tested?step.title:
    (showHint===0&&irlIdle?irlIdle:repairHint({project,missing,circuit,rule,level:showHint,stage})))
  $('hint').textContent=tested?(built?project.success:'Circuit tested. Fit the parts together to finish your '+project.title+'.'):irlHint
  $('action').textContent=tested?(built?'View repair notes':'Assemble product'):['Show hint','More help','Hide hint'][showHint]
  updateWorkflowNav(step)
}
updateGuide(step)
if(!drag&&!shelf.active&&!assembly.active&&!completion.active){
  const pwrOk=!isShort&&step.wires.some(w=>w.id==='pwr'&&w.connected)&&step.wires.some(w=>w.id==='gnd'&&w.connected)
  const nextSnap=createBenchSnapshot({
    shorted:isShort,
    rails:step.shortFault?.rails,
    seatedCount:step.seatedCount,
    supplyConnected:pwrOk,
    sensorAlive:!isShort&&wired&&sensor.parent===bread,
    rulePass:rule,
    sketchKey:`${sketch.pin}:${sketch.op}:${sketch.limit}`
  })
  const ev=diffBenchFeedback(benchSnap,nextSnap,{suppressRewards:suppressReward})
  benchSnap=nextSnap
  suppressReward=false
  if(ev){
    playFeedback(audio,ev,playedFx)
    if(ev.kind!=='partSeated')note(ev.message)
  }
}
persistProgress()
render()}
function home(){yaw=0;pitch=1.02;zoom=1;cx=cz=0;render()}
let savedCamera
function inspect(p){
markWire(null)
closeWires()
$('undo').disabled=!!p||!moves.length
if(p)savedCamera={yaw,pitch,zoom,cx,cz}
selectPart(null)

$('msg').hidden=true;if(copy)S.remove(copy);focus=p;table.visible=!p;copy=null;$('tip').hidden=true;$('jobNote').hidden=!!p;if(p&&$('nextToolBtn'))$('nextToolBtn').hidden=true;document.body.classList.toggle('inspecting',!!p);$('tag').textContent=p?'Part inspection':'Workbench   /   '+project.number;$('subject').textContent=p?p.userData.name:project.title
if(p){$('edit').hidden=true;copy=group(S);let a=p.clone();copy.add(a);a.position.set(0,0,0);a.children.filter(o=>o.material?.map===ao).forEach(o=>a.remove(o));a.rotation.set(0,0,0);let b=new T.Box3().setFromObject(a);a.position.sub(b.getCenter(V()));copy.scale.setScalar(Math.min(6.1,innerWidth/innerHeight*9)/Math.max(...b.getSize(V()).toArray()));$('hint').textContent=p.userData.desc;$('action').textContent='Return to bench'}
R.shadowMap.needsUpdate=true
if(!p&&savedCamera){
  ;({yaw,pitch,zoom,cx,cz}=savedCamera)
  savedCamera=null
}else if(p){yaw=0;pitch=1.02;zoom=1}
state()}
function draft(){
  const limit=$('limit').valueAsNumber
  return {pin:$('pin').value,op:$('op').value,limit}
}
function preview(){
  const next=draft(), rows=$('examples')
  rows.replaceChildren()
  const status=draftState(sketch,next)
  $('apply').disabled=status==='invalid'
  $('draftBadge').hidden=status!=='changed'
  if(status==='invalid'){rows.textContent='Enter a whole number from 0 to 1023.';return}
  for(const row of checkExamples(project,next)){
    const line=document.createElement('div')
    line.className=row.pass?'pass':'miss'
    for(const value of [row.label,row.reading,exampleText(project,row.actual),exampleText(project,row.expected),row.pass?'✓':'×']){
      const cell=document.createElement('span')
      cell.textContent=value
      line.append(cell)
    }
    rows.append(line)
  }
}
$('edit').oninput=preview
function edit(){
  markWire(null)
  closeWires()
  selectPart(null)
  if(focus)inspect(null)
  $('edit').hidden=!$('edit').hidden
  $('pin').value=sketch.pin
  $('op').value=sketch.op
  $('limit').value=sketch.limit
  preview()
  state()
}
$('apply').onclick=()=>{
  const next=draft()
  if(draftState(sketch,next)==='invalid')return
  sketch=next
  readings=[];showHint=0
  stage=0;tested=false;shown=false
  $('edit').hidden=true
  // Uploading resets the board: millis() restarts and loop() begins again.
  live.boot=performance.now();live.printed=0
  printSerial(`Boot · ${project.file??'Sketch.ino'}`,false)
  flashUpload()
  audio.fx.upload();state('upload');note('Sketch uploaded · board restarted')
}
$('code').onclick=edit
$('cancel').onclick=()=> $('edit').hidden=true
$('reset').onclick=()=>{
  clearHold()
  built=false;fitted=emptyBuild();shown=false;readings=[];stage=0;benchSnap=null;suppressReward=false;freshCertify=false;motor.reset();links=initialLinks();routes=[];floating=null;traced=null;closeWires();resetLayout();savedCamera=null;home()
  sketch=project.sketch
  tested=false
  $('light').value=project.initial
  if(sessions.active)progressSync.resetAttempt(project.projectId,project.version)
  redo();$('edit').hidden=true;inspect(null);note('Workbench reset')
}
$('action').onclick=()=>{
  if(focus)return inspect(null)
  if(tested)return celebrate()
  showHint=(showHint+1)%3
  state()
}
$('info').onclick=()=>$('help').hidden=!$('help').hidden;$('back').onclick=()=>$('help').hidden=true
let heldReading=null
function renderHold(paused=$('tester').classList.contains('paused')){
  const view=testerState(heldReading,paused)
  $('hold').setAttribute('aria-pressed',String(heldReading!==null))
  $('hold').textContent=view.label
  $('hold').disabled=view.disabled
  $('memoryValue').textContent=view.text
}
function clearHold(){heldReading=null;renderHold()}
$('hold').onclick=()=>{
  sound(530)
  heldReading=heldReading===null
    ?`Held ${$('testAxis').textContent} · ${sketch.pin}: ${$('soilText').textContent} · ${$('liveDevice').textContent}`
    :null
  renderHold()
}
$('light').oninput=()=>state()
// loop(): sample the sensor every tick, print on the sketch's own cadence, and only rebuild the
// scene when the board's output actually changes.
function liveTick(){
  const now=performance.now(),dt=Math.min(400,now-live.last)
  live.last=now
  if(!live.channel||shelf.active||assembly.active||completion.active||focus||document.hidden)return
  const n=live.channel.sample(dt)
  const cmd=commanded(n),lightNow=live.ctx.ok&&cmd
  const settledNow=live.channel.settled,justSettled=settledNow&&!live.settled
  live.settled=settledNow
  if(lightNow!==live.lit||cmd!==live.cmd||justSettled){live.cmd=cmd;state();return}
  if(!live.ctx.short){
    const servo=motorMode(),value=n===null?'No signal':n+(servo?' cm':'')
    $('soilText').textContent=value
    updateElec(n)
    $('read').textContent='Serial   '+sketch.pin+'   '+value+'   '+$('liveDevice').textContent
  }
  if(now-live.printed>=live.spec.loop){live.printed=now;printSerial(serialText(n))}
}
setInterval(liveTick,100)
$('home').onclick=home
function scale(n){zoom=T.MathUtils.clamp(zoom*n,.78,focus?2:3);render()}
$('plus').onclick=()=>scale(1.2);$('minus').onclick=()=>scale(1/1.2)
const ray=new T.Raycaster()
// Keep labels anchored to the visible plug bodies while orbiting or zooming.
function markWire(index){
  traced=index
  updateMarkers()
}
function updateMarkers(){
  const pair=links[traced]
  const visible=!!pair&&!focus
  $('markers').hidden=!visible
  if(!visible)return
  const points=pair.map((id,end)=>{
    const v=floating?.index===traced&&floating.end===end?floating.point.clone():world(id)
    if(v.y>.2)v.y+=.42
    v.project(cam)
    return {x:(1+v.x)*innerWidth/2,y:(1-v.y)*innerHeight/2}
  })
  points.forEach(({x,y},end)=>{
    const el=$('mark'+end)
    el.hidden=floating?.index===traced&&floating.end===end
    el.style.left=x+'px'
    el.style.top=y+'px'
    const below=Math.abs(x-points[1-end].x)<110?y>points[1-end].y||(y===points[1-end].y&&end===1):false
    el.classList.toggle('below',y<55||(below&&y<innerHeight-55))
    const label=el.firstElementChild
    label.style.left=(T.MathUtils.clamp(x,52,innerWidth-52)-x)+'px'
    label.textContent=(end+1)+' · '+labelEnd(pair[end])
  })
}

// Use projected segments so the thin cord remains easy to grab at low zoom.
function cordHit(e){
  let best=null,limit=e.pointerType==='touch'?9:4
  const cursor=new T.Vector2(e.clientX,e.clientY)
  for(const mesh of cables.children){
    const {index,end}=mesh.userData
    if(end!=null)continue
    let prev
    for(const p of mesh.userData.samples){
      const projected=p.clone().project(cam)
      const current=new T.Vector2((projected.x+1)*innerWidth/2,(1-projected.y)*innerHeight/2)
      if(prev){
        const segment=current.clone().sub(prev)
        const t=T.MathUtils.clamp(cursor.clone().sub(prev).dot(segment)/(segment.lengthSq()||1),0,1)
        const distance=prev.addScaledVector(segment,t).distanceTo(cursor)
        if(distance<limit){best={index};limit=distance}
      }
      prev=current
    }
  }
  return best
}

function startBend(index){
  const pair=links[index]
  const height=pair.every(isSocket)?(leads[index][5]??2.5):.13
  drag.bend={height,start:point({clientX:drag.x,clientY:drag.y},height),links,routes,tested,stage}
}
function bendWire(e){
  const {index}=drag.lead
  const before=drag.bend
  const now=point(e,before.height)
  if(!now||!before.start)return
  const delta=now.sub(before.start)
  const moved=moveCable(before.links[index],before.routes[index],delta.x,delta.z,onMat)
  if(!moved)return
  if(moved.route){
    const mid=world(moved.pair[0]).lerp(world(moved.pair[1]),.5)
    if(Math.abs(mid.x+moved.route.x)>10.7||Math.abs(mid.z+moved.route.z+(leads[index][4]??.45))>6.8)return
  }
  links=storeWire(before.links,index,moved.pair)
  routes=before.routes.slice()
  routes[index]=moved.route
  drawLeads();render()
}
function finishBend(d,cancel){
  const {index}=d.lead
  const before=d.bend
  if(cancel){
    links=before.links
    routes=before.routes
  }else if(links!==before.links){
    recordMove(moves,{index,links:before.links,routes:before.routes,tested:before.tested,stage:before.stage},sketch)
    persistProgress()
    $('undo').disabled=false
  }
  drawLeads();render()
}

function pick(e){
if(focus)return null
ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam)
// Prefer a nearby plug over the board under it, even on a small screen.
let nearest=null, radius=e.pointerType==='touch'?11:6
for(const mesh of cables.children){
  const {index,end}=mesh.userData
  if(end==null)continue
  const v=mesh.position.clone().project(cam)
  const distance=Math.hypot((v.x+1)*innerWidth/2-e.clientX,(1-v.y)*innerHeight/2-e.clientY)
  if(distance<radius){nearest={index,end};radius=distance}
}
if(nearest)return nearest
const jacket=cordHit(e)
if(jacket)return jacket
// Small interactive components (sensor, resistor, LED) are prioritized over the big breadboard/mat
// with a screen-space grab halo so dragging loose parts or inspecting mounted parts never misses.
const smalls=mounted.filter(p=>p.parent===bread||p.parent===table)
const smallHit=ray.intersectObjects(smalls,true).find(h=>!h.object.isSprite&&h.object.geometry.type!=='PlaneGeometry')
if(smallHit){
  let o=smallHit.object
  while(o&&!parts.includes(o))o=o.parent
  if(o)return o
}
let nearSmall=null,smallRadius=e.pointerType==='touch'?34:24
for(const p of smalls){
  const box3=new T.Box3().setFromObject(p)
  if(box3.isEmpty())continue
  const center=box3.getCenter(V()).project(cam)
  const dist=Math.hypot((center.x+1)*innerWidth/2-e.clientX,(1-center.y)*innerHeight/2-e.clientY)
  if(dist<smallRadius){nearSmall=p;smallRadius=dist}
}
if(nearSmall)return nearSmall
let hit=ray.intersectObjects([cables,...parts.filter(p=>p.parent===table)],true).find(h=>!h.object.isSprite&&h.object.geometry.type!=='PlaneGeometry')
let o=hit?.object
if(o?.parent===cables){
  const {index,end}=o.userData
  return {index,end}
}
while(o&&!parts.includes(o))o=o.parent
return o}

// Layout edits are independent of program edits and the camera.
const pose = part => ({part,parent:part.parent,position:part.position.clone(),rotation:part.rotation.clone()})
const initial=parts.map(pose),mounted=parts.filter(p=>p.parent===bread)
const seats=new Map(),moves=[]
let selected=null,showHint=0
const pinRingGeo=new T.RingGeometry(.095,.145,24)
function seatPinsFor(p){
  const servo=motorMode()
  if(p===sensor)return servo?['f7','f8','f9','f10']:['f7','f8','f9']
  if(p===series)return ['c20','c26']
  if(p===led)return servo?['e18','e19','e26']:['e18','e20']
  return []
}
function buildSeatMarker(p){
  const g=new T.Group()
  g.position.copy(p.position);g.position.y=.816
  g.visible=false
  const matRing=new T.MeshBasicMaterial({color:0xffb527,side:T.DoubleSide})
  g.userData.ringMat=matRing
  bread.add(g)
  return g
}
function updateSeatRings(){
  for(const [p,{place,ring}] of seats){
    while(ring.children.length)ring.remove(ring.children[0])
    const pins=seatPinsFor(p)
    const matRing=ring.userData.ringMat
    for(const id of pins){
      const loc=hole(id)
      const m=new T.Mesh(pinRingGeo,matRing)
      m.position.set(loc.x-place.position.x,0,loc.z-place.position.z)
      m.rotation.x=-pi/2
      ring.add(m)
    }
    if(pins.length>=2){
      const a=hole(pins[0]),b=hole(pins[pins.length-1])
      const bar=new T.Mesh(new T.PlaneGeometry(Math.abs(b.x-a.x),.045),matRing)
      bar.position.set((a.x+b.x)/2-place.position.x,-.002,(a.z+b.z)/2-place.position.z)
      bar.rotation.x=-pi/2
      ring.add(bar)
    }
  }
}
for(const p of mounted){
  const place=pose(p)
  const ring=buildSeatMarker(p)
  seats.set(p,{place,ring})
}
updateSeatRings()
function restore({part,parent,position,rotation}){
  parent.add(part)
  part.position.copy(position)
  part.rotation.copy(rotation)
}
function syncLayout(p,playedFx=null){
  for(const [part,{ring}] of seats)ring.visible=part.parent!==bread&&part.parent!==parked
  if(!p||p===uno||p===bread)redo()
  R.shadowMap.needsUpdate=true
  $('undo').disabled=!moves.length||!!focus
  state(playedFx)
}
function stageIrlLayout(){
  table.add(sensor);sensor.position.set(-.8,.08,4.9);sensor.rotation.set(0,0,0)
  if(!motorMode()){table.add(series);series.position.set(1.8,.28,5.0);series.rotation.set(0,0,0)}
  table.add(led);led.position.set(4.4,.08,4.8);led.rotation.set(0,0,0)
}
function resetLayout(){
  drag=null;showHint=0;moves.length=0
  initial.forEach(restore)
  if(motorMode())parked.add(series)
  if(buildMode==='irl')stageIrlLayout()
  for(const [part,{ring}] of seats)ring.visible=part.parent!==bread&&part.parent!==parked
}
function selectPart(p){
  selected=p
  $('selection').hidden=!p
  $('selected').textContent=p?.userData.name||''
  $('seatNow').hidden=!(p&&seats.has(p)&&p.parent!==bread&&p.parent!==parked)
  $('tip').hidden=true
  if(p){markWire(null);closeWires();$('edit').hidden=true}
}
$('seatNow').onclick=()=>{if(selected)seatPart(selected)}
$('blueprintBtn').onclick=()=>{$('blueprint').hidden=false;if(lastStep)renderBlueprint(lastStep);$('blueprint').querySelector('.bpCard').scrollTop=0;$('closeBlueprint').focus({preventScroll:true})}
$('closeBlueprint').onclick=$('bpDone').onclick=()=>{$('blueprint').hidden=true;$('blueprintBtn').focus({preventScroll:true})}
function togglePeek(forceOn){
  guideOn=forceOn??!guideOn
  peekKey=guideOn&&lastStep?stepKey(lastStep):null
  if(guideOn&&lastStep&&lastStep.type!=='seat'&&lastStep.type!=='wire'){
    guideOn=false;peekKey=null
    note(lastStep.title)
  }
  state()
}
$('bpHighlight').onclick=()=>{$('blueprint').hidden=true;togglePeek(true)}
$('guideBtn').onclick=()=>togglePeek()
$('clear').onclick=()=>selectPart(null)
$('inspect').onclick=()=>{if(selected)inspect(selected)}
$('undo').onclick=()=>{
  if(!moves.length||focus||drag)return
  suppressReward=true
  const last=moves.pop()
  ;({tested,stage}=undoProgress(last,sketch))
  if(last.links){
    links=last.links;routes=last.routes;syncLayout();refreshWires(last.index);note('Wiring restored');return
  }
  restore(last);selectPart(last.part);syncLayout(last.part)
}
function point(e,height){
  ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam)
  return ray.ray.intersectPlane(new T.Plane(V(0,1,0),-height),V())
}
function movePart(e){
  const {part,start,offset}=drag
  const target=point(e,start.y)
  if(!target)return
  target.add(offset)
  const seat=seats.get(part)
  if(part.parent===bread)table.attach(part)
  const {w,d}=part.userData
  const halfX=(Math.abs(Math.cos(part.rotation.y))*w+Math.abs(Math.sin(part.rotation.y))*d)/2
  const halfZ=(Math.abs(Math.sin(part.rotation.y))*w+Math.abs(Math.cos(part.rotation.y))*d)/2
  const x=T.MathUtils.clamp(target.x,halfX-11,11-halfX)
  const z=T.MathUtils.clamp(target.z,halfZ-7,7-halfZ)
  const y=seat?(part===series?.28:.08):start.y
  part.position.set(x,y,z)
  const wasSnap=drag.snap
  drag.snap=false
  if(seat){
    const socket=seat.ring.getWorldPosition(V())
    const near=Math.hypot(socket.x-x,socket.z-z)<.78
    if(near&&!wasSnap)audio.fx.pick()
    drag.snap=near
    seat.ring.scale.setScalar(near?1.18:1)
    seat.ring.userData.ringMat.color.setHex(near?0xffe994:0xffb527)
    if(near){
      part.position.copy(bread.localToWorld(seat.place.position.clone()))
    }
  }
  drag.blocked=!drag.snap&&blockedPlacement(part)
  $('blocked').hidden=!drag.blocked
  if(drag.blocked){
    $('blocked').style.left=T.MathUtils.clamp(e.clientX,85,innerWidth-85)+'px'
    $('blocked').style.top=Math.max(55,e.clientY-35)+'px'
    part.position.y+=2.2
  }
  syncLayout(part)
}
function finish(cancel=false){
  const d=drag
  drag=null;cv.style.cursor='grab'
  if(!d)return
  if(d.lead){
    floating=null
    $('target').hidden=true
    if(d.bend&&d.moved)return finishBend(d,cancel)
    if(cancel){drawLeads();render();return}
    if(!d.moved){
      selectPart(null)
      $('edit').hidden=$('help').hidden=true
      $('lead').value=d.lead.index
      markWire(d.lead.index)
      return
    }
    if(d.target)return connect(d.lead,d.target)
    drawLeads();render();note('Released off the board · move cancelled');return
  }
  if(d.part&&d.moved){
    const p=d.part
    const s=seats.get(p)
    if(s){s.ring.scale.setScalar(1);s.ring.userData.ringMat.color.setHex(0xffb527)}
    $('blocked').hidden=true
    const blocked=d.blocked
    const outcome=dropOutcome(cancel,blocked,d.snap)
    if(outcome==='restore'){
      restore(d.before)
      tested=d.before.tested;stage=d.before.stage
      if(!cancel&&blocked){audio.fx.blocked();note('Choose an open spot on the mat.')}
    }else if(outcome==='seat')restore(seats.get(p).place)
    if(p.parent!==d.before.parent||p.position.distanceTo(d.before.position)>.001){
      recordMove(moves,d.before,sketch)
      if(d.snap){audio.fx.seat();snapRipple(bread.localToWorld(seats.get(p).place.position.clone()).add(V(0,.35,0)))}
      else audio.fx.unplug()
    }
    syncLayout(p,outcome==='seat'?'seat':null)
  }else if(!cancel&&!d.moved&&!focus&&!d.right){
    markWire(null);selectPart(d.hit);closeWires()
  }
}
cv.onpointerdown=e=>{
  if(drag||!e.isPrimary)return
  closeWires()
  const right=e.button===2||e.shiftKey,hit=right?null:pick(e)
  const lead=hit?.index!=null?hit:null,part=lead?null:hit
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,cx,cz,right,hit,part,lead}
  if(lead){
    $('edit').hidden=$('help').hidden=true
    markWire(lead.index)
    if(lead.end==null)startBend(lead.index)
  }
  if(part){
    const start=part.getWorldPosition(V())
    Object.assign(drag,{start,before:pose(part),offset:start.clone().sub(point(e,start.y)||start)})
  }
  cv.setPointerCapture(e.pointerId)
  $('tip').hidden=true
}
cv.onpointermove=e=>{
  if(!drag){
    const o=pick(e)
    cv.style.cursor=o?.index!=null?'move':'grab'
    $('tip').hidden=!o
    if(o){
      $('tip').textContent=o.index!=null?leads[o.index][0]+' · '+(o.end==null?(links[o.index].every(isSocket)?'Drag to bend':'Drag wire'):labelEnd(links[o.index][o.end])+' · Drag plug'):o.userData.name+' · Drag to move'
      $('tip').style.left=Math.max(4,Math.min(e.clientX+15,innerWidth-235))+'px'
      $('tip').style.top=Math.max(4,e.clientY-42)+'px'
    }
    return
  }
  if(e.pointerId!==drag.id)return
  const x=e.clientX-drag.x,y=e.clientY-drag.y
  if(!drag.moved&&Math.hypot(x,y)<6)return
  if(drag.part||drag.lead)clearNotebook(e)
  if(!drag.moved){
    selectPart(drag.part)
    if(drag.part)Object.assign(drag.before,{tested,stage})
  }
  drag.moved=true;cv.style.cursor='grabbing'
  if(drag.bend)return bendWire(e)
  if(drag.lead)return pull(e)
  if(drag.part)return movePart(e)
  if(drag.right&&!focus){cx=drag.cx-(x*Math.cos(yaw)+y*Math.sin(yaw))*.016/zoom;cz=drag.cz-(y*Math.cos(yaw)-x*Math.sin(yaw))*.016/zoom}
  else{yaw=drag.yaw+x*.009*(focus?1:-1);pitch=focus?drag.pitch+y*.009:T.MathUtils.clamp(drag.pitch+y*.006,.43,1.54)}
  render()
}
cv.onpointerup=e=>{
  if(e.pointerId!==drag?.id)return
  if(drag.lead&&drag.moved)(drag.bend?bendWire:pull)(e)
  finish()
}
cv.onpointercancel=cv.onlostpointercapture=e=>{if(e.pointerId===drag?.id)finish(true)}
cv.onpointerleave=()=>$('tip').hidden=true
cv.oncontextmenu=e=>e.preventDefault()
cv.onwheel=e=>{e.preventDefault();if(!drag)scale(Math.exp(-e.deltaY*.001))}
onkeydown=e=>{
  if(shelf.active||assembly.active||completion.active)return
  if(e.key.toLowerCase()==='n'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!focus&&!drag&&!e.repeat&&!e.target.matches('input,select,textarea')){
    foldNotebook(!folded)
    return
  }
  if(e.key==='Escape'){
    const action=escapeAction({blueprint:!$('blueprint').hidden,drag,help:!$('help').hidden,
      edit:!$('edit').hidden,wires:!$('wires').hidden,traced,focus})
    switch(action){
      case 'blueprint':return $('closeBlueprint').click()
      case 'cancel':return finish(true)
      case 'wires':closeWires();return markWire(null)
      case 'trace':return markWire(null)
      case 'help':case 'edit':$(action).hidden=true;return
      case 'inspect':return inspect(null)
      case 'deselect':return selectPart(null)
    }
  }
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&$('edit').hidden){
    e.preventDefault();$('undo').click()
  }
}
// Screen-space targeting keeps both socket rows selectable from oblique views.
function pull(e){
  closeWires()
  const touch=e.pointerType==='touch'
  let distance=touch?28:14, target=null, screen
  for(const [id,socket] of sockets){
    const v=socket.local.clone().applyMatrix4(socket.parent.matrixWorld).project(cam)
    const x=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2
    const d=Math.hypot(e.clientX-x,e.clientY-y)
    if(d<distance){target=id;distance=d;screen={x,y}}
  }
  const ground=point(e,.13)
  if(!target&&ground&&onMat(ground))target={x:ground.x,z:ground.z}
  drag.target=target
  const {index,end}=drag.lead
  const v=target?world(target):point(e,1.4)
  if(!v)return
  floating={index,end,point:v}
  const swap=isSocket(target)&&target!==links[index][end]&&links.some(pair=>pair?.includes(target))
  const marker=$('target'),mx=screen?.x??e.clientX,my=screen?.y??e.clientY
  marker.hidden=false
  marker.classList.toggle('touch',touch)
  marker.classList.toggle('flip',my<(touch?96:56))
  marker.style.left=mx+'px'
  marker.style.top=my+'px'
  $('pinName').textContent=isSocket(target)?(swap?'Swap · ':'')+target:target?'Leave loose':'Release to cancel'
  $('pinName').style.left=(T.MathUtils.clamp(mx,78,innerWidth-78)-mx)+'px'
  drawLeads();render()
}
function remember(index){
  recordMove(moves,{links,index,tested,routes,stage},sketch)
}
function connect({index,end},target){
  const from=links[index][end]
  if(target!==from){
    remember(index)
    const swap=isSocket(target)&&links.some(pair=>pair?.includes(target))
    const old=links
    links=relocate(links,index,end,target)
    routes=routes.map((route,i)=>links[i]?.some((id,j)=>id!==old[i][j])?null:route)
    if(isSocket(target)){audio.fx.plug();snapRipple(world(target))}
    else audio.fx.unplug()
    if($('wires').hidden)note(leads[index][0]+' · '+labelEnd(from)+(swap?' ⇄ ':' → ')+labelEnd(target))
  }
  syncLayout();refreshWires(index)
}
function closeWires(){
  $('wires').hidden=true
  $('target').hidden=true
}
function changeStock(index,ends){
  remember(index)
  routes=routes.slice();routes[index]=null
  links=storeWire(links,index,ends)
  syncLayout()
  refreshWires(index)
  if(ends)note(leads[index][0]+' wire placed on mat')
  sound(ends?600:320)
}
function newPair(){
  const pair=freePositions(links,onMat)
  if(!pair)note('Make a little space on the mat first.')
  return pair
}
function refreshWires(preferred=Number($('lead').value)){
  const active=links.filter(Boolean).length
  $('lead').replaceChildren()
  $('stock').replaceChildren()
  $('count').textContent=leads.length-active+' available'
  $('controls').hidden=!active
  $('lead').disabled=!active
  if(!active)$('lead').add(new Option('No wires on mat',''))
  leads.forEach(([label,color],i)=>{
    if(links[i]){
      $('lead').add(new Option(label,i))
      return
    }
    const button=document.createElement('button')
    button.textContent=label
    button.setAttribute('aria-label','Add '+label+' wire')
    button.style.setProperty('--wire','#'+color.toString(16).padStart(6,'0'))
    button.onclick=()=>{
      const pair=newPair()
      if(pair)changeStock(i,pair)
    }
    $('stock').append(button)
  })
  if(links[preferred])$('lead').value=preferred
  if(!active)return markWire(null)
  const index=Number($('lead').value)
  markWire(index)
  for(const end of [0,1]){
    const field=$('end'+end)
    field.value=labelEnd(links[index][end])
    for(const opt of field.options){
      const occupied=opt.value!==field.value&&links.some(pair=>pair?.includes(opt.value))
      const text=opt.value+(occupied?' (swap)':'')
      if(opt.textContent!==text)opt.textContent=text
    }
  }
}
$('returnWire').onclick=()=>changeStock(Number($('lead').value),null)
function openWires(lead){
  if(focus)inspect(null)
  selectPart(null)
  $('help').hidden=$('edit').hidden=true
  $('msg').hidden=true
  refreshWires(lead?.index??traced??undefined)
  $('wires').hidden=false
  if(lead?.end!=null)$('end'+lead.end).focus()
}

for(const end of [0,1]){
  const field=$('end'+end)
  field.add(new Option('Loose','Loose'))
  const groups=new Map()
  for(const [id,socket] of sockets){
    const label=socket.parent===uno?'Uno R3':id.includes(' ')?id.split(' ')[0]+' rails':'Row '+id[0]
    if(!groups.has(label)){
      const group=document.createElement('optgroup')
      group.label=label
      field.append(group);groups.set(label,group)
    }
    groups.get(label).append(new Option(id,id))
  }
  field.onchange=()=>{
    const target=field.value==='Loose'?newPair()?.[end]:field.value
    if(target)connect({index:+$('lead').value,end},target)
    else refreshWires()
  }
}
$('lead').onchange=()=>refreshWires()
$('wireMenu').onclick=()=>$('wires').hidden?openWires():closeWires()
$('closeWires').onclick=closeWires

// Each shelf entry retains its own live bench, including undo and camera state,
// plus versioned local/backend persistence via Member 4's progress contract.
const progressSync=createProgressSync()
const sessions=createSessions()
function persistProgress(){
  if(!sessions.active||shelf.active||(drag?.moved&&(drag.part||drag.bend)))return
  progressSync.save(project.projectId,project.version,{
    earned:built,
    attempt:{
      completed:built,
      buildMode,
      links,
      routes,
      sketch,
      environment:Number($('light').value),
      fitted,
      stage,
      angle:motor.angle,
      tested,
      unseated:getUnseated().map(u=>u.key)
    }
  })
}
function activate(id,mode){
  const {kind,saved}=sessions.enter(id,mode,()=>({
    links,routes,sketch,tested,stage,readings,shown,fitted,built,buildMode,guideOn,angle:motor.angle,environment:Number($('light').value),placements:parts.map(pose),
    history:moves.slice(),yaw,pitch,zoom,cx,cz,folded,showHint
  }))
  if(kind==='current')return
  project=lessons.find(p=>p.projectId===id)
  progressSync.setActive(project.projectId,project.version)
  leads=inventory(project.kit)
  const persisted=!saved?progressSync.load(project.projectId,project.version)?.state?.attempt:null
  const usePersisted=persisted&&(!mode||persisted.buildMode===mode)&&!persisted.completed
  buildMode=saved?.buildMode??(usePersisted?persisted.buildMode:mode)??'irl'
  guideOn=false;peekKey=null
  links=saved?.links??(usePersisted&&Array.isArray(persisted.links)?persisted.links:initialLinks())
  routes=saved?.routes??(usePersisted&&Array.isArray(persisted.routes)?persisted.routes:[])
  sketch=saved?.sketch??(usePersisted&&persisted.sketch?persisted.sketch:project.sketch)
  tested=saved?.tested??(usePersisted?!!persisted.tested:false)
  stage=saved?.stage??(usePersisted?persisted.stage??0:0);motor.reset(saved?.angle??(usePersisted?persisted.angle??0:0))
  showHint=saved?.showHint??0
  fitted=createBuildState(saved?.fitted??(usePersisted?persisted.fitted:undefined));built=saved?.built??false
  readings=saved?.readings??[];shown=saved?.shown??false
  benchSnap=null;suppressReward=false;freshCertify=false
  folded=saved?.folded??(innerWidth<=770&&innerHeight>innerWidth)
  yaw=saved?.yaw??0;pitch=saved?.pitch??1.02;zoom=saved?.zoom??(innerWidth<=770&&innerHeight>innerWidth&&mode==='repair'?1.14:1)
  cx=saved?.cx??0;cz=saved?.cz??0
  moves.length=0;moves.push(...(saved?.history??[]))
  ;(saved?.placements??initial).forEach(restore)
  changeDevices(project.axis==='Soil')
  if(!saved){
    if(usePersisted&&Array.isArray(persisted.unseated)){
      stageIrlLayout()
      for(const [k,p] of [['sensor',sensor],['series',series],['led',led]]){
        if(!persisted.unseated.includes(k)&&seats.has(p)&&p.parent!==parked)restore(seats.get(p).place)
      }
    }else if(buildMode==='irl')stageIrlLayout()
  }
  for(const [part,{ring}] of seats)ring.visible=part.parent!==bread&&part.parent!==parked
  drag=floating=traced=savedCamera=null
  selectPart(null)
  closeWires()
  $('undo').disabled=!moves.length
  $('lead').value='0'
  configureSketch(project)
  $('light').value=saved?.environment??(usePersisted&&persisted.environment!=null?persisted.environment:project.initial)
  if(project.boardDesc)uno.userData.desc=project.boardDesc
  $('tag').textContent='Workbench   /   '+project.number
  $('subject').textContent=project.title
  $('tasks').replaceChildren(...project.tasks.map(text=>{
    const step=document.createElement('div')
    step.className='step';step.title=text;step.setAttribute('aria-label',text)
    return step
  }))
  clearHold()
  presets=conditions(project)
  $('presets').replaceChildren(...presets.map(({label,setting})=>{
    const button=document.createElement('button')
    button.textContent=label
    button.onclick=()=>{
      $('light').value=setting
      sound(530)
      state()
    }
    return button
  }))
  $('soilRead').hidden=false
  resetLive()
  live.channel.reset(null)
  redo()
}

const shelf=createShelf({sessions,R,S,table,group,mat,mesh,box,cyl,wire,wood,brass,black,iron,shadow,
  enter:(id,mode)=>{activate(id,mode);sound(530)},renderBench:state})
$('toShelf').onclick=()=>{
  if(drag)finish(true)
  if(focus)inspect(null)
  closeWires();markWire(null);selectPart(null)
  $('blueprint').hidden=true;$('guideMarkers').hidden=true
  $('msg').hidden=$('tip').hidden=$('edit').hidden=$('help').hidden=true
  motor.stop()
  invitation.cancel()
  shelf.open()
}
const motor=createServo(angle=>{
  rig.setAngle(angle);shelf.moveBin(angle)
  R.shadowMap.needsUpdate=true
},()=>{
  const angle=Math.round(motor.angle)+'°'
  for(const id of ['liveDevice','read','msg'])$(id).textContent=$(id).textContent.replace(/Servo \d+°/,'Servo '+angle)
  render()
},state)
const assembly=createAssembly({R,S,wood,brass,iron,black,mat,group,box,cyl,plane,wire,uno,photo,art:shelf.art,sound,audio,
  onProgress:persistProgress,resume:state,finish(){built=true;freshCertify=true;state();celebrate(true)}})
const completion=createCompletion({R,S,wood,brass,iron,black,mat,group,box,cyl,plane,shadow,art:shelf.art,audio,
  visitShelf:()=>$('toShelf').click(),resume:state,
  nextMissionIndex:id=>shelf.nextUnbuilt(id),
  nextMission:id=>{const idx=shelf.nextUnbuilt(id);shelf.open(idx>=0?idx:null)},
  rebuild(){built=false;fitted=emptyBuild();persistProgress();assembly.open(project,sketch,fitted)}})
window.onresize=resize
shelf.open();resize();$('load').hidden=true