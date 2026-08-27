import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../services/api';
import { OrderStatusBadge } from '../components/Badges';

const STEPS = ['PLACED', 'SHIPPED', 'DELIVERED'];

export default function OrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/orders/${id}`).then((res) => setOrder(res.data.data)).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="spinner-row">Loading order…</div>;
  if (!order) return <div className="empty-state">Order not found.</div>;

  const currentStepIdx = STEPS.indexOf(order.status);

  return (
    <div className="page" style={{ maxWidth: 720 }}>
      <div className="page-header">
        <h1>Order #{order.id}</h1>
        <OrderStatusBadge status={order.status} />
      </div>

      {order.status !== 'CANCELLED' && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            {STEPS.map((step, i) => (
              <div key={step} style={{ flex: 1, textAlign: 'center' }}>
                <div
                  style={{
                    width: 14, height: 14, borderRadius: '50%', margin: '0 auto 8px',
                    background: i <= currentStepIdx ? 'var(--teal)' : 'var(--line)',
                  }}
                />
                <div style={{ fontSize: 13, fontWeight: 600, color: i <= currentStepIdx ? 'var(--ink)' : 'var(--slate-light)' }}>
                  {step}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card" style={{ marginBottom: 20 }}>
        <p><strong>Fulfilled by:</strong> {order.store_name}</p>
        <p><strong>Shipping address:</strong> {order.shipping_address}</p>
        <p><strong>Placed:</strong> {new Date(order.created_at).toLocaleString()}</p>
      </div>

      <table className="data-table">
        <thead>
          <tr><th>Product</th><th>SKU</th><th className="num">Qty</th><th className="num">Unit price</th><th className="num">Subtotal</th></tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id}>
              <td>{item.product_name}</td>
              <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{item.sku}</td>
              <td className="num">{item.quantity}</td>
              <td className="num">₹{Number(item.unit_price).toLocaleString('en-IN')}</td>
              <td className="num">₹{(Number(item.unit_price) * item.quantity).toLocaleString('en-IN')}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ textAlign: 'right', marginTop: 16, fontFamily: 'var(--font-mono)', fontSize: 18 }}>
        Total: ₹{Number(order.total_amount).toLocaleString('en-IN')}
      </div>
    </div>
  );
}
