// Reusable Uno R3 + Breadboard 3D board models and 432 socket registrations.
// Keeps board socket geometry cleanly encapsulated with the board models.

export function buildBoards({part,box,cyl,plane,stamp,texture,line,print,noise,rand,mat,black,gold,metal,iron,white,V,pi,texScale}){
  const sockets=new Map()
  function register(id,parent,x,y,z){
    sockets.set(id,{id,parent,local:V(x,y,z)})
  }

  const uno=part('Uno R3','The microcontroller reads inputs and drives outputs according to your sketch.',-5.22,.14,.08,6.9,5.3)
  box(uno,0x006676,0,.215,0,6.85,.2,5.3,.09)
  const pcb=texture(1370,1060,(c,w,h)=>{
    c.fillStyle='#006a83';c.fillRect(0,0,w,h)
    for(let i=0;i<170;i++){
      const x=rand()*w,y=rand()*h
      line(c,'#00465eaa',x,y,x+90,y+90,4);line(c,'#00465eaa',x+90,y+90,x+190,y+90,4)
      c.fillStyle='#adbb97';c.beginPath();c.arc(x,y,4,0,7);c.fill()
    }
    print(c,'UNO',889,459,132,'#e9f3ed','Arial');c.strokeStyle='#d6e3d8';c.lineWidth=8;c.strokeRect(710,332,357,161)
    print(c,'R3',1150,458,58);print(c,'DIGITAL     (PWM ~)',897,252,31);print(c,'POWER',742,820,30);print(c,'ANALOG IN',1140,820,30)
    print(c,'L',390,395,27);print(c,'TX',398,486,24);print(c,'RX',398,547,24);print(c,'ON',1236,365,27)
    for(let i=0;i<2;i++){c.beginPath();c.arc(527+102*i,416,56,0,7);c.stroke()}print(c,'−   +',580,435,48)
    noise(c,w,h,9)
  },texScale)
  plane(uno,pcb,0,.318,0,6.8,5.25)
  for(const [x,z] of [[-3.12,-2.31],[-2.26,2.32],[3.15,-1.72],[3.15,1.92]]){
    cyl(uno,gold,x,.328,z,.162,.022);cyl(uno,black,x,.341,z,.115,.02)
  }

  function headerRow(p,x,z,labels,side){
    box(p,black,x+(labels.length-1)*.14,.73,z,.28*labels.length,.81,.31,.025)
    labels.forEach((l,i)=>{
      const a=x+i*.28
      const id=l==='GND'?(side===1?'GND1':i===5?'GND2':'GND3'):l==='REF'?(side===1?'AREF':'IOREF'):l===''?'NC':/^\d+$/.test(l)?'D'+l:l
      register(id,p,a,1.16,z)
      box(p,0x403b36,a,1.14,z,.19,.014,.19);box(p,0x090807,a,1.152,z,.135,.014,.135)
      plane(p,texture(112,120,c=>{c.translate(56,60);c.rotate(-pi/2);print(c,l,0,20,l.length>3?39:55)}),a,.325,z+side*.435,.28,.49,true)
    })
  }
  headerRow(uno,-2.04,-2.34,['SCL','SDA','REF','GND','13','12','11','10','9','8'],1)
  headerRow(uno,.97,-2.34,['7','6','5','4','3','2','1','0'],1)
  headerRow(uno,-1.04,2.34,['','REF','RST','3V3','5V','GND','GND','VIN'],-1)
  headerRow(uno,1.59,2.34,['A0','A1','A2','A3','A4','A5'],-1)

  box(uno,metal,-2.84,.97,-1.12,1.67,1.26,1.18,.09);box(uno,black,-3.68,.96,-1.12,.02,.95,.88)
  for(const z of [-1.36,-.88])box(uno,iron,-2.85,1.61,z,.32,.018,.17)
  box(uno,black,-2.86,.85,1.74,1.55,1.07,.92,.06)
  cyl(uno,black,-3.37,1,1.74,.48,1.1).rotation.z=pi/2
  cyl(uno,metal,-3.936,1,1.74,.32,.02).rotation.z=pi/2
  for(const x of [-1.88,-1.24]){
    cyl(uno,black,x,.95,1.69,.295,1.21);cyl(uno,metal,x,1.56,1.69,.28,.03)
    stamp(uno,'47µ',x,1.59,1.69,.45,.14)
  }
  function chip(p,x,z,n,step,d,txt){
    const w=n*step;box(p,black,x,.65,z,w,.45,d,.055)
    for(let i=0;i<n;i++)for(const f of [-1,1])box(p,metal,x-w/2+(i+.5)*step,.49,z+f*d/2,.11,.32,.16)
    stamp(p,txt,x,.88,z,w*.84,d*.41)
  }
  chip(uno,.87,1,14,.247,.75,'ATMEL   ATMEGA328P')
  chip(uno,-1.52,-.37,5,.155,.72,'16U2')
  for(let i=0;i<13;i++){
    const x=-2+i*.323,z=i%2?-.86:.23
    box(uno,metal,x,.386,z,.22,.11,.105);box(uno,0x44352a,x,.393,z,.11,.12,.11)
  }
  box(uno,metal,-2.63,.53,-2.24,.57,.42,.57);cyl(uno,0xcd2015,-2.63,.84,-2.24,.2,.21)
  for(const x of [2.68,2.92,3.16])for(const z of [-.3,-.06]){box(uno,black,x,.49,z,.23,.3,.23);box(uno,gold,x,.85,z,.06,.7,.06)}
  const ledMat=(color,emissive=0x000000,intensity=0)=>{
    const m=mat(color,.15,.22)
    m.emissive.setHex(emissive)
    m.emissiveIntensity=intensity
    return m
  }
  const onLed=box(uno,ledMat(0x95ff39,0x88ff26,1.2),2.75,.39,-1.03,.21,.13,.14)
  // Silkscreen places L (y=395), TX (y=486), RX (y=547) at x≈390–398 on the 1370×1060 PCB texture.
  const lLed=box(uno,ledMat(0x7a5520,0xffb326,0),-1.12,.39,-.62,.2,.12,.13)
  const txLed=box(uno,ledMat(0x7a5520,0xffaa1d,0),-1.12,.39,-.17,.2,.12,.13)
  const rxLed=box(uno,ledMat(0x7a5520,0xffaa1d,0),-1.12,.39,.13,.2,.12,.13)
  const boardLeds={on:onLed.material,l:lLed.material,tx:txLed.material,rx:rxLed.material}

  const bread=part('Breadboard','Each column of five holes shares a contact. The center gap separates the two sides. Long red and blue rails carry power.',2.52,.38,-.045,7.8,5.3)
  box(bread,white,0,.4,0,7.8,.79,5.3,.1)
  const holes=texture(1560,1060,(c,w,h)=>{
    c.fillStyle='#ede9de';c.fillRect(0,0,w,h)
    for(const f of [1,-1]){
      const Y=v=>530+v*f
      for(const [v,col] of [[485,'#d65343'],[350,'#376bb1']]){
        line(c,col,50,Y(v),1510,Y(v),5);print(c,v===485?'+':'−',28,Y(v)+10,34,col)
      }
      for(let j=0;j<7;j++){
        const y=Y(j<5?80+j*50:388+(j-5)*52)
        for(let i=0;i<30;i++){
          const x=55+i*50;if(j>4&&i%6===0)continue
          const id=j<5?(f>0?'fghij':'edcba')[j]+(i+1):(f>0?'Bottom ':'Top ')+(j===5?'− ':'+ ')+(i+1)
          register(id.replace('−','-'),bread,(x/w-.5)*7.72,.804,(y/h-.5)*5.2)
          c.fillStyle='#b7b4af';c.fillRect(x-15,y-15,30,30)
          c.fillStyle='#fffcf2';c.fillRect(x-15,y+9,30,6)
          c.fillStyle='#383530';c.fillRect(x-10,y-10,20,20)
          c.fillStyle='#151719';c.fillRect(x-8,y-8,16,16)
          if(!j&&(!(i%5)||i===29))print(c,i+1,x,Y(327)+7,22,'#4c5660')
        }
        if(j<5)print(c,(f>0?'fghij':'edcba')[j],20,y+7,24,'#393937')
      }
    }
    noise(c,w,h,7)
  },texScale)
  plane(bread,holes,0,.799,0,7.72,5.2)
  box(bread,0xc1bdb2,0,.8,0,7.71,.01,.29);box(bread,0x928d7e,0,.81,-.13,7.7,.02,.03)
  for(const z of [-1.7,1.7])box(bread,0xb5aea1,0,.803,z,7.72,.01,.023)

  return {uno,bread,sockets,boardLeds}
}
