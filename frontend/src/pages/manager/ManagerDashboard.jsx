import { useEffect, useState } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { OrderStatusBadge } from '../../components/Badges';

export default function ManagerDashboard() {
  const { user } = useAuth();
  const [inventory, setInventory] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get(`/inventory/store/${user.store_id}`),
      api.get('/orders'),
    ])
      .then(([inv, ord]) => {
        setInventory(inv.data.data);
        setOrders(ord.data.data);
      })
      .finally(() => setLoading(false));
  }, [user.store_id]);

  if (loading) return <div className="spinner-row">Loading dashboard…</div>;

  const totalProducts = inventory.length;
  const totalAvailable = inventory.reduce((s, i) => s + Number(i.available_quantity), 0);
  const lowStock = inventory.filter((i) => Number(i.available_quantity) <= 5);
  const recentOrders = orders.slice(0, 5);
  const ordersByStatus = orders.reduce((acc, o) => ({ ...acc, [o.status]: (acc[o.status] || 0) + 1 }), {});

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Store dashboard</h1>
          <p>Live view for your assigned store.</p>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card"><div className="label">Products stocked</div><div className="value">{totalProducts}</div></div>
        <div className="stat-card"><div className="label">Units available</div><div className="value">{totalAvailable}</div></div>
        <div className="stat-card"><div className="label">Low-stock items</div><div className="value">{lowStock.length}</div></div>
        <div className="stat-card"><div className="label">Orders (all time)</div><div className="value">{orders.length}</div></div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        <div>
          <h3>Recent orders</h3>
          {recentOrders.length === 0 ? (
            <div className="empty-state">No orders yet.</div>
          ) : (
            <table className="data-table">
              <thead><tr><th>Order</th><th>Customer</th><th>Status</th></tr></thead>
              <tbody>
                {recentOrders.map((o) => (
                  <tr key={o.id}>
                    <td>#{o.id}</td>
                    <td>{o.customer_name}</td>
                    <td><OrderStatusBadge status={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div>
          <h3>Low-stock items</h3>
          {lowStock.length === 0 ? (
            <div className="empty-state">Everything is well stocked.</div>
          ) : (
            <table className="data-table">
              <thead><tr><th>Product</th><th className="num">Available</th></tr></thead>
              <tbody>
                {lowStock.map((i) => (
                  <tr key={i.id}><td>{i.product_name}</td><td className="num">{i.available_quantity}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <h3 style={{ marginTop: 28 }}>Orders by status</h3>
      <div className="stat-grid">
        {['PLACED', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((status) => (
          <div className="stat-card" key={status}>
            <div className="label">{status}</div>
            <div className="value">{ordersByStatus[status] || 0}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
