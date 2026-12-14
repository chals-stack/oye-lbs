/** Three stars at the goal, two from 60%, one for any score. */
export function starsFor(score: number, goal: number) {
  if (score <= 0 || goal <= 0) return 0;
  if (score >= goal) return 3;
  if (score >= goal * 0.6) return 2;
  return 1;
}
