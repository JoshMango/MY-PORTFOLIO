import * as T from 'three'

// One continuous rear slab behind the extrusions seals all but the central breach.
export function makeWall(scene:T.Scene){
  const root=new T.Group()
  scene.add(root)
  let seed=2451
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647
  const blocks:T.Matrix4[]=[],faces:T.Color[]=[]
  const part=new T.Object3D()
  const tile=(x:number,y:number,z:number,w:number,h:number,d:number,kind=0)=>{
    part.position.set(x,y,z)
    part.scale.set(w,h,d)
    part.updateMatrix()
    blocks.push(part.matrix.clone())
    faces.push(new T.Color(.25+rnd()*.75,kind,rnd()))
  }
  tile(0,0,-.52,280,180,.5,1)
  for(let i=-25;i<=25;i++)for(let j=-14;j<=14;j++){
    const x=i*1.04,y=j*1.04
    const d=Math.hypot(x,y)
    if(d<3.04||(d<3.8&&rnd()<.54))continue
    const ramp=T.MathUtils.smoothstep(d,3,10)
    const length=.48+(1.68+4.7*ramp)*rnd()**1.7
    tile(x,y,length/2-.22,1.037,1.037,length)
    if(rnd()<.3){
      const h=.13+rnd()*.55
      tile(x+.16,y-.12,length-.22,.62,.65,h)
    }
    if(d<6&&rnd()<.58){
      tile(x-.28,y+.25,length+.28,.34,.41,1.28)
    }
  }
  const uniforms={time:{value:0},surge:{value:0},arrival:{value:0}}
  const mat=new T.ShaderMaterial({
    uniforms,transparent:true,
    vertexShader:`
      varying vec3 point,n,p,attr;
      uniform float arrival;
      void main(){
        attr=instanceColor;
        vec4 v=instanceMatrix*vec4(position,1.);
        v.z*=.35+.65*arrival;
        point=v.xyz; p=position; n=normal;
        v.xy+=sign(v.xy)*pow(max(abs(v.xy)-vec2(16.,9.),vec2(0.)),vec2(2.))*.6;
        gl_Position=projectionMatrix*modelViewMatrix*v;
      }`,
    fragmentShader:`
      varying vec3 point,n,p,attr;
      uniform float time,surge,arrival;
      void main(){
        float r=length(point.xy);
        float heat=exp(-.45*max(0.,r-3.));
        float flicker=.94+.06*sin(4.*time+point.x);
        float key=max(0.,dot(normalize(vec3(-point.xy,1.)),n));
        vec3 v=abs(p);
        float d=.5-max(min(v.x,v.y),min(max(v.x,v.y),v.z));
        float edge=1.-smoothstep(0.,max(fwidth(d)*1.25,.002),d);
        float seam=(1.-smoothstep(.0,.008,abs(d-.046)))*step(.75,attr.b);
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        vec3 c=vec3(.025,.006,.012)+vec3(.102,.008,.013)*attr.r+grain*.012;
        c+=vec3(.57,.048,.042)*key*(attr.r+.24)*(.31+heat);
        c+=vec3(.45,.038,.025)*(edge+.37*seam)*(.18+heat+key*.44);
        c+=vec3(1.,.135,.07)*heat*(.30+.44*key+.27*surge)*flicker;
        c+=vec3(.65,.055,.043)*heat*(1.-smoothstep(0.,2.,point.z));
        if(attr.g>.5) c=vec3(1.,.91,.82)*(1.-smoothstep(2.6,5.,r))+vec3(.81,.31,.17)*heat;
        gl_FragColor=vec4(c,smoothstep(.01,.55,arrival));
      }`
  })
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),mat,blocks.length)
  blocks.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,faces[i])})
  mesh.frustumCulled=false
  root.add(mesh)
  const shards=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xff7960}),112)
  shards.frustumCulled=false
  root.add(shards)
  const pieces=Array.from({length:shards.count},()=>({a:rnd()*6.283,s:.01+rnd()**3*.095,o:rnd()}))
  return (t:number,amount:number,surge:number)=>{
    root.visible=amount>0
    if(!root.visible)return
    root.position.z=-15.4-42*(1-amount)**2
    root.scale.setScalar(Math.min(1,Math.max(.62,innerWidth/innerHeight*1.42)))
    uniforms.time.value=t;uniforms.arrival.value=amount;uniforms.surge.value=surge
    pieces.forEach(({a,s,o},i)=>{
      const phase=(o+t*.107)%1
      const r=2.3+phase*3.2+surge*o
      part.position.set(Math.cos(a)*r,Math.sin(a)*r+phase,phase*9+surge*2)
      part.scale.setScalar(s*Math.sin(phase*Math.PI))
      part.rotation.set(t+a,a*5,t*1.5)
      part.updateMatrix()
      shards.setMatrixAt(i,part.matrix)
    })
    shards.instanceMatrix.needsUpdate=true
  }
}
