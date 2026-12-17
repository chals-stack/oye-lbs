import {test,expect} from '@playwright/test';
import {clearSegment,findRoute,isWalkable} from '../app/movement';
import {MISSION_STEPS,ZONE_LAYOUTS,ZONE_ORDER,unlockedZones} from '../app/lbs-layout';
import {beginDash,isDashReady} from '../app/game';
test('LBS: every photo-derived room objective is reachable',()=>{
  for(const id of ZONE_ORDER){
    const {spawn,target,obstacles}=ZONE_LAYOUTS[id];
    expect(isWalkable(target.x,target.z,obstacles)).toBe(true);
    const route=findRoute(spawn,target,obstacles);
    expect(route.length).toBeGreaterThan(0);
    let start=spawn;
    for(const point of route){expect(clearSegment(start,point,obstacles)).toBe(true);start=point;}
    expect(start).toEqual(target);
  }
});
test('mission progression: every interaction point is reachable while all floors stay explorable',()=>{
  for(const step of [0,1,4,7]) expect(unlockedZones(step)).toEqual(['facade','library','preau','hall']);
  for(const id of ZONE_ORDER){
    const layout=ZONE_LAYOUTS[id];let start=layout.spawn;
    for(const step of MISSION_STEPS.filter(step=>step.zone===id)){
      expect(isWalkable(step.position.x,step.position.z,layout.obstacles),step.id).toBe(true);
      const route=findRoute(start,step.position,layout.obstacles);
      expect(route.length,step.id).toBeGreaterThan(0);start=step.position;
    }
  }
});
test('direct route, invalid destination and campus boundaries',()=>{
  expect(findRoute({x:0,z:0},{x:3,z:3},[])).toEqual([{x:3,z:3}]);
  expect(isWalkable(21,0,[])).toBe(false);
  expect(findRoute({x:0,z:0},{x:23,z:0},[])).toEqual([]);
  expect(findRoute({x:0,z:0},{x:5,z:0},[{x:5,z:0,w:3,d:3}])).toEqual([]);
});
test('the full lecture hall aisle stays playable before its rear exit',()=>{
  const hall=ZONE_LAYOUTS.hall;
  expect(hall.exitZ).toBeGreaterThan(85);
  expect(findRoute(hall.spawn,{x:0,z:88},hall.obstacles,hall.bounds)).toEqual([{x:0,z:88}]);
  expect(isWalkable(0,88,hall.obstacles,hall.bounds)).toBe(true);
  expect(isWalkable(3,45,hall.obstacles,hall.bounds)).toBe(false);
});
test('dash recharge is measured on the wall clock, not the frame step',()=>{
  const timing=beginDash(1_000);
  expect(timing.until-1_000).toBe(650);
  expect(timing.readyAt-1_000).toBe(2_500);
  expect(isDashReady(3_499,timing.readyAt)).toBe(false);
  expect(isDashReady(3_500,timing.readyAt)).toBe(true);
});
test('all path segments clear a building including the player radius',()=>{
  const obstacles=[{x:0,z:0,w:6,d:5}];
  const start={x:-6,z:0},goal={x:6,z:0};
  const route=findRoute(start,goal,obstacles);
  expect(route.length).toBeGreaterThan(1);
  expect(route.at(-1)).toEqual(goal);
  let previous=start;
  for(const point of route){expect(clearSegment(previous,point,obstacles)).toBe(true);previous=point;}
});
