/* Babylon.js viewer. Positions and architecture come from the original office sample. */
'use strict';
window.OfficeV31Scene = function (ctx) {
  const { state, equipment, byId, chain, affected, color, matches, visible, render, selectDevice } = ctx;
  const canvas = document.getElementById('map');
  if (!window.BABYLON) {
    document.getElementById('mapnote').textContent = '3Dライブラリを読み込めませんでした。ネットワーク接続を確認して再読み込みしてください。';
    return { update() {}, focus() {}, home() {}, ready: false };
  }
  const B = BABYLON, engine = new B.Engine(canvas, true, { preserveDrawingBuffer: true });
  const scene = new B.Scene(engine);
  scene.clearColor = new B.Color4(.94, .965, .952, 1);
  const camera = new B.ArcRotateCamera('office-camera', -Math.PI / 2.5, 1.02, 130, new B.Vector3(85, 0, 22), scene);
  camera.attachControl(canvas, true);
  camera.lowerRadiusLimit = 5; camera.upperRadiusLimit = 230;
  camera.minZ = .1; camera.wheelDeltaPercentage = .015; camera.panningSensibility = 65;
  new B.HemisphericLight('office-light', new B.Vector3(0, 1, 0), scene).intensity = 1;
  const C = hex => B.Color3.FromHexString(hex);
  function mat(name, hex, alpha = 1) {
    const m = new B.StandardMaterial(name, scene); m.diffuseColor = C(hex);
    m.specularColor = B.Color3.Black(); m.alpha = alpha; return m;
  }
  const floorMat = mat('raised-floor', '#dae7df', .18), deskMat = mat('desks', '#f8f2e5'), legMat = mat('legs', '#a0b3aa');
  const wallMat = mat('walls', '#adc2b5', .23), pillarMat = mat('pillars', '#b6c9bd', .55);
  const floor = B.MeshBuilder.CreateBox('original-160x46-floor', { width: 160, depth: 46, height: .08 }, scene);
  floor.position.set(80, 0, 23); floor.material = floorMat; floor.isPickable = false;
  const structure = [], deskProxies = [];
  function box(name, width, height, depth, x, y, z, material) {
    const m = B.MeshBuilder.CreateBox(name, { width, height, depth }, scene);
    m.position.set(x, y, z); m.material = material; m.isPickable = false; return m;
  }
  for (const d of OFFICE_LAYOUT.desk) {
    const top = box('desk-' + d.id, 1.4, .12, 1.65, d.x, .52, d.z, deskMat); top.rotation.y = d.rt;
    structure.push(top); deskProxies.push(top);
    for (const dx of [-.48, .48]) {
      const leg = box('desk-leg', .08, .5, .08, d.x + dx, .25, d.z, legMat);
      structure.push(leg); deskProxies.push(leg);
    }
  }
  // The original booth boxes overlap the desk models; omit these translucent proxies.
  for (const [list, material] of [[OFFICE_LAYOUT.wall, wallMat], [OFFICE_LAYOUT.door, mat('doors', '#c9aa72', .5)]]) {
    for (const d of list) structure.push(box('office-structure', Math.max(.12, Math.abs(d.x2 - d.x1)), Math.abs(d.y2 - d.y1), Math.max(.12, Math.abs(d.z2 - d.z1)), (d.x1 + d.x2) / 2, (d.y1 + d.y2) / 2, (d.z1 + d.z2) / 2, material));
  }
  for (const d of OFFICE_LAYOUT.pillar) {
    const m = d.shape === 'circle' ? B.MeshBuilder.CreateCylinder('pillar', { diameter: d.r, height: d.h, tessellation: 12 }, scene) : B.MeshBuilder.CreateBox('pillar', { width: d.r, depth: d.r, height: d.h }, scene);
    m.position.set(d.x, d.y + d.h / 2, d.z); m.material = pillarMat; m.isPickable = false; structure.push(m);
  }
  // Batch repeated furnishings by material. Coordinates are in the original office units.
  const batches=new Map(), decor=[];
  function part(color,x,y,z,w,h,depth,rot=0,tilt=0,shape='box'){
    const key=shape+color;
    if(!batches.has(key))batches.set(key,{shape,color,transforms:[]});
    batches.get(key).transforms.push(B.Matrix.Compose(new B.Vector3(w,h,depth),B.Quaternion.RotationYawPitchRoll(rot,0,tilt),new B.Vector3(x,y,z)));
  }
  const carpet=new B.DynamicTexture('carpet',512,scene,false),cx=carpet.getContext();
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    cx.fillStyle=['#aebfca','#bdcbd3','#b4c5ce','#b8c7cf'][(i*3+j*7+i*j)%4];
    cx.fillRect(i*64,j*64,64,64);
    cx.fillStyle='rgba(255,255,255,.09)';
    for(let k=0;k<64;k+=3)if((i+j)%2)cx.fillRect(i*64+k,j*64,1,64);else cx.fillRect(i*64,j*64+k,64,1);
    cx.strokeStyle='rgba(42,67,81,.2)';cx.strokeRect(i*64,j*64,64,64);
  }
  carpet.update();carpet.uScale=10;carpet.vScale=46/16;
  const shadowTexture=new B.DynamicTexture('contact',64,scene,false),sc=shadowTexture.getContext();
  const gradient=sc.createRadialGradient(32,32,2,32,32,32);gradient.addColorStop(0,'rgba(15,34,46,.55)');gradient.addColorStop(1,'rgba(15,34,46,0)');sc.fillStyle=gradient;sc.fillRect(0,0,64,64);shadowTexture.hasAlpha=true;shadowTexture.update();
  for(const d of OFFICE_LAYOUT.desk){
    const sign=d.rt>1?1:-1,x=d.x+sign*1.15,z=d.z;
    part('#304552',x,.42,z,.71,.13,.71);
    part('#435c69',x+sign*.33,.79,z,.11,.68,.68,0,-sign*.12);
    part('#243643',x,.23,z,.1,.38,.1);
    for(let j=0;j<3;j++)part('#334857',x,.088,z,.76,.065,.065,j*Math.PI/3);
    for(const side of [-1,1])part('#273944',x,.61,z+side*.35,.45,.065,.055);
    if(sign===1)part(z<20?'#558e93':'#7f92af',d.x-.75,.95,z,.06,.52,1.94);
    part('#ffffff',x,.065,z,1.56,1,1.56,0,0,'shadow');
    part('#ffffff',d.x,.06,z,2.35,1,2.5,0,0,'shadow');
  }
  for(let x=11;x<138;x+=4){
    part('#a2d6e2',x,1.88,5.9,3.87,1.98,.11);
    part('#526978',x-1.96,1.87,5.9,.095,2.16,.16);
    for(const y of [.87,2.9])part('#647e89',x,y,5.9,4,.11,.2);
  }
  for(const d of OFFICE_LAYOUT.door){
    const x=(d.x1+d.x2)/2,z=(d.z1+d.z2)/2;
    for(const side of [-1,1])part('#765a42',x,1.4,z+side*.96,.22,2.8,.09);
    part('#765a42',x,2.79,z,.22,.12,2.04);
    part('#d7af65',x+.48,1.12,z+.61,.28,.08,.1);
  }
  for(const x of [48,62,76,90,104,118,132]){
    for(let k=0;k<3;k++){
      const a=x+k*1.28;
      part('#d5dedf',a,.68,6.62,1.23,1.28,.75);
      part('#657d83',a,.12,6.62,1.18,.16,.68);
      for(const y of [.49,.89,1.27])part('#70818b',a,y,7.01,.45,.045,.045);
    }
  }
  for(const [x,z] of [[47,9],[58,8],[86,8],[112,8],[128,8],[129,30],[134,18],[81,31],[99,31],[116,31],[41,34]]){
    part('#ba8163',x,.43,z,.86,.78,.86,0,0,'pot');
    for(let j=0;j<11;j++){
      const a=j*2.4,r=.19+j*.02;
      part(['#327165','#5e9b71','#87b77b'][j%3],x+r*Math.cos(a),1.24+(j%4)*.15,z+r*Math.sin(a),.34,1.35,.25,-a,-.25-j*.055,'leaf');
    }
    part('#ffffff',x,.061,z,2,1,2,0,0,'shadow');
  }
  for(const [key,{shape,color,transforms}] of batches){
    const m=shape==='pot'?B.MeshBuilder.CreateCylinder(key,{diameterTop:1,diameterBottom:.7,height:1,tessellation:10},scene):shape==='leaf'?B.MeshBuilder.CreateSphere(key,{segments:4},scene):shape==='shadow'?B.MeshBuilder.CreateGround(key,{width:1,height:1},scene):B.MeshBuilder.CreateBox(key,{},scene);
    m.material=mat(key,color,color==='#a2d6e2'?.34:1);m.isPickable=false;
    if(shape==='shadow'){m.material.diffuseTexture=shadowTexture;m.material.useAlphaFromDiffuseTexture=true;m.material.alpha=.68;}
    const data=new Float32Array(transforms.length*16);transforms.forEach((t,i)=>t.copyToArray(data,i*16));
    m.thinInstanceSetBuffer('matrix',data,16);decor.push(m);
  }
  const nodes = [], labels = [], cables = [], guides = [];
  const modelStatus = { loaded: [], errors: [], pending: 3 };
  function height(y) { return y; }
  function textPlane(text, width, fontSize = 44) {
    const texture = new B.DynamicTexture('label-' + text, { width: 512, height: 96 }, scene, false);
    texture.hasAlpha = true; texture.drawText(text, null, 66, `bold ${fontSize}px sans-serif`, '#213c35', '#f6faf2', true);
    const material = mat('label-material', '#ffffff'); material.diffuseTexture = texture; material.emissiveColor = B.Color3.White(); material.backFaceCulling = false;
    const m = B.MeshBuilder.CreatePlane('label', { width, height: width * 96 / 512 }, scene); m.material = material; m.billboardMode = B.Mesh.BILLBOARDMODE_ALL; m.isPickable = false; return m;
  }
  for (const d of equipment) {
    const material = mat('device-' + d.id, color(d));
    const dimensions = d.kind === 'pc' ? { width: .85, height: .5, depth: .12 } : ['hub','tap','outlet'].includes(d.kind) ? { width: d.kind === 'tap' ? 1.7 : 2.4, height: .25, depth: d.kind === 'tap' ? .55 : 1.2 } : d.kind === 'ap' ? { width: 1.3, height: .15, depth: 1.3 } : { width: 1.6, height: 1.1, depth: 1.3 };
    const mesh = B.MeshBuilder.CreateBox(d.id, dimensions, scene); mesh.material = material; mesh.metadata = { id: d.id };
    mesh.rotation.y = d.rotation || 0; nodes.push({ d, mesh, material });
    if (d.kind === 'pc') {
      const base = box('pc-base-' + d.id, .85, .05, .55, d.x, d.h - .28, d.y, material); base.rotation.y = d.rotation || 0; base.metadata = { id: d.id }; base.isPickable = true;
      nodes.push({ d, mesh: base, material, base: true });
    } else { const label = textPlane(d.id + (d.kind === 'hub' ? ' / ' + d.panel : ''), 9); labels.push({ d, mesh: label }); }
  }
  const patchMarkers = equipment.filter(d=>d.patch==='missing').map(d=>{
    const mesh=B.MeshBuilder.CreateSphere('patch-'+d.id,{diameter:.52,segments:8},scene);
    mesh.material=mat('patch-mark','#edb321'); mesh.material.emissiveColor=C('#edb321').scale(.45);
    mesh.metadata={id:d.id}; mesh.position.set(d.x,d.h+.65,d.y); return {d,mesh};
  });
  const haloMat = mat('fault-halo', '#ed5549', .25);
  const halo = B.MeshBuilder.CreateSphere('failed-hub-halo', { diameter: 4, segments: 16 }, scene); halo.material = haloMat; halo.isPickable = false;
  const beam=B.MeshBuilder.CreateCylinder('locator',{height:1,diameter:1,tessellation:40,cap:B.Mesh.NO_CAP},scene);
  const fade=new B.DynamicTexture('fade',{width:64,height:256},scene,false),fc=fade.getContext(),g=fc.createLinearGradient(0,0,0,256);
  g.addColorStop(0,'rgba(0,230,255,.08)');g.addColorStop(.7,'rgba(0,215,255,.35)');g.addColorStop(1,'rgba(0,207,255,.62)');
  fc.fillStyle=g;fc.fillRect(0,0,64,256);fade.hasAlpha=true;fade.update();
  beam.material=mat('locator-light','#ffffff',.82);beam.material.disableLighting=true;beam.material.diffuseColor=B.Color3.Black();beam.material.emissiveColor=C("#00b8f4");beam.material.opacityTexture=fade;beam.material.backFaceCulling=false;
  const selection=B.MeshBuilder.CreateTorus('focus',{diameter:1,thickness:.077,tessellation:48},scene);
  const rim=B.MeshBuilder.CreateTorus('rim',{diameter:1.105,thickness:.055,tessellation:48},scene);
  const panel=B.MeshBuilder.CreateBox('access-panel',{width:2.8,height:.055,depth:2},scene);
  const lightMat=mat('cyan','#00dafa');lightMat.emissiveColor=C('#00bcf6');
  selection.material=lightMat;rim.material=mat('edge','#005873');panel.material=mat('panel','#00dafa',.37);panel.material.emissiveColor=C('#008ad0');
  const selectedLabel=textPlane('',8);
  for(const mesh of [beam,selection,rim,panel,selectedLabel]){mesh.isPickable=false;mesh.renderingGroupId=1}
  selectedLabel.renderingGroupId=2;selectedLabel.material.emissiveTexture=selectedLabel.material.diffuseTexture;selectedLabel.material.disableLighting=true;
  const flow=[],sparks=[],sparkMat=mat('trace','#a2fcff');sparkMat.emissiveColor=C('#59e9ff');
  function drawFlow(t){
    for(let i=0;i<flow.length;i++){
      const c=flow[i];let len=((t*.003+i*1.7)%c.length);
      for(const [a,b,n] of c.segs){if(len<=n){B.Vector3.LerpToRef(a,b,len/n,sparks[i].position);break}len-=n}
    }
  }
  function marker(t){
    const d=byId[state.selected],s=2*Math.tan(camera.fov/2)*B.Vector3.Distance(camera.position,selection.position)/Math.max(engine.getRenderHeight(),1);
    const pulse=reducedMotion?0:Math.sin(t*.003),diam=Math.max(d.kind==='hub'?3:1.68,35*s),h=Math.max(2.4,Math.min(7,85*s));
    const y=selection.position.y;
    rim.scaling.setAll(diam);selection.scaling.setAll(diam);
    beam.scaling.set(diam*.83,h,diam*.83);beam.position.set(d.x,y+h/2,d.y);beam.material.alpha=.78+.14*pulse;
    selection.material.emissiveColor=C('#00c4ed').scale(.88+.12*pulse);
    const offset=camera.getDirection(B.Axis.Y).scale(Math.max(27*s,diam*.72));
    selectedLabel.position.copyFrom(selection.position).addInPlace(offset);
    selectedLabel.position.y+=Math.min(h*.78,88*s);
    selectedLabel.scaling.setAll(s*(d.kind==='hub'?148:120)/8);
  }
  function cable(d, u, field, category, points) {
    const material = mat('cable-' + field + '-' + d.id, '#619d92'); material.emissiveColor = new B.Color3(.1, .1, .1);
    const mesh = B.MeshBuilder.CreateTube('route-' + field + '-' + d.id + '-' + category, { path: points.map(p => new B.Vector3(...p)), radius: category === 'wifi' ? .045 : .065, tessellation: 4, updatable: true }, scene);
    mesh.material = material; mesh.isPickable = false; cables.push({ d, u, field, category, points, mesh, material });
  }
  for (const d of equipment) for (const field of ['up', 'power']) {
    const u = byId[d[field]]; if (!u) continue;
    if (field === 'up' && d.wifi) {
      for (let i = 0; i < 12; i += 2) {
        const lerp = t => [d.x + (u.x - d.x) * t, d.h + (u.h - d.h) * t, d.y + (u.y - d.y) * t];
        cable(d, u, field, 'wifi', [lerp(i / 12), lerp((i + 1) / 12)]);
      }
    } else if (d.kind === 'ap') {
      cable(d, u, field, 'ceiling', [[d.x, d.h, d.y], [d.x, 3.8, 7], [u.x, 3.8, 7], [u.x, u.h, u.y]]);
    } else {
      const trunk = d.kind === 'hub' && field === 'up', level = field === 'power' ? -1.4 : trunk ? -.9 : -.45;
      cable(d, u, field, field === 'power' ? 'power' : 'lan', [[d.x, d.h, d.y], [d.x, level, d.y], [d.x, level, u.y], [u.x, level, u.y], [u.x, u.h, u.y]]);
    }
  }
  function home() {
    camera.setTarget(new B.Vector3(87, 0, 22)); camera.radius = 115;
    camera.alpha = -Math.PI / 2.35; camera.beta = state.iso ? 1.08 : .025;
  }
  function focus(id) { const d = byId[id]; if (!d) return; camera.setTarget(new B.Vector3(d.x, height(d.h), d.y + (d.kind === 'hub' ? 3 : 0))); camera.radius = d.kind === 'pc' ? 17 : ['tap','outlet'].includes(d.kind) ? 23 : 36; }
  function update() {
    const related = {};
    for (const field of ['up', 'power']) {
      related[field] = new Set(equipment.filter(d => chain(d.id, field).includes(state.selected)).map(d => d.id).concat(chain(state.selected, field)));
    }
    floorMat.diffuseTexture=state.decor?carpet:null;
    floorMat.alpha=state.floor?(state.decor ? .39 : .13):1;
    decor.forEach(m=>m.setEnabled(state.decor&&!state.underOnly));
    flow.length=0;
    const showArchitecture = !state.underOnly;
    structure.forEach(m => m.setEnabled(showArchitecture)); floor.setEnabled(showArchitecture);
    for (const n of nodes) {
      if (n.model) {
        n.mesh.position.set(n.d.x, n.d.modelY, n.d.y);
        n.mesh.setEnabled(visible(n.d) && !state.underOnly);
        const tint = C(color(n.d)), needsPatch = n.d.patch === 'missing', marked = affected(n.d) || needsPatch;
        for (const { material, baseColor } of n.materials) {
          material.alpha = matches(n.d) ? 1 : .12;
          const displayedColor = needsPatch && !affected(n.d) ? tint : marked ? B.Color3.Lerp(baseColor, tint, .75) : baseColor;
          if ('albedoColor' in material) material.albedoColor = displayedColor;
          else material.diffuseColor = displayedColor;
          material.emissiveColor = tint.scale(needsPatch ? .32 : n.d.id === state.selected ? .22 : marked ? .12 : 0);
        }
        continue;
      }
      n.mesh.position.set(n.d.x, height(n.d.h) - (n.base ? .28 : 0), n.d.y);
      n.material.diffuseColor = C(color(n.d)); n.material.emissiveColor = n.d.id === state.selected ? C(color(n.d)).scale(.35) : B.Color3.Black();
      n.material.alpha = matches(n.d) ? 1 : .1;
      n.mesh.setEnabled(visible(n.d) && (!state.underOnly || n.d.h < 0));
    }
    for (const p of patchMarkers) p.mesh.setEnabled(!state.underOnly && matches(p.d));
    for (const l of labels) { l.mesh.position.set(l.d.x, height(l.d.h) + 1.4, l.d.y); l.mesh.setEnabled(l.wanted=l.d.id!==state.selected && visible(l.d) && matches(l.d) && (!state.underOnly || l.d.h < 0) && (!['tap','outlet','circuit'].includes(l.d.kind) || l.d.id===state.selected || related.power.has(l.d.id))); }
    for (const c of cables) {
      const enabled = state.layers[c.category] && (c.field !== 'power' || state.layers.power) && (state.floor || c.category === 'ceiling' || c.category === 'wifi') && (!state.underOnly || !['wifi','ceiling'].includes(c.category));
      c.mesh.setEnabled(!!enabled);
      if (!enabled) continue;
      const highlight = related[c.field].has(c.d.id) && related[c.field].has(c.u.id), fault = c.field === 'up' && affected(c.d);
      const hex = c.field === 'power' ? (color(c.u)==='#d94037' && ['tap','outlet','circuit','ups'].includes(c.u.kind) ? '#d94037' : '#b38d58') : fault ? '#e55243' : '#439d8b';
      c.material.diffuseColor = C(hex); c.material.emissiveColor = C(hex).scale(highlight ? .53 : .08); c.material.alpha = highlight || fault ? 1 : .12;
      if(highlight && c.category!=='wifi' && flow.length<40 && !reducedMotion){
        if(!c.segs){
          const path=c.points.map(p=>new B.Vector3(...p));c.length=0;c.segs=[];
          for(let j=1;j<path.length;j++){const n=B.Vector3.Distance(path[j-1],path[j]);if(n>.001){c.segs.push([path[j-1],path[j],n]);c.length+=n}}
        }
        if(c.length) flow.push(c);
      }
    }
    while(sparks.length<flow.length){
      const m=B.MeshBuilder.CreateSphere('signal',{diameter:.24,segments:6},scene);m.material=sparkMat;m.isPickable=false;sparks.push(m);
    }
    sparks.forEach((m,i)=>m.setEnabled(i<flow.length));
    const d=byId[state.selected],active=visible(d)&&(!state.underOnly||d.h<0);
    selection.position.set(d.x,state.underOnly?d.h+.27:Math.max(.14,d.h+.32),d.y);rim.position.copyFrom(selection.position);
    for(const m of [selection,rim,beam,selectedLabel])m.setEnabled(active);
    panel.setEnabled(active&&d.kind==='hub'&&!state.underOnly);panel.position.set(d.x,.08,d.y);
    selectedLabel.material.diffuseTexture.drawText(d.id+(d.panel?'  /  '+d.panel:''),null,65,'bold 50px sans-serif','#9dffff','#003c50',true);
    halo.position.set(byId['HUB-A'].x, height(byId['HUB-A'].h), byId['HUB-A'].y); halo.setEnabled(state.failed);
    document.getElementById('mapnote').textContent = '左ドラッグ：回転 / 右ドラッグ：移動 / ホイール：拡大。' + (modelStatus.pending ? '3Dモデルを読み込み中…' : modelStatus.errors.length ? '一部の3Dモデルを読み込めませんでした。' : '水色の柱は選択中の機器です。') + ' 配線は登録位置で表示（デモ用の経路）。';
    engine.resize();
  }
  async function loadModels(file, kind) {
    try {
      const result = await B.SceneLoader.ImportMeshAsync('', './models/', file, scene);
      const source = result.meshes[0]; source.setEnabled(false);
      if (kind === 'desk') {
        for (const d of OFFICE_LAYOUT.desk) {
          const root = source.clone('desk-model-' + d.id, null, false);
          root.scaling.set(1.2, 1.2, .94); root.position.set(d.x, d.y, d.z);
          root.rotate(B.Axis.Y, d.rt, B.Space.WORLD); root.setEnabled(!state.underOnly);
          root.getChildMeshes().forEach(m => m.isPickable = false); structure.push(root);
        }
        for (const mesh of deskProxies) { structure.splice(structure.indexOf(mesh), 1); mesh.dispose(); }
      } else {
        for (const d of equipment.filter(d => d.kind === 'pc' && d.modelType === kind)) {
          const root = source.clone('pc-model-' + d.id, null, false), materials = [], materialMap = new Map();
          root.rotate(B.Axis.Y, d.rotation, B.Space.WORLD); root.metadata = { id: d.id };
          root.getChildMeshes().forEach(mesh => {
            mesh.metadata = { id: d.id }; mesh.isPickable = true;
            if (!mesh.material) return;
            if (!materialMap.has(mesh.material)) {
              const material = mesh.material.clone('model-material-' + d.id + '-' + mesh.material.name);
              const baseColor = (material.albedoColor || material.diffuseColor || B.Color3.White()).clone();
              materialMap.set(mesh.material, material); materials.push({ material, baseColor });
            }
            mesh.material = materialMap.get(mesh.material);
          });
          for (let i = nodes.length - 1; i >= 0; i--) if (nodes[i].d.id === d.id) { nodes[i].mesh.dispose(); nodes.splice(i, 1); }
          nodes.push({ d, mesh: root, materials, model: true }); root.setEnabled(true);
        }
      }
      modelStatus.loaded.push(file);
    } catch (error) { modelStatus.errors.push({ file, message: error.message }); }
    finally { modelStatus.pending--; update(); }
  }
  let pressedDevice = null;
  scene.onPointerObservable.add(info => {
    if (info.type === B.PointerEventTypes.POINTERDOWN) {
      pressedDevice = info.event.button === 0 ? info.pickInfo?.pickedMesh?.metadata?.id : null;
    }
    if (info.type === B.PointerEventTypes.POINTERTAP) {
      if (pressedDevice) {
        selectDevice(pressedDevice, false);
      }
      pressedDevice = null;
    }
  });
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  engine.runRenderLoop(() => {
    if (!reducedMotion) halo.scaling.setAll(1 + .06 * Math.sin(performance.now() / 450));
    const now=performance.now();marker(now);drawFlow(now);
    // Keep labels readable without letting nearby AP labels cover the selected PC.
    const screenScale = 2 * Math.tan(camera.fov / 2) / engine.getRenderHeight();
    const viewport=camera.viewport.toGlobal(engine.getRenderWidth(),engine.getRenderHeight());
    const project=m=>B.Vector3.Project(m.position,B.Matrix.IdentityReadOnly,scene.getTransformMatrix(),viewport);
    const occupied=selectedLabel.isEnabled()?[project(selectedLabel)]:[];
    for (const l of labels) {
      if(!l.wanted)continue;
      const p=project(l.mesh);
      const show=p.z>0&&p.z<1&&!occupied.some(q=>Math.abs(q.x-p.x)<141&&Math.abs(q.y-p.y)<30);
      if(l.mesh.isEnabled()!==show)l.mesh.setEnabled(show);
      if(!show)continue;
      occupied.push(p);
      const distance = B.Vector3.Distance(camera.position, l.mesh.position);
      l.mesh.scaling.setAll(Math.max(.02, screenScale * distance * 108 / 9));
    }
    scene.render();
  });
  new ResizeObserver(() => engine.resize()).observe(canvas.parentElement);
  home(); focus('HUB-A');
  const modelsReady = Promise.all([loadModels('officeDesk3.glb', 'desk'), loadModels('nootbookpcL.glb', '1'), loadModels('desktoppcL.glb', '2')]);
  return { update, focus, home, ready: true, scene, camera, nodes, cables, guides, modelStatus, modelsReady };
};
