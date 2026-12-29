// The live bench owns its mutable state. Only snapshot when leaving that attempt.
export function createSessions(){
  const projects=new Map()
  let active=null
  return {
    get active(){return active!==null},
    lastMode(id){return projects.get(id)?.lastMode},
    started(id,mode){return projects.get(id)?.attempts.has(mode)??false},
    enter(id,mode,snapshot){
      if(active?.id===id&&active.mode===mode)return {kind:'current'}
      if(active)projects.get(active.id).attempts.set(active.mode,snapshot())
      const project=projects.get(id)??{attempts:new Map()}
      projects.set(id,project)
      const saved=project.attempts.get(mode)
      project.lastMode=mode
      project.attempts.set(mode,null)
      active={id,mode}
      return saved?{kind:'resume',saved}:{kind:'start'}
    }
  }
}
