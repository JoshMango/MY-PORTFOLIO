type Direction='enter'|'exit'|'across'
const ramp=(v:number,lo:number,hi:number)=>{
  const x=Math.max(0,Math.min(1,(v-lo)/(hi-lo)))
  return x*x*(3-2*x)
}

export type OrbitView={x:number;y:number;scale:number;angle:number;arrival:number}

// The same perspective corridor spans both sides of the dialog's top layer.
// Swap scenes only at full occlusion. Every other frame is reversible.
export function makeWarp(dialog:HTMLDialogElement){
  const canvas=document.createElement('canvas')
  canvas.id='warp'
  canvas.setAttribute('aria-hidden','true')
  const ctx=canvas.getContext('2d')!
  let seed=158
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const rays=Array.from({length:470},()=>({
    a:rand()*Math.PI*2,d:rand(),length:.12+rand()*.73,width:.5+rand()**5*6
  }))
  let active=false,frame=0,opening=0
  const root=document.body
  const view:OrbitView={x:0,y:0,scale:1,angle:0,arrival:1}
  const room=dialog.querySelectorAll<HTMLElement>('.room-nav,#caption,.orbit-controls,.lens')
  const flight=root.querySelectorAll<HTMLElement>('header,footer,#rail')
  const gate=document.querySelector<HTMLElement>('#gate')!
  const space=document.querySelector<HTMLElement>('#space')!
  function clearFlight(){
    gate.style.translate=space.style.translate=space.style.scale=''
    flight.forEach(el=>el.style.opacity='')
  }
  function clearRoom(){
    view.x=view.y=view.angle=0
    view.scale=view.arrival=1
    room.forEach(el=>el.style.opacity='')
  }
  function finish(){
    cancelAnimationFrame(frame)
    active=false
    canvas.remove()
    clearFlight()
    clearRoom()
  }
  function play(direction:Direction,swap:()=>void){
    if(active)finish()
    const outward=direction==='exit'
    const start=performance.now(),duration=outward?1350:direction==='across'?1160:1530
    let changed=false
    active=true
    const mount=()=> (dialog.open?dialog:root).append(canvas)
    mount()
    // The speed lines are soft and fast. Keep the full-screen blend bounded
    // even if the browser is maximized on a high resolution monitor.
    const w=innerWidth,h=innerHeight
    const density=Math.min(1,Math.sqrt(1000000/(w*h)))
    canvas.width=Math.ceil(w*density)
    canvas.height=Math.ceil(h*density)
    ctx.setTransform(density,0,0,density,0,0)
    const unit=Math.min(w,h)
    function paint(now:number){
      const p=Math.min(1,Math.max(0,(now-start)/duration))
      // Queue the camera before swap() starts the orbit's frame loop. Both
      // renderers must see the same pose when the tunnel disappears.
      if(p<1)frame=requestAnimationFrame(paint)
      const q=outward?1-p:p
      const peak=Math.sin(p*Math.PI)**2
      const kick=peak*unit*.016
      const dx=kick*(Math.sin(139*p)+.43*Math.sin(243*p))
      const dy=kick*(Math.cos(107*p)+.28*Math.cos(297*p))
      const cover=ramp(p,.22,.455)*(1-ramp(p,.555,.82))
      const orbit=p>=.5 ? !outward : dialog.open
      const roll=(outward?-1:1)*peak
      opening=ramp(q,.07,.51)
      const veil=String(1-ramp(peak,.01,.43))
      if(orbit){
        // Transform the projected points instead of scaling and re-rasterizing
        // the two masked, full-screen layers on every frame.
        const settle=1-ramp(p,.72,.96)
        view.x=dx*settle
        view.y=dy*settle
        view.angle=-roll*.384*settle
        view.scale=1+peak*peak*2*settle
        view.arrival=p<.5?1:Math.min(1,(p-.5)/.45)
        room.forEach(el=>el.style.opacity=veil)
      }else{
        gate.style.translate=space.style.translate=dx+'px '+dy+'px'
        space.style.scale=String(1+peak*.25)
        flight.forEach(el=>el.style.opacity=veil)
      }
      if(!changed&&p>=.5){
        changed=true
        if(outward)clearRoom()
        else clearFlight()
        swap()
        mount()
      }
      // The portal is transparent by now. Let the camera finish easing
      // without another canvas pass or a last-frame layer change.
      if(p>=.84){
        if(canvas.isConnected)canvas.remove()
        if(p===1)finish()
        return
      }
      ctx.clearRect(0,0,w,h)
      ctx.fillStyle=`rgba(4,0,4,${cover})`
      ctx.fillRect(0,0,w,h)
      ctx.save()
      ctx.translate(w*.5+dx,h*(orbit?.36+.14*cover:.5)+dy)
      ctx.rotate(roll*.41)
      ctx.globalCompositeOperation='lighter'
      const travel=q*q*(3-2*q)
      // Foreshortened edges and broken strips of the cube's inner faces.
      if(cover>0)for(let i=0;i<24;i++){
        const depth=(1+i/24-travel*2%1)%1
        const r=unit*.048/(.028+depth)
        const intensity=cover*(1-depth)**2
        ctx.save()
        ctx.rotate(.6*depth+q*.43)
        ctx.globalAlpha=intensity
        ctx.strokeStyle=i%4?'#b61126':'#ff7c54'
        ctx.lineWidth=.6+r*.008
        ctx.strokeRect(-r,-r,2*r,2*r)
        for(let j=0;j<4;j++){
          ctx.rotate(Math.PI/2)
          const x=r*Math.sin(i*12+j*4.1)
          const s=1.2+.32*Math.cos(i)
          ctx.beginPath()
          ctx.moveTo(x,-r);ctx.lineTo(x*s,-r*s)
          ctx.lineTo((x+r*.36)*s,-r*s);ctx.lineTo(x+r*.36,-r)
          ctx.fillStyle=i%3?'#6e081c':'#ba1a2a'
          ctx.fill()
        }
        ctx.restore()
      }
      for(const [i,ray] of rays.entries()){
        const d=(ray.d+travel*1.7)%1
        const radius=unit*.066/(1.04-d)
        const a=ray.a+.18*peak*(1-d)
        const x=Math.cos(a)*radius,y=Math.sin(a)*radius
        const tail=1+ray.length*peak
        ctx.globalAlpha=peak*(1-ramp(p,.69,.84))*Math.min(1,d*1.5)*(.35+.65*d)
        ctx.lineWidth=ray.width*(.15+d*d)
        ctx.strokeStyle=i%12===0?'#ffb496':i%3?'#cb1023':'#600716'
        ctx.beginPath()
        ctx.moveTo(x,y);ctx.lineTo(x*tail,y*tail);ctx.stroke()
      }
      if(cover>0){
        const halo=ctx.createRadialGradient(0,0,0,0,0,unit*.58)
        halo.addColorStop(0,'#fff4da');halo.addColorStop(.08,'#ff4227')
        halo.addColorStop(.31,'#7f00176a');halo.addColorStop(1,'#2e001000')
        ctx.globalAlpha=cover*(1-Math.exp(-(((p-.53)*13)**2)))
        ctx.fillStyle=halo;ctx.fillRect(-unit,-unit,unit*2,unit*2)
      }
      ctx.restore()
    }
    paint(start)
  }
  return {play,finish,view,get busy(){return active},get blocking(){return canvas.isConnected},get opening(){return opening}}
}
