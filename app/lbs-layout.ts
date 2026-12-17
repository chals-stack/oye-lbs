import type {Obstacle, Point} from './movement';

export type ZoneId='facade'|'library'|'preau'|'hall';
export type ZoneLayout={id:ZoneId;spawn:Point;target:Point;obstacles:Obstacle[];bounds?:{minX:number;maxX:number;minZ:number;maxZ:number};exitZ?:number};
export const HALL_SEATS={rows:80,perSide:4,rowPitch:1.08,firstZ:-1.8} as const;
export const HALL_WIDTH=11.4;
export type MissionStep={id:MissionId;zone:ZoneId;position:Point};

const roomWalls:Obstacle[]=[
  {x:0,z:-10,w:30,d:.5},{x:-15,z:0,w:.5,d:20},{x:15,z:0,w:.5,d:20},
];

export const ZONE_LAYOUTS:Record<ZoneId,ZoneLayout>={
  facade:{id:'facade',spawn:{x:0,z:7},target:{x:-9.8,z:-1.7},obstacles:[
    {x:0,z:-7,w:32,d:7},{x:13,z:5,w:3,d:3},{x:-15,z:4,w:3,d:1},{x:17,z:0,w:.5,d:.5},{x:-17,z:0,w:.5,d:.5},
  ]},
  library:{id:'library',spawn:{x:0,z:7.5},target:{x:10.8,z:-7.5},obstacles:[...roomWalls,
    {x:0,z:-8.6,w:22,d:1.3},{x:-13.5,z:-2,w:1.3,d:12},{x:13.5,z:-2,w:1.3,d:12},
    {x:-4,z:0,w:5,d:2.2},{x:4,z:0,w:5,d:2.2},{x:0,z:-4.2,w:5,d:2.2},
  ]},
  preau:{id:'preau',spawn:{x:3.5,z:7.2},target:{x:0,z:-7.8},obstacles:[...roomWalls,
    {x:-8,z:-1.5,w:4.3,d:2.2},{x:0,z:-1.5,w:4.3,d:2.2},{x:8,z:-1.5,w:4.3,d:2.2},
    {x:-8,z:3.5,w:4.3,d:2.2},{x:0,z:3.5,w:4.3,d:2.2},{x:8,z:3.5,w:4.3,d:2.2},
  ]},
  hall:{id:'hall',spawn:{x:0,z:5},target:{x:0,z:-7.4},exitZ:89.15,bounds:{minX:-5.2,maxX:5.2,minZ:-9.5,maxZ:89.5},obstacles:[
    {x:0,z:-10,w:HALL_WIDTH,d:.5},{x:-5.7,z:40,w:.5,d:100},{x:5.7,z:40,w:.5,d:100},
    {x:-3.25,z:40.86,w:4.2,d:86.3},{x:3.25,z:40.86,w:4.2,d:86.3},
  ]},
};

export const ZONE_ORDER:ZoneId[]=['facade','library','preau','hall'];
export const MISSION_STEPS=[
  {id:'briefing',zone:'facade',position:{x:-9.8,z:-1.7}},
  {id:'finance',zone:'library',position:{x:-12.2,z:-6.8}},
  {id:'marketing',zone:'library',position:{x:7.5,z:-7.3}},
  {id:'library-desk',zone:'library',position:{x:0,z:-2.4}},
  {id:'table-left',zone:'preau',position:{x:-8,z:1.7}},
  {id:'table-right',zone:'preau',position:{x:8,z:1.7}},
  {id:'garland',zone:'preau',position:{x:0,z:-7.8}},
  {id:'breaker',zone:'hall',position:{x:-4.15,z:-7.6}},
  {id:'projector',zone:'hall',position:{x:-4,z:-7.4}},
  {id:'microphone',zone:'hall',position:{x:0,z:-7.4}},
  {id:'open-doors',zone:'hall',position:{x:4,z:-7.4}},
] as const;
export type MissionId=typeof MISSION_STEPS[number]['id'];

/** Doorways on the outdoor campus. Walking through one enters that room; the zone bar stays fast travel. */
export const BUILDING_DOORS:[
  {zone:'library';x:number;z:number;label:string;inside:{x:number;z:number}},
  {zone:'preau';x:number;z:number;label:string;inside:{x:number;z:number}},
  {zone:'hall';x:number;z:number;label:string;inside:{x:number;z:number}},
]=[
  {zone:'library',x:10.5,z:3.2,label:'BIBLIOTHÈQUE',inside:{x:0,z:6.2}},
  {zone:'preau',x:4.5,z:6.3,label:'PRÉAU',inside:{x:0,z:6.2}},
  {zone:'hall',x:10.5,z:0.4,label:'GRANDE SALLE',inside:{x:0,z:5}},
];

export function unlockedZones(_stepIndex:number){
  // Exploration and mission progress are deliberately independent: players may
  // visit every floor immediately, then return to the active objective.
  return [...ZONE_ORDER];
}
export const LBS_SPAWN=ZONE_LAYOUTS.facade.spawn;
export const LBS_GIFTS:Point[]=ZONE_ORDER.map(id=>ZONE_LAYOUTS[id].target);
export const LBS_OBSTACLES=ZONE_LAYOUTS.facade.obstacles;
