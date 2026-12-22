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
    if(p<1)requestAnimationFrame(paint)
  }
  requestAnimationFrame(paint)
  // Occasional displaced scan strips taken directly from the supplied portrait.
  setInterval(()=>{
    if(document.hidden||document.body.dataset.index!=='0'||document.querySelector('dialog[open]'))return
    ctx.globalAlpha=.65
    for(let i=0;i<9;i++) {
      const y=Math.random()*250+50,h=Math.random()*4,x=Math.random()*140+70
      ctx.drawImage(data.canvas,x,y,145,h,x*2+(Math.random()-.5)*90,y*2,290,h*2)
    }
    setTimeout(()=>ctx.clearRect(0,0,770,740),110)
  },4800)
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
