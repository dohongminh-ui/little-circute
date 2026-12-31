import * as T from 'three'
import {seedling,moistureFork} from './physical.js'
import {trimSupply} from './trim.mjs'

// Industrial-detail 8-part ground-up product assemblies with:
// - Pin-consistent internal wiring matching the student's actual breadboard sketch
// - Individually interactive 3D screws (`p.screws`) with animated Phillips screwdriver
// - Individually connectable 3D internal wires (`p.wires`) with power/GND/signal/return paths
// - Explicit mechanical couplings (`p.couplings`) with articulated linkage physics
// - 3-state inspection (`solid` | `cutaway` | `signal`) and dual-phase sensor/actuator pulses
export function product(id,{group,box,cyl,mat,wire,brass,black,iron,uno,photo,art},config={}){
  const root=new T.Group(),parts=[],shells=[],structureMats=[]
  const pin=config.pin||(id==='night-light'?'A0':id==='plant-alert'?'A2':'D8')
  const teal=mat(0x18685f,.28,.32),cream=mat(0xf5e3be,.05,.52),steel=mat(0xd0d3cb,.78,.24)
  const copper=mat(0xc97b42,.78,.28),rubber=mat(0x1d1f20,.05,.88),gold=mat(0xeab94e,.82,.24)
  const darkMetal=mat(0x2d3236,.68,.36),porcelain=mat(0xfbf5e6,.05,.35)
  const glass=new T.MeshStandardMaterial({color:0xfff1d0,roughness:.15,metalness:.06,transparent:true,opacity:.78})
  const clearLens=new T.MeshStandardMaterial({color:0xe8f6ff,roughness:.08,metalness:.1,transparent:true,opacity:.36})
  const filament=new T.MeshStandardMaterial({color:0xffd891,emissive:0xff9c24,emissiveIntensity:0,roughness:.18})
  const lens=mat(0xffe1a8,.05,.18),statusLed=new T.MeshStandardMaterial({color:0x36d482,emissive:0x1fc26c,emissiveIntensity:.85,roughness:.22})
  const light=new T.PointLight(0xffad44,0,8.5)
  const poolMat=new T.MeshBasicMaterial({color:0xffba49,transparent:true,opacity:0,depthWrite:false})

  const sensorPulseMat=new T.MeshBasicMaterial({color:0xffd35a,transparent:true,opacity:0})
  const sensorPulseBead=new T.Mesh(new T.SphereGeometry(.078,14,12),sensorPulseMat)
  sensorPulseBead.visible=false
  const actPulseMat=new T.MeshBasicMaterial({color:0x66f7ff,transparent:true,opacity:0})
  const actPulseBead=new T.Mesh(new T.SphereGeometry(.082,14,12),actPulseMat)
  actPulseBead.visible=false
  root.add(sensorPulseBead,actPulseBead)

  // Workshop Phillips screwdriver (walnut handle, brass ferrule, chrome blade) that aligns to active screw.
  const driver=new T.Group()
  const walnut=mat(0x7d4521,.08,.56)
  const driverShaft=new T.Mesh(new T.CylinderGeometry(.024,.02,.76,12),steel)
  driverShaft.position.y=.42
  const driverTip=new T.Mesh(new T.ConeGeometry(.028,.1,8),darkMetal)
  driverTip.rotation.x=Math.PI;driverTip.position.y=.05
  const driverFerrule=new T.Mesh(new T.CylinderGeometry(.072,.052,.11,16),brass)
  driverFerrule.position.y=.84
  const driverHandle=new T.Mesh(new T.LatheGeometry([
    new T.Vector2(.068,0),new T.Vector2(.105,.12),new T.Vector2(.115,.46),
    new T.Vector2(.095,.72),new T.Vector2(.055,.8),new T.Vector2(0,.82)
  ],20),walnut)
  driverHandle.position.y=.89
  driver.add(driverTip,driverShaft,driverFerrule,driverHandle)
  driver.visible=false
  root.add(driver)

  const hexGeo=new T.CylinderGeometry(.062,.062,.17,6)
  const screwHeadGeo=new T.CylinderGeometry(.056,.056,.046,16)
  const washerGeo=new T.CylinderGeometry(.078,.078,.016,16)
  const shankGeo=new T.CylinderGeometry(.028,.028,.22,10)
  const pinRingGeo=new T.TorusGeometry(.055,.014,8,16)

  function part(name,stage,hint,why,x,y,z,needs=[],dir=[0,.9,0],focus=null,opts={}){
    const g=group(root,x,y,z)
    const entry={name,stage,hint,why,g,needs,dir,base:[x,y,z],screws:[],wires:[],couplings:[],focus,spinSeat:!!opts.spinSeat}
    parts.push(entry)
    return entry
  }

  function shell(m){shells.push(m);return m}
  function dimmable(m){structureMats.push(m);return m}

  function addMesh(p,geo,m,x=0,y=0,z=0,shadow=true){
    const o=new T.Mesh(geo,m)
    o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true
    p.add(o);return o
  }

  function lathe(p,m,pts,segs=48,x=0,y=0,z=0,side=T.FrontSide){
    const matUse=side===T.DoubleSide?(m.isMaterial?m:mat(m)):m
    if(side===T.DoubleSide&&matUse.isMaterial)matUse.side=T.DoubleSide
    const g=new T.LatheGeometry(pts.map(([r,h])=>new T.Vector2(r,h)),segs)
    return addMesh(p,g,matUse,x,y,z)
  }

  function torus(p,m,r,tube,x=0,y=0,z=0,rx=Math.PI/2,ry=0){
    const o=addMesh(p,new T.TorusGeometry(r,tube,14,48),m,x,y,z)
    o.rotation.set(rx,ry,0);return o
  }

  function standoff(p,x,y,z,axis='z'){
    const o=addMesh(p,hexGeo,brass,x,y,z)
    if(axis==='z')o.rotation.x=Math.PI/2
    if(axis==='x')o.rotation.z=Math.PI/2
    return o
  }

  // Interactive slotted Phillips M3 screw that starts backed-out and spins flush when tightened.
  function interactiveScrew(entry,x,y,z,axis='z',label='M3 screw'){
    const g=group(entry.g,x,y,z)
    if(axis==='x')g.rotation.z=-Math.PI/2
    if(axis==='z')g.rotation.x=Math.PI/2
    addMesh(g,washerGeo,brass,0,0,0,false)
    const head=group(g,0,0,0)
    addMesh(head,shankGeo,steel,0,-.09,0,false)
    addMesh(head,screwHeadGeo,steel,0,.03,0)
    box(head,black,0,.054,0,.068,.01,.015)
    box(head,black,0,.054,0,.015,.01,.068)
    const rec={group:g,head,axis,label,rest:new T.Vector3(x,y,z),out:.28}
    entry.screws.push(rec)
    return rec
  }

  function plug(p,x,y,z,pins=3,rotY=0){
    const g=group(p,x,y,z,rotY)
    box(g,rubber,0,0,0,.055*pins+.03,.13,.07,.012)
    for(let i=0;i<pins;i++){
      const ox=(i-(pins-1)/2)*.052
      box(g,steel,ox,.02,.036,.022,.045,.008)
    }
    return g
  }

  function axialResistor(wg,x,y,z,rotZ=Math.PI/3){
    const body=cyl(wg,0xd9af77,x,y,z,.052,.28);body.rotation.z=rotZ
    const c=Math.cos(rotZ-Math.PI/2),s=Math.sin(rotZ-Math.PI/2)
    for(const [o,col] of [[-.07,0xb42b19],[-.01,0xb42b19],[.05,0x694326],[.1,0xeab94e]]){
      cyl(wg,col,x+o*c,y+o*s,z,.056,.028).rotation.z=rotZ
    }
  }

  function pcbUno(p,rx=Math.PI/2,ry=0,rz=0,scale=.205){
    const pcb=uno.clone()
    pcb.position.set(0,0,0)
    pcb.rotation.set(rx,ry,rz)
    pcb.scale.setScalar(scale)
    p.add(pcb)
    return pcb
  }

  // Individually connectable 3D internal wire lead belonging to a part, with dashed 3D route guide & progressive draw support
  function internalWire(entry,{id:wid,color,hex,from,to,role,points,extras,signalKind='power'}){
    const wg=group(entry.g)
    const tubeMesh=wire(wg,hex,.024,...points)
    const extrasGroup=group(wg)
    if(extras)extras(extrasGroup)
    const localPts=points.map(([x,y,z])=>new T.Vector3(x,y,z))
    const localCurve=new T.CatmullRomCurve3(localPts)
    const worldPts=points.map(([x,y,z])=>new T.Vector3(x+entry.base[0],y+entry.base[1],z+entry.base[2]))
    const curve=new T.CatmullRomCurve3(worldPts)
    const startLocal=localPts[0]
    const endLocal=localPts[localPts.length-1]
    // Subtle terminal socket indicators + dashed 3D routing preview so players see exact internal path
    const pinMat=new T.MeshBasicMaterial({color:hex,transparent:true,opacity:.9})
    const startPin=new T.Mesh(pinRingGeo,pinMat)
    startPin.position.copy(startLocal);startPin.visible=false
    const endPin=new T.Mesh(pinRingGeo,pinMat)
    endPin.position.copy(endLocal);endPin.visible=false
    const guideGeo=new T.BufferGeometry().setFromPoints(localCurve.getPoints(28))
    const guideLine=new T.Line(guideGeo,new T.LineDashedMaterial({color:hex,dashSize:.07,gapSize:.05,transparent:true,opacity:.78}))
    guideLine.computeLineDistances()
    guideLine.visible=false
    entry.g.add(startPin,endPin,guideLine)
    const totalCount=tubeMesh.geometry.index?tubeMesh.geometry.index.count:tubeMesh.geometry.attributes.position.count
    const rec={
      id:wid,color,hex:'#'+hex.toString(16).padStart(6,'0'),from,to,role,signalKind,
      mesh:wg,tubeMesh,extrasGroup,totalCount,guideLine,curve,startPin,endPin,
      startPt:worldPts[0],endPt:worldPts[worldPts.length-1]
    }
    entry.wires.push(rec)
    return rec
  }

  function mechanicalCoupling(entry,{id:cid,label,from,to,role,anchor}){
    const rec={id:cid,label,from,to,role,anchor:anchor.clone()}
    entry.couplings.push(rec)
    return rec
  }

  function badge(p,text,x,y,z,w,h,bg='#d8b06a',fg='#2a1d11'){
    const c=document.createElement('canvas');c.width=256;c.height=64
    const ctx=c.getContext('2d')
    ctx.fillStyle=bg;ctx.fillRect(0,0,256,64)
    ctx.strokeStyle=fg;ctx.lineWidth=4;ctx.strokeRect(5,5,246,54)
    ctx.fillStyle=fg;ctx.font='bold 24px monospace';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillText(text,128,33)
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
    return addMesh(p,new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:tex,metalness:.35,roughness:.4}),x,y,z,false)
  }

  let motion=()=>{},effect=()=>{},sensorCurve=null,actuatorCurve=null,coupled=true
  let setServoLimit=()=>{},setProbeDepth=()=>{}
  let onCoupledChange=()=>{}
  let supply=trimSupply(500),trimTarget=null

  if(id==='night-light'){
    const shellTeal=shell(teal.clone()),shadeTeal=shell(teal.clone()),baseMetal=dimmable(darkMetal.clone())

    const p0=part('Weighted base','CHASSIS',
      'Place the weighted steel base and four hex standoffs on the mat.',
      'A heavy base lowers the center of gravity so the lamp stays upright, and brass standoffs lift the Uno off metal so pins never short.',
      0,0,0,[],[0,1,0])
    const basePlate=p0.g
    cyl(basePlate,rubber,0,.038,0,1.59,.076)
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2+Math.PI/4
      cyl(basePlate,rubber,Math.cos(a)*1.28,.018,Math.sin(a)*1.28,.21,.045)
    }
    lathe(basePlate,baseMetal,[[1.56,.07],[1.54,.19],[1.44,.25],[1.36,.36],[0,.36]],56)
    torus(basePlate,brass,1.51,.038,0,.2,0)
    torus(basePlate,copper,1.39,.024,0,.35,0)
    cyl(basePlate,baseMetal,1.12,.38,.62,.2,.08)
    cyl(basePlate,brass,1.12,.45,.62,.15,.12)
    torus(basePlate,copper,.152,.018,1.12,.48,.62)
    box(basePlate,cream,1.12,.52,.7,.032,.02,.09)
    // The rear barrel plug and the front trim spindle share a service axis.
    const trimX=-.62,trimY=1.04
    const jack=group(basePlate,trimX,trimY,-.74)
    box(jack,rubber,0,0,.18,.32,.32,.32,.025)
    lathe(jack,steel,[[.13,-.04],[.13,.06],[.092,.06],[.092,0]],32).rotation.x=-Math.PI/2
    torus(jack,brass,.145,.024,0,0,-.024,0)
    cyl(jack,rubber,0,0,-.21,.108,.3).rotation.x=Math.PI/2
    for(let k=0;k<4;k++)cyl(jack,rubber,0,0,-.37-k*.045,.094-k*.01,.047).rotation.x=Math.PI/2
    wire(jack,0x2c241e,.045,[0,0,-.5],[0,-.08,-.88],[.12,-.88,-1.33],[.84,-.97,-1.64],[1.91,-.97,-1.45])
    box(basePlate,rubber,1.6,.16,-2.19,.67,.31,.49,.06).name='9 V battery pack'
    badge(basePlate,'9 V DC',1.6,.318,-2.19,.48,.18).rotation.x=-Math.PI/2
    box(basePlate,copper,1.92,.16,-2.19,.105,.312,.49,.025)
    box(basePlate,baseMetal,0,1.06,-.31,1.74,1.38,.1,.04)
    for(const a of [-.74,.74])for(const b of [-.56,.56])standoff(basePlate,a,1.06+b,-.24,'z')
    // Factory-fitted buck board: soldered input pair, shielded coil and output pads.
    const buck=group(basePlate,trimX,trimY,.42)
    box(buck,0x145440,0,0,0,.54,.94,.046,.015)
    for(const x of [-.19,.19]){
      box(buck,brass,x,-.56,0,.065,.24,.07)
      cyl(buck,steel,x,-.43,.03,.028,.024).rotation.x=Math.PI/2
    }
    box(buck,darkMetal,-.09,-.268,.086,.22,.188,.13,.018)
    badge(buck,'330',-.09,-.268,.153,.17,.105,'#393d3d','#eee6cc')
    cyl(buck,rubber,.13,-.265,.113,.082,.18).rotation.x=Math.PI/2
    cyl(buck,steel,.13,-.265,.206,.077,.01).rotation.x=Math.PI/2
    for(const a of [-1,1])box(buck,darkMetal,.13,-.265,.213,.092,.006,.003).rotation.z=a*.78
    for(const y of [.233,.296,.359])box(buck,steel,0,y,.04,.22,.025,.026)
    box(buck,black,0,.295,.062,.13,.21,.065,.012)
    for(const side of [-1,1]){
      const x=.195*side,red=side>0,color=red?0xe44024:0x241e1a
      for(const [y,label] of [[-.39,'IN'],[.405,'OUT']]){
        torus(buck,gold,.032,.011,x,y,.026,0)
        cyl(buck,steel,x,y,.026,.024,.068).rotation.x=Math.PI/2
        badge(buck,label+(red?'+':'−'),x,y>0?.302:-.435,.026,.128,.066,'#145440','#fff6da')
      }
      // Route around the edge of the steel backplate, not through the Uno.
      const edge=-.93+side*.026
      wire(basePlate,color,.019,[trimX+side*.1,trimY,-.42],[edge,.89,-.43],[edge,.68,-.22],
        [edge,.61,.23],[trimX+x,.65,.41])
    }
    box(buck,0x216bc2,0,0,.144,.32,.312,.246,.025)
    torus(buck,steel,.128,.012,0,0,.27,0)
    // The dark floor of the slot doubles as a full-diameter raycast target.
    trimTarget=addMesh(buck,new T.CircleGeometry(.111,40),darkMetal,0,0,.295)
    trimTarget.name='5 V trim'
    for(const sign of [-1,1]){
      const half=new T.Shape()
      half.absarc(0,0,.11,.15,Math.PI-.15,false)
      half.closePath()
      addMesh(trimTarget,new T.ExtrudeGeometry(half,{depth:.021,bevelSize:.003,bevelThickness:.003,bevelSegments:1}),gold).rotation.z=sign>0?0:Math.PI
    }
    // Fade the light into the cutting mat rather than painting a hard disc.
    const size=96,pixels=new Uint8Array(size*size*4).fill(255)
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const radius=Math.hypot(x-47.5,y-47.5)/47.5
      const fade=T.MathUtils.smoothstep(radius,.3,1)
      pixels[(y*size+x)*4+3]=Math.round(255*(1-fade)**2)
    }
    poolMat.map=new T.DataTexture(pixels,size,size)
    poolMat.map.magFilter=poolMat.map.minFilter=T.LinearFilter
    poolMat.map.needsUpdate=true
    poolMat.blending=T.AdditiveBlending
    const pool=new T.Mesh(new T.CircleGeometry(3.45,64),poolMat)
    pool.name='desk falloff'
    pool.rotation.x=-Math.PI/2;pool.position.y=.014;basePlate.add(pool)

    const p1=part('Uno R3 board','ELECTRONICS',
      'Seat the Uno R3 onto the brass standoffs, then tighten all 4 M3 screws.',
      'Tightening all four corner screws locks the PCB mechanically so plugging wires or moving the lamp never flexes the solder joints.',
      0,1.06,-.24,[0],[0,0,.95],{angle:-.18,tilt:.26})
    pcbUno(p1.g,Math.PI/2,0,0,.205)
    // Right-angle USB boot seated in the Uno's left edge connector.
    box(p1.g,rubber,-.826,.23,.197,.15,.19,.19,.024)
    for(const side of [-1,1]){
      const x=trimX+.195*side
      wire(p1.g,side>0?0xe44024:0x241e1a,.018,[x,.385,.66],[x,.44,.53],
        [-.83+side*.028,.41,.4],[-.83+side*.028,.23,.28])
    }
    for(const [a,b,lbl] of [[-.74,.56,'Top-left M3'],[.74,.56,'Top-right M3'],[-.74,-.56,'Bottom-left M3'],[.74,-.56,'Bottom-right M3']]){
      interactiveScrew(p1,a,b,.085,'z',lbl)
    }

    const p2=part('Brass stem','MECHANICS',
      'Thread the hollow brass gooseneck conduit into the rear collar.',
      'Install the hollow metal gooseneck before wiring — it supports the overhead shade and acts as a real internal conduit for the D9 LED leads.',
      0,1.6,-.58,[0],[0,1.1,0],null,{spinSeat:true})
    const stem=p2.g
    cyl(stem,teal,0,-1.08,0,.37,.28)
    cyl(stem,brass,0,-.88,0,.26,.14)
    torus(stem,copper,.26,.026,0,-.84,0)
    torus(stem,copper,.22,.024,0,-.75,0)
    cyl(stem,brass,0,.02,0,.138,2.3)
    torus(stem,copper,.16,.028,0,.78,0)
    wire(stem,brass,.138,[0,1.02,0],[0,1.34,.04],[0,1.38,.58])
    lathe(stem,brass,[[.16,1.18],[.26,1.22],[.26,1.38],[.21,1.42],[.14,1.42]],36,0,0,.58)
    torus(stem,copper,.265,.022,0,1.26,.58)

    const p3=part('Power & LED harness','WIRING',
      'Seat the terminal block, then route 5V, GND, D9 (220Ω → LED+), and LED cathode return up the brass stem.',
      'Wire power, ground, and the current-limited D9 LED loop through the hollow brass conduit. The 220Ω resistor limits current so the LED never burns out.',
      0,1.06,-.24,[1,2],[0,.7,.6],{angle:-.26,tilt:.3})
    box(p3.g,0x1d704a,-.12,.68,-.22,.36,.16,.18,.02)
    for(const ox of [-.1,0,.1])cyl(p3.g,brass,-.12+ox,.77,-.22,.032,.03)
    internalWire(p3,{
      id:'pwr',color:'Red',hex:0xf34222,from:'Uno 5V',to:'Sensor 5V bus',signalKind:'power',
      role:'Feeds regulated 5V to the terminal block for the light sensor.',
      points:[[.42,.42,.12],[.66,.64,.22],[.22,.7,-.18],[0,.58,-.34]],
      extras:wg=>plug(wg,.42,.42,.12,1)
    })
    internalWire(p3,{
      id:'gnd',color:'Black',hex:0x251c1a,from:'Uno GND',to:'Common GND bus',signalKind:'ground',
      role:'Establishes a shared 0V reference for both the sensor and the LED.',
      points:[[.36,.42,.12],[.6,.64,.22],[.16,.7,-.18],[-.05,.58,-.34]]
    })
    const ledWire=internalWire(p3,{
      id:'led',color:'Green',hex:0x2f8f5b,from:'Uno D9',to:'220Ω → LED Anode (+)',signalKind:'actuator',
      role:'Carries 5V from digitalWrite(9, HIGH) through the 220Ω resistor up the stem to the LED anode.',
      points:[[-.42,.38,.12],[-.54,.65,.04],[-.18,.74,-.28],[0,.64,-.34],[0,1.72,-.34],[0,1.98,.24]],
      extras:wg=>{
        plug(wg,-.42,.38,.12,2)
        axialResistor(wg,-.46,.56,.08,Math.PI/3)
      }
    })
    internalWire(p3,{
      id:'lret',color:'Grey',hex:0x767c85,from:'LED Cathode (−)',to:'Common GND bus',signalKind:'ground',
      role:'Completes the LED current loop from the bulb cathode down the stem back to Uno GND.',
      points:[[.08,1.98,.24],[.08,1.72,-.34],[.08,.64,-.34],[-.08,.68,-.22]]
    })
    actuatorCurve=ledWire.curve

    const p4=part('Vented housing','ENCLOSURE',
      'Lower the vented aluminum shell over the wired electronics.',
      'Cooling louvers vent heat from the voltage regulator while leaving the front optical port open for the LDR bezel.',
      0,1.12,0,[1,2,3],[0,1.1,0])
    const cover=p4.g
    // Hollow case with drilled faceplates, leaving both service ports clear.
    const panel=new T.Shape()
    panel.moveTo(-.89,-.71).lineTo(.89,-.71).quadraticCurveTo(1.01,-.71,1.01,-.59)
    panel.lineTo(1.01,.59).quadraticCurveTo(1.01,.71,.89,.71)
    panel.lineTo(-.89,.71).quadraticCurveTo(-1.01,.71,-1.01,.59)
    panel.lineTo(-1.01,-.59).quadraticCurveTo(-1.01,-.71,-.89,-.71)
    const port=new T.Path(),portY=trimY-p4.base[1]
    port.absarc(trimX,portY,.18,0,Math.PI*2,true)
    panel.holes.push(port)
    const face=new T.ExtrudeGeometry(panel,{depth:.03,bevelThickness:.01,bevelSize:.01,bevelSegments:2})
    for(const sign of [-1,1]){
      addMesh(cover,face,shellTeal,0,0,sign*.715-.015)
      box(cover,shellTeal,sign*1.005,0,0,.05,1.36,1.41,.024)
      box(cover,shellTeal,0,sign*.67,0,1.98,.12,1.41,.055)
    }
    torus(cover,brass,.182,.016,trimX,portY,.744,0)
    badge(cover,'−  5 V  +',trimX,portY+.254,.745,.46,.105,'#164e4a','#ffe6ac')
    badge(cover,'9 V DC',trimX,portY+.26,-.745,.44,.12).rotation.y=Math.PI
    box(cover,darkMetal,0,.44,.725,1.52,.36,.04,.02)
    for(let i=-3;i<=3;i++)box(cover,brass,i*.19,.44,.745,.055,.28,.025,.008)
    for(const x of [-1.03,1.03]){
      box(cover,darkMetal,x,0,0,.03,.76,1.02,.015)
      for(let j=-2;j<=2;j++)box(cover,copper,x+(x>0?.018:-.018),j*.14,0,.024,.045,.9,.008)
    }
    for(const sign of [-1,1]){
      box(cover,brass,0,-.58,sign*.74,2.1,.08,.04,.018)
      box(cover,brass,sign*1.03,-.58,0,.04,.08,1.48,.018)
    }
    cyl(cover,darkMetal,0,-.12,.73,.3,.05).rotation.x=Math.PI/2
    cyl(cover,steel,.7,-.36,.74,.075,.04).rotation.x=Math.PI/2
    cyl(cover,statusLed,.7,-.36,.76,.048,.04).rotation.x=Math.PI/2
    badge(cover,'NIGHT LIGHT · 01',-.38,-.44,.745,.82,.18)

    const p5=part('LDR sensor bezel','OPTICS',
      `Seat the LDR bezel in the front window, then wire LDR AO → Uno ${pin}.`,
      `Mounting the photoresistor outward through the front bezel keeps it reading room light instead of its own bulb; plugging AO into ${pin} delivers the voltage read by analogRead(${pin}).`,
      0,1.0,.74,[3,4],[0,0,.9],{angle:-.22,tilt:.24})
    const sensor=p5.g
    const cell=photo.clone();sensor.add(cell);cell.rotation.x=Math.PI/2;cell.scale.setScalar(.48);cell.position.set(0,-.134,-.34)
    cyl(sensor,brass,0,0,.035,.31,.11).rotation.x=Math.PI/2
    torus(sensor,copper,.3,.024,0,0,.075,0)
    cyl(sensor,steel,0,0,.08,.25,.03).rotation.x=Math.PI/2
    cyl(sensor,clearLens,0,0,.09,.22,.018).rotation.x=Math.PI/2
    for(const sx of [-.27,.27])cyl(sensor,steel,sx,0,.095,.022,.02).rotation.x=Math.PI/2
    const ldrSig=internalWire(p5,{
      id:'sig',color:'Yellow',hex:0xffb614,from:'LDR AO',to:`Uno ${pin}`,signalKind:'sensor',
      role:`Carries the analog brightness voltage into analogRead(${pin}).`,
      points:[[0,-.08,-.32],[.26,.12,-.52],[.48,.48,-.86]]
    })
    sensorCurve=ldrSig.curve

    const p6=part('LED diffuser','OPTICS',
      'Screw the finned LED emitter and frosted globe into the brass socket.',
      'Radial aluminum fins dissipate LED heat while the frosted borosilicate globe softens a harsh point emitter into gentle bedside light.',
      0,3.11,0,[2,3],[0,-.8,0],null,{spinSeat:true})
    const bulb=p6.g
    cyl(bulb,brass,0,-.34,0,.22,.16)
    for(let k=0;k<3;k++)torus(bulb,copper,.22,.015,0,-.39+k*.05,0)
    cyl(bulb,darkMetal,0,-.22,0,.28,.12)
    cyl(bulb,steel,0,-.14,0,.35,.06)
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6
      const fin=box(bulb,steel,Math.cos(a)*.31,-.14,Math.sin(a)*.31,.11,.055,.026)
      fin.rotation.y=-a
    }
    cyl(bulb,porcelain,0,-.06,0,.1,.08)
    addMesh(bulb,new T.TorusGeometry(.14,.024,12,28,Math.PI),filament,0,.04,0,false)
    addMesh(bulb,new T.CylinderGeometry(.045,.045,.22,12),filament,0,.03,0,false)
    lathe(bulb,glass,[[.24,-.12],[.31,0],[.46,.14],[.52,.3],[.48,.46],[.34,.58],[.15,.64],[0,.66]],40,0,-.28,0)
    light.position.y=-.36;bulb.add(light)

    const p7=part('Enamel shade','ENCLOSURE',
      'Lower the spun enamel shade over the bulb and tighten the finial.',
      'The white porcelain inner reflector directs light downward onto the desk and shields the LDR sensor below from direct glare.',
      0,3.18,0,[6],[0,1.1,0],null,{spinSeat:true})
    const shade=p7.g
    const shadePts=[[1.64,0],[1.56,.26],[1.36,.58],[1.06,.88],[.72,1.1],[.42,1.22],[.26,1.26]]
    lathe(shade,shadeTeal,shadePts,56)
    const innerPts=shadePts.slice().reverse().map(([r,y])=>[Math.max(.22,r-.05),Math.max(.02,y-.03)])
    lathe(shade,shell(porcelain.clone()),innerPts,48,0,0,0,T.DoubleSide)
    torus(shade,brass,1.64,.045,0,0,0)
    const lip=shell(porcelain.clone())
    lathe(shade,lip,[[1.6,0],[1.54,-.075],[1.25,-.13],[.82,-.19],[.34,-.22]],56,0,0,0,T.DoubleSide)
    lathe(shade,brass,[[.32,1.22],[.3,1.36],[.2,1.42],[.12,1.44]],36)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      cyl(shade,black,Math.cos(a)*.29,1.3,Math.sin(a)*.29,.028,.05).rotation.set(Math.PI/2,0,a)
    }
    lathe(shade,copper,[[.13,1.44],[.16,1.5],[.07,1.57],[.11,1.64],[0,1.7]],28)

    motion=v=>{
      filament.emissiveIntensity=v*5.2
      glass.emissive.set(0xffaa38);glass.emissiveIntensity=v*1.45
      lip.emissive.set(0xffac43);lip.emissiveIntensity=v*1.9
      poolMat.opacity=v*.72
    }
  }else if(id==='plant-alert'){
    const clay=dimmable(mat(0xc05a30,.04,.74)),saucerMat=dimmable(mat(0x9a4321,.08,.52))
    const coverTeal=shell(teal.clone()),soilMat=mat(0x5a321d,.05,.88)

    const p0=part('Terracotta pot','CHASSIS',
      'Set the lathed terracotta planter onto its glazed drip saucer.',
      'Porous terracotta lets plant roots breathe while the glazed saucer catches excess irrigation water away from the electronics.',
      0,0,0,[],[0,1,0])
    const pot=p0.g
    lathe(pot,saucerMat,[[0,0],[1.36,0],[1.56,.06],[1.62,.2],[1.54,.21],[1.36,.07],[0,.07]],48)
    lathe(pot,clay,[[1.18,.07],[1.24,.45],[1.36,1.02],[1.5,1.55],[1.57,1.76],[1.69,1.82],[1.72,2.04],[1.62,2.1],[1.5,2.05]],56)
    lathe(pot,clay,[[1.5,2.05],[1.47,1.96],[1.09,.18],[0,.18]],56)
    torus(pot,saucerMat,1.585,.028,0,.19,0)
    for(const y of [.46,.54,.62])torus(pot,clay,1.24+(y-.45)*.21,.016,0,y,0)
    torus(pot,cream,1.54,.042,0,1.66,0)
    torus(pot,copper,1.56,.02,0,1.74,0)
    cyl(pot,0x381c14,0,2.04,0,1.49,.025)
    for(const a of [-.52,.52])cyl(pot,brass,a,.96,1.38,.09,.12).rotation.x=Math.PI/2

    const p1=part('Electronics bay','ENCLOSURE',
      'Clamp the weatherproof rear housing with neoprene gasket onto the pot.',
      'Keeping the Uno outside the pot behind a rubber gasket prevents wet soil and watering splashes from corroding the circuit.',
      0,.96,1.48,[0],[0,0,1])
    const bay=p1.g
    box(bay,teal,0,0,0,1.9,1.5,.22,.08)
    for(const x of [-.84,.84])box(bay,darkMetal,x,0,-.1,.12,1.1,.16,.03)
    box(bay,rubber,0,0,.12,1.82,1.42,.06,.04)
    cyl(bay,rubber,.5,.78,.38,.125,.14)
    addMesh(bay,new T.CylinderGeometry(.115,.115,.075,6),brass,.5,.86,.38)
    torus(bay,rubber,.086,.019,.5,.9,.38)
    for(const a of [-.74,.74])for(const b of [-.56,.56])standoff(bay,a,b,.14,'z')

    const p2=part('Uno R3 board','ELECTRONICS',
      'Mount the Uno R3 onto the bay standoffs and tighten all 4 M3 screws.',
      'Four standoffs isolate the board from condensation inside the shell while screws hold it firmly in place.',
      0,.96,1.6,[1],[0,0,.9],{angle:-.18,tilt:.26})
    pcbUno(p2.g,Math.PI/2,0,0,.205)
    for(const [a,b,lbl] of [[-.74,.56,'Top-left M3'],[.74,.56,'Top-right M3'],[-.74,-.56,'Bottom-left M3'],[.74,-.56,'Bottom-right M3']]){
      interactiveScrew(p2,a,b,.085,'z',lbl)
    }

    const p3=part('LED & wiring','WIRING',
      'Mount the D6 alert beacon and wire 5V, GND, D6 (220Ω → LED+), and LED cathode return.',
      'The 220Ω series resistor protects the amber warning LED when D6 goes HIGH, and the grey cathode return closes the loop back to Uno GND.',
      0,.96,1.82,[2],[0,0,.85],{angle:-.2,tilt:.28})
    box(p3.g,0x16684f,0,0,.14,.42,.42,.06,.02)
    cyl(p3.g,steel,0,0,.22,.29,.14).rotation.x=Math.PI/2
    torus(p3.g,brass,.26,.022,0,0,.27,0)
    addMesh(p3.g,new T.SphereGeometry(.21,28,20,0,Math.PI*2,0,Math.PI/2),lens,0,0,.28).rotation.x=Math.PI/2
    light.position.z=.5;p3.g.add(light)
    internalWire(p3,{
      id:'pwr',color:'Red',hex:0xf34222,from:'Uno 5V',to:'Probe 5V gland',signalKind:'power',
      role:'Routes 5V excitation power up to the sealed cable gland for the moisture probe.',
      points:[[-.45,.34,-.18],[-.15,.44,-.14],[.45,.58,.04],[.45,.78,.04]],
      extras:wg=>plug(wg,-.45,.34,-.18,3)
    })
    internalWire(p3,{
      id:'gnd',color:'Black',hex:0x251c1a,from:'Uno GND',to:'Probe GND gland',signalKind:'ground',
      role:'Shares the 0V reference between the Uno and moisture probe.',
      points:[[-.49,.34,-.18],[-.18,.38,-.14],[.5,.54,.04],[.5,.78,.04]]
    })
    const alertWire=internalWire(p3,{
      id:'out',color:'Green',hex:0x2f8f5b,from:'Uno D6',to:'220Ω → LED Anode (+)',signalKind:'actuator',
      role:'Carries 5V from digitalWrite(6, HIGH) through the 220Ω resistor to light the dry-soil beacon.',
      points:[[-.45,.34,-.18],[-.22,.16,-.06],[0,0,.18],[0,0,.28]],
      extras:wg=>axialResistor(wg,-.26,.18,-.07,-Math.PI/4)
    })
    internalWire(p3,{
      id:'lret',color:'Grey',hex:0x767c85,from:'LED Cathode (−)',to:'Uno GND',signalKind:'ground',
      role:'Explicit LED cathode return wire completing the D6 → 220Ω → LED → GND current loop.',
      points:[[0,-.08,.18],[-.24,-.04,-.06],[-.49,.26,-.18]]
    })
    actuatorCurve=alertWire.curve

    const p4=part('Potting soil','CHASSIS',
      'Fill the terracotta rim with aerated potting soil and perlite.',
      'Wet soil conducts electricity far better than dry soil — that physical conductivity shift is what the moisture probe measures.',
      0,2.08,0,[0],[0,1,0])
    const soil=p4.g
    lathe(soil,soilMat,[[0,-.04],[1.49,-.04],[1.49,.06],[1.15,.13],[.65,.18],[0,.2]],64).name='loam'
    const crumbs=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),mat(0xffffff,0,.96),230)
    const grain=new T.Object3D()
    for(let i=0;i<crumbs.count;i++){
      const r=Math.sqrt(i/crumbs.count)*1.46,a=i*2.39996,s=.016+.01*(i%5)
      grain.position.set(Math.cos(a)*r,.2-.06*r*r,Math.sin(a)*r)
      grain.rotation.set(a,i,0);grain.scale.set(s*1.3,s*.67,s);grain.updateMatrix()
      crumbs.setMatrixAt(i,grain.matrix)
      crumbs.setColorAt(i,new T.Color([0xe4d8bb,0x68371e,0x92603a,0x412616,0x512c13,0x875231][i%6]))
    }
    soil.add(crumbs)
    const dry=new T.Color(0x97613c),wetColor=new T.Color(0x311c13)

    const p5=part('Seedling','BOTANICAL',
      'Plant the rooted seedling into the center of the soil.',
      'Healthy roots sit near the middle of the pot — place the moisture probe nearby so you sample root-zone water, not just surface dust.',
      0,2.2,-.22,[4],[0,1,0])
    const plant=p5.g
    seedling(plant,{group,mat,wire,addMesh})
    const flower=group(plant,.06,1.16,.12)
    addMesh(flower,new T.SphereGeometry(.11,16,14),mat(0xe89b32,.05,.45),0,0,0)
    const petalMat=mat(0xffe194,.04,.42)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      const pet=addMesh(flower,new T.SphereGeometry(.095,12,10),petalMat,Math.cos(a)*.12,0,Math.sin(a)*.12)
      pet.scale.set(1.2,.45,.8);pet.rotation.y=-a
    }
    const dropMat=new T.MeshStandardMaterial({color:0x6ad8fa,roughness:.12,metalness:.1,transparent:true,opacity:0})
    const drops=Array.from({length:8},(_,i)=>{
      const d=new T.Mesh(new T.SphereGeometry(.072,12,10),dropMat)
      d.scale.y=1.5
      d.position.set(Math.cos(i*.9)*.56,1.7+(i%3)*.32,Math.sin(i*.9)*.56+.22)
      plant.add(d);return d
    })

    const p6=part('Moisture probe','SENSING',
      `Push the gold-plated moisture fork into the soil, then wire Probe AO → Uno ${pin}.`,
      `Gold-plated tines resist soil electrolysis. Connecting its yellow AO lead to ${pin} feeds live soil voltage directly into analogRead(${pin}).`,
      .82,2.38,.86,[4,3],[0,1,0],{angle:-.35,tilt:.34})
    const probe=p6.g
    const fork=group(probe)
    moistureFork(fork,{box,cyl,mat,wire,torus,badge,steel,gold,black,addMesh})
    // Three leads leave the solder pads, loop over the lip and enter the gland.
    const route=(i,lift)=>{
      const x=i*.19,d=i*.05
      return [[x,.47+lift,.05],[x,.57+lift,.16],[x*.7,.5+lift,.47],
        [-.13+d,.17+lift*.52,.91],[-.32+d,-.13,.998],[-.32+d,-.64,1]]
    }
    const fixed=[-1,0].map(i=>wire(probe,i===0?0x251c1a:0xf34222,.02,...route(i,0)))
    const signalPath=lift=>[...route(1,lift),[-.36,-.87,.9],[-1.23,-1.08,.78]]
    const probeSig=internalWire(p6,{
      id:'sig',color:'Yellow',hex:0xffb614,from:'Probe AO',to:`Uno ${pin}`,signalKind:'sensor',
      role:`Feeds the soil moisture voltage into analogRead(${pin}).`,
      points:signalPath(0)
    })
    sensorCurve=probeSig.curve
    setProbeDepth=(percent=100)=>{
      const depth=T.MathUtils.clamp(Number.isFinite(percent)?percent:100,0,100)
      const lift=1-depth/100
      if(fork.position.y===lift)return depth
      fork.position.y=lift
      const reshape=(mesh,points)=>{
        const path=new T.CatmullRomCurve3(points.map(pt=>new T.Vector3(...pt)))
        const {tubularSegments,radius,radialSegments}=mesh.geometry.parameters
        const draw={...mesh.geometry.drawRange}
        mesh.geometry.dispose()
        mesh.geometry=new T.TubeGeometry(path,tubularSegments,radius,radialSegments)
        mesh.geometry.setDrawRange(draw.start,draw.count)
        return path
      }
      fixed.forEach((mesh,i)=>reshape(mesh,route(i-1,lift)))
      const path=reshape(probeSig.tubeMesh,signalPath(lift))
      probeSig.startPin.position.copy(path.points[0])
      path.points.forEach((pt,i)=>sensorCurve.points[i].copy(pt).add(new T.Vector3(...p6.base)))
      sensorCurve.updateArcLengths()
      const guide=probeSig.guideLine
      guide.geometry.setFromPoints(path.getPoints(28));guide.geometry.computeBoundingSphere()
      guide.computeLineDistances()
      return depth
    }

    const p7=part('Splash faceplate','ENCLOSURE',
      'Close the splashproof faceplate and tighten all 4 corner screws.',
      'Tightening all four corner screws compresses the neoprene gasket evenly only after the LED and moisture probe wires are secured.',
      0,.96,1.88,[3,6],[0,0,.95],{angle:-.18,tilt:.26})
    const cover=p7.g
    box(cover,coverTeal,0,0,-.06,1.9,1.5,.42,.1)
    badge(cover,'DRY  ◄ · ►  WET',0,-.48,.16,1.18,.22,'#f2dfb5','#2b2118')
    cyl(cover,brass,0,0,.17,.33,.09).rotation.x=Math.PI/2
    torus(cover,copper,.31,.022,0,0,.21,0)
    cyl(cover,clearLens,0,0,.21,.25,.02).rotation.x=Math.PI/2
    for(const [a,b,lbl] of [[-.78,.58,'Top-left M3'],[.78,.58,'Top-right M3'],[-.78,-.58,'Bottom-left M3'],[.78,-.58,'Bottom-right M3']]){
      interactiveScrew(p7,a,b,.175,'z',lbl)
    }

    motion=(v,env=500)=>{
      const wet=Math.max(0,Math.min(1,env/1000))
      plant.scale.y=.65+.45*wet
      flower.scale.setScalar(.62+.52*wet)
      soilMat.roughness=.92-.48*wet
      soilMat.color.lerpColors(dry,wetColor,wet)
    }
    effect=t=>{
      dropMat.opacity=t>0&&t<1?Math.sin(t*Math.PI)*.92:0
      drops.forEach((d,i)=>{
        const p=(t*1.45+i*.13)%1
        d.position.y=2.05-p*2.0
      })
    }
  }else{
    const blue=mat(0x356383,.24,.4),slate=dimmable(mat(0x4f7a96,.28,.42))
    const shellBlue=shell(blue.clone()),coverBlue=shell(blue.clone())

    const p0=part('Bin base frame','CHASSIS',
      'Place the weighted base, foot pedal, and structural liner frame on the mat.',
      'Rigid aluminum corner rails keep the lid hinge and side servo bracket aligned so the push-rod never binds while lifting.',
      0,0,0,[],[0,1,0])
    const chassis=p0.g
    box(chassis,rubber,0,.05,0,3.12,.1,2.72,.045)
    for(const x of [-1.46,1.46])for(const z of [-1.26,1.26])box(chassis,darkMetal,x,.14,z,.24,.16,.24,.04)
    box(chassis,darkMetal,0,.17,0,3.02,.2,2.62,.08)
    for(const x of [-.32,.32])box(chassis,steel,x,.14,1.34,.08,.06,.32,.015)
    box(chassis,steel,0,.15,1.48,1.02,.075,.25,.025)
    for(let i=-3;i<=3;i++)box(chassis,rubber,i*.11,.195,1.5,.06,.022,.14,.005)
    for(const x of [-1.34,1.34])for(const z of [-1.14,1.14])box(chassis,steel,x,1.65,z,.11,3.0,.11,.025)
    for(const y of [.9,2.3])box(chassis,iron,0,y,-1.14,2.6,.07,.07,.015)
    const liner=dimmable(mat(0x272c30,.08,.59))
    for(const side of [-1,1]){
      box(chassis,liner,side*1.27,1.8,0,.064,3.04,2.18,.025)
      box(chassis,liner,0,1.8,side*1.066,2.54,3.04,.064,.025)
    }
    for(const x of [-1.22,1.22])torus(chassis,steel,.22,.022,x,3.26,0,0,Math.PI/2)

    const p1=part('Outer bin shell','ENCLOSURE',
      'Lower the fluted outer bin cabinet over the inner frame.',
      'The outer shell creates a dedicated dry electronics bay isolated from the trash liner inside.',
      0,1.79,0,[0],[0,1.1,0])
    const body=p1.g
    for(const x of [-1.42,1.42]){
      box(body,shellBlue,x,0,0,.16,3.19,2.52,.07)
      box(body,darkMetal,x+(x>0?.06:-.06),1.04,0,.06,.24,.94,.02)
      box(body,steel,x+(x>0?.1:-.1),1.06,0,.04,.07,.8,.015)
      for(let k=-2;k<=2;k++)box(body,slate,x+(x>0?.08:-.08),-.25,k*.4,.025,2.05,.07,.01)
    }
    for(const z of [-1.2,1.2])box(body,shellBlue,0,0,z,2.96,3.2,.17,.08)
    for(const side of [-1,1]){
      box(body,steel,side*1.385,1.58,0,.29,.14,2.62,.035)
      box(body,steel,0,1.58,side*1.175,2.5,.14,.27,.035)
    }
    box(body,darkMetal,0,-.57,1.26,1.8,1.4,.12,.04)
    for(const a of [-.74,.74])for(const b of [-.56,.56])standoff(body,a,-.57+b,1.33,'z')

    const p2=part('Uno R3 board','ELECTRONICS',
      'Seat the Uno R3 in the rear service bay and tighten all 4 M3 screws.',
      'Securing the microcontroller stops servo vibrations from shaking jumper wires loose.',
      0,1.22,1.38,[1],[0,0,.95],{angle:-.18,tilt:.26})
    pcbUno(p2.g,Math.PI/2,0,0,.205)
    for(const [a,b,lbl] of [[-.74,.56,'Top-left M3'],[.74,.56,'Top-right M3'],[-.74,-.56,'Bottom-left M3'],[.74,-.56,'Bottom-right M3']]){
      interactiveScrew(p2,a,b,.085,'z',lbl)
    }

    const p3=part('Ultrasonic sensor','SENSING',
      `Mount the HC-SR04 sensor, then wire all 4 pins: VCC, GND, D7 TRIG, and ${pin} ECHO.`,
      `Separate VCC (5V) and GND power the ultrasonic module cleanly; D7 fires a 40 kHz ping and ${pin} times the echo return so readCm(7, ${pin.replace(/^D/,'')}) measures hand distance.`,
      0,2.81,1.33,[1,2],[0,0,.9],{angle:-.16,tilt:.24})
    const eyes=p3.g
    box(eyes,teal,0,0,0,1.98,.88,.2,.05)
    box(eyes,steel,0,.22,.13,.32,.12,.08,.03)
    cyl(eyes,statusLed,0,-.24,.11,.048,.03).rotation.x=Math.PI/2
    for(const x of [-.48,.48]){
      cyl(eyes,steel,x,0,.22,.35,.16).rotation.x=Math.PI/2
      torus(eyes,brass,.33,.022,x,0,.29,0)
      cyl(eyes,black,x,0,.35,.28,.08).rotation.x=Math.PI/2
      cyl(eyes,steel,x,0,.4,.15,.03).rotation.x=Math.PI/2
    }
    plug(eyes,0,-.38,.02,4)
    internalWire(p3,{
      id:'uvcc',color:'Red',hex:0xf34222,from:'Uno 5V',to:'HC-SR04 VCC',signalKind:'power',
      role:'Dedicated 5V supply lead powering the ultrasonic module.',
      points:[[-.09,-.38,-.04],[-.09,-.92,.02],[-.09,-1.35,.06]]
    })
    internalWire(p3,{
      id:'ugnd',color:'Black',hex:0x251c1a,from:'Uno GND',to:'HC-SR04 GND',signalKind:'ground',
      role:'Dedicated 0V ground return completing the sensor power circuit.',
      points:[[-.03,-.38,-.04],[-.03,-.92,.02],[-.03,-1.35,.06]]
    })
    internalWire(p3,{
      id:'trig',color:'Blue',hex:0x3a82c4,from:'Uno D7',to:'HC-SR04 TRIG',signalKind:'sensor',
      role:'Triggers a 10 µs ultrasonic sound burst from the left transducer.',
      points:[[.03,-.38,-.04],[.03,-.92,.02],[.03,-1.35,.06]]
    })
    const echoWire=internalWire(p3,{
      id:'echo',color:'Yellow',hex:0xffb614,from:'HC-SR04 ECHO',to:`Uno ${pin}`,signalKind:'sensor',
      role:`Returns the timed echo pulse to Uno ${pin} for distance calculation.`,
      points:[[.09,-.38,-.04],[.09,-.92,.02],[.09,-1.35,.06]]
    })
    sensorCurve=echoWire.curve
    const pingMat=new T.MeshBasicMaterial({color:0x7fe6ff,transparent:true,opacity:0,side:T.DoubleSide})
    const rings=Array.from({length:3},(_,i)=>{
      const r=new T.Mesh(new T.RingGeometry(.22,.28,32),pingMat)
      r.position.set(0,0,.46+i*.32);eyes.add(r);return r
    })

    // 0.03 scene units/mm. The output axis is directly below the hinge.
    const p4=part('Servo motor & wiring','MECHANICS',
      'Seat the servo motor, bolt both bracket screws, and wire 5V Servo Rail, Common GND, and D5 PWM.',
      'A servo is a geared DC motor with a feedback pot. Bolting its bracket reacts lifting torque; a dedicated 5V rail with common GND avoids Uno brownouts while D5 PWM commands 0° or 80°.',
      1.5,2.5,-1,[1,2],[1,0,0],{angle:-.98,tilt:.26})
    const servo=p4.g
    const resin=new T.MeshStandardMaterial({color:0x1256e5,roughness:.24,transparent:true,opacity:.68})
    const flange=mat(0x163da8,.07,.29),nylon=mat(0xfffdf2,.02,.32)
    const axle=(g,m,x,y,z,r,h)=>{
      const pin=cyl(g,m,x,y,z,r,h);pin.rotation.z=Math.PI/2;return pin
    }
    box(servo,resin,.36,0,0,.72,.69,.36,.026).name='9 g gearbox'
    axle(servo,steel,.26,-.146,0,.141,.45)
    axle(servo,darkMetal,.5,-.146,0,.083,.06)
    for(const [x,y,r] of [[.56,-.116,.108],[.614,.021,.087],[.665,.165,.129]]){
      axle(servo,nylon,x,y,0,r,.048)
      axle(servo,brass,x,y,0,.024,.09)
    }
    for(const x of [.045,.54,.702])box(servo,flange,x,0,0,.026,.7,.365,.01)
    for(const sign of [-1,1]){
      const y=sign*.42
      box(servo,darkMetal,.24,y,0,.48,.134,.31,.016)
      box(servo,flange,.51,sign*.405,0,.066,.186,.36,.015)
      interactiveScrew(p4,.55,y,0,'x',sign>0?'Upper bracket bolt':'Lower bracket bolt')
    }
    badge(servo,'MICRO  9g',.29,.04,.184,.44,.135,'#152858','#ffda7a')
    axle(servo,resin,.75,.165,0,.175,.078)
    const servoShaft=group(servo,.825,.165,0)
    axle(servoShaft,nylon,0,0,0,.078,.09)
    for(let k=0;k<20;k++){
      const a=k*Math.PI/10
      box(servoShaft,nylon,0,.078*Math.cos(a),.078*Math.sin(a),.088,.014,.012).rotation.x=a
    }
    box(servoShaft,darkMetal,.046,.035,0,.005,.066,.014)
    box(servo,rubber,.1,-.36,0,.122,.08,.19,.016)
    // Keep the three conductors together around the front corner to the bay.
    const lead=i=>[[.1,-.39,i*.052],[.156,-.73,.16+i*.052],[.15+i*.052,-1.19,1.52],
      [.12+i*.052,-1.25,2.32+i*.052],[-.24,-1.29,2.49+i*.052],[-.68+i*.06,-1.16,2.48]]
    plug(servo,-.68,-1.16,2.48,3)
    internalWire(p4,{
      id:'svcc',color:'Red',hex:0xf34222,from:'5V Servo Rail',to:'Servo VCC',signalKind:'power',
      role:'Supplies regulated 5V motor current so lifting the lid never resets the Uno.',
      points:lead(0)
    })
    internalWire(p4,{
      id:'sgnd',color:'Brown',hex:0x71351e,from:'Common GND',to:'Servo GND',signalKind:'ground',
      role:'Shared 0V reference between servo power and Uno PWM logic.',
      points:lead(-1)
    })
    const pwmWire=internalWire(p4,{
      id:'spwm',color:'Orange',hex:0xff7c19,from:'Uno D5 (PWM)',to:'Servo Signal',signalKind:'actuator',
      role:'Carries 50 Hz PWM pulses from lidServo.write(0/80) to command shaft angle!',
      points:lead(1).reverse()
    })
    actuatorCurve=pwmWire.curve

    const p5=part('Hinged lid','MECHANICS',
      'Align the twin brass hinge knuckles and rest the lid on the top rim.',
      'A low-friction rear pivot shaft lets the servo lift the lid smoothly around a fixed rear axis, with a side clevis lug ready for the push-rod.',
      0,3.42,-1,[1],[0,1,0])
    const lid=p5.g
    box(lid,cream,0,.17,1,3.16,.34,2.76,.14)
    box(lid,steel,0,.04,1,3.2,.08,2.8,.03)
    for(const x of [-.38,.38])cyl(lid,brass,x,.36,1.1,.06,.16)
    box(lid,brass,0,.45,1.1,1.02,.12,.22,.05)
    for(const x of [-1.22,1.22])box(lid,rubber,x,.01,2.22,.3,.05,.18,.01)
    cyl(lid,steel,0,0,0,.09,2.9).rotation.z=Math.PI/2
    for(const x of [-.98,.98]){
      cyl(lid,brass,x,0,0,.15,.36).rotation.z=Math.PI/2
      torus(lid,copper,.15,.018,x-.16,0,0,0,Math.PI/2)
      torus(lid,copper,.15,.018,x+.16,0,0,0,Math.PI/2)
    }
    // Equal crank and lid radii form a parallelogram: no telescoping rod.
    const radius=.48,rodX=2.49,shaftY=2.665,rodLength=p5.base[1]-shaftY
    box(lid,steel,1.97,.075,radius,.86,.11,.17,.024)
    for(const x of [2.394,2.586])box(lid,steel,x,.048,radius,.056,.19,.16,.02)
    box(lid,steel,rodX,.122,radius,.24,.052,.16,.012)
    axle(lid,brass,rodX,0,radius,.04,.3).name='clevis'

    const p6=part('Servo linkage','MECHANICS',
      'Seat the servo horn, tighten its spline screw, then couple the push-rod to the lid clevis.',
      'A spinning servo alone cannot open a bin! The crank horn converts rotation into push-rod travel, which pushes the lid clevis to lift the hinged lid to 80°.',
      2.37,shaftY,-1,[4,5],[.9,0,0],{angle:-1.05,tilt:.26})
    const arm=p6.g,crank=group(arm)
    axle(crank,nylon,-.012,0,0,.119,.128)
    const profile=new T.Shape()
    profile.moveTo(0,-.098).lineTo(radius,-.064).absarc(radius,0,.064,-Math.PI/2,Math.PI/2,false)
    profile.lineTo(0,.098).closePath()
    for(const z of [.17,.245,.32,.395,radius]){
      const hole=new T.Path();hole.absarc(z,0,.022,0,Math.PI*2,true);profile.holes.push(hole)
    }
    addMesh(crank,new T.ExtrudeGeometry(profile,{depth:.057,bevelEnabled:false}),nylon,.03).rotation.y=-Math.PI/2
    interactiveScrew(p6,.054,0,0,'x','Servo spline screw')
    const offset=rodX-p6.base[0]
    axle(crank,brass,offset,0,radius,.023,.32).name='wrist'
    axle(crank,steel,.205,0,radius,.045,.025)
    const rod=group(arm)
    cyl(rod,steel,0,rodLength/2,0,.027,rodLength-.09)
    for(const y of [0,rodLength]){
      torus(rod,brass,.053,.022,0,y,0,0,Math.PI/2).name=y?'upper eye':'lower eye'
      addMesh(rod,new T.CylinderGeometry(.051,.051,.066,6),copper,0,y ? rodLength-.11 : .11,0)
    }
    const stop=group(servo,.745,.165,0)
    axle(stop,brass,.06,.106,.325,.034,.188)
    box(stop,flange,0,.053,.21,.05,.14,.31,.018).rotation.x=-.4
    mechanicalCoupling(p6,{
      id:'lid-clevis',
      label:'Couple push-rod to lid clevis',
      from:'Servo crank horn',
      to:'Lid clevis pin',
      role:'Mechanically links the servo horn to the lid hinge so motor rotation lifts the lid.',
      anchor:new T.Vector3(rodX,p5.base[1],radius-1)
    })

    const p7=part('Access cover','ENCLOSURE',
      'Close the louvered rear service cover and tighten all 4 M3 screws.',
      'Only close the rear service bay after the Uno, ultrasonic sensor, and servo wiring are complete — four M3 screws keep it removable for future debugging.',
      0,1.22,1.56,[2,3,4],[0,0,.95],{angle:-.18,tilt:.26})
    const cover=p7.g
    box(cover,coverBlue,0,0,0,2.24,1.74,.58,.1)
    for(let i=-3;i<=3;i++)box(cover,slate,i*.26,.06,.29,.11,1.22,.065,.03)
    box(cover,darkMetal,0,.76,.29,.44,.11,.05,.02)
    badge(cover,'SMART BIN · 03',0,-.68,.295,.96,.18,'#d7e5ee','#1f3545')
    for(const [a,b,lbl] of [[-.96,.7,'Top-left M3'],[.96,.7,'Top-right M3'],[-.96,-.7,'Bottom-left M3'],[.96,-.7,'Bottom-right M3']]){
      interactiveScrew(p7,a,b,.3,'z',lbl)
    }

    let lastV=0,limit=80
    function updateLinkage(){
      const angle=-T.MathUtils.degToRad(Math.min(limit,80*T.MathUtils.clamp(lastV,0,1)))
      servoShaft.rotation.x=crank.rotation.x=angle
      lid.rotation.x=coupled?angle:0
      rod.position.set(offset,-radius*Math.sin(angle),radius*Math.cos(angle))
      rod.rotation.x=coupled?0:Math.PI-.21
    }
    onCoupledChange=updateLinkage
    motion=v=>{lastV=v;updateLinkage()}
    setServoLimit=(degrees=80)=>{
      limit=T.MathUtils.clamp(Number.isFinite(degrees)?degrees:80,20,80)
      stop.rotation.x=-T.MathUtils.degToRad(limit)
      updateLinkage()
      return limit
    }
    setServoLimit()

    effect=t=>{
      pingMat.opacity=t>0&&t<1?Math.sin(t*Math.PI)*.78:0
      rings.forEach((r,i)=>{
        const p=(t*1.25+i*.25)%1
        r.position.z=.45+p*1.5
        r.scale.setScalar(.8+p*1.75)
      })
    }
  }

  let inspectMode='solid'
  function setInspectMode(mode){
    inspectMode=mode==='signal'||mode==='cutaway'?mode:'solid'
    const isOpen=inspectMode!=='solid'
    for(const m of shells){
      m.transparent=isOpen
      m.opacity=inspectMode==='signal'?.13:inspectMode==='cutaway'?.22:1
      m.depthWrite=!isOpen
      m.needsUpdate=true
    }
    for(const m of structureMats){
      m.transparent=inspectMode==='signal'
      m.opacity=inspectMode==='signal'?.42:1
      m.needsUpdate=true
    }
  }

  function setCutaway(on){setInspectMode(on?'cutaway':'solid')}

  function setCoupled(on){
    coupled=!!on
    onCoupledChange()
  }

  function setScrewdriver(screwRec,progress=0,approach=0){
    if(!screwRec){driver.visible=false;return}
    root.updateMatrixWorld(true)
    const worldPos=screwRec.head.getWorldPosition(new T.Vector3())
    const worldQ=screwRec.head.getWorldQuaternion(new T.Quaternion())
    // Convert back into `root` local coordinates so screwdriver orbits cleanly with `root`!
    const invRoot=root.matrixWorld.clone().invert()
    const localPos=worldPos.applyMatrix4(invRoot)
    const rootQ=root.getWorldQuaternion(new T.Quaternion()).invert()
    const localQ=rootQ.multiply(worldQ)
    // Lift axially along screw axis when hovering/approaching, and spin handle while driving!
    const liftAxis=new T.Vector3(0,1,0).applyQuaternion(localQ)
    driver.position.copy(localPos).addScaledVector(liftAxis,.035+approach*.28)
    const spinQ=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),progress*Math.PI*4.5)
    driver.quaternion.copy(localQ).multiply(spinQ)
    driver.visible=true
  }

  function setSignalPulse(t,opts){
    // Backward-compatible: accepts either boolean `active` or `{ active, phase, servoHold }`
    const cfg=typeof opts==='object'&&opts!==null?opts:{active:!!opts,phase:'both',servoHold:false}
    const u=((t%1)+1)%1
    const showSensor=sensorCurve&&(cfg.phase==='sensor'||(cfg.phase==='both'&&(cfg.active||cfg.servoHold)))
    const showAct=actuatorCurve&&(cfg.phase==='actuator'||(cfg.phase==='both'&&(cfg.active||cfg.servoHold)))

    if(showSensor){
      const pt=sensorCurve.getPointAt(u)
      if(pt){
        sensorPulseBead.visible=true
        sensorPulseMat.opacity=.92
        sensorPulseBead.position.copy(pt)
      }
    }else{
      sensorPulseBead.visible=false;sensorPulseMat.opacity=0
    }

    if(showAct){
      const pt=actuatorCurve.getPointAt(u)
      if(pt){
        actPulseBead.visible=true
        actPulseMat.color.setHex(cfg.active?0x66f7ff:0x7eb8ff)
        actPulseMat.opacity=cfg.active?.95:.62
        actPulseBead.position.copy(pt)
      }
    }else{
      actPulseBead.visible=false;actPulseMat.opacity=0
    }
  }

  function run(v,env){
    if(!supply.ok)v=0
    lens.emissive.set(0xffa231);lens.emissiveIntensity=v*2.1
    light.intensity=v*6.5;motion(v,env)
  }

  return {
    root,parts,pin,trimTarget,setServoLimit,setProbeDepth,
    setCutaway,setInspectMode,setCoupled,setScrewdriver,setSignalPulse,
    get inspectMode(){return inspectMode},
    get coupled(){return coupled},
    pulse(t){effect(t)},
    setSupply(centivolts){
      if(id!=='night-light')return
      supply=trimSupply(centivolts)
      if(Number.isFinite(centivolts))trimTarget.rotation.z=(500-centivolts)*Math.PI/90
      statusLed.emissiveIntensity=supply.ok?.85:0
      if(!supply.ok)run(0)
      return {...supply}
    },
    run
  }
}