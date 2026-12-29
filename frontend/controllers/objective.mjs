// Read only: neither a matching output nor a displayed goal can advance a lesson.
export function benchObjective({checks,tasks,short,loose,outputOpen,tested,built}){
  if(short)return {phase:'Power paused',title:'Clear the short'}
  if(loose)return {phase:'Placement',title:'Seat the parts'}
  if(outputOpen)return {phase:'Wiring',title:'Trace the output'}
  if(tested)return {phase:'Verified',title:built?'Build complete':'Ready for assembly'}
  const index=checks.findIndex(ok=>!ok)
  return {phase:['Connections','Response','Field test'][index],title:tasks[index]}
}
