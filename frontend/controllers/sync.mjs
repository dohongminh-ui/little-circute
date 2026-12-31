// Versioned session persistence & Member 4 /api/progress client with strict offline fallback.
// Preserves collection.earned monotonically and ignores stale/cross-project async responses.

const PREFIX='little-circuit:progress:'

export function browserStorage(){
  try{return globalThis.localStorage}catch{return null}
}

function validRecord(record,id,version){
  return record?.projectId===id&&record.version===version&&
    Number.isSafeInteger(record.revision)&&record.revision>=0&&
    typeof record.state?.collection?.earned==='boolean'&&
    (record.state.attempt===null||(
      typeof record.state.attempt==='object'&&!Array.isArray(record.state.attempt)))
}

export function createProgressSync({storage=browserStorage(),endpoint=null,fetchImpl=globalThis.fetch}={}){
  const revisions=new Map()
  let activeKey=null,request=0
  const memory=new Map()

  const storageKey=(projectId,version)=>`${PREFIX}${projectId}:v${version}`

  function readLocal(projectId,version){
    const cached=memory.get(storageKey(projectId,version))
    const stored=readStored(projectId,version)
    return cached&&(!stored||cached.revision>stored.revision)?cached:stored
  }

  function readStored(projectId,version){
    try{
      const raw=storage?.getItem(storageKey(projectId,version))
      if(!raw)return null
      const parsed=JSON.parse(raw)
      return validRecord(parsed,projectId,version)?parsed:null
    }catch{return null}
  }

  function writeLocal(projectId,version,record){
    const key=storageKey(projectId,version)
    const json=JSON.stringify(record)
    try{
      if(storage){storage.setItem(key,json);memory.delete(key);return}
    }catch{}
    memory.set(key,JSON.parse(json))
  }

  function setActive(projectId,version){
    request++
    activeKey=`${projectId}:v${version}`
  }

  function load(projectId,version){
    const rec=readLocal(projectId,version)
    if(!rec){
      return {
        projectId,version,revision:0,
        state:{collection:{earned:false},attempt:null}
      }
    }
    const key=`${projectId}:v${version}`
    revisions.set(key,Math.max(revisions.get(key)??0,rec.revision??0))
    return rec
  }

  function save(projectId,version,{earned=false,attempt=null}){
    const key=`${projectId}:v${version}`
    if(key===activeKey||!activeKey)request++
    const existing=readLocal(projectId,version)
    const prevEarned=!!existing?.state?.collection?.earned
    const nextRev=Math.max(revisions.get(key)??0,existing?.revision??0)+1
    revisions.set(key,nextRev)
    const record={
      projectId,
      version,
      revision:nextRev,
      state:{
        collection:{earned:prevEarned||!!earned},
        attempt
      }
    }
    writeLocal(projectId,version,record)
    if(endpoint&&typeof fetchImpl==='function'){
      fetchImpl(`${endpoint}/api/progress`,{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        credentials:'include',
        body:JSON.stringify(record)
      }).catch(()=>{})
    }
    return record
  }

  function resetAttempt(projectId,version){
    return save(projectId,version,{earned:false,attempt:null})
  }

  async function hydrateRemote(projectId,version,onApply){
    if(!endpoint||typeof fetchImpl!=='function')return null
    const expectedKey=`${projectId}:v${version}`
    if(activeKey&&activeKey!==expectedKey)return null
    const token=++request
    const sentRev=load(projectId,version).revision
    try{
      const res=await fetchImpl(`${endpoint}/api/progress?projectId=${encodeURIComponent(projectId)}&version=${encodeURIComponent(version)}`,{
        credentials:'include'
      })
      if(!res.ok)return null
      const remote=await res.json()
      // A new request, local edit or project change supersedes this response.
      if(token!==request||!validRecord(remote,projectId,version))return null
      const local=load(projectId,version)
      if(local.revision!==sentRev||remote.revision<local.revision)return null
      const merged={
        projectId,
        version,
        revision:Math.max(local.revision,remote.revision??0),
        state:{
          collection:{earned:!!(local.state.collection.earned||remote?.state?.collection?.earned)},
          attempt:remote.revision>local.revision?remote.state.attempt:local.state.attempt
        }
      }
      revisions.set(expectedKey,merged.revision)
      writeLocal(projectId,version,merged)
      if(typeof onApply==='function')onApply(merged)
      return merged
    }catch{return null}
  }

  return {load,save,resetAttempt,setActive,hydrateRemote}
}
