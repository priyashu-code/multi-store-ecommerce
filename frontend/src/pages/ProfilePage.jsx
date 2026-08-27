import { useAuth } from '../context/AuthContext';

export default function ProfilePage() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <div className="page" style={{ maxWidth: 480 }}>
      <h1>Profile</h1>
      <div className="card">
        <div className="field"><label>Name</label><div>{user.name}</div></div>
        <div className="field"><label>Email</label><div>{user.email}</div></div>
        <div className="field"><label>Role</label><div style={{ textTransform: 'capitalize' }}>{user.role.replace('_', ' ')}</div></div>
        <div className="field"><label>Member since</label><div>{new Date(user.created_at).toLocaleDateString()}</div></div>
      </div>
    </div>
  );
}
