import Games from './Games';
import {buildMetadata} from '../i18n/metadata';

export const generateMetadata = () => buildMetadata('games');

export default async function GamesPage({searchParams}: {
  searchParams: Promise<{jeu?: string | string[]}>;
}) {
  const {jeu} = await searchParams;
  const game = jeu === 'match' || jeu === 'ride' || jeu === 'memory' || jeu === 'drop' ? jeu : 'hub';
  return <Games key={game} initialGame={game}/>;
}
