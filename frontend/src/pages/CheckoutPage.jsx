import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { apiErrorMessage } from '../services/api';
import { RouteChip } from '../components/Badges';

// A handful of preset Delhi-NCR locations so the nearest-store logic
// is easy to demonstrate without requiring real geolocation.
const PRESET_LOCATIONS = [
  { label: 'Connaught Place, New Delhi', lat: 28.6315, lng: 77.2167, address: 'Connaught Place, New Delhi' },
  { label: 'DLF Cyber City, Gurugram', lat: 28.495, lng: 77.089, address: 'DLF Cyber City, Gurugram' },
  { label: 'Sector 62, Noida', lat: 28.6139, lng: 77.391, address: 'Sector 62, Noida' },
  { label: 'Dwarka, New Delhi', lat: 28.5921, lng: 77.046, address: 'Dwarka, New Delhi' },
];

export default function CheckoutPage() {
  const [locationIdx, setLocationIdx] = useState(0);
  const [customAddress, setCustomAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const navigate = useNavigate();

  const preset = PRESET_LOCATIONS[locationIdx];

  const handleCheckout = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/orders/checkout', {
        shippingAddress: customAddress || preset.address,
        shippingLat: preset.lat,
        shippingLng: preset.lng,
      });
      setResult(res.data.data);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="page" style={{ maxWidth: 560 }}>
        <div className="card">
          <h2>Order placed 🎉</h2>
          <p style={{ color: 'var(--slate)' }}>Order #{result.order.id} — ₹{Number(result.order.total_amount).toLocaleString('en-IN')}</p>
          <RouteChip storeName={result.fulfilledByStore.name} distanceKm={result.fulfilledByStore.distanceKm} />
          <p style={{ marginTop: 16, fontSize: 14, color: 'var(--slate)' }}>
            This is the nearest store to your shipping location that had every item in stock.
          </p>
          <button className="btn btn-primary" onClick={() => navigate(`/orders/${result.order.id}`)} style={{ marginTop: 16 }}>
            View order
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page" style={{ maxWidth: 560 }}>
      <h1>Checkout</h1>
      <p style={{ color: 'var(--slate)' }}>
        Pick (or simulate) your delivery location — we'll route your order to the nearest store that can fulfil it.
      </p>

      {error && <div className="error-banner">{error}</div>}

      <form onSubmit={handleCheckout} className="card">
        <div className="field">
          <label>Delivery location</label>
          <select value={locationIdx} onChange={(e) => setLocationIdx(Number(e.target.value))}>
            {PRESET_LOCATIONS.map((loc, i) => (
              <option key={loc.label} value={i}>{loc.label}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Delivery address (optional detail)</label>
          <input
            placeholder="Flat / street / landmark…"
            value={customAddress}
            onChange={(e) => setCustomAddress(e.target.value)}
          />
        </div>
        <button className="btn btn-teal" type="submit" disabled={submitting} style={{ width: '100%' }}>
          {submitting ? 'Placing order…' : 'Place order'}
        </button>
      </form>
    </div>
  );
}
