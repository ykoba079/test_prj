(() => {
'use strict';
const TAU = 2 * Math.PI, PERIOD = 10, PAIRS = 50000;
const COUNT = PAIRS * 2, STRIDE = 12, BINS = 16384;
const LAG = .021; // angular lag in radians from the tip to the tail centre
const SHELLS=512, DELAY=LAG*PERIOD/TAU;
const START = Math.PI / 6;

// Every row stores x,y,z,sigma; longitudinal axis vector and opacity; r,g,b,1.
// The 3D covariance is sigma² I + axis * axis^T, in world metres.
class Flow {
  constructor(seeds) {
    if (seeds.length !== 4*PAIRS) throw Error('プラズマデータのサイズが合いません。');
    this.points = new Float32Array(COUNT*STRIDE);
    this.sorted = new Float32Array(COUNT*STRIDE);
    this.keys = new Int32Array(COUNT);
    this.offsets = new Int32Array(BINS);
    this.q = new Float32Array(COUNT*2);
    this.uv = new Float32Array(PAIRS*2);
    // One phase table for both the head and a time-delayed tail.
    this.shell=new Uint16Array(PAIRS);
    this.rotation=new Float64Array((SHELLS+1)*8);
    this.opacity=new Float32Array(COUNT);
    this.contrast=new Float32Array(PAIRS);
    this.profile=new Float64Array(SHELLS+1);
    for(let j=0;j<=SHELLS;j++){
      const r=j/SHELLS;
      this.profile[j]=1.7*Math.exp(-(((r-.38)/.126)**2))-1.65*Math.exp(-(((r-.66)/.117)**2));
    }
    this.total = COUNT;
    this.visible = 0;
    const colors = [[1,.105,.04],[1,.44,.02],[1,.86,.04],[.53,.95,.12],[.05,.72,1],[.12,.28,1]];
    for (let i=0;i<PAIRS;i++) {
      const k=i*4, phi=seeds[k], u=seeds[k+1], v=seeds[k+2];
      this.uv[2*i]=u;
      this.uv[2*i+1]=v;
      const rho=Math.min(1,Math.hypot(u,v)), r=rho*4.99999;
      this.shell[i]=Math.round(rho*SHELLS);
      // Attach broad luminous strands to the material coordinates, so they shear with the flow.
      const theta=Math.atan2(v,u);
      const strand=.5+.5*Math.cos(3*theta+2*phi+.7*Math.sin(5*phi)+1.4*rho);
      this.contrast[i]=.62+.91*strand**2+.12*Math.cos(5*theta-3*phi);
      const j=Math.floor(r), f=r-j;
      // Three local density/brightness accents travel with the flow.
      const pulse = Math.pow(.5+.5*Math.cos(3*phi+.7*Math.sin(phi)),12);
      const gain = seeds[k+3]*(.88+.65*pulse);
      for(let b=0;b<2;b++){
        const p=2*i+b, at=p*STRIDE;
        const a=phi-b*LAG;
        this.q[p*2]=Math.cos(a);
        this.q[p*2+1]=Math.sin(a);
        const d=this.points;
        d[at+3]=(b?.012:.017)*(1+.22*pulse);
        d[at+7]=Math.min(.98,(b?.38:.71)*gain*(1-.44*rho**4));
        this.opacity[p]=d[at+7];
        for(let c=0;c<3;c++){
          const col=colors[j][c]*(1-f)+colors[j+1][c]*f;
          d[at+8+c]=Math.min(1,col*(.95+.19*pulse)+(b?0:.07+.24*pulse));
        }
        d[at+11]=phi;
      }
    }
    this.shear=true;
  }
  get shear(){return this._shear}
  set shear(enabled){
    this._shear=!!enabled;
    for(let p=0;p<COUNT;p++){
      this.points[p*STRIDE+7]=Math.min(.98,this.opacity[p]*(enabled?this.contrast[p>>1]:1));
    }
  }
  // Closed-form angles, not per-frame integration. Each shell returns to its start
  // after 10 s. The derivative of the smooth step reverses one band briefly.
  angles(seconds) {
    const a=((seconds%PERIOD)+PERIOD)%PERIOD*TAU/PERIOD;
    const x=a-Math.PI;
    const burst=Math.tanh(3.5*Math.sin(x/2))/Math.tanh(3.5)-x/Math.PI+.22*(1-Math.cos(a));
    return {a,burst,s:Math.sin(a),w:Math.sin(2*a)};
  }
  poloidal(j,t){
    return this.shear?t.a+this.profile[j]*t.burst+.12*(.5-j/SHELLS)*t.w:t.a;
  }
  phase(r,seconds){return this.poloidal(Math.round(r*SHELLS),this.angles(seconds))}
  advance(seconds) {
    const rot=this.rotation;
    for(let b=0;b<2;b++){
      const t=this.angles(seconds-b*DELAY);
      for(let j=0;j<=SHELLS;j++){
        const r=j/SHELLS, k=j*8+b*4;
        // q already includes a constant -LAG for the tail.
        const phi=t.a+b*LAG-(this.shear?(.48-.90*r*r)*t.s:0);
        const theta=this.poloidal(j,t);
        rot[k]=Math.cos(phi); rot[k+1]=Math.sin(phi);
        rot[k+2]=Math.cos(theta); rot[k+3]=Math.sin(theta);
      }
    }
    const d=this.points, uv=this.uv, q=this.q;
    for(let i=0;i<PAIRS;i++) {
      const u=uv[2*i], v=uv[2*i+1];
      const head=2*i*STRIDE;
      for(let b=0;b<2;b++){
        const k=4*i+b*2, at=head+b*STRIDE;
        const offset=this.shell[i]*8+b*4;
        const ca=rot[offset], sa=rot[offset+1];
        const c=q[k]*ca-q[k+1]*sa, s=q[k]*sa+q[k+1]*ca;
        // cos(5 phi),sin(5 phi) via double angles, avoiding atan and wrapping.
        const c2=c*c-s*s, s2=2*s*c;
        const c4=c2*c2-s2*s2, s4=2*s2*c2;
        const c5=c4*c-s4*s, s5=c4*s+s4*c;
        // One turn in normalized cross section over a full circuit.
        const cp=rot[offset+2], sp=rot[offset+3];
        const U=.91*(u*cp-v*sp), V=.405*(v*cp+u*sp);
        const R=3.9+U*c5+V*s5;
        d[at]=R*c;
        d[at+1]=-U*s5+V*c5;
        d[at+2]=-R*s;
        if(b) {
          d[at+4]=.70*(d[head]-d[at]);
          d[at+5]=.70*(d[head+1]-d[at+1]);
          d[at+6]=.70*(d[head+2]-d[at+2]);
        }
      }
    }
  }
  order(m,half,cut=true) {
    // Right-handed Babylon camera, negative view Z is farther away.
    const d=this.points, keys=this.keys, bins=this.offsets, out=this.sorted;
    bins.fill(0);
    const tan=Math.tan(START);
    for(let i=0,j=0;i<COUNT;i++,j+=STRIDE) {
      const x=d[j], y=d[j+1], z=d[j+2];
      if((half*y<0) || (cut && x>0 && z<=0 && -z<x*tan)) {keys[i]=-1; continue;}
      const key=Math.max(0,Math.min(BINS-1,((-z*m[2]+y*m[6]+x*m[10]+6)*(BINS/12))|0));
      keys[i]=key;
      bins[key]++;
    }
    let n=0;
    for(let k=0;k<BINS;k++) {
      const size=bins[k];
      bins[k]=n;
      n+=size;
    }
    for(let i=0,j=0;i<COUNT;i++,j+=STRIDE){
      const key=keys[i];
      if(key<0)continue;
      const to=bins[key]++*STRIDE;
      for(let h=0;h<STRIDE;h++) out[to+h]=d[j+h];
    }
    this.visible=n;
    return n;
  }
}

// Project the full 3D covariance via the perspective Jacobian and factor
// the resulting 2x2 covariance to place a three-sigma quad in screen pixels.
const vertex = `
precision highp float;
attribute vec3 position;
attribute vec4 sampleOffset;
uniform vec2 split;
attribute vec4 centerSize;
attribute vec4 axisAlpha;
attribute vec4 pigment;
uniform mat4 view, projection;
uniform float fade;
uniform vec2 viewport;
varying vec2 coord;
varying vec4 tint;
void main() {
  // Animate the child centres in the local frame of each moving group.
  float angle=pigment.w+atan(centerSize.z,centerSize.x);
  vec2 cs=vec2(cos(angle),sin(angle));
  vec3 jitter=sampleOffset.xyz;
  jitter.xz=mat2(cs,vec2(-cs.y,cs.x))*jitter.xz;
  vec3 offset=centerSize.w*jitter+axisAlpha.xyz*sampleOffset.w;
  vec3 centre=centerSize.xyz+sqrt(max(0.,1.-split.x))*offset;
  vec3 p=(view*vec4(-centre.z,centre.y+4.5,centre.x,1.)).xyz;
  if(p.z >= -.025) { gl_Position=vec4(2.,2.,2.,1.); return; }
  vec4 clip=projection*vec4(p,1.);
  vec3 axis=mat3(view)*vec3(-axisAlpha.z,axisAlpha.y,axisAlpha.x);
  vec2 scale=.5*viewport*vec2(projection[0][0],projection[1][1])/max(.01,-p.z);
  vec3 jx=scale.x*vec3(1.,0.,p.x/max(.01,-p.z));
  vec3 jy=scale.y*vec3(0.,1.,p.y/max(.01,-p.z));
  float s2=centerSize.w*centerSize.w;
  vec2 t=vec2(dot(jx,axis),dot(jy,axis));
  float a=s2*dot(jx,jx)+t.x*t.x+.19;
  float b=s2*dot(jx,jy)+t.x*t.y;
  float c=s2*dot(jy,jy)+t.y*t.y+.19;
  // Preserve integrated opacity including the subpixel filter floor.
  float area=sqrt(max(.001,a*c-b*b));
  a=(a-.19)*split.x+.19;
  b*=split.x;
  c=(c-.19)*split.x+.19;
  float l=sqrt(a), m=b/l, n=sqrt(max(.001,c-m*m));
  coord=position.xy*3.;
  clip.xy+=vec2(l*coord.x,m*coord.x+n*coord.y)*2.*clip.w/viewport;
  gl_Position=clip;
  tint=vec4(pigment.rgb,fade*axisAlpha.w*split.y*area/(l*n));
}`;
const fragment = `
precision highp float;
varying vec2 coord;
varying vec4 tint;
void main() {
  float r2=dot(coord,coord);
  if (r2>9.) discard;
  gl_FragColor=vec4(tint.rgb,tint.a*exp(-.5*r2));
}`;

async function create(scene) {
  const B=window.BABYLON, engine=scene.getEngine();
  let flow;
  for(let attempt=0;attempt<3;attempt++){
    try {
      flow=new Flow(new Float32Array((await decodeAsset('seed')).buffer));
      break;
    } catch(e) {
      if(attempt===2) throw Error('プラズマの初期値を読み込めませんでした。 '+e.message);
    }
  }
  const mesh=new B.Mesh('plasma-v4',scene);
  // A single small indexed template per group. Opposite normal samples
  // keep the centroid fixed at every supported density.
  const corners=[], samples=[], indices=[];
  function normalPair(i,step,turn){
    const r=Math.sqrt(-2*Math.log((i*step)%1));
    return [r*Math.cos(i*turn),r*Math.sin(i*turn)];
  }
  for(let i=0;i<100;i++){
    const j=1+(i>>1), sign=i%2?-1:1, k=i*4;
    const delta=[...normalPair(j,.618033989,2.39996),...normalPair(j,.414213562,3.88322+1.1)];
    corners.push(-1,-1,0, 1,-1,0, 1,1,0, -1,1,0);
    for(let v=0;v<4;v++)samples.push(...delta.map(x=>sign*x));
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  mesh.setVerticesData('position',corners);
  mesh.setVerticesData('sampleOffset',new Float32Array(samples),false,4);
  mesh.setIndices(indices);
  const buffer=new B.Buffer(engine,flow.sorted,true,STRIDE,false,true);
  const attrs=['centerSize','axisAlpha','pigment'];
  attrs.forEach((name,i)=>mesh.setVerticesBuffer(buffer.createVertexBuffer(name,i*4,4,STRIDE,true)));
  mesh.alwaysSelectAsActiveMesh=true;
  mesh.isPickable=false;
  const mat=new B.ShaderMaterial('projected gaussians',scene,
    {vertexSource:vertex,fragmentSource:fragment},
    {attributes:['position','sampleOffset',...attrs],uniforms:['view','projection','viewport','split','fade'],needAlphaBlending:true});
  mat.disableDepthWrite=true;
  mat.backFaceCulling=false;
  mat.alphaMode=B.Engine.ALPHA_COMBINE;
  mesh.material=mat;
  flow.select=total=>{
    const copies=total/COUNT;
    if(![1,10,50,100].includes(copies))throw RangeError('Invalid density');
    mesh.subMeshes[0].indexCount=6*copies;
    mat.setVector2('split',new B.Vector2(1/Math.sqrt(copies),1/copies));
    flow.total=total;
    flow.copies=copies;
  };
  flow.select(COUNT);
  const playback={time:0,playing:true,speed:1,half:false,cut:true};
  let oldTime=-1, oldShear=null, oldHalf=false, oldCut=null, oldView=[NaN,NaN,NaN], last=performance.now();
  document.addEventListener('visibilitychange',()=>{last=performance.now()});
  scene.onBeforeRenderObservable.add(()=>{
    const now=performance.now(), delta=(now-last)*.001;
    last=now;
    if(!mesh.isEnabled())return;
    if(playback.playing && !document.hidden)
      playback.time=(playback.time+Math.min(.5,delta)*playback.speed)%PERIOD;
    const m=scene.activeCamera.getViewMatrix().m;
    const moved=playback.time!==oldTime || oldShear!==flow.shear;
    mat.setVector2('viewport',new B.Vector2(engine.getRenderWidth(),engine.getRenderHeight()));
    if(!moved && oldHalf===playback.half && oldCut===playback.cut && oldView[0]===m[2] && oldView[1]===m[6] && oldView[2]===m[10])return;
    if(moved)flow.advance(playback.time);
    mesh.forcedInstanceCount=flow.order(m,playback.half,playback.cut);
    buffer.updateDirectly(flow.sorted.subarray(0,flow.visible*STRIDE),0);
    oldShear=flow.shear;
    oldTime=playback.time;
    oldHalf=playback.half;
    oldCut=playback.cut;
    oldView[0]=m[2]; oldView[1]=m[6]; oldView[2]=m[10];
  });
  return {mesh,flow,playback};
}
if(typeof module==='object')module.exports={Flow,PERIOD};
else window.LhdFlow={create,PERIOD};
})();

