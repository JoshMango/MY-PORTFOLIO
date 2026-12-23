import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { copyFile, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const live = process.argv[2]
await mkdir('.work', {recursive:true})
await copyFile('dist/index.html','.work/standalone.html')
const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try {
  const targets = live ? [live] : ['index.html','.work/standalone.html'].map(f=>pathToFileURL(f).href)
  for (const [i,url] of targets.entries()){
    const page = await browser.newPage({offline:!live,viewport:{width:1440,height:900}})
    // Sample the approach even on software renderers that skip several
    // hundred milliseconds between frames. Release the clock after the check.
    await page.addInitScript(()=>{
      const frame=window.requestAnimationFrame.bind(window)
      addEventListener('wheel',()=>{window.sampleAt=performance.now()+650},{once:true,passive:true})
      window.requestAnimationFrame=fn=>frame(t=>fn(Math.min(t,window.sampleAt??Infinity)))
    })
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('requestfailed',r=>errors.push(r.url().slice(0,120)))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
    await page.goto(url,{waitUntil:'commit'})
    await page.waitForSelector('body.ready',{timeout:15000})
    await page.evaluate(()=>document.fonts.ready)
    const state=await page.evaluate(()=>({
      art:[...document.images].map(im=>im.naturalWidth),
      canvas:document.querySelector('#world').width,
      fonts:[...document.fonts].filter(f=>f.family.includes('Josh')).map(f=>f.status),
      letterWidth:document.querySelector('.signature text').getComputedTextLength(),
      sheet:document.styleSheets.length
    }))
    console.log(url,state,errors)
    assert.ok(state.art.every(Boolean)&&state.sheet&&state.canvas>=1440)
    assert.deepEqual(state.fonts,['loaded'])
    assert.ok(Math.abs(state.letterWidth-674)<1)
    const label=live?'live':'local'+i
    await page.waitForTimeout(4700)
    const portrait=page.locator('#ascii.ink')
    await portrait.waitFor({state:'visible'})
    const initial=await portrait.evaluate(el=>el.style.transform)
    const signature=await page.locator('.signature').boundingBox()
    await page.waitForFunction(previous=>document.querySelector('#ascii').style.transform!==previous,initial)
    const rigid=await portrait.evaluate(el=>{
      const m=new DOMMatrix(getComputedStyle(el).transform)
      return m.is2D&&Math.abs(m.a-m.d)<1e-5&&Math.abs(m.b+m.c)<1e-5
    })
    assert.ok(rigid,'Floating must preserve the aspect ratio and angles of the original portrait')
    assert.deepEqual(await page.locator('.signature').boundingBox(),signature)
    await page.screenshot({path:'.work/'+label+'-home.jpg',quality:93})
    assert.equal(await page.locator('.gate:visible').count(),0)
    await page.mouse.wheel(0,360)
    await page.waitForFunction(()=>{
      const gate=document.querySelector('#gate')
      const rect=gate.getBoundingClientRect()
      const opacity=Number(gate.style.opacity)
      return Math.abs(rect.x+rect.width/2-innerWidth/2)<1&&Math.abs(rect.y+rect.height/2-innerHeight/2)<1
        &&opacity>.2&&opacity<.7&&gate.style.getPropertyValue('--label')==='0'&&gate.style.filter!=='none'
    },undefined,{timeout:10000})
    await page.evaluate(()=>delete window.sampleAt)
    await page.waitForFunction(()=>document.querySelector('#gate').style.getPropertyValue('--hint')==='1')
    await page.waitForTimeout(350)
    await page.screenshot({path:'.work/'+label+'-cube.jpg',quality:90})
    const gate=page.locator('#cube .solid')
    assert.equal(await gate.locator('.face').count(),6)
    const yaw=()=>gate.evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).m11)
    assert.ok(await yaw()>.6)
    await page.mouse.move(720,450)
    await page.mouse.down()
    await page.mouse.move(1000,390,{steps:6})
    await page.waitForFunction(()=>new DOMMatrix(getComputedStyle(document.querySelector('#cube .solid')).transform).m11<-.6)
    await page.mouse.up()
    await page.waitForTimeout(650)
    assert.equal(await page.locator('dialog[open]').count(),0)
    assert.equal(await page.getAttribute('body','data-index'),'1')
    await page.click('#cube')
    await page.waitForSelector('#warp')
    await page.waitForSelector('dialog[open]')
    assert.equal(await page.textContent('#heading'),'Roles')
    assert.equal(await page.locator('.satellite').count(),3)
    const waitForOrbit=()=>page.waitForFunction(()=>{
      const heading=document.querySelector('#heading')
      return !document.querySelector('#warp')&&document.querySelector('#caption').style.opacity===''
        &&Math.abs(new DOMMatrix(getComputedStyle(heading).transform).m11-1)<.001
    })
    await waitForOrbit()
    await page.click('#next')
    await page.waitForSelector('#heading:text("Projects")')
    await waitForOrbit()
    const cubes=page.locator('.satellite')
    assert.equal(await cubes.count(),6)
    const planet=cubes.nth(2)
    assert.equal(await planet.locator('.face').count(),6)
    const hover=await planet.boundingBox()
    await page.mouse.move(hover.x+hover.width/2,hover.y+hover.height/2)
    assert.equal(await page.textContent('#caption h3'),'MyGenshinDashboard')
    assert.equal(await page.locator('#caption a').count(),2)
    await page.mouse.down()
    await page.mouse.move(hover.x+hover.width/2+115,hover.y+hover.height/2,{steps:6})
    await page.waitForFunction(()=>new DOMMatrix(getComputedStyle(document.querySelectorAll('.satellite .block')[2]).transform).m11<-.35)
    await page.mouse.up()
    assert.equal(await page.textContent('#caption h3'),'MyGenshinDashboard')
    await page.click('#resetView')
    await page.waitForFunction(()=>{
      const rect=document.querySelector('.satellite').getBoundingClientRect()
      return Math.abs(rect.x+rect.width/2-innerWidth/2)<35
    })
    const oldPosition=await cubes.first().boundingBox()
    // A delayed mouseup is correctly treated as a hold. Timestamp the flick
    // independently of the software renderer and the automation round trip.
    const input=await page.context().newCDPSession(page)
    const timestamp=Date.now()/1000
    await input.send('Input.dispatchMouseEvent',{type:'mousePressed',x:720,y:320,button:'left',buttons:1,timestamp})
    for(let i=1;i<=5;i++)await input.send('Input.dispatchMouseEvent',{
      type:'mouseMoved',x:720-27*i,y:320,button:'left',buttons:1,timestamp:timestamp+i*.018
    })
    await input.send('Input.dispatchMouseEvent',{type:'mouseReleased',x:585,y:320,button:'left',buttons:0,timestamp:timestamp+.1})
    await input.detach()
    const released=await cubes.first().boundingBox()
    // A fixed sleep can end before the next paint on a software renderer.
    // Sample three actual frames so that ordinary orbital drift stays small.
    await page.evaluate(()=>new Promise(done=>{
      requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))
    }))
    const coasting=await cubes.first().boundingBox()
    assert.ok(Math.hypot(coasting.x-released.x,coasting.y-released.y)>6,'Orbit camera should coast after a flick')
    await page.waitForTimeout(900)
    const newPosition=await cubes.first().boundingBox()
    assert.ok(Math.abs(newPosition.x-oldPosition.x)>100)
    await page.click('#resetView')
    await page.mouse.move(720,320)
    await page.mouse.down()
    await page.mouse.move(720,65,{steps:8})
    await page.mouse.up()
    await page.waitForFunction(()=>document.querySelector('.satellite').getBoundingClientRect().bottom<innerHeight*.36)
    await page.mouse.move(720,320)
    await page.mouse.wheel(0,-230)
    await page.waitForFunction(()=>parseInt(document.querySelector('#resetView').textContent)>120)
    await page.click('#resetView')
    assert.equal(await page.textContent('#resetView'),'100%')
    await page.keyboard.press('Escape')
    await page.waitForSelector('#warp')
    // The cube should still be pulling away well after the tunnel clears.
    await page.waitForFunction(()=>{
      const gate=document.querySelector('#gate')
      const m=new DOMMatrix(getComputedStyle(gate).transform)
      const zoom=Math.hypot(m.a,m.b)
      return !document.querySelector('dialog[open]')&&Number(gate.style.opacity)>.8&&zoom>1.1&&zoom<2.5
    },undefined,{timeout:10000})
    await page.waitForFunction(()=>{
      const gate=document.querySelector('#gate')
      return !document.querySelector('#warp')&&!gate.style.translate&&!document.querySelector('#space').style.scale
        &&Math.abs(new DOMMatrix(getComputedStyle(gate).transform).a-1)<.001
    })
    assert.equal(await page.getAttribute('body','data-index'),'2')
    assert.equal(await page.locator('dialog[open]').count(),0)
    assert.deepEqual(errors,[])
    await page.close()
  }
} finally {await browser.close()}
