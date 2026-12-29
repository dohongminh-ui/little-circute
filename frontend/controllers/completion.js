import {repairNotes} from './repair-notes.mjs'
import {createShowcase} from '../models/showcase.js'

export function createCompletion(tools){
  const $=id=>document.getElementById(id)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let stage,frame,elapsed=0,lesson,previous
  const dialog=$('finish')
  const active=()=>!dialog.hidden
  function draw(){
    if(!active())return
    const caption=stage.draw(lesson.projectId,elapsed)
    if($('finishCaption').textContent!==caption)$('finishCaption').textContent=caption
  }
  function play(){
    cancelAnimationFrame(frame)
    const start=performance.now()
    function step(now){
      if(!active())return
      elapsed=Math.min(3,(now-start)/1000)
      draw()
      if(elapsed<3)frame=requestAnimationFrame(step)
    }
    step(start)
  }
  function open(project,sketch,readings,count,total,isFresh=false){
    if(active())return
    stage??=createShowcase(tools)
    lesson=project
    const {rows,description,rule,evidenceLabel}=repairNotes(project,sketch,readings)
    $('slipNumber').textContent='Ticket '+project.number+' · '+evidenceLabel
    $('finishedName').textContent=project.title
    $('finishStory').textContent=description
    $('finishRule').textContent=rule
    $('finishRows').replaceChildren(...rows.map(values=>{
      const row=document.createElement('div')
      values.forEach((text,i)=>{
        const cell=document.createElement(['span','b','strong'][i])
        cell.textContent=text;row.append(cell)
      })
      return row
    }))
    $('kept').textContent=count===total?'✓ Collection complete · '+count+' of '+total:'✓ Bench certified · '+count+' of '+total
    const nextBtn=$('nextMission')
    if(nextBtn){
      const nextIdx=tools.nextMissionIndex?.(project.projectId)
      const hasNext=nextIdx!=null&&nextIdx>=0
      nextBtn.hidden=!hasNext
    }
    const sealEl=dialog.querySelector('.seal')
    if(sealEl){
      sealEl.classList.toggle('silent',!isFresh)
    }
    previous=document.activeElement
    $('bench').inert=true
    document.body.classList.add('celebrating')
    dialog.hidden=false
    $('finishedName').tabIndex=-1
    $('finishedName').focus({preventScroll:true})
    if(isFresh)tools.audio?.fx.certify?.()
    if(reduced.matches){elapsed=3;draw()}else play()
  }
  function leave(mode){
    cancelAnimationFrame(frame)
    dialog.hidden=true
    document.body.classList.remove('celebrating')
    $('bench').inert=false
    tools.R.shadowMap.needsUpdate=true
    if(mode==='next'){tools.nextMission?.(lesson?.projectId);$('begin').focus({preventScroll:true})}
    else if(mode==='shelf'){tools.visitShelf();$('begin').focus({preventScroll:true})}
    else if(mode==='rebuild'){tools.rebuild()}
    else{
      tools.resume()
      ;(previous?.offsetWidth?previous:$('light')).focus({preventScroll:true})
    }
  }
  $('replay').onclick=play
  $('rebuildFromSlip').onclick=()=>leave('rebuild')
  $('continuePlay').onclick=()=>leave('bench')
  $('viewShelf').onclick=()=>leave('shelf')
  if($('nextMission'))$('nextMission').onclick=()=>leave('next')
  dialog.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.stopPropagation();leave(false)}
    if(e.key==='Tab'){
      const buttons=[...dialog.querySelectorAll('button')].filter(b=>!b.hidden&&!b.disabled)
      const i=buttons.indexOf(document.activeElement)
      e.preventDefault()
      buttons[i<0?(e.shiftKey?buttons.length-1:0):(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus()
    }
  })
  return {open,draw,get active(){return active()}}
}
