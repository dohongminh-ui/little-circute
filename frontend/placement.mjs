// Rectangles follow Three.js rotation about the vertical Y axis.
export function footprint(x,z,width,depth,angle=0){
  const c=Math.cos(angle),s=Math.sin(angle)
  return {x,z,axes:[[c,-s],[s,c]],half:[width/2,depth/2]}
}
function radius(shape,x,z){
  return shape.axes.reduce((sum,[a,b],i)=>sum+shape.half[i]*Math.abs(x*a+z*b),0)
}
export function overlaps(a,b,gap=.045){
  return [...a.axes,...b.axes].every(([x,z])=>
    Math.abs((a.x-b.x)*x+(a.z-b.z)*z)<radius(a,x,z)+radius(b,x,z)+gap)
}
export function obstructed(shapes,obstacles){
  return shapes.some(shape=>obstacles.some(other=>overlaps(shape,other)))
}
