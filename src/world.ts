import * as T from 'three'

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
  float rim=pow(1.-max(dot(n,normalize(-point)),0.),2.);
  float reflection=pow(max(0.,dot(n,normalize(side+normalize(-point)))),6.);
  float stripe=sin(dot(local,vec3(3.,4.,-2.))+seed*6.);
  float fleck=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  float lit=lum*(.32+.54*seed+.14*stripe)+rim*.22;
  float edge=1.-smoothstep(.0,.005+px*1.1,d);
  float hot=clamp(.36+dot(side,n)*.52+stripe*.25+seed*.38,0.,1.);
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
      rot:beam?.035:2,phase:rand()*9,spin:rand()-.5}
  })
  // Art-directed foreground objects frame the opening pose.
  const anchors=mobile?
    [[.10,.32,.085,.4],[.87,.16,.056,.7],[.87,.65,.13,-.42],[.18,.1,.027,.6]]:
    [[.052,.212,.084,-.25],[.393,.125,.043,.38],[.478,.328,.085,-.32],
     [.892,.235,.129,.31],[.964,.477,.047,.55],[.867,.785,.158,-.28],
     [.438,.834,.069,.64],[.319,.914,.029,-.3],[.065,.69,.036,.25],[.755,.086,.033,-.57]]
  // Each stretch of tunnel has a loose spiral of free cubes near the flight path.
  const debris=Array.from({length:mobile?50:96},(_,i)=>{
    const angle=i*2.39996+rand()*.4
    const r=1.2+rand()*4.1
    return {x:Math.cos(angle)*r,y:Math.sin(angle)*r,z:rand()*32,
      scale:.09+rand()*.42,phase:rand()*6,spin:rand()-.5}
  })
  const blocks=new T.InstancedMesh(new T.BoxGeometry(),material,count+anchors.length+debris.length)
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
    uniforms:{...uniforms,dist:{value:0},density:{value:1}},
    vertexShader:`
      varying float light;
      uniform float dist, time, density;
      void main(){
        vec3 p=position;
        p.z=-mod(position.z+400.-dist-time*.38,40.);
        p.y+=sin(time*.32+position.x)*.32;
        light=.35+.65*pow(abs(sin(time*.72+position.y*23.)),3.);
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
  return (t:number,travel:number,opening:number,mx:number,my:number)=>{
    const fly=Math.min(1,travel*1.3)
    const dist=travel*32+opening*18
    const inFlight=Math.sin(Math.PI*(travel%1))**2
    uniforms.time.value=t;uniforms.flying.value=fly
    particles.material.uniforms.dist.value=dist
    const portrait=w<=720&&w<=h
    const focusX=(portrait?.55:.657)*(1-fly)+fly*.50
    const focusY=(portrait?.35:.49)*(1-fly)+(.50-opening*.14)*fly
    camera.setViewOffset(w,h,w*(.5-focusX),h*(.5-focusY),w,h)
    camera.position.set(mx*.37+Math.sin(travel*3)*.6,my*.32+Math.sin(travel*5)*.32,0)
    camera.rotation.z=Math.sin(travel*3.14)*.15+opening*.46
    for(let i=0;i<count;i++){
      const a=items[i], z=((a.z-dist-(a.rot>1?t*.54:0))%58+58)%58
      const phase=a.phase+t*.27
      temp.position.set(a.x+Math.sin(phase)*a.rot*.18,a.y+Math.cos(phase)*a.rot*.16,-z)
      temp.rotation.set(Math.sin(phase)*a.rot*.48,Math.cos(phase)*a.rot*.69,a.rot*(a.spin*t*.1+a.phase))
      const k=Math.min(1,(58-z)*.25)
      temp.scale.set(k*a.size,k*a.size,k*a.depth)
      temp.updateMatrix()
      blocks.setMatrixAt(i,temp.matrix)
    }
    anchors.forEach(([x,y,s,r],i)=>{
      const z=4.6
      const a=t*.36+i*8
      temp.position.set((x-focusX)*w/h*z,(focusY-y)*z+Math.sin(a)*.038,-z+travel*7)
      temp.rotation.set(.38+Math.sin(a)*.19,r*1.8+t*.085,r+Math.sin(a)*.14)
      temp.scale.setScalar(s*z*(1-fly))
      temp.updateMatrix()
      blocks.setMatrixAt(count+i,temp.matrix)
    })
    debris.forEach((b,i)=>{
      const z=((b.z-dist-t*.4)%32+32)%32
      const a=b.phase+travel*.63+t*b.spin*.25
      temp.position.set(b.x*Math.cos(a)-b.y*Math.sin(a),b.x*Math.sin(a)+b.y*Math.cos(a),-z)
      temp.rotation.set(a*1.4,a*.6,a+b.phase)
      const fade=Math.min(1,(32-z)*.5,z*.8)
      temp.scale.setScalar(b.scale*fade*Math.min(1,inFlight*3+opening*.58))
      temp.updateMatrix()
      blocks.setMatrixAt(count+anchors.length+i,temp.matrix)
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
  return (t:number,travel:number,opening:number,mx:number,my:number)=>{
    const w=innerWidth,h=innerHeight,fly=Math.min(1,travel*1.3)
    if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
    ctx.clearRect(0,0,w,h)
    const portrait=w<=720&&w<=h
    const cx=w*((portrait?.55:.657)*(1-fly)+fly*.50)
    const cy=h*((portrait?.35:.49)*(1-fly)+(.5-opening*.14)*fly)
    const dist=travel*24+opening*12+t*.28
    const sorted=blocks.map(b=>({...b,z:((b.d-dist)%30+30)%30})).sort((a,b)=>b.z-a.z)
    for(const b of sorted){
      if(b.z<.5)continue
      const k=h/b.z,s=b.size*k
      ctx.save()
      ctx.translate(cx-mx*k,cy+my*k)
      ctx.rotate(b.a+Math.sin(travel*3.14)*.16)
      ctx.translate(b.r*k,0)
      ctx.strokeStyle='#c51c27'
      ctx.fillStyle='#740611'
      ctx.beginPath()
      ctx.moveTo(0,-s/2);ctx.lineTo(-s*.47,-s*.39);ctx.lineTo(-s*.47,s*.38);ctx.lineTo(0,s/2)
      ctx.fill();ctx.stroke()
      ctx.fillStyle='#160409'
      ctx.fillRect(0,-s/2,s,s);ctx.strokeRect(0,-s/2,s,s)
      ctx.restore()
    }
  }
}
