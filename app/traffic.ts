import {isInsideCampus, lanes, sampleLane, type Lane} from './road-graph';

export type Mover = {
  x: number;
  z: number;
  rot: number;
  kind: 'zem' | 'car' | 'taxi' | 'bus' | 'person';
  stopped: boolean;
  lane: number;
  /** Distance along the lane, in the legal travel direction. */
  s: number;
};

type Agent = {lane: number; distance: number; speed: number; kind: Mover['kind']};

const kinds: Mover['kind'][] = ['zem', 'zem', 'car', 'taxi', 'car', 'bus'];

function nearestDistance(lane: Lane) {
  let best = 0;
  let bestDistance = Infinity;
  for (let distance = 0; distance <= lane.length; distance += 2) {
    const point = sampleLane(lane, distance);
    const away = Math.hypot(point.x, point.z);
    if (away < bestDistance) {
      bestDistance = away;
      best = distance;
    }
  }
  return {distance: best, away: bestDistance};
}

export function createTraffic(compact: boolean) {
  const cap = compact ? 14 : 36;
  const peopleCap = compact ? 12 : 24;
  const agents: Agent[] = [];
  const walkers: Agent[] = [];
  const vehicles: Mover[] = [];
  const people: Mover[] = [];
  let clock = 0;

  const ranked = lanes.map((lane, index) => ({index, ...nearestDistance(lane), boulevard: lane.boulevard}));
  ranked.sort((a, b) => a.away - b.away);
  const schoolLanes = ranked.slice(0, 8);
  const boulevardLanes = ranked.filter(lane => lane.boulevard).slice(0, 4);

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

  function fill(list: Agent[], count: number, person: boolean, jammed: boolean) {
    const homes = !person && boulevardLanes.length ? boulevardLanes : schoolLanes;
    while (list.length < count && lanes.length) {
      const home = homes.length ? homes[list.length % homes.length] : null;
      const laneIndex = home ? home.index : Math.floor(Math.random() * lanes.length);
      const lane = lanes[laneIndex];
      const spacing = person ? 2.4 : jammed ? 2.05 : 7;
      const slot = home ? Math.floor(list.length / Math.max(1, homes.length)) : 0;
      const centered = person ? slot : slot - 8;
      const distance = home ? (home.distance + centered * spacing + lane.length) % lane.length : Math.random() * lane.length;
      list.push({
        lane: laneIndex,
        distance,
        speed: person ? 0.9 : jammed ? 0.2 : 3.2,
        kind: person ? 'person' : kinds[list.length % kinds.length],
      });
    }
    if (list.length > count) list.length = count;
  }

  function stepList(list: Agent[], minutes: number, player: {x: number; z: number}, person: boolean, out: Mover[], dt: number) {
    const jammed = rush(minutes);
    const gap = person ? 1.2 : jammed ? 3.2 : 4.2;
    const limit = person ? 1.15 : jammed ? 0.35 : 6.2;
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
      const here = sampleLane(lane, agent.distance);
      const playerDistance = Math.hypot(here.x - player.x, here.z - player.z);
      const red = !person && !jammed && Math.floor(clock / 7 + agent.lane) % 2 === 0 && (agent.distance % 22) < 2.6;
      let target = limit;
      if (lead < gap) target = Math.min(target, leadSpeed * Math.max(0, (lead - 0.9) / gap));
      if (playerDistance < (person ? 1.5 : 2.6)) target = 0;
      if (red) target = 0;
      agent.speed += (target - agent.speed) * Math.min(1, dt * 3);
      if (agent.speed < 0.04) agent.speed = 0;
      if (agent.speed < 0) agent.speed = 0;
      agent.distance += agent.speed * dt;
      while (agent.distance >= lane.length) agent.distance -= lane.length;
      const pose = sampleLane(lane, agent.distance);
      let x = pose.x;
      let z = pose.z;
      if (person) {
        // Shoulder beside the lane. Never step into the school yard; sidewalks come with the world graph.
        const side = 2.7 * (agent.lane % 2 === 0 ? 1 : -1);
        const px = pose.x + Math.cos(pose.rot) * side;
        const pz = pose.z - Math.sin(pose.rot) * side;
        if (!isInsideCampus(px, pz)) {
          x = px;
          z = pz;
        }
      }
      out.push({x, z, rot: pose.rot, kind: agent.kind, stopped: agent.speed < 0.12, lane: agent.lane, s: agent.distance});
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
      return {vehicles, people, jammed};
    },
  };
}
