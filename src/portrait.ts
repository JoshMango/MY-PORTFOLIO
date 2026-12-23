import posesUrl from './assets/poses.webp'

const symbols='0123/\\+<>%&@#$*'
const size=1000
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const noise=(n:number)=>{const x=Math.sin(n*47.129)*731.15;return x-Math.floor(x)}
const palette=['#ff1237','#ff4554','#ff908a','#fff8e7']
type Dot={x:number;y:number;color:number;seed:number}
type Spark=Dot&{birth:number;dx:number;dy:number;life:number}
type Frame={image:HTMLCanvasElement;halo:HTMLCanvasElement;dots:Dot[]}
type Pen=CanvasRenderingContext2D

function surface(w:number,h=w) {
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  return canvas.getContext('2d')!
}

// Cache glyphs once. Blitting small glyphs keeps the vortex affordable on phones.
function glyphs(ctx:Pen){
  const atlas=surface(16*symbols.length,16*palette.length)
  atlas.font='bold 15px monospace'
  atlas.textAlign='center'
  palette.forEach((color,row)=>{
    atlas.fillStyle=color
    Array.from(symbols).forEach((char,col)=>atlas.fillText(char,8+16*col,13+16*row))
  })
  return (x:number,y:number,color:number,id:number,s:number)=>{
    const col=Math.floor(id)%symbols.length
    ctx.drawImage(atlas.canvas,col*16,color*16,16,16,x-s/2,y-s/2,s,s)
  }
}

// A frame retains the original drawing, plus a small soft light pass and a
// sparse map of the actual illuminated pixels from which glyphs can escape.
function prepare(source:HTMLImageElement,cell=-1):Frame {
  const portrait=cell<0
  const w=source.naturalWidth/(portrait?1:2),h=source.naturalHeight/(portrait?1:2)
  const x=portrait?0:cell%2*w,y=portrait?0:Math.floor(cell/2)*h
  const ink=surface(portrait?1152:Math.round(w))
  const edge=ink.canvas.width
  const inset=portrait?0:edge*.035
  ink.drawImage(source,x,y,w,h,inset,inset,edge-inset*2,edge-inset*2)
  const map=surface(200)
  map.drawImage(ink.canvas,0,0,200,200)
  const rgba=map.getImageData(0,0,200,200).data
  const dots:Dot[]=[]
  for(let j=0;j<200;j++){
    for(let i=0;i<200;i++){
      const k=4*(j*200+i),red=rgba[k],white=rgba[k+1]
      if(red*rgba[k+3]<15200||noise(k)<.2)continue
      dots.push({x:i*5+2,y:j*5+2,color:white>155?3:white>95?2:red>208?1:0,seed:noise(k+1)})
    }
  }
  const light=surface(320)
  light.filter='blur(6px) saturate(200%) brightness(1.4)'
  light.drawImage(ink.canvas,0,0,320,320)
  return {image:ink.canvas,halo:light.canvas,dots}
}

function tear(ctx:Pen,frame:Frame,t:number,strength:number){
  const step=Math.floor(t*25)
  ctx.globalAlpha=strength
  for(let i=0;i<19;i++){
    const k=step*49+i*6
    const sy=Math.floor(noise(k)*815+40),h=Math.floor(3+noise(k+2)**3*35)
    const offset=(noise(k+3)-.5)*210*strength
    const scale=frame.image.width/size
    ctx.clearRect(0,sy,size,h)
    ctx.drawImage(frame.image,0,sy*scale,frame.image.width,h*scale,offset,sy,size,h)
    if(i%4===0){
      ctx.fillStyle='#ff2747'
      ctx.fillRect(100+noise(k+1)*680,sy,noise(k+5)*120,2)
    }
  }
}

export function assemble(canvas:HTMLCanvasElement,portrait:HTMLImageElement){
  const ctx=canvas.getContext('2d')!
  const glyph=glyphs(ctx)
  const frames=[prepare(portrait)]
  const poses=new Image()
  poses.src=posesUrl
  // Decode alternate drawings during the reveal. The first pose still works
  // if the optional sheet cannot decode.
  poses.decode().then(()=>{
    let cell=0
    function loadCell(){
      frames.push(prepare(poses,cell++))
      if(cell<4)setTimeout(loadCell,100)
    }
    loadCell()
  }).catch(()=>{})
  const start=performance.now()
  let last=-1,active=0
  const sparks:Spark[]=[]
  const order=[0,1,2,3,4,2,0,3,1,4]
  const stamp=surface(128)
  const grad=stamp.createRadialGradient(64,64,0,64,64,64)
  grad.addColorStop(0,'black');grad.addColorStop(.5,'#000c');grad.addColorStop(1,'#0000')
  stamp.fillStyle=grad
  stamp.fillRect(0,0,128,128)

  function vortex(t:number){
    const p=clamp(t/3),frame=frames[0]
    const disruption=Math.pow(Math.max(0,Math.sin(18*t)),8)*Math.sin(Math.PI*p)
    ctx.globalAlpha=clamp((p-.49)/.51)
    ctx.drawImage(frame.image,0,0,size,size)
    if(disruption>.4&&p>.53)tear(ctx,frame,t,disruption*.7)
    ctx.globalAlpha=clamp(p*5)*clamp((1-p)*4)
    const tick=Math.floor(t*15)
    for(const dot of frame.dots){
      const d=clamp((p-.24*dot.seed)/(.7+.06*dot.seed))
      const flight=(1-d)**2
      const angle=flight*(4.5+dot.seed*2.7)
      const radius=.12+.88*(1-flight)+.26*Math.sin(Math.PI*d)
      const dx=dot.x-500,dy=dot.y-405
      const sx=(dx*Math.cos(angle)-dy*Math.sin(angle))*radius
      const sy=(dy*Math.cos(angle)+dx*Math.sin(angle))*radius
      const shift=disruption*(noise(tick+Math.floor(sy/22))-.5)*240
      glyph(500+sx+shift,405+sy,dot.color,dot.seed*127+tick,10+flight*6)
    }
  }

  function dissolve(frame:Frame,t:number,dt:number,burst:number){
    const zones=[]
    for(let i=0;i<5;i++){
      const u=(t/(3.5+i*.41)+i*.37)%1
      const side=i%2?1:-1
      const y=i<2?125+u*345:i===4?105:425+u*310
      const x=i<2?500+side*(155+90*Math.sin(u*2.6)):i===4?320+u*355:500+side*(315-80*u)
      const strength=Math.sin(u*Math.PI)
      const r=90+26*strength
      zones.push({x,y,r,strength})
      ctx.globalCompositeOperation='destination-out'
      ctx.globalAlpha=strength*.95
      ctx.drawImage(stamp.canvas,x-r,y-r,r*2,r*2)
    }
    ctx.globalCompositeOperation='source-over'
    const tick=Math.floor(t*12)
    for(const dot of frame.dots){
      let weight=burst*.7
      for(const z of zones){
        const dx=dot.x-z.x,dy=dot.y-z.y
        if(Math.abs(dx)>z.r||Math.abs(dy)>z.r)continue
        weight=Math.max(weight,z.strength*(1-(dx*dx+dy*dy)/(z.r*z.r)))
      }
      if(weight<.1)continue
      if(dot.seed<.57){
        ctx.globalAlpha=weight
        const jitter=(noise(Math.floor(dot.y/13)+tick)-.5)*weight*36
        glyph(dot.x+jitter,dot.y,dot.color,dot.seed*119+tick,12+weight*5)
      }
      if(sparks.length<250&&Math.random()<dt*weight*(.48+burst*.55)){
        const dir=dot.x<500?-1:1
        sparks.push({...dot,birth:t,dx:dir*(25+Math.random()*122),dy:-30-Math.random()*132,life:.65+Math.random()*1.15})
      }
    }
    ctx.globalCompositeOperation='lighter'
    for(let i=sparks.length-1;i>=0;i--){
      const s=sparks[i],p=(t-s.birth)/s.life
      if(p>=1){sparks.splice(i,1);continue}
      const x=s.x+s.dx*p+Math.sin(8*p+s.seed*15)*p*13
      const y=s.y+s.dy*p
      ctx.globalAlpha=(1-p)**1.4
      if(s.seed<.34)glyph(x,y,s.color,s.seed*101+tick,15-p*6)
      else{
        ctx.fillStyle=palette[s.color]
        ctx.fillRect(x,y,2+(1-p)*s.seed*4,2+3*s.seed)
      }
    }
  }

  return (now:number)=>{
    const elapsed=Math.max(0,(now-start)/1000)
    if(elapsed-last<1/30)return
    const dt=Math.min(.07,elapsed-last)
    const resolution=Math.min(1152,Math.ceil(canvas.clientWidth*devicePixelRatio))
    if(last<0||canvas.width!==resolution){
      canvas.width=canvas.height=resolution
      ctx.scale(resolution/size,resolution/size)
      portrait.style.setProperty('--reveal','0')
    }
    last=elapsed
    ctx.globalCompositeOperation='source-over'
    ctx.globalAlpha=1
    ctx.clearRect(0,0,size,size)
    if(elapsed<3){vortex(elapsed);return}
    canvas.classList.add('ink')
    const t=elapsed-3,cycle=4.1
    const phase=t%cycle
    // Cut between distinct poses halfway through each scan-line break.
    const burst=t<cycle-.32?0:clamp(1-Math.min(phase,cycle-phase)/.32)
    const pose=order[Math.floor(t/cycle)%order.length]
    if(frames[pose]&&active!==pose){
      active=pose
      canvas.dataset.pose=String(active)
    }
    const frame=frames[active]
    const pulse=.5+.5*Math.sin(t*2.3)
    ctx.globalAlpha=.84
    ctx.drawImage(frame.image,0,0,size,size)
    if(burst>0)tear(ctx,frame,t,burst)
    dissolve(frame,t,dt,burst)
    ctx.globalCompositeOperation='screen'
    ctx.globalAlpha=.27+.13*pulse+.26*burst
    ctx.drawImage(frame.halo,0,0,size,size)
  }
}
