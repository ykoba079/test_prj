(() => {
'use strict';

const B = window.BABYLON;
const canvas = document.querySelector('#view');
const status = document.querySelector('#status');
const $ = id => document.getElementById(id);
const iso = $('iso'), top = $('top'), side = $('side'), cut = $('cut');
const main = document.querySelector('main');
const toggle = $('toggle'), settings = $('settings');
const compact = matchMedia('(max-width: calc(710px + 70vh)), (max-height: 520px)');
const parts = [
  ['shell', '外殻・ポート・作業床', '#73b3de', 'half'],
  ['vessel', '真空容器', '#bccfdc', 'half'],
  ['helical', 'ヘリカルコイル', '#b8a7ff', 'full'],
  ['poloidal', 'ポロイダルコイル', '#6ccac1', 'half'],
  ['divertor', 'ダイバータ', '#f3b265', 'full'],
  ['splat', 'プラズマ', '#ff8268', 'full']
];
const state = Object.fromEntries(parts.map(([key,,,initial]) => [key,initial]));
const layerButtons = [];
for (const [key,name,color] of parts) {
  const row = document.createElement('div');
  row.className = 'part';
  row.dataset.layer = key;
  row.setAttribute('role','group');
  row.setAttribute('aria-label',name);
  const label = document.createElement('span');
  label.textContent = name;
  label.style.setProperty('--swatch',color);
  row.append(label);
  for (const [value,text] of [['off','非表示'],['half','下半分'],['full','全表示']]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.value = value;
    button.textContent = text;
    button.disabled = true;
    button.setAttribute('aria-pressed', String(state[key]===value));
    row.append(button);
    layerButtons.push({key,value,button});
  }
  $('layers').append(row);
}

function setOpen(open) {
  settings.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.querySelector('span').textContent = open ? '−' : '＋';
}
setOpen(!compact.matches);
toggle.onclick = () => setOpen(settings.hidden);
window.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
  if (event.key.toLowerCase()==='h' && !event.repeat) {
    main.classList.toggle('clean');
    canvas.focus({preventScroll:true});
  }
  if (event.key==='Escape') main.classList.remove('clean');
});

async function start() {
  const engine = new B.Engine(canvas, true, { preserveDrawingBuffer: false, stencil: true });
  // Limit the display resolution on high-DPI screens when rendering large clouds.
  engine.setHardwareScalingLevel(Math.max(0.85, (window.devicePixelRatio || 1) / 1.35));
  const scene = new B.Scene(engine);
  scene.useRightHandedSystem = true;
  scene.clearColor = new B.Color4(.039, .064, .095, 1);
  const camera = new B.ArcRotateCamera('orbit', -.37, .90, 22.4, new B.Vector3(0, -.12, 0), scene);
  camera.fov = .72;
  camera.minZ = .03;
  camera.lowerRadiusLimit = .15;
  camera.upperRadiusLimit = 65;
  camera.lowerBetaLimit = .001;
  camera.upperBetaLimit = Math.PI - .001;
  camera.wheelDeltaPercentage = .035;
  // Pan in the camera plane. One CSS pixel of drag moves the target
  // plane by one screen pixel at any radius, including on high-DPI phones.
  camera.panningInertia = 0;
  function updatePanScale() {
    camera.panningSensibility = Math.max(1, canvas.clientHeight) /
      (2 * camera.radius * Math.tan(camera.fov / 2));
  }
  updatePanScale();
  camera.onViewMatrixChangedObservable.add(updatePanScale);
  const pointers = camera.inputs.attached.pointers;
  // Babylon handles mouse and single-touch orbit. Track the two contacts
  // from the second pointerdown so the first moving finger cannot bias zoom.
  pointers.multiTouchPanAndZoom = false;
  pointers.multiTouchPanning = false;
  pointers.pinchZoom = false;
  camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput');
  camera.attachControl(canvas, false, true, 2);
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  const fingers = new Map();
  let gesture = null;
  function pair() {
    const [a, b] = fingers.values();
    return {x:(a.x+b.x)/2, y:(a.y+b.y)/2,
            span:Math.max(1,Math.hypot(a.x-b.x, a.y-b.y))};
  }
  function beginGesture() {
    stopDrift();
    const start = pair();
    gesture = {last:start, scale:camera.radius*start.span, dirty:false};
  }
  function applyGesture() {
    if (!gesture?.dirty) return;
    // Coalesce both fingers' updates before applying their midpoint and distance.
    const now = pair(), prev = gesture.last;
    camera.radius = Math.min(camera.upperRadiusLimit, Math.max(camera.lowerRadiusLimit,
      gesture.scale / now.span));
    updatePanScale();
    camera.inertialPanningX -= (now.x-prev.x)/camera.panningSensibility;
    camera.inertialPanningY += (now.y-prev.y)/camera.panningSensibility;
    gesture.last = now;
    gesture.dirty = false;
  }
  scene.onBeforeRenderObservable.add(applyGesture);
  canvas.addEventListener('pointerdown', event => {
    if (event.button === 2) stopDrift();
    if (event.pointerType !== 'touch') return;
    fingers.set(event.pointerId, {x:event.clientX, y:event.clientY});
    if (fingers.size === 2) beginGesture();
  }, {capture:true});
  canvas.addEventListener('pointermove', event => {
    const point = fingers.get(event.pointerId);
    if (!point) return;
    point.x = event.clientX;
    point.y = event.clientY;
    if (gesture) gesture.dirty = true;
  }, {capture:true});
  function releaseFinger(event) {
    if (!fingers.has(event.pointerId)) return;
    applyGesture();
    fingers.delete(event.pointerId);
    gesture = null;
    if (fingers.size === 2) beginGesture();
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, releaseFinger, {capture:true});
  }
  window.addEventListener('blur', () => { fingers.clear(); gesture = null; });
  function stopDrift() {
    camera.inertialAlphaOffset = camera.inertialBetaOffset = 0;
    camera.inertialPanningX = camera.inertialPanningY = 0;
    camera.inertialRadiusOffset = 0;
  }
  // Keyboard moves the camera target, not the geometry. Project the speed
  // onto the screen so the keys remain usable at close range and from below.
  const held = new Set();
  const directions = {KeyW:'up', KeyS:'down', KeyA:'left', KeyD:'right',
    ArrowUp:'up', ArrowDown:'down', ArrowLeft:'left', ArrowRight:'right'};
  window.addEventListener('keydown', e => {
    if (!directions[e.code] || e.defaultPrevented || e.isComposing ||
        e.metaKey || e.ctrlKey || e.altKey || e.target?.isContentEditable) return;
    if (e.target?.matches?.('textarea, input:not([type=checkbox]), select') ||
        (e.code.startsWith('Arrow') && e.target?.matches?.('button,input'))) return;
    e.preventDefault();
    held.add(e.code);
  });
  window.addEventListener('keyup', e => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
  document.addEventListener('visibilitychange', () => held.clear());
  function panWithKeys() {
    if (!held.size) return;
    const dx = Number(held.has('KeyD') || held.has('ArrowRight')) -
               Number(held.has('KeyA') || held.has('ArrowLeft'));
    const dy = Number(held.has('KeyW') || held.has('ArrowUp')) -
               Number(held.has('KeyS') || held.has('ArrowDown'));
    const dt = Math.min(.08, engine.getDeltaTime()/1000);
    const dist = dt * .42 * Math.min(canvas.clientHeight,canvas.clientWidth) /
                 (camera.panningSensibility * Math.max(1,Math.hypot(dx,dy)));
    camera.inertialPanningX += dx * dist;
    camera.inertialPanningY += dy * dist;
  }
  scene.activeCamera = camera;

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

  const ground = B.MeshBuilder.CreateGround('studio floor', { width: 200, height: 200 }, scene);
  ground.position.y = -4.64;
  const floorMat = new B.StandardMaterial('blue gray floor', scene);
  floorMat.diffuseColor = new B.Color3(.025, .044, .075);
  floorMat.specularColor = B.Color3.Black();
  ground.material = floorMat;
  const rings = [];
  for (const radius of [7.45, 8.10]) {
    const points = Array.from({length: 129}, (_, i) => {
      const t = Math.PI * i / 64;
      return new B.Vector3(radius * Math.cos(t), -4.626, radius * Math.sin(t));
    });
    const ring = B.MeshBuilder.CreateLines('floor ring', { points }, scene);
    ring.color = new B.Color3(.13, .23, .31);
    rings.push(ring);
  }

  let deviceVisible = true;
  function studioVisibility() {
    const above = deviceVisible && camera.beta < Math.PI/2 && camera.position.y > ground.position.y;
    if (above !== ground.isEnabled()) {
      ground.setEnabled(above);
      for (const ring of rings) ring.setEnabled(above);
    }
  }
  scene.onBeforeRenderObservable.add(studioVisibility);
  const baseRadius = () => {
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    return Math.max(20.8, 15.9 / Math.min(1, aspect));
  };
  function moveCamera(a, b, r, targetY) {
    held.clear();
    stopDrift();
    camera.setTarget(new B.Vector3(0, targetY, 0));
    camera.alpha = a;
    camera.beta = b;
    camera.radius = Math.min(camera.upperRadiusLimit,r);
    updatePanScale();
  }
  function frontView() { moveCamera(-.48, .77, baseRadius(), .24); }
  iso.onclick = frontView;
  top.onclick = () => moveCamera(-Math.PI/12, .001, baseRadius(), 0);
  side.onclick = () => moveCamera(-Math.PI/12, Math.PI/2, baseRadius(), 0);
  frontView();
  engine.runRenderLoop(() => { panWithKeys(); scene.render(); });
  // Preserve relative zoom when rotating a phone or resizing the window.
  let previousBase = baseRadius();
  window.addEventListener('resize', () => {
    engine.resize();
    const nextBase = baseRadius();
    camera.radius = Math.min(camera.upperRadiusLimit, Math.max(camera.lowerRadiusLimit,
      camera.radius * nextBase / previousBase));
    updatePanScale();
    previousBase = nextBase;
  });

  // Load the GLB first so the device is visible as the large Gaussian cloud loads.
  const device = await B.ImportMeshAsync('../lhd-demo2026/lhd-device-v2.glb?v=4.1', scene);
  const prefixes = parts.map(part => part[0]).filter(p => p !== 'splat');
  const groups = new Map();
  const materials = new Map();
  const midplane = new B.Plane(0, 1, 0, 0);
  // A GLB material can be shared across parts. Give each part its own
  // clip state, but reuse the same material on its front and rear meshes.
  for (const part of prefixes) {
    const copies = new Map();
    materials.set(part,copies);
    const names = [part+'_rear', part+'_front'];
    if (part==='shell') names.push('platform');
    for (const name of names) {
      const group = device.transformNodes.find(node => node.name === name);
      if (!group) throw new Error('装置部品が見つかりませんでした。' + name);
      groups.set(name, group);
      group.setEnabled(!name.endsWith('_front'));
      for (const mesh of group.getChildMeshes()) {
        const src = mesh.material;
        if (!copies.has(src)) {
          const mat = src.clone(part+'_'+src.name);
          mat.clipPlane = state[part]==='half' ? midplane : null;
          copies.set(src, mat);
        }
        mesh.material = copies.get(src);
      }
    }
  }
  status.textContent = 'プラズマを読み込み中…';
  const {mesh:plasma, flow, playback} = await LhdFlow.create(scene);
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
      status.textContent='';
    } catch(error){
      console.error(error);
      choose(100000);
      status.textContent='切り替えに失敗したため10万個に戻しました。';
    }
  };
  engine.onContextLostObservable.add(()=>{
    density.disabled=true;
    status.textContent='描画を復旧中です…';
  });
  engine.onContextRestoredObservable.add(()=>{
    choose(100000);
    density.disabled=false;
    status.textContent='描画を復旧し、10万個に戻しました。';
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
  function refresh() {
    for (const {key, value, button} of layerButtons) {
      button.setAttribute('aria-pressed', String(state[key]===value));
    }
    for (const part of prefixes) {
      const show = state[part]!=='off';
      groups.get(part+'_rear').setEnabled(show);
      groups.get(part+'_front').setEnabled(show && !cut.checked);
      const plane = state[part]==='half' ? midplane : null;
      for (const material of materials.get(part).values()) material.clipPlane = plane;
    }
    groups.get('platform').setEnabled(state.shell!=='off');
    deviceVisible = prefixes.some(p=>state[p]!=='off');
    playback.half = state.splat==='half';
    playback.cut = cut.checked;
    plasma.setEnabled(state.splat!=='off');
    transport.hidden = state.splat==='off';
  }
  for (const {key, value, button} of layerButtons) {
    button.disabled = false;
    button.onclick = () => { state[key]=value; refresh(); };
  }
  cut.onchange = refresh;
  cut.disabled = iso.disabled = top.disabled = side.disabled = false;
  refresh();
  await scene.whenReadyAsync();
  status.textContent = '';
  window.lhd = {scene, camera, groups, plasma, get count(){return flow.total}, state, flow, playback};
}

if (location.protocol === 'file:') {
  status.textContent = 'このビューアはWebサーバー経由で開いてください。';
} else if (!B) {
  status.textContent = '描画ライブラリを読み込めませんでした。ページを再読み込みしてください。';
} else {
  start().catch(error => {
    console.error(error);
    status.textContent = '表示できませんでした。通信状況とブラウザのWebGL設定を確認して、再読み込みしてください。';
  });
}

})();
