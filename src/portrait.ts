import posesUrl from './assets/poses.webp'
import type {Shot} from './arrival'
import {embers,levitate} from './levitation'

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

// Cache glyphs once so the assembly and idle glitches can reuse them.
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

// The four gesture drawings have a gray wash beneath the silver strokes.
// Derive strand coverage once, before sampling the glow and the ASCII points.
// Green distinguishes silver from the red eye, mask, collar and fingers.
function strandCoverage(ink:Pen){
  const w=ink.canvas.width,h=Math.ceil(w*.59)
  const pixels=ink.getImageData(0,0,w,h)
  const rgba=pixels.data
  const soft=surface(w,h)
  soft.filter='blur(5px)'
  soft.drawImage(ink.canvas,0,0)
  const local=soft.getImageData(0,0,w,h).data
  const row=w*4
  for(let k=row;k<rgba.length-row;k+=4){
    const red=rgba[k],green=rgba[k+1],alpha=rgba[k+3]
    if(!alpha||green<10||green<red*.42)continue
    const silver=clamp((green-10)/25)*clamp((green-red*.42)/(red*.29+1))
    // Smooth single-pixel speckles without blurring the eye or the glove.
    const neighbors=rgba[k-3]+rgba[k+5]+rgba[k+1-row]+rgba[k+1+row]
    const strand=.52*green+.12*neighbors
    const value=strand+.35*(strand-local[k+1])
    const line=clamp((value-129)/106)
    const coverage=.018+.94*line*line*(3-2*line)
    rgba[k+3]=alpha*(1-silver*(1-coverage))
  }
  ink.putImageData(pixels,0,0)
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
  if(!portrait)strandCoverage(ink)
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

// Start in screen space so particles can leave the flare even when the
// portrait is off-center. Land on sampled pixels in the portrait's own space.
function scatterField(canvas:HTMLCanvasElement,frame:Frame){
  const field=surface(innerWidth,innerHeight)
  field.canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  canvas.parentElement!.after(field.canvas)
  const print=glyphs(field)
  const paths=frame.dots.map(dot=>{
    const k=dot.seed*2201
    const group=Math.floor(noise(k)*37)
    const power=.14+noise(k+1)**2*.65
    return {
      dot,birth:.2+noise(k+2)*1.01,
      land:1.64+noise(k+3)*1.24,
      dx:(noise(group+72)-.5+(noise(k+4)-.5)*.55)*power,
      dy:(noise(group+23)-.5+(noise(k+5)-.5)*.47)*power,
      depth:noise(k+6)**3
    }
  })
  return (shot:Shot)=>{
    const t=shot.time
    if(t>=3){field.canvas.remove();return}
    const w=innerWidth,h=innerHeight
    if(field.canvas.width!==w||field.canvas.height!==h){
      field.canvas.width=w;field.canvas.height=h
    }
    field.clearRect(0,0,w,h)
    const rect=canvas.getBoundingClientRect()
    const scale=rect.width/size
    const ox=w*shot.cx,oy=h*shot.cy
    const tick=Math.floor(t*19)
    const bands=Array.from({length:51},(_,i)=>noise(i+tick*67))
    const fade=clamp((3-t)*2)
    for(const {dot,birth,land,dx,dy,depth} of paths){
      if(t<=birth)continue
      const p=clamp((t-birth)/(land-birth))
      const spread=6.75*p*(1-p)**2
      const settle=p*p*(3-2*p)
      const band=bands[Math.floor(dot.y/20)]
      const tear=band>.87?(band-.935)*rect.width*1.9*spread:0
      const x=ox+(rect.left+dot.x*scale-ox)*settle+dx*w*spread+tear
      const y=oy+(rect.top+dot.y*scale-oy)*settle+dy*h*spread
      const s=Math.max(6,scale*10)+spread*(4+depth*14)
      field.globalAlpha=fade*clamp(p*10)*(.79-.34*spread)
      print(x,y,dot.color,dot.seed*127+tick,s)
      if(depth>.8&&p<.25){
        field.globalAlpha*=.4
        print(x-dx*w*.056,y-dy*h*.056,dot.color,dot.seed*127+tick,s*.8)
      }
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
  let scatter:ReturnType<typeof scatterField>|undefined=scatterField(canvas,frames[0])
  let last=-1,active=0
  const sparks:Spark[]=[]
  const order=[0,1,2,3,4,2,0,3,1,4]
  const stamp=surface(128)
  const grad=stamp.createRadialGradient(64,64,0,64,64,64)
  grad.addColorStop(0,'black');grad.addColorStop(.5,'#000c');grad.addColorStop(1,'#0000')
  stamp.fillStyle=grad
  stamp.fillRect(0,0,128,128)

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

  // Drive the tears and glyph positions from distance alone. Reversing
  // direction retraces the same paths, even halfway through a scan line.
  const bands=Array.from({length:100},(_,i)=>({
    start:noise(i+217)*.32+Math.abs(i-35)*.003,
    shear:noise(i+614)-.5,
    shift:0,progress:0
  }))
  function fragment(frame:Frame,p:number){
    const tick=Math.floor(25*p)
    const unit=frame.image.width/size
    ctx.globalAlpha=.34*clamp(1-p*3)
    ctx.drawImage(frame.halo,0,0,size,size)
    bands.forEach((band,i)=>{
      const d=clamp((p-band.start)/(1-band.start))
      const flicker=noise(tick*105+i)
      band.progress=d
      band.shift=(band.shear*160+(flicker-.5)*94)*Math.sin(d*Math.PI)
      if(d>=.38)return
      ctx.globalAlpha=.84*(1-d/.38)
      const y=i*10
      ctx.drawImage(frame.image,0,y*unit,frame.image.width,10*unit,band.shift,y,size,10)
      if(d>.07&&flicker>.85){
        ctx.fillStyle='#ff163c'
        ctx.fillRect(500+band.shear*650,y,120*flicker,2)
      }
    })
    for(const dot of frame.dots){
      const band=bands[Math.floor(dot.y/10)]
      const d=clamp((band.progress-dot.seed*.12)/.88)
      if(d<=0||d>=1)continue
      const side=dot.x<500?-1:1
      const x=dot.x+band.shift+side*d*d*(110+dot.seed*470)
      const y=dot.y+d*d*((dot.y-440)*.58+band.shear*260)
      ctx.globalAlpha=clamp(10*d)*clamp((1-d)*2.1)*(.48+dot.seed*.52)
      glyph(x,y,dot.color,dot.seed*243+tick,11+d*(7+dot.seed*10))
    }
  }

  let pausedAt:number|undefined,pausedDuration=0
  return (shot:Shot,breakup:number,mx:number,my:number)=>{
    const elapsed=shot.time
    if(elapsed>=3&&elapsed-last<1/30&&!scatter&&!breakup&&pausedAt===undefined){
      levitate(canvas,elapsed-3-pausedDuration,0,mx,my)
      return
    }
    const dt=Math.min(.07,elapsed-last)
    const resolution=Math.min(1152,Math.ceil(canvas.clientWidth*Math.max(1.35,devicePixelRatio)))
    if(last<0||canvas.width!==resolution){
      canvas.width=canvas.height=resolution
      ctx.scale(resolution/size,resolution/size)
      portrait.style.setProperty('--reveal','0')
    }
    last=elapsed
    ctx.globalCompositeOperation='source-over'
    ctx.globalAlpha=1
    ctx.clearRect(0,0,size,size)
    scatter?.(shot)
    if(elapsed<3){
      const strength=clamp((elapsed-1.5)/1.5)
      ctx.globalAlpha=strength*.84
      ctx.drawImage(frames[0].image,0,0,size,size)
      const disruption=Math.max(0,Math.sin(18*elapsed))**8
      if(disruption>.4&&strength>.1)tear(ctx,frames[0],elapsed,disruption*.6)
      return
    }
    scatter=undefined
    canvas.classList.add('ink')
    if(breakup>0){
      pausedAt??=elapsed
      fragment(frames[active],breakup)
      levitate(canvas,pausedAt-3-pausedDuration,breakup,mx,my)
      return
    }
    if(pausedAt!==undefined){
      pausedDuration+=elapsed-pausedAt
      pausedAt=undefined
    }
    const t=elapsed-3-pausedDuration,cycle=4.1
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
    embers(ctx,t,false,mx,my)
    ctx.globalAlpha=.84
    ctx.drawImage(frame.image,0,0,size,size)
    if(burst>0)tear(ctx,frame,t,burst)
    dissolve(frame,t,dt,burst)
    ctx.globalCompositeOperation='screen'
    ctx.globalAlpha=.27+.13*pulse+.26*burst
    ctx.drawImage(frame.halo,0,0,size,size)
    embers(ctx,t,true,mx,my)
    levitate(canvas,t,0,mx,my)
  }
}
