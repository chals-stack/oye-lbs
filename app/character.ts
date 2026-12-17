import * as THREE from 'three';

export const SKIN_TONES = [
  {id:'ebony',value:'#4b2b20'}, {id:'mahogany',value:'#71442e'},
  {id:'caramel',value:'#986343'}, {id:'honey',value:'#bd835f'},
  {id:'golden',value:'#d5a783'}, {id:'fair',value:'#f1c7a5'},
] as const;
export const HAIR_STYLES = [
  {id:'afro',value:'afro'}, {id:'braids',value:'braids'},
  {id:'twists',value:'twists'}, {id:'short',value:'short'},
] as const;
export const HAIR_COLORS = [
  {id:'ink',value:'#241815'}, {id:'brown',value:'#6a3b22'},
  {id:'auburn',value:'#8d3d24'}, {id:'blonde',value:'#e0b15a'},
] as const;
export const HATS = [
  {id:'santa',value:'santa'}, {id:'beanie',value:'beanie'},
  {id:'beret',value:'beret'}, {id:'none',value:'none'},
] as const;
export const BOTTOMS = [
  {id:'navy',value:'#243044'}, {id:'pine',value:'#1f4a3a'},
  {id:'red',value:'#7a2e32'}, {id:'cream',value:'#efe2c8'},
] as const;
export type HairStyle = typeof HAIR_STYLES[number]['value'];
export type SkinId = typeof SKIN_TONES[number]['id'];
export type HatStyle = typeof HATS[number]['value'];
export type Accessory = 'none' | 'glasses' | 'bow' | 'star' | 'beard';
export type Emote = 'wave' | 'dance' | null;
export type CharacterAppearance = {
  skin: string;
  hair: HairStyle;
  hairColor: string;
  coat: string;
  bottom: string;
  hat: HatStyle;
  accessory?: Accessory;
};
export const DEFAULT_APPEARANCE: CharacterAppearance = {
  skin: '#71442e', hair: 'afro', hairColor: '#241815', coat: '#ce4b48', bottom: '#243044', hat: 'santa', accessory: 'none',
};

/** Stylised adult humanoid. The root sits on the ground; feet rest at local y = 0. */
export function createCharacter() {
  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.96;
  root.add(hips);
  const top = new THREE.MeshPhysicalMaterial({color: DEFAULT_APPEARANCE.coat, roughness: .84, sheen: .25, sheenRoughness: .88});
  const pants = new THREE.MeshStandardMaterial({color: DEFAULT_APPEARANCE.bottom, roughness: .8});
  const cream = new THREE.MeshStandardMaterial({color: '#fff1d7', roughness: .9});
  const skin = new THREE.MeshPhysicalMaterial({color: DEFAULT_APPEARANCE.skin, roughness: .78, clearcoat: .06, clearcoatRoughness: .9});
  const dark = new THREE.MeshStandardMaterial({color: '#263b45', roughness: .8});
  const hairMat = new THREE.MeshStandardMaterial({color: DEFAULT_APPEARANCE.hairColor, roughness: .95});
  const gold = new THREE.MeshStandardMaterial({color: '#e9b35e', roughness: .55});
  const shoeMat = new THREE.MeshStandardMaterial({color: '#2a211c', roughness: .7});

  function part(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  part(hips, new THREE.SphereGeometry(.22, 14, 10), top, 0, 0, 0);
  const spine = new THREE.Group();
  spine.position.y = .16;
  hips.add(spine);
  part(spine, new THREE.CapsuleGeometry(.255, .34, 8, 14), top, 0, .23, 0);
  const seam=new THREE.MeshStandardMaterial({color:'#683a34',roughness:1});
  for(const x of [-.19,.19])part(spine,new THREE.CapsuleGeometry(.008,.24,4,6),seam,x,.21,.13);
  part(spine, new THREE.BoxGeometry(.03, .32, .03), cream, 0, .22, .22);
  part(spine, new THREE.SphereGeometry(.24, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), top, 0, .46, 0);
  const collar=part(spine,new THREE.CylinderGeometry(.16,.21,.13,12),dark,0,.48,0);collar.scale.z=.82;
  for(const x of [-.15,.15])part(spine,new THREE.BoxGeometry(.095,.15,.018),dark,x,.09,.245);

  const head = new THREE.Group();
  head.position.y = .7;
  head.scale.set(.88,.94,.88);
  spine.add(head);
  const face=part(head, new THREE.SphereGeometry(.22, 20, 16), skin, 0, .08, 0);face.scale.set(.94,1.12,.91);
  const eyeWhite = new THREE.MeshStandardMaterial({color: '#fff8f0', roughness: .35});
  const pupil = new THREE.MeshStandardMaterial({color: '#1a120e', roughness: .3});
  const mouth = new THREE.MeshStandardMaterial({color: '#9a3044', roughness: .55});
  for (const x of [-.072, .072]) {
    part(head, new THREE.SphereGeometry(.026, 12, 10), eyeWhite, x, .066, .19);
    part(head, new THREE.SphereGeometry(.016, 10, 8), pupil, x, .065, .213);
    const brow = part(head, new THREE.BoxGeometry(.067, .008, .012), hairMat, x, .12, .196);
    brow.rotation.z = x < 0 ? .07 : -.07;
  }
  part(head, new THREE.SphereGeometry(.032, 8, 8), skin, 0, .02, .22);
  const nose=part(head,new THREE.SphereGeometry(.027,10,8),skin,0,.018,.244);nose.scale.set(.85,.7,1);
  const lips=part(head,new THREE.BoxGeometry(.065,.009,.008),mouth,0,-.06,.194);lips.rotation.x=.1;

  const hairGroup = new THREE.Group();
  head.add(hairGroup);
  function clearGroup(group: THREE.Group) {
    group.traverse(node => { if (node instanceof THREE.Mesh) node.geometry.dispose(); });
    group.clear();
  }
  function setHair(style: HairStyle) {
    clearGroup(hairGroup);
    if (style === 'afro') {
      for (const [x, y, z, r] of [[-.16, .22, .04, .1], [-.08, .3, .05, .11], [0, .32, .04, .12], [.08, .3, .05, .11], [.16, .22, .04, .1]] as [number, number, number, number][])
        part(hairGroup, new THREE.SphereGeometry(r, 10, 8), hairMat, x, y, z);
    } else if (style === 'braids') {
      for (const x of [-.14, -.05, .05, .14]) {
        part(hairGroup, new THREE.CapsuleGeometry(.035, .16, 4, 6), hairMat, x, .2, .08);
        part(hairGroup, new THREE.SphereGeometry(.045, 8, 6), hairMat, x * 1.3, -.05, -.02);
      }
    } else if (style === 'twists') {
      for (const x of [-.12, 0, .12]) {
        part(hairGroup, new THREE.CapsuleGeometry(.04, .14, 4, 6), hairMat, x, .24, .06);
        part(hairGroup, new THREE.SphereGeometry(.05, 8, 6), hairMat, x * 1.2, .02, .02);
      }
    } else {
      const cap = part(hairGroup, new THREE.SphereGeometry(.24, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), hairMat, 0, .16, 0);
      cap.scale.y = .62;
    }
  }

  const hatGroup = new THREE.Group();
  hatGroup.position.y = .28;
  head.add(hatGroup);
  function setHat(style: HatStyle) {
    clearGroup(hatGroup);
    hatGroup.visible = style !== 'none';
    if (style === 'santa') {
      const crown = part(hatGroup, new THREE.ConeGeometry(.2, .34, 14), top, .02, .16, 0);
      crown.rotation.z = -.35;
      part(hatGroup, new THREE.CylinderGeometry(.22, .22, .06, 14), cream, 0, 0, 0);
      part(hatGroup, new THREE.SphereGeometry(.07, 10, 8), cream, -.08, .32, 0);
    } else if (style === 'beanie') {
      part(hatGroup, new THREE.SphereGeometry(.24, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), top, 0, .04, 0);
      part(hatGroup, new THREE.SphereGeometry(.06, 8, 8), cream, 0, .26, 0);
    } else if (style === 'beret') {
      const beret = part(hatGroup, new THREE.SphereGeometry(.26, 14, 8), pants, 0, .06, 0);
      beret.scale.y = .35;
    }
  }

  const faceGear = new THREE.Group();
  head.add(faceGear);
  const bodyGear = new THREE.Group();
  spine.add(bodyGear);
  function setAccessory(kind: Accessory) {
    clearGroup(faceGear);
    clearGroup(bodyGear);
    if (kind === 'glasses') {
      for (const x of [-.09, .09]) part(faceGear, new THREE.TorusGeometry(.05, .01, 6, 12), dark, x, .1, .2);
      part(faceGear, new THREE.BoxGeometry(.06, .012, .012), dark, 0, .1, .22);
    } else if (kind === 'beard') {
      part(faceGear, new THREE.SphereGeometry(.1, 10, 8), cream, 0, -.08, .14);
    } else if (kind === 'bow') {
      part(bodyGear, new THREE.BoxGeometry(.16, .07, .04), gold, 0, .34, .22);
    } else if (kind === 'star') {
      const star = part(bodyGear, new THREE.OctahedronGeometry(.07, 0), gold, .12, .16, .24);
      star.rotation.z = Math.PI / 4;
    }
  }

  const arms: THREE.Group[] = [];
  const forearms: THREE.Group[] = [];
  const thighs: THREE.Group[] = [];
  const shins: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * .33, .48, 0);
    spine.add(arm);
    part(arm, new THREE.CapsuleGeometry(.075, .2, 6, 10), top, 0, -.15, 0);
    const forearm = new THREE.Group();
    forearm.position.y = -.32;
    arm.add(forearm);
    part(forearm, new THREE.CapsuleGeometry(.064, .17, 6, 10), top, 0, -.12, 0);
    part(forearm, new THREE.SphereGeometry(.057, 10, 8), skin, 0, -.27, 0);
    arms.push(arm);
    forearms.push(forearm);

    const thigh = new THREE.Group();
    thigh.position.set(side * .12, -.02, 0);
    hips.add(thigh);
    part(thigh, new THREE.CapsuleGeometry(.09, .34, 6, 10), pants, 0, -.32, 0);
    const shin = new THREE.Group();
    shin.position.y = -.65;
    thigh.add(shin);
    part(shin, new THREE.CapsuleGeometry(.072, .17, 6, 10), pants, 0, -.1, 0);
    const foot = part(shin, new THREE.BoxGeometry(.16, .07, .25), shoeMat, 0, -.26, .055);
    foot.name = 'foot';
    thighs.push(thigh);
    shins.push(shin);
  }

  let phase = 0;
  setHair(DEFAULT_APPEARANCE.hair);
  setHat(DEFAULT_APPEARANCE.hat);
  setAccessory('none');

  return {
    root,
    dispose(){const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();root.traverse(node=>{if(node instanceof THREE.Mesh){geometries.add(node.geometry);(Array.isArray(node.material)?node.material:[node.material]).forEach(material=>materials.add(material));}});geometries.forEach(geometry=>geometry.dispose());materials.forEach(material=>material.dispose());},
    setColor(color: string) { top.color.set(color); },
    setAppearance(appearance: Partial<CharacterAppearance>) {
      if (appearance.coat) top.color.set(appearance.coat);
      if (appearance.bottom) pants.color.set(appearance.bottom);
      if (appearance.skin) skin.color.set(appearance.skin);
      if (appearance.hairColor) hairMat.color.set(appearance.hairColor);
      if (appearance.hair) setHair(appearance.hair);
      if (appearance.hat) setHat(appearance.hat);
      if (appearance.accessory) setAccessory(appearance.accessory);
    },
    animate(dt: number, speed: number, time: number, reduced: boolean, emote: Emote = null, dashing = false) {
      const stride = Math.min(speed / 4.2, 1.35);
      const running = dashing || speed > 6;
      phase += dt * (running ? 11 : 7.2) * Math.max(stride, reduced ? 0 : .15);
      const swing = reduced ? 0 : Math.sin(phase) * (running ? .85 : .62) * Math.max(stride, .05);
      const plant = reduced ? 0 : Math.max(0, Math.sin(phase));
      thighs[0].rotation.x = swing;
      thighs[1].rotation.x = -swing;
      shins[0].rotation.x = Math.max(0, -swing) * .85;
      shins[1].rotation.x = Math.max(0, swing) * .85;
      arms[0].rotation.x = -swing * .75;
      arms[1].rotation.x = swing * .75;
      forearms[0].rotation.x = Math.max(0, swing) * .4;
      forearms[1].rotation.x = Math.max(0, -swing) * .4;
      const idle = 1 - Math.min(stride, 1);
      hips.position.y = .96 + (reduced ? 0 : plant * .035 * stride + Math.sin(time * 1.6) * .012 * idle);
      spine.rotation.x = reduced ? 0 : running ? .12 : stride * .04;
      spine.rotation.y = reduced ? 0 : Math.sin(phase * .5) * .04 * stride;
      head.rotation.y = reduced ? 0 : Math.sin(time * .7) * .08 * idle;
      head.rotation.z = 0;
      if (!reduced && emote === 'wave') {
        arms[1].rotation.x = -2.5;
        arms[1].rotation.z = -.35 + Math.sin(time * 8) * .35;
        forearms[1].rotation.x = -.4;
      }
      if (!reduced && emote === 'dance') {
        hips.rotation.y = Math.sin(time * 6) * .35;
        hips.position.y = .96 + Math.abs(Math.sin(time * 6)) * .08;
        arms[0].rotation.z = .9;
        arms[1].rotation.z = -.9;
      } else {
        hips.rotation.y = 0;
        arms[0].rotation.z = .08;
        if (emote !== 'wave') arms[1].rotation.z = -.08;
      }
    },
  };
}
