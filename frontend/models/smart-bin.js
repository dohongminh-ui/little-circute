import * as T from 'three'

// The same capsule faces up on the breadboard and forward on the bin.
function capsule(parent,{group,cyl,box,black},metal,x,y,z,r){
  const can=group(parent,x,y,z)
  can.scale.setScalar(r)
  cyl(can,metal,0,.72,0,1,1.44)
  cyl(can,black,0,1.45,0,.84,.045)
  cyl(can,0x526066,0,1.48,0,.53,.02)
  for(let i=-5;i<=5;i++){
    const d=i*.14,length=2*Math.sqrt(.79**2-d*d)
    box(can,metal,d,1.51,0,.033,.025,length)
    box(can,metal,0,1.53,d,length,.025,.033)
  }
  return can
}

export function buildBin(parent,tools){
  const {group,mat,box,cyl,brass,black,iron}=tools
  const bin=group(parent),blue=mat(0x356383,.19,.4),cream=mat(0xffdfae)
  const axle=(p,m,x,y,z,r,h)=>{
    const o=cyl(p,m,x,y,z,r,h);o.rotation.z=Math.PI/2;return o
  }
  // Continuous rounded shells, with inner walls all the way down to the floor.
  function shell(m,y,height,w,d){
    function outline(path,a,b,r){
      path.moveTo(-a+r,-b)
      path.lineTo(a-r,-b);path.quadraticCurveTo(a,-b,a,-b+r)
      path.lineTo(a,b-r);path.quadraticCurveTo(a,b,a-r,b)
      path.lineTo(-a+r,b);path.quadraticCurveTo(-a,b,-a,b-r)
      path.lineTo(-a,-b+r);path.quadraticCurveTo(-a,-b,-a+r,-b)
      return path
    }
    const profile=outline(new T.Shape(),w,d,.21)
    profile.holes.push(outline(new T.Path(),1.15,.95,.13))
    const wall=new T.Mesh(new T.ExtrudeGeometry(profile,{depth:height,bevelEnabled:false}),m)
    wall.rotation.x=-Math.PI/2;wall.position.y=y;wall.castShadow=wall.receiveShadow=true;bin.add(wall)
  }
  box(bin,black,0,.15,0,2.54,.23,2.19,.1)
  shell(blue,.21,2.59,1.275,1.075)
  shell(brass,2.8,.14,1.35,1.14)
  shell(black,2.94,.06,1.31,1.1)
  for(let i=-3;i<=3;i++)box(bin,0x497c94,i*.29,1.19,1.07,.1,1.68,.075,.035)
  const lid=group(bin,0,3,-1.04)
  box(lid,cream,0,.115,1.04,2.82,.23,2.39,.1)
  for(const x of [-.36,.36])box(lid,brass,x,.259,1,.12,.102,.18,.03)
  box(lid,brass,0,.329,1,.86,.09,.18,.04)
  axle(bin,iron,0,3,-1.04,.068,2.83)
  for(const x of [-1,1])axle(bin,brass,x,3,-1.04,.104,.38)
  box(bin,0x135954,0,2.46,1.11,1.55,.65,.09,.04)
  for(const x of [-.37,.37])capsule(bin,tools,iron,x,2.46,1.15,.25).rotation.x=Math.PI/2
  for(let i=0;i<4;i++)box(bin,brass,(i-1.5)*.09,2.09,1.13,.04,.13,.04)

  // Side saddle and through-bolted ears. 23:12:29 along Z:Y:X including shaft.
  const resin=mat(0x155dee,.06,.24),nylon=mat(0xfff9e5),navy=mat(0x123885)
  resin.transparent=true;resin.opacity=.76;resin.depthWrite=false
  box(bin,iron,1.305,2.31,-.93,.08,.38,.91,.035)
  box(bin,resin,1.565,2.31,-.93,.46,.24,.46,.018).name='SG90'
  axle(bin,iron,1.49,2.31,-.82,.094,.27)
  for(const z of [-1.04,-.82])axle(bin,nylon,1.73,2.31,z,.108,.045)
  for(const z of [-1.23,-.63]){
    box(bin,navy,1.55,2.31,z,.43,.17,.105,.018)
    box(bin,resin,1.76,2.31,z,.054,.24,.16,.012)
    axle(bin,iron,1.8,2.31,z,.045,.035)
    box(bin,black,1.819,2.31,z,.005,.011,.058)
  }
  axle(bin,navy,1.815,2.31,-1.04,.118,.06)
  axle(bin,nylon,1.865,2.31,-1.04,.071,.104)
  const horn=group(bin,0,2.31,-1.04)
  axle(horn,nylon,1.9,0,0,.103,.054)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    axle(horn,nylon,1.86,.071*Math.sin(a),.071*Math.cos(a),.011,.045)
  }
  axle(horn,iron,1.94,0,0,.047,.03)
  box(horn,nylon,1.9,0,.22,.048,.107,.5,.021)
  for(let i=1;i<=4;i++)axle(horn,navy,1.924,0,.077*i+.05,.016,.005)
  // Equal crank radii make a parallelogram: the connecting rod never stretches.
  const reach=.43,rod=box(bin,iron,1.95,0,0,.037,1,.047)
  rod.name='pushrod';rod.scale.y=.69
  box(lid,brass,1.4,.053,reach,.12,.19,.16,.027)
  axle(lid,brass,1.66,0,reach,.05,.58)
  for(const pivot of [horn,lid])axle(pivot,brass,1.95,0,reach,.056,.09).name=pivot===horn?'crank pin':'lid pin'
  function setAngle(degrees){
    const a=degrees*Math.PI/180
    lid.rotation.x=horn.rotation.x=-a
    rod.position.set(1.95,2.655+reach*Math.sin(a),-1.04+reach*Math.cos(a))
  }
  setAngle(0)
  box(bin,black,1.44,2.195,-.77,.16,.08,.12,.015)
  box(bin,black,1.33,1.67,-.47,.13,.17,.24,.02)
  ;[0x54291b,0xd32f23,0xff8717].forEach((color,i)=>{
    const d=(i-1)*.043
    const path=new T.CatmullRomCurve3([[1.44+d,2.18,-.77],[1.52+d,1.95,-.68],[1.55+d,1.69,-.48+d],[1.38,1.67,-.47+d]].map(v=>new T.Vector3(...v)))
    bin.add(new T.Mesh(new T.TubeGeometry(path,20,.02,8),mat(color)))
  })
  return {bin,setAngle}
}
export function buildRanger(parent,{group,box,cyl,metal,gold,black,stamp,colStep=.2474}){
  const body=group(parent,0,0,0)
  // 4 exact breadboard header pins aligned to f7 (VCC), f8 (GND), f9 (ECHO), f10 (TRIG)
  for(let i=0;i<4;i++){
    const px=(i-1)*colStep
    box(body,gold??metal,px,.14,0,.055,.42,.055)
    box(body,black,px,.19,0,.18,.12,.18)
  }
  const xMid=.5*colStep
  box(body,0x14678c,xMid,.39,-.34,1.64,.14,.92,.06)
  for(const ox of [-.42,.42]){
    capsule(body,{group,cyl,box,black},metal,xMid+ox,.46,-.36,.34)
    for(const z of [-.72,.04]){
      cyl(body,gold??metal,xMid+ox*1.73,.465,z,.047,.015)
      cyl(body,black,xMid+ox*1.73,.475,z,.028,.01)
    }
  }
  stamp(body,'VCC GND ECHO TRIG',xMid,.47,.01,1.12,.14)
  return body
}