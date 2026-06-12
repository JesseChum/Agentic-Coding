interface Props {
  amount: number;
  hourlyRate: number;
}

export default function TrueCostBadge({ amount, hourlyRate }: Props) {
  if (!hourlyRate || hourlyRate <= 0) return null;

  const totalMinutes = Math.round((amount / hourlyRate) * 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  const label = hours > 0
    ? `${hours}h ${minutes > 0 ? `${minutes}m` : ''} of work`.trim()
    : `${minutes}m of work`;

  return (
    <span
      className="badge bg-amber-500/15 text-amber-400 border border-amber-500/20"
      data-testid="true-cost-badge"
      title={`At $${hourlyRate}/hr, this costs ${label}`}
    >
      ⏱ {label}
    </span>
  );
}
