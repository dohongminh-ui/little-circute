import * as T from 'three'

export function moistureFork(parent,{box,cyl,mat,wire,torus,badge,steel,gold,black,addMesh}){
  const mask=mat(0xab1626,.12,.39),trace=mat(0xf06542,.38,.32)
  box(parent,mask,0,.235,0,.62,.65,.048,.021)
  for(const sign of [-1,1]){
    const x=sign*.188
    const tine=new T.Shape()
    tine.moveTo(-.095,-.075).lineTo(.095,-.075).lineTo(.095,-.73)
    tine.lineTo(.008,-.96).lineTo(-.008,-.96).lineTo(-.095,-.73).closePath()
    addMesh(parent,new T.ExtrudeGeometry(tine,{depth:.046,bevelEnabled:false}),mask,x,0,-.023)
    const plate=new T.ShapeGeometry(tine)
    for(const face of [-1,1]){
      const pad=addMesh(parent,plate,gold,x,.006,face*.025)
      pad.scale.set(.81,.98,1);pad.rotation.y=face<0?Math.PI:0
    }
    const tip=new T.Object3D();tip.position.set(x,-.96,0);tip.name='probe tip';parent.add(tip)
    wire(parent,trace,.011,[x,-.085,.026],[x,.045,.026],[x*.42,.116,.026],[x*.42,.185,.026])
    for(const y of [.082,.152,.222])box(parent,steel,sign*.066,y,.041,.067,.027,.023)
  }
  box(parent,black,0,.152,.058,.097,.194,.048,.01)
  box(parent,steel,.19,.166,.042,.054,.14,.022)
  box(parent,black,.19,.166,.054,.057,.088,.021)
  badge(parent,'103',.19,.166,.067,.08,.041,'#251f1f','#ffffff')
  badge(parent,'+3.3/5 V',-.19,.36,.029,.205,.074,'#971427','#fff7e2')
  for(const [i,label] of ['VCC','GND','SIG'].entries()){
    const x=(i-1)*.19
    if(i)badge(parent,label,x,.36,.029,.141,.074,'#971427','#fff7e2')
    for(const z of [-.026,.026])torus(parent,gold,.049,.012,x,.47,z,0)
    cyl(parent,steel,x,.47,.05,.036,.054).rotation.x=Math.PI/2
    parent.children.at(-1).name=label
    wire(parent,trace,.01,[x,.47,-.025],[x,.26,-.025],[x*.52,.19,-.025])
  }
  badge(parent,'SOIL',-.195,.174,.029,.158,.078,'#971427','#fff7e2')
  for(const x of [-.19,.19])box(parent,0xfff4d3,x,-.034,.026,.21,.013,.005)
}

export function seedling(parent,{group,mat,wire,addMesh}){
  const stem=mat(0x507327),rib=mat(0xb5ce66)
  wire(parent,stem,.038,[0,0,0],[-.05,.47,.02],[.02,.89,.08],[.06,1.16,.12])
  const greens=[0x397730,0x619631,0x43853c].map(c=>{
    const m=mat(c,.01,.53);m.side=T.DoubleSide;return m
  })
  for(let i=0;i<7;i++){
    const leaf=group(parent,i<4?-.038:.012,.27+i*.12,i*.015,1.1+i*2.4)
    const length=1.2-i*.091
    // A folded blade with a curved midrib and paired lateral veins.
    const point=(u,v)=>{
      const w=Math.sin(Math.PI*u)**.8
      return [length*u,length*(.21*Math.sin(Math.PI*u)+.16*u+.104*w*v*v),length*.27*w*v]
    }
    const vertices=[],faces=[]
    for(let j=0;j<=16;j++)for(let k=0;k<=8;k++){
      vertices.push(...point(j/16,k/4-1))
      const n=j*9+k
      if(j&&k)faces.push(n-10,n-9,n,n-10,n,n-1)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setIndex(faces);geo.computeVertexNormals()
    addMesh(leaf,geo,greens[i%3])
    wire(leaf,rib,.012,...Array.from({length:9},(_,j)=>point(j/8,0)))
    for(const sign of [-1,1])for(const u of [.16,.33,.5,.67]){
      wire(leaf,rib,.005,point(u,0),point(u+.076,sign*.42),point(u+.154,sign*.85))
    }
  }
}
