import Arena from './Arena';
import {buildMetadata} from '../i18n/metadata';
import './arena.css';

export const generateMetadata = () => buildMetadata('arena');

export default function EsportPage() {
  return <Arena/>;
}
