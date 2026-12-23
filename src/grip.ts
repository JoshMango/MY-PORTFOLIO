import * as T from 'three'

// Coordinates are in cube widths. The hand reaches from negative Z. Each
// finger runs from its metacarpal to the tip through three bending joints.
type Joint=[number,number,number,number]
const fingers:Joint[][]=[
  [[-.42,-.45,-.95,.31],[-.74,-.36,-.61,.25],[-.88,-.21,-.12,.186],[-.85,-.13,.36,.163],[-.77,-.08,.55,.14],[-.64,-.04,.65,.103],[-.526,.026,.63,.009]],
  [[-.36,.2,-.97,.22],[-.52,.7,-.7,.16],[-.54,.92,-.21,.15],[-.49,.9,.24,.143],[-.40,.73,.49,.127],[-.334,.49,.61,.105],[-.30,.34,.59,.012]],
  [[-.05,.26,-.92,.205],[-.07,.83,-.79,.174],[.01,1.01,-.21,.16],[.041,.96,.29,.15],[.062,.73,.548,.13],[.054,.51,.64,.103],[.04,.37,.613,.008]],
  [[.22,.22,-.93,.185],[.41,.72,-.65,.15],[.54,.86,-.18,.142],[.57,.82,.26,.135],[.53,.65,.51,.111],[.46,.47,.618,.092],[.40,.345,.61,.009]],
  [[.46,.08,-.89,.17],[.70,.36,-.59,.143],[.855,.46,-.19,.122],[.862,.43,.19,.116],[.79,.32,.43,.103],[.67,.24,.55,.076],[.564,.164,.546,.009]]
]
const forearm:Joint[]=[[-2.25,-4.6,-3.2,.81],[-1.37,-2.16,-1.9,.57],[-.78,-1.04,-1.32,.42],[-.47,-.61,-1.08,.53],[-.21,-.27,-.96,.76],[.016,.12,-.94,.79],[.012,.33,-.89,.65],[.01,.49,-.89,.12]]

function tendon(points:Joint[],index:number,material:T.ShaderMaterial){
  const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)))
  const segments=48,sides=14
  const geo=new T.TubeGeometry(curve,segments,1,sides,false)
  const mesh=new T.Mesh(geo,material)
  mesh.frustumCulled=false
  const {position,normal}=geo.attributes
  const v=new T.Vector3()
  const move=(open:number)=>{
    points.forEach(([x,y,z],i)=>{
      if(index<0)return
      const tip=(i/6)**2*open
      const lift=index===0?.48:index===4?.76:1.05
      curve.points[i].set(x+tip*[-.96,-.56,.04,.52,.83][index],y+tip*lift,z-tip*.69)
    })
    curve.updateArcLengths()
    const frames=curve.computeFrenetFrames(segments,false)
    for(let i=0;i<=segments;i++){
      const center=curve.getPointAt(i/segments)
      const u=curve.getUtoTmapping(i/segments,0)*(points.length-1)
      const j=Math.min(points.length-2,Math.floor(u))
      const r=T.MathUtils.lerp(points[j][3],points[j+1][3],u-j)
      for(let k=0;k<=sides;k++){
        const a=2*Math.PI*k/sides,offset=i*(sides+1)+k
        v.copy(frames.normals[i]).multiplyScalar(-Math.cos(a)).addScaledVector(frames.binormals[i],Math.sin(a))
        const breadth=index<0?.82:1
        normal.setXYZ(offset,v.x,v.y,v.z/breadth)
        position.setXYZ(offset,center.x+v.x*r,center.y+v.y*r,center.z+v.z*r*breadth)
      }
    }
    position.needsUpdate=normal.needsUpdate=true
  }
  move(0)
  return {mesh,move}
}

export type Pose={x:number,y:number,scale:number,rx:number,ry:number,rz:number}
// Use the same joint positions for a silhouette when WebGL2 is disabled.
function flatGrip(canvas:HTMLCanvasElement){
  canvas.width=canvas.height=960
  const ctx=canvas.getContext('2d')!
  return (pose:Pose,progress:number,_t:number,dragging:boolean)=>{
    const reach=T.MathUtils.smoothstep(progress,.29,.86)
    canvas.hidden=!reach
    if(!reach)return
    ctx.clearRect(0,0,960,960)
    ctx.save()
    const s=240*pose.scale
    ctx.translate(480+pose.x*2.4,480+pose.y*2.4)
    ctx.rotate(pose.rz*Math.PI/180)
    ctx.scale(s,-s)
    ctx.globalAlpha=reach
    const edge=ctx.createLinearGradient(0,.3,0,1.1)
    edge.addColorStop(0,'#c31829');edge.addColorStop(.45,'#250008');edge.addColorStop(1,'#a00617')
    ctx.lineWidth=.013
    ctx.strokeStyle='#ff3037'
    ctx.fillStyle='#300309'
    ctx.beginPath()
    ctx.moveTo(-1.97,-2);ctx.lineTo(-.94,-.38);ctx.lineTo(-.74,-.04)
    ctx.lineTo(-.52,-.33);ctx.lineTo(-.17,-.68);ctx.lineTo(-1.06,-2)
    ctx.fill();ctx.stroke()
    for(const [i,points] of fingers.entries()){
      ctx.save()
      const open=(1-reach)*.45+(dragging?.12:0)
      ctx.translate(i===0?-open:i===4?open:0,i>0?open:0)
      ctx.fillStyle=i===0?'#72050c':edge
      ctx.beginPath()
      for(const side of [-1,1])for(let j=2;j<=6;j++){
        const [x,y,,r]=points[side===1?8-j:j]
        ctx.lineTo(x+(i===0?0:r*side),y+(i===0?r*side:0))
      }
      ctx.closePath();ctx.fill();ctx.stroke()
      ctx.restore()
    }
    ctx.restore()
  }
}
export function makeGrip(gate:HTMLElement){
  const canvas=document.createElement('canvas')
  canvas.setAttribute('aria-hidden','true')
  canvas.className='grip'
  gate.append(canvas)
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true})
  if(!gl)return flatGrip(canvas)
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true})
  const scene=new T.Scene(),group=new T.Group(),hand=new T.Group()
  const camera=new T.PerspectiveCamera(2*Math.atan(2/4.6)*180/Math.PI,1,.1,20)
  camera.position.z=4.6
  scene.add(group)
  group.add(hand)
  // An invisible copy of the CSS cube writes only depth. Fingers behind it
  // disappear, but a tip curled around a front edge remains visible.
  const mask=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({colorWrite:false}))
  mask.renderOrder=-10
  group.add(mask)
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{clock:{value:0}},
    vertexShader:`
      varying vec3 n,v,point;
      varying vec2 st;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;
        v=-eye.xyz;
        point=position;st=uv;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec3 n,v,point;
      varying vec2 st;
      uniform float clock;
      void main(){
        vec3 N=normalize(n),V=normalize(v);
        float light=max(0.,dot(N,normalize(vec3(-.46,.9,.16))));
        float rim=pow(1.-abs(dot(N,V)),2.5);
        float shine=pow(max(0.,dot(N,normalize(V+vec3(-.65,.92,-.45)))),16.);
        float bevel=pow(.5+.5*cos(st.y*37.7),4.);
        float groove=abs(fract(3.7*st.x+point.x*.15+.12*sin(9.*point.y))-.5);
        float seam=exp(-groove*72.)+.16*exp(-groove*12.);
        vec3 c=vec3(.075,.007,.022)+vec3(.37,.013,.019)*light*(.47+.53*bevel);
        c+=vec3(.39,.058,.045)*shine+vec3(1.,.092,.055)*(rim*.86+seam*.67);
        c+=.04*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        c+=vec3(.14,.005,.012)*pow(.5+.5*sin(13.*point.z+clock),4.);
        if(st.x>.91&&point.z>.1)c+=vec3(.32,.024,.01)*smoothstep(.91,1.,st.x);
        gl_FragColor=vec4(c,1.);
      }`
  })
  hand.add(tendon(forearm,-1,material).mesh)
  const digits=fingers.map((points,i)=>tendon(points,i,material))
  digits.forEach(d=>hand.add(d.mesh))
  let last=-1,spread=0
  return (pose:Pose,progress:number,t:number,dragging:boolean)=>{
    const reach=T.MathUtils.smoothstep(progress,.29,.78)
    if(!reach){canvas.hidden=true;return}
    canvas.hidden=false
    const resolution=Math.min(1536,Math.ceil(gate.clientWidth*4*devicePixelRatio))
    if(canvas.width!==resolution)renderer.setSize(resolution,resolution,false)
    const rad=Math.PI/180
    group.position.set(pose.x/100,-pose.y/100,0)
    group.scale.setScalar(pose.scale)
    group.rotation.z=-pose.rz*rad
    mask.rotation.set(-pose.rx*rad,-pose.ry*rad,0,'XYZ')
    hand.position.z=-2.6*(1-reach)
    hand.rotation.set(.06+.19*(1-reach),.065,.09*(1-reach))
    hand.scale.setScalar(.62+.38*reach)
    spread+=((dragging?1:0)-spread)*.19
    const open=1-T.MathUtils.smoothstep(progress,.73,.986)+spread*.41
    if(Math.abs(open-last)>.001){
      digits.forEach((d,i)=>d.move(Math.min(1,open*(1+i*.06))))
      last=open
    }
    material.uniforms.clock.value=t*1.4
    canvas.style.opacity=String(reach)
    renderer.render(scene,camera)
  }
}
