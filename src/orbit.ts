import {orrery} from './orrery'
import {ramp,type OrbitView} from './warp'
import { topics, sections, num } from './content'
import { pulse } from './effects'

const icons:Record<string,string>={
  home:'M3 11L12 3L21 11V21H15V14H9V21H3Z',
  cube:'M12 2L22 7V17L12 22L2 17V7ZM2 7L12 12L22 7M12 12V22',
  pin:'M12 22Q4 14 4 10A8 8 0 1 1 20 10Q20 14 12 22ZM15 10a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
  bus:'M5 20H19Q21 20 21 17V6Q21 2 12 2T3 6V17Q3 20 5 20ZM3 13H21M3 6H21M7 16V17M17 16V17M6 20V23M18 20V23',
  star:'M12 1L15 9L23 12L15 15L12 23L9 15L1 12L9 9ZM4 4L7 7M20 4L17 7M4 20L7 17M20 20L17 17',
  wheel:'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M18 12a6 6 0 1 1-12 0a6 6 0 1 1 12 0M12 6V12L7 15M12 12L17 15',
  lock:'M4 10H20V22H4ZM7 10V7a5 5 0 1 1 10 0V10M12 14V18',
  chat:'M3 3H21V17H11L5 22V17H3ZM7 8H17M7 12H14',
  person:'M17 7a5 5 0 1 1-10 0a5 5 0 1 1 10 0M3 22a9 8 0 0 1 18 0Z',
  code:'M7 6L1 12L7 18M17 6L23 12L17 18M15 2L9 22',
  web:'M2 4H22V20H2ZM2 9H22M5 6.5H6M8 6.5H9M16 9V20',
  phone:'M6 2H18V22H6ZM9 5H15M11 19H13',
  data:'M21 6a9 4 0 1 1-18 0a9 4 0 1 1 18 0M3 6V18a9 4 0 0 0 18 0V6M3 12a9 4 0 0 0 18 0'
}

export function makeOrbit(dialog:HTMLDialogElement,go:(i:number)=>void,reduced:boolean,view:OrbitView){
  const ring=dialog.querySelector<HTMLElement>('#ring')!
  const caption=dialog.querySelector<HTMLElement>('#caption')!
  const heading=dialog.querySelector<HTMLElement>('#heading')!
  const next=dialog.querySelector<HTMLButtonElement>('#next')!
  const render=orrery(dialog.querySelector<HTMLCanvasElement>('#cosmos')!)
  const reset=dialog.querySelector<HTMLButtonElement>('#resetView')!
  const tau=2*Math.PI
  let chapter=0,selected=-1,phase=0,time=0,last=0,frame=0
  let yaw=0,alt=0,target=0,zoom=1,desiredZoom=1
  let yawSpeed=0,tiltSpeed=0,sampleTime=0
  const clampTilt=(a:number)=>Math.max(-1.53,Math.min(1.53,a))
  function brake(){yawSpeed=tiltSpeed=0}
  let nodes:HTMLButtonElement[]=[]
  let spins:{block:HTMLElement;x:number;y:number;vx:number;vy:number}[]=[]
  let drag:{x:number;y:number;id:number;i:number}|null=null
  const points=new Map<number,{x:number;y:number}>()
  let dragged=false,pinch=0
  const step=()=>tau/nodes.length
  const elevation=()=>innerWidth<=720&&innerHeight>=innerWidth?.88:.33
  const gap=()=>{
    const [a,b]=Array.from(points.values())
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
  }

  function preview(i:number) {
    if(i===selected)return
    selected=i
    const entry=topics[chapter][i]
    nodes.forEach((button,n)=>button.setAttribute('aria-pressed',String(n===i)))
    caption.innerHTML=`
      <div class="readout"><span>${num(i+1)}</span> / ${num(nodes.length)}</div>
      <h3>${entry.name}</h3>
      ${entry.meta?`<div class="tools">${entry.meta}</div>`:''}
      <p>${entry.description}</p>
      <div class="actions">${chapter?entry.links??'':'<button class="link" id="visit">Open ↗</button>'}</div>`
    caption.scrollTop=0
    caption.querySelector('#visit')?.addEventListener('click',()=>go(i))
    const copy=caption.querySelector<HTMLButtonElement>('#copy')
    if(copy)copy.onclick=async()=>{
      try{
        await navigator.clipboard.writeText('https://github.com/JoshMango')
        copy.textContent='Copied ✓'
      }catch{copy.textContent='github.com/JoshMango'}
    }
    // During arrival the camera controls the whole interface fade. A separate
    // caption animation would make the text flash through the core.
    if(!reduced&&view.arrival===1)caption.animate([{opacity:.3,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:240})
  }

  function draw(dt=0){
    const ease=reduced?1:1-Math.exp(-dt*9)
    if(!points.size&&!reduced){
      // Integrate exponential drag over the frame even on slow screens.
      const decay=Math.exp(-dt*4.6),step=(1-decay)/4.6
      yaw+=yawSpeed*step
      target+=yawSpeed*step
      alt=clampTilt(alt+tiltSpeed*step)
      yawSpeed*=decay
      tiltSpeed*=decay
    }
    yaw+=(target-yaw)*ease
    zoom+=(desiredZoom-zoom)*ease
    if(!drag&&!points.size)phase-=dt*.061
    time+=dt
    const {project,radius}=render(time,yaw,alt,zoom,view)
    const c=Math.cos(view.angle)*view.scale,s=Math.sin(view.angle)*view.scale
    heading.style.transform=`translate(-50%,-50%) translate3d(${view.x}px,${view.y}px,0) rotate(${view.angle}rad) scale(${Math.min(2.6,view.scale)})`
    const size=Math.min(1,radius/(innerHeight*.375))
    heading.style.fontSize=Math.min(innerHeight*.064,radius*.152*zoom)+'px'
    // Let the planets pass in front of the title when viewed edge on.
    heading.style.opacity=String(Math.min(1,Math.abs(alt)*4)*ramp(view.arrival,.43,.61))
    nodes.forEach((node,i)=>{
      const a=phase+i*step()
      const p=project(Math.sin(a),.018*Math.sin(time*1.3+i),Math.cos(a))
      // The camera reveals the planets at their real positions on the track.
      const x2=view.x+c*p.x-s*p.y,y2=view.y+s*p.x+c*p.y
      const scale=Math.min(4,view.scale)*p.k*.67*Math.max(innerWidth<=720?1:.77,size)
      node.style.opacity=String(ramp(view.arrival,.22,.39))
      node.style.transform=`translate(-50%,-50%) translate3d(${x2}px,${y2}px,0) rotate(${view.angle}rad) scale(${scale})`
      node.style.pointerEvents=p.y>innerHeight*.29||p.y<-innerHeight*.29?'none':'auto'
      node.style.zIndex=String(20+Math.round(p.depth*12))
      const spin=spins[i]
      if(drag?.i!==i&&!reduced){
        // Carry the flick, then settle on the nearest readable face.
        spin.x+=spin.vx*dt;spin.y+=spin.vy*dt
        spin.vx*=Math.exp(-7*dt);spin.vy*=Math.exp(-7*dt)
        if(Math.hypot(spin.vx,spin.vy)<36){
          spin.x+=(Math.round(spin.x/360)*360-spin.x)*ease*.55
          spin.y+=(Math.round(spin.y/180)*180-spin.y)*ease*.55
        }
      }
      const x=spin.x-27*Math.sin(alt)+4*Math.cos(time*.66+i)
      const y=spin.y-17-9*Math.sin(time*.52+i)+6*Math.sin(a+yaw)
      spin.block.style.transform=`rotateX(${x}deg) rotateY(${y}deg) rotateZ(${3*Math.sin(time*.59+i)}deg)`
    })
  }
  function animate(now:number){
    if(!dialog.open)return
    draw(Math.min(.075,(now-last)/1000))
    last=now
    frame=requestAnimationFrame(animate)
  }
  function refresh(){if(reduced)draw()}
  function magnify(value:number){
    desiredZoom=Math.min(1.75,Math.max(.62,value))
    reset.textContent=Math.round(desiredZoom*100)+'%'
    refresh()
  }
  function focusCube(i:number) {
    brake()
    i=(i+nodes.length)%nodes.length
    const offset=i*step()+phase
    target=-offset+Math.round((yaw+offset)/tau)*tau
    preview(i)
    refresh()
    pulse()
  }
  function move(dir:number){focusCube(selected+dir)}
  function show(n:number){
    cancelAnimationFrame(frame)
    brake()
    chapter=n
    drag=null
    points.clear()
    dialog.classList.remove('dragging')
    phase=yaw=target=time=0
    alt=elevation()
    desiredZoom=zoom=1
    reset.textContent='100%'
    selected=-1
    dragged=false
    heading.textContent=n?sections[n]:'Menu'
    next.textContent=n===0?'Intro ↗':n===sections.length-1?'Back to intro ↗':sections[n+1]+' ↗'
    next.onclick=()=>go(n===sections.length-1||n===0?0:n+1)
    ring.replaceChildren()
    nodes=topics[n].map(({name,label,icon},i)=>{
      const button=document.createElement('button')
      button.className='satellite'
      button.setAttribute('aria-label',name)
      button.style.setProperty('--delay',i*65+'ms')
      const face=`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="${icons[icon]}"/></svg>
        <strong>${label??name}</strong>`
      const chips=Array.from({length:5},(_,j)=>{
        const side=(i+j)%2?1:-1
        const x=side*[52,44,61,57,30][j],y=[-42,49,-57,31,-58][j]
        const z=[.22,-.1,.37,.28,-.13][j]
        const s=[.19,.23,.074,.11,.13][j]
        return `<span class="chip" aria-hidden="true" style="--chip:${s};left:${50+x}%;top:${50+y}%;transform:translate3d(-50%,-50%,calc(var(--size)*${z}));animation-delay:-${i+j*.43}s">
          <i class="top"></i><i class="bottom"></i><i class="side"></i><i class="side left"></i><i class="front"></i><i class="front back"></i></span>`
      }).join('')
      button.innerHTML=`<span class="float"><span class="block">${chips}
        <span class="face top"></span><span class="face bottom"></span>
        <span class="face side"></span><span class="face side left"></span>
        <span class="face front">${face}</span><span class="face front back">${face}</span>
        </span></span>`
      button.onpointermove=e=>{
        if(e.pointerType==='mouse'&&!points.size&&(e.movementX||e.movementY))preview(i)
      }
      button.onfocus=()=>{if(button.matches(':focus-visible')&&!drag)preview(i)}
      button.onclick=e=>{
        if(dragged&&e.detail)return
        if(!chapter)go(i)
        else focusCube(i)
      }
      ring.append(button)
      return button
    })
    spins=nodes.map(node=>({block:node.querySelector<HTMLElement>('.block')!,x:0,y:0,vx:0,vy:0}))
    preview(0)
    draw()
    last=performance.now()
    if(!reduced)frame=requestAnimationFrame(animate)
  }

  dialog.onpointerdown=e=>{
    if(e.button!==0||(e.target as Element).closest('#warp,#caption,.orbit-controls,.room-nav,.lens'))return
    brake()
    sampleTime=e.timeStamp
    points.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(points.size>1){
      pinch=gap()
      drag=null
      dragged=true
      return
    }
    const button=(e.target as Element).closest<HTMLButtonElement>('.satellite')
    const i=button?nodes.indexOf(button):-1
    dragged=false
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,i}
    if(i>=0)preview(i)
  }
  dialog.onpointermove=e=>{
    if(!points.has(e.pointerId))return
    points.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(points.size>1){
      const distance=gap()
      magnify(desiredZoom*distance/pinch)
      pinch=distance
      return
    }
    if(!drag||e.pointerId!==drag.id)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!dragged&&Math.hypot(dx,dy)<5)return
    if(!dragged){
      dialog.setPointerCapture(e.pointerId)
      dialog.classList.add('dragging')
      dragged=true
    }
    drag.x=e.clientX;drag.y=e.clientY
    if(drag.i>=0){
      const spin=spins[drag.i]
      spin.x-=dy*1.1;spin.y+=dx*1.35
      spin.vx=Math.min(920,Math.max(-920,-dy*33))
      spin.vy=Math.min(920,Math.max(-920,dx*40))
    }else{
      const seconds=Math.max(.008,(e.timeStamp-sampleTime)*.001)
      const blend=1-Math.exp(-seconds*35)
      const turn=dx/Math.min(innerWidth,1100)*tau,tilt=dy/innerHeight*3.8
      yawSpeed+=(Math.max(-4,Math.min(4,turn/seconds))-yawSpeed)*blend
      tiltSpeed+=(Math.max(-2.8,Math.min(2.8,tilt/seconds))-tiltSpeed)*blend
      sampleTime=e.timeStamp
      yaw+=turn
      target=yaw
      alt=clampTilt(alt+tilt)
    }
    refresh()
  }
  dialog.onpointerup=dialog.onpointercancel=e=>{
    points.delete(e.pointerId)
    if(e.type==='pointercancel'||e.timeStamp-sampleTime>95)brake()
    if(!points.size){
      drag=null
      dialog.classList.remove('dragging')
    }
  }
  dialog.addEventListener('wheel',e=>{
    if((e.target as Element).closest('#caption')||e.ctrlKey)return
    e.preventDefault()
    magnify(desiredZoom*Math.exp(-e.deltaY*(e.deltaMode?.035:.00125)))
  },{passive:false})
  dialog.querySelector<HTMLButtonElement>('#zoomIn')!.onclick=()=>magnify(desiredZoom*1.2)
  dialog.querySelector<HTMLButtonElement>('#zoomOut')!.onclick=()=>magnify(desiredZoom/1.2)
  reset.onclick=()=>{
    brake()
    phase=target=yaw=0
    alt=elevation()
    for(const spin of spins)spin.x=spin.y=spin.vx=spin.vy=0
    magnify(1)
  }
  dialog.querySelector<HTMLButtonElement>('#previous')!.onclick=()=>move(-1)
  dialog.querySelector<HTMLButtonElement>('#forward')!.onclick=()=>move(1)
  dialog.onkeydown=e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault()
      move(e.key==='ArrowRight'?1:-1)
    }else if(e.key==='+'||e.key==='=')magnify(desiredZoom*1.2)
    else if(e.key==='-')magnify(desiredZoom/1.2)
    else if(e.key==='0')reset.click()
  }
  addEventListener('resize',()=>{if(dialog.open)refresh()})
  return show
}
