import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api, { apiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { StockBadge } from '../components/Badges';

export default function ProductDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [product, setProduct] = useState(null);
  const [availability, setAvailability] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get(`/products/${id}`),
      api.get(`/inventory/product/${id}/availability`),
    ])
      .then(([p, a]) => {
        setProduct(p.data.data);
        setAvailability(a.data.data);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const totalAvailable = availability.reduce((sum, row) => sum + row.availableQuantity, 0);

  const handleAddToCart = async () => {
    setMessage(null);
    try {
      await api.post('/cart/items', { productId: Number(id), quantity });
      setMessage({ type: 'success', text: `Added ${quantity} × ${product.name} to your cart.` });
    } catch (err) {
      setMessage({ type: 'error', text: apiErrorMessage(err) });
    }
  };

  if (loading) return <div className="spinner-row">Loading…</div>;
  if (!product) return <div className="empty-state">Product not found.</div>;

  return (
    <div className="page" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 40 }}>
      <img src={product.image_url} alt={product.name} style={{ width: '100%', borderRadius: 8, aspectRatio: '4/3', objectFit: 'cover' }} />

      <div>
        <div className="sku" style={{ fontFamily: 'var(--font-mono)', color: 'var(--slate-light)', fontSize: 12 }}>{product.sku}</div>
        <h1>{product.name}</h1>
        <p style={{ color: 'var(--slate)' }}>{product.description}</p>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 28, margin: '12px 0' }}>
          ₹{Number(product.price).toLocaleString('en-IN')}
        </div>

        <StockBadge available={totalAvailable} />

        <div style={{ margin: '20px 0' }}>
          <h4 style={{ fontSize: 14, textTransform: 'uppercase', color: 'var(--slate)' }}>Availability by store</h4>
          <table className="data-table" style={{ marginTop: 8 }}>
            <thead>
              <tr><th>Store</th><th className="num">Available</th></tr>
            </thead>
            <tbody>
              {availability.map((row) => (
                <tr key={row.storeId}>
                  <td>{row.storeName}</td>
                  <td className="num">{row.availableQuantity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {message && (
          <div className={message.type === 'success' ? 'success-banner' : 'error-banner'}>{message.text}</div>
        )}

        {user?.role === 'customer' || !user ? (
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <div className="quantity-stepper">
              <button onClick={() => setQuantity((q) => Math.max(1, q - 1))}>−</button>
              <span>{quantity}</span>
              <button onClick={() => setQuantity((q) => q + 1)}>+</button>
            </div>
            <button className="btn btn-teal" onClick={handleAddToCart} disabled={totalAvailable === 0}>
              Add to cart
            </button>
          </div>
        ) : (
          <p style={{ color: 'var(--slate)', fontSize: 14 }}>Log in as a customer to purchase.</p>
        )}
      </div>
    </div>
  );
}
