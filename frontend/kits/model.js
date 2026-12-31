import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'

export function model(canvas,fan,act){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-4,4,4,-4,.1,60)
  cam.position.set(3,5.7,14)
  const orbit=new OrbitControls(cam,canvas)
  orbit.enablePan=false;orbit.minZoom=.75;orbit.maxZoom=2.4;orbit.maxPolarAngle=1.62
  orbit.target.set(0,2.45,0);orbit.update();orbit.saveState()
  const sun=new T.DirectionalLight(0xffedd5,2.5);sun.position.set(-4,7,5)
  scene.add(sun,new T.HemisphereLight(0xfff9ec,0xe7af88,1.65))
  const {sync,rotor,door,lamp,clear}=assemble(scene,fan)
  let state,angle=0,flash=0
  function push(s,ring){state=s;if(ring)flash=performance.now()+550;sync(s)}
  const resize=new ResizeObserver(()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight,span=Math.max(6.65,7.6*h/w)
    cam.top=span/2;cam.bottom=-cam.top;cam.right=span*w/h/2;cam.left=-cam.right
    cam.updateProjectionMatrix();renderer.setSize(w,h,false)
  });resize.observe(canvas)
  let down,last=performance.now()
  canvas.onpointerdown=e=>{down=[e.clientX,e.clientY]}
  canvas.onpointerup=e=>{
    if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return
    const b=canvas.getBoundingClientRect(),ray=new T.Raycaster()
    ray.setFromCamera({x:2*(e.clientX-b.left)/b.width-1,y:1-2*(e.clientY-b.top)/b.height},cam)
    for(const hit of ray.intersectObjects(scene.children)){
      let action,visible=true
      for(let n=hit.object;n;n=n.parent){visible&&=n.visible;action ||= n.userData.action}
      if(visible&&action){act(action);break}
    }
  }
  renderer.setAnimationLoop(now=>{
    if(!state)return
    const dt=Math.min(.08,(now-last)/1000);last=now
    if(fan){angle+=((state.running?12:0)-angle)*Math.min(1,dt*4);rotor.rotation.z-=angle*dt}
    else door.rotation.y+=(Math.min(1.24,(state.value-2)*.055)-door.rotation.y)*Math.min(1,dt*10)
    lamp.material.emissive.set(now<flash||state.running?0xff8a15:state.power?0x00cf72:0)
    renderer.render(scene,cam)
  })
  return {sync:push,home:()=>orbit.reset(),dispose(){resize.disconnect();renderer.setAnimationLoop(null);orbit.dispose();clear(scene);renderer.dispose();renderer.forceContextLoss()}}
}
export function kitPreview(parent,fan){
  const {sync,rotor,door,lamp}=assemble(parent,fan)
  sync({count:6,links:[0,1,2,3,4,5]})
  return (on,t)=>{
    if(fan)rotor.rotation.z=on?-t*.005:0
    else door.rotation.y=on?1.12:0
    lamp.material.emissive.set(on?0xff8012:0)
  }
}
function assemble(scene,fan){
  const green=0x176053, gold=0xda9e44, ivory=0xffe3ac, dark=0x172b29, oak=0x9d4f27
  function group(parent=scene,x=0,y=0,z=0){const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
  const parts=Array.from({length:6},()=>group()),base=group(),patch=group(),wires=group()
  function mesh(g,geo,c,x,y,z){
    const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:c,metalness:c===gold?.48:.12,roughness:.42}))
    g.add(m);m.position.set(x,y,z);return m
  }
  const box=(g,c,x,y,z,w,h,d)=>mesh(g,new RoundedBoxGeometry(w,h,d,2,.055),c,x,y,z)
  function disc(g,c,x,y,z,r,h){const m=mesh(g,new T.CylinderGeometry(r,r,h,48),c,x,y,z);m.rotation.x=Math.PI/2;return m}
  function rod(g,c,a,b,r=.03){
    const p=new T.Vector3(...a),q=new T.Vector3(...b),m=mesh(g,new T.CylinderGeometry(r,r,p.distanceTo(q),12),c,0,0,0)
    m.position.lerpVectors(p,q,.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize());return m
  }
  function bolt(g,x,y,z){disc(g,gold,x,y,z,.078,.05);box(g,dark,x,y,z+.03,.094,.017,.01).rotation.z=.55}
  box(base,oak,0,.2,0,6,.44,3.3);box(base,gold,0,.44,0,5.9,.065,3.15)
  box(base,green,0,.52,0,5.86,.13,3.12)
  for(const x of [-2.6,2.6])for(const z of [-1.22,1.22])box(base,dark,x,-.06,z,.45,.16,.5)
  const [frame,moving,guard,driver,output,safety]=parts
  let rotor,door
  if(fan){
    box(frame,green,0,1.7,-.82,.65,2.4,.58)
    disc(frame,green,0,3.26,-.62,.72,1.38);disc(frame,gold,0,3.26,.1,.32,.13)
    disc(frame,dark,0,3.26,.22,.11,.34)
    for(let i=0;i<20;i++){
      const a=i*Math.PI/10
      box(frame,dark,.72*Math.sin(a),3.26+.72*Math.cos(a),-.83,.09,.04,.54).rotation.z=-a
    }
    rotor=group(moving,0,3.26,.33)
    for(let i=0;i<5;i++){
      const blade=group(rotor);blade.rotation.z=i*Math.PI*2/5
      const fin=mesh(blade,new T.SphereGeometry(1,32,20),0xe48c42,.18,.96,0)
      fin.scale.set(.5,.93,.09);fin.rotation.set(0,.37,-.35)
    }
    disc(rotor,green,0,0,0,.43,.42);disc(rotor,gold,0,0,.22,.21,.08)
    for(const r of [.5,.86,1.22,1.58,1.94])mesh(guard,new T.TorusGeometry(r,r>1.9?.09:.022,8,80),r>1.9?green:gold,0,3.26,.68)
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,x=Math.sin(a)*1.94,y=3.26+Math.cos(a)*1.94
      rod(guard,green,[0,3.26,.72],[x,y,.68],.023)
      rod(guard,green,[x,y,.68],[x,y,-.19]);rod(guard,green,[0,3.26,-.2],[x,y,-.19])
    }
    mesh(guard,new T.TorusGeometry(1.94,.055,8,80),green,0,3.26,-.2)
    disc(guard,green,0,3.26,.74,.36,.12);bolt(guard,0,3.26,.82)
    box(driver,green,-2.4,1.15,-.35,.66,1.18,.42)
    for(let i=0;i<5;i++)box(driver,dark,-2.4,1.1+i*.11,-.13,.44,.05,.04)
    box(output,dark,2.34,1.12,-.4,.66,1,.38)
    for(let i=0;i<5;i++)box(output,gold,2.1+i*.12,1.19,-.16,.05,.72,.14)
  }else{
    door=group(frame,-1.96,.62,-.36)
    box(door,oak,1.56,2.12,0,3.12,4.24,.22)
    for(const y of [1.24,3.12]){
      box(door,0x71381d,1.56,y,.13,2.65,1.64,.09)
      box(door,0xbf733e,1.56,y,.19,2.44,1.44,.09)
      for(let i=0;i<6;i++)box(door,oak,.55+i*.4,y,.24,.018,1.36,.015)
    }
    for(const x of [-2.16,1.36])box(base,green,x,2.8,-.36,.33,4.46,.46)
    box(base,green,-.4,5.04,-.36,3.86,.26,.5)
    for(const y of [1.55,4.25])rod(frame,gold,[-1.98,y,-.2],[-1.98,y+.54,-.2],.095)
    disc(door,gold,2.89,2,.3,.16,.36)
    door.add(moving);box(moving,ivory,2.94,3.42,.24,.3,.82,.26);bolt(moving,2.94,3.66,.38)
    box(guard,ivory,1.37,4.04,-.03,.32,.96,.28);bolt(guard,1.37,4.35,.12)
    box(guard,dark,1.37,4,.12,.09,.42,.04)
    box(driver,green,2.18,2.38,-.38,1.34,3.64,.68)
    for(let i=0;i<6;i++)box(driver,dark,2.18,1.29+.15*i,0,.94,.07,.08)
    disc(output,gold,2.18,3.28,.04,.59,.31);disc(output,dark,2.18,3.28,.21,.46,.08)
    for(let i=-3;i<=3;i++)box(output,gold,2.18,3.28+.11*i,.27,.79-.037*i*i,.05,.04)
  }
  rod(safety,gold,[1.9,.82,.56],[2.76,.82,.56]);rod(safety,fan?dark:ivory,[2.06,.82,.56],[2.6,.82,.56],.113)
  for(const [i,c] of (fan?[ivory]:[oak,0x141414,0xff6622,gold]).entries())rod(safety,c,[2.14+i*.12,.82,.56],[2.19+i*.12,.82,.56],.118)
  safety.position.set(0,.78,-.25)
  patch.position.set(0,.88,1.31);patch.rotation.x=-.48
  box(patch,dark,0,0,0,5.66,1.02,.24)
  const lamp=disc(patch,ivory,-2.55,0,.14,.105,.05)
  const colors=[0xe86245,0xffcc46,0x5ac2cb,0x8595ff,0xf49eab,0xa8d768]
  const px=i=>(i-2.5)*.81
  for(let i=0;i<6;i++)for(const row of [1,-1]){
    const g=group(patch,px(i),row*.26,.15);g.userData.action=(row===1?'l':'r')+i
    disc(g,gold,0,0,0,.159,.09);disc(g,row===1?colors[i]:dark,0,0,.058,.104,.063)
  }
  patch.add(wires)
  const clear=g=>g.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})
  let prev=''
  function sync(s){
    parts.forEach((g,i)=>{
      g.visible=i<=s.count;g.userData.action=i===s.count?'fit':i<3?'try':null
      g.traverse(m=>{if(m.material){m.material.transparent=i===s.count;m.material.opacity=i===s.count?.32:1}})
    })
    if(prev===JSON.stringify(s.links))return
    prev=JSON.stringify(s.links);clear(wires);wires.clear()
    s.links.forEach((j,i)=>{
      if(j==null)return
      const a=px(i),b=px(j)
      const path=new T.CatmullRomCurve3([[a,.26,.23],[a,.19,.39+i*.045],[b,-.19,.39+i*.045],[b,-.26,.23]].map(v=>new T.Vector3(...v)))
      mesh(wires,new T.TubeGeometry(path,26,.047,8),colors[i],0,0,0).userData.action='l'+i
    })
  }
  return {sync,rotor,door,lamp,clear}
}
