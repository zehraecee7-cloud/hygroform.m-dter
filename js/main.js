import * as THREE from 'three';
import { GestureEngine } from './gestures.js';
import { HandTrackingController } from './hand-tracking.js';
import { Locomotion } from './locomotion.js';
import { DesktopHands } from './desktop-hands.js';
import { XRManager } from './xr-manager.js';

const $ = id => document.getElementById(id);
const viewport = $('viewport');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111d26);
scene.fog = new THREE.Fog(0x111d26, 28, 100);
const camera = new THREE.PerspectiveCamera(68, 1, 0.05, 500);
scene.add(camera);
camera.position.set(0, 1.6, 9); camera.lookAt(0, 1.4, 0);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local'); // XRManager promotes to local-floor when the session supports it
viewport.appendChild(renderer.domElement);

// The original 1:70 model is authored at model scale then enlarged x70 to provide a life-size walk-through.
// Quest tracking is already in physical metres and is never divided/multiplied by 70.
const worldRoot = new THREE.Group(); worldRoot.name = 'life-size-architecture-world'; worldRoot.scale.setScalar(70); scene.add(worldRoot);
const room = new THREE.Group(); roomRootSetup(); worldRoot.add(room);
function material(color, roughness=.82) { return new THREE.MeshStandardMaterial({ color, roughness }); }
function addBox(parent, size, pos, mat, cast=true) {
  const source = 1 / 70;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size.map(v => v * source)), mat);
  mesh.position.set(...pos.map(v => v * source)); mesh.castShadow=cast;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function roomRootSetup() {
  const ground = addBox(room, [12,.12,18], [0,-.06,0], material(0x9aa49a));
  const wallMat=material(0xd8d7cf), dark=material(0x53636b), glass=new THREE.MeshStandardMaterial({color:0x7daeb0,roughness:.2,metalness:.15,transparent:true,opacity:.55});
  addBox(room,[12,3.1,.18],[0,1.55,-9],wallMat);addBox(room,[.18,3.1,18],[-6,1.55,0],wallMat);addBox(room,[.18,3.1,18],[6,1.55,0],wallMat);
  // Split back wall creates a clearly readable doorway.
  addBox(room,[4.2,3.1,.18],[-3.9,1.55,9],wallMat);addBox(room,[4.2,3.1,.18],[3.9,1.55,9],wallMat);addBox(room,[3.6,.65,.18],[0,2.78,9],wallMat);
  // Windows / glazed internal wall and contrasting panels.
  addBox(room,[.12,2.4,.08],[0,1.5,-8.82],glass,false);addBox(room,[.14,1.1,.3],[-3.2,.55,-2],dark);addBox(room,[.14,1.1,.3],[3.2,.55,-2],dark);
  // Door leafs and thresholds.
  addBox(room,[1.55,2.3,.09],[-1.05,1.15,8.82],material(0x6a5545));addBox(room,[1.55,2.3,.09],[1.05,1.15,8.82],material(0x6a5545));
  // Furniture and objects at varied heights.
  addBox(room,[2.2,.08,.9],[-2.8,.82,-2],material(0xb69a72));addBox(room,[.08,.8,.08],[-3.7,.4,-2.35],dark);addBox(room,[.08,.8,.08],[-1.9,.4,-2.35],dark);
  addBox(room,[1.3,.45,1.1],[2.8,.23,-1.5],material(0x6f8b83));addBox(room,[.8,1.6,.8],[2.6,.8,2.5],material(0xc49c6e));
  addBox(room,[.65,.65,.65],[-4.6,.325,3.5],material(0x8a9eb4));addBox(room,[.65,1.25,.65],[-3.6,.625,3.5],material(0xb1a18c));
  // Scale reference: 1.70 m human silhouette proxy and 1 m calibration posts.
  const person = new THREE.Group();person.position.set(-4.5,0,-5.8);
  person.scale.setScalar(1/70); person.position.set(-4.5/70,0,-5.8/70);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.19,.23,1.05,12),material(0x344b5b));body.position.y=.85;person.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.13,16,12),material(0xd7b79c));head.position.y=1.48;person.add(head);room.add(person);
  const postMat=material(0x65c4a3);
  for(let i=0;i<4;i++){addBox(room,[.07,1,.07],[-5.2+i*.55, .5, -6.8],postMat,false);}
  // Ground grid and directional chevrons.
  const grid = new THREE.GridHelper(18/70,36,0x5e8490,0x31434f);grid.position.y=.006/70;room.add(grid);
  for(let z=-7;z<=7;z+=2){const arrow=new THREE.Mesh(new THREE.ConeGeometry(.16/70,.45/70,3),material(0x8de0c2));arrow.rotation.x=Math.PI/2;arrow.position.set(0,.04/70,z/70);room.add(arrow);}
  const ambient=new THREE.HemisphereLight(0xc9e5ef,0x58635b,2.0);scene.add(ambient);
  const sun=new THREE.DirectionalLight(0xffe8c5,2.6);sun.position.set(-5,9,4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
}

// Lightweight in-headset status panel, parented to the tracked camera (no DOM overlay required).
const vrHudCanvas=document.createElement('canvas');vrHudCanvas.width=512;vrHudCanvas.height=128;
const vrHudCtx=vrHudCanvas.getContext('2d');
const vrHudTexture=new THREE.CanvasTexture(vrHudCanvas);
const vrHudSprite=new THREE.Sprite(new THREE.SpriteMaterial({map:vrHudTexture,transparent:true,depthTest:false}));
vrHudSprite.position.set(0,-.48,-1.35);vrHudSprite.scale.set(.82,.205,1);vrHudSprite.visible=false;camera.add(vrHudSprite);
let vrHudCurrent='';
function drawVrHud(title='HANDS NOT DETECTED'){
  if(title===vrHudCurrent)return;
  vrHudCurrent=title;
  vrHudCtx.clearRect(0,0,512,128);vrHudCtx.fillStyle='rgba(8,17,24,.78)';vrHudCtx.strokeStyle='rgba(165,229,207,.85)';vrHudCtx.lineWidth=2;
  vrHudCtx.beginPath();vrHudCtx.roundRect(4,4,504,120,18);vrHudCtx.fill();vrHudCtx.stroke();
  vrHudCtx.fillStyle='#a5e5cf';vrHudCtx.font='bold 19px sans-serif';vrHudCtx.fillText('WEBXR  /  HAND LOCOMOTION',24,43);
  vrHudCtx.fillStyle='#ffffff';vrHudCtx.font='bold 28px sans-serif';vrHudCtx.fillText(title,24,88);vrHudTexture.needsUpdate=true;
}
drawVrHud();

const gestureEngine = new GestureEngine({pressThreshold:.34,releaseThreshold:.48});
const handTracking = new HandTrackingController(gestureEngine);
const locomotion = new Locomotion({camera,worldRoot,onUpdate: updateMotionDebug});
let desktopHands = null, xrManager = null, activeMode = 'desktop', lastTime = performance.now(), frames=0, fpsStart=performance.now();
let latestMotion = {walkSpeed:0,turnSpeed:0};

// Desktop VR-view preview: the main viewport is the same first-person camera
// used as the base pose when Enter VR is pressed. Drag to look; WASD to move.
let previewCameraEnabled = true;
let previewDragging = false;
let previewPointer = {x:0,y:0};
let previewYaw = 0, previewPitch = 0;
const previewButton = $('previewCameraBtn');
const previewHint = $('previewHint');
function syncPreviewAngles(){
  const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
  previewYaw = euler.y; previewPitch = euler.x;
}
function applyPreviewLook(dx,dy){
  previewYaw -= dx * 0.004;
  previewPitch -= dy * 0.004;
  previewPitch = THREE.MathUtils.clamp(previewPitch, -1.35, 1.35);
  camera.rotation.order = 'YXZ';
  camera.rotation.set(previewPitch, previewYaw, 0);
}
previewButton.addEventListener('click',()=>{
  previewCameraEnabled = !previewCameraEnabled;
  previewButton.classList.toggle('active', previewCameraEnabled);
  previewButton.textContent = `Preview Camera: ${previewCameraEnabled?'ON':'OFF'}`;
  previewHint.textContent = previewCameraEnabled ? 'Drag to look around · WASD to move · This is the starting view for Enter VR' : 'Camera look controls paused. Turn Preview Camera ON to look around.';
});
const previewSurface = $('viewport');
previewSurface.addEventListener('pointerdown',e=>{
  if(!previewCameraEnabled || activeMode==='xr') return;
  previewDragging=true; previewPointer={x:e.clientX,y:e.clientY}; previewSurface.setPointerCapture?.(e.pointerId);
});
previewSurface.addEventListener('pointermove',e=>{
  if(!previewDragging || !previewCameraEnabled || activeMode==='xr') return;
  const dx=e.clientX-previewPointer.x, dy=e.clientY-previewPointer.y;
  previewPointer={x:e.clientX,y:e.clientY}; applyPreviewLook(dx,dy);
});
const stopPreviewDrag=()=>{previewDragging=false;};
previewSurface.addEventListener('pointerup',stopPreviewDrag);
previewSurface.addEventListener('pointercancel',stopPreviewDrag);
$('resetViewBtn').addEventListener('click',()=>{
  camera.position.set(0,1.6,9); camera.rotation.order='YXZ'; camera.rotation.set(0,0,0); camera.lookAt(0,1.4,0); syncPreviewAngles();
  setStatus('VR preview camera returned to its initial viewpoint.');
});

function updateMotionDebug(data){latestMotion=data;$('walkSpeed').textContent=`${data.walkSpeed.toFixed(2)} m/s`;$('turnSpeed').textContent=`${Math.round(data.turnSpeed*180/Math.PI)}°/s`;}
function showGesture(snapshot){
  locomotion.setGesture(snapshot);
  $('activeHand').textContent=snapshot.handedness||'—';
  $('activePinch').textContent=snapshot.gesture ? snapshot.gesture.toUpperCase() : 'NONE';
  const hudText=snapshot.gesture ? snapshot.gesture.toUpperCase().replace('WALK','WALK FORWARD').replace('RIGHT','TURN RIGHT').replace('LEFT','TURN LEFT') : 'HANDS NOT DETECTED';
  $('vrHudGesture').textContent=hudText;drawVrHud(hudText);
}
function handleHands(hands,source=activeMode){
  const snapshot=handTracking.update(hands,source);
  showGesture(snapshot);
  if(!snapshot.handedness) $('activeHand').textContent=hands[0]?.handedness || '—';
  $('trackingState').textContent=hands.length ? `${hands.length} HAND${hands.length>1?'S':''}` : 'NO HANDS';
}
function setStatus(message){$('statusMessage').textContent=message;}

xrManager = new XRManager({ renderer, onHands:handleHands, onState:state=>{$('xrState').textContent=state;}, onMessage:setStatus });
desktopHands = new DesktopHands({video:$('handVideo'),canvas:$('handCanvas'),onHands:hands=>handleHands(hands,'desktop'),onStatus:message=>{setStatus(message);$('cameraState').textContent=message.toLowerCase().includes('active')?'ON':'OFF';}});

$('startCameraBtn').addEventListener('click', async ()=>{
  if(activeMode==='xr'){setStatus('Exit VR before starting desktop camera.');return;}
  $('startCameraBtn').disabled=true;
  try{await desktopHands.start();$('stopCameraBtn').disabled=false;$('videoPlaceholder').style.display='none';$('trackingState').textContent='WAITING FOR HANDS';}
  catch(error){setStatus(error.message);desktopHands.stop();$('startCameraBtn').disabled=false;$('stopCameraBtn').disabled=true;}
});
$('stopCameraBtn').addEventListener('click',()=>{desktopHands.stop();gestureEngine.reset();handleHands([]);$('startCameraBtn').disabled=false;$('stopCameraBtn').disabled=true;$('videoPlaceholder').style.display='grid';$('cameraState').textContent='OFF';});
$('enterVrBtn').addEventListener('click',async()=>{
  if(xrManager.session){
    try{await xrManager.exit();}catch(error){setStatus(`Could not end XR session: ${error.message}`);}
    return;
  }
  $('enterVrBtn').disabled=true;
  try{
    if(desktopHands.running) desktopHands.stop();
    $('startCameraBtn').disabled=false;$('stopCameraBtn').disabled=true;$('videoPlaceholder').style.display='grid';
    await xrManager.enter();activeMode='xr';locomotion.setMode(true);$('xrHudMode').textContent='QUEST NATIVE HAND TRACKING';
  }catch(error){setStatus(error.message);}
  finally{$('enterVrBtn').disabled=false;}
});
$('resetBtn').addEventListener('click',()=>{
  if(activeMode==='desktop'){camera.position.set(0,1.6,9);camera.rotation.order='YXZ';camera.rotation.set(0,0,0);camera.lookAt(0,1.4,0);syncPreviewAngles();}
  worldRoot.position.set(0,0,0);worldRoot.rotation.set(0,0,0);handTracking.reset();locomotion.reset();showGesture(handTracking.engine.snapshot());setStatus('Position reset.');
});

renderer.xr.addEventListener('sessionstart',()=>{activeMode='xr';locomotion.setMode(true);$('xrState').textContent='ACTIVE';$('enterVrBtn').textContent='Exit VR';$('vrHud').style.display='flex';vrHudSprite.visible=true;previewHint.textContent='VR session active · Head movement is now controlled by Quest 3 tracking.';});
renderer.xr.addEventListener('sessionend',()=>{activeMode='desktop';locomotion.setMode(false);handTracking.reset();showGesture(handTracking.engine.snapshot());$('xrState').textContent='INACTIVE';$('enterVrBtn').textContent='Enter VR';$('enterVrBtn').disabled=false;$('vrHud').style.display='none';$('vrHudMode').textContent='HAND TRACKING';vrHudSprite.visible=false;worldRoot.position.set(0,0,0);previewHint.textContent='Drag to look around · WASD to move · This is the starting view for Enter VR';});

// Desktop keyboard fallback is intentionally only for development diagnostics.
const keys=new Set();window.addEventListener('keydown',e=>{keys.add(e.key.toLowerCase());});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
function updateKeyboard(dt){if(activeMode!=='desktop'||desktopHands.running)return;const d=dt;const dir=new THREE.Vector3();camera.getWorldDirection(dir);dir.y=0;dir.normalize();if(keys.has('w'))camera.position.addScaledVector(dir,1.5*d);if(keys.has('s'))camera.position.addScaledVector(dir,-1.5*d);if(keys.has('a'))camera.rotation.y+=1.2*d;if(keys.has('d'))camera.rotation.y-=1.2*d;}

function animate(){
  const now=performance.now(),dt=Math.min((now-lastTime)/1000,.05);lastTime=now;
  const xrCamera=renderer.xr.isPresenting?renderer.xr.getCamera(camera):null;
  if(renderer.xr.isPresenting){
    const frame=renderer.xr.getFrame();
    if(frame){const hands=xrManager.readHands(frame);handleHands(hands,'xr');$('trackingState').textContent=hands.length?`${hands.length} HAND${hands.length>1?'S':''}`:(xrManager.handTrackingAvailable===false?'HAND API UNAVAILABLE':'NO XR HAND DATA');}
  } else updateKeyboard(dt);
  locomotion.update(dt,xrCamera);
  frames++;if(now-fpsStart>=1000){$('fpsValue').textContent=String(Math.round(frames*1000/(now-fpsStart)));frames=0;fpsStart=now;}
  renderer.render(scene,camera);
}
renderer.setAnimationLoop(animate);

const resizeObserver=new ResizeObserver(()=>{const w=viewport.clientWidth,h=viewport.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);});
resizeObserver.observe(viewport);
window.addEventListener('beforeunload',()=>{desktopHands.stop();xrManager.exit().catch(()=>{});resizeObserver.disconnect();renderer.dispose();});
