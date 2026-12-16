/** Three stars at the goal, two from 60%, one for any score. */
export function starsFor(score: number, goal: number) {
  if (score <= 0 || goal <= 0) return 0;
  if (score >= goal) return 3;
  if (score >= goal * 0.6) return 2;
  return 1;
}
export type RecordGame='match'|'ride'|'memory'|'drop'|'catch'|'snowball';
const tiers:Record<RecordGame,readonly [number,number]>={
  match:[2400,3600],ride:[5600,7000],memory:[1500,2100],
  drop:[12,18],catch:[8,12],snowball:[6,9],
};
/** Saved records earn bronze, silver and gold at game-specific thresholds. */
export function recordStars(game:RecordGame,score:number){
  if(!Number.isFinite(score)||score<=0)return 0;
  const [silver,gold]=tiers[game];
  return score>=gold?3:score>=silver?2:1;
}
