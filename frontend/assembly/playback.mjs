// Only running owns an interval. Pausing holds the highlighted instruction.
export function createPlayback(render,clock=globalThis){
  let mode='live',index=-1,timer
  function send(event){
    if(event==='tick'&&mode!=='running')return
    const previous=mode
    switch(event){
      case 'live':mode='live';index=-1;break
      case 'toggle':
        mode=mode==='running'?'paused':'running'
        if(index<0)index=0
        break
      case 'next':mode='paused';index=(index+1)%3;break
      case 'tick':index=(index+1)%3;break
      default:throw new Error('Unknown playback event '+event)
    }
    if(previous==='running'&&mode!=='running')clock.clearInterval(timer)
    if(previous!=='running'&&mode==='running')timer=clock.setInterval(()=>send('tick'),1150)
    render(mode,event)
  }
  return {send,get index(){return index},get mode(){return mode}}
}
