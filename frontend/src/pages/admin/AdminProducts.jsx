import { useEffect, useState } from 'react';
import api, { apiErrorMessage } from '../../services/api';

const EMPTY = { name: '', description: '', sku: '', price: '', imageUrl: '' };

export default function AdminProducts() {
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  const load = () => api.get('/products').then((res) => setProducts(res.data.data));
  useEffect(() => { load(); }, []);

  const handleChange = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const resetForm = () => { setForm(EMPTY); setEditingId(null); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) {
        await api.put(`/products/${editingId}`, {
          name: form.name, description: form.description, price: Number(form.price), imageUrl: form.imageUrl,
        });
      } else {
        await api.post('/products', {
          name: form.name, description: form.description, sku: form.sku, price: Number(form.price), imageUrl: form.imageUrl,
        });
      }
      resetForm();
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  };

  const startEdit = (p) => {
    setEditingId(p.id);
    setForm({ name: p.name, description: p.description || '', sku: p.sku, price: p.price, imageUrl: p.image_url || '' });
  };

  const remove = async (id) => {
    if (!confirm('Delete this product?')) return;
    await api.delete(`/products/${id}`);
    load();
  };

  return (
    <div className="page">
      <div className="page-header"><h1>Products</h1></div>

      {error && <div className="error-banner">{error}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '340px 1fr', gap: 24 }}>
        <form onSubmit={handleSubmit} className="card">
          <h3>{editingId ? 'Edit product' : 'New product'}</h3>
          <div className="field"><label>Name</label><input value={form.name} onChange={handleChange('name')} required /></div>
          <div className="field"><label>SKU</label><input value={form.sku} onChange={handleChange('sku')} required disabled={!!editingId} /></div>
          <div className="field"><label>Price (₹)</label><input type="number" step="0.01" min="0" value={form.price} onChange={handleChange('price')} required /></div>
          <div className="field"><label>Image URL</label><input value={form.imageUrl} onChange={handleChange('imageUrl')} /></div>
          <div className="field"><label>Description</label><textarea rows={3} value={form.description} onChange={handleChange('description')} /></div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-teal" type="submit">{editingId ? 'Save changes' : 'Create product'}</button>
            {editingId && <button type="button" className="btn btn-outline" onClick={resetForm}>Cancel</button>}
          </div>
        </form>

        <table className="data-table" style={{ alignSelf: 'start' }}>
          <thead><tr><th>Name</th><th>SKU</th><th className="num">Price</th><th></th></tr></thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td>{p.name}</td>
                <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{p.sku}</td>
                <td className="num">₹{Number(p.price).toLocaleString('en-IN')}</td>
                <td style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-outline btn-sm" onClick={() => startEdit(p)}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => remove(p.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
