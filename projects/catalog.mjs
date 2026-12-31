import bin from './smart-bin/project.mjs'
import night from './night-light/project.mjs'
import plant from './plant-alert/project.mjs'
export const catalog=[
  {id:night.projectId, version:night.version, title:'Night Light',reward:'Your lamp is on display. Return to the bench to see it glow in the dark.',level:'Beginner',topic:'Light sensing',brief:'My bedside lamp lights up in daylight. Can you make it glow only after dark?',playable:true},
  {id:plant.projectId,version:plant.version,playable:true,reward:'Your plant is on display. Return to the bench and try watering it.',title:'Plant Alert',level:'Beginner',topic:'Moisture sensing',brief:'Give a thirsty houseplant a voice. Make the indicator light up when the soil gets dry.'},
  {id:bin.projectId,version:bin.version,playable:true,reward:'Your hands-free bin is on display. Return to try another distance.',title:'Smart Bin',level:'Intermediate',topic:'Distance & motion',brief:'Build a hands-free bin that raises its lid when a hand comes close and closes it when you step away.'}
]
export function collection(storage){
  const earned=new Set()
  function key(p){return 'little-circuit:finished:'+p.id+':v'+p.version}
  return {
    has(p){
      if(earned.has(key(p)))return true
      try{return storage().getItem(key(p))==='yes'}catch{return false}
    },
    award(p){
      if(!p.playable)return false
      earned.add(key(p))
      try{storage().setItem(key(p),'yes');return true}catch{return false}
    }
  }
}
