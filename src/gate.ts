import type {Shot} from './arrival'
import {sections,num} from './content'

const clamp=(x:number)=>Math.min(1,Math.max(0,x))

export function labelGate(gate:HTMLElement,n:number){
  gate.querySelectorAll('small').forEach(el=>el.textContent=num(n)+' / '+num(sections.length-1))
  gate.querySelectorAll('strong').forEach(el=>el.textContent=sections[n])
}

export function copyGate(gate:HTMLElement){
  const copy=gate.cloneNode(true) as HTMLElement
  copy.removeAttribute('id')
  copy.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'))
  copy.inert=true
  copy.setAttribute('aria-hidden','true')
  return copy
}

// The distant faces and the interactive button share one projection. One
// section away, the cube is about seven times farther from the lens.
function project(gate:HTMLElement,n:number,distance:number,side:number,t:number,shot:Shot,opening:number){
  const angle=n*2.2+t*.77
  const phone=innerWidth<=720&&innerHeight>=innerWidth
  const span=Math.min(innerWidth*.296,innerHeight*.36)
  const launch=clamp((shot.time-.38)/1.6)
  const far=clamp(distance)*launch
  const tilt=n%2?-1:1
  const scale=launch/(1+6*distance**1.36)
  // Keep Roles in the space between the portrait and the navigation on
  // desktop, and above the left shoulder on narrow portrait screens.
  const first=n===1&&side>0
  const offsetX=first?(phone?-.37:.18)*innerWidth:span*side
  const offsetY=first?(phone?-.196:-.264):tilt*(phone?.2:.13)
  const x=(shot.cx-.5)*innerWidth+far*offsetX*(1+.07*Math.sin(angle)-shot.sway.x*.56)
  const y=(shot.cy-.5)*innerHeight+far*innerHeight*(offsetY+.027*Math.cos(angle)-shot.sway.y*.28)
  const roll=far*(tilt*24+11*Math.sin(angle))+opening*16
  gate.style.transform=`translate(-50%,-50%) translate(${x}px,${y}px) scale(${scale*(1+opening**2*6)}) rotate(${roll}deg)`
  gate.style.setProperty('--label',String(1-.66*far))
  gate.style.setProperty('--detail',String(clamp((scale-.32)*3)))
  gate.style.setProperty('--hint',String(clamp((scale-.88)*9)))
  return scale
}

function floatPose(t:number,mx:number,my:number,far:number,hover=0,yaw=0,pitch=0){
  const drift=Math.sin(t*.91)*3.5
  const bob=Math.sin(t*1.56)*7.5+Math.sin(t*2.24)*1.6
  const depth=Math.sin(t*1.07)*.042+hover*.055
  const rx=pitch-15+hover*5+Math.sin(t*1.29)*5+my*9-far*14
  const ry=yaw-22+hover*8+Math.sin(t*.95)*8+mx*12-far*(21+Math.sin(t*.88)*12)
  return `translate(${drift}%,${bob}%) scale(${1+depth}) rotateZ(${Math.sin(t*.8)*4}deg) rotateX(${rx}deg) rotateY(${ry}deg)`
}

// Keep the button's hit area stable while its six faces float in perspective.
export function makeGate(cube:HTMLElement,reduced:boolean,refresh:()=>void,enter:()=>void){
  const gate=cube.parentElement!
  const solid=cube.querySelector<HTMLElement>('.solid')!
  const neighbors=sections.slice(1).map((_,i)=>{
    const copy=copyGate(gate)
    labelGate(copy,i+1)
    gate.before(copy)
    return {n:i+1,copy,solid:copy.querySelector<HTMLElement>('.solid')!}
  })
  let id=-1,x=0,y=0,angle=0,tilt=0,yaw=0,pitch=0,goal=0
  let dragged=false,velocity=0,last=0,hover=0
  function release(){
    if(id<0)return
    if(cube.hasPointerCapture(id))cube.releasePointerCapture(id)
    id=-1
    cube.classList.remove('grabbing')
    const momentum=performance.now()-last<100&&!reduced?Math.max(-215,Math.min(215,velocity*145)):0
    goal=Math.round((yaw+momentum)/180)*180
    refresh()
  }
  cube.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||id>=0)return
    id=e.pointerId
    cube.setPointerCapture(id)
    dragged=false
    x=e.clientX;y=e.clientY
    angle=yaw;tilt=pitch
    velocity=0;last=e.timeStamp
  }
  cube.onpointermove=e=>{
    if(e.pointerId!==id)return
    const dx=e.clientX-x,dy=e.clientY-y
    if(!dragged&&Math.hypot(dx,dy)<7)return
    dragged=true
    cube.classList.add('grabbing')
    const next=angle+dx*205/cube.clientWidth
    velocity=.4*velocity+.6*(next-yaw)/Math.max(8,e.timeStamp-last)
    last=e.timeStamp
    yaw=next
    pitch=Math.min(84,Math.max(-60,tilt-dy*120/cube.clientWidth))
    refresh()
  }
  cube.onpointerup=e=>{
    if(e.pointerId!==id)return
    release()
    // Mobile browsers can suppress the synthetic click after a page swipe.
    if(e.pointerType==='touch'&&!dragged)enter()
  }
  cube.onlostpointercapture=cube.onpointercancel=e=>{
    if(e.pointerId===id)release()
  }
  cube.onclick=e=>{if(!dragged||!e.detail)enter()}
  return {
    reset(){
      release()
      yaw=pitch=goal=hover=0
    },
    draw(t:number,dt:number,mx:number,my:number,shot:Shot,index:number,origin:number,travel:number,opening:number){
      const direction=Math.sign(index-origin)
      const remaining=Math.abs(travel-index)/Math.max(1,Math.abs(origin-index))
      for(const {n,copy,solid} of neighbors){
        const d=Math.abs(n-travel)
        const visibility=clamp((d-.48)*3)*clamp((1.43-d)*2.4)*clamp(1-opening*3)
        copy.hidden=n===index||visibility===0
        if(copy.hidden)continue
        copy.style.opacity=String(visibility)
        project(copy,n,Math.max(1,d),Math.sign(n-travel),t,shot,0)
        solid.style.transform=floatPose(t,mx,my,1)
      }
      if(!index)return
      const scale=project(gate,index,remaining,direction,t,shot,opening)
      gate.style.opacity=String(clamp(1-opening**3*1.7))
      gate.style.pointerEvents=scale>.58?'auto':'none'
      const ease=reduced?1:1-Math.exp(-dt*6)
      if(id<0){
        yaw+=(goal-yaw)*ease
        pitch*=1-ease
      }
      const over=!reduced&&(id>=0||cube.matches(':hover,:focus-visible'))
      hover+=(Number(over)-hover)*ease
      solid.style.transform=floatPose(t,mx,my,remaining,hover,yaw,pitch)
    }
  }
}
