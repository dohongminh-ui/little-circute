export const travel=80
export function advanceAngle(angle,target,seconds){
  const step=Math.max(0,seconds)*140
  return angle+Math.sign(target-angle)*Math.min(step,Math.abs(target-angle))
}

// A command alone does not prove that the mechanism completed its travel.
export function cycle(stage,enabled,correct,cm,angle){
  if(!enabled||!correct)return 0
  if(stage===0&&cm<=10&&angle===travel)return 1
  if(stage===1&&cm>=50&&angle===0)return 2
  return stage
}
export function createServo(setAngle,paint,settled){
  let angle=0,target=0,frame=0,last=0
  function stop(){
    cancelAnimationFrame(frame)
    frame=0
  }
  function tick(now){
    frame=0
    angle=advanceAngle(angle,target,Math.min(.08,(now-last)/1000))
    last=now
    setAngle(angle);paint()
    if(angle===target)settled()
    else frame=requestAnimationFrame(tick)
  }
  return {
    get angle(){return angle},
    stop,
    reset(value=0){stop();angle=target=value;setAngle(value)},
    drive(enabled,open){
      if(!enabled){stop();return}
      target=open?travel:0
      if(angle===target){stop();return}
      if(!frame){last=performance.now();frame=requestAnimationFrame(tick)}
    }
  }
}
