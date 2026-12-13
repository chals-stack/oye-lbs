const points = new Intl.NumberFormat('fr-FR');

export default function MiniRecord({score}: {score?: number}) {
  if (score === undefined) return null;
  return <p className="mini-record">Record personnel · {points.format(score)} pts</p>;
}
