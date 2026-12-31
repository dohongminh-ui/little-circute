import * as T from 'three'

// Tiny bitmap silkscreen stays readable without a DOM, web font or texture fetch.
function silkscreen(){
  const chars={S:[7,4,7,1,7],I:[7,2,2,2,7],G:[7,4,5,5,7],'+':[0,2,7,2,0],N:[5,7,7,7,5],D:[6,5,5,5,6]}
  const data=new Uint8Array(43*5*4)
  Array.from('SIG  +  GND').forEach((letter,i)=>chars[letter]?.forEach((row,y)=>{
    for(let x=0;x<3;x++)if(row & (4>>x)){
      const start=((4-y)*43+i*4+x)*4
      data.fill(255,start,start+4)
    }
  }))
  const map=new T.DataTexture(data,43,5);map.needsUpdate=true
  return new T.MeshBasicMaterial({map,alphaTest:.5})
}

export function buildPlant(parent,{group,mat,box,cyl,brass,black,iron,wire,mesh}){
  const plant=group(parent),clay=mat(0xbf5936,.02,.87)
  const profile=[[0,.04],[.97,.04],[1.02,.08],[1.05,.16],[1.01,.2],[.94,.2],
    [1.19,1.33],[1.29,1.36],[1.33,1.42],[1.34,1.71],[1.31,1.79],[1.19,1.79],[1.15,1.74],[1.14,1.6],[0,1.6]]
  mesh(plant,new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),64),clay,0,0,0)
  cyl(plant,0x8e391f,0,.105,0,1.04,.064,1.055)
  cyl(plant,0xf5ba83,0,1.46,0,1.34,.045)
  cyl(plant,0x372016,0,1.66,0,1.16,.12)
  const grains=new T.InstancedMesh(new T.IcosahedronGeometry(1),mat(0xffffff),320)
  const pebble=new T.Object3D()
  for(let i=0;i<grains.count;i++){
    const a=i*2.39996,r=1.107*Math.sqrt(i/grains.count),s=.045+.022*Math.cos(i*31)
    pebble.position.set(r*Math.cos(a),1.721,r*Math.sin(a));pebble.rotation.y=a
    pebble.scale.set(s*1.36,s*.66,s);pebble.updateMatrix()
    grains.setMatrixAt(i,pebble.matrix)
    grains.setColorAt(i,new T.Color(i%13===0?0xd6ba8b:[0x522d1a,0x70442a,0x43291e][i%3]))
  }
  plant.add(grains)

  // Each blade keeps its own local pivot at the petiole for the completion animation.
  const colors=[0x508d38,0x31714a,0x89af3c,0x3c8240]
  const shoots=[[-.22,2.67,-.13,-.22,1.21],[.17,2.59,-.18,.65,1.12],[-.38,2.48,.07,-.86,1.08],
    [.1,2.33,.06,1.04,1.18],[-.2,2.15,.15,-1.22,1.08],[.03,2.44,.25,-.38,.98],
    [.16,2.03,-.08,1.37,1.08],[-.34,2.29,-.14,-.67,1.19],[.02,2.7,-.23,.18,1.08]]
  shoots.forEach(([x,y,z,lean,length],i)=>{
    wire(plant,0x41672a,.028,[0,1.69,0],[x*.32,y-.3,z*.45],[x,y,z])
    const blade=new T.SphereGeometry(1,20,20),v=blade.attributes.position
    const arch=t=>.17*Math.sin(Math.PI*t)-.095*t*t
    for(let j=0;j<v.count;j++){
      const t=(v.getY(j)+1)/2,u=v.getX(j)
      v.setXYZ(j,u*(.39-.24*t),length*t,arch(t)+.036*v.getZ(j)+.091*Math.abs(u))
    }
    blade.computeVertexNormals()
    const leaf=mesh(plant,blade,colors[i%4],x,y,z)
    leaf.rotation.set(.19*Math.cos(i*3),.63*Math.sin(i*4),-lean,'YXZ')
    const points=[0,.2,.4,.6,.8,.95].map(t=>[0,length*t,arch(t)+.034*Math.sqrt(4*t*(1-t))])
    wire(leaf,0xadc55b,.009,...points)
  })

  const sensor=group(plant,.54,1.72,.72),red=mat(0xba2d25),gold=mat(0xffc54b,.62,.3)
  const face=(p,m,x,y,z,r,h)=>{const part=cyl(p,m,x,y,z,r,h);part.rotation.x=Math.PI/2;return part}
  for(const x of [-.155,.155]){
    box(sensor,red,x,-.085,0,.145,.94,.05,.018)
    box(sensor,gold,x,-.085,.028,.106,.9,.012,.005)
  }
  box(sensor,red,0,.61,0,.56,.5,.06,.028)
  mesh(sensor,new T.PlaneGeometry(.49,.057),silkscreen(),0,.628,.032)
  box(sensor,black,0,.485,.047,.098,.082,.038)
  for(const x of [-.065,.065])box(sensor,iron,x,.485,.045,.036,.077,.03)

  // U clip straddles the lip. Board, terminals and bezel sit on its outer leg.
  const clip=group(plant,-.16,1.8,1.23)
  box(clip,iron,0,.025,0,.45,.068,.38,.021)
  box(clip,iron,0,-.08,-.16,.45,.19,.062,.015)
  box(clip,iron,0,-.21,.153,.45,.48,.06,.018)
  box(clip,0x124d48,0,-.28,.212,.85,.58,.074,.036)
  box(clip,black,-.195,-.285,.27,.206,.25,.065,.01)
  for(let i=0;i<4;i++)box(clip,iron,-.195,-.375+i*.06,.26,.29,.024,.02)
  for(const x of [-.36,.36])face(clip,brass,x,-.49,.254,.035,.025)
  box(clip,black,-.13,-.066,.277,.36,.114,.08,.012)
  ;['SIG','+','GND'].forEach((name,i)=>{
    const x=(i-1)*.18,dx=(i-1)*.097
    face(sensor,gold,x,.757,.034,.059,.015).name=name
    face(sensor,iron,x,.757,.048,.037,.023)
    wire(clip,[0xf4b635,0xce3825,0x251e20][i],.018,[.70+x,.677,-.458],[.71+x,.74,-.32],
      [.49+dx,.53+i*.03,.02],[-.13+dx,.296,.205],[-.13+dx,-.052,.29])
  })
  face(clip,black,.167,-.285,.269,.177,.069)
  face(clip,brass,.167,-.285,.31,.15,.035)
  const indicator=mesh(plant,new T.SphereGeometry(.124,24,16),mat(0x754024,.08,.2),.007,1.515,1.55)
  indicator.name='water alert LED'
  function setDry(dry){
    indicator.material.color.set(dry?0xffac37:0x754024)
    indicator.material.emissive.set(dry?0xff5800:0)
    indicator.material.emissiveIntensity=3
  }
  setDry(false)
  return {plant,indicator,setDry}
}
