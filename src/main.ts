import {makeWarp} from './warp'
import {makeWorld} from './world'
import {sections,num} from './content'
import {makeOrbit} from './orbit'
import {scramble,toggleAudio,pulse} from './effects'
import {assemble} from './portrait'
import {atRest,flightDuration,flightPath,launchInterface,shotAt} from './arrival'
import {copyGate,labelGate,makeGate} from './gate'

const $=<E extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<E>(selector)!
const dialog=$<HTMLDialogElement>('#details')
const rail=$('#rail'),gate=$('#gate'),home=$('#home'),cube=$('#cube'),space=$('#space')
const portrait=$<HTMLImageElement>('#portrait')
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const end=sections.length-1
let index=0,travel=0,opening=0,expanded=false
let px=0,py=0,mx=0,my=0,last=0
let booting=true
const warp=makeWarp(dialog)
let drawInk:ReturnType<typeof assemble>|undefined
let launched=-3000,finishInterface:(()=>void)|undefined
let dirty=true
const world=makeWorld($('#world'))
const spinner=makeGate(cube,reduced,refresh,()=>{if(index&&!expanded)navigate(index)})
const showOrbit=makeOrbit(dialog,navigate,reduced,warp.view)
let origin=0,departed=0,duration=0
let routeFrom=0,pathStart=atRest,path=atRest
const hashIndex=()=>sections.findIndex(s=>s.toLowerCase()===location.hash.slice(1))
const draw= (now:number)=>{
  const dt=Math.min(.05,(now-last)*.001)
  if(!dirty && reduced)return
  if(dt<.014&&!dirty)return
  dirty=false
  last=now
  const ease=reduced?1:1-Math.exp(-dt*5.7)
  const phase=duration?Math.min(1,Math.max(0,(now-departed)/duration)):1
  const progress=phase*phase*(3-2*phase)
  travel=origin+(index-origin)*progress
  opening=warp.busy?warp.opening:Number(expanded)
  mx+=(px-mx)*ease;my+=(py-my)*ease
  const t=reduced?0:now/1000
  const fly=Math.min(1,travel*1.3)
  path=flightPath(progress,routeFrom,index,pathStart)
  const shot=shotAt(Math.max(0,(now-launched)*.001),fly,opening,t,path)
  space.style.setProperty('--cx',(shot.cx-path.east*1.6)*100+'%')
  space.style.setProperty('--east',String(path.east))
  space.style.setProperty('--cy',shot.cy*100+'%')
  space.style.setProperty('--flash',String(shot.flash))
  space.style.setProperty('--cover',String((1-fly)*Math.min(1,shot.time*.6)))
  const breakup=Math.min(1,travel/.55)
  home.style.opacity=breakup===1?'0':'1'
  home.style.setProperty('--copy',String(Math.max(0,1-travel*2.9)))
  home.style.setProperty('--break',String(breakup))
  home.style.transform=`scale(${1+fly*.65})`
  home.style.setProperty('--dx',shot.x+'px')
  home.style.setProperty('--dy',shot.y+'px')
  home.style.setProperty('--ink',String(Math.max(0,Math.min(1,shot.time-1))*(1-breakup)))
  if(!expanded&&breakup<1)drawInk?.(shot,breakup,mx,my)
  if(index){
    // Give the landing and takeoff room to play before revealing the next title.
    const wait=index===3?.39:routeFrom===3?.28:0
    spinner.draw(t,dt,mx,my,index,Math.min(1,(1-progress)/(1-wait)),opening)
  }
  world(t,travel,opening,mx,my,shot)
}
function tick(now:number){
  // Sample the lens before projecting the cube and world for this frame.
  warp.advance?.(now)
  if(!dialog.open&&(!booting||dirty))draw(now)
  if(!reduced)requestAnimationFrame(tick)
}
function refresh(){
  dirty=true
  if(reduced)requestAnimationFrame(tick)
}
addEventListener('resize',refresh)
addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||reduced)return
  px=e.clientX/innerWidth-.5
  py=.5-e.clientY/innerHeight
})
function ready(){
  if(!booting)return
  booting=false
  document.body.classList.add('ready')
  if(reduced)portrait.style.setProperty('--reveal','1')
  else {
    const reveal=()=>{drawInk=assemble($('#ascii'),portrait)}
    if(portrait.complete&&portrait.naturalWidth)reveal()
    else portrait.addEventListener('load',reveal,{once:true})
    launched=performance.now()
    finishInterface=launchInterface()
    refresh()
  }
  setTimeout(()=>$('#boot')?.remove(),720)
}
function skipLaunch(){
  if(!finishInterface)return
  finishInterface()
  finishInterface=undefined
  launched=Math.min(launched,performance.now()-3000)
}
function select(n:number){
  if(n<0||n>end)return
  if(booting&&n)ready()
  if(n!==index){
    skipLaunch()
    pathStart=path
    routeFrom=index
    origin=travel
    departed=performance.now()
    duration=reduced?0:flightDuration(index,n)
    pulse()
    if(index&&!reduced&&Math.abs(travel-index)<.22){
      const old=copyGate(gate)
      gate.after(old)
      const flight=old.animate([
        {transform:gate.style.transform,opacity:1},
        {transform:'translate(-50%,-50%) scale(3.7) rotate(-12deg)',opacity:0}
      ],{duration:350,easing:'cubic-bezier(.3,0,.2,1)'})
      flight.onfinish=()=>old.remove()
    }
    spinner.reset()
  }
  index=n
  document.body.dataset.index=String(n)
  home.inert=!!n
  gate.hidden=!n
  if(n){
    labelGate(gate,n)
    cube.setAttribute('aria-label','Enter '+sections[n])
  }
  $('#cue').textContent=n===end?'Back to start':n?'Scroll to continue':'Scroll to explore'
  $('#scroll').classList.toggle('reverse',n===end)
  rail.querySelectorAll('button').forEach((b,i)=>{
    if(i===n)b.setAttribute('aria-current','step')
    else b.removeAttribute('aria-current')
  })
  refresh()
}
function reveal(n:number){
  dialog.classList.toggle('menu',!n)
  showOrbit(n)
  if(!dialog.open)dialog.showModal()
  $('#close').focus({preventScroll:true})
}
function enter(n:number){
  ready()
  skipLaunch()
  if(n)select(n)
  expanded=true
  document.body.classList.add('inside')
  pulse()
  refresh()
  if(reduced||!n)reveal(n)
  else warp.play('enter',()=>reveal(n))
}
function leave(){
  expanded=false
  document.body.classList.remove('inside')
  dialog.close()
  refresh()
  if(location.hash)history.replaceState(null,'',location.pathname+location.search)
}
function back(){
  if(!expanded)return
  if(warp.busy)warp.finish()
  if(!dialog.open||reduced||dialog.classList.contains('menu'))leave()
  else{
    pulse()
    warp.play('exit',leave)
  }
}
function navigate(n:number){
  if(warp.blocking)return
  if(warp.busy)warp.finish()
  if(dialog.open&&!reduced){
    pulse()
    warp.play(n?'across':'exit',()=>{
      if(n){
        select(n)
        history.replaceState(null,'','#'+sections[n].toLowerCase())
        reveal(n)
      }else{
        leave()
        select(0)
      }
    })
    return
  }
  leave()
  select(n)
  if(n){
    history.pushState(null,'','#'+sections[n].toLowerCase())
    enter(n)
  }
}
addEventListener('popstate',()=>{
  if(warp.busy)warp.finish()
  const n=hashIndex()
  if(n>0)enter(n)
  else back()
})
dialog.addEventListener('cancel',e=>{e.preventDefault();back()})
$('#menuBtn').onclick=()=>enter(0)
$('#close').onclick=back
$('#brand').onclick=()=>{
  leave()
  ready()
  select(0)
  if(!reduced)for(const animation of $('.signature').getAnimations({subtree:true})){
    animation.currentTime=900 // Skip the extra delay reserved for the initial flight.
    animation.play()
  }
}
$('#scroll').onclick=()=>select((index+1)%sections.length)
$('#audio').onclick=()=>{
  const on=toggleAudio()
  $('#audio').setAttribute('aria-pressed',String(on))
  $('#mode').textContent=on?'On':'Off'
}
sections.forEach((s,i)=>{
  const b=document.createElement('button')
  b.innerHTML=`<span>${s}</span><small>${num(i)}</small>`
  b.setAttribute('aria-label','Go to '+s)
  b.onclick=()=>select(i)
  rail.append(b)
})
let lastWheel=-900,lastStep=-900,total=0
addEventListener('wheel',e=>{
  if(expanded||warp.busy||booting||e.ctrlKey)return
  const now=performance.now()
  if(now-lastWheel>150)total=0
  const burst=now-lastWheel<105
  lastWheel=now
  if(now-lastStep<(reduced?350:duration*(burst?.93:.76)))return
  total+=e.deltaY*(e.deltaMode===1?20:1)
  if(Math.abs(total)<30)return
  select(index+Math.sign(total))
  total=0;lastStep=now
},{passive:true})
let startY:number|undefined
addEventListener('touchstart',e=>{
  startY=expanded||warp.busy||booting||e.touches.length!==1||cube.contains(e.target as Node)?undefined:e.touches[0].clientY
},{passive:true})
addEventListener('touchend',e=>{
  if(expanded||startY===undefined)return
  const dy=startY-e.changedTouches[0].clientY
  if(Math.abs(dy)>38)select(index+Math.sign(dy))
  startY=undefined
},{passive:true})
addEventListener('keydown',e=>{
  if(expanded||warp.busy){
    if(e.key==='Escape'){e.preventDefault();back()}
    return
  }
  if(e.metaKey||e.ctrlKey||e.altKey)return
  const active=e.target instanceof HTMLButtonElement||e.target instanceof HTMLAnchorElement
  if(e.key==='Enter'&&!active&&index)navigate(index)
  else if(['ArrowDown','ArrowRight','PageDown'].includes(e.key)||(e.key===' '&&!active))select(index+1)
  else if(['ArrowUp','ArrowLeft','PageUp'].includes(e.key))select(index-1)
  else if(e.key==='Home')select(0)
  else if(e.key==='End')select(end)
  else if(e.key==='Escape')ready()
  else return
  e.preventDefault()
})
select(0)
$('#boot').onclick=ready
requestAnimationFrame(tick)
if(hashIndex()>0)enter(hashIndex())
else if(reduced)ready()
else{
  portrait.style.setProperty('--reveal','0')
  // 800 ms of black, 1.55 s fade, three full seconds of legible type, then scramble.
  setTimeout(()=>{if(booting)scramble($('#boot b'),'JoshMango',530)},5350)
  setTimeout(ready,5820)
  const roles=['Full-stack Developer','Android Developer','Python Developer']
  let i=0
  setInterval(()=>{
    if(booting||performance.now()-launched<3000||index||expanded||document.hidden)return
    scramble($('#roleText'),roles[++i%roles.length],420)
  },4500)
}
