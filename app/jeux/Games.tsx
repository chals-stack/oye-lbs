'use client';

import {useRouter} from 'next/navigation';
import {useArcadeProgress} from '../arcade-progress';
import Arcade, {type Game} from '../minigames/Arcade';

export default function Games({initialGame}: {initialGame: Game}) {
  const router = useRouter();
  const {tickets, stamps, bestScores, rewardTickets} = useArcadeProgress();
  return <main aria-label="Mini-jeux Oye">
    <Arcade standalone initialGame={initialGame} tickets={tickets} stamps={stamps} bestScores={bestScores} onReward={rewardTickets}
      onClose={() => router.push('/')}/>
  </main>;
}
