const letters='01$#&+/:_{}<>%~'
export function scramble(node:HTMLElement,finish:string,ms:number) {
  const start=performance.now()
  function frame(now:number) {
    const end=(now-start)/ms*finish.length
    node.textContent=Array.from(finish,(c,i)=>i<end||c===' '?c:letters[Math.floor(Math.random()*letters.length)]).join('')
    if(end<finish.length)requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

export function assemble(canvas:HTMLCanvasElement,portrait:HTMLImageElement){
  const ctx=canvas.getContext('2d')!
  const data=document.createElement('canvas').getContext('2d',{willReadFrequently:true})!
  canvas.width=770;canvas.height=740
  data.canvas.width=385;data.canvas.height=370
  data.drawImage(portrait,0,0,385,370)
  const rgba=data.getImageData(0,0,385,370).data
  const chars: {x:number;y:number;r:number;g:number;b:number;drift:number}[]=[]
  for(let y=0;y<370;y+=4)for(let x=0;x<385;x+=3){
    const k=(x+y*385)*4
    if(rgba[k]<42||rgba[k+3]<48)continue
    chars.push({x:x*2,y:y*2,r:rgba[k],g:rgba[k+1],b:rgba[k+2],drift:(Math.random()-.5)*540})
  }
  ctx.font='9px monospace'
  const start=performance.now()
  function paint(now:number){
    const p=Math.min(1,(now-start)/1550)
    ctx.clearRect(0,0,770,740)
    portrait.style.setProperty('--reveal',String(Math.max(0,(p-.24)/.76)))
    ctx.globalAlpha=Math.min(1,(1-p)*1.8)
    for(const c of chars){
      ctx.fillStyle=`rgb(${c.r*2+55},${c.g*1.6+10},${c.b*1.6+20})`
      ctx.fillText(letters[Math.floor(Math.random()*letters.length)],c.x+c.drift*(1-p)**4,c.y+Math.sin(c.drift)*80*(1-p)**3)
    }
  }
  // Once the ASCII reveal finishes, reuse its canvas for the moving ink.
  const ink=animateInk(canvas,ctx,portrait)
  return (now:number)=>{
    if(now-start<1550)paint(now)
    else ink((now-start-1550)/1000)
  }
}

// Quadratic paths in the original artwork's coordinates. Each follows one
// contour, leaving the eye and the separate signature layer untouched.
const contours=[
  // start x/y, control x/y, end x/y, radius, period, phase
  [800,112,610,60,370,361,109,4.8,.16],
  [832,178,1020,275,910,544,92,4.1,.58],
  [170,456,368,526,487,756,102,5.4,.75],
  [1060,559,927,637,862,787,94,4.7,.29],
  [575,400,492,527,562,702,65,4.3,.46],
  [604,570,731,699,803,586,59,5.9,.05]
]

function animateInk(canvas:HTMLCanvasElement,ctx:CanvasRenderingContext2D,portrait:HTMLImageElement){
  const size=portrait.naturalWidth
  const stamp=document.createElement('canvas')
  stamp.width=stamp.height=192
  const brush=stamp.getContext('2d')!
  const fade=brush.createRadialGradient(96,96,0,96,96,96)
  fade.addColorStop(0,'#000')
  fade.addColorStop(.45,'#000d')
  fade.addColorStop(1,'#0000')
  brush.fillStyle=fade
  brush.fillRect(0,0,192,192)
  const breaks=[[375,312,-1],[938,450,1],[359,547,-1],[769,141,1],[935,640,1],[535,584,-1]]
  let last=-1
  return (time:number)=>{
    if(time-last<1/30)return
    const resolution=Math.min(size,Math.ceil(canvas.clientWidth*devicePixelRatio))
    if(last<0||canvas.width!==resolution){
      canvas.width=canvas.height=resolution
      ctx.scale(canvas.width/size,canvas.height/size)
      canvas.classList.add('ink')
      portrait.style.setProperty('--reveal','0')
    }
    last=time
    ctx.clearRect(0,0,size,size)
    ctx.globalAlpha=1
    ctx.globalCompositeOperation='source-over'
    ctx.drawImage(portrait,0,0,size,size)
    ctx.globalCompositeOperation='destination-out'
    for(const [x0,y0,cx,cy,x1,y1,r,period,phase] of contours){
      const u=(time/period+phase)%1,v=1-u
      const x=v*v*x0+2*v*u*cx+u*u*x1
      const y=v*v*y0+2*v*u*cy+u*u*y1
      ctx.globalAlpha=.94*Math.sin(Math.PI*u)**2*Math.min(1,time*2)
      ctx.drawImage(stamp,x-r,y-r,r*2,r*2)
    }

    // Brief stepped breaks alternate between hair and armor. Move the actual
    // line fragments and let them settle back into their original positions.
    const burst=Math.floor(time/2.35)
    const p=(time%2.35-.72)/.46
    if(p<0||p>=1)return
    const [x,y,dir]=breaks[burst%breaks.length]
    const strength=Math.sin(p*Math.PI)
    const step=Math.floor(p*6)
    for(let i=0;i<7;i++){
      const sy=y-43+i*12+Math.floor(p*20)
      const sx=x-78+Math.round(18*Math.sin(i*37))
      const h=[2,7,3,10,2,5,2][i]
      const offset=Math.round(dir*strength*(25+36*Math.sin(i*23+step*4)))
      ctx.globalCompositeOperation='destination-out'
      ctx.globalAlpha=strength*.88
      ctx.fillStyle='#000'
      ctx.fillRect(sx,sy,156,h)
      ctx.globalCompositeOperation='source-over'
      ctx.globalAlpha=strength*.97
      ctx.drawImage(portrait,sx,sy,156,h,sx+offset,sy,156,h)
    }
  }
}

let audio:AudioContext|undefined
let bus:GainNode
let enabled=false
export function toggleAudio(){
  if(!audio){
    audio=new AudioContext()
    bus=audio.createGain()
    bus.gain.value=0
    bus.connect(audio.destination)
    for(const hz of [55,82.41,110,110.35,164.82,220.08]){
      const tone=audio.createOscillator(),level=audio.createGain()
      level.gain.value=6/hz
      tone.frequency.value=hz
      tone.connect(level).connect(bus)
      tone.start()
    }
  }
  enabled=!enabled
  void audio.resume()
  bus.gain.setTargetAtTime(enabled?.39:0,audio.currentTime,.25)
  return enabled
}
export function pulse(){
  if(!enabled||!audio)return
  const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime
  osc.connect(gain).connect(bus)
  osc.frequency.value=330
  osc.frequency.exponentialRampToValueAtTime(48,t+.6)
  gain.gain.value=.001
  gain.gain.exponentialRampToValueAtTime(.18,t+.09)
  gain.gain.exponentialRampToValueAtTime(.001,t+.74)
  osc.start(t);osc.stop(t+.76)
}
