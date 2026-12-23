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
    await page.screenshot({path:'.work/'+label+'-home.jpg',quality:93})
    const distant=page.locator('.gate[inert]:visible').filter({hasText:'Roles'})
    const preview=await distant.boundingBox()
    assert.ok(preview&&preview.width>20&&preview.width<100)
    await page.mouse.wheel(0,360)
    await page.waitForFunction(()=>{
      const gate=document.querySelector('#gate')
      const width=gate.getBoundingClientRect().width
      return width>gate.clientWidth*.25&&width<gate.clientWidth*.65&&Number(gate.style.opacity)>.9
    },undefined,{timeout:4000})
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
    await page.waitForSelector('dialog[open]')
    assert.equal(await page.textContent('#heading'),'Roles')
    assert.equal(await page.locator('.satellite').count(),3)
    await page.click('#next')
    await page.waitForSelector('#heading:text("Projects")')
    await page.waitForTimeout(1150)
    const cubes=page.locator('.satellite')
    assert.equal(await cubes.count(),6)
    await cubes.nth(2).hover()
    assert.equal(await page.textContent('#caption h3'),'MyGenshinDashboard')
    assert.equal(await page.locator('#caption a').count(),2)
    const oldPosition=await cubes.first().boundingBox()
    await page.mouse.move(720,320)
    await page.mouse.down()
    await page.mouse.move(530,320,{steps:8})
    await page.mouse.up()
    await page.waitForTimeout(900)
    const newPosition=await cubes.first().boundingBox()
    assert.ok(Math.abs(newPosition.x-oldPosition.x)>100)
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('dialog[open]').count(),0)
    assert.deepEqual(errors,[])
    await page.close()
  }
} finally {await browser.close()}
