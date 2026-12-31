// The manual action remains available after the one automatic invitation.
export function rewardPhase({tested,shown,built,busy}){
  if(!tested)return 'testing'
  if(busy)return 'blocked'
  if(shown)return 'manual'
  return built?'notes':'assembly'
}

export function createInvitation(getPhase,open,clock=globalThis){
  let pending=null
  function cancel(){
    if(pending!==null)clock.clearTimeout(pending)
    pending=null
  }
  function update(){
    cancel()
    const phase=getPhase()
    if(phase!=='assembly'&&phase!=='notes')return
    pending=clock.setTimeout(()=>{
      pending=null
      if(getPhase()===phase)open()
    },650)
  }
  return {update,cancel}
}

export function testerState(held,paused){
  if(held!==null)return {label:'Clear',disabled:false,text:held}
  return {label:'Hold',disabled:paused,text:'Keep this reading?'}
}

export function draftState(applied,next){
  if(!Number.isInteger(next.limit)||next.limit<0||next.limit>1023)return 'invalid'
  return ['pin','op','limit'].some(key=>applied[key]!==next[key])?'changed':'unchanged'
}

// Resolve a drop once. A cancelled or obstructed preview never enters history.
export function dropOutcome(cancel,blocked,snap){
  return cancel||blocked?'restore':snap?'seat':'place'
}

export function escapeAction({blueprint,drag,help,edit,wires,traced,focus}){
  if(blueprint)return 'blueprint'
  if(drag)return 'cancel'
  if(help)return 'help'
  if(edit)return 'edit'
  if(wires)return 'wires'
  if(traced!=null)return 'trace'
  return focus?'inspect':'deselect'
}

// A sketch is replaced on every Apply. Physical undo must not certify a new program.
export function recordMove(history,move,sketch){
  history.push({...move,sketch})
  if(history.length>60)history.shift()
}

export function undoProgress(move,sketch){
  return move.sketch===sketch?{tested:move.tested,stage:move.stage}:{tested:false,stage:0}
}
