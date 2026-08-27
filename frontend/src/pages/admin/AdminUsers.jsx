import { useEffect, useState } from 'react';
import api, { apiErrorMessage } from '../../services/api';

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [stores, setStores] = useState([]);
  const [error, setError] = useState('');
  const [pendingRole, setPendingRole] = useState({});
  const [pendingStore, setPendingStore] = useState({});

  const load = () => api.get('/users').then((res) => setUsers(res.data.data));

  useEffect(() => {
    load();
    api.get('/stores').then((res) => setStores(res.data.data));
  }, []);

  const applyChange = async (user) => {
    setError('');
    const role = pendingRole[user.id] ?? user.role;
    const storeId = role === 'store_manager' ? (pendingStore[user.id] ?? user.store_id) : null;
    try {
      await api.patch(`/users/${user.id}/role`, { role, storeId });
      load();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  };

  return (
    <div className="page">
      <div className="page-header"><h1>Users</h1></div>
      {error && <div className="error-banner">{error}</div>}

      <table className="data-table">
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Assigned store</th><th></th></tr></thead>
        <tbody>
          {users.map((u) => {
            const role = pendingRole[u.id] ?? u.role;
            return (
              <tr key={u.id}>
                <td>{u.name}</td>
                <td>{u.email}</td>
                <td>
                  <select value={role} onChange={(e) => setPendingRole((prev) => ({ ...prev, [u.id]: e.target.value }))}>
                    <option value="customer">customer</option>
                    <option value="store_manager">store_manager</option>
                    <option value="admin">admin</option>
                  </select>
                </td>
                <td>
                  {role === 'store_manager' ? (
                    <select
                      value={pendingStore[u.id] ?? u.store_id ?? ''}
                      onChange={(e) => setPendingStore((prev) => ({ ...prev, [u.id]: Number(e.target.value) }))}
                    >
                      <option value="">Select store…</option>
                      {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  ) : '—'}
                </td>
                <td><button className="btn btn-outline btn-sm" onClick={() => applyChange(u)}>Save</button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
