import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { apiErrorMessage } from '../services/api';

export default function CartPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const load = () => {
    setLoading(true);
    api.get('/cart').then((res) => setItems(res.data.data.items)).finally(() => setLoading(false));
  };

  useEffect(load, []);

  const updateQty = async (itemId, quantity) => {
    if (quantity < 1) return;
    try {
      const res = await api.put(`/cart/items/${itemId}`, { quantity });
      setItems(res.data.data.items);
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  };

  const removeItem = async (itemId) => {
    const res = await api.delete(`/cart/items/${itemId}`);
    setItems(res.data.data.items);
  };

  const total = items.reduce((sum, i) => sum + Number(i.price) * i.quantity, 0);

  if (loading) return <div className="spinner-row">Loading cart…</div>;

  return (
    <div className="page">
      <div className="page-header">
        <h1>Your cart</h1>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {items.length === 0 ? (
        <div className="empty-state">
          Your cart is empty. <Link to="/products">Browse products</Link>
        </div>
      ) : (
        <>
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th><th>SKU</th><th className="num">Price</th><th className="num">Qty</th><th className="num">Subtotal</th><th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--slate)' }}>{item.sku}</td>
                  <td className="num">₹{Number(item.price).toLocaleString('en-IN')}</td>
                  <td className="num">
                    <div className="quantity-stepper" style={{ marginLeft: 'auto' }}>
                      <button onClick={() => updateQty(item.id, item.quantity - 1)}>−</button>
                      <span>{item.quantity}</span>
                      <button onClick={() => updateQty(item.id, item.quantity + 1)}>+</button>
                    </div>
                  </td>
                  <td className="num">₹{(Number(item.price) * item.quantity).toLocaleString('en-IN')}</td>
                  <td>
                    <button className="btn btn-danger btn-sm" onClick={() => removeItem(item.id)}>Remove</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 20, marginTop: 20 }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 20 }}>
              Total: ₹{total.toLocaleString('en-IN')}
            </span>
            <button className="btn btn-teal" onClick={() => navigate('/checkout')}>
              Proceed to checkout
            </button>
          </div>
        </>
      )}
    </div>
  );
}
