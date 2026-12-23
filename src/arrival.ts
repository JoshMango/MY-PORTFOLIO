const clamp=(x:number)=>Math.min(1,Math.max(0,x))
function smooth(x:number){
  const p=clamp(x)
  return p*p*(3-2*p)
}

export const atRest={x:0,y:0,bank:0,speed:0,progress:1,east:0,altitude:0,pitch:0,zoom:0,leg:0}
export function flightDuration(from:number,to:number){
  if(to===5)return 3800
  if(to===3)return 2840
  if(from===3)return 2460
  return [1670,1680,2100,2840,1970][to]
}

export function flightPath(p:number,from:number,to:number,start=atRest){
  if(p>=1||from===to)return {...atRest,east:to===3?1:0}
  const speed=Math.sin(Math.PI*p),wave=Math.sin(2*Math.PI*p)
  const leg=to===3?3:from===3?4:to
  let x=0,y=0,bank=0,pitch=0,altitude=0,zoom=0
  const east=to===3?start.east+(1-start.east)*smooth((p-.12)/.55):start.east*(1-smooth((p-.08)/.47))
  switch(leg){
    case 1: // Vault over the first obstruction, then drop below the next.
      y=2.65*wave
      x=-.58*speed
      pitch=-.13*wave
      zoom=3*speed
      break
    case 2: // Two fast lateral banks, close to the horizontal plane.
      x=3.14*wave
      y=-.72*speed
      bank=-.42*wave
      break
    case 3: // Turn east high over the plateau and descend to the deck.
      altitude=5.3*speed**2-.23*Math.exp(-(((p-.923)/.04)**2))*smooth((1-p)/.04)
      bank=-.26*Math.sin(Math.PI*east)
      x=1.7*speed*(1-east)
      zoom=-5*speed
      break
    case 4: // Rise vertically before banking away from the island.
      altitude=4.8*Math.sin(Math.PI*Math.min(1,p/.77))**2
      bank=.52*speed
      x=-2.8*speed
      y=-1.25*wave
      zoom=6*speed
      break
    case 5: // A single steep plunge, braking as the hand reaches the cube.
      {
        const dive=Math.sin(Math.PI*Math.min(1,p/.5))
        y=-2.9*dive
        pitch=.11*dive
        bank=-.15*dive
        zoom=6*dive-speed*7
      }
      break
    default:
      x=1.8*speed
      y=1.5*wave
  }
  const carry=1-smooth(p/.4)
  return {x:x+start.x*carry,y:y+start.y*carry,bank:bank+start.bank*carry,
    pitch:pitch+start.pitch*carry,altitude:altitude+start.altitude*carry,
    zoom:zoom+start.zoom*carry,speed:Math.min(1,start.speed*carry+speed),progress:p,leg,east}
}

// Normalized screen coordinates are shared by the lens flare, WebGL projection
// and portrait canvas. Keep the first impact centered, then reframe the shot.
export function shotAt(time:number,fly:number,opening:number,t=0,path=atRest){
  const phone=innerWidth<=720&&innerWidth<=innerHeight
  const pan=smooth((time-.82)/1.85)*(1-smooth(fly/.22))
  const kick=(start:number)=>time<start?0:Math.exp(-7*(time-start))
  const impact=time<3?(kick(.31)+.52*kick(.94)+.35*kick(1.47))*(1-smooth(time-2)):0
  const strike=(at:number)=>path.leg!==5||path.progress<at?0:Math.exp(-27*(path.progress-at))*(1-smooth((path.progress-.96)/.04))
  const hit=strike(.42)+.84*strike(.912)
  const shake=(impact+hit)*Math.min(innerHeight,innerWidth,950)*.015
  const x=shake*(Math.sin(time*79)+.38*Math.sin(time*137))
  const y=shake*(Math.sin(time*96)+.31*Math.cos(time*169))
  const cx=.5+(phone?.05:.157)*pan+x/innerWidth
  const cy=.5-(phone?.15:.01)*pan-opening*.14*fly+y/innerHeight
  const flash=smooth((time-.04)/.27)*(1-smooth((time-.31)/1.32))
  const idle=smooth((time-1.55)/1.45)*(1-opening*.75)
  const sway={x:idle*.082*Math.sin(t*.47),y:idle*.071*Math.sin(t*.69),fov:idle*.87*Math.sin(t*.53)}
  return {time,cx,cy,x,y,flash,sway,path,hit,roll:(impact+hit)*.022*Math.sin(time*62)+idle*.012*Math.sin(t*.38)+path.bank,
    fov:53+17*(1-smooth((time-.24)/1.4))-impact*5+path.speed*7+path.zoom}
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
