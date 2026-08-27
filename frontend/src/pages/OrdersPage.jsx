import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { OrderStatusBadge } from '../components/Badges';

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/orders/my').then((res) => setOrders(res.data.data)).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="spinner-row">Loading orders…</div>;

  return (
    <div className="page">
      <div className="page-header"><h1>Your orders</h1></div>

      {orders.length === 0 ? (
        <div className="empty-state">
          No orders yet. <Link to="/products">Start shopping</Link>
        </div>
      ) : (
        <table className="data-table">
          <thead>
            <tr><th>Order</th><th>Store</th><th className="num">Total</th><th>Status</th><th>Placed</th></tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td><Link to={`/orders/${o.id}`}>#{o.id}</Link></td>
                <td>{o.store_name}</td>
                <td className="num">₹{Number(o.total_amount).toLocaleString('en-IN')}</td>
                <td><OrderStatusBadge status={o.status} /></td>
                <td>{new Date(o.created_at).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
