import { useEffect, useState } from 'react';
import api, { apiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { getSocket } from '../../services/socket';

export default function ManagerInventory() {
  const { user, token } = useAuth();
  const [inventory, setInventory] = useState([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState({});
  const [error, setError] = useState('');
  const [liveFlash, setLiveFlash] = useState({});

  const load = () => {
    api.get(`/inventory/store/${user.store_id}`, { params: search ? { search } : {} })
      .then((res) => setInventory(res.data.data));
  };

  useEffect(load, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const socket = getSocket(token);
    const handler = (payload) => {
      if (payload.storeId !== user.store_id) return;
      setInventory((prev) =>
        prev.map((row) =>
          row.product_id === payload.productId
            ? { ...row, quantity: payload.quantity, reserved_quantity: payload.reservedQuantity, available_quantity: payload.availableQuantity }
            : row
        )
      );
      setLiveFlash((prev) => ({ ...prev, [payload.productId]: true }));
      setTimeout(() => setLiveFlash((prev) => ({ ...prev, [payload.productId]: false })), 1500);
    };
    socket.on('inventory:updated', handler);
    return () => socket.off('inventory:updated', handler);
  }, [token, user.store_id]);

  const saveEdit = async (row) => {
    const newQty = editing[row.id];
    if (newQty === undefined) return;
    setError('');
    try {
      await api.put(`/inventory/${row.id}`, { quantity: Number(newQty) });
      setEditing((prev) => { const next = { ...prev }; delete next[row.id]; return next; });
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Inventory</h1>
          <p>Updates in real time as orders are placed elsewhere — no refresh needed.</p>
        </div>
        <input
          placeholder="Search product or SKU…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ padding: '9px 14px', border: '1px solid var(--line)', borderRadius: 6, minWidth: 240 }}
        />
      </div>

      {error && <div className="error-banner">{error}</div>}

      <table className="data-table">
        <thead>
          <tr>
            <th>Product</th><th>SKU</th><th className="num">Quantity</th>
            <th className="num">Reserved</th><th className="num">Available</th>
            <th>Last updated</th><th></th>
          </tr>
        </thead>
        <tbody>
          {inventory.map((row) => (
            <tr key={row.id} style={{ background: liveFlash[row.product_id] ? 'var(--green-bg)' : undefined, transition: 'background 0.4s ease' }}>
              <td>{row.product_name}</td>
              <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{row.sku}</td>
              <td className="num">
                <input
                  type="number"
                  min={0}
                  value={editing[row.id] ?? row.quantity}
                  onChange={(e) => setEditing((prev) => ({ ...prev, [row.id]: e.target.value }))}
                  style={{ width: 70, textAlign: 'right', fontFamily: 'var(--font-mono)', border: '1px solid var(--line)', borderRadius: 4, padding: 4 }}
                />
              </td>
              <td className="num">{row.reserved_quantity}</td>
              <td className="num">{row.available_quantity}</td>
              <td>{new Date(row.updated_at).toLocaleTimeString()}</td>
              <td>
                <button className="btn btn-outline btn-sm" onClick={() => saveEdit(row)}>Save</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
