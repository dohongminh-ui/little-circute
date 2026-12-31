import test from 'node:test'
import assert from 'node:assert/strict'

test('trim keeps the measured voltage and accepts both edges of the kit band', async () => {
  const {trimSupply} = await import('../assembly/trim.mjs')
  for (const [cv, volts, ok] of [[489,4.89,false],[490,4.9,true],[500,5,true],[510,5.1,true],[511,5.11,false]]) {
    assert.deepEqual(trimSupply(cv), {volts,ok})
  }
})
import * as T from 'three'
import {product} from '../assembly/products.js'

// Exercise the real scene graph without a browser or WebGL renderer.
function lamp() {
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
    return product('night-light', {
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

test('a stock lamp runs immediately; protection cuts live and subsequent output until corrected', () => {
  const model = lamp()
  const light = model.root.getObjectByProperty('isPointLight',true)
  model.run(1)
  assert.ok(light.intensity > 0)
  for (const cv of [489,511]) {
    model.setSupply(cv)
    assert.equal(light.intensity,0)
    model.run(1)
    assert.equal(light.intensity,0)
    model.setSupply(490)
    model.run(1)
    assert.ok(light.intensity > 0)
  }
})
test('the rotating trim slot can be picked through the closed housing', () => {
  const {root,trimTarget,setSupply} = lamp()
  assert.ok(trimTarget?.isMesh)
  const nominal = trimTarget.quaternion.clone()
  setSupply(510)
  assert.ok(nominal.angleTo(trimTarget.quaternion) > 0)
  root.updateMatrixWorld(true)
  const front = trimTarget.getWorldPosition(new T.Vector3())
  front.z += 2
  const ray = new T.Raycaster(front,new T.Vector3(0,0,-1))
  const hit = ray.intersectObject(root).find(({object}) => object.visible && object.isMesh)
  assert.equal(hit?.object.uuid,trimTarget.uuid)
  setSupply(500)
  assert.ok(nominal.angleTo(trimTarget.quaternion) < 1e-6)
})
test('the simulated 9 V source is a connected pack, not loose mains pins',()=>{
  assert.ok(lamp().root.getObjectByName('9 V battery pack'))
})
test('night light falloff reaches zero at the edge and dims with protection',()=>{
  const m=lamp(),pool=m.root.getObjectByName('desk falloff')
  assert.ok(pool)
  const {data,width}=pool.material.map.image
  assert.equal(data[3],0)
  assert.ok(data[(width*width/2+width/2)*4+3]>235)
  m.run(1);assert.ok(pool.material.opacity>0)
  m.setSupply(540);assert.equal(pool.material.opacity,0)
})
