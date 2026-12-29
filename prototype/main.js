import { nightLight, sample, resolveOutputs } from '../simulation/index.ts'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
const $=s=>document.getElementById(s),cv=$('game'),R=new T.WebGLRenderer({canvas:cv,antialias:true}),S=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.05,150),V=(...a)=>new T.Vector3(...a),pi=Math.PI
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.shadowMap.autoUpdate=false;R.shadowMap.needsUpdate=true
S.background=new T.Color(0x261b13)
S.environment=new T.PMREMGenerator(R).fromScene(new RoomEnvironment(),.04).texture;S.environmentIntensity=.52
let sun=new T.DirectionalLight(0xffdfaf,2.2),sky=new T.HemisphereLight(0xe4edff,0xab846c,1.2),rim=new T.DirectionalLight(0xa0caff,.9)
S.add(sun,sky,rim);rim.position.set(-6,4,-6);sun.position.set(7,12,-5);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-15,right:15,top:14,bottom:-14,near:.1,far:42});sun.shadow.camera.updateProjectionMatrix()
sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.012;sun.shadow.bias=-.00025
let seed=7701;function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const group=(parent,x=0,y=0,z=0,a=0)=>{let o=new T.Group;parent.add(o);o.position.set(x,y,z);o.rotation.y=a;return o}
const mat=(color,metalness=0,roughness=.6)=>new T.MeshStandardMaterial({color,metalness,roughness})
const cache={},metal=mat(0xbcc0c0,.81,.27),iron=mat(0x3c4044,.68,.36),black=mat(0x191919,.12),gold=mat(0xffbf51,.74,.28),white=mat(0xe4dfcf),brass=mat(0xa1692d,.7)
function mesh(p,g,m,x,y,z,shadow=true){let o=new T.Mesh(g,m.isMaterial?m:cache[m]??=mat(m));p.add(o);o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true;return o}
const cube=new T.BoxGeometry()
function box(p,m,x,y,z,w,h,d,r=0){let o=mesh(p,r?new RoundedBoxGeometry(w,h,d,2,r):cube,m,x,y,z);if(!r)o.scale.set(w,h,d);return o}
function cyl(p,m,x,y,z,r,h,rt=r){return mesh(p,new T.CylinderGeometry(rt,r,h,32),m,x,y,z)}
function wire(p,m,r,...a){return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(a.map(x=>V(...x))),36,r,9),m,0,0,0)}
function texture(w,h,fn){let c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
function noise(c,w,h,s){let im=c.getImageData(0,0,w,h);for(let i=0;i<im.data.length;i+=4){let f=(rand()-.5)*s;for(let j=0;j<3;j++)im.data[i+j]+=f}c.putImageData(im,0,0)}
function line(c,s,x,y,X,Y,d=1){c.strokeStyle=s;c.lineWidth=d;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
function print(c,s,x,y,sz,col='#fff',font='monospace'){c.font='bold '+sz+'px '+font;c.fillStyle=col;c.textAlign='center';c.fillText(s,x,y)}
function plane(p,t,x,y,z,w,d,transparent=false){let o=mesh(p,new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({map:t,transparent,roughness:.72,depthWrite:!transparent}),x,y,z,false);o.rotation.x=-pi/2;return o}
function stamp(p,s,x,y,z,w,d){plane(p,texture(512,72,(c)=>print(c,s,256,58,Math.min(60,775/s.length),'#ccccbf')),x,y,z,w,d,true)}
const table=group(S)
let wood=texture(2048,1536,(c,w,h)=>{
for(let k=0;k<12;k++){c.fillStyle=['#815038','#8b5432','#795034','#72422b'][Math.floor(rand()*4)];c.fillRect(0,k*128,w,128)
for(let i=0;i<620;i++){let x=rand()*w-450,y=k*128+rand()*128;c.strokeStyle=rand()<.55?'#30120026':'#ffbc731d';c.lineWidth=rand()*2;c.beginPath();for(let j=0;j<=55;j++)c.lineTo(x+j*13,y+2*Math.sin((x+j*13)/82+y*.03)+.6*rand());c.stroke()}
line(c,'#261707',0,k*128,w,k*128,3);line(c,'#bf8854',0,k*128+2,w,k*128+2)}
noise(c,w,h,20)})
plane(table,wood,0,-.17,0,68,51)
let grid=texture(2200,1400,(c,w,h)=>{
c.fillStyle='#285574';c.fillRect(0,0,w,h)
for(let i=0;i<=40;i++){let x=100+50*i,cl=i%5?'#a9d6d982':'#d3f3e7bc'
line(c,cl,x,100,x,h-100,i%5?1.6:2.5);if(i<=24)line(c,cl,100,x,w-100,x,i%5?1.6:2.5)
for(let j=0;j<5;j++){let a=x+j*10,b=j?8:20;if(i<40){line(c,cl,a,100,a,100-b,2);line(c,cl,a,1300,a,1300+b,2)}if(i<24){line(c,cl,100,a,100-b,a,2);line(c,cl,2100,a,2100+b,a,2)}}
if(i%2===0){print(c,i,x,70,21,'#bcd4d8');print(c,i,x,1345,21,'#bcd4d8');if(i<=24){print(c,i,58,x+6,21,'#bcd4d8');print(c,i,2142,x+6,21,'#bcd4d8')}}}
for(let a=1;a<4;a++)line(c,'#b9d7db99',100,1300,100+900*Math.cos(a*pi/12),1300-900*Math.sin(a*pi/12),1.6)
for(let i=0;i<550;i++){let x=rand()*w,y=rand()*h;line(c,rand()<.5?'#00113733':'#cee5e422',x,y,x+rand()*360-120,y+rand()*270-135,rand()*1.5)}
noise(c,w,h,16)})
box(table,0x183e54,0,-.1,0,22,.16,14,.07);plane(table,grid,0,-.017,0,21.94,13.94)
let ao=texture(128,128,c=>{let g=c.createRadialGradient(64,64,1,64,64,64);g.addColorStop(0,'#080917e3');g.addColorStop(.6,'#08081794');g.addColorStop(1,'#08081700');c.fillStyle=g;c.fillRect(0,0,128,128)})
function shadow(p,x,y,z,w,d){let o=plane(p,ao,x,y,z,w,d,true);o.material=new T.MeshBasicMaterial({map:ao,transparent:true,depthWrite:false})}
let parts=[]
function part(name,desc,x,z,ang,w,d){let p=group(table,x,0,z,ang);p.userData={name,desc,w,d};parts.push(p);shadow(p,0,0,0,w*1.55,d*1.5);return p}
const uno=part('Uno R3','The controller reads the light sensor on an analog pin and switches the LED with digital pin 9.',-5.22,.14,.08,6.9,5.3)
box(uno,0x006676,0,.215,0,6.85,.2,5.3,.09)
let pcb=texture(1370,1060,(c,w,h)=>{
c.fillStyle='#006a83';c.fillRect(0,0,w,h)
for(let i=0;i<170;i++){let x=rand()*w,y=rand()*h;line(c,'#00465eaa',x,y,x+90,y+90,4);line(c,'#00465eaa',x+90,y+90,x+190,y+90,4);c.fillStyle='#adbb97';c.beginPath();c.arc(x,y,4,0,7);c.fill()}
print(c,'UNO',889,459,132,'#e9f3ed','Arial');c.strokeStyle='#d6e3d8';c.lineWidth=8;c.strokeRect(710,332,357,161)
print(c,'R3',1150,458,58);print(c,'DIGITAL     (PWM ~)',897,252,31);print(c,'POWER',742,820,30);print(c,'ANALOG IN',1140,820,30)
print(c,'L',390,395,27);print(c,'TX',398,486,24);print(c,'RX',398,547,24);print(c,'ON',1236,365,27)
for(let i=0;i<2;i++){c.beginPath();c.arc(527+102*i,416,56,0,7);c.stroke()}print(c,'−   +',580,435,48)
noise(c,w,h,9)})
plane(uno,pcb,0,.318,0,6.8,5.25)
for(let [x,z] of [[-3.12,-2.31],[-2.26,2.32],[3.15,-1.72],[3.15,1.92]]){cyl(uno,gold,x,.328,z,.162,.022);cyl(uno,black,x,.341,z,.115,.02)}
function socket(p,x,z,labels,side){
box(p,black,x+(labels.length-1)*.14,.73,z,.28*labels.length,.81,.31,.025)
labels.forEach((l,i)=>{let a=x+i*.28;box(p,0x403b36,a,1.14,z,.19,.014,.19);box(p,0x090807,a,1.152,z,.135,.014,.135)
let ob=plane(p,texture(112,120,c=>{c.translate(56,60);c.rotate(-pi/2);print(c,l,0,20,l.length>3?39:55)}),a,.325,z+side*.435,.28,.49,true)})
}
socket(uno,-2.04,-2.34,['SCL','SDA','REF','GND','13','12','11','10','9','8'],1);socket(uno,.97,-2.34,['7','6','5','4','3','2','1','0'],1)
socket(uno,-1.04,2.34,['','REF','RST','3V3','5V','GND','GND','VIN'],-1);socket(uno,1.59,2.34,['A0','A1','A2','A3','A4','A5'],-1)
box(uno,metal,-2.84,.97,-1.12,1.67,1.26,1.18,.09);box(uno,black,-3.68,.96,-1.12,.02,.95,.88)
for(let z of [-1.36,-.88])box(uno,iron,-2.85,1.61,z,.32,.018,.17)
box(uno,black,-2.86,.85,1.74,1.55,1.07,.92,.06)
let jack=cyl(uno,black,-3.37,1,1.74,.48,1.1);jack.rotation.z=pi/2
cyl(uno,metal,-3.936,1,1.74,.32,.02).rotation.z=pi/2
for(let x of [-1.88,-1.24]){cyl(uno,black,x,.95,1.69,.295,1.21);cyl(uno,metal,x,1.56,1.69,.28,.03);stamp(uno,'47µ',x,1.59,1.69,.45,.14)}
function chip(p,x,z,n,step,d,txt){let w=n*step;box(p,black,x,.65,z,w,.45,d,.055)
for(let i=0;i<n;i++)for(let f of [-1,1])box(p,metal,x-w/2+(i+.5)*step,.49,z+f*d/2,.11,.32,.16)
stamp(p,txt,x,.88,z,w*.84,d*.41)}
chip(uno,.87,1,14,.247,.75,'ATMEL   ATMEGA328P')
chip(uno,-1.52,-.37,5,.155,.72,'16U2')
for(let i=0;i<13;i++){let x=-2+i*.323,z=i%2?-.86:.23;box(uno,metal,x,.386,z,.22,.11,.105);box(uno,0x44352a,x,.393,z,.11,.12,.11)}
box(uno,metal,-2.63,.53,-2.24,.57,.42,.57);cyl(uno,0xcd2015,-2.63,.84,-2.24,.2,.21)
for(let x of [2.68,2.92,3.16])for(let z of [-.3,-.06]){box(uno,black,x,.49,z,.23,.3,.23);box(uno,gold,x,.85,z,.06,.7,.06)}
box(uno,mat(0x95ff39),2.75,.39,-1.03,.21,.13,.14).material.emissive.set(0x88ff26)
let bread=part('Breadboard','Each column of five holes shares a contact. The center gap separates the two sides. Long red and blue rails carry power.',2.32,.38,-.045,7.8,5.3)
box(bread,white,0,.4,0,7.8,.79,5.3,.1)
let holes=texture(1560,1060,(c,w,h)=>{
c.fillStyle='#ede9de';c.fillRect(0,0,w,h)
for(let f of [1,-1]){
let Y=v=>530+v*f
for(let [v,col] of [[485,'#d65343'],[350,'#376bb1']]){line(c,col,50,Y(v),1510,Y(v),5);print(c,v===485?'+':'−',28,Y(v)+10,34,col)}
for(let j=0;j<7;j++){
let y=Y(j<5?80+j*50:388+(j-5)*52)
for(let i=0;i<30;i++){let x=55+i*50;if(j>4&&i%6===0)continue
c.fillStyle='#b7b4af';c.fillRect(x-15,y-15,30,30);c.fillStyle='#fffcf2';c.fillRect(x-15,y+9,30,6);c.fillStyle='#383530';c.fillRect(x-10,y-10,20,20);c.fillStyle='#151719';c.fillRect(x-8,y-8,16,16)
if(!j&&(!(i%5)||i===29))print(c,i+1,x,Y(327)+7,22,'#4c5660')}
if(j<5)print(c,(f>0?'fghij':'edcba')[j],20,y+7,24,'#393937')
}}
noise(c,w,h,7)})
plane(bread,holes,0,.799,0,7.72,5.2);box(bread,0xc1bdb2,0,.8,0,7.71,.01,.29);box(bread,0x928d7e,0,.81,-.13,7.7,.02,.03)
for(let z of [-1.7,1.7])box(bread,0xb5aea1,0,.803,z,7.72,.01,.023)
const led=group(bread,.87,.82,-.77);led.userData={name:'Amber LED',desc:'An LED emits light when current flows in the right direction. The series resistor limits that current.',w:1,d:1};parts.push(led)
for(let x of [-.125,.125])box(led,metal,x,.34,0,.047,.68,.057)
let amber=mat(0xef5b09,.08,.21);cyl(led,amber,0,.66,0,.385,.13);cyl(led,amber,0,.93,0,.337,.55);mesh(led,new T.SphereGeometry(.337,32,20),amber,0,1.2,0)
let glow=new T.PointLight(0xff821a,0,4);led.add(glow);glow.position.y=1.49
let halo=new T.Sprite(new T.SpriteMaterial({map:texture(128,128,c=>{let g=c.createRadialGradient(64,64,1,64,64,64);g.addColorStop(0,'#fffba0');g.addColorStop(.22,'#ff851990');g.addColorStop(1,'#ff770000');c.fillStyle=g;c.fillRect(0,0,128,128)}),transparent:true,blending:T.AdditiveBlending,depthWrite:false}));halo.position.y=1.54;halo.material.depthTest=false;halo.scale.setScalar(3.3);led.add(halo)
let sensor=group(bread,-1.78,.82,.49);sensor.userData={name:'Light sensor',desc:'A photoresistor changes resistance with light. This module produces a higher reading in the dark. AO is its analog output.',w:2,d:2};parts.push(sensor)
box(sensor,0x166289,0,.37,0,1.21,.15,1.88,.04)
for(let i=-1;i<=1;i++){box(sensor,gold,i*.25-.08,.3,.66,.09,.5,.09)}
stamp(sensor,'VCC GND AO',0,.46,.39,1.17,.19)
cyl(sensor,metal,0,.71,-.28,.51,.49);cyl(sensor,0xecb884,0,.97,-.28,.465,.04)
plane(sensor,texture(192,192,c=>{for(let j=0;j<6;j++){let y=j*22+40,x=j===0||j===5?48:18;line(c,'#963f21',x,y,192-x,y,10);if(j<5)line(c,'#963f21',j%2?44:147,y,j%2?44:147,y+24,10)}}),0,1,-.28,.91,.91,true)
function resistor(p,x,y,z,a){let q=group(p,x,y,z,a);q.userData={name:'220 Ω resistor',desc:'Red, red and brown give 220 ohms. The gold band indicates a tolerance of 5%.',w:2,d:1};parts.push(q)
wire(q,metal,.026,[-.9,-.2,0],[-.84,0,0],[-.5,0,0],[.5,0,0],[.84,0,0],[.9,-.2,0])
cyl(q,0xd9af77,0,0,0,.14,1).rotation.z=pi/2
;[0xb42b19,0xab2318,0x694326,gold].forEach((m,i)=>cyl(q,m,[-.36,-.19,.01,.35][i],0,0,.146,.078).rotation.z=pi/2);return q}
resistor(bread,1.84,1.05,-1.23,0)
S.updateMatrixWorld(true)
let cables=group(table),signal=group(table),plugPin=1,program=0,greater=false,threshold=600,lit=false,tested=false
function jumper(q,col,from,to,bend,high){
let a=uno.localToWorld(V(from[0],1.15,from[1])),b=bread.localToWorld(V(to[0],.8,to[1]))
for(let v of [a,b]){box(q,black,v.x,v.y+.3,v.z,.202,.6,.205,.019);box(q,iron,v.x,v.y+.28,v.z+.103,.087,.13,.01)}
wire(q,col,.066,[a.x,a.y+.56,a.z],[a.x+.18,high-.3,a.z+bend*.38],[(a.x+b.x)*.5,high,(a.z+b.z)*.5+bend],[b.x-.15,high-.41,b.z+bend*.32],[b.x,b.y+.57,b.z])
}
jumper(cables,0xf34222,[.08,2.34],[-2.1,1.43],.78,2.65)
jumper(cables,0x262731,[.36,2.34],[-1.86,1.43],.53,2.4)
jumper(cables,0x1cb790,[.20,-2.34],[2.61,-1.47],-1.3,2.63)
jumper(cables,0x232228,[-1.2,-2.34],[.61,-1.45],-.88,2.44)
function redo(){for(let o of signal.children)if(o.geometry.type==='TubeGeometry')o.geometry.dispose();signal.clear();jumper(signal,0xffb614,[1.59+plugPin*.28,2.34],[-1.61,1.43],-.06,2.62);R.shadowMap.needsUpdate=true}
redo()
wire(table,0x23262b,.24,[-8.8,1,-.65],[-10,1,-.5],[-12,.31,-1.62],[-13,.16,-4],[-20,.1,-6])
box(table,black,-9.6,.94,-.62,1.15,.72,.88,.13).rotation.y=.08
for(let i=0;i<4;i++)box(table,black,-10.23-.12*i,.91-i*.035,-.6,.08,.57,.69,.025)
function driver(x,z,a){
let q=part('Precision driver','A small crosshead screwdriver for opening the enclosure. Match the tip to the screw head to avoid stripping it.',x,z,a,1.1,7)
function seg(m,z,r,h,t=r){let v=cyl(q,m,0,.54,z,r,h,t);v.rotation.x=pi/2}
seg(black,-1.7,.56,2.95,.49);seg(0xd98924,-3.38,.51,.43,.54);seg(0xe6a334,-.1,.515,.27,.48);seg(iron,.26,.38,.48,.22);seg(metal,2,.114,3.3);seg(iron,3.68,.12,.32,.048)
for(let i=0;i<14;i++){let a=i*pi/7;box(q,0x3a3530,.51*Math.sin(a),.54+.51*Math.cos(a),-1.64,.07,.077,2.54,.03).rotation.z=-a}
for(let j=0;j<4;j++)seg(iron,-2.97+j*.16,.56,.06)}
driver(8.6,-1.7,.31)
for(let i=0;i<3;i++){let q=resistor(table,-6.9+i*.86,.21,4.18+i*.49,.23+i*.07);shadow(q,0,-.205,0,2.8,.51)}
for(let [x,z] of [[5,-4.37],[5.66,-4],[4.8,-3.7],[-9.41,3.58]]){let g=group(table,x,0,z,rand()*4);cyl(g,iron,0,.145,0,.234,.24);cyl(g,metal,0,.29,0,.23,.066,.18);for(let i=0;i<2;i++)box(g,black,0,.331,0,.3,.01,.056).rotation.y=i*pi/2;shadow(g,0,0,0,.9,.82)}
let pencil=group(table,-3.7,0,-5.04,.12)
for(let [m,x,r,len,r2] of [[0xe09b20,0,.147,7],[0xd7a875,3.85,.15,.7,.03],[black,4.24,.048,.19,.003],[metal,-3.68,.155,.49],[0xab5150,-4.06,.147,.32]])cyl(pencil,m,x,.151,0,r,len,r2).rotation.z=-pi/2
shadow(pencil,0,.01,0,11,.53)
let spool=group(table,-10.4,0,-5.6);for(let h of [.2,1.72])cyl(spool,black,0,h,0,1.44,.26)
for(let i=0;i<15;i++)cyl(spool,mat(0xb36233,.76,.27),0,.34+i*.09,0,1.23+rand()*.05,.093)
cyl(spool,0xe7d3a9,0,1.86,0,1.21,.02);cyl(spool,black,0,1.88,0,.49,.04)
stamp(spool,'COPPER   0.5',0,1.89,.8,1.55,.21)
for(let j=0;j<2;j++){let book=group(table,12.6,-.12+j*.43,1,-.17+j*.1);box(book,0x513229,0,.2,0,4.1,.42,6.6,.08);box(book,0xc2a572,0,.21,0,4.18,.31,6.47)}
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
let sheet=group(table,-6.48,.016,8.89,-.16)
let blueprint=texture(800,533,(c,w,h)=>{
 c.fillStyle='#e8d8b2';c.fillRect(0,0,w,h)
 for(let i=0;i<40;i++){line(c,'#51747833',0,i*20,w,i*20);line(c,'#51747833',i*20,0,i*20,h)}
 print(c,'LIGHT SENSOR     /     01',280,73,31,'#243848')
 c.strokeStyle='#284459';c.lineWidth=4;c.strokeRect(75,152,203,215);c.strokeRect(491,171,213,185)
 print(c,'UNO R3',176,248,29,'#284459');print(c,'LDR',596,232,28,'#284459')
 for(let j=0;j<3;j++){let y=274+j*27;line(c,['#b74e36','#284459','#ab7625'][j],279,y,492,y,5);print(c,['5V','GND','A0 / A1'][j],202,y+6,19,'#284459');print(c,['VCC','GND','AO'][j],535,y+6,19,'#284459')}
 print(c,'analogRead(  )',223,456,28,'#284459')
 noise(c,w,h,15)
})
plane(sheet,blueprint,0,.006,0,7.2,4.8)
let lamp=new T.PointLight(0xffda98,95,20,2);lamp.position.set(4.6,8,-2);S.add(lamp)
let cast=new T.DirectionalLight(0xffe2ae,1.95);cast.position.set(6,10,-7);cast.castShadow=true
Object.assign(cast.shadow.camera,{left:-13,right:13,bottom:-13,top:13,near:.2,far:35});cast.shadow.camera.updateProjectionMatrix();cast.shadow.mapSize.set(1536,1536);cast.shadow.bias=-.00022;cast.shadow.normalBias=.008;S.add(cast)
sun.castShadow=false
let focus=null,copy=null,yaw=0,pitch=1.02,zoom=1,cx=0,cz=0,drag=null,timer
function render(){
let aspect=innerWidth/innerHeight;cam.aspect=aspect
let center=V(cx+(aspect>1.22?.95:0),0,cz),dist=Math.max(23.3/aspect,14.25)/.65/zoom
if(focus){center=V(0,0,0);dist=14;cam.position.set(0,7,12);copy.rotation.order='YXZ';copy.rotation.y=yaw;copy.rotation.x=pitch-.42;cam.zoom=zoom;cam.setViewOffset(innerWidth,innerHeight,innerWidth>.95*innerHeight?innerWidth*.095:0,innerWidth<680?innerHeight*.1:0,innerWidth,innerHeight)}
else{cam.clearViewOffset();cam.zoom=1;cam.position.copy(center).add(V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(dist))}
cam.lookAt(center);cam.updateProjectionMatrix();if(focus)R.shadowMap.needsUpdate=true;R.render(S,cam)}
function resize(){R.setPixelRatio(Math.min(devicePixelRatio,1.65));R.setSize(innerWidth,innerHeight,false);render()}
function note(s){clearTimeout(timer);$('msg').textContent=s;$('msg').hidden=false;timer=setTimeout(()=>$('msg').hidden=true,3200)}
function sound(f){try{let ac=sound.ctx??=new AudioContext,o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.value=f;g.gain.value=.085;g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+.13);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+.15)}catch{}}
function state(){
const circuit = nightLight(plugPin ? "A1" : "A0")
const { reading: n, fault } = sample(circuit, "A" + program, {
  lightSensor: { value: Number($('light').value) }
})
const wired = fault === null
let bright=+$('light').value/100,rule=greater&&threshold>=511&&threshold<853
sun.intensity=.22+bright*2.25;sky.intensity=.62+bright*.77;S.environmentIntensity=.095+bright*.105;cast.intensity=.2+bright*1.93;lamp.intensity=7+bright*61;rim.intensity=.35;sun.intensity=.02;sky.intensity=.25+bright*.16
const writes = { D9: wired && (greater ? n > threshold : n < threshold) }
lit = resolveOutputs(circuit, writes).lamp.on
glow.intensity=lit?4:0;halo.visible=lit;amber.emissive.set(lit?0xffe777:0x300700)
$('read').textContent='Serial   A'+program+'   '+(wired?n+'   LED '+(lit?'ON':'OFF'):'no sensor')
if(!wired||!rule)tested=false
if(wired&&rule&&bright<.2)tested=true
document.querySelectorAll('.step').forEach((el,i)=>el.classList.toggle('done',[wired,wired&&rule,tested][i]))
if(!focus){
$('hint').textContent=!wired?'The sketch reads A'+program+'. Follow the yellow wire to its pin.':tested?'Repair complete. The LED now responds to room light.':!rule?'The reading rises in the dark. Keep the LED off at 511 and on at 853.':'Drag the light slider toward the moon.'
$('action').textContent=!wired?'Move wire to A'+program:tested?'Play again':!rule?'Edit sketch':'Dim the room'}
render()}
function home(){yaw=0;pitch=1.02;zoom=1;cx=cz=0;render()}
function inspect(p){
$('msg').hidden=true;if(copy)S.remove(copy);focus=p;table.visible=!p;copy=null;$('tip').hidden=true;$('tasks').hidden=!!p;$('tag').textContent=p?'Part inspection':'Workbench   /   01';$('subject').textContent=p?p.userData.name:'Night light'
if(p){$('edit').hidden=true;copy=group(S);let a=p.clone();copy.add(a);a.position.set(0,0,0);a.children.filter(o=>o.material?.map===ao).forEach(o=>a.remove(o));a.rotation.set(0,0,0);let b=new T.Box3().setFromObject(a);a.position.sub(b.getCenter(V()));copy.scale.setScalar(Math.min(6.1,innerWidth/innerHeight*9)/Math.max(...b.getSize(V()).toArray()));$('hint').textContent=p.userData.desc;$('action').textContent='Return to bench'}
R.shadowMap.needsUpdate=true;home();state()}
function toggleWire(){if(focus)inspect(null);plugPin=1-plugPin;redo();sound(580);note('Yellow lead connected to A'+plugPin);state()}
function edit(){if(focus)inspect(null);$('edit').hidden=!$('edit').hidden;$('pin').selectedIndex=program;$('op').selectedIndex=+greater;$('limit').value=threshold;state()}
$('apply').onclick=()=>{let n=$('limit').valueAsNumber;if(!Number.isInteger(n)||n<0||n>1023){note('Enter a whole number from 0 to 1023');return}
program=$('pin').selectedIndex;greater=!!$('op').selectedIndex;threshold=n;$('edit').hidden=true;sound(880);state();note('Sketch applied · '+$('read').textContent)}
$('code').onclick=edit;$('cancel').onclick=()=> $('edit').hidden=true
$('reset').onclick=()=>{plugPin=1;program=0;threshold=600;greater=false;$('light').value=85;redo();$('edit').hidden=true;inspect(null);note('Workbench reset')}
$('action').onclick=()=>{if(focus)return inspect(null);if(program!==plugPin)return toggleWire();if(tested)return $('reset').click();if(!greater||threshold<511||threshold>=853){$('edit').hidden=true;return edit()}$('light').value=11;state();note($('read').textContent);sound(920)}
$('info').onclick=()=>$('help').hidden=!$('help').hidden;$('back').onclick=()=>$('help').hidden=true
$('light').oninput=()=>{state();note($('read').textContent)}
$('home').onclick=home
function scale(n){zoom=T.MathUtils.clamp(zoom*n,.78,focus?2:3);render()}
$('plus').onclick=()=>scale(1.2);$('minus').onclick=()=>scale(1/1.2)
const ray=new T.Raycaster()
function pick(e){
if(focus)return null
ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam)
let o=ray.intersectObjects([signal,...parts],true).find(h=>!h.object.isSprite&&h.object.geometry.type!=='PlaneGeometry')?.object
while(o&&o!==signal&&!parts.includes(o))o=o.parent
return o}
cv.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,yaw,pitch,cx,cz,right:e.button===2||e.shiftKey};cv.setPointerCapture(e.pointerId);$('tip').hidden=true}
cv.onpointermove=e=>{
if(!drag){let o=pick(e);cv.style.cursor=o?'pointer':'grab';$('tip').hidden=!o;if(o){$('tip').textContent=o===signal?'Move signal lead · A'+plugPin:o.userData.name+' · Inspect';$('tip').style.left=Math.min(e.clientX+15,innerWidth-205)+'px';$('tip').style.top=e.clientY-37+'px'}return}
let x=e.clientX-drag.x,y=e.clientY-drag.y
if(Math.hypot(x,y)<4)return
drag.moved=true
if(drag.right&&!focus){cx=drag.cx-(x*Math.cos(yaw)+y*Math.sin(yaw))*.016/zoom;cz=drag.cz-(y*Math.cos(yaw)-x*Math.sin(yaw))*.016/zoom}
else{yaw=drag.yaw+x*.009*(focus?1:-1);pitch=focus?drag.pitch+y*.009:T.MathUtils.clamp(drag.pitch+y*.006,.43,1.54)}
render()}
cv.onpointerup=e=>{if(drag&&!drag.moved){let o=pick(e);if(o===signal)toggleWire();else if(o)inspect(o)}drag=null}
cv.onpointercancel=()=>drag=null;cv.onpointerleave=()=>$('tip').hidden=true;cv.oncontextmenu=e=>e.preventDefault();cv.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.001))}
onkeydown=e=>{if(e.key==='Escape'){$('help').hidden=$('edit').hidden=true;inspect(null)}}
window.onresize=resize;resize();state();$('load').hidden=true
