// Snap each reference to a reachable setting. Always display the actual live reading.
export function conditions(project){
  const stride=project.axis==='Soil'?10:1
  return project.cases.map(({label,reading,expected})=>{
    let setting=project.min??0
    for(let i=setting;i<=project.max;i+=stride){
      if(Math.abs(project.reading(i)-reading)<Math.abs(project.reading(setting)-reading))setting=i
    }
    return {setting,label,expected}
  }).sort((a,b)=>a.setting-b.setting)
}
