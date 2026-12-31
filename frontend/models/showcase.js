import * as T from 'three'
import {buildBin} from './smart-bin.js'

const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)}
export function createShowcase({R,S,wood,brass,black,iron,mat,group,box,cyl,plane,shadow,art}){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.1,65)
  scene.background=new T.Color(0x202825)
  scene.environment=S.environment
  const key=new T.DirectionalLight(0xffe0b2,2)
  key.position.set(-4,7,5);key.castShadow=true
  key.shadow.mapSize.set(1024,1024)
  key.shadow.normalBias=.015
  const rim=new T.PointLight(0xffa757,28,10)
  rim.position.set(2,4,-2)
  const fill=new T.HemisphereLight(0xffeacd,0x5c3728,.65)
  scene.add(key,fill,rim)
  plane(scene,wood,0,-.36,0,34,24)
  box(scene,0x243f3d,0,3,-4.4,36,30,.3)
  for(let i=-12;i<=12;i++)box(scene,0x18312f,i*1.28,3,-4.2,.045,30,.08)
  for(const y of [-.16,5.9])box(scene,0x693920,0,y,-3.9,36,.5,.65,.055)
  for(let j=-1;j<=1;j+=2){
    for(let i=0;i<6;i++){
      const x=j*(3.85+i*.55),h=2.65+Math.sin(i*4)*.48
      box(scene,[0x8c4934,0x2f5555,0x925c2e][i%3],x,h/2-.35,-2.67,.5,h,1.5,.045)
      for(const y of [.06,.18,h-.72])box(scene,brass,x,y,-1.91,.49,.036,.025)
    }
  }
  cyl(scene,0x5e321d,0,-.20,0,2.28,.30)
  cyl(scene,brass,0,-.072,0,2.29,.072)
  cyl(scene,0x284238,0,-.035,0,2.21,.07)
  shadow(scene,0,.012,0,4.1,4.1)
  const lamp=art.makeLamp(scene)
  const plant=art.plant.clone()
  scene.add(plant)
  const eye=plant.children.at(-1)
  eye.material=eye.material.clone()
  const leaves=plant.children.filter(m=>m.geometry?.type==='SphereGeometry').map(leaf=>({
    leaf,angle:leaf.rotation.z,height:leaf.position.y
  }))
  const drops=Array.from({length:10},(_,i)=>{
    const drop=new T.Mesh(new T.SphereGeometry(.06,12,10),mat(0x8edcfa,.26,.17))
    drop.scale.y=1.7
    scene.add(drop)
    return drop
  })
  const bin=buildBin(scene,{group,mat,box,cyl,brass,black,iron})
  bin.bin.rotation.y=-.32
  const paper=new T.Mesh(new T.DodecahedronGeometry(.36),new T.MeshStandardMaterial({color:0xffedc9,flatShading:true}))
  scene.add(paper)
  function draw(id,t){
    const narrow=matchMedia('(max-width:720px) and (orientation:portrait)').matches
    const lampOn=id==='night-light',water=id==='plant-alert'
    lamp.g.visible=lampOn;plant.visible=water;bin.bin.visible=!lampOn&&!water
    const dusk=lampOn?ease((t-.35)/1.2):0
    key.intensity=2.2-1.88*dusk
    fill.intensity=.81-.56*dusk
    rim.intensity=28-20*dusk
    scene.environmentIntensity=.33-.22*dusk
    lamp.light(lampOn&&t>1.22)
    const hydrated=ease((t-1.25)/1.35)
    eye.material.color.set(t<1.68?0xffb438:0x453b32)
    eye.material.emissive.set(t<1.68?0xff7200:0x000000)
    for(const {leaf,angle,height} of leaves){
      leaf.rotation.z=angle-(1-hydrated)*.53
      leaf.position.y=height-(1-hydrated)*.37
    }
    drops.forEach((drop,i)=>{
      const p=(t-.5-i*.096)/.85
      drop.visible=water&&p>=0&&p<1
      if(drop.visible)drop.position.set(-1.7+.98*p+.16*Math.sin(i*5),4.85-3.13*p*p,.54+.15*Math.cos(i*2))
    })
    const opening=ease((t-.4)/.65)-ease((t-2.03)/.65)
    bin.setAngle(opening*80)
    const fall=(t-1.04)/.83
    paper.visible=bin.bin.visible&&fall>=0&&fall<1
    if(paper.visible){
      paper.position.set(-1.9+2.12*fall,4.52+1.69*fall-3.63*fall*fall,1.2-fall)
      paper.rotation.set(fall*3,fall*4,.4)
    }
    const aspect=innerWidth/innerHeight
    const span=narrow?17.1:Math.max(7.15,10.8/aspect)
    const azimuth=.12*(1-ease(t/3))
    const distance=span/(2*Math.tan(16*Math.PI/180))
    camera.position.set(distance*azimuth,1.92+distance*.185,distance)
    camera.lookAt(0,1.92,0)
    camera.setViewOffset(innerWidth,innerHeight,narrow?0:innerWidth*.24,narrow?innerHeight*.29:0,innerWidth,innerHeight)
    camera.updateProjectionMatrix()
    R.shadowMap.needsUpdate=true
    R.render(scene,camera)
    if(lampOn)return t<1.22?'Dusk falls':'The light comes on'
    if(water)return t<1.68?'Dry soil triggers the alert':'Watered and recovering'
    return t<1.05?'The lid lifts':t<2.03?'In goes the paper':'The lid closes'
  }
  return {draw}
}
