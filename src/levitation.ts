import {MathUtils} from 'three'

// Translate the illustration as one rigid layer. Only uniform scale and roll
// are allowed, so the eye, mask, hair and hands keep their relative proportions.
export function levitate(canvas:HTMLCanvasElement,t:number,breakup:number,mx:number,my:number){
  const weight=MathUtils.smoothstep(t,0,1.05)*(1-MathUtils.smoothstep(breakup,0,.57))
  const phone=innerWidth<=720&&innerHeight>=innerWidth
  const lift=2.86*Math.sin(1.28*t)+.54*Math.sin(2.01*t)
  const x=weight*(1.21*Math.sin(.86*t)+mx*2.35)
  const y=weight*((phone?1.85:1.15)+lift-my*1.9)
  const scale=1+weight*(.023*Math.sin(.97*t)-.024)
  const roll=weight*1.48*Math.sin(.83*t)
  canvas.style.transform=`translate(${x}%,${y}%) rotate(${roll}deg) scale(${scale})`
}

// The embers can orbit in depth independently of the ink. Draw the back half
// before the portrait so those sparks remain visible through the fine strands.
export function embers(ctx:CanvasRenderingContext2D,t:number,front:boolean,mx:number,my:number){
  ctx.save()
  ctx.globalCompositeOperation='lighter'
  ctx.fillStyle='#ff2135'
  for(let i=0;i<72;i++){
    const seed=i*.61803399%1
    const life=(i*.327+t*(.075+.084*seed))%1
    const angle=i*2.4+t*.42
    const radius=190+210*seed
    const z=Math.sin(angle)*radius
    if((z>0)!==front)continue
    const perspective=1650/(1650-z)
    const x=500+(Math.cos(angle)*radius-mx*z*.29)*perspective
    const y=500+(400-life*800+my*z*.29)*perspective
    const size=(1.2+3*seed)*perspective
    ctx.globalAlpha=Math.min(1,t)*Math.sin(life*Math.PI)*(.58+.32*Math.sin(angle*17+t*3))
    ctx.fillRect(x,y,size,size)
  }
  ctx.restore()
}
