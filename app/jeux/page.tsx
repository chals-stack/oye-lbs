import type {Metadata} from 'next';
import Games from './Games';

export const metadata: Metadata = {
  title: 'Mini-jeux — Oye',
  description: 'Quatre mini-jeux accessibles sur téléphone et ordinateur.',
};

export default function GamesPage() {
  return <Games/>;
}
