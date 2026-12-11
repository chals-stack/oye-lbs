import Link from 'next/link';

export default function LaunchLinks() {
  return <nav aria-label="Accès direct" className="oye-launch-links">
    <Link href="/jeux">Mini-jeux</Link>
    <Link href="/esport">Oye Arena</Link>
  </nav>;
}
