const KEY='little-circuit-muted'
// Pentatonic scale (C5..E6) so sequential part fits sound musical and resolve naturally.
const PENTATONIC=[523.25,587.33,659.25,783.99,880.0,1046.5,1174.66,1318.51]

function vibrate(pattern){
  try{globalThis.navigator?.vibrate?.(pattern)}catch{}
}

export function createSound(storage){
  let muted=false
  try{muted=storage?.getItem(KEY)==='1'}catch{}
  let ctx=null
  const listeners=new Set()

  function notify(){
    for(const fn of listeners)fn(muted)
  }

  function setMuted(next){
    muted=!!next
    try{storage?.setItem(KEY,muted?'1':'0')}catch{}
    notify()
    return muted
  }

  function toggle(){
    return setMuted(!muted)
  }

  function getCtx(){
    if(muted)return null
    const AC=globalThis.AudioContext||globalThis.webkitAudioContext
    if(!AC)return null
    ctx??=new AC()
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
    return ctx
  }

  function tone(ac,{type='triangle',from=440,to=from,dur=.11,gain=.075,delay=0,filterHz=null}){
    const t=ac.currentTime+delay
    const o=ac.createOscillator(),g=ac.createGain()
    o.type=type
    o.frequency.setValueAtTime(from,t)
    if(to!==from)o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+dur)
    g.gain.setValueAtTime(.0001,t)
    g.gain.linearRampToValueAtTime(gain,t+.008)
    g.gain.exponentialRampToValueAtTime(.0001,t+dur)
    if(filterHz){
      const f=ac.createBiquadFilter()
      f.type='lowpass';f.frequency.setValueAtTime(filterHz,t)
      o.connect(f).connect(g).connect(ac.destination)
    }else o.connect(g).connect(ac.destination)
    o.start(t);o.stop(t+dur+.02)
  }

  function clickBurst(ac,delay=0,gain=.035,hpHz=1800){
    const len=Math.floor(ac.sampleRate*.018)
    const buf=ac.createBuffer(1,len,ac.sampleRate)
    const data=buf.getChannelData(0)
    for(let i=0;i<len;i++)data[i]=(Math.random()*2-1)*(1-i/len)
    const src=ac.createBufferSource()
    src.buffer=buf
    const hp=ac.createBiquadFilter();hp.type='highpass';hp.frequency.value=hpHz
    const g=ac.createGain();g.gain.value=gain
    src.connect(hp).connect(g).connect(ac.destination)
    src.start(ac.currentTime+delay)
  }

  function play(freq){
    try{
      const ac=getCtx()
      if(!ac)return false
      tone(ac,{type:'triangle',from:freq,to:freq*.96,dur:.12,gain:.075})
      return true
    }catch{return false}
  }

  const fx={
    pick(){
      try{const ac=getCtx();if(!ac)return false;tone(ac,{type:'sine',from:270,to:360,dur:.055,gain:.042});return true}catch{return false}
    },
    plug(){
      vibrate(8)
      try{const ac=getCtx();if(!ac)return false;clickBurst(ac,0,.04);tone(ac,{type:'triangle',from:640,to:490,dur:.075,gain:.068});return true}catch{return false}
    },
    unplug(){
      try{const ac=getCtx();if(!ac)return false;tone(ac,{type:'triangle',from:245,to:145,dur:.07,gain:.055});return true}catch{return false}
    },
    seat(){
      vibrate(10)
      try{
        const ac=getCtx();if(!ac)return false
        tone(ac,{type:'triangle',from:190,to:115,dur:.065,gain:.065})
        clickBurst(ac,.018,.035)
        tone(ac,{type:'sine',from:760,to:720,dur:.09,gain:.055,delay:.018})
        return true
      }catch{return false}
    },
    supply(){
      // Subtle relay click when 5V & common GND close cleanly
      vibrate(8)
      try{
        const ac=getCtx();if(!ac)return false
        clickBurst(ac,0,.032,2200)
        tone(ac,{type:'triangle',from:420,to:560,dur:.065,gain:.048,delay:.012})
        return true
      }catch{return false}
    },
    sensor(){
      // Light contact tick when sensor begins producing valid live readings
      try{
        const ac=getCtx();if(!ac)return false
        tone(ac,{type:'sine',from:880,to:990,dur:.065,gain:.045})
        return true
      }catch{return false}
    },
    short(){
      // Single 110ms filtered buzz for power short fault
      vibrate([20,30,20])
      try{
        const ac=getCtx();if(!ac)return false
        tone(ac,{type:'sawtooth',from:145,to:128,dur:.11,gain:.075,filterHz:480})
        return true
      }catch{return false}
    },
    clear(){
      // Crisp single release clack when a short is cleared
      try{
        const ac=getCtx();if(!ac)return false
        clickBurst(ac,0,.036,1600)
        tone(ac,{type:'sine',from:520,to:680,dur:.07,gain:.045,delay:.014})
        return true
      }catch{return false}
    },
    screw(){
      vibrate(7)
      try{
        const ac=getCtx();if(!ac)return false
        // Crisp 3-click mechanical screwdriver ratchet + torque lock
        clickBurst(ac,0,.028)
        clickBurst(ac,.038,.03)
        clickBurst(ac,.076,.038)
        tone(ac,{type:'triangle',from:320,to:560,dur:.09,gain:.048,delay:.02})
        tone(ac,{type:'sine',from:840,to:790,dur:.06,gain:.05,delay:.082})
        return true
      }catch{return false}
    },
    couple(){
      // Double metal snap for mechanical push-rod / clevis coupling
      vibrate([10,20,14])
      try{
        const ac=getCtx();if(!ac)return false
        clickBurst(ac,0,.042,2400)
        tone(ac,{type:'triangle',from:520,to:780,dur:.075,gain:.055})
        clickBurst(ac,.055,.046,2600)
        tone(ac,{type:'sine',from:920,to:860,dur:.09,gain:.055,delay:.055})
        return true
      }catch{return false}
    },
    certify(){
      // Paper rustle + warm brass/ink stamp thunk on bench certification
      vibrate([12,40,26])
      try{
        const ac=getCtx();if(!ac)return false
        clickBurst(ac,0,.024,1200)
        tone(ac,{type:'triangle',from:160,to:78,dur:.11,gain:.09,delay:.08,filterHz:320})
        clickBurst(ac,.085,.04,900)
        ;[523.25,659.25,783.99,1046.5].forEach((hz,i)=>{
          tone(ac,{type:'triangle',from:hz,to:hz,dur:.24,gain:.048,delay:.11+i*.05})
        })
        return true
      }catch{return false}
    },
    blocked(){
      vibrate([12,30,12])
      try{const ac=getCtx();if(!ac)return false;tone(ac,{type:'triangle',from:155,to:105,dur:.095,gain:.07,filterHz:420});return true}catch{return false}
    },
    upload(){
      vibrate(10)
      try{
        const ac=getCtx();if(!ac)return false
        tone(ac,{type:'sine',from:523.25,to:523.25,dur:.075,gain:.06})
        tone(ac,{type:'sine',from:783.99,to:783.99,dur:.11,gain:.065,delay:.065})
        return true
      }catch{return false}
    },
    fit(stepIndex=0){
      vibrate(8)
      try{
        const ac=getCtx();if(!ac)return false
        const noteHz=PENTATONIC[Math.max(0,Math.min(PENTATONIC.length-1,stepIndex))]
        tone(ac,{type:'triangle',from:180,to:110,dur:.055,gain:.05})
        clickBurst(ac,.012,.03)
        tone(ac,{type:'triangle',from:noteHz,to:noteHz*1.005,dur:.14,gain:.065,delay:.014})
        return true
      }catch{return false}
    },
    complete(){
      vibrate([14,35,22])
      try{
        const ac=getCtx();if(!ac)return false
        ;[523.25,659.25,783.99,1046.5].forEach((hz,i)=>{
          tone(ac,{type:'triangle',from:hz,to:hz,dur:.28,gain:.055,delay:i*.055})
        })
        return true
      }catch{return false}
    },
    step(){
      try{const ac=getCtx();if(!ac)return false;tone(ac,{type:'sine',from:659.25,to:783.99,dur:.09,gain:.05});return true}catch{return false}
    }
  }

  function subscribe(fn){
    listeners.add(fn)
    fn(muted)
    return ()=>listeners.delete(fn)
  }

  return {play,fx,toggle,setMuted,subscribe,get muted(){return muted}}
}
