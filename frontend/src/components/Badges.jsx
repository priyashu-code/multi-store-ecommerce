export function OrderStatusBadge({ status }) {
  const cls = {
    PLACED: 'badge-placed',
    SHIPPED: 'badge-shipped',
    DELIVERED: 'badge-delivered',
    CANCELLED: 'badge-cancelled',
  }[status] || 'badge-placed';

  return <span className={`badge ${cls}`}>{status}</span>;
}

export function StockBadge({ available }) {
  if (available <= 0) return <span className="badge badge-out-of-stock">Out of stock</span>;
  if (available <= 5) return <span className="badge badge-low-stock">Low stock · {available}</span>;
  return <span className="badge badge-in-stock">In stock · {available}</span>;
}

export function RouteChip({ storeName, distanceKm }) {
  return (
    <span className="route-chip">
      <span className="arrow">→</span> {storeName}
      {typeof distanceKm === 'number' ? ` · ${distanceKm.toFixed(1)}km` : ''}
    </span>
  );
}
