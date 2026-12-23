import * as T from 'three'

// An east-facing set built in local coordinates, with the landing pad at z=-8.
// The entire basalt shelf, its ruins, and the distant stacks share a draw call.
export function makeIsland(scene:T.Scene){
  const set=new T.Group()
  set.rotation.y=-Math.PI/2
  scene.add(set)
  let seed=181
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const matrices:T.Matrix4[]=[],colors:T.Color[]=[]
  const temp=new T.Object3D()
  function block(x:number,y:number,z:number,w:number,h:number,d:number,
                 yaw=0,tilt=0,fire=0,layer=0){
    temp.position.set(x,y,z)
    temp.rotation.set(0,yaw,tilt)
    temp.scale.set(w,h,d)
    temp.updateMatrix()
    matrices.push(temp.matrix.clone())
    colors.push(new T.Color(.48+rand()*.6,fire,layer))
  }
  function shelf(cx:number,cy:number,cz:number,r:number,layer:number){
    const unit=r/(layer?4:8)
    const limit=layer?4:8
    for(let i=-limit;i<=limit;i++)for(let j=-limit;j<=limit;j++){
      const u=i/limit,v=j/limit
      const radius=Math.hypot(u,v)
      if(radius>1+rand()*.14)continue
      const x=cx+unit*(i*.96-j*.28),z=cz+unit*(i*.28+j*.96)
      const top=cy+(layer?rand()*.17:radius<.61?0:(rand()-.75)*.14)*r
      const depth=(.18+rand()*.45+(1-radius)*.67)*r
      block(x,top-depth*.5,z,unit*.988,depth,unit*.988,-.284,0,0,layer)
      if(radius>.63&&rand()<.52){
        const height=unit*(.2+rand()*.8)
        block(x,top+height*.5,z,unit*.53,height,unit*.53,-.284,0,0,layer)
      }
    }
    if(layer){
      for(let j=0;j<6;j++){
        const high=(.38+rand()*1.8)*r
        const x=cx+(rand()-.5)*r*1.3
        block(x,cy+high*.43,cz,r*.19,high,r*.21,.4,rand()*.12,0,layer)
        block(x,cy+high,cz,r*.13,r*.12,r*.13,.4,0,.7,layer)
      }
    }
  }
  shelf(0,-2,-8,5.35,0)
  for(const [i,[x,y,z,r]] of [
    [-9,-.3,-18,2.2],[9,1.9,-23,2.8],[-5,3.4,-22,1.35],[4,-.1,-16,1.12],
    [15,-2,-17,2.9],[-18,1.7,-26,3.1],[1.8,6.7,-27,1.4],[-3,-.6,-14,.85]
  ].entries())shelf(x,y,z,r,i+1)

  // Split monoliths flank the open pad. Narrow emissive seams catch the eye.
  for(const [x,z,h,w,tilt] of [[-4.25,-8.3,5.7,.62,-.13],[-3.67,-9.15,3.5,.39,-.1],
    [4.55,-8.8,4.1,.74,.19],[3.95,-10.2,2.3,.42,.16],[2.9,-11.16,1.92,.27,.06]]){
    const y=-2+h*.5
    block(x,y,z,w,h,w,.42,tilt)
    block(x,y,z+w*.54,.038,h*.91,.038,.42,tilt,1)
    block(x-Math.sin(tilt)*h*.55,y+h*.57,z,w*.91,h*.09,w*.91,.42,tilt)
  }
  for(let i=0;i<285;i++){
    const x=(rand()-.5)*52,y=(rand()-.36)*18,z=-5-rand()*35
    if(Math.abs(x)<3&&Math.abs(y)<3)continue
    const size=.04+rand()**4*.62
    block(x,y,z,size,size,size,rand()*2,rand()*3,rand()<.08?1:0,10+rand()*10)
  }
  for(let i=0;i<250;i++){
    const s=.008+rand()*.023
    block((rand()-.5)*17,rand()*8-2,-3-rand()*13,s,s*1.8,s,0,0,1,21+rand()*8)
  }

  const uniforms={time:{value:0},reveal:{value:0}}
  const material=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec3 p,n,local,info;
      varying float depth;
      uniform float time;
      void main(){
        info=instanceColor;
        vec4 v=instanceMatrix*vec4(position,1.);
        if(info.b>0.){
          v.y+=sin(info.b*4.+time*(.37+.014*info.b))*(info.b>20.?.76:.24);
          v.x+=cos(time*.4+info.b*6.)*.14;
        }
        p=v.xyz;
        local=position;
        n=normalize(mat3(instanceMatrix)*normal);
        vec4 eye=modelViewMatrix*v;
        depth=-eye.z;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec3 p,n,local,info;
      varying float depth;
      uniform float time,reveal;
      float line(float d,float w){return 1.-smoothstep(w,w+max(.002,fwidth(d)),abs(d));}
      void main(){
        vec3 v=abs(local);
        float edge=.5-max(min(v.x,v.y),min(max(v.x,v.y),v.z));
        float key=max(0.,dot(n,normalize(vec3(-.8,.5,-1.))));
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        vec3 col=vec3(.033,.011,.023)+key*info.r*vec3(.31,.043,.062);
        col+=vec3(.64,.055,.062)*line(edge,.002)*(.23+key*.45)*info.r;
        col+=vec3(.15,.007,.014)*exp(-edge*23.);
        if(info.b<.5&&n.y>.9&&abs(p.y+2.)<.004){
          vec2 uv=p.xz+vec2(0.,8.);
          float d=length(uv);
          float a=atan(uv.y,uv.x);
          float rune=abs(fract(a*7.6394)-.5);
          float ring=line(d-2.45,.015)+line(d-2.22,.006)+line(d-1.32,.01);
          ring+=line(rune,.07)*step(2.26,d)*step(d,2.4);
          ring+=line(abs(uv.x)+abs(uv.y)-1.86,.012);
          col*=.45+.55*smoothstep(.6,2.6,d);
          col+=vec3(1.,.12,.12)*(ring+.48*exp(-abs(d-2.45)*8.)+.24*exp(-abs(d-1.32)*10.))*(.86+.14*sin(time*2.+a*3.));
        }
        if(info.g>0.)col=vec3(1.,.096,.1)*info.g;
        float haze=smoothstep(9.,40.,depth);
        col=mix(col,vec3(.46,.044,.085),haze*.77);
        col+=grain*.023;
        gl_FragColor=vec4(col,reveal);
      }`,
    transparent:true
  })
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),material,matrices.length)
  matrices.forEach((matrix,i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,colors[i])})
  mesh.frustumCulled=false
  set.add(mesh)
  return (time:number,east:number)=>{
    set.visible=east>.28
    uniforms.time.value=time
    uniforms.reveal.value=T.MathUtils.smoothstep(east,.28,.72)
  }
}
