import { useEffect, useState } from 'react';
import api from '../../services/api';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.get('/stats').then((res) => setStats(res.data.data));
  }, []);

  if (!stats) return <div className="spinner-row">Loading stats…</div>;

  return (
    <div className="page">
      <div className="page-header"><h1>Admin dashboard</h1></div>

      <div className="stat-grid">
        <div className="stat-card"><div className="label">Total users</div><div className="value">{stats.totalUsers}</div></div>
        <div className="stat-card"><div className="label">Customers</div><div className="value">{stats.usersByRole.customer || 0}</div></div>
        <div className="stat-card"><div className="label">Store managers</div><div className="value">{stats.usersByRole.store_manager || 0}</div></div>
        <div className="stat-card"><div className="label">Stores</div><div className="value">{stats.totalStores}</div></div>
        <div className="stat-card"><div className="label">Products</div><div className="value">{stats.totalProducts}</div></div>
        <div className="stat-card"><div className="label">Revenue</div><div className="value">₹{Number(stats.totalRevenue).toLocaleString('en-IN')}</div></div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        <div>
          <h3>Orders by status</h3>
          <table className="data-table">
            <tbody>
              {['PLACED', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((s) => (
                <tr key={s}><td>{s}</td><td className="num">{stats.ordersByStatus[s] || 0}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <h3>Low-stock inventory (system-wide)</h3>
          {stats.lowStockItems.length === 0 ? (
            <div className="empty-state">Nothing is running low.</div>
          ) : (
            <table className="data-table">
              <thead><tr><th>Product</th><th>Store</th><th className="num">Available</th></tr></thead>
              <tbody>
                {stats.lowStockItems.map((item) => (
                  <tr key={item.id}>
                    <td>{item.product_name}</td>
                    <td>{item.store_name}</td>
                    <td className="num">{item.available_quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
