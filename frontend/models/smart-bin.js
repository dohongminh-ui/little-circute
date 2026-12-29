// One hinge axis drives the lid and the orange servo's visible output arm.
export function buildBin(parent,{group,mat,box,cyl,brass,black,iron}){
  const bin=group(parent),blue=mat(0x356383,.19,.4),cream=mat(0xffdfae)
  const face=(m,x,y,z,r,h)=>{cyl(bin,m,x,y,z,r,h).rotation.x=Math.PI/2}
  box(bin,blue,0,1.5,0,2.55,2.88,2.15,.28)
  for(let i=-3;i<=3;i++)box(bin,0x497c94,i*.29,1.38,1.07,.11,1.93,.075,.035)
  box(bin,black,0,.15,0,2.54,.23,2.19,.1)
  box(bin,brass,0,2.86,0,2.7,.17,2.28,.07)
  box(bin,black,0,2.965,0,2.57,.07,2.16,.03)
  const lid=group(bin,0,3,-1.04)
  box(lid,cream,0,.12,1.04,2.82,.34,2.39,.16)
  box(lid,brass,0,.36,1.05,.93,.2,.32,.075)
  box(bin,0x135954,0,2.48,1.13,1.55,.67,.2,.1)
  for(const x of [-.37,.37]){
    face(iron,x,2.48,1.28,.27,.22)
    face(black,x,2.48,1.41,.204,.06)
    face(brass,x,2.48,1.448,.115,.03)
  }
  box(bin,0xe77b24,1.44,2.44,-.79,.56,1.48,1.05,.13)
  box(bin,black,1.44,2.43,-.79,.59,.13,1.09)
  cyl(bin,brass,1.62,3,-1.04,.2,.58).rotation.z=Math.PI/2
  box(lid,cream,1.84,.02,.41,.12,.2,1.1,.055)
  box(lid,brass,1.61,.02,.86,.53,.14,.14,.025)
  cyl(lid,iron,1.94,0,0,.1,.09).rotation.z=Math.PI/2
  return {bin,setAngle(degrees){lid.rotation.x=-degrees*Math.PI/180}}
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
    cyl(body,metal,xMid+ox,.71,-.36,.34,.5)
    cyl(body,black,xMid+ox,.97,-.36,.275,.024)
    for(let i=-2;i<=2;i++)box(body,0x66777b,xMid+ox+i*.085,.99,-.36,.02,.01,.46-Math.abs(i)*.052)
  }
  stamp(body,'VCC GND ECHO TRIG',xMid,.47,.01,1.12,.14)
  return body
}
