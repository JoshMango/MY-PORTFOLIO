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

export function makeOrbit(dialog:HTMLDialogElement,go:(i:number)=>void,reduced:boolean){
  const ring=dialog.querySelector<HTMLElement>('#ring')!
  const caption=dialog.querySelector<HTMLElement>('#caption')!
  const heading=dialog.querySelector<HTMLElement>('#heading')!
  const next=dialog.querySelector<HTMLButtonElement>('#next')!
  let chapter=0,selected=-1,angle=0,target=0,tilt=0,delta=0
  let nodes:HTMLButtonElement[]=[]
  let drag:{x:number;y:number;angle:number;tilt:number;id:number}|null=null
  let dragged=false,holdHover=false,frame=0
  const step=()=>Math.PI*2/nodes.length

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
    if(!reduced)caption.animate([{opacity:.3,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:240})
  }

  function project(){
    const rx=Math.min(innerWidth*.34,innerHeight*.58)
    const ry=innerHeight*(.175+tilt)
    nodes.forEach((node,i)=>{
      const a=angle+i*step(),depth=Math.cos(a)
      const scale=.88+depth*.14
      const x=Math.sin(a)*rx, y=depth*ry
      node.style.transform=`translate(-50%,-50%) translate3d(${x}px,${y}px,0) scale(${scale})`
      node.style.zIndex=String(20+Math.round(depth*12))
      node.style.setProperty('--turn',(-16-6*Math.sin(a))+'deg')
    })
    ring.style.setProperty('--ry',ry+'px')
    ring.style.setProperty('--rx',rx+'px')
  }
  function rotate(){
    const d=target-angle
    angle=reduced||Math.abs(d)<.002?target:angle+d*.14
    project()
    if(angle!==target)frame=requestAnimationFrame(rotate)
    else frame=0
  }
  function focusCube(i:number) {
    i=(i+nodes.length)%nodes.length
    holdHover=true
    target=-i*step()+Math.round((angle+i*step())/(2*Math.PI))*2*Math.PI
    preview(i)
    if(!frame)rotate()
    pulse()
  }
  function move(dir:number){focusCube(selected+dir)}
  function show(n:number){
    cancelAnimationFrame(frame)
    chapter=n
    drag=null
    frame=tilt=angle=target=0
    selected=-1
    dragged=holdHover=false
    heading.textContent=n?sections[n]:'Menu'
    next.textContent=n===0?'Intro ↗':n===sections.length-1?'Back to intro ↗':sections[n+1]+' ↗'
    next.onclick=()=>go(n===sections.length-1||n===0?0:n+1)
    ring.replaceChildren()
    nodes=topics[n].map(({name,label,icon},i)=>{
      const button=document.createElement('button')
      button.className='satellite'
      button.setAttribute('aria-label',name)
      button.style.setProperty('--delay',i*65+'ms')
      button.innerHTML=`<span class="float"><span class="block">
        <span class="face top"></span><span class="face side"></span>
        <span class="face front">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="${icons[icon]}"/></svg>
          <strong>${label??name}</strong>
        </span></span></span>`
      button.onpointerenter=e=>{
        if(e.pointerType==='mouse'&&!drag&&!holdHover&&!frame)preview(i)
      }
      button.onpointermove=e=>{
        if(e.pointerType==='mouse'&&!drag&&!frame&&(e.movementX||e.movementY)){
          holdHover=false
          preview(i)
        }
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
    preview(0)
    project()
  }

  // Preserve the original click target until the pointer actually travels.
  dialog.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||(e.target as Element).closest('#caption,.orbit-controls,.room-nav'))return
    dragged=false
    delta=0
    drag={x:e.clientX,y:e.clientY,angle,tilt,id:e.pointerId}
  }
  dialog.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!dragged&&Math.hypot(dx,dy)<6)return
    if(!dragged){
      dialog.setPointerCapture(e.pointerId)
      dialog.classList.add('dragging')
      cancelAnimationFrame(frame)
      frame=0
      dragged=holdHover=true
    }
    const change=dx/Math.min(innerWidth,1100)*Math.PI*2
    delta=drag.angle+change-angle
    angle=drag.angle+change
    tilt=Math.max(-.009,Math.min(.012,drag.tilt+dy/innerHeight*.12))
    project()
    preview((Math.round(-angle/step())%nodes.length+nodes.length)%nodes.length)
  }
  dialog.onpointerup=dialog.onpointercancel=e=>{
    if(!drag||drag.id!==e.pointerId)return
    drag=null
    dialog.classList.remove('dragging')
    if(dragged)focusCube(Math.round(-(angle+Math.max(-.35,Math.min(.35,delta*2)))/step())%nodes.length)
  }
  // A swipe can suppress the next synthetic click on touch screens. Handle the
  // actual tap once and cancel the follow-up click before the ring moves.
  dialog.addEventListener('touchend',event=>{
    const button=(event.target as Element).closest<HTMLButtonElement>('.satellite')
    if(!button||event.touches.length||!event.cancelable)return
    event.preventDefault()
    if(!dragged)button.click()
  },{passive:false})
  dialog.querySelector<HTMLButtonElement>('#previous')!.onclick=()=>move(-1)
  dialog.querySelector<HTMLButtonElement>('#forward')!.onclick=()=>move(1)
  dialog.onkeydown=e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault()
      move(e.key==='ArrowRight'?1:-1)
    }
  }
  addEventListener('resize',()=>{if(dialog.open)project()})
  return show
}
