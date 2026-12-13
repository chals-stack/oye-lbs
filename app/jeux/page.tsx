import type {Metadata} from 'next';
import Games from './Games';

export const metadata: Metadata = {
  title: 'Mini-jeux — Oye',
  description: 'Quatre mini-jeux accessibles sur téléphone et ordinateur.',
};

export default async function GamesPage({searchParams}: {
  searchParams: Promise<{jeu?: string | string[]}>;
}) {
  const {jeu} = await searchParams;
  const game = jeu === 'match' || jeu === 'ride' || jeu === 'memory' || jeu === 'drop' ? jeu : 'hub';
  return <Games key={game} initialGame={game}/>;
}
