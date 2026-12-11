import type {Metadata} from 'next';
import Arena from './Arena';
import './arena.css';

export const metadata: Metadata = {
  title: 'Oye Arena — Sprint de Lomé',
  description: 'Défie un ami sur un contre-la-montre à moto dans Lomé.',
};

export default function EsportPage() {
  return <Arena/>;
}
