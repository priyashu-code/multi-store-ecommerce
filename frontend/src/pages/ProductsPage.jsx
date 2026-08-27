import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../services/api';

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [params, setParams] = useSearchParams();
  const search = params.get('q') || '';

  useEffect(() => {
    setLoading(true);
    api
      .get('/products', { params: search ? { search } : {} })
      .then((res) => setProducts(res.data.data))
      .finally(() => setLoading(false));
  }, [search]);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Products</h1>
          <p>Availability is checked live across every store at checkout.</p>
        </div>
        <input
          placeholder="Search products or SKU…"
          defaultValue={search}
          onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {})}
          style={{ padding: '9px 14px', border: '1px solid var(--line)', borderRadius: 6, minWidth: 260 }}
        />
      </div>

      {loading && <div className="spinner-row">Loading products…</div>}

      {!loading && products.length === 0 && (
        <div className="empty-state">No products match your search.</div>
      )}

      <div className="product-grid">
        {products.map((p) => (
          <Link key={p.id} to={`/products/${p.id}`} className="product-card">
            <img src={p.image_url} alt={p.name} loading="lazy" />
            <div className="body">
              <div className="sku">{p.sku}</div>
              <strong>{p.name}</strong>
              <span className="price">₹{Number(p.price).toLocaleString('en-IN')}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
