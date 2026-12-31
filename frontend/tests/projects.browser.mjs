// Optional end-to-end run against the offline build with Playwright Chromium.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {lessons} from '../../projects/lessons.mjs'

const browser=await chromium.launch()
try{
  for(const mobile of [false,true]){
    const errors=[]
    const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1200,height:740},hasTouch:mobile,reducedMotion:'reduce'})
    p.setDefaultTimeout(90000)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const press=selector=>p.locator(selector)[mobile?'tap':'click']()
    const click=id=>press('#'+id)
    const setRange=(id,n)=>p.locator('#'+id).evaluate((el,n)=>{
      el.value=n
      el.dispatchEvent(new Event('input',{bubbles:true}))
    },n)
    await p.goto(new URL('../index.html',import.meta.url).href)
    for(const i of [1,2,0]){
      const {title,wire,output,demo,initial}=lessons[i]
      console.log(mobile?'touch':'desktop',title)
      await press('#choices button:nth-child('+(i+1)+')')
      await click('modeRepair')
      await click('begin')
      assert.equal(await p.textContent('#subject'),title)
      if(i){
        await click('wireMenu')
        await p.selectOption('#lead','3')
        await p.selectOption('#end0',output)
        await click('closeWires')
      }
      await click('code')
      await p.selectOption('#pin',wire)
      await p.selectOption('#op',i?'<':'>')
      await p.fill('#limit',String([600,300,20][i]))
      await click('apply')
      await setRange('light',initial)
      await setRange('light',demo)
      if(i===2){
        await p.waitForFunction(()=>document.querySelector('#progress').textContent==='2/3')
        await setRange('light',50)
      }
      await p.waitForSelector('#assembly')
      console.log(title,'assembly')
      for(let n=0;n<50&&!await p.isVisible('#finishBuild');n++){
        if(await p.isVisible('#screwTarget'))await click('screwTarget')
        else if(await p.isVisible('#wireTarget'))await click('wireTarget')
        else{
          await p.locator('#modules button:not(:disabled):not(.locked)').first()[mobile?'tap':'click']()
          await click('mount')
        }
      }
      assert.ok(await p.isVisible('#finishBuild'),title+' assembly did not complete')
      for(const n of [initial,demo]){
        await setRange('trial',n)
        const result=await p.textContent('#result')
        console.log(result)
        if(i===2)assert.ok(result.includes(n===demo?'Shaft 80°':'Shaft 0°'))
        assert.ok(result.includes(i===2?(n===demo?'Open':'Closed'):(n===demo?'LED ON':'LED OFF')))
      }
      if(i===2){
        await click('toggleLinkage')
        assert.match(await p.textContent('#result'),/uncoupled/)
        await click('toggleLinkage')
        assert.match(await p.textContent('#result'),/Shaft 80° · Open/)
        await click('stepNext')
        await setRange('trial',50)
        assert.match(await p.textContent('#result'),/Shaft 80° · Open/)
        await click('stepNext')
        assert.match(await p.textContent('#result'),/Shaft 80° · Open/)
        await click('stepNext')
        assert.match(await p.textContent('#result'),/Shaft 0° · Closed/)
        await click('stepLive')
      }
      await click('finishBuild')
      assert.equal(await p.textContent('#finishedName'),title)
      assert.match(await p.textContent('#slipNumber'),/Measured on bench/)
      assert.equal(await p.locator('#finishRows > div').count(),2)
      console.log(await p.innerText('#finishRows'))
      await click('continuePlay')
      await click('toShelf')
      assert.match(await p.locator('#choices button').nth(i).textContent(),/built/i)
      assert.deepEqual(errors,[])
    }
    assert.match(await p.textContent('#shelfCount'),/Collection complete/)
    await p.reload()
    await p.waitForSelector('#begin')
    assert.match(await p.textContent('#shelfCount'),/Collection complete/)
    assert.deepEqual(errors,[])
    console.log('Collection passed',mobile)
    await p.close()
  }
}finally{await browser.close()}
