// Keep the button's hit area stable while its six faces float in perspective.
export function makeGate(cube:HTMLElement,reduced:boolean,refresh:()=>void,enter:()=>void){
  const solid=cube.querySelector<HTMLElement>('.solid')!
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
    draw(t:number,dt:number,mx:number,my:number){
      const ease=reduced?1:1-Math.exp(-dt*6)
      if(id<0){
        yaw+=(goal-yaw)*ease
        pitch*=1-ease
      }
      const over=!reduced&&(id>=0||cube.matches(':hover,:focus-visible'))
      hover+=(Number(over)-hover)*ease
      const drift=Math.sin(t*.91)*3.5
      const bob=Math.sin(t*1.56)*7.5+Math.sin(t*2.24)*1.6
      const depth=Math.sin(t*1.07)*.042+hover*.055
      const rx=pitch-15+hover*5+Math.sin(t*1.29)*5+my*9
      const ry=yaw-22+hover*8+Math.sin(t*.95)*8+mx*12
      solid.style.transform=`translate(${drift}%,${bob}%) scale(${1+depth}) rotateZ(${Math.sin(t*.8)*4}deg) rotateX(${rx}deg) rotateY(${ry}deg)`
    }
  }
}
