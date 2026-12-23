const clamp=(x:number)=>Math.min(1,Math.max(0,x))
function smooth(x:number){
  const p=clamp(x)
  return p*p*(3-2*p)
}

// Each leg enters its bend from a different heading. The first climbs,
// sweeps right, then dips. Returning retraces the curve in reverse.
const bends=[
  [1.45,-3.45,2.32],
  [-.36,-3.08,2.65],
  [2.95,-3.84,2.38],
  [-1.88,3.22,2.6],
  [.45,3.65,2.47]
]
export const atRest={x:0,y:0,bank:0,speed:0,progress:1}
export function flightPath(p:number,from:number,to:number,start=atRest){
  if(p>=1||from===to)return atRest
  const [heading,turn,radius]=bends[Math.max(0,Math.max(from,to)-1)%bends.length]
  const u=from>to?1-p:p
  const angle=heading+turn*(u-.23)
  const speed=Math.sin(Math.PI*p)
  const distance=radius*speed
  // Carry the previous camera offset through a mid-flight change of target.
  const carry=1-smooth(p/.4)
  return {
    x:start.x*carry+distance*Math.cos(angle),
    y:start.y*carry+distance*Math.sin(angle)*.88,
    bank:start.bank*carry+speed*.27*Math.sin(angle),
    speed:Math.min(1,start.speed*carry+speed),
    progress:p
  }
}

// Normalized screen coordinates are shared by the lens flare, WebGL projection
// and portrait canvas. Keep the first impact centered, then reframe the shot.
export function shotAt(time:number,fly:number,opening:number,t=0,path=atRest){
  const phone=innerWidth<=720&&innerWidth<=innerHeight
  const pan=smooth((time-.82)/1.85)*(1-smooth(fly/.22))
  const kick=(start:number)=>time<start?0:Math.exp(-7*(time-start))
  const impact=time<3?(kick(.31)+.52*kick(.94)+.35*kick(1.47))*(1-smooth(time-2)):0
  const shake=impact*Math.min(innerHeight,innerWidth,950)*.015
  const x=shake*(Math.sin(time*79)+.38*Math.sin(time*137))
  const y=shake*(Math.sin(time*96)+.31*Math.cos(time*169))
  const cx=.5+(phone?.05:.157)*pan+x/innerWidth
  const cy=.5-(phone?.15:.01)*pan-opening*.14*fly+y/innerHeight
  const flash=smooth((time-.04)/.27)*(1-smooth((time-.31)/1.32))
  const idle=smooth((time-1.55)/1.45)*(1-opening*.75)
  const sway={x:idle*.082*Math.sin(t*.47),y:idle*.071*Math.sin(t*.69),fov:idle*.87*Math.sin(t*.53)}
  return {time,cx,cy,x,y,flash,sway,path,roll:impact*.022*Math.sin(time*62)+idle*.012*Math.sin(t*.38)+path.bank,
    fov:53+17*(1-smooth((time-.24)/1.4))-impact*5+path.speed*7}
}
export type Shot=ReturnType<typeof shotAt>

export function launchInterface(){
  const animations:Animation[]=[]
  // Keep the hit targets in their normal layout once the flight finishes.
  const groups:[string,number,number][]=[
    ['h1 span',930,1250],
    ['#brand,nav,#scroll,#audio',1480,900],['#rail button',1660,780]
  ]
  // Reveal the small type along its baseline so it never crosses the name.
  document.querySelectorAll('.eyebrow,.role').forEach((el,i)=>{
    animations.push(el.animate([
      {opacity:0,transform:'translateX(32px)',clipPath:'inset(0 100% 0 0)'},
      {opacity:1,transform:'none',clipPath:'inset(0 -5% 0 -5%)'}
    ],{duration:790,delay:1450+i*180,easing:'cubic-bezier(.2,.7,.25,1)',fill:'backwards'}))
  })
  for(const [selector,start,duration] of groups){
    document.querySelectorAll<HTMLElement>(selector).forEach((el,i)=>{
      const rect=el.getBoundingClientRect()
      const delay=start+i*(selector==='h1 span'?150:65)
      const shot=shotAt(delay/1000,0,0)
      const dx=innerWidth*shot.cx-rect.left-rect.width/2
      const dy=innerHeight*shot.cy-rect.top-rect.height/2
      animations.push(el.animate([
        {opacity:0,transform:`translate(${dx}px,${dy}px) perspective(900px) rotateY(${dx>0?54:-54}deg) scale(.025)`},
        {opacity:1,offset:.66,transform:`translate(${dx*.06}px,${dy*.06}px) perspective(900px) rotateY(${dx>0?9:-9}deg) scale(.88)`},
        {opacity:1,transform:'none'}
      ],{delay,duration,easing:'cubic-bezier(.18,.62,.22,1)',fill:'backwards'}))
    })
  }
  return ()=>animations.forEach(animation=>animation.cancel())
}
