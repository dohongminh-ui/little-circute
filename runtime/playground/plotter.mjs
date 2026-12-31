import { parseSeries, labels, csv } from './plot-data.mjs'

const $=id=>document.getElementById(id)
const palette=['#90e5bb','#ffc478','#93c8ff','#efa6da','#ecdf88','#b9b1ff','#fe9684','#9ff8fb']

/** Maintain a bounded history separate from the optional frozen display. */
export function plotter() {
  const canvas=$('chart')
  let points=[], frozen=null, cursor=null, pending=false

  function visible() {
    const data=frozen ?? points
    const windowMs=Number($('window').value)*1000
    if (!windowMs || !data.length) return data
    return data.filter(p=>p.timestamp>=data.at(-1).timestamp-windowMs)
  }
  function refresh() {
    if ($('plot').hidden || pending) return
    pending=true
    requestAnimationFrame(()=>{pending=false;draw()})
  }
  function draw() {
    const data=visible()
    const keys=labels(data)
    $('csv').disabled=!data.length
    const width=canvas.clientWidth,height=canvas.clientHeight
    if (!height || !width) return
    const ratio=window.devicePixelRatio||1
    canvas.width=width*ratio
    canvas.height=height*ratio
    const ctx=canvas.getContext('2d')
    ctx.scale(ratio,ratio)
    ctx.font='12px Plex, monospace'
    ctx.fillStyle='#c1dace'
    $('legend').replaceChildren()
    if (!data.length) {
      $('legend').textContent='Waiting for numeric serial output'
      ctx.fillText('Try Serial Pair or Smooth Light.',10,height/2)
      return
    }
    const start=data[0].timestamp,end=data.at(-1).timestamp
    const values=data.flatMap(p=>[...p.values.values()])
    const guide=$('threshold').valueAsNumber
    if (Number.isFinite(guide)) values.push(guide)
    const scale=Number($('scale').value)
    let lo=scale?0:Math.min(...values),hi=scale||Math.max(...values)
    if (!scale) {
      const pad=(hi-lo)*0.1||Math.max(1,Math.abs(hi)*0.1)
      lo-=pad
      hi+=pad
    }
    const left=61,right=width-12,top=12,bottom=height-25
    const x=p=>left+(right-left)*(p.timestamp-start)/(end-start||1)
    const y=v=>bottom-(bottom-top)*(v-lo)/(hi-lo)
    const horizontal=(v,color)=>{
      const pos=y(v)
      ctx.strokeStyle=color
      ctx.beginPath()
      ctx.moveTo(left,pos)
      ctx.lineTo(right,pos)
      ctx.stroke()
      ctx.fillStyle=color==='#37534b'?'#a9c6b9':color
      ctx.textAlign='right'
      ctx.fillText(String(+v.toPrecision(4)),left-7,pos+4,51)
    }
    for(let i=0;i<=4;i++) horizontal(lo+(hi-lo)*i/4,'#37534b')
    ctx.fillText(end+' ms',right,height-4)
    ctx.textAlign='left'
    ctx.fillText(start+' ms',left,height-4)
    if (guide>=lo && guide<=hi) {
      ctx.setLineDash([5,4])
      horizontal(guide,'#ffb390')
      ctx.setLineDash([])
    }
    const index=Math.min(cursor??data.length-1,data.length-1)
    const point=data[index]
    $('legend').append(point.timestamp+' ms')
    ctx.save()
    ctx.beginPath()
    ctx.rect(left-3,top-3,right-left+6,bottom-top+6)
    ctx.clip()
    ctx.fillStyle='#a2baae80'
    ctx.fillRect(x(point),top,1,bottom-top)
    for(const [i,key] of keys.entries()) {
      const color=palette[i]
      ctx.strokeStyle=ctx.fillStyle=color
      ctx.lineWidth=2
      ctx.beginPath()
      for (const p of data) if (p.values.has(key)) ctx.lineTo(x(p),y(p.values.get(key)))
      ctx.stroke()
      const v=point.values.get(key)
      if (v!==undefined) {
        ctx.beginPath()
        ctx.arc(x(point),y(v),3,0,2*Math.PI)
        ctx.fill()
      }
      const label=document.createElement('span')
      label.style.color=color
      label.textContent=key+' '+(v??'—')
      $('legend').append(label)
    }
    ctx.restore()
  }

  canvas.onpointermove=event=>{
    const data=visible()
    if (!data.length) return
    const target=data[0].timestamp+(event.offsetX-61)/(canvas.clientWidth-73)*(data.at(-1).timestamp-data[0].timestamp)
    cursor=data.reduce((best,p,i)=>Math.abs(p.timestamp-target)<Math.abs(data[best].timestamp-target)?i:best,0)
    refresh()
  }
  canvas.onpointerleave=()=>{cursor=null;refresh()}
  canvas.onkeydown=e=>{
    const last=visible().length-1
    if (last<0) return
    const move={Home:0,End:last,ArrowLeft:Math.max(0,(cursor??last)-1),ArrowRight:Math.min(last,(cursor??last)+1)}
    if (!Object.hasOwn(move,e.key)) return
    e.preventDefault()
    cursor=move[e.key]
    refresh()
  }
  function hold(data) {
    frozen=data
    cursor=null
    $('hold').textContent=frozen?'Live':'Hold'
    refresh()
  }
  $('hold').onclick=()=>hold(frozen?null:[...points])
  for (const id of ['window','scale','threshold']) $(id).oninput=()=>{cursor=null;refresh()}
  $('csv').onclick=()=>{
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([csv(visible())],{type:'text/csv'}))
    link.download='serial.csv'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }
  new ResizeObserver(refresh).observe(canvas)
  return {
    refresh,
    snapshot() {
      return {points,frozen,cursor,seconds:$('window').value,scale:$('scale').value,guide:$('threshold').value}
    },
    restore(saved) {
      points=saved?.points ?? []
      $('window').value=saved?.seconds ?? '0'
      $('scale').value=saved?.scale ?? '0'
      $('threshold').value=saved?.guide ?? ''
      hold(saved?.frozen ?? null)
      cursor=saved?.cursor ?? null
    },
    reset() {
      points=[]
      hold(null)
    },
    append(lines) {
      if (!lines.length) return
      points.push(...parseSeries(lines))
      if (points.length>1000) points.splice(0,points.length-1000)
      if (!frozen) refresh()
    }
  }
}
