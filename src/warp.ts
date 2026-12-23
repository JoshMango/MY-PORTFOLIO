type Direction='enter'|'exit'|'across'
const ramp=(v:number,lo:number,hi:number)=>{
  const x=Math.max(0,Math.min(1,(v-lo)/(hi-lo)))
  return x*x*(3-2*x)
}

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
  function finish(){
    cancelAnimationFrame(frame)
    active=false
    canvas.remove()
    root.classList.remove('warping')
    for(const key of ['--kick','--punch','--collapse','--veil'])root.style.removeProperty(key)
  }
  function play(direction:Direction,swap:()=>void){
    if(active)finish()
    const outward=direction==='exit'
    const start=performance.now(),duration=outward?1350:direction==='across'?1160:1530
    let changed=false
    active=true
    root.classList.add('warping')
    const mount=()=> (dialog.open?dialog:root).append(canvas)
    mount()
    const w=canvas.width=innerWidth,h=canvas.height=innerHeight
    const unit=Math.min(w,h)
    function paint(now:number){
      const p=Math.min(1,Math.max(0,(now-start)/duration))
      const q=outward?1-p:p
      const peak=Math.sin(p*Math.PI)**2
      const kick=peak*unit*.016
      const dx=kick*(Math.sin(139*p)+.43*Math.sin(243*p))
      const dy=kick*(Math.cos(107*p)+.28*Math.cos(297*p))
      const cover=ramp(p,.22,.455)*(1-ramp(p,.555,.82))
      if(!changed&&p>=.5){
        changed=true
        swap()
        mount()
      }
      const orbit=dialog.open
      const roll=(outward?-1:1)*peak
      opening=ramp(q,.07,.51)
      root.style.setProperty('--kick',dx+'px '+dy+'px')
      root.style.setProperty('--punch',String(1+peak*.25))
      root.style.setProperty('--collapse',`translate(${dx}px,${dy}px) scale(${1+peak*peak*3}) rotate(${-roll*22}deg)`)
      root.style.setProperty('--veil',String(1-ramp(peak,.01,.43)))
      ctx.clearRect(0,0,w,h)
      ctx.fillStyle=`rgba(4,0,4,${cover})`
      ctx.fillRect(0,0,w,h)
      ctx.save()
      ctx.translate(w*.5+dx,h*(orbit?.36+.14*cover:.5)+dy)
      ctx.rotate(roll*.41)
      ctx.globalCompositeOperation='lighter'
      const travel=q*q*(3-2*q)
      // Foreshortened edges and broken strips of the cube's inner faces.
      for(let i=0;i<24;i++){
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
        ctx.globalAlpha=peak*Math.min(1,d*1.5)*(.35+.65*d)
        ctx.lineWidth=ray.width*(.15+d*d)
        ctx.strokeStyle=i%12===0?'#ffb496':i%3?'#cb1023':'#600716'
        ctx.beginPath()
        ctx.moveTo(x,y);ctx.lineTo(x*tail,y*tail);ctx.stroke()
      }
      const halo=ctx.createRadialGradient(0,0,0,0,0,unit*.58)
      halo.addColorStop(0,'#fff4da');halo.addColorStop(.08,'#ff4227')
      halo.addColorStop(.31,'#7f00176a');halo.addColorStop(1,'#2e001000')
      ctx.globalAlpha=cover*(1-Math.exp(-(((p-.53)*13)**2)))
      ctx.fillStyle=halo;ctx.fillRect(-unit,-unit,unit*2,unit*2)
      ctx.restore()
      if(p<1)frame=requestAnimationFrame(paint)
      else finish()
    }
    paint(start)
  }
  return {play,finish,get busy(){return active},get opening(){return opening}}
}
