import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'Oye — Campus de Noël LBS',
  description: 'Explore Lomé Business School en 3D, joue aux quatre défis du campus et défie tes amis dans Oye Arena.',
};
export default function Layout({children}:{children:React.ReactNode}) { return <html lang="fr"><body>{children}</body></html>; }
