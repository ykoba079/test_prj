'use strict';
const $ = id => document.getElementById(id);
const DEFAULT_SPZ = '../models/%E4%BA%94%E7%95%B3%E5%BA%A7%E6%95%B7%E5%89%8D%E6%89%8B%E6%B0%B4%E9%89%A2.spz';
const inputs = ['play','reset','position','speed','band','angle'];
const state = {phase:0,startedAt:Date.now(),playing:true,speed:1,band:.26,angle:0,pitch:1.23,zoom:1,mode:'both'};
let workers = {}, generation=0, modelReady=false, sourceName='', count=0, readyCount=0;
let demo='alpha', cachedRaw=null, cachedModel=null, cachedName='', chosenFile=null;
function message(s,error=false){$('status').textContent=s;$('status').classList.toggle('error',error)}
function enable(flag){for(const id of inputs)$(id).disabled=!flag}
function currentPhase(){return ((state.phase+(state.playing?(Date.now()-state.startedAt)/4000*state.speed:0))%2+2)%2}
function fraction(phase){return demo==='wave'?phase/2:phase<=1?phase:2-phase}
function rebase(){state.phase=currentPhase();state.startedAt=Date.now()}
function send(){
  for(const [side,w] of Object.entries(workers)){
    const enabled=!modelReady||state.mode==='both'||state.mode===(side==='L'?'full':'rgba');
    w.postMessage({type:'state',state:{...state,enabled,playing:modelReady&&state.playing}});
    if(modelReady){$('overlay'+side).hidden=enabled;$('overlay'+side).textContent='比較停止中';if(!enabled)clearMetrics(side)}
  }
}
function clearMetrics(side){for(const id of ['fps','update'])$(id+side).textContent='—'}
function replaceCanvas(side){
  const old=$('canvas'+side), c=document.createElement('canvas');
  c.id=old.id;c.setAttribute('aria-label',old.getAttribute('aria-label'));old.replaceWith(c);return c;
}
function sizeCanvas(side){
  const r=$('stage'+side).getBoundingClientRect(),d=Math.min(1.5,devicePixelRatio||1);
  return {width:Math.max(1,Math.round(r.width*d)),height:Math.max(1,Math.round(r.height*d))};
}
function resize(){for(const [side,w] of Object.entries(workers))w.postMessage({type:'resize',...sizeCanvas(side)})}
new ResizeObserver(resize).observe($('stageL'));new ResizeObserver(resize).observe($('stageR'));
function synthetic(n){
  const raw=new ArrayBuffer(n*32),f=new Float32Array(raw),b=new Uint8Array(raw);
  let seed=123456789;
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const sigma=n<200000?.043:.023;
  for(let i=0;i<n;i++){
    const u=rnd()*Math.PI*2,v=rnd()*Math.PI*2,r=.64+(rnd()-.5)*.09;
    const a=i*8,o=i*32;
    f[a]=(2.0+r*Math.cos(v))*Math.cos(u);f[a+1]=r*Math.sin(v);f[a+2]=(2.0+r*Math.cos(v))*Math.sin(u);
    f[a+3]=f[a+4]=f[a+5]=sigma;
    b[o+24]=Math.round(105+105*(.5+.5*Math.cos(u)));b[o+25]=Math.round(125+105*(.5+.5*Math.sin(u+.8)));b[o+26]=Math.round(145+95*(.5+.5*Math.cos(u+2)));b[o+27]=165;
    b[o+28]=255;b[o+29]=b[o+30]=b[o+31]=128;
  }
  return raw;
}
async function decode(source){
  // Decode once using Babylon's standard loader. The two renderers receive
  // independent copies of the same packed 32-byte data. No SH is copied.
  const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;
  const engine=new BABYLON.Engine(canvas,false,{audioEngine:false});
  const scene=new BABYLON.Scene(engine);
  const camera=new BABYLON.ArcRotateCamera('decode',0,1,5,BABYLON.Vector3.Zero(),scene);
  scene.activeCamera=camera;
  try{
    const result=await BABYLON.ImportMeshAsync(source,scene,{pluginOptions:{splat:{keepInRam:true}}});
    const mesh=result.meshes.find(m=>m.splatsData);
    if(!mesh)throw Error('splatsDataを取得できません。');
    const data=mesh.splatsData;
    const raw=data instanceof ArrayBuffer?data.slice(0):data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
    if(!raw.byteLength||raw.byteLength%32!==0)throw Error('32バイト形式のスプラットデータではありません。');
    return raw;
  }finally{scene.dispose();engine.dispose()}
}
function bounds(raw){
  const f=new Float32Array(raw),n=f.length/8,step=Math.max(1,Math.floor(n/20000));
  const axes=[[],[],[]];
  for(let i=0;i<n;i+=step){for(let a=0;a<3;a++){const v=f[i*8+a];if(Number.isFinite(v))axes[a].push(v)}}
  const lo=[],hi=[];
  for(let a=0;a<3;a++){
    const arr=axes[a].sort((x,y)=>x-y);if(!arr.length)throw Error('座標がありません。');
    lo[a]=arr[Math.floor((arr.length-1)*.01)];hi[a]=arr[Math.ceil((arr.length-1)*.99)];
  }
  const center=lo.map((v,i)=>(v+hi[i])/2),extent=Math.max(...hi.map((v,i)=>v-lo[i]),.001);
  if(!Number.isFinite(extent))throw Error('座標範囲が不正です。');
  return {lo,hi,center,extent};
}
function stopWorkers(){for(const w of Object.values(workers))w.terminate();workers={};}
function handle(side,w,token,e){
  if(token!==generation||workers[side]!==w)return;
  const d=e.data;
  if(d.type==='ready'){
    readyCount++;
    $('overlay'+side).hidden=true;
    if(readyCount===2){modelReady=true;state.phase=0;state.startedAt=Date.now();state.playing=true;$('play').textContent='一時停止';enable(true);message(sourceName+' / '+count.toLocaleString()+' スプラット / Babylon.js '+d.version+' / 独立Worker × 2');send()}
  }else if(d.type==='stats' && modelReady){
    const enabled=state.mode==='both'||state.mode===(side==='L'?'full':'rgba');if(!enabled)return;
    $('fps'+side).textContent=d.fps.toFixed(1);
    $('update'+side).textContent=d.updates?d.updateMs.toFixed(2)+' ms':'—';
  }else if(d.type==='error'){fail('比較画面 '+side+'：'+d.message)}
}
function fail(s){
  modelReady=false;enable(false);stopWorkers();message(s+'　モデルを選び直して再試行できます。',true);
  for(const side of ['L','R']){$('overlay'+side).hidden=false;$('overlay'+side).textContent='初期化または描画に失敗しました。';clearMetrics(side)}
}
async function start(value,file){
  const token=++generation;stopWorkers();modelReady=false;readyCount=0;enable(false);
  for(const side of ['L','R']){$('overlay'+side).hidden=false;$('overlay'+side).textContent='読み込み中…';clearMetrics(side)}
  if(!window.OffscreenCanvas||!HTMLCanvasElement.prototype.transferControlToOffscreen||!window.Worker){fail('このブラウザはOffscreenCanvasによる独立描画に対応していません。PC版Chrome等でお試しください。');return}
  try{
    sourceName=file?file.name:value==='custom'?cachedName:value==='scan'?'五畳座敷前手水鉢.spz':'合成モデル（'+Number(value).toLocaleString()+'点）';
    message(sourceName+' を読み込み中…');
    // Keep the loading scene off the main render loop.
    const useCache=cachedRaw&&cachedModel===value&&(!file||cachedName===file.name);
    const raw=useCache?cachedRaw:file?await decode(file):value==='scan'?await decode(DEFAULT_SPZ):synthetic(Number(value));
    if(token!==generation)return;
    cachedRaw=raw;cachedModel=value;cachedName=sourceName;
    const b=bounds(raw);count=raw.byteLength/32;
    message(count.toLocaleString()+' スプラット / 左右の描画環境を準備中…');
    for(const side of ['L','R']){
      const canvas=replaceCanvas(side),sz=sizeCanvas(side);
      canvas.width=sz.width;canvas.height=sz.height;
      const off=canvas.transferControlToOffscreen();
      const w=new Worker('renderer.js?v=20261226-wave2');workers[side]=w;
      w.onmessage=e=>handle(side,w,token,e);w.onerror=e=>{if(token===generation)fail('Workerの初期化に失敗しました：'+(e.message||'不明なエラー'))};
      const copy=raw.slice(0);
      w.postMessage({type:'init',canvas:off,raw:copy,bounds:b,mode:side==='L'?'full':'rgba',demo,...sz},[off,copy]);
    }
    // A worker failing to produce a first frame should not leave the UI stuck.
    setTimeout(()=>{if(token===generation&&!modelReady&&Object.keys(workers).length)fail('描画環境の準備がタイムアウトしました。軽い合成モデルでもお試しください。')},60000);
  }catch(e){if(token===generation)fail(e.message||String(e))}
}
$('model').addEventListener('change',()=>{chosenFile=null;start($('model').value)});
$('demo').addEventListener('change',()=>{
  demo=$('demo').value;
  $('positionLabel').textContent=demo==='wave'?'波の位相':'透明化範囲の位置';
  $('bandLabel').textContent=demo==='wave'?'波の振幅':'透明化する幅';
  $('band').options[0].textContent=demo==='wave'?'小':'狭い';
  $('band').options[2].textContent=demo==='wave'?'大':'広い';
  $('rightTitle').textContent=demo==='wave'?'centersTexture.update() + ソート':'colorsTexture.update()';
  start($('model').value,chosenFile);
});
$('file').addEventListener('change',()=>{const f=$('file').files[0];if(f){chosenFile=f;cachedRaw=null;$('model').value='custom';start('custom',f)}$('file').value=''});
$('mode').addEventListener('change',()=>{state.mode=$('mode').value;send()});
$('play').addEventListener('click',()=>{rebase();state.playing=!state.playing;$('play').textContent=state.playing?'一時停止':'再生';send()});
$('reset').addEventListener('click',()=>{state.phase=0;state.startedAt=Date.now();state.angle=0;state.pitch=1.23;state.zoom=1;$('angle').value='0';send()});
$('speed').addEventListener('change',()=>{rebase();state.speed=Number($('speed').value);send()});
$('band').addEventListener('change',()=>{state.band=Number($('band').value);send()});
$('angle').addEventListener('input',()=>{state.angle=Number($('angle').value);send()});
// Both OffscreenCanvas workers receive the same orbit camera state.
let cameraSendPending=false;
function queueCamera(){
  if(cameraSendPending)return;
  cameraSendPending=true;
  requestAnimationFrame(()=>{cameraSendPending=false;send()});
}
function normalizeAngle(a){return ((a+180)%360+360)%360-180}
for(const side of ['L','R']){
  const stage=$('stage'+side);
  let drag=null;
  stage.addEventListener('pointerdown',e=>{
    if(!modelReady||!e.isPrimary||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    stage.setPointerCapture(e.pointerId);
    stage.classList.add('dragging');
    e.preventDefault();
  });
  stage.addEventListener('pointermove',e=>{
    if(!modelReady||!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    drag.x=e.clientX;drag.y=e.clientY;
    state.angle=normalizeAngle(state.angle-dx*.45);
    state.pitch=Math.max(.15,Math.min(Math.PI-.15,state.pitch-dy*.008));
    $('angle').value=String(Math.round(state.angle));
    queueCamera();
  });
  function stopDrag(e){
    if(drag?.id===e.pointerId){drag=null;stage.classList.remove('dragging')}
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(event,stopDrag);
  stage.addEventListener('wheel',e=>{
    if(!modelReady)return;
    e.preventDefault();
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?stage.clientHeight:1);
    state.zoom=Math.max(.4,Math.min(4,state.zoom*Math.exp(delta*.001)));
    queueCamera();
  },{passive:false});
}
$('position').addEventListener('input',()=>{state.playing=false;state.phase=Number($('position').value)/100*(demo==='wave'?2:1);state.startedAt=Date.now();$('play').textContent='再生';send()});
function uiLoop(){if(modelReady){const p=fraction(currentPhase())*100;$('position').value=String(p);$('posLabel').textContent=Math.round(p)+'%'}requestAnimationFrame(uiLoop)}
uiLoop();start('scan');
