'use client';

import {useRouter} from 'next/navigation';
import {useArcadeProgress} from '../arcade-progress';
import Arcade from '../minigames/Arcade';

export default function Games() {
  const router = useRouter();
  const {tickets, stamps, rewardTickets} = useArcadeProgress();
  return <main aria-label="Mini-jeux Oye">
    <Arcade standalone tickets={tickets} stamps={stamps} onReward={rewardTickets}
      onClose={() => router.push('/')}/>
  </main>;
}
