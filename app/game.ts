import * as THREE from 'three';
import {createCharacter,type Accessory,type Emote,type HairStyle,type HatStyle} from './character';
import {createLbsScene} from './lbs-scene';
import {BUILDING_DOORS,MISSION_STEPS,ZONE_LAYOUTS,unlockedZones,type MissionId,type ZoneId} from './lbs-layout';
import {findRoute,isWalkable,type Point} from './movement';
import {groundHeight} from './terrain';
import {vehicleTouchesCampus} from './road-graph';
import {createTraffic} from './traffic';
import {play} from './audio';
import {brakeGeometry, vehicleGeometry} from './vehicles';

export type Preferences={mode:'keys'|'pointer';running:boolean;color:string;skin:string;hair:HairStyle;hairColor:string;bottom:string;hat:HatStyle;accessory:Accessory;reduced:boolean;zoom:number;muted:boolean;volume:number};
export type GameInput={keys:Set<string>;preferences:Preferences;paused:boolean;overview?:boolean;covered?:boolean;emote?:Emote;lomeMinutes?:number};
export type GameState={zone:ZoneId;stepIndex:number;totalSteps:number;stepId:MissionId|null;canInteract:boolean;completed:boolean;unlocked:ZoneId[];guiding:boolean;dashReady:boolean;gifts:number;giftHere:boolean};
export const DASH_MS=650;
export const DASH_COOLDOWN_MS=2500;
export function beginDash(now:number){return {until:now+DASH_MS,readyAt:now+DASH_COOLDOWN_MS};}
export function isDashReady(now:number,readyAt:number){return now>=readyAt;}

export type RemotePeer={id:string;name:string;x:number;z:number;rot:number;color:string;skin:string;hair:HairStyle;hairColor:string;bottom:string;hat:HatStyle;accessory:Accessory;emote:Emote};
export function createGame(host:HTMLDivElement,input:GameInput,onState:(state:GameState)=>void,mission?:{initialStep:number;onProgress:(step:number)=>void;collected?:ZoneId[];onGift?:(zones:ZoneId[])=>void;onCue?:(cue:'dash'|'interact'|'gift')=>void;onPose?:(pose:{x:number;z:number;rot:number})=>void}){
 const compactDisplay=window.matchMedia('(pointer: coarse)').matches;
 const underTest=navigator.webdriver;
 const renderer=new THREE.WebGLRenderer({antialias:!underTest,powerPreference:underTest?'low-power':'default'});
 renderer.setPixelRatio(underTest?1:Math.min(devicePixelRatio,compactDisplay?1.25:1.5));
 renderer.shadowMap.enabled=!underTest;
 if(!underTest)renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
 host.appendChild(renderer.domElement);const canvas=renderer.domElement;canvas.style.touchAction='none';
 const scene=new THREE.Scene();scene.background=new THREE.Color('#c9b7a4');scene.fog=new THREE.Fog('#d7c4b0',28,110);
 const camera=new THREE.PerspectiveCamera(48,1,.1,420);const sun=new THREE.DirectionalLight('#ffc27a',2.15);sun.position.set(-16,12,10);sun.castShadow=!underTest;if(!underTest){sun.shadow.mapSize.setScalar(compactDisplay?1024:2048);Object.assign(sun.shadow.camera,{left:-28,right:28,top:28,bottom:-28});sun.shadow.normalBias=.04;}scene.add(sun,new THREE.HemisphereLight('#ffd8c2','#6e5344',1.15),new THREE.AmbientLight('#fff1df',.28));
 const sparkleGeometry=new THREE.BufferGeometry();
 const sparkleCount=underTest?0:compactDisplay?24:48;
 const sparklePositions=new Float32Array(sparkleCount*3);
 for(let i=0;i<sparkleCount;i++){sparklePositions[i*3]=(Math.random()-.5)*24;sparklePositions[i*3+1]=1+Math.random()*6;sparklePositions[i*3+2]=(Math.random()-.5)*24;}
 sparkleGeometry.setAttribute('position',new THREE.BufferAttribute(sparklePositions,3));
 const sparkle=new THREE.Points(sparkleGeometry,new THREE.PointsMaterial({color:'#ffe7a8',size:0.16,transparent:true,opacity:.7,depthWrite:false,blending:THREE.AdditiveBlending}));
 scene.add(sparkle);
 const traffic=createTraffic(compactDisplay);
 const vehicleCap=compactDisplay?14:36;
 const personCap=compactDisplay?12:24;
 const vehicleMaterial=(color:string)=>new THREE.MeshStandardMaterial({color,roughness:.5,vertexColors:true});
 const vehicleMeshes={
  zem:new THREE.InstancedMesh(vehicleGeometry('zem'),vehicleMaterial('#e0b23a'),vehicleCap),
  car:new THREE.InstancedMesh(vehicleGeometry('car'),vehicleMaterial('#d5dbe2'),vehicleCap),
  taxi:new THREE.InstancedMesh(vehicleGeometry('taxi'),vehicleMaterial('#ffe14a'),vehicleCap),
  bus:new THREE.InstancedMesh(vehicleGeometry('bus'),vehicleMaterial('#2f6d62'),vehicleCap),
 };
 const brakes=new THREE.InstancedMesh(brakeGeometry(),new THREE.MeshBasicMaterial({color:'#ff2a22',vertexColors:true}),vehicleCap);
 Object.values(vehicleMeshes).forEach(mesh=>{mesh.count=0;mesh.frustumCulled=false;scene.add(mesh);});
 brakes.count=0;brakes.frustumCulled=false;scene.add(brakes);
 const personMesh=new THREE.InstancedMesh(new THREE.CapsuleGeometry(.16,.45,3,5),new THREE.MeshStandardMaterial({color:'#c9844a',roughness:.8}),personCap);
 personMesh.count=0;personMesh.frustumCulled=false;scene.add(personMesh);
 let lastHonk=0;
 const campus=createLbsScene(scene),avatar=createCharacter(),player=avatar.root;scene.add(player);
 const remotes=new Map<string,{avatar:ReturnType<typeof createCharacter>;label:THREE.Sprite;name:string;x:number;z:number;rot:number;tx:number;tz:number;trot:number}>();
 function nameLabel(name:string){
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=64;
  const ctx=canvas.getContext('2d')!;ctx.fillStyle='#142b32';ctx.fillRect(0,0,256,64);ctx.fillStyle='#fff8ea';ctx.font='700 28px sans-serif';ctx.textAlign='center';ctx.fillText(name.slice(0,16),128,42);
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthTest:false}));
  sprite.position.y=2.55;sprite.scale.set(1.8,.45,1);return sprite;
 }
 function setPeers(list:RemotePeer[]){
  const seen=new Set(list.map(peer=>peer.id));
  for(const [id,entry] of remotes)if(!seen.has(id)){entry.avatar.root.removeFromParent();const map=entry.label.material.map;map?.dispose();entry.label.material.dispose();remotes.delete(id);}
  for(const peer of list){
   let entry=remotes.get(peer.id);
   if(!entry||entry.name!==peer.name){
    entry?.avatar.root.removeFromParent();
    const next=createCharacter();const label=nameLabel(peer.name);next.root.add(label);scene.add(next.root);
    entry={avatar:next,label,name:peer.name,x:peer.x,z:peer.z,rot:peer.rot,tx:peer.x,tz:peer.z,trot:peer.rot};remotes.set(peer.id,entry);
   }
   entry.tx=peer.x;entry.tz=peer.z;entry.trot=peer.rot;
   entry.avatar.setAppearance({coat:peer.color,skin:peer.skin,hair:peer.hair,hairColor:peer.hairColor,bottom:peer.bottom,hat:peer.hat,accessory:peer.accessory});
   entry.avatar.animate(.016,peer.emote?0:1.2,elapsed,input.preferences.reduced,peer.emote,false);
  }
 }
 const collected=new Set<ZoneId>(mission?.collected?.filter(id=>id in ZONE_LAYOUTS)??[]);
 const giftObjects={} as Record<ZoneId,THREE.Group>;
 for(const [index,id] of (Object.keys(ZONE_LAYOUTS) as ZoneId[]).entries()){
  const gift=new THREE.Group(),point=ZONE_LAYOUTS[id].target;
  const box=new THREE.Mesh(new THREE.BoxGeometry(.42,.38,.42),new THREE.MeshStandardMaterial({color:['#c84040','#2e9384','#3263a2','#b769aa'][index],roughness:.65}));box.castShadow=true;box.position.y=.23;
  const ribbon=new THREE.Mesh(new THREE.BoxGeometry(.09,.395,.44),new THREE.MeshStandardMaterial({color:'#f7dfaa',metalness:.3,roughness:.45}));ribbon.position.y=.24;
  const bow=new THREE.Mesh(new THREE.TorusGeometry(.12,.035,6,14),ribbon.material);bow.position.y=.49;bow.rotation.x=Math.PI/2;
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(.28,16),new THREE.MeshBasicMaterial({color:'#1c2a30',transparent:true,opacity:.28,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.02;
  gift.add(box,ribbon,bow,shadow);gift.position.set(point.x,groundHeight(point.x,point.z),point.z);scene.add(gift);giftObjects[id]=gift;
 }
 const contact=new THREE.Mesh(new THREE.CircleGeometry(.42,20),new THREE.MeshBasicMaterial({color:'#1a2830',transparent:true,opacity:.35,depthWrite:false}));contact.rotation.x=-Math.PI/2;scene.add(contact);
 const ring=new THREE.Mesh(new THREE.RingGeometry(.48,.56,40),new THREE.MeshBasicMaterial({color:'#f2ca87',side:THREE.DoubleSide,transparent:true,opacity:.82}));ring.rotation.x=-Math.PI/2;ring.position.y=.015;scene.add(ring);
 const marker=new THREE.Mesh(new THREE.RingGeometry(.27,.38,40),new THREE.MeshBasicMaterial({color:'#d9584e',side:THREE.DoubleSide}));marker.rotation.x=-Math.PI/2;marker.position.y=.02;marker.visible=false;scene.add(marker);
 const objective=new THREE.Group();const objectiveRing=new THREE.Mesh(new THREE.RingGeometry(.58,.72,48),new THREE.MeshBasicMaterial({color:'#f2ca87',side:THREE.DoubleSide,transparent:true,opacity:.9}));objectiveRing.rotation.x=-Math.PI/2;const objectiveBeam=new THREE.Mesh(new THREE.CylinderGeometry(.035,.18,2.5,12,1,true),new THREE.MeshBasicMaterial({color:'#f2ca87',transparent:true,opacity:.22,side:THREE.DoubleSide}));objectiveBeam.position.y=1.25;objective.add(objectiveRing,objectiveBeam);scene.add(objective);
 const crumbGeometry=new THREE.CircleGeometry(.14,12);
 const crumbMaterial=new THREE.MeshBasicMaterial({color:'#ffd36e',transparent:true,opacity:.82});
 const breadcrumbs=Array.from({length:28},()=>{
  const crumb=new THREE.Mesh(crumbGeometry,crumbMaterial);
  crumb.rotation.x=-Math.PI/2;crumb.visible=false;scene.add(crumb);
  return crumb;
 });
 const velocity=new THREE.Vector3(),desired=new THREE.Vector3(),follow=new THREE.Vector3();
 let zone:ZoneId='facade',stepIndex=0,canInteract=false,route:Point[]=[],guiding=false,held=false,pointerId:number|null=null,lastMode=input.preferences.mode,previousAppearance='',frame=0,elapsed=0,lastPlan=0,cameraYaw=0,dashUntil=0,dashReadyAt=0,dashReady=true,dashTimer=0,lastPose=0;
 const pointer=new THREE.Vector2(),ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0),hit=new THREE.Vector3();
 const currentStep=()=>MISSION_STEPS[Math.min(stepIndex,MISSION_STEPS.length-1)];
 const state=()=>{const done=stepIndex>=MISSION_STEPS.length;onState({zone,stepIndex,totalSteps:MISSION_STEPS.length,stepId:done?null:currentStep().id,canInteract,completed:done,unlocked:unlockedZones(stepIndex),guiding,dashReady,gifts:collected.size,giftHere:!collected.has(zone)});};
 function syncObjective(){const step=currentStep(),done=stepIndex>=MISSION_STEPS.length;objective.visible=!done&&step.zone===zone;if(!done)objective.position.set(step.position.x,groundHeight(step.position.x,step.position.z)+.04,step.position.z);for(const id of Object.keys(campus.quests) as ZoneId[])campus.quests[id].visible=false;}
 function interact(){if(input.paused||input.overview||!canInteract||stepIndex>=MISSION_STEPS.length)return;clearRoute();campus.completeStep(currentStep().id);stepIndex++;mission?.onProgress(stepIndex);mission?.onCue?.('interact');canInteract=false;syncObjective();state();}
 function clearRoute(){
  route=[];
  marker.visible=false;
  if(guiding){guiding=false;state();}
 }
 function stop(){input.keys.clear();clearRoute();velocity.set(0,0,0);held=false;}
 function dash(){if(input.paused||input.overview||!dashReady)return;const now=performance.now();const timing=beginDash(now);dashUntil=timing.until;dashReadyAt=timing.readyAt;dashReady=false;state();mission?.onCue?.('dash');window.clearTimeout(dashTimer);dashTimer=window.setTimeout(()=>{dashReady=true;state();},DASH_COOLDOWN_MS);}
 function plan(){ray.setFromCamera(pointer,camera);if(!ray.ray.intersectPlane(plane,hit))return;clearRoute();route=findRoute(player.position,{x:hit.x,z:hit.z},ZONE_LAYOUTS[zone].obstacles);marker.position.set(hit.x,.02,hit.z);marker.visible=true;marker.material.color.set(route.length?'#cd5447':'#8d9699');}
 function drawGuide(){
  let previous:Point=player.position,index=0;
  if(guiding){
   for(const waypoint of route){
    const dx=waypoint.x-previous.x,dz=waypoint.z-previous.z,length=Math.hypot(dx,dz);
    for(let distance=.55;distance<length&&index<breadcrumbs.length;distance+=.85){
     const crumb=breadcrumbs[index++];
     crumb.position.set(previous.x+dx*distance/length,.03,previous.z+dz*distance/length);
     crumb.visible=true;
    }
    previous=waypoint;
   }
  }
  for(;index<breadcrumbs.length;index++)breadcrumbs[index].visible=false;
 }
 function updatePointer(e:PointerEvent){const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);}
 function pointerDown(e:PointerEvent){if(e.button!==0||input.paused||input.overview||input.preferences.mode!=='pointer')return;updatePointer(e);held=true;pointerId=e.pointerId;canvas.setPointerCapture(e.pointerId);plan();}
 function pointerMove(e:PointerEvent){if(held&&pointerId===e.pointerId)updatePointer(e);}
 function pointerUp(){held=false;pointerId=null;}
 function pointerCancel(){stop();pointerId=null;}
 canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointermove',pointerMove);canvas.addEventListener('pointerup',pointerUp);canvas.addEventListener('pointercancel',pointerCancel);canvas.addEventListener('lostpointercapture',pointerUp);
 const controls=new Set(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d','z','q','shift']);
 function down(e:KeyboardEvent){
  if(input.paused||input.overview||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey)return;
  const key=e.key.toLowerCase();
  if(key==='escape'){stop();return;}
  const target=e.target;
  const editing=target instanceof HTMLElement&&target.closest('input,select,textarea,[contenteditable="true"]');
  if(editing)return;
  if(key===' '){e.preventDefault();if(!e.repeat)dash();return;}
  const interactive=target instanceof HTMLElement&&target.closest('button,a,summary');
  if(key==='e'||(key==='enter'&&!interactive)){
   if(!e.repeat&&canInteract){e.preventDefault();interact();}
   return;
  }
  if(input.preferences.mode==='keys'&&controls.has(key)){e.preventDefault();input.keys.add(key);}
 }
 function up(e:KeyboardEvent){input.keys.delete(e.key.toLowerCase());}
 const visibility=()=>{if(document.hidden)stop();};window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',stop);document.addEventListener('visibilitychange',visibility);
 let viewW=0,viewH=0;const resize=()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h||(w===viewW&&h===viewH))return;viewW=w;viewH=h;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);};const observer=new ResizeObserver(resize);observer.observe(host);resize();
 function goToZone(next:ZoneId){if(!unlockedZones(stepIndex).includes(next))return false;stop();canInteract=false;zone=next;campus.setZone(next);for(const id of Object.keys(giftObjects) as ZoneId[])giftObjects[id].visible=id===next&&!collected.has(id);const spawn=ZONE_LAYOUTS[next].spawn;player.position.set(spawn.x,groundHeight(spawn.x,spawn.z),spawn.z);player.rotation.y=Math.PI;follow.copy(player.position);const interior=next!=='facade';scene.background=new THREE.Color(interior?'#c3cdd2':'#c9b7a4');scene.fog=new THREE.Fog(interior?'#c3cdd2':'#d7c4b0',interior?32:28,interior?70:110);sparkle.visible=!interior;personMesh.visible=!interior;Object.values(vehicleMeshes).forEach(mesh=>{mesh.visible=!interior;});brakes.visible=!interior;syncObjective();state();return true;}
 function reset(){campus.resetTasks();stepIndex=0;mission?.onProgress(0);canInteract=false;goToZone('facade');}
 function rotateCamera(direction:number){cameraYaw+=direction*Math.PI/2;stop();}
 function goToObjective(){
  if(stepIndex>=MISSION_STEPS.length)return;
  input.overview=false;
  const step=currentStep();
  if(zone!==step.zone)goToZone(step.zone);else stop();
  if(canInteract)return;
  route=findRoute(player.position,step.position,ZONE_LAYOUTS[zone].obstacles);
  guiding=route.length>0;
  state();
 }
 stepIndex=Math.min(MISSION_STEPS.length,Math.max(0,mission?.initialStep??0));
 for(const step of MISSION_STEPS.slice(0,stepIndex))campus.completeStep(step.id);
 goToZone(currentStep().zone);
 const clock=new THREE.Clock(),upAxis=new THREE.Vector3(0,1,0),cameraOffset=new THREE.Vector3();
 const cameraRay=new THREE.Raycaster();
 const cameraDesired=new THREE.Vector3(),cameraChest=new THREE.Vector3(),cameraLook=new THREE.Vector3(),cameraTorso=new THREE.Vector3(),cameraDelta=new THREE.Vector3();
 let cameraPull=1;
 function solidBetween(from:THREE.Vector3,to:THREE.Vector3,reach:number){
  const delta=cameraDelta.copy(to).sub(from);
  const length=delta.length();
  if(length<0.05||reach<=0.05)return null;
  cameraRay.set(from,delta.normalize());
  cameraRay.far=Math.min(length,reach);
  const hits=cameraRay.intersectObjects(scene.children,true);
  for(const hit of hits){
   const object=hit.object;
   if(!(object instanceof THREE.Mesh))continue;
   let node:THREE.Object3D|null=object;
   let hidden=false;
   while(node){
    if(node===player){hidden=true;break;}
    if(!node.visible){hidden=true;break;}
    node=node.parent;
   }
   if(!hidden)return hit;
  }
  return null;
 }
 let heldFrame=false,doorLock=0,enteredDoor:typeof BUILDING_DOORS[number]|null=null;
 function placeAt(x:number,z:number){player.position.set(x,groundHeight(x,z),z);follow.copy(player.position);}
 function crossDoor(next:ZoneId,x:number,z:number){if(!goToZone(next))return;placeAt(x,z);doorLock=performance.now()+700;}
 function animate(){
  frame=requestAnimationFrame(animate);
  // Slow software WebGL can take well over 40ms a frame. Catch up in fixed
  // steps so a guided walk still arrives in about real time, without one
  // huge step skipping a doorway.
  const frameDt=Math.min(clock.getDelta(),.5);
  if(input.covered||document.hidden||renderer.getContext().isContextLost())return;
  if((input.paused||input.overview)&&heldFrame)return;
  const steps=Math.max(1,Math.round(frameDt/.05));
  const dt=frameDt/steps;
  elapsed+=frameDt;const prefs=input.preferences;const now=performance.now();
  if(lastMode!==prefs.mode){stop();lastMode=prefs.mode;}const appearance=`${prefs.color}|${prefs.skin}|${prefs.hair}|${prefs.hairColor}|${prefs.bottom}|${prefs.hat}|${prefs.accessory}`;if(previousAppearance!==appearance){avatar.setAppearance({coat:prefs.color,skin:prefs.skin,hair:prefs.hair,hairColor:prefs.hairColor,bottom:prefs.bottom,hat:prefs.hat,accessory:prefs.accessory});previousAppearance=appearance;}canvas.style.cursor=prefs.mode==='pointer'?'crosshair':'default';
  if(!dashReady&&isDashReady(now,dashReadyAt)){dashReady=true;state();}
  if(input.paused||input.overview)stop();else{
   const dashing=now<dashUntil;const speed=dashing?10.5:prefs.running||input.keys.has('shift')?7.1:4.5;
   for(let step=0;step<steps;step++){
   if(held&&elapsed-lastPlan>.12){plan();lastPlan=elapsed;}desired.set(0,0,0);
   if(prefs.mode==='keys'){
    const k=input.keys,h=Number(k.has('d')||k.has('arrowright'))-Number(k.has('a')||k.has('q')||k.has('arrowleft')),v=Number(k.has('s')||k.has('arrowdown'))-Number(k.has('w')||k.has('z')||k.has('arrowup'));
    const [rightX,,rightZ]=camera.matrixWorld.elements;
    desired.set(h*rightX-v*rightZ,0,h*rightZ+v*rightX).normalize().multiplyScalar(speed);
   }
   if(desired.lengthSq())clearRoute();
   const beforeX=player.position.x,beforeZ=player.position.z,obstacles=ZONE_LAYOUTS[zone].obstacles;
   if(route.length){
    // Follow the collision-tested segment directly, without inertia cutting a corner.
    const target=route[0],dx=target.x-beforeX,dz=target.z-beforeZ,distance=Math.hypot(dx,dz);
    const fraction=distance===0?1:Math.min(1,speed*dt/distance);
    const nx=beforeX+dx*fraction,nz=beforeZ+dz*fraction;
     if(isWalkable(nx,nz,obstacles)){
     player.position.set(nx,groundHeight(nx,nz),nz);
     if(fraction===1){route.shift();if(!route.length)clearRoute();}
    }else clearRoute();
    velocity.set(0,0,0);
   }else{
    velocity.lerp(desired,1-Math.exp(-dt*(desired.lengthSq()?11:17)));
    const nx=beforeX+velocity.x*dt,nz=beforeZ+velocity.z*dt;
    if(isWalkable(nx,beforeZ,obstacles))player.position.x=nx;else velocity.x=0;
    if(isWalkable(player.position.x,nz,obstacles))player.position.z=nz;else velocity.z=0;
    player.position.y=groundHeight(player.position.x,player.position.z);
   }
   const actualX=player.position.x-beforeX,actualZ=player.position.z-beforeZ,moving=Math.hypot(actualX,actualZ)/Math.max(dt,.0001);
   if(!collected.has(zone)){const gift=ZONE_LAYOUTS[zone].target;if(Math.hypot(player.position.x-gift.x,player.position.z-gift.z)<.85){collected.add(zone);giftObjects[zone].visible=false;mission?.onGift?.([...collected]);mission?.onCue?.('gift');state();}}
   if(moving>.05){const angle=Math.atan2(actualX,actualZ),delta=Math.atan2(Math.sin(angle-player.rotation.y),Math.cos(angle-player.rotation.y));player.rotation.y+=delta*(1-Math.exp(-dt*14));}
   avatar.animate(dt,moving,elapsed,prefs.reduced,input.emote??null,dashing);
   if(mission?.onPose&&now-lastPose>120){lastPose=now;mission.onPose({x:player.position.x,z:player.position.z,rot:player.rotation.y});}
   if(stepIndex<MISSION_STEPS.length){const step=currentStep(),near=step.zone===zone&&Math.hypot(player.position.x-step.position.x,player.position.z-step.position.z)<1.65;if(near!==canInteract){canInteract=near;state();}}
   }
   if(now>doorLock){
    if(zone==='facade'){
     const door=BUILDING_DOORS.find(entry=>Math.hypot(player.position.x-entry.x,player.position.z-entry.z)<1.15);
     if(door){enteredDoor=door;crossDoor(door.zone,door.inside.x,door.inside.z);}
    }else if(player.position.z>9.15){
     const back=enteredDoor??BUILDING_DOORS.find(entry=>entry.zone===zone)??BUILDING_DOORS[0];
     enteredDoor=null;crossDoor('facade',back.x,back.z+1.7);
    }
   }
  }
  if(!prefs.reduced){const sparkles=sparkleGeometry.attributes.position as THREE.BufferAttribute;for(let i=0;i<sparkleCount;i++){let y=sparkles.getY(i)-frameDt*.2;if(y<0.6)y=8;sparkles.setY(i,y);}sparkles.needsUpdate=true;}
  if(!input.paused&&!input.overview){
  const flow=traffic.step(frameDt,player.position,(input.lomeMinutes??new Date().getUTCHours()*60+new Date().getUTCMinutes()));
  const dummy=new THREE.Object3D();
  const counts={zem:0,car:0,taxi:0,bus:0};
  let brakeCount=0;
  let campusCars=0;
  for(const item of flow.vehicles){
    if(vehicleTouchesCampus(item.x,item.z,item.rot))campusCars++;
    if(item.kind==='person')continue;
    const mesh=vehicleMeshes[item.kind];
    const index=counts[item.kind]++;
    dummy.position.set(item.x,groundHeight(item.x,item.z),item.z);
    dummy.rotation.set(0,item.rot,0);
    dummy.scale.set(1,1,1);
    dummy.updateMatrix();
    mesh.setMatrixAt(index,dummy.matrix);
    if(Math.hypot(item.x-player.position.x,item.z-player.position.z)<1.6){
      const away=Math.atan2(player.position.x-item.x,player.position.z-item.z);
      const nx=player.position.x+Math.sin(away)*.4,nz=player.position.z+Math.cos(away)*.4;
      if(isWalkable(nx,nz,ZONE_LAYOUTS[zone].obstacles)){player.position.x=nx;player.position.z=nz;velocity.multiplyScalar(.2);}
    }
    if(item.stopped){
      const rear=item.kind==='zem' ? 0.9 : item.kind==='bus' ? 1.45 : 1.2;
      dummy.position.set(item.x-Math.sin(item.rot)*rear,groundHeight(item.x,item.z)+.55,item.z-Math.cos(item.rot)*rear);
      dummy.rotation.set(0,item.rot,0);
      dummy.scale.set(item.kind==='bus' ? 1.15 : item.kind==='zem' ? 0.7 : 1, 1, 1);
      dummy.updateMatrix();
      brakes.setMatrixAt(brakeCount++,dummy.matrix);
    }
  }
  (Object.keys(vehicleMeshes) as Array<keyof typeof vehicleMeshes>).forEach(kind=>{
    vehicleMeshes[kind].count=counts[kind];
    vehicleMeshes[kind].instanceMatrix.needsUpdate=true;
  });
  brakes.count=brakeCount;
  brakes.instanceMatrix.needsUpdate=true;
  if(flow.jammed&&!prefs.muted&&elapsed-lastHonk>1.8){lastHonk=elapsed;play('honk');}
  personMesh.count=flow.people.length;
  flow.people.forEach((item,index)=>{
    dummy.position.set(item.x,groundHeight(item.x,item.z)+0.4,item.z);
    dummy.rotation.set(0,item.rot,0);
    dummy.scale.set(1,1,1);
    dummy.updateMatrix();
    personMesh.setMatrixAt(index,dummy.matrix);
  });
  personMesh.instanceMatrix.needsUpdate=true;
  canvas.dataset.jam=flow.jammed?'1':'0';
  canvas.dataset.cars=String(flow.vehicles.length);
  canvas.dataset.campusCars=String(campusCars);
  canvas.dataset.lead=flow.vehicles[0]?`${flow.vehicles[0].x.toFixed(1)},${flow.vehicles[0].z.toFixed(1)}`:'';
  }
  for(const entry of remotes.values()){
   const blend=prefs.reduced?1:1-Math.exp(-frameDt*8);
   entry.x+=(entry.tx-entry.x)*blend;entry.z+=(entry.tz-entry.z)*blend;
   const turn=Math.atan2(Math.sin(entry.trot-entry.rot),Math.cos(entry.trot-entry.rot));
   entry.rot+=turn*blend;
   entry.avatar.root.position.set(entry.x,groundHeight(entry.x,entry.z),entry.z);
   entry.avatar.root.rotation.y=entry.rot;
  }
  contact.position.set(player.position.x,player.position.y+.03,player.position.z);
  canvas.dataset.playerX=player.position.x.toFixed(2);
  canvas.dataset.playerZ=player.position.z.toFixed(2);
  drawGuide();
  for(const id of Object.keys(giftObjects) as ZoneId[])if(giftObjects[id].visible)giftObjects[id].rotation.y=prefs.reduced||input.paused||input.overview?0:elapsed*.8;
  const still=input.paused||input.overview;
  if(!still)campus.animate(elapsed,prefs.reduced);
  if(objective.visible){objectiveRing.rotation.z=still||prefs.reduced?0:elapsed*.65;objectiveBeam.material.opacity=.15+(still||prefs.reduced?0:Math.sin(elapsed*3)*.06);}
  ring.position.set(player.position.x,player.position.y+.02,player.position.z);if(!still)follow.lerp(player.position,prefs.reduced?1:1-Math.exp(-frameDt*7));
  // Third person is the primary view. The campus plan (overview) is optional, never the default.
  if(input.overview){camera.fov=42;camera.position.set(18,26,20);camera.lookAt(-4,1,1);cameraPull=1;}
  else{
   // The old outdoor aim sat 6.4 m left of the player so a wide landscape frame could show the facade.
   // In a tall portrait that horizontal field is ~30°, so the body falls off the right and the view fills with a wall.
   const aspect=Math.max(0.35,camera.aspect||1);
   const indoor=zone!=='facade',preau=zone==='preau';
   const zoom=(prefs.zoom-14)/10;
   let distance=(indoor?3.1:4.5)+zoom*(indoor?1.2:1.8);
   let height=(indoor?2.15:2.55)+zoom*0.45;
   if(preau){distance*=0.75;height=2.05;}
   if(aspect<1)distance*=1.12;
   const halfHorizontal=(aspect<1?25:33)*Math.PI/180;
   camera.fov=THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(halfHorizontal)/aspect)),48,82);
   cameraOffset.set(0,0,distance).applyAxisAngle(upAxis,cameraYaw);
   cameraDesired.set(follow.x+cameraOffset.x,follow.y+height,follow.z+cameraOffset.z);
   cameraChest.set(follow.x,follow.y+1.05,follow.z);
   const gap=cameraDesired.distanceTo(cameraChest);
   let limit=1;
   const block=solidBetween(cameraChest,cameraDesired,gap);
   if(block)limit=Math.min(1,Math.max(1.45,block.distance-0.4)/gap);
   const smooth=prefs.reduced?1:1-Math.exp(-frameDt*8);
   cameraPull+=(limit-cameraPull)*smooth;
   camera.position.lerpVectors(cameraChest,cameraDesired,cameraPull);
   cameraLook.set(follow.x,follow.y+1.55,follow.z);
   camera.lookAt(cameraLook);
  }
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  cameraTorso.set(follow.x,follow.y+0.95,follow.z).project(camera);
  canvas.dataset.playerNx=cameraTorso.x.toFixed(3);
  canvas.dataset.playerNy=cameraTorso.y.toFixed(3);
  if(!input.overview){
   const away=cameraChest.set(follow.x,follow.y+0.95,follow.z).distanceTo(camera.position);
   canvas.dataset.cameraClear=solidBetween(camera.position,cameraChest,Math.max(0,away-0.45))?'0':'1';
  }else canvas.dataset.cameraClear='1';
  renderer.render(scene,camera);
  if(!canvas.dataset.ready)canvas.dataset.ready='1';
  canvas.dataset.zone=zone;
  heldFrame=!!(input.paused||input.overview);
 }
 animate();
 return {reset,stop,dash,interact,goToZone,goToObjective,rotateCamera,setPeers,dispose(){cancelAnimationFrame(frame);window.clearTimeout(dashTimer);observer.disconnect();window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',stop);document.removeEventListener('visibilitychange',visibility);canvas.removeEventListener('pointerdown',pointerDown);canvas.removeEventListener('pointermove',pointerMove);canvas.removeEventListener('pointerup',pointerUp);canvas.removeEventListener('pointercancel',pointerCancel);canvas.removeEventListener('lostpointercapture',pointerUp);const geometries=new Set<THREE.BufferGeometry>(),mats=new Set<THREE.Material>();scene.traverse(o=>{if(o instanceof THREE.Mesh){if(o instanceof THREE.InstancedMesh)o.dispose();geometries.add(o.geometry);(Array.isArray(o.material)?o.material:[o.material]).forEach((m:THREE.Material)=>mats.add(m));}});geometries.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());campus.dispose();renderer.dispose();canvas.remove();}};
}
