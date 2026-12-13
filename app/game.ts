import * as THREE from 'three';
import {createCharacter,type Accessory,type Emote,type HairStyle} from './character';
import {createLbsScene} from './lbs-scene';
import {MISSION_STEPS,ZONE_LAYOUTS,unlockedZones,type MissionId,type ZoneId} from './lbs-layout';
import {findRoute,isWalkable,type Point} from './movement';

export type Preferences={mode:'keys'|'pointer';running:boolean;color:string;skin:string;hair:HairStyle;accessory:Accessory;reduced:boolean;zoom:number;muted:boolean};
export type GameInput={keys:Set<string>;preferences:Preferences;paused:boolean;overview?:boolean;covered?:boolean;emote?:Emote};
export type GameState={zone:ZoneId;stepIndex:number;totalSteps:number;stepId:MissionId|null;canInteract:boolean;completed:boolean;unlocked:ZoneId[];guiding:boolean;dashReady:boolean;gifts:number;giftHere:boolean};
export const DASH_MS=650;
export const DASH_COOLDOWN_MS=2500;
export function beginDash(now:number){return {until:now+DASH_MS,readyAt:now+DASH_COOLDOWN_MS};}
export function isDashReady(now:number,readyAt:number){return now>=readyAt;}

export type RemotePeer={id:string;name:string;x:number;z:number;rot:number;color:string;skin:string;hair:HairStyle;accessory:Accessory;emote:Emote};
export function createGame(host:HTMLDivElement,input:GameInput,onState:(state:GameState)=>void,mission?:{initialStep:number;onProgress:(step:number)=>void;collected?:ZoneId[];onGift?:(zones:ZoneId[])=>void;onCue?:(cue:'dash'|'interact'|'gift')=>void;onPose?:(pose:{x:number;z:number;rot:number})=>void}){
 const compactDisplay=window.matchMedia('(pointer: coarse)').matches;
 const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,compactDisplay?1.4:2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
 host.appendChild(renderer.domElement);const canvas=renderer.domElement;canvas.style.touchAction='none';
 const scene=new THREE.Scene();scene.background=new THREE.Color('#c8d7d8');scene.fog=new THREE.Fog('#c8d7d8',48,95);
 const camera=new THREE.PerspectiveCamera(48,1,.1,150);const sun=new THREE.DirectionalLight('#fff0d2',3);sun.position.set(10,20,8);sun.castShadow=true;sun.shadow.mapSize.setScalar(compactDisplay?1024:2048);Object.assign(sun.shadow.camera,{left:-25,right:25,top:25,bottom:-25});sun.shadow.normalBias=.04;scene.add(sun,new THREE.HemisphereLight('#edf7ff','#526564',2.2));
 const campus=createLbsScene(scene),avatar=createCharacter(),player=avatar.root;scene.add(player);
 const remotes=new Map<string,{avatar:ReturnType<typeof createCharacter>;label:THREE.Sprite;name:string}>();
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
    entry={avatar:next,label,name:peer.name};remotes.set(peer.id,entry);
   }
   entry.avatar.root.position.set(peer.x,0,peer.z);entry.avatar.root.rotation.y=peer.rot;
   entry.avatar.setAppearance({coat:peer.color,skin:peer.skin,hair:peer.hair,accessory:peer.accessory});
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
  gift.add(box,ribbon,bow);gift.position.set(point.x,0,point.z);scene.add(gift);giftObjects[id]=gift;
 }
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
 function syncObjective(){const step=currentStep(),done=stepIndex>=MISSION_STEPS.length;objective.visible=!done&&step.zone===zone;if(!done)objective.position.set(step.position.x,.04,step.position.z);for(const id of Object.keys(campus.quests) as ZoneId[])campus.quests[id].visible=false;}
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
 function goToZone(next:ZoneId){if(!unlockedZones(stepIndex).includes(next))return false;stop();canInteract=false;zone=next;campus.setZone(next);for(const id of Object.keys(giftObjects) as ZoneId[])giftObjects[id].visible=id===next&&!collected.has(id);const spawn=ZONE_LAYOUTS[next].spawn;player.position.set(spawn.x,0,spawn.z);player.rotation.y=Math.PI;follow.copy(player.position);const interior=next!=='facade';scene.background=new THREE.Color(interior?'#bfc8c8':'#c8d7d8');scene.fog=new THREE.Fog(interior?'#bfc8c8':'#c8d7d8',interior?35:48,interior?75:95);syncObjective();state();return true;}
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
 function animate(){
  frame=requestAnimationFrame(animate);
  // Slow software WebGL can take well over 40ms a frame. Catch up in fixed
  // steps so a guided walk still arrives in about real time, without one
  // huge step skipping a doorway.
  const frameDt=Math.min(clock.getDelta(),.5);
  if(input.covered||document.hidden||renderer.getContext().isContextLost())return;
  const steps=Math.max(1,Math.round(frameDt/.05));
  const dt=frameDt/steps;
  elapsed+=frameDt;const prefs=input.preferences;const now=performance.now();
  if(lastMode!==prefs.mode){stop();lastMode=prefs.mode;}const appearance=`${prefs.color}|${prefs.skin}|${prefs.hair}|${prefs.accessory}`;if(previousAppearance!==appearance){avatar.setAppearance({coat:prefs.color,skin:prefs.skin,hair:prefs.hair,accessory:prefs.accessory});previousAppearance=appearance;}canvas.style.cursor=prefs.mode==='pointer'?'crosshair':'default';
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
     player.position.set(nx,0,nz);
     if(fraction===1){route.shift();if(!route.length)clearRoute();}
    }else clearRoute();
    velocity.set(0,0,0);
   }else{
    velocity.lerp(desired,1-Math.exp(-dt*(desired.lengthSq()?11:17)));
    const nx=beforeX+velocity.x*dt,nz=beforeZ+velocity.z*dt;
    if(isWalkable(nx,beforeZ,obstacles))player.position.x=nx;else velocity.x=0;
    if(isWalkable(player.position.x,nz,obstacles))player.position.z=nz;else velocity.z=0;
   }
   const actualX=player.position.x-beforeX,actualZ=player.position.z-beforeZ,moving=Math.hypot(actualX,actualZ)/Math.max(dt,.0001);
   if(!collected.has(zone)){const gift=ZONE_LAYOUTS[zone].target;if(Math.hypot(player.position.x-gift.x,player.position.z-gift.z)<.85){collected.add(zone);giftObjects[zone].visible=false;mission?.onGift?.([...collected]);mission?.onCue?.('gift');state();}}
   if(moving>.05){const angle=Math.atan2(actualX,actualZ),delta=Math.atan2(Math.sin(angle-player.rotation.y),Math.cos(angle-player.rotation.y));player.rotation.y+=delta*(1-Math.exp(-dt*14));}
   avatar.animate(dt,moving,elapsed,prefs.reduced,input.emote??null,dashing);
   if(mission?.onPose&&now-lastPose>120){lastPose=now;mission.onPose({x:player.position.x,z:player.position.z,rot:player.rotation.y});}
   if(stepIndex<MISSION_STEPS.length){const step=currentStep(),near=step.zone===zone&&Math.hypot(player.position.x-step.position.x,player.position.z-step.position.z)<1.65;if(near!==canInteract){canInteract=near;state();}}
   }
  }
  drawGuide();
  for(const id of Object.keys(giftObjects) as ZoneId[])if(giftObjects[id].visible)giftObjects[id].rotation.y=prefs.reduced?0:elapsed*.8;
  campus.animate(elapsed,prefs.reduced);if(objective.visible){objectiveRing.rotation.z=elapsed*.65;objectiveBeam.material.opacity=.15+(prefs.reduced?0:Math.sin(elapsed*3)*.06);}ring.position.set(player.position.x,.02,player.position.z);follow.lerp(player.position,prefs.reduced?1:1-Math.exp(-frameDt*7));
  if(input.overview){camera.position.set(18,24,24);camera.lookAt(0,1,-1);}else{
   const indoor=zone!=='facade',preau=zone==='preau';
   const distance=prefs.zoom*(preau?.58:indoor?.66:.8),height=preau?5.2:indoor?7.2:prefs.zoom*.68;
   const baseX=preau?.1:.23,baseZ=preau?.58:.76;
   cameraOffset.set(distance*baseX,0,distance*baseZ).applyAxisAngle(upAxis,cameraYaw);
   camera.position.set(follow.x+cameraOffset.x,height,follow.z+cameraOffset.z);camera.lookAt(follow.x,preau?1.35:1.55,follow.z-(preau?.35:1.1));
  }camera.updateMatrixWorld();renderer.render(scene,camera);
 }
 animate();
 return {reset,stop,dash,interact,goToZone,goToObjective,rotateCamera,setPeers,dispose(){cancelAnimationFrame(frame);window.clearTimeout(dashTimer);observer.disconnect();window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',stop);document.removeEventListener('visibilitychange',visibility);canvas.removeEventListener('pointerdown',pointerDown);canvas.removeEventListener('pointermove',pointerMove);canvas.removeEventListener('pointerup',pointerUp);canvas.removeEventListener('pointercancel',pointerCancel);canvas.removeEventListener('lostpointercapture',pointerUp);const geometries=new Set<THREE.BufferGeometry>(),mats=new Set<THREE.Material>();scene.traverse(o=>{if(o instanceof THREE.Mesh){if(o instanceof THREE.InstancedMesh)o.dispose();geometries.add(o.geometry);(Array.isArray(o.material)?o.material:[o.material]).forEach((m:THREE.Material)=>mats.add(m));}});geometries.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());campus.dispose();renderer.dispose();canvas.remove();}};
}
