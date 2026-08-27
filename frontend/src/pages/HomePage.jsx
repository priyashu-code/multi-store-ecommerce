import { Link } from 'react-router-dom';

export default function HomePage() {
  return (
    <div className="page">
      <div style={{ maxWidth: 640 }}>
        <p style={{ fontFamily: 'var(--font-mono)', color: 'var(--teal-dark)', fontSize: 13, marginBottom: 6 }}>
          NEAREST-STORE FULFILLMENT
        </p>
        <h1 style={{ fontSize: 40, lineHeight: 1.15 }}>
          Stock lives in stores. Orders find the nearest one that has it.
        </h1>
        <p style={{ color: 'var(--slate)', fontSize: 16, marginTop: 12 }}>
          Depot checks every store's live inventory, picks the closest one that can
          actually fulfil your order, and locks the stock before anyone else can take it —
          even if a hundred people click "buy" at the same time.
        </p>
        <div style={{ marginTop: 24, display: 'flex', gap: 12 }}>
          <Link to="/products" className="btn btn-teal">Browse products</Link>
          <Link to="/register" className="btn btn-outline">Create an account</Link>
        </div>
      </div>
    </div>
  );
}
