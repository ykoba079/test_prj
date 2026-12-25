'use strict';
importScripts('../lhd-demo2026/vendor/babylon.js');
const B=self.BABYLON;
let engine,scene,camera,mesh,raw,bytes,positions,original,rgba,texture,mode,bounds,count,demo;
let baseY, sinX, cosX, centers, order, depths, keys, bins, cameraMesh;
const BINS=16384;
let pendingWave=false;
let ready=false,failed=false,config={enabled:true,playing:false,phase:0,startedAt:0,speed:1,band:.26,angle:0,pitch:1.23,zoom:1};
let lastPos=NaN,lastBand=NaN,lastAngle=NaN,lastPitch=NaN,lastZoom=NaN,frameCount=0,scans=0,updates=0,searchSum=0,updateSum=0,changedSum=0,lastReport=0;
function fail(error){
  if(failed)return;failed=true;
  self.postMessage({type:'error',message:error?.message||String(error)});
  try{engine?.stopRenderLoop()}catch{}
}
function prepareRGBA(){
  texture=mesh.colorsTexture;
  const internal=texture?.getInternalTexture?.();
  if(!texture||typeof texture.update!=='function'||internal?.type!==B.Constants.TEXTURETYPE_UNSIGNED_BYTE||internal?.format!==B.Constants.TEXTUREFORMAT_RGBA)
    throw Error('RGBA8 RawTextureを取得できません。');
  const {width,height}=texture.getSize();
  if(width*height<count)throw Error('RGBAテクスチャのサイズが不足しています。');
  rgba=new Uint8Array(width*height*4);
  for(let i=0;i<count;i++){
    const s=i*32+24,d=i*4;
    rgba[d]=bytes[s];rgba[d+1]=bytes[s+1];rgba[d+2]=bytes[s+2];rgba[d+3]=bytes[s+3];
  }
}
function fitRadius(width,height){
  return bounds.extent*2.2*config.zoom/Math.min(1,width/Math.max(1,height));
}
function init(d){
  if(!B)throw Error('Babylon.jsを読み込めません。');
  mode=d.mode;demo=d.demo||'alpha';bounds=d.bounds;raw=d.raw;
  bytes=new Uint8Array(raw);positions=new Float32Array(raw);count=raw.byteLength/32;
  original=new Uint8Array(count);
  for(let i=0;i<count;i++)original[i]=bytes[i*32+27];
  engine=new B.Engine(d.canvas,true,{audioEngine:false,stencil:false,preserveDrawingBuffer:false});
  engine.setSize(d.width,d.height);
  scene=new B.Scene(engine);scene.clearColor=new B.Color4(.078,.125,.165,1);
  const target=B.Vector3.FromArray(bounds.center),radius=fitRadius(d.width,d.height);
  camera=new B.ArcRotateCamera('camera',-Math.PI/2,1.23,radius,target,scene);
  camera.minZ=Math.max(.00001,bounds.extent*.0005);camera.maxZ=Math.max(1,bounds.extent*30);
  camera.fov=.66;camera.inertia=0;scene.activeCamera=camera;
  mesh=new B.GaussianSplattingMesh('comparison',null,scene,true);
  // Packed data has already been loaded by Babylon.js on the main thread.
  // Do not flip coordinates again.
  mesh.updateData(raw,undefined,{flipY:false});
  if(demo==='alpha'&&mode==='rgba')prepareRGBA();
  if(demo==='wave')prepareWaveCoordinates();
  lastReport=performance.now();
  engine.runRenderLoop(frame);
}
function timePosition(){
  const p=((config.phase+(config.playing?(Date.now()-config.startedAt)/4000*config.speed:0))%2+2)%2;
  return demo==='wave'?p:p<=1?p:2-p;
}
function apply(pos,band){
  const start=performance.now();
  const range=Math.max(bounds.hi[0]-bounds.lo[0],bounds.extent*.01);
  const half=range*band/2;
  // At each end the transparent strip moves outside the visible data.
  const center=bounds.lo[0]-half+pos*(range+2*half);
  const min=center-half,max=center+half;
  let changed=0;
  for(let i=0;i<count;i++){
    const x=positions[i*8],offset=i*32+27;
    const alpha=x>=min&&x<=max?0:original[i];
    if(bytes[offset]!==alpha){
      bytes[offset]=alpha;
      if(rgba)rgba[i*4+3]=alpha;
      changed++;
    }
  }
  const scanned=performance.now();scans++;searchSum+=scanned-start;changedSum+=changed;
  if(changed){
    if(mode==='full'){
      mesh.updateData(raw,undefined,{flipY:false});
    }else{
      // Position, covariance and depth order remain valid.
      texture.update(rgba);
    }
    updateSum+=performance.now()-scanned;updates++;
  }
}
// Wave: the same original positions, spatial frequency and phase are used on both sides.
function prepareWaveCoordinates(){
  baseY=new Float32Array(count);sinX=new Float32Array(count);cosX=new Float32Array(count);
  const frequency=4*Math.PI/Math.max(bounds.hi[0]-bounds.lo[0],bounds.extent*.01);
  for(let i=0;i<count;i++){
    const t=(positions[i*8]-bounds.center[0])*frequency;
    baseY[i]=positions[i*8+1];sinX[i]=Math.sin(t);cosX[i]=Math.cos(t);
  }
}
function prepareWaveFast(){
  // Babylon.js 8.45.3 internals: reuse its shader, textures and index buffer.
  // Disable the standard sort worker only AFTER its initial sort finished.
  centers=mesh._splatPositions;
  order=mesh._splatIndex;
  cameraMesh=mesh._cameraViewInfos?.get(camera.uniqueId)?.mesh;
  texture=mesh.centersTexture;
  const size=texture?.getSize();
  if(!centers||!order||!cameraMesh||!size||centers.length!==size.width*size.height*4)
    throw Error('中心座標・描画順のバッファを取得できません。');
  mesh._worker?.terminate();mesh._worker=null;
  mesh.alwaysSelectAsActiveMesh=true;
  depths=new Float32Array(count);keys=new Uint16Array(count);bins=new Uint32Array(BINS);
}
function wavePositions(phase,band){
  const a=band*bounds.extent*.32, s=Math.sin(phase*Math.PI), c=Math.cos(phase*Math.PI);
  for(let i=0;i<count;i++){
    const y=baseY[i]+a*(sinX[i]*c+cosX[i]*s);
    positions[i*8+1]=y;
    if(centers)centers[i*4+1]=y;
  }
}
function sortWave(){
  // Default Babylon scene is left-handed: larger view-space Z is farther away.
  const m=camera.getViewMatrix().m, sign=scene.useRightHandedSystem?1:-1;
  let lo=Infinity,hi=-Infinity;
  for(let i=0,j=0;i<count;i++,j+=4){
    const d=sign*(centers[j]*m[2]+centers[j+1]*m[6]+centers[j+2]*m[10]);
    depths[i]=d;if(d<lo)lo=d;if(d>hi)hi=d;
  }
  const scale=(BINS-1)/Math.max(1e-12,hi-lo);
  bins.fill(0);
  for(let i=0;i<count;i++){
    const bucket=Math.max(0,Math.min(BINS-1,Math.floor((depths[i]-lo)*scale)));
    keys[i]=bucket;bins[bucket]++;
  }
  let offset=0;
  for(let j=0;j<BINS;j++){const n=bins[j];bins[j]=offset;offset+=n;}
  for(let i=0;i<count;i++)order[bins[keys[i]]++]=i;
  // Babylon packs 16 splats per instance; padded entries have alpha zero.
  for(let i=count;i<order.length;i++)order[i]=i;
  cameraMesh.thinInstanceBufferUpdated('splatIndex');
}
function applyWave(pos,band,moved){
  if(moved)wavePositions(pos,band);
  const start=performance.now();
  if(mode==='full')mesh.updateData(raw,undefined,{flipY:false});
  else{
    if(moved)texture.update(centers);
    sortWave();
  }
  updateSum+=performance.now()-start;updates++;
}
function frame(){
  if(failed||!config.enabled)return;
  try{
    const cameraChanged=config.angle!==lastAngle||config.pitch!==lastPitch;
    if(config.angle!==lastAngle){
      camera.alpha=-Math.PI/2+config.angle*Math.PI/180;lastAngle=config.angle;
    }
    if(config.pitch!==lastPitch){camera.beta=config.pitch;lastPitch=config.pitch}
    if(config.zoom!==lastZoom){camera.radius=fitRadius(engine.getRenderWidth(),engine.getRenderHeight());lastZoom=config.zoom}
    // Render an initial frame and wait until the renderer's initial sort is ready.
    if(!ready){
      scene.render();
      if(mesh.isReady()){
        if(demo==='wave'&&mode==='rgba')prepareWaveFast();
        ready=true;lastReport=performance.now();
        self.postMessage({type:'ready',version:B.Engine.Version,count});
      }
      return;
    }
    // A full update may wait for Babylon's sort worker. Do not flood it with
    // stale updates; use the current time as soon as the mesh can be updated.
    const pos=timePosition();
    const moved=pos!==lastPos||config.band!==lastBand;
    if(demo==='wave'){
      if(mode==='full'){
        // Do not count repeated renders of the previous positions while
        // Babylon's asynchronous sort and texture upload are still pending.
        if(pendingWave){
          if(mesh._canPostToWorker===false)return;
          pendingWave=false;
        }else if(moved&&mesh.isReady()&&mesh._canPostToWorker!==false){
          applyWave(pos,config.band,true);lastPos=pos;lastBand=config.band;
          pendingWave=true;
          return;
        }
      }else if(moved||cameraChanged){
        applyWave(pos,config.band,moved);lastPos=pos;lastBand=config.band;
      }
    }else if(moved&&(mode!=='full'||mesh.isReady())){
      apply(pos,config.band);lastPos=pos;lastBand=config.band;
    }
    scene.render();frameCount++;
    const t=performance.now(),elapsed=(t-lastReport)/1000;
    if(elapsed>=.75){
      self.postMessage({type:'stats',fps:frameCount/elapsed,rate:updates/elapsed,
        updateMs:updates?updateSum/updates:0,searchMs:scans?searchSum/scans:0,
        scans,updates,changed:scans?Math.round(changedSum/scans):0});
      frameCount=scans=updates=searchSum=updateSum=changedSum=0;lastReport=t;
    }
  }catch(e){fail(e)}
}
self.onmessage=e=>{
  if(failed)return;
  const d=e.data;
  try{
    if(d.type==='init')init(d);
    else if(d.type==='resize'&&engine){engine.setSize(d.width,d.height);camera.radius=fitRadius(d.width,d.height);}
    else if(d.type==='state'){
      if(config.enabled!==d.state.enabled){
        frameCount=scans=updates=searchSum=updateSum=changedSum=0;lastReport=performance.now();
      }
      config=d.state;
    }
  }catch(e){fail(e)}
};
