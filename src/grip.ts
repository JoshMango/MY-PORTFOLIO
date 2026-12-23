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
// The wrist doubles back into the aperture, in perspective, behind the palm.
const forearm:Joint[]=[[0,-.12,-8,.26],[-.63,-1.05,-5.2,.69],[-1.04,-1.46,-2.65,.49],[-.72,-.95,-1.64,.405],[-.48,-.57,-1.25,.48],[-.24,-.25,-1.02,.68],[.02,.1,-.95,.76],[.01,.32,-.91,.63],[.01,.46,-.9,.1]]
// Open pose in the palm's local frame. The tips lead the reach and the
// proximal joints begin the closing motion before the distal joints.
const reachPose=[
  [[-.75,-.39,-.67],[-1,-.25,-.41],[-1.22,-.12,-.08],[-1.32,.07,.15],[-1.3,.19,.37],[-1.23,.27,.49]],
  [[-.51,.56,-.68],[-.68,.87,-.42],[-.77,1.14,-.19],[-.81,1.27,.06],[-.8,1.34,.27],[-.75,1.32,.43]],
  [[-.13,.66,-.64],[-.19,1.01,-.45],[-.2,1.29,-.21],[-.18,1.46,.04],[-.15,1.51,.26],[-.11,1.5,.41]],
  [[.32,.63,-.69],[.48,.92,-.46],[.59,1.14,-.2],[.65,1.24,.07],[.67,1.26,.25],[.63,1.23,.41]],
  [[.63,.34,-.64],[.91,.54,-.49],[1.09,.7,-.32],[1.19,.75,-.11],[1.23,.76,.06],[1.2,.73,.19]]
]
const smooth=T.MathUtils.smoothstep

function tendon(points:Joint[],index:number,material:T.ShaderMaterial){
  const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)))
  const segments=60,sides=12
  const geo=new T.TubeGeometry(curve,segments,1,sides,false)
  const mesh=new T.Mesh(geo,material)
  mesh.frustumCulled=false
  const {position,normal,uv}=geo.attributes
  const v=new T.Vector3()
  const move=(open:number)=>{
    points.forEach(([x,y,z],i)=>{
      if(index<0||!i)return
      const f=smooth(open,0,.73+i*.045)
      const [a,b,c]=reachPose[index][i-1]
      curve.points[i].set(x+f*(a-x),y+f*(b-y),z+f*(c-z))
    })
    curve.updateArcLengths()
    const frames=curve.computeFrenetFrames(segments,false)
    for(let i=0;i<=segments;i++){
      const center=curve.getPointAt(i/segments)
      const u=curve.getUtoTmapping(i/segments,0)*(points.length-1)
      const j=Math.min(points.length-2,Math.floor(u))
      const joint=index<0?u*.77:u*.91
      const bend=Math.abs(joint-Math.round(joint))
      const knuckle=index<0?1:1+.105*Math.exp(-bend*bend*42)-.063*Math.exp(-((bend-.24)**2)*130)
      const r=T.MathUtils.lerp(points[j][3],points[j+1][3],u-j)*knuckle
      for(let k=0;k<=sides;k++){
        const a=2*Math.PI*k/sides,offset=i*(sides+1)+k
        v.copy(frames.normals[i]).multiplyScalar(-Math.cos(a)).addScaledVector(frames.binormals[i],Math.sin(a))
        // Flatten the pads, widen the knuckles and chip the silhouette.
        const breadth=index<0?.66:.94
        const facet=(1+.035*Math.sin(4*a+j*2)+.024*Math.cos(3*a+u*4))/
          Math.pow(Math.cos(a)**4+Math.sin(a)**4,index<0?.056:.133)
        v.multiplyScalar(facet)
        uv.setXY(offset,joint,k/sides)
        normal.setXYZ(offset,v.x,v.y,v.z/breadth)
        position.setXYZ(offset,center.x+v.x*r,center.y+v.y*r,center.z+v.z*r*breadth)
      }
    }
    position.needsUpdate=normal.needsUpdate=uv.needsUpdate=true
  }
  move(0)
  return {mesh,move}
}

export type Pose={x:number,y:number,scale:number,rx:number,ry:number,rz:number}
// Use the same joint positions for a silhouette when WebGL2 is disabled.
function flatGrip(canvas:HTMLCanvasElement){
  canvas.width=canvas.height=960
  const ctx=canvas.getContext('2d')!
  return (pose:Pose,progress:number,_t:number,dragging:boolean,_size:number)=>{
    const reach=smooth(progress,.29,.67)
    canvas.hidden=!reach
    if(!reach)return
    ctx.clearRect(0,0,960,960)
    ctx.save()
    const s=240*pose.scale*(.25+.75*reach)
    ctx.translate(480+pose.x*2.4,480+pose.y*2.4)
    ctx.rotate((pose.rz-68*(1-smooth(progress,.48,.91)))*Math.PI/180)
    ctx.scale(s,-s)
    ctx.globalAlpha=reach
    const edge=ctx.createLinearGradient(0,.3,0,1.1)
    edge.addColorStop(0,'#c31829');edge.addColorStop(.45,'#250008');edge.addColorStop(1,'#a00617')
    ctx.lineWidth=.013
    ctx.strokeStyle='#ff3037'
    ctx.fillStyle='#300309'
    ctx.beginPath()
    ctx.moveTo(-1.12,-1.27);ctx.lineTo(-.94,-.38);ctx.lineTo(-.74,-.04)
    ctx.lineTo(-.52,-.33);ctx.lineTo(-.17,-.68);ctx.lineTo(-.8,-1.21)
    ctx.fill();ctx.stroke()
    ctx.save()
    ctx.globalAlpha*=1-smooth(progress,.57,.8)
    ctx.beginPath();ctx.ellipse(0,0,.73,.62,.23,0,Math.PI*2);ctx.fill();ctx.stroke()
    ctx.restore()
    for(const [i,points] of fingers.entries()){
      ctx.save()
      const open=1-smooth(progress,.78-i*.01,.95-i*.01)
      ctx.translate(dragging&&i===0?-.1:0,dragging&&i>0?.13:0)
      ctx.fillStyle=i===0?'#72050c':edge
      ctx.beginPath()
      for(const side of [-1,1])for(let j=2;j<=6;j++){
        const k=side===1?8-j:j
        const [x,y,,r]=points[k],[a,b]=reachPose[i][k-1]
        ctx.lineTo(x+open*(a-x)+(i===0?0:r*side),y+open*(b-y)+(i===0?r*side:0))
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
        vec3 flatN=normalize(cross(dFdx(-v),dFdy(-v)));
        vec3 N=normalize(mix(normalize(n),flatN,.73)),V=normalize(v);
        float facet=fract(sin(dot(floor(st*vec2(4.,12.)),vec2(17.,91.)))*437.31);
        float light=max(0.,dot(N,normalize(vec3(-.46,.84,.36))));
        float rim=pow(max(0.,1.-abs(dot(N,V))),2.3);
        float shine=pow(max(0.,dot(N,normalize(V+vec3(-.65,.92,-.45)))),15.);
        float joint=abs(fract(st.x+.045*sin(25.*st.y)+.07*abs(sin(st.y*12.57))-.73)-.5);
        float bevel=smoothstep(.012,.085,joint);
        float split=abs(fract(st.y*6.+.11*abs(sin(st.x*6.)))-.5);
        float edge=(.62*exp(-joint*78.)+.32*exp(-split*80.))*(.32+.68*facet);
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        vec3 c=vec3(.073,.011,.024)+vec3(.38,.039,.038)*light*(.44+.56*facet);
        c*=.31+.69*bevel;
        c+=vec3(.52,.119,.082)*shine+vec3(1.,.092,.035)*(rim*.87+edge);
        c+=.044*grain+vec3(.08,.006,.01)*pow(.5+.5*sin(13.*point.z+clock),4.);
        if(point.z>.1&&st.x>4.22){
          float nail=smoothstep(4.22,4.7,st.x);
          c+=vec3(.38,.029,.008)*nail*(.5+facet);
        }
        gl_FragColor=vec4(c,1.);
      }`
  })
  hand.add(tendon(forearm,-1,material).mesh)
  const digits=fingers.map((points,i)=>tendon(points,i,material))
  digits.forEach(d=>hand.add(d.mesh))
  let spread=0
  const last=digits.map(()=>-1)
  return (pose:Pose,progress:number,t:number,dragging:boolean,size:number)=>{
    const reach=smooth(progress,.295,.635)
    if(!reach){canvas.hidden=true;return}
    canvas.hidden=false
    const resolution=Math.min(1536,Math.ceil(gate.clientWidth*4*devicePixelRatio))
    if(canvas.width!==resolution)renderer.setSize(resolution,resolution,false)
    const rad=Math.PI/180
    group.position.set(pose.x/100,-pose.y/100,0)
    group.scale.setScalar(pose.scale)
    group.rotation.z=-pose.rz*rad
    mask.rotation.set(-pose.rx*rad,-pose.ry*rad,0,'XYZ')
    mask.visible=progress>.55
    mask.scale.setScalar(size)
    const turn=1-smooth(progress,.47,.87)
    const punch=Math.sin(Math.PI*smooth(progress,.43,.74))
    hand.rotation.set(.06-.32*turn+.19*punch,.065-.43*turn,
      (pose.rz*rad)*(1-smooth(progress,.76,.9))-.7*turn+.29*punch)
    hand.position.set(-.13*punch,-.06*punch,-4.7*(1-reach)+punch*.38)
    hand.scale.setScalar(.38+.43*reach+.19*smooth(progress,.74,.9))
    spread+=((dragging?1:0)-spread)*.19
    digits.forEach((d,i)=>{
      const delay=[.061,.032,.012,0,.024][i]
      const unfurl=smooth(progress,.26+delay,.52+delay)
      const lock=smooth(progress,.73+delay,.898+delay)
      const open=Math.min(1,(.33+.67*unfurl)*(1-lock)+spread*.51)
      if(Math.abs(last[i]-open)>.0005){
        d.move(open)
        last[i]=open
      }
    })
    material.uniforms.clock.value=t*1.4
    canvas.style.opacity=String(smooth(reach,0,.52))
    renderer.render(scene,camera)
  }
}
