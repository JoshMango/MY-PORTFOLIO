import * as T from 'three'

const lens=1.65
type Volume=[x:number,y:number,rx:number,ry:number,height:number]
// Pose landmarks in the same normalized coordinates as the ink sheets.
// The last value puts the nearer fingers in front of the mask and chest.
const poses:Volume[][]=[
  [[.56,.25,.223,.218,.20],[.61,.295,.11,.126,.067],[.392,.316,.076,.176,.058]],
  [[.535,.255,.215,.215,.19],[.565,.30,.123,.122,.063],[.338,.378,.095,.168,.226],[.29,.554,.098,.19,.175]],
  [[.56,.251,.244,.201,.176],[.665,.246,.11,.14,.097],[.45,.323,.073,.179,.075]],
  [[.5,.258,.208,.211,.2],[.496,.317,.11,.126,.055],[.509,.526,.082,.188,.179],[.488,.659,.107,.115,.14]],
  [[.518,.235,.232,.21,.185],[.61,.226,.111,.135,.086],[.729,.468,.118,.174,.219],[.667,.614,.115,.158,.148]]
]
const body:Volume[]=[
  [.544,.679,.315,.31,.144], [.54,.437,.115,.197,.083],
  [.293,.578,.163,.136,.068], [.81,.566,.15,.146,.081]
]

function sculpt(pose:number){
  const mesh=new T.PlaneGeometry(1,1,96,96)
  const {position,uv}=mesh.attributes
  const forms=body.concat(poses[pose])
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=1-uv.getY(i)
    let z=-.087
    for(const [x,y,rx,ry,height] of forms){
      const r=((u-x)/rx)**2+((v-y)/ry)**2
      z+=height*Math.exp(-r*1.38)
    }
    // Project back along each camera ray. At rest every contour coincides
    // with its pixel in the 2D particle canvas, including during handoff.
    const k=1-z/lens
    position.setXYZ(i,(u-.5)*k,(.5-v)*k,z)
  }
  mesh.computeVertexNormals()
  return mesh
}

function relief(source:HTMLCanvasElement){
  const view=document.createElement('canvas')
  const gl=view.getContext('webgl2',{alpha:true,antialias:false})
  if(!gl)return
  view.className='relief'
  view.hidden=true
  view.setAttribute('aria-hidden','true')
  source.after(view)
  const renderer=new T.WebGLRenderer({canvas:view,context:gl,alpha:true})
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(2*Math.atan(.5/lens)*180/Math.PI,1,.1,4)
  camera.position.z=lens
  const ink=new T.CanvasTexture(source)
  ink.generateMipmaps=false
  ink.minFilter=T.LinearFilter
  const surfaces=poses.map((_,i)=>sculpt(i))
  const uniforms={ink:{value:ink},strength:{value:0},time:{value:0}}
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:true,
    vertexShader:`
      varying vec2 coord;
      varying vec3 surfaceNormal;
      void main(){
        coord=uv;
        surfaceNormal=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D ink;
      uniform float strength,time;
      varying vec2 coord;
      varying vec3 surfaceNormal;
      void main(){
        vec4 pigment=texture2D(ink,coord);
        if(pigment.a<.012)discard;
        vec3 n=normalize(surfaceNormal);
        vec3 key=normalize(vec3(.84*sin(time*.73),.64,.65));
        float pearl=pow(max(dot(key,n),0.),7.);
        float rim=pow(1.-max(n.z,0.),1.35);
        vec3 base=pigment.rgb*(.81+.18*max(dot(n,key),0.));
        vec3 accent=vec3(.28,.34,.39)*pearl+vec3(1.15,.09,.08)*rim;
        // Leave room in the silver highlights so individual strands survive.
        vec3 lit=base+accent*base*(1.-base);
        gl_FragColor=vec4(mix(pigment.rgb,lit,strength),pigment.a);
      }`
  })
  const figure=new T.Mesh(surfaces[0],material)
  scene.add(figure)

  // Flecks drift on both sides of the silhouette. Ink writes depth so
  // embers behind the figure disappear as they pass behind a shoulder.
  const dust=new T.BufferGeometry()
  const seeds=new Float32Array(72*3)
  for(let i=0;i<seeds.length;i++)seeds[i]=(i*.61803398875+Math.sin(i*16.4)*.37+1)%1
  dust.setAttribute('position',new T.BufferAttribute(seeds,3))
  const sparks=new T.Points(dust,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time,strength;
      varying float glow;
      void main(){
        float life=fract(position.y+time*(.075+.084*position.x));
        float angle=position.z*6.283+time*.42;
        float radius=.19+.21*position.x;
        vec3 p=vec3(cos(angle)*radius,-.4+life*.80,sin(angle)*radius);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=(1.6+position.x*4.)/-eye.z;
        glow=sin(life*3.14159)*strength*(.62+.32*sin(angle*17.+time*3.));
      }`,
    fragmentShader:`
      varying float glow;
      void main(){gl_FragColor=vec4(1.,.12,.15,glow);}`
  }))
  sparks.renderOrder=1
  sparks.frustumCulled=false
  scene.add(sparks)
  return (t:number,strength:number,pose:number,turn:number,nod:number,dirty:boolean,transform:string)=>{
    if(!strength||gl.isContextLost()){
      view.hidden=true
      source.style.visibility=''
      return
    }
    if(view.width!==source.width)renderer.setSize(source.width,source.height,false)
    if(dirty||view.hidden)ink.needsUpdate=true
    figure.geometry=surfaces[pose]
    figure.rotation.set(nod,turn,0,'YXZ')
    sparks.rotation.copy(figure.rotation)
    uniforms.time.value=t
    uniforms.strength.value=strength
    renderer.render(scene,camera)
    view.style.transform=transform
    view.hidden=false
    source.style.visibility='hidden'
  }
}

export function levitate(canvas:HTMLCanvasElement){
  const render=relief(canvas)
  const smooth=(x:number)=>T.MathUtils.smoothstep(x,0,1)
  return (t:number,pose:number,breakup:number,mx:number,my:number,dirty:boolean)=>{
    const weight=smooth(t/1.05)*smooth(1-breakup/.57)
    const phone=innerWidth<=720&&innerHeight>=innerWidth
    const lift=2.86*Math.sin(1.28*t)+.54*Math.sin(2.01*t)
    const x=weight*(1.21*Math.sin(.86*t)+mx*1.55)
    const y=weight*((phone?1.85:1.15)+lift-my*1.3)
    const z=1+weight*(.023*Math.sin(.97*t)-.024)
    const roll=weight*1.48*Math.sin(.83*t)
    const turn=weight*(.087*Math.sin(.79*t)+mx*.24)
    const nod=weight*(.042*Math.sin(1.28*t-.76)-my*.135)
    const transform=`translate(${x}%,${y}%) rotate(${roll}deg) scale(${z})`
    // The signature stays on its own stationary layer, over the moving ink.
    if(render){
      render(t,weight,pose,turn,nod,dirty,transform)
    }else{
      canvas.style.transform=transform+` perspective(1100px) rotateY(${turn}rad) rotateX(${nod}rad)`
    }
  }
}
