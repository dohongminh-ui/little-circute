import { preset, sketches, validate } from './projects.mjs'

const key='little-circuit.sketchbook.v1'

/** Keep the legacy single draft available until the new library has been saved. */
export function restore() {
  const drafts=new Map()
  let current
  try {
    const book=JSON.parse(localStorage.getItem(key))
    const legacy=book ? null : JSON.parse(localStorage.getItem('little-circuit.lab.v1'))
    for (const item of book?.projects ?? (legacy?[legacy]:[])) {
      try {
        const draft=validate(item)
        drafts.set(draft.name,draft)
      } catch { /* A damaged entry must not prevent recovery of the others. */ }
    }
    current=drafts.get(book?.active) ?? drafts.values().next().value
  } catch { /* Blocked storage still permits editing and export. */ }
  current ??= preset('Night Light')
  drafts.set(current.name,current)
  return {drafts,current}
}

export function persist(drafts,active) {
  localStorage.setItem(key,JSON.stringify({active,projects:[...drafts.values()]}))
}

/** Choose a non-destructive destination for new examples and imported files. */
export function availableName(name,drafts) {
  let candidate=name
  for (let n=2; drafts.has(candidate); n++) candidate=name.slice(0,90)+' ('+n+')'
  return candidate
}

export function sketchbook(drafts,current,activate,rename) {
  const $=id=>document.getElementById(id)
  const dialog=$('book')
  let action
  $('library').onclick=()=>{
    $('names').replaceChildren()
    for (const draft of drafts.values()) {
      const b=document.createElement('button')
      b.textContent=draft.name+(draft===current()?' · active':'')
      b.onclick=()=>{dialog.close();activate(draft)}
      $('names').append(b)
    }
    $('nameForm').hidden=true
    dialog.showModal()
  }
  for (const button of dialog.querySelectorAll('[data-action]')) {
    button.onclick=()=>{
      action=button.dataset.action
      $('nameForm').hidden=false
      $('applyName').textContent=action+' sketch'
      $('nameError').textContent=''
      $('sketchName').value=action==='Rename'?current().name:
        availableName(action==='New'?'Untitled':current().name.slice(0,90)+' copy',drafts)
      $('sketchName').select()
    }
  }
  $('nameForm').onsubmit=event=>{
    event.preventDefault()
    const name=$('sketchName').value.trim()
    if (!name || drafts.has(name) || Object.hasOwn(sketches,name)) {
      $('nameError').textContent='Choose a different, unused name.'
      return
    }
    dialog.close()
    if (action==='Rename') rename(name)
    else {
      const next=action==='New'?{...preset('Night Light'),lesson:null,source:'void setup() {\n}\n\nvoid loop() {\n}\n'}:structuredClone(current())
      activate({...next,name})
    }
  }
}
