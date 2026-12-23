import {sections,num} from './content'
import {makeGrip} from './grip'

const clamp=(x:number)=>Math.min(1,Math.max(0,x))

export function labelGate(gate:HTMLElement,n:number){
  gate.dataset.stop=String(n)
  gate.querySelectorAll('small').forEach(el=>el.textContent=num(n)+' / '+num(sections.length-1))
  gate.querySelectorAll('strong').forEach(el=>el.textContent=sections[n])
}

export function copyGate(gate:HTMLElement){
  const copy=gate.cloneNode(true) as HTMLElement
  copy.querySelector('.grip')?.remove()
  copy.removeAttribute('id')
  copy.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'))
  copy.inert=true
  copy.setAttribute('aria-hidden','true')
  return copy
}

// Stay on the optical axis. Distance controls foreshortening, the amount of
// light scattered across each face, and when the lettering resolves.
function project(gate:HTMLElement,n:number,distance:number,t:number,opening:number){
  const angle=n*2.2+t*.77
  const tilt=n%2?-1:1
  const scale=1/(1+6*distance**1.36)
  const roll=distance*(tilt*24+11*Math.sin(angle))+opening*16
  const depth=clamp((distance-.1)/.83)
  const mist=depth*depth*(3-2*depth)
  gate.style.transform=`translate(-50%,-50%) scale(${scale*(1+opening**2*6)}) rotate(${roll}deg)`
  gate.style.opacity=String(clamp((.92-distance)*7)*(1-.69*mist)*clamp(1-opening**3*1.7))
  gate.style.filter=mist>0?`blur(${mist*4.8}px)`:'none'
  gate.style.setProperty('--mist',String(mist))
  gate.style.setProperty('--label',String(clamp((scale-.28)*3)*clamp((.6-opening)*3.5)))
  gate.style.setProperty('--detail',String(clamp((scale-.46)*3)*clamp((.46-opening)*4)))
  gate.style.setProperty('--hint',String(clamp((scale-.88)*9)*clamp((.17-opening)*10)))
  if(n===5){
    // The arm has its own depth and timing. Keep it in the frame while
    // the cube is still travelling out from the breach.
    gate.style.transform=`translate(-50%,-50%) scale(${1+opening**2*6}) rotate(${opening*16}deg)`
    gate.style.opacity=String(clamp(1-opening**3*1.7))
    gate.style.filter='none'
  }
  return scale
}

function floatPose(t:number,mx:number,my:number,far:number,hover=0,yaw=0,pitch=0){
  const drift=Math.sin(t*.91)*3.5*(1-far)
  const bob=(Math.sin(t*1.56)*7.5+Math.sin(t*2.24)*1.6)*(1-far)
  const depth=Math.sin(t*1.07)*.042+hover*.055
  const rx=pitch-15+hover*5+Math.sin(t*1.29)*5+my*9-far*14
  const ry=yaw-22+hover*8+Math.sin(t*.95)*8+mx*12-far*(21+Math.sin(t*.88)*12)
  return {x:drift,y:bob,scale:1+depth,rz:Math.sin(t*.8)*4,rx,ry}
}

// Keep the button's hit area stable while its six faces float in perspective.
export function makeGate(cube:HTMLElement,reduced:boolean,refresh:()=>void,enter:()=>void){
  const gate=cube.parentElement!
  const solid=cube.querySelector<HTMLElement>('.solid')!
  let grip:ReturnType<typeof makeGrip>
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
      gate.querySelector('.grip')?.setAttribute('hidden','')
      cube.style.opacity=''
      cube.style.filter=''
      yaw=pitch=goal=hover=0
    },
    draw(t:number,dt:number,mx:number,my:number,index:number,remaining:number,opening:number){
      const progress=1-remaining
      const far=index===5?clamp((.9-progress)/.37):remaining
      const scale=project(gate,index,far,t,opening)
      gate.style.pointerEvents=scale>.58?'auto':'none'
      const ease=reduced?1:1-Math.exp(-dt*6)
      if(id<0){
        yaw+=(goal-yaw)*ease
        pitch*=1-ease
      }
      const over=!reduced&&(id>=0||cube.matches(':hover,:focus-visible'))
      hover+=(Number(over)-hover)*ease
      const pose=floatPose(t,mx,my,far,hover,yaw,pitch)
      if(index===5){
        const recoil=progress>.91?Math.sin((progress-.91)*70)*Math.exp(-38*(progress-.91)):0
        pose.scale*=1-.115*recoil
        pose.y+=recoil*8
        pose.rz+=far*88+recoil*7
        cube.style.opacity=String(clamp((1-far)*4))
        cube.style.filter=far>.02?`brightness(${1+far*4}) blur(${far*3}px)`:''
        if(!grip&&!gate.querySelector('.grip'))grip=makeGrip(gate)
        grip?.(pose,progress,t,id>=0||Math.abs(yaw-goal)>12,scale)
        pose.scale*=scale
      }
      solid.style.transform=`translate(${pose.x}%,${pose.y}%) scale(${pose.scale}) rotateZ(${pose.rz}deg) rotateX(${pose.rx}deg) rotateY(${pose.ry}deg)`
    }
  }
}
