import { useEffect, useState } from 'react';
import api, { apiErrorMessage } from '../../services/api';
import { StockBadge } from '../../components/Badges';

export default function AdminInventory() {
  const [inventory, setInventory] = useState([]);
  const [stores, setStores] = useState([]);
  const [products, setProducts] = useState([]);
  const [editing, setEditing] = useState({});
  const [newRow, setNewRow] = useState({ storeId: '', productId: '', quantity: '' });
  const [error, setError] = useState('');

  const load = () => api.get('/inventory').then((res) => setInventory(res.data.data));

  useEffect(() => {
    load();
    api.get('/stores').then((res) => setStores(res.data.data));
    api.get('/products').then((res) => setProducts(res.data.data));
  }, []);

  const saveEdit = async (row) => {
    const qty = editing[row.id];
    if (qty === undefined) return;
    setError('');
    try {
      await api.put(`/inventory/${row.id}`, { quantity: Number(qty) });
      setEditing((prev) => { const next = { ...prev }; delete next[row.id]; return next; });
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  };

  const createRow = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/inventory', {
        storeId: Number(newRow.storeId),
        productId: Number(newRow.productId),
        quantity: Number(newRow.quantity),
      });
      setNewRow({ storeId: '', productId: '', quantity: '' });
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  };

  return (
    <div className="page">
      <div className="page-header"><h1>Inventory — all stores</h1></div>
      {error && <div className="error-banner">{error}</div>}

      <form onSubmit={createRow} className="card" style={{ marginBottom: 20, display: 'flex', gap: 12, alignItems: 'flex-end' }}>
        <div className="field" style={{ marginBottom: 0 }}>
          <label>Store</label>
          <select value={newRow.storeId} onChange={(e) => setNewRow({ ...newRow, storeId: e.target.value })} required>
            <option value="">Select store…</option>
            {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <label>Product</label>
          <select value={newRow.productId} onChange={(e) => setNewRow({ ...newRow, productId: e.target.value })} required>
            <option value="">Select product…</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <label>Quantity</label>
          <input type="number" min="0" value={newRow.quantity} onChange={(e) => setNewRow({ ...newRow, quantity: e.target.value })} required style={{ width: 100 }} />
        </div>
        <button className="btn btn-teal" type="submit">Add / set stock</button>
      </form>

      <table className="data-table">
        <thead>
          <tr><th>Store</th><th>Product</th><th>SKU</th><th className="num">Quantity</th><th className="num">Reserved</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
          {inventory.map((row) => (
            <tr key={row.id}>
              <td>{row.store_name}</td>
              <td>{row.product_name}</td>
              <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{row.sku}</td>
              <td className="num">
                <input
                  type="number" min={0}
                  value={editing[row.id] ?? row.quantity}
                  onChange={(e) => setEditing((prev) => ({ ...prev, [row.id]: e.target.value }))}
                  style={{ width: 70, textAlign: 'right', fontFamily: 'var(--font-mono)', border: '1px solid var(--line)', borderRadius: 4, padding: 4 }}
                />
              </td>
              <td className="num">{row.reserved_quantity}</td>
              <td><StockBadge available={Number(row.available_quantity)} /></td>
              <td><button className="btn btn-outline btn-sm" onClick={() => saveEdit(row)}>Save</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
