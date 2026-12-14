import map from './data/lome-map.json';
import {LOME_SHIFT_X} from './lome-place';

type Pt = [number, number];
type Road = {kind: string; name: string | null; pts: Pt[]};
export type Mover = {x: number; z: number; rot: number; kind: 'zem' | 'car' | 'taxi' | 'bus' | 'person'; stopped: boolean};

type Lane = {pts: Pt[]; length: number; boulevard: boolean; samples: {d: number; x: number; z: number; rot: number}[]};
type Agent = {lane: number; distance: number; speed: number; kind: Mover['kind']};

const roads = (map.roads as Road[]).filter(road => road.pts.length >= 2).map(road => ({
  ...road,
  pts: road.pts.map(point => [point[0] + LOME_SHIFT_X, point[1]] as Pt),
}));

function offset(pts: Pt[], amount: number): Pt[] {
  return pts.map((point, index) => {
    const prev = pts[Math.max(0, index - 1)];
    const next = pts[Math.min(pts.length - 1, index + 1)];
    const dx = next[0] - prev[0];
    const dz = next[1] - prev[1];
    const len = Math.hypot(dx, dz) || 1;
    return [point[0] + -dz / len * amount, point[1] + dx / len * amount];
  });
}

function laneFrom(pts: Pt[], boulevard: boolean): Lane {
  const samples = [{d: 0, x: pts[0][0], z: pts[0][1], rot: 0}];
  let length = 0;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0];
    const dz = pts[i][1] - pts[i - 1][1];
    length += Math.hypot(dx, dz);
    samples.push({d: length, x: pts[i][0], z: pts[i][1], rot: Math.atan2(dx, dz)});
  }
  return {pts, length: Math.max(length, 0.5), boulevard, samples};
}

function sample(lane: Lane, distance: number) {
  const wrapped = ((distance % lane.length) + lane.length) % lane.length;
  let index = 1;
  while (index < lane.samples.length && lane.samples[index].d < wrapped) index++;
  const b = lane.samples[Math.min(lane.samples.length - 1, index)];
  const a = lane.samples[Math.max(0, index - 1)];
  const span = Math.max(0.001, b.d - a.d);
  const t = (wrapped - a.d) / span;
  return {x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, rot: b.rot};
}

function buildLanes() {
  const lanes: Lane[] = [];
  for (const road of roads) {
    const boulevard = road.kind === 'secondary';
    const gap = boulevard ? 1.55 : 0.9;
    lanes.push(laneFrom(offset(road.pts, gap), boulevard));
    lanes.push(laneFrom(offset([...road.pts].reverse(), gap), boulevard));
  }
  return lanes.filter(lane => lane.length > 8);
}

const kinds: Mover['kind'][] = ['zem', 'zem', 'car', 'taxi', 'car', 'bus'];

/** Two stopped lanes across the forecourt the default camera looks along. */
function packBoulevard(vehicles: Mover[]) {
  vehicles.length = 0;
  const rows = [
    {z: 2.65, rot: -Math.PI / 2},
    {z: 5.15, rot: Math.PI / 2},
  ];
  let index = 0;
  for (const row of rows) {
    for (let x = -16; x <= 14.01; x += 2.4) {
      vehicles.push({x, z: row.z, rot: row.rot, kind: kinds[index % kinds.length], stopped: true});
      index++;
    }
  }
}

export function createTraffic(compact: boolean) {
  const lanes = buildLanes();
  const cap = compact ? 14 : 36;
  const peopleCap = compact ? 12 : 24;
  const agents: Agent[] = [];
  const walkers: Agent[] = [];
  const vehicles: Mover[] = [];
  const people: Mover[] = [];
  let clock = 0;

  function rush(minutes: number) {
    const hour = minutes / 60;
    return hour >= 17 && hour < 18;
  }

  function wanted(minutes: number) {
    const hour = minutes / 60;
    if (rush(minutes)) return cap;
    if (hour >= 7 && hour < 20) return Math.round(cap * 0.55);
    return Math.max(4, Math.round(cap * 0.22));
  }

  const ranked = lanes.map((lane, index) => {
    let best = 0;
    let bestDistance = Infinity;
    for (let distance = 0; distance <= lane.length; distance += 2) {
      const point = sample(lane, distance);
      const away = Math.hypot(point.x + 4, point.z - 2);
      if (away < bestDistance) {
        bestDistance = away;
        best = distance;
      }
    }
    return {index, distance: best, away: bestDistance, near: bestDistance < 14, boulevard: lane.boulevard};
  });
  const schoolLanes = ranked.filter(lane => lane.near);
  const boulevardLanes = ranked
    .filter(lane => lane.boulevard && lane.near)
    .sort((a, b) => a.away - b.away)
    .slice(0, 2);

  function fill(list: Agent[], count: number, person: boolean, jammed: boolean) {
    let placed = 0;
    const homes = !person && boulevardLanes.length ? boulevardLanes : schoolLanes;
    while (list.length < count && lanes.length) {
      const home = homes.length && placed < count * (person ? 0.7 : 1)
        ? homes[list.length % homes.length]
        : null;
      const lane = home ? home.index : Math.floor(Math.random() * lanes.length);
      const spacing = person ? 2.4 : jammed ? 2.05 : 7;
      const slot = home ? Math.floor(list.length / homes.length) : 0;
      const centered = person ? slot : slot - 8;
      const distance = home ? (home.distance + centered * spacing + lanes[lane].length) % lanes[lane].length : Math.random() * lanes[lane].length;
      list.push({
        lane,
        distance,
        speed: person ? 0.9 : jammed ? 0 : 3.2,
        kind: person ? 'person' : kinds[list.length % kinds.length],
      });
      placed++;
    }
    if (list.length > count) list.length = count;
  }

  function stepList(list: Agent[], minutes: number, player: {x: number; z: number}, person: boolean, out: Mover[], dt: number) {
    const jammed = rush(minutes);
    const gap = person ? 1.2 : jammed ? 3.2 : 4.2;
    const limit = person ? 1.15 : jammed ? 0.2 : 6.2;
    out.length = 0;
    for (const agent of list) {
      const lane = lanes[agent.lane];
      if (!lane) continue;
      let lead = lane.length;
      let leadSpeed = limit;
      for (const other of list) {
        if (other === agent || other.lane !== agent.lane) continue;
        const ahead = (other.distance - agent.distance + lane.length) % lane.length;
        if (ahead > 0.15 && ahead < lead) {
          lead = ahead;
          leadSpeed = other.speed;
        }
      }
      const here = sample(lane, agent.distance);
      const playerDistance = Math.hypot(here.x - player.x, here.z - player.z);
      const red = !person && !jammed && Math.floor(clock / 7 + agent.lane) % 2 === 0 && (agent.distance % 22) < 2.6;
      let target = limit;
      if (lead < gap) target = Math.min(target, leadSpeed * Math.max(0, (lead - 0.9) / gap));
      if (playerDistance < (person ? 1.5 : 2.6)) target = 0;
      if (red) target = 0;
      agent.speed += (target - agent.speed) * Math.min(1, dt * 3);
      if (agent.speed < 0.04) agent.speed = 0;
      agent.distance += agent.speed * dt;
      if (agent.distance > lane.length) agent.distance -= lane.length;
      const pose = sample(lane, agent.distance);
      let x = pose.x;
      let z = pose.z;
      if (person) {
        const side = 2.7 * (agent.lane % 2 === 0 ? 1 : -1);
        x += Math.cos(pose.rot) * side;
        z -= Math.sin(pose.rot) * side;
      }
      out.push({x, z, rot: pose.rot, kind: agent.kind, stopped: agent.speed < 0.12});
    }
  }

  return {
    step(dt: number, player: {x: number; z: number}, minutes: number) {
      clock += dt;
      const jammed = rush(minutes);
      fill(agents, wanted(minutes), false, jammed);
      fill(walkers, Math.max(3, Math.round(wanted(minutes) * (peopleCap / cap))), true, jammed);
      stepList(agents, minutes, player, false, vehicles, dt);
      stepList(walkers, minutes, player, true, people, dt);
      if (jammed) packBoulevard(vehicles);
      return {vehicles, people, jammed};
    },
  };
}
