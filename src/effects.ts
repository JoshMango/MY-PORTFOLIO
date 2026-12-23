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
