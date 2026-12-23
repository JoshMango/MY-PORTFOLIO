type Direction='enter'|'exit'|'across'
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
export const ramp=(v:number,lo:number,hi:number)=>{
  const x=clamp((v-lo)/(hi-lo))
  return x*x*(3-2*x)
}

// Keep the camera and the tunnel aimed at the same point on phones too.
export const orbitCenter=(w:number,h:number)=>h*(w<=720&&h>=w?.35:.36)

// Bake the white-hot core and corona once, independent of zoom.
function makeNucleus(){
  const disc=document.createElement('canvas')
  disc.width=disc.height=768
  const g=disc.getContext('2d')!
  g.translate(384,384)
  const glow=g.createRadialGradient(0,0,0,0,0,384)
  for(const [offset,color] of [
    [0,'#ffffff'],[.071,'#fffbe6'],[.082,'#ffbd85'],[.105,'#ff4d24'],
    [.17,'#ff200cdf'],[.38,'#e3061a72'],[.68,'#93021928'],[1,'#79001100']
  ] as const)glow.addColorStop(offset,color)
  g.fillStyle=glow
  g.fillRect(-384,-384,768,768)
  g.globalCompositeOperation='lighter'
  for(let i=0;i<180;i++){
    const a=i*2.4,length=49+165*(.5+.5*Math.sin(i*17))**6
    g.strokeStyle=i%4?'#ff4f2226':'#ff936544'
    g.lineWidth=i%3?.8:2
    g.beginPath()
    g.moveTo(30*Math.cos(a),30*Math.sin(a))
    g.lineTo(length*Math.cos(a),length*Math.sin(a))
    g.stroke()
  }
  for(let i=0;i<6;i++){
    g.beginPath()
    g.arc(0,0,35+i*3.3,i*2.1,i*2.1+1.8)
    g.strokeStyle='#ffb56c99'
    g.lineWidth=1.5
    g.stroke()
  }
  return disc
}

export type OrbitView={x:number;y:number;scale:number;angle:number;arrival:number}

// The same perspective corridor spans both sides of the dialog's top layer.
// Swap scenes only at full occlusion. Every other frame is reversible.
export function makeWarp(dialog:HTMLDialogElement){
  const canvas=document.createElement('canvas')
  canvas.id='warp'
  canvas.setAttribute('aria-hidden','true')
  const ctx=canvas.getContext('2d')!
  const nucleus=makeNucleus()
  let seed=158
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const rays=Array.from({length:470},()=>({
    a:rand()*Math.PI*2,d:rand(),length:.12+rand()*.73,width:.5+rand()**5*6
  }))
  let advance:((now:number)=>void)|undefined
  let opening=0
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
    advance=undefined
    canvas.remove()
    clearFlight()
    clearRoom()
  }
  function play(direction:Direction,swap:()=>void){
    if(advance)finish()
    const outward=direction==='exit'
    const start=performance.now(),before=direction==='enter'?765:1370
    const after=2200
    let midpoint=start+before
    let changed=false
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
      // A delayed frame at the cut must not consume the new shot.
      if(!changed&&now>=midpoint)midpoint=Math.max(midpoint,now-16)
      const second=now>=midpoint
      const done=now>=midpoint+after
      const orbit=second ? !outward : dialog.open
      const throughCore=orbit||second
      // s is the time away from the cut, running in reverse on a dive.
      const s=clamp(second?(now-midpoint)/after:(midpoint-now)/before)
      const tunnel=throughCore?clamp(s/(second?.42:.53)):s
      const p=.5+(second?.5:-.5)*tunnel
      const q=outward?1-p:p
      const peak=Math.sin(p*Math.PI)**2
      const kick=peak*unit*.016
      let dx=kick*(Math.sin(139*p)+.43*Math.sin(243*p))
      let dy=kick*(Math.cos(107*p)+.28*Math.cos(297*p))
      const cover=throughCore?1-ramp(s,.025,.16):ramp(p,.22,.455)
      const roll=(outward?-1:1)*peak
      opening=ramp(q,.07,.51)
      let centerY=h*.5
      let lens=1
      if(throughCore){
        const u=clamp((s-.12)/.88)
        const coast=(1-u)**3
        // Fast change in apparent size near the light, zero terminal speed.
        const pull=coast/(1+3.2*u)
        lens=1+12*pull
        // Both the frequency and displacement of the shake fall away.
        const phase=92*u-43*u*u
        const force=unit*.019*coast*ramp(s,.03,.135)
        dx=force*(Math.sin(phase)+.32*Math.sin(phase*2.17))
        dy=force*(Math.cos(phase*.82)+.38*Math.sin(phase*1.64))
        if(orbit){
          const rest=orbitCenter(w,h)
          centerY=rest+(.5*h-rest)*(1-ramp(s,.105,.8))
          view.scale=lens
          view.x=dx
          view.y=centerY-rest+dy
          view.angle=(second?-1:1)*(.245*coast+.021*coast*Math.sin(phase*.74))
          view.arrival=s
          room.forEach(el=>el.style.opacity=String(ramp(s,.54,.82)))
        }else{
          // The gate squares its opening to set the apparent cube size.
          opening=Math.sqrt(pull)
        }
      }
      if(!orbit){
        gate.style.translate=space.style.translate=dx+'px '+dy+'px'
        space.style.scale=String(1+(second?opening:peak)*.25)
        const ui=second?ramp(s,.54,.82):1-ramp(peak,.01,.43)
        flight.forEach(el=>el.style.opacity=String(ui))
      }
      if(!changed&&second){
        changed=true
        if(outward)clearRoom()
        else clearFlight()
        swap()
        mount()
      }
      // The portal is transparent by now. Let the camera finish easing
      // without another canvas pass or a last-frame layer change.
      if(second&&s>=.61){
        if(canvas.isConnected)canvas.remove()
        if(done)finish()
        return
      }
      ctx.clearRect(0,0,w,h)
      ctx.fillStyle=`rgba(4,0,4,${cover})`
      ctx.fillRect(0,0,w,h)
      ctx.save()
      ctx.translate(w*.5+dx,centerY+dy)
      ctx.rotate(roll*.41)
      ctx.globalCompositeOperation='lighter'
      if(throughCore&&s<.59){
        // Keep travelling through the aperture as the tunnel takes over.
        const size=unit*.56*lens*Math.exp(6.5*Math.max(0,.12-s))
        ctx.globalAlpha=ramp(s,.024,.132)*(1-ramp(s,.245,.59))
        ctx.drawImage(nucleus,-size/2,-size/2,size,size)
        ctx.save()
        ctx.scale(1,.024)
        const width=unit*Math.min(2.25,.73*lens)
        ctx.drawImage(nucleus,-width/2,-width/2,width,width)
        ctx.restore()
      }
      const travel=p*p*(3-2*p)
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
      if(tunnel<1)for(const [i,ray] of rays.entries()){
        const d=(ray.d+travel*1.7)%1
        const radius=unit*.066/(1.04-d)
        const a=ray.a+.18*peak*(1-d)
        const x=Math.cos(a)*radius,y=Math.sin(a)*radius
        const tail=1+ray.length*peak
        ctx.globalAlpha=peak*(throughCore?1-ramp(s,.18,.42):1)*Math.min(1,d*1.5)*(.35+.65*d)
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
    advance=paint
    paint(start)
  }
  return {play,finish,view,get advance(){return advance},get busy(){return !!advance},get blocking(){return canvas.isConnected},get opening(){return opening}}
}
