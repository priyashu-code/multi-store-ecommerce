import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { OrderStatusBadge } from '../../components/Badges';

export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');

  useEffect(() => {
    api.get('/orders').then((res) => setOrders(res.data.data));
  }, []);

  const filtered = statusFilter === 'ALL' ? orders : orders.filter((o) => o.status === statusFilter);

  return (
    <div className="page">
      <div className="page-header">
        <h1>All orders</h1>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ padding: '8px 12px', border: '1px solid var(--line)', borderRadius: 6 }}>
          {['ALL', 'PLACED', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <table className="data-table">
        <thead><tr><th>Order</th><th>Customer</th><th>Store</th><th className="num">Total</th><th>Status</th><th>Placed</th></tr></thead>
        <tbody>
          {filtered.map((o) => (
            <tr key={o.id}>
              <td><Link to={`/orders/${o.id}`}>#{o.id}</Link></td>
              <td>{o.customer_name}</td>
              <td>{o.store_name}</td>
              <td className="num">₹{Number(o.total_amount).toLocaleString('en-IN')}</td>
              <td><OrderStatusBadge status={o.status} /></td>
              <td>{new Date(o.created_at).toLocaleDateString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
