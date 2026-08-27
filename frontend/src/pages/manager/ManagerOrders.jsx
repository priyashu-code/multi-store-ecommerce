import { useEffect, useState } from 'react';
import api, { apiErrorMessage } from '../../services/api';
import { OrderStatusBadge } from '../../components/Badges';

const NEXT_STATUS = { PLACED: ['SHIPPED', 'CANCELLED'], SHIPPED: ['DELIVERED'] };

export default function ManagerOrders() {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');

  const load = () => api.get('/orders').then((res) => setOrders(res.data.data));

  useEffect(() => { load(); }, []);

  const updateStatus = async (orderId, status) => {
    setError('');
    try {
      await api.patch(`/orders/${orderId}/status`, { status });
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  };

  return (
    <div className="page">
      <div className="page-header"><h1>Orders for your store</h1></div>
      {error && <div className="error-banner">{error}</div>}

      {orders.length === 0 ? (
        <div className="empty-state">No orders yet.</div>
      ) : (
        <table className="data-table">
          <thead>
            <tr><th>Order</th><th>Customer</th><th className="num">Total</th><th>Status</th><th>Placed</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td>#{o.id}</td>
                <td>{o.customer_name}</td>
                <td className="num">₹{Number(o.total_amount).toLocaleString('en-IN')}</td>
                <td><OrderStatusBadge status={o.status} /></td>
                <td>{new Date(o.created_at).toLocaleDateString()}</td>
                <td style={{ display: 'flex', gap: 6 }}>
                  {(NEXT_STATUS[o.status] || []).map((next) => (
                    <button key={next} className="btn btn-outline btn-sm" onClick={() => updateStatus(o.id, next)}>
                      Mark {next.toLowerCase()}
                    </button>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
