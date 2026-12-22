import * as THREE from 'three';

type Terrain = (x:number,z:number)=>number;
type Random = ()=>number;

// The same light field runs across the sky, distant ridges, trees and path.
export const air = /* glsl */ `
  const vec3 sunDir = vec3(.105,.156,-.982);
  vec3 mist(vec3 ray) {
    float a = length(ray-sunDir);
    vec3 base = mix(vec3(.29,.50,.49),vec3(.045,.15,.18),smoothstep(.04,.65,ray.y));
    return base + vec3(.79,.34,.075)*exp(-a*3.9);
  }
  vec3 aerial(vec3 rgb,vec3 world) {
    vec3 r = world-cameraPosition;
    float d = length(r);
    vec3 v = normalize(r);
    float low = exp(-max(world.y,0.)*.14);
    float depth = 1.-exp(-d*(.016+.015*low));
    float glow = exp(-length(v-sunDir)*5.);
    float streak = .5+.5*sin(27.*v.x-14.*v.y+cameraPosition.x*.23);
    return mix(rgb,mist(v),depth)+vec3(1.,.58,.22)*glow*streak*.18*depth;
  }
`;

function plantMesh(rand:Random, grass:boolean, distant=false) {
  const pos:number[]=[], colors:number[]=[];
  type Point=[number,number,number];
  function tri(a:Point,b:Point,c:Point,shade:number,tip:number){
    pos.push(...a,...b,...c);
    colors.push(shade,shade,shade,shade,shade,shade,tip,tip,tip);
  }
  const radial=(r:number,a:number,y:number):Point=>[r*Math.cos(a),y,r*Math.sin(a)];
  if(grass){
    for(let i=0;i<13;i++){
      const a=i*2.4, r=.1+rand()*.45;
      tri(radial(r,a-.11,0),radial(r,a+.11,0),radial(r+.45,a,.24+rand()*.76),.23,1.3);
    }
  } else {
    // Whorls of uneven boughs, built once and instanced across the valley.
    for(let layer=0;layer<10;layer+=distant?2:1){
      const h=.24+layer*.077;
      const n=distant?6:layer<6?10:7;
      for(let j=0;j<n;j++){
        const a=j*6.283/n+layer*2.4+rand()*.18;
        const radius=Math.pow(1.05-h,.82)*(.74+rand()*.42);
        const y=h+rand()*.047;
        const base=radial(0,0,Math.min(1,y+(distant ? .24:.14)));
        const shade=.3+.32*rand()+.32*h;
        for(let k=0;k<(distant?2:4);k++){
          const step=distant ? .57:.24;
          const angle=a+(k-(distant?1:2))*step;
          const end=(l:number)=>radial(radius*(l%2?.99:.72),angle+l*step,y-(l%2?.092:.046)*radius);
          tri(end(0),end(1),base,shade*.62,shade);
        }
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  return geo;
}

export function woodland(scene:THREE.Scene, small:boolean, rand:Random, path:(z:number)=>number, height:Terrain, clearing:number) {
  const material=(kind:'bark'|'plant'|'ground')=>new THREE.ShaderMaterial({
    side:THREE.DoubleSide,
    vertexColors:kind==='plant',
    vertexShader:`
      varying vec3 world;
      varying vec3 tint;
      varying vec2 local;
      void main(){
        vec4 point=vec4(position,1.);
        tint=vec3(1.);
        local=uv;
        #ifdef USE_INSTANCING
          point=instanceMatrix*point;
          tint=instanceColor;
        #endif
        #ifdef USE_COLOR
          tint*=color;
        #endif
        world=(modelMatrix*point).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec3 world;
      varying vec3 tint;
      varying vec2 local;
      ${air}
      float hash(vec2 p){
        vec3 a=fract(vec3(p.xyx)*.1031);
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec2 p=world.xz;
        vec3 rgb=tint;
        ${kind==='ground'?`
          float center=6.*sin(p.y*.035)+4.*sin(p.y*.011);
          float detail=noise(p*2.3)*.65+noise(p*10.)*.35;
          float d=abs(p.x-center+.31*sin(.63*p.y)+.11*sin(p.y*1.7));
          float edge=d+detail*.58+.45*noise(p*.7);
          float lane=1.-smoothstep(1.12,2.1,edge);
          float clear=1.-smoothstep(4.,12.,length(vec2(p.x-center,p.y+${-clearing}.)));
          vec3 moss=mix(vec3(.042,.095,.073),vec3(.22,.29,.145),noise(p*.88)*detail*1.9);
          rgb=mix(moss,vec3(.52,.38,.225)*(.58+detail*.78),max(lane,clear*.45));
          rgb*=.86+.25*noise(p*26.);
        `:kind==='bark'?`
          float bark=noise(local*vec2(38.,6.))*.65+noise(local*vec2(115.,19.))*.35;
          rgb*=.52+bark*.8;
          rgb+=vec3(.16,.18,.06)*(1.-smoothstep(.01,.17,local.y))*bark;
        `:`
          rgb*=.75+.46*hash(floor(world.xz*4.));
        `}
        vec2 beam=vec2(p.x-world.y*.68,p.y*.53+world.y*.31);
        float light=smoothstep(.35,.76,noise(beam*.42)+.22*noise(beam*1.8));
        rgb*=vec3(.44,.55,.57)+vec3(.95,.65,.29)*light;
        gl_FragColor=vec4(aerial(rgb,world),1.);
      }`,
  });
  const ground=new THREE.PlaneGeometry(230,280,112,150);
  ground.rotateX(-Math.PI/2);ground.translate(0,0,-60);
  const pos=ground.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setY(i,height(pos.getX(i),pos.getZ(i)));
  scene.add(new THREE.Mesh(ground,material('ground')));

  const count=small?490:810;
  let seed=29;
  const shapeRandom=()=>(seed=seed*16807%2147483647)/2147483647;
  const trunk=new THREE.CylinderGeometry(.42,1,1,8);
  trunk.translate(0,.5,0);
  const bark=new THREE.InstancedMesh(trunk,material('bark'),count);
  const foliage=material('plant');
  const tops=new THREE.InstancedMesh(plantMesh(rand,false),foliage,count);
  const farTops=new THREE.InstancedMesh(plantMesh(shapeRandom,false,true),foliage,count);
  tops.count=farTops.count=0;
  const matrix=new THREE.Object3D();
  function place(mesh:THREE.InstancedMesh,i:number,x:number,y:number,z:number,w:number,h:number,angle:number,color:THREE.Color){
    matrix.position.set(x,y,z);
    matrix.scale.set(w,h,w);
    matrix.rotation.y=angle;
    matrix.updateMatrix();
    mesh.setMatrixAt(i,matrix.matrix);
    mesh.setColorAt(i,color);
  }
  for(let i=0;i<count;i++){
    const z=68-rand()*260;
    const distance=4.2+Math.pow(rand(),1.42)*64;
    const x=path(z)+(rand()<.5?-1:1)*distance;
    if(Math.hypot(x-path(clearing),z-clearing)<16){i--;continue}
    const h=7+rand()*13, r=Math.min(distance-1.6,h*(.15+.09*rand()));
    const y=height(x,z)-.45;
    place(bark,i,x,y,z,h*(.011+rand()*.011),h*.93,rand()*6,new THREE.Color('#46352b'));
    const crown=distance>18?farTops:tops;
    place(crown,crown.count++,x,y,z,r,h,rand()*6,new THREE.Color().setHSL(.34+rand()*.1,.33+rand()*.31,.11+rand()*.16));
  }
  scene.add(bark,tops,farTops);
  const tufts=new THREE.InstancedMesh(plantMesh(rand,true),foliage,small?2000:4100);
  for(let i=0;i<tufts.count;i++){
    const z=53-rand()*193;
    const x=path(z)+(rand()<.5?-1:1)*(1.42+rand()**2*8);
    const size=.1+rand()**2*.65;
    place(tufts,i,x,height(x,z)-.04,z,size*.68,size,rand()*6,new THREE.Color().setHSL(.17+.16*rand(),.46,.24+rand()*.23));
  }
  scene.add(tufts);
}
