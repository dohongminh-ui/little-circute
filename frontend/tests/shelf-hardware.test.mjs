import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildBin,buildRanger} from '../models/smart-bin.js'
const mat=color=>new T.MeshStandardMaterial({color})
function put(p,o,x=0,y=0,z=0){p.add(o);o.position.set(x,y,z);return o}
const group=(p,...a)=>put(p,new T.Group(),...a)
const mesh=(p,g,m,...a)=>put(p,new T.Mesh(g,m.isMaterial?m:mat(m)),...a)
const tools={group,mat,mesh,black:mat(0),iron:mat(0x888888),brass:mat(0xffbb55),metal:mat(0x999999),
 box:(p,m,x,y,z,w,h,d)=>mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z),
 cyl:(p,m,x,y,z,r,h,t=r)=>mesh(p,new T.CylinderGeometry(t,r,h),m,x,y,z),
 wire:(p,m,r,...a)=>mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(a.map(v=>new T.Vector3(...v))),24,r),m,0,0,0)}
test('SG90 pushes the lid through a rigid link over full travel',()=>{
 const {bin,setAngle}=buildBin(new T.Group(),tools)
 const part=n=>bin.getObjectByName(n)
 assert.ok(part('SG90').material.transparent)
 for(const angle of [0,16,40,80,90]){
  setAngle(angle);bin.updateMatrixWorld()
  const rod=part('pushrod')
  for(const [end,n] of [[-.5,'crank pin'],[.5,'lid pin']]){
   assert.ok(rod.localToWorld(new T.Vector3(0,end,0)).distanceTo(part(n).getWorldPosition(new T.Vector3()))<1e-6)
  }
  const bounds=new T.Box3().setFromObject(bin,true)
  assert.ok(bounds.max.x<2 && bounds.max.y<5.28 && bounds.min.z>-1.42)
 }
 const ray=new T.Raycaster(new T.Vector3(0,6,0),new T.Vector3(0,-1,0))
 assert.ok(ray.intersectObject(bin)[0].point.y<.5)
})
test('ranger has two crossed grilles and four project-order pins',()=>{
 let label
 const r=buildRanger(new T.Group(),{...tools,stamp:(_,s)=>label=s,colStep:.25})
 assert.equal(label,'VCC GND ECHO TRIG')
 assert.deepEqual(r.children.filter(o=>o.position.y===.14).map(o=>o.position.x),[-.25,0,.25,.5])
 assert.equal(r.children.filter(o=>o.children.filter(c=>c.geometry?.type==='BoxGeometry').length>=20).length,2)
})
test('plant fits shelf, exposes foliage, probe and isolated LED control',async()=>{
 const {buildPlant}=await import('../models/botanical.js')
 const {plant,indicator,setDry}=buildPlant(new T.Group(),tools)
 const bounds=new T.Box3().setFromObject(plant,true)
 assert.ok(bounds.max.y>3.65 && bounds.max.y<=3.91 && bounds.max.x<=1.36 && bounds.min.x>=-1.36,JSON.stringify(bounds))
 assert.equal(plant.children.at(-1),indicator)
 for(const type of ['SphereGeometry','TubeGeometry'])assert.ok(plant.children.filter(o=>o.geometry?.type===type).length>=7)
 for(const name of ['SIG','+','GND'])assert.ok(plant.getObjectByName(name))
 assert.ok(plant.clone().children.at(-1).isMesh)
 setDry(true);assert.ok(indicator.material.emissive.getHex())
 setDry(false);assert.equal(indicator.material.emissive.getHex(),0)
})
