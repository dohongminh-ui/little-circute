// Optional browser regression. Requires Playwright with Chromium and WebGL 2.
// Shelf entry uses real input. Subsequent DOM actions exercise handlers, not hit testing.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const browser=await chromium.launch()
try{
  for(const mobile of [false,true]){
    const errors=[]
    const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1200,height:740},hasTouch:mobile,reducedMotion:"reduce"})
    p.setDefaultTimeout(60000)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await p.goto(new URL('../index.html',import.meta.url).href)
    await p.locator('#modeRepair')[mobile?'tap':'click']()
    await p.locator('#begin')[mobile?'tap':'click']()

    await p.evaluate(()=>{
     const el=id=>document.getElementById(id),click=id=>el(id).click()
     click('wireMenu');const count=el('lead').options.length
     click('returnWire');click('undo')
     if(el('lead').options.length!==count)throw Error('undo')
     click('closeWires');click('fold')
     if(!el('notebook').hidden)throw Error('fold')
     click('unfold')
     if(el('notebook').hidden)throw Error('unfold')
     click('hold');if(el('hold').textContent!=='Clear')throw Error('hold')
     click('hold');click('code')
     el('limit').value=-1;el('limit').dispatchEvent(new Event('input',{bubbles:true}))
     if(!el('apply').disabled)throw Error('invalid')
     el('limit').value=600;el('pin').value='A1';el('op').value='>';el('op').dispatchEvent(new Event('input',{bubbles:true}));click('apply')
     el('light').value=11;el('light').dispatchEvent(new Event('input'));click('code')
    })
    // Wait past the 650 ms automatic invitation while the editor remains open.
    await p.waitForTimeout(1000)
    await p.evaluate(()=>{
     const el=id=>document.getElementById(id)
     if(el('edit').hidden||!el('assembly').hidden)throw Error('draft interrupted')
     el('cancel').click();el('action').click()
     if(el('assembly').hidden)throw Error(el('action').textContent)
    })

    await p.evaluate(()=>{
     const el=id=>document.getElementById(id),click=id=>el(id).click()
     for(let i=0;i<50&&el('finishBuild').hidden;i++){
     if(!el('screwTarget').hidden)click('screwTarget')
     else if(!el('wireTarget').hidden)click('wireTarget')
     else {document.querySelector('#modules button:not(:disabled):not(.locked)').click();click('mount')}
     }
     if(el('finishBuild').hidden)throw Error(el('assemblyHint').innerText)
     click('stepAuto');if(el('stepAuto').textContent!=='Pause')throw Error('play')
     click('stepNext');if(el('stepAuto').textContent==='Pause')throw Error('pause')
     click('stepLive');click('finishBuild');if(el('finish').hidden)throw Error('slip')
     click('continuePlay');if(!el('finish').hidden||el('bench').inert)throw Error('resume')
    })
    await p.evaluate(()=>{
     const el=id=>document.getElementById(id),click=id=>el(id).click()
     click('toShelf');click('modeIrl');click('begin')
     if(el('liveDevice').textContent!=='LED open')throw Error('build')
     click('toShelf');click('modeRepair');click('begin')
     if(el('action').textContent!=='View repair notes')throw Error('resume')
     click('action');click('viewShelf')
    })
    assert.deepEqual(errors,[])
    console.log('Night Light passed',mobile?'touch':'desktop')
  }
}finally{
  await browser.close()
}
