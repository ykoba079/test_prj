"use strict";
const $=id=>document.getElementById(id);
const canvas=$("view"), msg=$("msg"), gl=canvas.getContext("webgl2",{antialias:false});
const total=457408;
let n=100000, mode="poly", spin=false, yaw=0, pitch=.52, distance=8, dirty=true, start=0, frames=0;
const isSplat=()=>mode.startsWith("splat");
const isPoint=()=>mode==="points"||mode==="dots";
const needsSort=()=>mode==="sorted"||mode==="splat";
const target=[0,0,0];
const sizeFactor=()=>$("autoSize").checked?Math.min(1,Math.sqrt(100000/n)):1;
const focalY=()=>2.05*Math.min(1.55,canvas.width/renderHeight);
const vertex=`#version 300 es
precision highp float;
uniform highp sampler2D dataTex;
uniform mat3 camera;
uniform vec3 target;
uniform float sizeFactor;
uniform vec3 lens;
uniform float tailScale;
uniform int batch;
#ifdef POINTS
uniform vec2 pointLimits;
out vec2 axes;
#endif
layout(location=0) in uint item;
out vec4 color;
out vec2 uv;
vec3 projectPoint(vec3 p){return vec3(p.xy*lens.xy,-p.z);}
void main(){
 int i=int(item & 524287u)*4;
 ivec2 t=ivec2(i%2048,i/2048);
 vec4 a=texelFetch(dataTex,t,0), b=texelFetch(dataTex,t+ivec2(1,0),0);
 vec4 tail=texelFetch(dataTex,t+ivec2(2,0),0), head=texelFetch(dataTex,t+ivec2(3,0),0);
 float k=float(int(item>>19u)*batch+gl_InstanceID%batch);
 vec3 offset=vec3(sin(k*2.4),cos(k*2.4),sin(k*4.1))*.012*sqrt(k);
 vec3 axis=normalize(b.xyz-a.xyz+vec3(1e-9));
 vec3 p;
#ifdef SPLAT
 #ifdef POINTS
 bool tip=gl_VertexID==1;
 #else
 bool tip=gl_VertexID>=4;
 #endif
 color=tip?head:tail;
 vec3 center=(a.xyz+b.xyz)*.5;
 p=camera*(mix(center,tip?b.xyz:a.xyz,sizeFactor)+offset-target)-vec3(0,0,lens.z);
 vec3 d=camera*axis;
 vec2 v=d.xy+d.z*p.xy/max(.01,-p.z);
 float r=tip?b.w:a.w;
 float h=tip?r:sqrt(r*r+dot(v,v)*(tailScale*tailScale-r*r));
 vec2 u=normalize(v+vec2(1e-9));
 #ifdef POINTS
  uv=u;
  #ifdef DOTS
   gl_PointSize=1.;
  #else
   float scale=sizeFactor*lens.y*pointLimits.x*.5/max(.01,-p.z);
   vec2 sigma=vec2(h,r)*scale;
   gl_PointSize=clamp(ceil(6.*max(sigma.x,sigma.y)),1.,pointLimits.y);
   axes=gl_PointSize/max(sigma,vec2(1e-8));
  #endif
 #else
 int j=gl_VertexID%4;
 uv=vec2(j==0||j==3?-3.:3.,j<2?-3.:3.);
 p.xy+=sizeFactor*(u*h*uv.x+vec2(-u.y,u.x)*r*uv.y);
 #endif
#else
 vec3 x=normalize(cross(axis,abs(axis.y)<.95?vec3(0,1,0):vec3(1,0,0)));
 float angle=float(gl_VertexID)*2.094395;
 vec3 q=gl_VertexID==3?a.xyz-axis*tailScale:b.xyz+(cos(angle)*x+sin(angle)*cross(axis,x))*b.w*2.4;
 vec3 center=(a.xyz-axis*tailScale+b.xyz)*.5;
 q=mix(center,q,sizeFactor);
 p=camera*(q+offset-target)-vec3(0,0,lens.z);
 color=gl_VertexID==3?tail:head;
 uv=vec2(0);
#endif
 vec3 clip=projectPoint(p);
 gl_Position=vec4(clip.xy,1.001*clip.z-.1,clip.z);
}`;
const fragment=`#version 300 es
precision highp float;
in vec4 color;
in vec2 uv;
#ifdef POINTS
in vec2 axes;
#endif
uniform float opacity;
out vec4 pixel;
void main(){
#ifdef DOTS
 pixel=vec4(color.rgb,1.);
#elif defined(SPLAT)
 #ifdef POINTS
 vec2 delta=(gl_PointCoord-.5)*vec2(1.,-1.);
 vec2 local=axes*vec2(dot(delta,uv),dot(delta,vec2(-uv.y,uv.x)));
 float r=dot(local,local);
 #else
 float r=dot(uv,uv);
 #endif
 if(r>9.) discard;
 pixel=vec4(color.rgb,color.a*exp(-.5*r));
#else
 pixel=vec4(color.rgb,opacity);
#endif
}`;
function program(defines=""){
 const p=gl.createProgram();
 for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
  const s=gl.createShader(type);
  gl.shaderSource(s,src.replace("300 es","300 es\n"+defines));
  gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(p,s);
 }
 gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 gl.useProgram(p);
 return {p,...Object.fromEntries(["pointLimits","lens","camera","batch","opacity","target","sizeFactor","tailScale"].map(key=>[key,gl.getUniformLocation(p,key)]))};
}
async function load(){
 const res=await fetch("../models/plasma_sample0926.spz");
 if(!res.ok)throw Error("SPZ HTTP "+res.status);
 const raw=new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
 const header=new DataView(raw.buffer), count=total*2;
 if(header.getUint32(0,true)!==0x5053474e||header.getUint32(4,true)!==3||header.getUint32(8,true)!==count||raw.length<16+20*count)throw Error("SPZ形式が違います");
 const data=new Float32Array(8192*Math.ceil(total/512));
 const coord=i=>((raw[i]|raw[i+1]<<8|raw[i+2]<<16)<<8>>8)/2**raw[13];
 const scale=i=>Math.exp(raw[16+13*count+i]/16-10);
 // Deterministic permutation keeps both samples together.
 for(let j=0;j<total;j++){
  const pair=(j*104729)%total;
  for(let m=0;m<2;m++){
   const i=pair*2+m, base=16+i*9, o=j*16+m*4;
   data[o]=coord(base);
   data[o+1]=-coord(base+3);
   data[o+2]=-coord(base+6);
   data[o+3]=scale(i*3+1);
   for(let c=0;c<3;c++)data[o+8+c]=Math.min(1,Math.max(0,.5+(raw[16+10*count+3*i+c]-127.5)*.28209479/38.25));
   data[o+11]=raw[16+9*count+i]/255;
  }
 }
 return {data,tailScale:scale(0)};
}
async function main(){
 if(!gl)throw Error("WebGL 2 が必要です");
 const programs=[program(),program("#define SPLAT")];
 const maxPoint=gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];
 const pointProgram=program("#define SPLAT\n#define POINTS");
 const dotProgram=program("#define SPLAT\n#define POINTS\n#define DOTS");
 const {data,tailScale}=await load();
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.NEAREST);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,2048,data.length/8192,0,gl.RGBA,gl.FLOAT,data);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint8Array([0,1,2,0,2,3,4,5,6,4,6,7, 0,1,2,0,3,1,1,3,2,2,3,0]),gl.STATIC_DRAW);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,total*4,gl.DYNAMIC_DRAW);
 gl.enableVertexAttribArray(0);
 gl.vertexAttribIPointer(0,1,gl.UNSIGNED_INT,0,0);

 const order=new Uint32Array(total), depth=new Uint16Array(total), bins=new Uint32Array(65536);
 function sort(size,x,y,z){
  bins.fill(0);
  for(let i=0;i<size;i++){
   const o=i*16;
   const d=32768+Math.round(4000*(x*(data[o]+data[o+4])+y*(data[o+1]+data[o+5])+z*(data[o+2]+data[o+6])));
   depth[i]=d;
   bins[d]++;
  }
  for(let i=1;i<bins.length;i++)bins[i]+=bins[i-1];
  for(let i=0;i<size;i++)order[--bins[depth[i]]]=i;
 }
 let last=0, expanded;
 function draw(time){
  if(spin){yaw+=Math.min(100,time-last)*.0003;if(needsSort())dirty=true}
  last=time;
  const c=Math.cos(yaw),s=Math.sin(yaw),u=Math.cos(pitch),v=Math.sin(pitch);
  const splat=isSplat();
  const p=mode==="dots"?dotProgram:mode==="points"?pointProgram:programs[+splat];
  gl.useProgram(p.p);
  gl.uniformMatrix3fv(p.camera,false,[c,-s*v,s*u,0,u,v,-s,-c*v,c*u]);
  const aspect=canvas.width/renderHeight;
  gl.uniform3f(p.lens,2.05/Math.max(1,aspect/1.55),focalY(),distance);
  gl.uniform3fv(p.target,target);
  gl.uniform1f(p.sizeFactor,sizeFactor());
  if(mode==="points")gl.uniform2f(p.pointLimits,renderHeight,maxPoint);
  if(!splat&&!isPoint()){
   gl.uniform1f(p.opacity,mode==="poly"?1:Number($("opacity").value)/100);
  }
  gl.uniform1f(p.tailScale,tailScale);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  if(mode!=="poly"&&mode!=="dots"){
   gl.enable(gl.BLEND);
   gl.disable(gl.DEPTH_TEST);
   gl.blendFuncSeparate(gl.SRC_ALPHA,mode==="splatAdd"?gl.ONE:gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  }
  else{gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST)}
  // Keep at most 10M order entries. Each entry draws consecutive copies.
  const batch=Math.ceil(n/10000000);
  const entries=n/batch;
  const size=Math.min(entries,total);
  gl.uniform1i(p.batch,batch);
  if(dirty){
   if(needsSort())sort(size,s*u,v,c*u);
   else for(let i=0;i<size;i++)order[i]=i;
   if(expanded?.length!==entries){
    expanded=new Uint32Array(entries);
    gl.bufferData(gl.ARRAY_BUFFER,entries*4,gl.DYNAMIC_DRAW);
   }
   let pos=0;
   for(let i=0;i<size;i++){
    const id=order[i];
    for(let j=id,k=0;j<entries;j+=total,k++)expanded[pos++]=id|(k<<19);
   }
   gl.bufferSubData(gl.ARRAY_BUFFER,0,expanded);
   dirty=false;
  }
  gl.vertexAttribDivisor(0,batch);
  if(isPoint())gl.drawArraysInstanced(gl.POINTS,0,2,n);
  else gl.drawElementsInstanced(gl.TRIANGLES,12,gl.UNSIGNED_BYTE,splat?0:12,n);
  if(!start){start=time;frames=0}
  else if(++frames && time-start>=1000){
   const avg=(time-start)/frames;
   $("fps").textContent=(1000/avg).toFixed(1);
   $("ms").textContent=avg.toFixed(1);
   start=time;frames=0;
  }
  requestAnimationFrame(draw);
 }
 msg.hidden=true;
 resize();
 requestAnimationFrame(draw);
}

function update(){
 dirty=true;start=0;
 $("ms").textContent=$("fps").textContent="—";
 const splat=isSplat();
 for(const button of document.querySelectorAll("[data-mode]"))button.ariaPressed=String(button.id===mode);
 $("opacity").disabled=isPoint()||splat||mode==="poly";
 $("alpha").textContent=$("opacity").disabled?"—":$("opacity").value+"%";
 $("spin").ariaPressed=String(spin);

 $("factor").textContent=+(sizeFactor()*100).toFixed(1)+"%";
 $("info").textContent=n.toLocaleString()+" 組"+(n>total?"（複製含む）":"")+" · "+(isPoint()?(2*n).toLocaleString()+" 点 · 0 三角形":(splat?(2*n).toLocaleString()+" スプラット":n.toLocaleString()+" 三角錐")+" · "+(4*n).toLocaleString()+" 三角形");
}
let renderHeight;
function resize(){
 canvas.width=canvas.clientWidth;
 canvas.height=canvas.clientHeight;
 const bottom=Math.round(canvas.height-$("info").getBoundingClientRect().top);
 const top=Math.round(document.querySelector("header").getBoundingClientRect().bottom);
 renderHeight=Math.max(1,canvas.height-bottom-top);
 gl.viewport(0,bottom,canvas.width,renderHeight);
 $("resolution").textContent=canvas.width+" × "+renderHeight;
 update();
}
window.onresize=resize;
document.querySelector("details").ontoggle=resize;
for(const button of document.querySelectorAll("[data-mode]")){
 button.onclick=()=>{mode=button.id;update()};
}
$("opacity").oninput=()=>{
 $("alpha").textContent=$("opacity").value+"%";
 start=0;
};
$("spin").onclick=()=>{spin=!spin;update()};
$("autoSize").onchange=update;
$("reset").onclick=()=>{target.fill(0);yaw=0;pitch=.52;distance=8;spin=false;update()};
$("count").onchange=e=>{
 const next=Number(e.target.value);
 if(next>=3000000&&next>n&&!confirm(next.toLocaleString()+"組（"+(isPoint()?(2*next).toLocaleString()+"点":(4*next).toLocaleString()+"三角形")+"）を描画します。高負荷で画面が停止する可能性があります。続けますか？")){
  e.target.value=n;return;
 }
 n=next;update();
};
window.addEventListener("keydown",e=>{
 if(e.key==="Escape"){
  spin=false;
  n=100000;
  $("count").value=String(n);
  update();
 }
});
const pointers=new Map();
const gap=()=>{const [a,b]=pointers.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)||1};
function zoom(f){distance=Math.max(.3,Math.min(40,distance*f))}
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001))};
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)};
canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
canvas.onpointermove=e=>{
 const old=pointers.get(e.pointerId);
 if(!old)return;
 const before=pointers.size===2?gap():0;
 pointers.set(e.pointerId,e);
 if(before)zoom(before/gap());
 else if(e.buttons&2){
  // Convert screen displacement to world space at the orbit target.
  const unit=2*distance/(renderHeight*focalY());
  const dx=(old.clientX-e.clientX)*unit, dy=(e.clientY-old.clientY)*unit;
  const c=Math.cos(yaw),s=Math.sin(yaw),v=Math.sin(pitch);
  target[0]+=c*dx-s*v*dy;
  target[1]+=Math.cos(pitch)*dy;
  target[2]-=s*dx+c*v*dy;
 }
 else{
  yaw-=(e.clientX-old.clientX)*.007;
  pitch=Math.max(-1.56,Math.min(1.56,pitch+(e.clientY-old.clientY)*.007));
  if(needsSort())dirty=true;
 }
};
canvas.onwebglcontextlost=()=>{msg.hidden=false;msg.textContent="GPU接続が切れました。再読み込みして個数を減らしてください。"};
main().catch(error=>{msg.hidden=false;msg.textContent="読み込み失敗　"+error.message+"（HTTPサーバー経由で開いてください）"});
