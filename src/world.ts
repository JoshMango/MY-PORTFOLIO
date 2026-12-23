import * as T from 'three'
import type {Shot} from './arrival'
import {makeIsland} from './island'
import {makeWall} from './wall'

// The lens passes these two blocks at different points along each bend.
const crossings=[{at:.33,size:1.18,x:.16,y:-.13},{at:.68,size:1.48,x:-.25,y:.12}]

function launch(time:number,seed:number){
  const p=Math.max(0,Math.min(1,(time-.13-(seed*13.3%1)*.57)/(1.18+(seed*7.8%1)*1.04)))
  return 1-(1-p)**2.5
}

const vertexShader = `
varying vec3 local, n, point;
varying float seed;
void main() {
  vec4 world = instanceMatrix * vec4(position,1.);
  local=position;
  point=world.xyz;
  n=normalize(mat3(instanceMatrix)*normal);
  seed=fract(sin(float(gl_InstanceID)*13.31)*4321.1);
  gl_Position=projectionMatrix*viewMatrix*world;
}`

// Face lighting is evaluated in the tunnel's coordinates, with a hot rim on the
// two edges nearest the light. The edge width follows the pixel footprint.
const fragmentShader = `
varying vec3 local, n, point;
varying float seed;
uniform float time;
uniform float flying;
void main(){
  vec3 v=abs(local);
  float d=.5-max(min(v.x,v.y),min(max(v.x,v.y),v.z));
  float px=max(fwidth(d),.0005);
  vec3 L=normalize(vec3(0.,0.,-42.)-point);
  vec3 side=normalize(vec3(-point.xy,-1.4));
  float lum=clamp(.18+dot(side,n)*.76+dot(n,L)*.25,0.,1.);
  vec3 viewDir=normalize(cameraPosition-point);
  float rim=pow(1.-max(dot(n,viewDir),0.),2.);
  float reflection=pow(max(0.,dot(n,normalize(side+viewDir))),6.);
  float stripe=sin(dot(local,vec3(3.,4.,-2.))+seed*6.);
  float fleck=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  float lit=lum*(.32+.54*seed+.14*stripe)+rim*.22;
  float edge=1.-smoothstep(.0,.005+px*1.1,d);
  float nearRim=.32*(1.-smoothstep(2.,9.,-point.z));
  float hot=clamp(.36+dot(side,n)*.52+stripe*.25+seed*.38,nearRim,1.);
  vec3 col=vec3(.027,.009,.018)+vec3(.77,.021,.043)*lit;
  col+=vec3(.16,.032,.039)*reflection;
  col+=vec3(1.,.057,.06)*hot*(.62*edge+.22*exp(-d*20.));
  col+=vec3(.9,.07,.09)*smoothstep(29.,62.,-point.z)*(.28+.3*flying);
  col+=fleck*.022;
  col*=.84+flying*.15+.12*sin(time*.8+seed*8.);
  gl_FragColor=vec4(col,1.);
}`

export function makeWorld(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2',{alpha:true,antialias:true})
  if (!gl) {
    canvas.className='fallback'
    return canvasTunnel(canvas)
  }
  const renderer = new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true})
  const scene = new T.Scene()
  const island=makeIsland(scene)
  const wall=makeWall(scene)
  const camera = new T.PerspectiveCamera(53,1,.1,80)
  const uniforms={time:{value:0},flying:{value:0}}
  const material = new T.ShaderMaterial({uniforms,vertexShader,fragmentShader})
  let state = 1138
  const rand=()=> (state=state*16807%2147483647)/2147483647
  const mobile=innerWidth<720
  const count=mobile?310:540
  const items=Array.from({length:count},(_,i)=>{
    const beam=i<count*.62
    const a=rand()*Math.PI*2
    const radius=beam?6+rand()*19:1.8+rand()*14
    const size=beam?.48+rand()*2.2:.065+Math.pow(rand(),2.5)*1.28
    return {x:Math.cos(a)*radius,y:Math.sin(a)*radius,z:rand()*58,
      size,depth:beam?size+rand()*12:size,
      beam,phase:rand()*9,spin:rand()-.5}
  })
  // Art-directed foreground objects frame the opening pose.
  const anchors=mobile?
    [[.10,.32,.085,.4],[.87,.16,.056,.7],[.87,.65,.13,-.42],[.18,.1,.027,.6]]:
    [[.052,.212,.084,-.25],[.393,.125,.043,.38],[.478,.328,.085,-.32],
     [.892,.235,.129,.31],[.964,.477,.047,.55],[.867,.785,.158,-.28],
     [.438,.834,.069,.64],[.319,.914,.029,-.3],[.065,.69,.036,.25],[.755,.086,.033,-.57]]
  // Flybys pass the lens in two loose groups, on the two smaller camera kicks.
  const debris=Array.from({length:mobile?50:96},(_,i)=>{
    const angle=rand()*Math.PI*2
    const r=1.2+rand()*4.1
    return {x:Math.cos(angle)*r,y:Math.sin(angle)*r,z:rand()*32,
      scale:.09+rand()*.42,phase:rand()*6,spin:rand()-.5,
      start:.18+rand()*.22,pass:(i%2?.94:1.47)+(rand()-.5)*.46}
  })
  const blocks=new T.InstancedMesh(new T.BoxGeometry(),material,count+anchors.length+debris.length+crossings.length)
  blocks.frustumCulled=false
  scene.add(blocks)
  const temp=new T.Object3D()
  const stars=mobile?650:1500
  const array=new Float32Array(stars*3)
  for(let i=0;i<array.length;i+=3) {
    array[i]=(rand()-.5)*41; array[i+1]=(rand()-.5)*25; array[i+2]=rand()*40
  }
  const dust = new T.BufferGeometry()
  dust.setAttribute('position',new T.BufferAttribute(array,3))
  const particles=new T.Points(dust,new T.ShaderMaterial({
    uniforms:{...uniforms,dist:{value:0},density:{value:1},arrival:{value:3}},
    vertexShader:`
      varying float light;
      uniform float dist, time, density, arrival;
      void main(){
        vec3 p=position;
        p.z=-mod(position.z+400.-dist-time*.38,40.);
        p.y+=sin(time*.32+position.x)*.32;
        light=.35+.65*pow(abs(sin(time*.72+position.y*23.)),3.);
        float f=smoothstep(0.,1.25,arrival-.12-fract(position.x*5.)*.6);
        p=mix(vec3(0.,0.,-45.),p,f);
        light*=smoothstep(0.,.08,f);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=clamp(36./-p.z,1.,6.)*density;
      }`,
    fragmentShader:`varying float light;
      void main(){gl_FragColor=vec4(1.,.08+light*.14,.12,light);}`,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }))
  particles.frustumCulled=false
  scene.add(particles)
  let w=0,h=0
  const resize=()=>{
    w=innerWidth;h=innerHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
    renderer.setSize(w,h,false)
    particles.material.uniforms.density.value=renderer.getPixelRatio()
  }
  resize()
  addEventListener('resize',resize)
  // Apply launch to each object's normal animated pose. At the end its
  // position, angular velocity and depth match the scrolling scene exactly.
  function project(i:number,time:number,seed:number){
    if(time<3){
      const f=launch(time,seed)
      temp.position.lerpVectors(source,temp.position,f)
      temp.rotation.x+=Math.sin(seed*31)*(1-f)*1.4
      temp.rotation.y+=Math.cos(seed*24)*(1-f)*1.6
      temp.rotation.z+=Math.sin(seed*17)*(1-f)*2
      temp.scale.multiplyScalar(f*f)
    }
    temp.updateMatrix()
    blocks.setMatrixAt(i,temp.matrix)
  }
  const source=new T.Vector3(0,0,-46)
  let cruise=0,lastTime=0
  return (t:number,travel:number,opening:number,mx:number,my:number,shot:Shot)=>{
    const fly=Math.min(1,travel*1.3)
    const dt=Math.min(.06,t-lastTime)
    lastTime=t
    if(shot.time>2.8)cruise+=dt*1.55*(1-fly)*(1-opening)
    const dist=travel*32+opening*18+cruise
    const {path}=shot
    const {east,altitude}=path
    island(t,east)
    const end=T.MathUtils.smoothstep(path.leg===5?path.progress:travel-4,.01,.55)
    wall(t,end,shot.hit)
    const tunnel=(1-T.MathUtils.smoothstep(east,.12,.66))*(1-end)
    blocks.visible=tunnel>0
    particles.visible=east<.66
    const inFlight=path.speed**2
    uniforms.time.value=t;uniforms.flying.value=fly+shot.flash
    particles.material.uniforms.dist.value=dist
    particles.material.uniforms.arrival.value=Math.min(3,shot.time)
    const {cx:focusX,cy:focusY,time}=shot
    camera.fov=shot.fov+shot.sway.fov
    camera.setViewOffset(w,h,w*(.5-focusX),h*(.5-focusY),w,h)
    const aim=Math.min(1,time*.45)
    camera.position.set(mx*.37*aim*(1-east)+path.x+shot.sway.x-altitude*east*.82,
      my*.32*aim+path.y+shot.sway.y+altitude,east*(mx*.57+shot.sway.x))
    // Aim back toward the far light while nearer objects sweep past the lens.
    camera.rotation.set(-Math.atan2(path.y,30)+path.pitch-east*(.045+altitude*.078),
      Math.atan2(path.x,30)-east*Math.PI/2,opening*.46+shot.roll,'YXZ')
    if(!tunnel){renderer.render(scene,camera);return}
    const clearance=()=>{
      const gap=temp.position.distanceTo(camera.position)
      if(gap<temp.scale.x*1.4)temp.scale.setScalar(gap*.7)
    }
    for(let i=0;i<count;i++){
      const a=items[i], z=((a.z-dist-(a.beam?0:t*.54))%58+58)%58
      const phase=a.phase+t*(.63+a.spin*.42)
      if(a.beam){
        // Slide the long blocks along the tunnel independently. Keep their
        // axes roughly aligned so their edges still point toward the light.
        const lift=Math.sin(phase*1.18+a.x)
        const slide=Math.sin(phase*.83+a.y)*(1.2+a.depth*.11)
        temp.position.set(a.x+Math.cos(phase)*.54,a.y+lift*.74,-z+slide)
        temp.rotation.set(lift*.052,Math.cos(phase)*.062,.035*a.phase+Math.sin(phase+a.y)*.09)
      }else{
        temp.position.set(a.x+Math.sin(phase)*.45,a.y+Math.cos(phase*1.21)*.52,-z)
        temp.rotation.set(Math.sin(phase)*.96,Math.cos(phase)*1.38,2*(a.spin*t*.1+a.phase))
      }
      const k=Math.min(1,(58-z)*.25)*tunnel
      temp.scale.set(k*a.size,k*a.size,k*a.depth)
      if(!a.beam&&z<2)clearance()
      project(i,time,a.phase)
    }
    anchors.forEach(([x,y,s,r],i)=>{
      const a=t*(.72+r*.23)+i*8
      const z=4.6+.23*Math.sin(a*.83+i)
      temp.position.set((x-focusX)*w/h*4.6+Math.cos(a)*.095,
        (focusY-y)*4.6+Math.sin(a*1.18)*.15,-z+travel*7)
      temp.rotation.set(.38+Math.sin(a)*.27,r*1.8+t*.14,r+Math.sin(a*.86)*.22)
      temp.scale.setScalar(s*z*(1-fly)*Math.max(0,1-cruise*.14))
      project(count+i,time,i*.347+.21)
    })
    debris.forEach((b,i)=>{
      if(time<2){
        const f=Math.max(0,Math.min(1,(time-b.start)/(b.pass-b.start)))
        temp.position.set(b.x*f,b.y*f,-21*(1-f))
        temp.rotation.set(b.phase+f*3,f*b.spin*9,b.phase*2-f)
        temp.scale.setScalar(b.scale*f*1.6*Math.min(1,(1-f)*24))
      }else{
        const z=((b.z-dist-t*.4)%32+32)%32
        const a=b.phase+travel*.63+t*b.spin*.25
        temp.position.set(b.x*Math.cos(a)-b.y*Math.sin(a),b.x*Math.sin(a)+b.y*Math.cos(a),-z)
        temp.rotation.set(a*1.4,a*.6,a+b.phase)
        const fade=Math.min(1,(32-z)*.5,z*.8)
        temp.scale.setScalar(b.scale*fade*tunnel*Math.min(1,inFlight*3+opening*.58+(1-fly)*Math.min(.85,cruise*.12)))
        if(z<1)clearance()
      }
      temp.updateMatrix()
      blocks.setMatrixAt(count+anchors.length+i,temp.matrix)
    })
    crossings.forEach((b,i)=>{
      temp.position.set(b.x,b.y,(path.progress-b.at)*32)
      temp.rotation.set(.34+i*.23,path.progress*.9-i,.42*path.progress+i*.53)
      temp.scale.setScalar(b.size*Math.min(1,inFlight*2.9)*tunnel*(path.leg===5?.35:1))
      clearance()
      temp.updateMatrix()
      blocks.setMatrixAt(count+anchors.length+debris.length+i,temp.matrix)
    })
    blocks.instanceMatrix.needsUpdate=true
    renderer.render(scene,camera)
  }
}

// Keep the journey usable on browsers that disable hardware acceleration.
function canvasTunnel(canvas:HTMLCanvasElement){
  const ctx=canvas.getContext('2d')!
  const blocks=Array.from({length:235},(_,i)=>({
    a:i*2.4, d:i%30, r:4+Math.sin(i*8)*2, size:.34+(i%11)*.074
  }))
  return (t:number,travel:number,opening:number,mx:number,my:number,shot:Shot)=>{
    const w=innerWidth,h=innerHeight
    if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
    ctx.clearRect(0,0,w,h)
    const {path}=shot
    const cx=w*(shot.cx-path.east*1.6)+h*path.x/30,cy=h*shot.cy-h*path.y/30
    const dist=travel*24+opening*12+t*1.1
    const end=T.MathUtils.smoothstep(path.leg===5?path.progress:travel-4,.01,.55)
    if(end>0){
      const cell=Math.min(h*.066,w*.086)*(.52+end*.48)
      ctx.save()
      ctx.translate(cx-mx*13,cy+my*13)
      ctx.rotate(shot.roll)
      ctx.globalAlpha=end
      const cols=Math.ceil(w/cell),rows=Math.ceil(h/cell)
      for(let x=-cols;x<=cols;x++)for(let y=-rows;y<=rows;y++){
        const d=Math.hypot(x,y),v=Math.sin(x*18+y*61)
        if(d<3.25+v*.42)continue
        ctx.fillStyle=`rgb(${31+v*13+130*Math.exp((3-d)*.62)},4,12)`
        ctx.fillRect((x-.5)*cell,(y-.5)*cell,cell+.5,cell+.5)
        ctx.strokeStyle='#c121304d'
        ctx.strokeRect((x-.5)*cell,(y-.5)*cell,cell,cell)
      }
      ctx.restore()
      if(end===1)return
    }
    const sorted=blocks.map(b=>({...b,z:((b.d-dist+Math.sin(b.a+t*.6)*1.45)%30+30)%30})).sort((a,b)=>b.z-a.z)
    if(path.speed)for(const b of crossings){
      sorted.push({a:Math.atan2(-b.y,b.x),r:Math.hypot(b.x,b.y),d:0,
        z:(b.at-path.progress)*32,size:b.size*Math.min(1,path.speed**2*2.9)})
    }
    for(const b of sorted){
      if(b.z<.5)continue
      const f=shot.time<3?launch(shot.time,b.a):1
      if(!f)continue
      const k=h*f/(b.z+(1-f)*24)*(1-shot.sway.fov*.02-path.speed*.14),s=b.size*k*f*Math.min(1,30-b.z)
      const phase=b.a+t*(.63+b.size*.24)
      ctx.save()
      ctx.globalAlpha=1-end
      ctx.translate(cx-(mx+shot.sway.x+path.x)*k,cy+(my+shot.sway.y+path.y)*k)
      ctx.rotate(b.a+shot.roll+Math.cos(phase)*.046)
      ctx.translate((b.r+Math.sin(phase)*.35)*k,0)
      ctx.rotate(Math.sin(phase*1.23)*.14)
      ctx.strokeStyle='#c51c27'
      ctx.fillStyle='#740611'
      ctx.beginPath()
      ctx.moveTo(0,-s/2);ctx.lineTo(-s*.47,-s*.39);ctx.lineTo(-s*.47,s*.38);ctx.lineTo(0,s/2)
      ctx.fill();ctx.stroke()
      ctx.fillStyle='#160409'
      ctx.fillRect(0,-s/2,s,s);ctx.strokeRect(0,-s/2,s,s)
      ctx.restore()
    }
    // A lighter version of the landing for browsers without WebGL2.
    if(path.east>0){
      ctx.save()
      ctx.globalAlpha=path.east
      ctx.translate(w*(1.5-path.east)+mx*18,h*(.72+path.altitude*.035))
      ctx.rotate(shot.roll)
      const unit=Math.min(w*.46,h*.52)/(1+path.altitude*.16)
      ctx.scale(unit,unit)
      ctx.fillStyle='#14040a'
      ctx.strokeStyle='#9b1523'
      ctx.lineWidth=.004
      for(let i=-9;i<=9;i++){
        const top=-.23+.14*(i/9)**2
        ctx.fillRect(i*.115,top,.116,.72+Math.sin(i*87)*.19)
        ctx.strokeRect(i*.115,top,.116,.72+Math.sin(i*87)*.19)
      }
      for(const x of [-.97,-.78,.78,.97]){
        const high=Math.abs(x*1.7)-.38
        ctx.fillRect(x,-high,.086,high)
        ctx.strokeRect(x,-high,.086,high)
        ctx.fillStyle='#ff2037';ctx.fillRect(x+.03,-high+.08,.007,high*.72);ctx.fillStyle='#14040a'
      }
      ctx.shadowColor='#ff1227';ctx.shadowBlur=9;ctx.strokeStyle='#ff2c36'
      for(const r of [.4,.63,.7]){
        ctx.beginPath();ctx.ellipse(0,0,r,r*(.24+.045*path.altitude),0,0,Math.PI*2);ctx.stroke()
      }
      ctx.restore()
    }
  }
}
