const $=id=>document.getElementById(id);
const icons={cube:'M12 2 3 7v10l9 5 9-5V7z M3 7l9 5 9-5M12 12v10',top:'M3 3h18v18H3z M12 6a6 6 0 1 1 0 12 6 6 0 1 1 0-12 M12 10v4M10 12h4',side:'M2 20h20M4 17V8h16v9z M7 8V4h10v4M4 12h16',core:'M12 3a9 9 0 1 0 9 9h-9z M16 2v6h6a9 9 0 0 0-6-6z',info:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M12 11v6M12 7v.5',full:'M9 4H4v5M15 4h5v5M4 15v5h5M20 15v5h-5',route:'M6 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6M18 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6M9 6h8a3 3 0 1 1 0 6H7a3 3 0 1 0 0 6h8',layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',close:'M5 5l14 14M19 5 5 19',home:'M2 11 12 2l10 9 M5 9v12h5v-7h4v7h5V9',plus:'M5 12h14M12 5v14',minus:'M5 12h14',pan:'M12 2v20M2 12h20M9 5l3-3 3 3M5 9l-3 3 3 3M19 9l3 3-3 3M9 19l3 3 3-3',focus:'M9 3H3v6M15 3h6v6M3 15v6h6M21 15v6h-6M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8',mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v4'};
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[el.dataset.icon]+'"/></svg>'));
async function start(){
const B=BABYLON,V=B.Vector3,canvas=$('canvas'),engine=new B.Engine(canvas,true,{stencil:true,alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:false},false),scene=new B.Scene(engine);
scene.useRightHandedSystem=true;
scene.clearColor=new B.Color4(.79,.825,.845,1);scene.skipPointerMovePicking=true;scene.skipPointerDownPicking=true;scene.skipPointerUpPicking=true;
const cam=new B.FreeCamera('camera',new V(0,25,26),scene);
cam.minZ=.056;cam.maxZ=270;cam.fov=.565;
const {parts,routes,sweepMesh}=createModel();
let ao;
try{const bytes=Uint8Array.from(atob(LHD_AO),c=>c.charCodeAt(0));ao=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}catch(e){console.warn(e)}
B.Effect.ShadersStore.studioVertexShader=`
precision highp float;
attribute vec3 position,normal;
attribute vec4 color;
uniform mat4 worldViewProjection;
varying vec3 p,n;
varying vec4 c;
void main(){p=position;n=normal;c=color;gl_Position=worldViewProjection*vec4(position,1.);}
`;
B.Effect.ShadersStore.studioFragmentShader=`
precision highp float;
varying vec3 p,n;
varying vec4 c;
uniform vec3 eye;
uniform float dim,section,notch,opacity;
void main(){
 if((section>0.5 && p.y<4.5)||(section<-.5 && p.y>4.5)||(notch>.5 && p.z>0.))discard;
 vec3 v=normalize(eye-p),N=normalize(n);
 if(dot(v,N)<0.)N=-N;
 vec3 r=reflect(-v,N);
 float diff=max(dot(N,normalize(vec3(.36,.89,.28))),0.);
 float sky=N.y*.5+.5;
 float metal=c.a;
 float refl=.5+.5*r.y;
 float windows=smoothstep(.91,.99,sin(r.x*16.+r.z*4.))*smoothstep(.05,.4,r.y);
 float band=exp(-abs(r.y-.33)*23.)+.4*exp(-abs(r.y+.29)*24.);
 float shine=pow(max(dot(r,normalize(vec3(-.5,.85,.17))),0.),18.);
 float lum=.62+.265*sky+.224*diff;
 vec3 surface=c.rgb*lum*vec3(1.035,1.017,.997);
 surface+=metal*(c.rgb*(.35*(refl-.54)+.18*band+.19*windows)+.21*shine);
 surface+=.022*pow(1.-abs(dot(v,N)),3.);
 surface=mix(surface,vec3(.54,.57,.59),smoothstep(34.,75.,distance(eye,p))*.33);
 surface=mix(surface,vec3(dot(surface,vec3(.31,.57,.12)))*.69+.06,dim);
 gl_FragColor=vec4(surface,opacity);
}`;
function makeStudio(){
const m=new B.ShaderMaterial('Exterior',scene,'studio',{attributes:['position','normal','color'],uniforms:['worldViewProjection','eye','dim','section','notch','opacity'],needAlphaBlending:true});
m.backFaceCulling=false;m.needAlphaBlending=()=>m.alpha<1;return m}
const mats=[makeStudio(),makeStudio()];
const building=t=>['floor','gallery','wall','frame'].includes(t)?0:1;
function mesh(g,m,offset=-1){
 let obj=new B.Mesh(g.name||'selection',scene);
 obj.setVerticesData('position',Float32Array.from(g.p));obj.setVerticesData('normal',Float32Array.from(g.n));
 const colors=new Float32Array(g.c.length);
 for(let i=0;i<g.c.length;i++)colors[i]=g.c[i]/255*(ao&&offset>=0&&i%4!==3?(ao[offset+(i>>2)]||255)/255:1);
 if(g.name==='Cryostat'){
 for(let j=0;j<g.p.length;j+=3){
 if(Math.abs(g.n[j+1])>.999 && (Math.abs(g.p[j+1]-7.94)<.001||Math.abs(g.p[j+1]-1.04)<.001)){
 colors.set([.31,.32,.33,.08],j/3*4);
 }
 }
 }
 obj.setVerticesData('color',colors);obj.hasVertexAlpha=false;
 obj.setIndices(g.i);obj.material=m;obj.freezeWorldMatrix();return obj
}
let off=0;
parts.forEach(g=>{g.mesh=mesh(g,mats[building(g.type)],off);off+=g.p.length/3;delete g.p;delete g.i;delete g.n;delete g.c});
routes.forEach(r=>{parts[r.part].mesh.route=r});
$('count').textContent=routes.length;
let mode='photo',yaw=0,elev=.635,radius=32,target=new V(0,6.55,0),selected=null,solo=false,pan=false,dirty=true,filter='all';
let layers={pipe:true,wire:true,frame:true,machine:true,deck:true,body:true,wall:true,gallery:true};
const aspect=()=>canvas.clientWidth/canvas.clientHeight;
function size(r){return r*Math.max(1,1.48/aspect())}
const detailPoses={
 stairs:[2,20.1,-2.45,3.36,17.9,.27,.44],
 corner:[2,22,22,5.95,11.4,.785,.39],
 upper:[3,20.39,-3.55,8.13,15.68,.07,.44],
 cabinet:[3,0,0,5.25,13,.65,.708]
};
function inspect(name){
 clearSelection();all();setPose('photo');
 const [j,x,z,h,d,a,e]=detailPoses[name],t=(29+90*j)*Math.PI/180;
 target=name==='cabinet'?new V(14.9,h,-5.8):new V(x*Math.cos(t)-z*Math.sin(t),h,x*Math.sin(t)+z*Math.cos(t));
 yaw=name==='cabinet'?1.91:Math.atan2(-Math.cos(t+a),-Math.sin(t+a));
 elev=e;radius=d*Math.max(1,1.46/aspect());
 document.querySelectorAll('[data-view]').forEach(b=>b.classList.remove('active'));
 mode=name==='cabinet'?'detail':'gallery';dirty=true
}
document.querySelectorAll('[data-detail]').forEach(b=>b.onclick=()=>inspect(b.dataset.detail));
function setPose(name){
 mode=name;let [y,e,r,h]=({photo:[0,.608,35.85,6.72],top:[0,1.5706,83,4.6],side:[-.28,.139,39,5.45],core:[.48,.54,23.8,4.2]})[name];
 yaw=y;elev=e;radius=size(r);target=new V(0,h,0);
 if(name==='core'||name==='photo'){preset(name);if(arActive){states[0].show='off';checks()}}
 document.querySelectorAll('[data-view]').forEach(e=>e.classList.toggle('active',e.dataset.view===name));
 hidePanels();dirty=true
}
function sync(){
 const v=new V(Math.sin(yaw)*Math.cos(elev),Math.sin(elev),Math.cos(yaw)*Math.cos(elev));
 if(!arActive){cam.position.copyFrom(target.add(v.scale(radius)));cam.setTarget(target)}for(const mat of mats){mat.setVector3('eye',scene.activeCamera.position);mat.setFloat('dim',selected&&!solo?.72:0)}
 for(let g of parts){
 const t=g.type;
 let on=states[building(t)].show!=='off'&& (t==='floor'?layers.wall:layers[t]);
 if(mode==='gallery'&&!['floor','gallery','wall'].includes(t))on=false;
 if(!arActive&&t==='wall')on=on&&V.Dot(scene.activeCamera.position,V.FromArray(g.wall))<22.95&&elev<1.34;
 if(t==='gallery'&&mode==='side'&&elev<.28&&g.outer&&V.Dot(v,V.FromArray(g.outer))>.1)on=false;
 if(solo||(selected&&g.mesh.route===selected))on=false;
 g.mesh.setEnabled(on)
 }
 applyLayers();

}
function screen(p){
 const v=V.Project(V.FromArray(p),B.Matrix.IdentityReadOnly,scene.getTransformMatrix(),new B.Viewport(0,0,canvas.clientWidth,canvas.clientHeight));return v
}
function labels(){
 for(let id of ['a','b']){
 let e=$(id);if(!selected){e.hidden=true;continue}
 let p=screen(selected.pts.at(id==='a'?0:-1));
 e.hidden=p.z<0||p.z>1||p.x<0||p.y<0||p.x>canvas.clientWidth||p.y>canvas.clientHeight;
 e.style.left=p.x+'px';e.style.top=p.y+'px'
 }
}
function resize(){engine.setHardwareScalingLevel(1/Math.min(devicePixelRatio,1.7));engine.resize();dirty=true}
window.addEventListener('resize',resize);
engine.onContextRestoredObservable.add(()=>{dirty=true});
const stroke=[];
scene.setRenderingAutoClearDepthStencil(1,false);scene.setRenderingAutoClearDepthStencil(2,false);scene.setRenderingAutoClearDepthStencil(3,false);
function lineMat(color,func,write){
 const m=new B.StandardMaterial('indicator',scene);m.disableLighting=true;m.emissiveColor=B.Color3.FromHexString(color);m.backFaceCulling=false;m.depthFunction=func;m.disableDepthWrite=!write;return m
}
const white=lineMat('#fff9e6',B.Constants.ALWAYS,false),hidden=lineMat('#aa2230',B.Constants.GREATER,false),front=lineMat('#ff4928',B.Constants.LEQUAL,false);
function clearSelection(){
 while(stroke.length)stroke.pop().dispose();selected=null;solo=false;$('selection').hidden=true;$('solo').classList.remove('active');
 $('list').querySelectorAll('.active').forEach(b=>b.classList.remove('active'));dirty=true
}
function select(r){
 clearSelection();if(!r)return;
 if(states[1].show==='off'||mode==='gallery'){if(arActive){states[1].show='full';checks()}else setPose('photo')}
 if(!layers[r.wire?'wire':'pipe']){layers[r.wire?'wire':'pipe']=true;checks()}
 selected=r;const rr=Math.max(.072,r.r*1.24);
 for(let [m,scale,i] of [[white,rr+.034,1],[hidden,rr,2],[front,rr,3]]){
 const o=mesh(sweepMesh(r.pts,scale,'ffffff'),m);o.isPickable=false;o.renderingGroupId=i;stroke.push(o)
 }
 $('selection').hidden=false;$('label').textContent=r.label;$('sid').textContent=r.id;
 $('detail').textContent=(r.wire?'配線':'配管')+'　A – B　約 '+r.length.toFixed(1)+' m（モデル上）';
 $('list').querySelector('[data-id="'+r.id+'"]')?.classList.add('active');
 $('tip').hidden=true;dirty=true
}
function focus(){
 if(!selected||arActive)return;
 let pts=selected.pts,min=new V(99,99,99),max=new V(-99,-99,-99);
 pts.forEach(p=>{let v=V.FromArray(p);min.minimizeInPlace(v);max.maximizeInPlace(v)});
 target=V.Center(min,max);
 radius=Math.max(3,V.Distance(min,max)*2.49)*Math.max(1,1/aspect());
 if(elev>1.3)elev=.79;
 const d=max.subtract(min);
 if(d.z>1.6*d.x&&Math.abs(Math.sin(yaw))<.52)yaw=-.94;
 dirty=true
}
$('focus').onclick=focus;$('clear').onclick=clearSelection;
$('solo').onclick=()=>{solo=!solo;$('solo').classList.toggle('active',solo);if(solo)focus();dirty=true};
function hidePanels(){for(let k of ['route','layer']){$(k+'Panel').hidden=true;$(k+'s').classList.remove('active')}}
for(let k of ['route','layer'])$(k+'s').onclick=()=>{
 let show=$(k+'Panel').hidden;hidePanels();if(show){if(k==='layer')checks();$(k+'Panel').hidden=false;$(k+'s').classList.add('active')}
};
document.querySelectorAll('.close').forEach(e=>e.onclick=hidePanels);
document.querySelectorAll('[data-view]').forEach(e=>e.onclick=()=>setPose(e.dataset.view));
function list(){
 const q=$('search').value.toLowerCase().trim();$('list').replaceChildren();
 for(let r of routes){
 if((filter!=='all'&&r.wire!==(filter==='wire'))||!(r.id+' '+r.label).toLowerCase().includes(q))continue;
 const b=document.createElement('button');b.dataset.id=r.id;
 b.innerHTML='<code class="'+(r.wire?'wire':'')+'">'+r.id+'</code><span>'+r.label+'</span>';b.classList.toggle('active',r===selected);
 b.onclick=()=>{select(r);hidePanels();focus()};$('list').append(b)
 }
 if(!$('list').children.length)$('list').textContent='該当する経路がありません'
}
$('search').oninput=list;document.querySelectorAll('[data-filter]').forEach(e=>e.onclick=()=>{filter=e.dataset.filter;document.querySelectorAll('[data-filter]').forEach(b=>b.classList.toggle('active',b===e));list()});
  const ambient = new B.HemisphericLight('ambient', new B.Vector3(.11, 1, .18), scene);
  ambient.intensity = 1.36;
  ambient.diffuse = new B.Color3(.81, .92, 1);
  ambient.groundColor = new B.Color3(.24, .32, .43);
  const key = new B.DirectionalLight('key', new B.Vector3(-.7, -1, -.4), scene);
  key.diffuse = new B.Color3(.83, .92, 1);
  key.intensity = 2.45;
  const fill = new B.DirectionalLight('fill', new B.Vector3(.46, -.66, .36), scene);
  fill.diffuse = new B.Color3(1, .81, .64);
  fill.intensity = 1.40;


const titles=['建屋・外壁・階段・作業通路','周辺機器・配管・配線・装置外殻','真空容器','ヘリカルコイル','ポロイダルコイル','ダイバータ','プラズマ'];
const states=titles.map(()=>({show:'full',fade:false,cut:false}));
const device=await B.ImportMeshAsync(await decodeAsset('device'),scene,{pluginExtension:'.glb'});
const base=device.meshes[0];base.position.y=4.5;base.rotationQuaternion=B.Quaternion.RotationAxis(V.Up(),-Math.PI/2);
const groups=['vessel','helical','poloidal','divertor'].map((key,i)=>{
 const copies=new Map(),nodes=['rear','front'].map(s=>device.transformNodes.find(n=>n.name===key+'_'+s));
 for(const n of nodes)for(const mesh of n.getChildMeshes()){
 const src=mesh.material;
 if(!copies.has(src))copies.set(src,src.clone(key+src.name));
 mesh.material=copies.get(src);mesh.alphaIndex=5-i;
 }
 return {nodes,copies}
});
for(const mesh of device.meshes.slice(1))if(!groups.some(g=>g.nodes.some(n=>mesh.isDescendantOf(n))))mesh.setEnabled(false);
const {mesh:plasma,flow,playback}=await LhdFlow.create(scene);
plasma.isPickable=false;plasma.alphaIndex=-10;
for(const g of parts)g.mesh.alphaIndex=10-building(g.type);
  const density=$('density');
  const drawn=$('drawn');
  function updateCount(){
    const visible=plasma.isEnabled()?flow.visible*flow.copies:0;
    drawn.textContent=visible.toLocaleString('ja-JP')+' / '+flow.total.toLocaleString('ja-JP');
  }
  function choose(total){
    flow.select(total);
    density.value=String(total);
    $('warning').hidden=total<5000000;
    updateCount();
  }
  density.disabled=false;
  choose(100000);
  density.onchange=()=>{
    const total=Number(density.value);
    try {
      choose(total);
      $('status').textContent='';
    } catch(error){
      console.error(error);
      choose(100000);
      $('status').textContent='切り替えに失敗したため10万個に戻しました。';
    }
  };
  engine.onContextLostObservable.add(()=>{
    density.disabled=true;
    $('status').textContent='描画を復旧中です…';
  });
  engine.onContextRestoredObservable.add(()=>{
    choose(100000);
    density.disabled=false;
    $('status').textContent='描画を復旧し、10万個に戻しました。';
  });
  const transport=document.querySelector('.transport');
  const play=document.querySelector('#play'), seek=document.querySelector('#seek');
  const clock=document.querySelector('#clock'), fps=document.querySelector('#fps');
  const shear=document.querySelector('#shear'), uniform=document.querySelector('#uniform');
  function setShear(enabled){
    flow.shear=enabled;
    shear.setAttribute('aria-pressed', String(enabled));
    uniform.setAttribute('aria-pressed',String(!enabled));
  }
  shear.onclick=()=>setShear(true);
  uniform.onclick=()=>setShear(false);
  let dragging=false, resume=false, lastStats=0;
  function updatePlay() {
    play.textContent=playback.playing?'一時停止':'再生';
  }
  play.onclick=()=>{playback.playing=!playback.playing;updatePlay()};
  document.querySelector('#speed').onchange=e=>{playback.speed=Number(e.target.value)};
  seek.oninput=()=>{
    if(!dragging){resume=playback.playing;dragging=true}
    playback.playing=false;
    playback.time=Number(seek.value);
    updatePlay();
  };
  seek.onchange=seek.onblur=()=>{
    if(!dragging)return;
    dragging=false;
    playback.playing=resume;
    updatePlay();
  };
  scene.onAfterRenderObservable.add(()=>{
    updateCount();
    const now=performance.now();
    if(now-lastStats>450){
      $('rate').textContent=fps.textContent=engine.getFps().toFixed(1)+' FPS';
      lastStats=now;
    }
    if(transport.hidden)return;
    if(!dragging)seek.value=playback.time;
    clock.textContent=playback.time.toFixed(2)+' / 10.00 s';
  });

const upper=new B.Plane(0,-1,0,4.5),lower=new B.Plane(0,1,0,-4.5);
const half=s=>s.show==='upper'?1:s.show==='lower'?-1:0;
function accepts(p,s){return !(s.cut&&p.z>0)&&half(s)*(p.y-4.5)>=0}
let lastState='';
function applyLayers(){
 const key=JSON.stringify(states)+solo+mode;
 if(key===lastState)return;
 lastState=key;
 const mute=solo||mode==='gallery';
 scene.clearColor=arActive?new B.Color4(0,0,0,0):states[0].show==='off'?new B.Color4(.039,.064,.095,1):new B.Color4(.79,.825,.845,1);
 mats.forEach((m,i)=>{
 const s=states[i];m.alpha=s.fade?.19:1;
 m.setFloat('section',half(s));m.setFloat('notch',+s.cut);m.setFloat('opacity',m.alpha)
 });
 groups.forEach(({nodes,copies},i)=>{
 const s=states[i+2],show=!mute&&s.show!=='off';
 nodes[0].setEnabled(show);nodes[1].setEnabled(show&&!s.cut);
 for(const mat of copies.values()){
 mat.clipPlane=half(s)>0?upper:half(s)<0?lower:null;
 mat.alpha=s.fade?.24:1;mat.transparencyMode=s.fade?B.Material.MATERIAL_ALPHABLEND:B.Material.MATERIAL_OPAQUE;
 }
 });
 const s=states[6],on=!mute&&s.show!=='off';
 playback.half=half(s);playback.cut=s.cut;plasma.material.setFloat('fade',s.fade?.22:1);
 plasma.setEnabled(on);transport.hidden=!on;$('densityBox').hidden=!on;
 document.body.classList.toggle('flowing',on);
 updateCount()
}
function checks(){
 $('checks').replaceChildren();
 states.forEach((s,i)=>{
 const row=document.createElement('div');row.className='layerRow';
 row.innerHTML='<span>'+titles[i]+'</span><select aria-label="'+titles[i]+'"><option value="off">非表示</option><option value="upper">上半分</option><option value="lower">下半分</option><option value="full">全表示</option></select><label><input type="checkbox">半透明</label><label><input type="checkbox">手前を切り欠く</label>';
 const sel=row.querySelector('select'),[fade,cut]=row.querySelectorAll('input');
 function change(){
 s.show=sel.value;s.fade=fade.checked;s.cut=cut.checked;
 fade.disabled=cut.disabled=s.show==='off';
 if(mode==='gallery')mode='detail';
 if(solo||i===1&&s.show==='off')clearSelection();
 dirty=true
 }
 sel.value=s.show;fade.checked=s.fade;cut.checked=s.cut;fade.disabled=cut.disabled=s.show==='off';
 row.onchange=change;$('checks').append(row)
 })
}
function preset(name){
 clearSelection();
 const inside=name==='core';
 states.forEach((s,i)=>Object.assign(s,{show:inside?['off','off','lower','full','lower','full','full'][i]:i<2?'full':'off',fade:false,cut:inside&&i>=2}));
 checks();dirty=true
}
function all(){preset('photo')}
$('restore').onclick=()=>{if(mode==='gallery')mode='detail';clearSelection();for(const s of states)Object.assign(s,{show:'full',cut:false,fade:false});checks();dirty=true};


$('home').onclick=()=>{all();clearSelection();setPose('photo');if(pan)$('pan').click()};
$('about').onclick=()=>$('info').showModal();$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
$('pan').onclick=()=>{pan=!pan;$('pan').classList.toggle('active',pan)};
const zoom=f=>{if(arActive)return;radius=Math.min(115,Math.max(.72,radius*f));dirty=true};
$('plus').onclick=()=>zoom(.8);$('minus').onclick=()=>zoom(1.25);
window.addEventListener('keydown',e=>{
 if($('info').open)return;
 if(e.key==='Escape'){hidePanels();clearSelection()}
 if(e.target.tagName==='INPUT')return;
 if(e.key.toLowerCase()==='h')$('home').click();
 if(e.key==='+'||e.key==='=')zoom(.8);if(e.key==='-')zoom(1.25);
 if(e.key.toLowerCase()==='f')focus()
});
function hit(x,y,near=false){
 if((arActive&&!arTracked)||states[1].show==='off'||solo)return null;
 const picked=scene.pick(x,y,m=>m.isEnabled()&&!!m.route,false,scene.activeCamera);
 if(picked.hit && accepts(picked.pickedPoint,states[1])){
 const stop=scene.pick(x,y,m=>m.isEnabled()&&!m.route&&m.isPickable,false,scene.activeCamera);
 if(stop.hit&&(!mats.includes(stop.pickedMesh.material)||accepts(stop.pickedPoint,states[mats.indexOf(stop.pickedMesh.material)]))&&stop.distance+.035<picked.distance)return null;
 return picked.pickedMesh.route
 }
 if(!near)return null;
 let best=near,result=null;
 for(let r of routes){
 if(!parts[r.part].mesh.isEnabled())continue;
 let a=screen(r.pts[0]);
 for(let i=1;i<r.pts.length;i++){
 let b=screen(r.pts[i]),dx=b.x-a.x,dy=b.y-a.y;
 if(a.z>0&&a.z<1&&b.z>0&&b.z<1){
 let t=Math.min(1,Math.max(0,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1))),d=Math.hypot(x-a.x-dx*t,y-a.y-dy*t);
 if(d<best){best=d;result={r,x:a.x+dx*t,y:a.y+dy*t}}
 }a=b
 }
 }return result?hit(result.x,result.y,false):null
}
let pointers=new Map(),drag=false,moved=false,prev=null,hover=0;
const point=e=>{let rect=canvas.getBoundingClientRect();return {x:e.clientX-rect.left,y:e.clientY-rect.top}};
function gesture(){
 const [a,b]=pointers.values();
 return !b?{...a,d:0}:{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}
}
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(Math.max(-.4,Math.min(.4,e.deltaY*.0011))));$('tip').hidden=true};
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,point(e));prev=gesture();drag=e.button!==0||e.shiftKey||pan;moved=pointers.size>1||e.button!==0;$('tip').hidden=true
};
canvas.onpointermove=e=>{
 let p=point(e);
 if(!pointers.has(e.pointerId)){
 if(e.pointerType!=='mouse'||performance.now()-hover<45)return;hover=performance.now();
 let r=hit(p.x,p.y),tip=$('tip');tip.hidden=!r;
 canvas.style.cursor=r?'pointer':pan?'move':'grab';
 if(r){tip.textContent=r.id+'　'+r.label;tip.style.left=Math.max(3,Math.min(canvas.clientWidth-tip.offsetWidth-6,p.x+17))+'px';tip.style.top=Math.max(6,p.y-44)+'px'}
 return
 }
 pointers.set(e.pointerId,p);let now=gesture(),dx=now.x-prev.x,dy=now.y-prev.y;
 if(!moved&&Math.hypot(dx,dy)<4)return;
 moved=true;
 if(arActive){prev=now;return} if(drag||now.d){
 if(now.d&&prev.d)zoom(prev.d/now.d);
 let k=2*radius*Math.tan(cam.fov*.5)/canvas.clientHeight;
 target.addInPlace(new V(Math.cos(yaw),0,-Math.sin(yaw)).scale(-k*dx));
 target.addInPlace(new V(-Math.sin(elev)*Math.sin(yaw),Math.cos(elev),-Math.sin(elev)*Math.cos(yaw)).scale(k*dy))
 }else{yaw-=dx*.006;elev=Math.max(-1.5706,Math.min(1.5706,elev+dy*.006))}
 prev=now;dirty=true
};
canvas.onpointerleave=()=>$('tip').hidden=true;
canvas.onpointerup=e=>{
 if(!pointers.has(e.pointerId))return;
 if(!moved){
 let p=point(e);hidePanels();
 if(!solo){
 const r=hit(p.x,p.y,e.pointerType==='touch'?11:5);
 select(r);
 }
 }
 pointers.delete(e.pointerId);if(pointers.size)prev=gesture()
};
canvas.onpointercancel=()=>{pointers.clear();moved=true};
const SIZE=.036, board=[{id:10,x:-.065,y:-.095,size:SIZE},{id:22,x:.065,y:-.095,size:SIZE},{id:35,x:.065,y:.095,size:SIZE},{id:48,x:-.065,y:.095,size:SIZE}];
for(let row=0;row<5;row++)for(let col=0;col<5;col++)board.push({id:60+row*5+col,x:(col-2)*.03,y:(row-2)*.03,size:.018});
const markerMap=new Map(board.map(m=>[m.id,m]));
const dict=new AR.Dictionary("ARUCO_MIP_36h12"), detector=new AR.Detector({dictionaryName:"ARUCO_MIP_36h12",maxHammingDistance:2});
const vec=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,n)=>a.map(v=>v*n),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),norm=a=>Math.hypot(...a),unit=a=>mul(a,1/norm(a)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function solve(A,b){let n=b.length;A=A.map((r,i)=>[...r,b[i]]);for(let i=0;i<n;i++){let k=i;for(let j=i+1;j<n;j++)if(Math.abs(A[j][i])>Math.abs(A[k][i]))k=j;if(Math.abs(A[k][i])<1e-10)return null;[A[i],A[k]]=[A[k],A[i]];let d=A[i][i];for(let j=i;j<=n;j++)A[i][j]/=d;for(let k=0;k<n;k++)if(k!==i){let f=A[k][i];for(let j=i;j<=n;j++)A[k][j]-=f*A[i][j]}}return A.map(r=>r[n])}
function pose(markers,w,h,f){
 let pts=[];let valid=markers.filter(m=>markerMap.has(m.id));
 for(const m of valid){let a=markerMap.get(m.id);[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([x,y],i)=>{let c=m.corners[i];pts.push([(a.x+x*a.size/2)*10,(a.y+y*a.size/2)*10,(c.x-w/2)/f,(c.y-h/2)/f])})}
 if(pts.length<4)return null;
 const fit=pts=>{let A=Array.from({length:8},()=>Array(8).fill(0)),b=Array(8).fill(0);for(let [X,Y,x,y] of pts){for(let [r,v] of [[[X,Y,1,0,0,0,-x*X,-x*Y],x],[[0,0,0,X,Y,1,-y*X,-y*Y],y]])for(let i=0;i<8;i++){b[i]+=r[i]*v;for(let j=0;j<8;j++)A[i][j]+=r[i]*r[j]}}
 let q=solve(A,b);if(!q)return null;let a=[q[0],q[3],q[6]],b2=[q[1],q[4],q[7]],s=2/(norm(a)+norm(b2));let r1=unit(a),r2=unit(vec(b2,mul(r1,dot(b2,r1)))),n=cross(r1,r2),t=mul([q[2],q[5],1],s*.1);
 if(![...r1,...r2,...n,...t].every(Number.isFinite)||t[2]<.025||t[2]>5)return null;
 let err=Math.sqrt(pts.reduce((sum,[X,Y,x,y])=>{let p=r1.map((v,i)=>v*X*.1+r2[i]*Y*.1+t[i]);return sum+((p[0]/p[2]-x)**2+(p[1]/p[2]-y)**2)*f*f},0)/pts.length);
 return {r1,r2,n,t,err,count:pts.length/4}};
 let result=fit(pts);
 if(valid.length>1&&(!result||result.err>7)){let best=null;for(let i=0;i<valid.length;i++){let p=fit(pts.slice(i*4,i*4+4));if(p&&(!best||p.err<best.err))best=p}result=best}
 return result&&result.err<14?result:null;
}



// AR uses the original metre-scale LHD scene; only the camera is transformed.
let arActive=false,arTracked=false,arStarting=false,arStream=null,arLast=0,arFrame=-1,arSeen=0,arW=0,arH=0,arSmooth=null,savedStates=null,arPoseCache=null,arFrozen=false;
const arCamera=new B.FreeCamera('Tabletop camera',V.Zero(),scene);
arCamera.minZ=.015;arCamera.maxZ=1000;arCamera.inputs.clear();
let arView=B.Matrix.Identity();
arCamera._getViewMatrix=()=>arView;
const arSample=document.createElement('canvas'),arCtx=arSample.getContext('2d',{willReadFrequently:true});
const arVideo=$('arVideo'),arDebug=$('arDebug'),arDC=arDebug.getContext('2d');
function arSetPose(p,w,h,f,fresh=true){
 const scale=250/Number($('arScale').value),{r1:a,r2:b,n,t}=p;
 const m=B.Matrix.FromValues(a[0],-a[1],-a[2],0,-n[0],n[1],n[2],0,b[0],-b[1],-b[2],0,t[0]*scale,-t[1]*scale,-t[2]*scale,1);
 const inv=m.clone().invert(),pos=new V(),rot=new B.Quaternion(),ss=new V();inv.decompose(ss,rot,pos);
 // Time-based adaptive filter in physical metres and radians, not model units.
 // A small deadband absorbs corner detection noise; larger movements follow faster.
 const now=performance.now(),mode=$('arStability')?.value||'balanced',quality=p.count===1?1.4:1;
 const conf=mode==='strong'?{dead:.0018,angle:.0035,slow:.65,fast:.09}:mode==='responsive'?{dead:.0005,angle:.001,slow:.16,fast:.045}:{dead:.0012,angle:.0025,slow:.42,fast:.065};
 if(!arSmooth||!fresh||now-arSmooth.time>1500){arSmooth={pos,rot,time:now,count:p.count};}
 else{
  const dt=Math.min(.22,Math.max(.016,(now-arSmooth.time)/1000));
  const d=V.Distance(pos,arSmooth.pos)/scale;
  const angle=2*Math.acos(Math.min(1,Math.abs(B.Quaternion.Dot(arSmooth.rot,rot))));
  const gain=(delta,dead,start,end)=>{
   if(delta<=dead)return 0;
   let k=Math.min(1,Math.max(0,(delta-start)/(end-start)));k=k*k*(3-2*k);
   const tau=conf.slow+(conf.fast-conf.slow)*k;
   return (1-Math.exp(-dt/tau))*(1-dead/delta);
  };
  let gp=gain(d,conf.dead*quality,.007,.045),gr=gain(angle,conf.angle*quality,.022,.14);
  // A frame changing the marker subset is less trustworthy than a consistent sequence.
  if(arSmooth.count!==p.count){gp=Math.min(gp,.32);gr=Math.min(gr,.32)}
  arSmooth.pos.copyFrom(V.Lerp(arSmooth.pos,pos,gp));arSmooth.rot.copyFrom(B.Quaternion.Slerp(arSmooth.rot,rot,gr));
  arSmooth.time=now;arSmooth.count=p.count;
 }
 arCamera.position.copyFrom(arSmooth.pos);arView=B.Matrix.Compose(V.One(),arSmooth.rot,arSmooth.pos).invert();
 const cw=canvas.clientWidth,ch=canvas.clientHeight,cover=Math.max(cw/w,ch/h);
 arCamera.freezeProjectionMatrix(B.Matrix.PerspectiveFovRH(2*Math.atan(ch/(2*f*cover)),cw/ch,arCamera.minZ,arCamera.maxZ));
 arCamera.getViewMatrix(true);if(fresh){arPoseCache={p,w,h,f};arTracked=true;arFrozen=false;arSeen=performance.now()}dirty=true;
}
function arProcess(now){
 if(!arActive)return;
 if(arVideo.readyState>=2&&now-arLast>65&&arVideo.currentTime!==arFrame){
 arLast=now;arFrame=arVideo.currentTime;
 const k=Math.min(1,800/Math.max(arVideo.videoWidth,arVideo.videoHeight)),w=Math.round(arVideo.videoWidth*k),h=Math.round(arVideo.videoHeight*k);
 if(w&&h){
 if(w!==arW||h!==arH){arW=w;arH=h;arSample.width=w;arSample.height=h;arSmooth=null}
 arCtx.drawImage(arVideo,0,0,w,h);
 const markers=detector.detect(arCtx.getImageData(0,0,w,h)),f=Math.max(w,h)/(2*Math.tan(Number($('arFov').value)*Math.PI/360)),p=pose(markers,w,h,f);
 const cw=canvas.clientWidth,ch=canvas.clientHeight,cover=Math.max(cw/w,ch/h),ox=(cw-w*cover)/2,oy=(ch-h*cover)/2;
 if(arDebug.width!==cw||arDebug.height!==ch){arDebug.width=cw;arDebug.height=ch}
 arDC.clearRect(0,0,cw,ch);
 if($('arBoxes').checked)for(const m of markers){arDC.strokeStyle=markerMap.has(m.id)?'#64efc6':'#ffbe61';arDC.lineWidth=2;arDC.beginPath();m.corners.forEach((c,i)=>{let x=c.x*cover+ox,y=c.y*cover+oy;i?arDC.lineTo(x,y):arDC.moveTo(x,y)});arDC.closePath();arDC.stroke()}
 if(p){arSetPose(p,w,h,f);$('arStatus').textContent=p.count+'枚認識 · '+p.err.toFixed(1)+' px';}
 }
 }
 if(now-arSeen>350){arTracked=false;arFrozen=!!arPoseCache&&$('arHold').checked;$('arStatus').textContent=arFrozen?'追跡ロスト・位置固定':arPoseCache?'マーカーが見える位置へ':'マーカーを探しています';}
}
async function arStart(){
 if(arStarting||arActive)return;if(!navigator.mediaDevices?.getUserMedia){$('arStatus').textContent='HTTPSのページで開いてください';$('arPanel').hidden=false;return}
 arStarting=true;$('arBtn').disabled=true;
 try{arStream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});arVideo.srcObject=arStream;await arVideo.play();savedStates=states.map(s=>({...s}));clearSelection();mode='photo';arActive=true;arTracked=false;arSeen=0;arFrame=-1;arSmooth=null;arPoseCache=null;arFrozen=false;$('arScale').value='1';
 scene.activeCamera=arCamera;scene.clearColor=new B.Color4(0,0,0,0);for(const s of states)Object.assign(s,{show:'full',fade:false,cut:false});for(const k in layers)layers[k]=true;checks();lastState='';document.body.classList.add('ar-active');$('arBtn').textContent='AR終了';$('arPanel').hidden=false;$('arStatus').textContent='マーカーを探しています';dirty=true;
 }catch(e){arStream?.getTracks().forEach(t=>t.stop());arStream=null;$('arStatus').textContent='カメラを開始できません：'+e.message;$('arPanel').hidden=false}
 finally{arStarting=false;$('arBtn').disabled=false}
}
function arStop(){
 if(!arActive)return;arActive=false;arTracked=false;arFrozen=false;arPoseCache=null;arStream?.getTracks().forEach(t=>t.stop());arStream=null;arVideo.srcObject=null;arSmooth=null;scene.activeCamera=cam;document.body.classList.remove('ar-active');$('arBtn').textContent='卓上AR';$('arPanel').hidden=true;
 clearSelection();setPose('photo');if(savedStates){states.forEach((s,i)=>Object.assign(s,savedStates[i]));checks()}lastState='';dirty=true;
}
$('arBtn').onclick=()=>arActive?arStop():arStart();
$('arSettings').onclick=()=>{$('arOptions').hidden=!$('arOptions').hidden};
$('arClose').onclick=()=>{$('arOptions').hidden=true;if(!arActive)$('arPanel').hidden=true};
$('arScale').onchange=$('arFov').oninput=()=>{arSmooth=null;arFrame=-1;$('arFovVal').textContent=$('arFov').value+'°';if(arActive&&arPoseCache){const {p,w,h,f}=arPoseCache;arSetPose(p,w,h,f,false)}};
$('arHold').onchange=()=>{if(!arTracked){arFrozen=!!arPoseCache&&$('arHold').checked;dirty=true}};
window.addEventListener('pagehide',()=>{if(arStream)arStream.getTracks().forEach(t=>t.stop())});



list();checks();resize();setPose('photo');$('arBtn').disabled=false;
let frames=0;
engine.runRenderLoop(()=>{
 if(arActive){arProcess(performance.now());if(!arTracked&&!arFrozen){engine.clear(new B.Color4(0,0,0,0),true,true,true);$('a').hidden=$('b').hidden=true;return}}
 if(arActive||dirty||plasma.isEnabled()||frames<5||!$('loading').hidden){
 sync();scene.render();labels();dirty=!scene.isReady()||stroke.some(m=>!m.isReady(true));frames++;
 if(frames>=1&&!$('loading').hidden&&scene.isReady())$('loading').hidden=true
 }
});
window.lhd={arStart,arStop,arSetPose,arCamera,pose,board,get arActive(){return arActive},get arTracked(){return arTracked},get arFrozen(){return arFrozen},states,flow,plasma,playback,scene,cam,parts,routes,select,setPose,inspect,screen,focus,hit,get selected(){return selected?.id},get solo(){return solo}};
}
async function decodeAsset(id){const name=id==='seed'?'plasma-v4.bin':'lhd-device-v2.glb';const response=await fetch('../lhd-demo2026/'+name);if(!response.ok)throw Error('HTTP '+response.status);return new Uint8Array(await response.arrayBuffer())}
start().catch(e=>{$('loading').textContent='3D表示を開始できません。WebGL が有効なブラウザで開いてください。 '+e.message;console.error(e)});

