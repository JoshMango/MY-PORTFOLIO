import {makeWorld} from './world'
import {sections,renderPage,num} from './content'
import {scramble,assemble,toggleAudio,pulse} from './effects'

const $=<E extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<E>(selector)!
const dialog=$<HTMLDialogElement>('#details')
const rail=$('#rail'),gate=$('#gate'),home=$('#home'),cube=$('#cube'),light=$('#light')
const portrait=$<HTMLImageElement>('#portrait')
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const end=sections.length-1
let index=0,travel=0,opening=0,expanded=false
let px=0,py=0,mx=0,my=0,last=0
let timer=0,booting=true
let dirty=true
const world=makeWorld($('#world'))
const hashIndex=()=>sections.findIndex(s=>s.toLowerCase()===location.hash.slice(1))
const draw= (now:number)=>{
  const dt=Math.min(.05,(now-last)*.001)
  if(!dirty && reduced)return
  if(dt<.014&&!dirty)return
  dirty=false
  last=now
  const ease=reduced?1:1-Math.exp(-dt*5.7)
  travel+=(index-travel)*ease
  if(Math.abs(travel-index)<.001)travel=index
  opening+=(Number(expanded)-opening)*ease
  mx+=(px-mx)*ease;my+=(py-my)*ease
  const t=reduced?0:now/1000
  const fly=Math.min(1,travel*1.3)
  const mobile=matchMedia('(max-width:720px) and (orientation:portrait)').matches
  const center=(mobile?55:65.7)*(1-fly)+(50+26*opening)*fly
  light.style.setProperty('--cx',center+'%')
  light.style.setProperty('--cy',((mobile?35:49)*(1-fly)+50*fly)+'%')
  $('#space').style.setProperty('--cx',light.style.getPropertyValue('--cx'))
  $('#space').style.setProperty('--cy',light.style.getPropertyValue('--cy'))
  $('#space').style.setProperty('--cover',String(1-fly))
  home.style.opacity=String(Math.max(0,1-travel*2.25))
  home.style.transform=`scale(${1+fly*.65})`
  home.style.setProperty('--dx',mx*11+'px')
  home.style.setProperty('--dy',-my*8+'px')
  const diff=travel-index
  if(index>0){
    gate.style.opacity=String(Math.max(0,1-Math.abs(diff)*1.3))
    gate.style.setProperty('--bob',Math.sin(t*1.1)*9+'px')
    gate.style.setProperty('--roll',Math.sin(t*.65)*2+'deg')
    gate.style.transform=`translate(-50%,-50%) translateX(${opening*26}vw)
      scale(${Math.max(.001,Math.pow(2.45,diff*2))*(1+opening*.12)}) rotate(${diff*27+opening*20}deg)`
  }
  world(t,travel,opening,mx,my)
}
function tick(now:number){
  draw(now)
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
  if(!reduced&&portrait.naturalWidth)assemble($('#ascii'),portrait)
  else portrait.style.opacity='1'
  setTimeout(()=>$('#boot').remove(),450)
}
function select(n:number){
  if(n<0||n>end)return
  if(booting&&n)ready()
  if(n!==index){
    pulse()
    if(index&&!reduced&&Math.abs(travel-index)<.22){
      const old=gate.cloneNode(true) as HTMLElement
      old.className='leaving'
      old.inert=true
      gate.after(old)
      const forward=n>index
      const flight=old.animate([
        {transform:gate.style.transform,opacity:1},
        {transform:forward?'translate(-140%,-38%) scale(3.4) rotate(-22deg)':'translate(-50%,-50%) scale(.06) rotate(24deg)',opacity:0}
      ],{duration:490,easing:'cubic-bezier(.3,0,.2,1)'})
      flight.onfinish=()=>old.remove()
    }
  }
  index=n
  document.body.dataset.index=String(n)
  home.inert=!!n
  gate.hidden=!n
  if(n){
    $('#counter').textContent=num(n)+' / '+num(end)
    $('#section').textContent=sections[n]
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
function openPanel(n:number){
  ready()
  window.clearTimeout(timer)
  if(n)select(n)
  expanded=true
  pulse()
  refresh()
  timer=window.setTimeout(()=>{
    $('#trail').textContent=n?num(n)+' / '+sections[n]:'JoshMango'
    $('article').innerHTML=renderPage(n)
    $('.panel').scrollTop=0
    dialog.showModal()
    $('#close').focus()
    const copy=document.getElementById('copy')
    if(copy)copy.onclick=async()=>{
      try{
        await navigator.clipboard.writeText('https://github.com/JoshMango')
        copy.textContent='Copied ✓'
      } catch {copy.textContent='github.com/JoshMango'}
    }
  },reduced||!n?0:420)
}
function closePanel(){
  window.clearTimeout(timer)
  expanded=false
  dialog.close()
  refresh()
  if(location.hash)history.replaceState(null,'',location.pathname+location.search)
}
function navigate(n:number){
  closePanel()
  select(n)
  if(n){
    history.pushState(null,'','#'+sections[n].toLowerCase())
    openPanel(n)
  }
}
addEventListener('popstate',()=>{
  const n=hashIndex()
  if(n>0)openPanel(n)
  else closePanel()
})
dialog.addEventListener('cancel',e=>{e.preventDefault();closePanel()})
dialog.onclick=e=>{
  if(e.target===dialog)closePanel()
  const jump=(e.target as Element).closest<HTMLElement>('[data-go]')
  if(jump)navigate(Number(jump.dataset.go))
}
$('#menuBtn').onclick=()=>openPanel(0)
$('#close').onclick=closePanel
$('#brand').onclick=()=>{
  closePanel()
  ready()
  select(0)
  if(!reduced)for(const animation of $('.signature').getAnimations({subtree:true})){
    animation.currentTime=0
    animation.play()
  }
}
$('#scroll').onclick=()=>select((index+1)%sections.length)
cube.onclick=()=>{if(!expanded)navigate(index)}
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
  if(expanded||e.ctrlKey)return
  const now=performance.now()
  if(now-lastWheel>150)total=0
  const burst=now-lastWheel<105
  lastWheel=now
  if(now-lastStep<(burst?710:390))return
  total+=e.deltaY*(e.deltaMode===1?20:1)
  if(Math.abs(total)<30)return
  select(index+Math.sign(total))
  total=0;lastStep=now
},{passive:true})
let startY:number|undefined,startX=0
addEventListener('touchstart',e=>{
  startY=expanded||e.touches.length!==1?undefined:e.touches[0].clientY
  startX=e.touches[0].clientX
},{passive:true})
addEventListener('touchend',e=>{
  if(expanded||startY===undefined)return
  const dy=startY-e.changedTouches[0].clientY
  const dx=startX-e.changedTouches[0].clientX
  if(Math.abs(dy)>38)select(index+Math.sign(dy))
  // Some touch browsers suppress the synthetic click just after a swipe.
  else if(index&&Math.hypot(dx,dy)<14&&cube.contains(e.target as Node)){
    if(e.cancelable)e.preventDefault()
    navigate(index)
  }
  startY=undefined
},{passive:false})
addEventListener('keydown',e=>{
  if(expanded){
    if(e.key==='Escape'){e.preventDefault();closePanel()}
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
requestAnimationFrame(tick)
if(hashIndex()>0)openPanel(hashIndex())
else if(reduced)ready()
else{
  portrait.style.opacity='0'
  setTimeout(()=>{if(booting)scramble($('#boot b'),'JoshMango',480)},420)
  setTimeout(ready,1020)
  const roles=['Full-stack Developer','Android Developer','Python Developer']
  let i=0
  setInterval(()=>{
    if(index||expanded||document.hidden)return
    scramble($('#roleText'),roles[++i%roles.length],420)
  },4500)
}
