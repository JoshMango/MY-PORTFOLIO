import type {OrbitView} from './warp'
const tau=2*Math.PI
const corners=Array.from({length:8},(_,i)=>[i&1?1:-1,i&2?1:-1,i&4?1:-1])
const faces=[[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[2,6,7,3],[0,1,5,4]]
const shades=['#380410','#450713','#13040a','#25020a','#a11524','#0f0207']

// One perspective projection for the star field, rock vertices, trails, and
// the DOM buttons. A point above the orbital plane stays above it in world
// space even as the observer passes under the plane.
export function orrery(canvas:HTMLCanvasElement){
  const screen=canvas.getContext('2d')!
  const sky=document.createElement('canvas')
  const snapshot=sky.getContext('2d')!
  let saved=false,lastPaint=-1,lastYaw=0,lastAlt=0,lastZoom=0
  let skyTime=0,previous=0
  let seed=599
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  const stars=Array.from({length:1350},()=>({
    x:random()*8-4,y:random()*6-3,z:random()*8-4,size:.4+random()**5*1.8
  }))
  const rocks=Array.from({length:88},()=>({
    a:random()*tau,y:(random()-.5)*3.9,r:1.4+random()*2.2,
    scale:.009+random()**3*.079,spin:random()-.5
  }))
  let width=0,height=0
  return (elapsed:number,yaw:number,alt:number,zoom:number,view:OrbitView)=>{
    const w=innerWidth,h=innerHeight,phone=w<=720&&h>=w
    if(width!==w||height!==h){
      width=w;height=h
      const dpi=Math.min(devicePixelRatio,1.65)
      canvas.width=w*dpi;canvas.height=h*dpi
      screen.setTransform(dpi,0,0,dpi,0,0)
      sky.width=canvas.width;sky.height=canvas.height
      snapshot.setTransform(dpi,0,0,dpi,0,0)
      saved=false
      lastPaint=-1
    }
    const c=Math.cos(yaw),s=Math.sin(yaw),up=Math.sin(alt),forward=Math.cos(alt)
    const radius=Math.min(w*.344,h*.484,h*.178/(Math.abs(up)+.055))
    const distance=5.4/zoom
    const project=(x:number,y:number,z:number)=>{
      const ground=z*c-x*s
      const depth=ground*forward+y*up
      const k=5.4/(distance-depth)
      return {x:(x*c+z*s)*radius*k,y:(ground*up-y*forward)*radius*k,depth,k}
    }
    const cx=w*.5,cy=h*(phone?.35:.36)
    const moved=lastYaw!==yaw||lastAlt!==alt||lastZoom!==zoom
    const warping=view.scale>1
    // Pause the sky's local clock with its texture so the first live frame
    // continues at the exact rock and star positions in the last composite.
    if(elapsed<previous){skyTime=0;saved=false;lastPaint=-1}
    if(!warping&&!saved)skyTime+=elapsed-previous
    previous=elapsed
    const time=skyTime
    // Move a single render of the distant sky through the warp. The planets
    // keep animating at display rate and camera input invalidates the cache.
    const composite=()=>{
      screen.clearRect(0,0,w,h)
      screen.save()
      screen.translate(cx+view.x,cy+view.y)
      screen.rotate(view.angle)
      screen.scale(view.scale,view.scale)
      screen.drawImage(sky,-cx,-cy,w,h)
      screen.restore()
    }
    if(warping&&saved&&!moved){
      composite()
      return {project,radius}
    }
    if(!warping&&!saved&&!moved&&time-lastPaint<.031)return {project,radius}
    lastPaint=time;lastYaw=yaw;lastAlt=alt;lastZoom=zoom
    const ctx=warping?snapshot:screen
    ctx.clearRect(0,0,w,h)
    ctx.save()
    ctx.translate(cx,cy)
    for(const star of stars){
      const p=project(star.x,star.y,star.z)
      if(p.k<0||p.k>6)continue
      ctx.fillStyle=star.size>1.23?'#ff3540':'#ffb8b9'
      ctx.globalAlpha=(.44+.28*Math.sin(time+star.x*17))*.86
      ctx.fillRect(p.x,p.y,star.size,star.size)
    }
    // Project each tumbling asteroid with back-face culling.
    for(const rock of rocks){
      const a=rock.a+time*.022
      const x=Math.sin(a)*rock.r,z=Math.cos(a)*rock.r,y=rock.y+.08*Math.sin(time*.48+a)
      const p=project(x,y,z)
      if(p.k<0||p.k>4||Math.abs(p.x)>w*.62||Math.abs(p.y)>h*.83)continue
      ctx.globalAlpha=Math.min(.92,Math.hypot(p.x,p.y)/radius*.63)
      const b=rock.spin*time*.24+a,cb=Math.cos(b),sb=Math.sin(b)
      const verts=corners.map(([u,v,d])=>{
        const side=u*cb-d*sb,l=rock.scale
        return project(x+l*(side*cb-v*sb),y+l*(side*sb+v*cb),z+l*(d*cb+u*sb))
      })
      faces.forEach(([i,j,k,l],f)=>{
        const [a,b,c,d]=[verts[i],verts[j],verts[k],verts[l]]
        if((b.x-a.x)*(c.y-a.y)>(b.y-a.y)*(c.x-a.x))return
        ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.lineTo(d.x,d.y);ctx.closePath()
        ctx.fillStyle=shades[f];ctx.fill()
        ctx.lineWidth=.72;ctx.strokeStyle='#ec172d99';ctx.stroke()
      })
    }
    ctx.globalAlpha=1
    const glow=ctx.createRadialGradient(0,0,0,0,0,radius*.95*zoom)
    glow.addColorStop(0,'#ff2717c9');glow.addColorStop(.18,'#b0041b65')
    glow.addColorStop(.48,'#66061639');glow.addColorStop(1,'#33000a00')
    ctx.fillStyle=glow;ctx.fillRect(-w,-h,w*2,h*2)
    const track=(r:number,stroke:string,lift=0)=>{
      ctx.beginPath()
      for(let i=0;i<=180;i++){
        const a=tau*i/180
        const p=project(r*Math.sin(a),lift*Math.cos(a+.68),r*Math.cos(a))
        ctx.lineTo(p.x,p.y)
      }
      ctx.strokeStyle=stroke;ctx.stroke()
    }
    ctx.lineWidth=1
    ctx.shadowColor='#ff001a';ctx.shadowBlur=7
    track(1,'#ff465ebb')
    ctx.shadowBlur=0
    track(.97,'#ff293853');track(.64,'#ff223544',.14);track(1.27,'#e11e3744',-.14)
    ctx.setLineDash([2,8]);track(1.055,'#ff777799');ctx.setLineDash([])
    for(let i=0;i<380;i++){
      const a=i*2.39-time*(.049+(i%4)*.007)
      const r=i%3?1+i%9*.004:.64
      const p=project(r*Math.sin(a),r<1?.14*Math.cos(a+.68):.02*Math.cos(a*6),r*Math.cos(a))
      ctx.fillStyle=i%5?'#ff25388c':'#ffdaccc7'
      ctx.fillRect(p.x,p.y,p.k*1.5,p.k*1.5)
    }
    ctx.restore()
    saved=warping
    if(warping)composite()
    return {project,radius}
  }
}
