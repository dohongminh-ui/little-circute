import test from 'node:test'
import assert from 'node:assert/strict'

import * as T from 'three'
import {product} from '../assembly/products.js'

// Exercise the real scene graph without a browser or WebGL renderer.
function make(id) {
  const mat = color => new T.MeshStandardMaterial({color})
  function place(parent, obj, x=0, y=0, z=0) {
    parent.add(obj)
    obj.position.set(x,y,z)
    return obj
  }
  const mesh = (geo,m) => new T.Mesh(geo,m.isMaterial ? m : mat(m))
  const previous = globalThis.document
  globalThis.document = {createElement:()=>({getContext:()=>({fillRect(){},strokeRect(){},fillText(){}})})}
  try {
    return product(id, {iron:mat(0x555555),art:{plant:new T.Group()},
      mat, brass:mat(0xba9042), black:mat(0), uno:new T.Group(), photo:new T.Group(),
      group:(p,...xyz)=>place(p,new T.Group(),...xyz),
      box:(p,m,x,y,z,w,h,d)=>place(p,mesh(new T.BoxGeometry(w,h,d),m),x,y,z),
      cyl:(p,m,x,y,z,r,h)=>place(p,mesh(new T.CylinderGeometry(r,r,h),m),x,y,z),
      wire:(p,m,r,...pts)=>place(p,mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a))),36,r),m))
    })
  } finally {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  }
}

const pos = obj => obj.getWorldPosition(new T.Vector3())
test('servo travel stops under load, rigid rod meets both pins and resets',()=>{
  const m=make('smart-bin'), lid=m.parts[5].g
  assert.equal(m.parts.length,8)
  for(const [limit,v,angle] of [[undefined,1,80],[5,1,20],[45,.25,20],[45,1,45],[90,1,80],[45,0,0]]){
    if(limit!==undefined)m.setServoLimit(limit)
    m.run(v)
    assert.ok(Math.abs(lid.rotation.x+T.MathUtils.degToRad(angle))<1e-6)
    const at=name=>pos(m.root.getObjectByName(name))
    assert.ok(at('wrist').distanceTo(at('lower eye'))<1e-6)
    assert.ok(at('clevis').distanceTo(at('upper eye'))<1e-6)
  }
  m.setCoupled(false); m.run(1)
  assert.equal(Math.abs(lid.rotation.x),0)
  m.setCoupled(true)
  assert.ok(Math.abs(lid.rotation.x+Math.PI/4)<1e-6)
})

test('probe withdraws clear of soil; signal route follows pad but not Uno end',()=>{
  const m=make('plant-alert'),sig=m.parts[6].wires[0]
  const start=sig.startPt.clone(),end=sig.endPt.clone()
  for(const depth of [-1,65,110]){
    const clamped=Math.max(0,Math.min(100,depth))
    assert.equal(m.setProbeDepth(depth),clamped)
    assert.ok(pos(m.root.getObjectByName('SIG')).distanceTo(sig.startPt)<1e-6)
    assert.ok(sig.curve.getPoint(1).distanceTo(end)<1e-6)
    assert.ok(Math.abs(sig.startPt.y-start.y-(1-clamped/100))<1e-6)
    const tip=pos(m.root.getObjectByName('probe tip'))
    assert.equal(tip.y>2.28,depth<=0)
  }
  m.run(1,0);const soil=m.root.getObjectByName('loam').material
  const dry=soil.color.r;m.run(0,1000);assert.ok(soil.color.r<dry)
})

test('open lid reveals the liner cavity rather than a solid top plate',()=>{
  const m=make('smart-bin');m.run(1);m.root.updateMatrixWorld(true)
  const ray=new T.Raycaster(new T.Vector3(0,6,0),new T.Vector3(0,-1,0))
  const hit=ray.intersectObjects([m.parts[0].g,m.parts[1].g,m.parts[5].g],true)[0]
  assert.ok(hit.point.y<.4)
})
