type Pose = {x: number; z: number; rot: number};
type Score = {game: string; score: number};

let onPose: ((pose: Pose) => void) | null = null;
let onScore: ((score: Score) => void) | null = null;

export function bindOnline(handlers: {pose: (pose: Pose) => void; score: (score: Score) => void}) {
  onPose = handlers.pose;
  onScore = handlers.score;
  return () => {
    onPose = null;
    onScore = null;
  };
}

export function reportPose(pose: Pose) {
  onPose?.(pose);
}

export function reportScore(game: string, score: number) {
  onScore?.({game, score});
}
