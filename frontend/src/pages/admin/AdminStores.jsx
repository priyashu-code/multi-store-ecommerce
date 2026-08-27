import { useEffect, useState } from 'react';
import api, { apiErrorMessage } from '../../services/api';

const EMPTY = { name: '', address: '', latitude: '', longitude: '' };

export default function AdminStores() {
  const [stores, setStores] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  const load = () => api.get('/stores').then((res) => setStores(res.data.data));
  useEffect(() => { load(); }, []);

  const handleChange = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const resetForm = () => { setForm(EMPTY); setEditingId(null); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const payload = { name: form.name, address: form.address, latitude: Number(form.latitude), longitude: Number(form.longitude) };
    try {
      if (editingId) await api.put(`/stores/${editingId}`, payload);
      else await api.post('/stores', payload);
      resetForm();
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  };

  const startEdit = (s) => {
    setEditingId(s.id);
    setForm({ name: s.name, address: s.address, latitude: s.latitude, longitude: s.longitude });
  };

  const remove = async (id) => {
    if (!confirm('Delete this store? This also removes its inventory.')) return;
    await api.delete(`/stores/${id}`);
    load();
  };

  return (
    <div className="page">
      <div className="page-header"><h1>Stores</h1></div>
      {error && <div className="error-banner">{error}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '340px 1fr', gap: 24 }}>
        <form onSubmit={handleSubmit} className="card">
          <h3>{editingId ? 'Edit store' : 'New store'}</h3>
          <div className="field"><label>Name</label><input value={form.name} onChange={handleChange('name')} required /></div>
          <div className="field"><label>Address</label><input value={form.address} onChange={handleChange('address')} required /></div>
          <div className="field"><label>Latitude</label><input type="number" step="any" value={form.latitude} onChange={handleChange('latitude')} required /></div>
          <div className="field"><label>Longitude</label><input type="number" step="any" value={form.longitude} onChange={handleChange('longitude')} required /></div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-teal" type="submit">{editingId ? 'Save changes' : 'Create store'}</button>
            {editingId && <button type="button" className="btn btn-outline" onClick={resetForm}>Cancel</button>}
          </div>
        </form>

        <table className="data-table" style={{ alignSelf: 'start' }}>
          <thead><tr><th>Name</th><th>Address</th><th className="num">Lat</th><th className="num">Lng</th><th></th></tr></thead>
          <tbody>
            {stores.map((s) => (
              <tr key={s.id}>
                <td>{s.name}</td>
                <td>{s.address}</td>
                <td className="num">{s.latitude}</td>
                <td className="num">{s.longitude}</td>
                <td style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-outline btn-sm" onClick={() => startEdit(s)}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => remove(s.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
