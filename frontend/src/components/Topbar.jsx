import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Topbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="topbar">
      <NavLink to="/" className="brand">
        <span className="dot" /> Depot
      </NavLink>

      <nav className="nav-links">
        {!user && (
          <>
            <NavLink to="/products">Browse</NavLink>
            <NavLink to="/login">Log in</NavLink>
            <NavLink to="/register">Sign up</NavLink>
          </>
        )}

        {user?.role === 'customer' && (
          <>
            <NavLink to="/products">Browse</NavLink>
            <NavLink to="/cart">Cart</NavLink>
            <NavLink to="/orders">Orders</NavLink>
            <NavLink to="/profile">Profile</NavLink>
          </>
        )}

        {user?.role === 'store_manager' && (
          <>
            <NavLink to="/manager">Dashboard</NavLink>
            <NavLink to="/manager/inventory">Inventory</NavLink>
            <NavLink to="/manager/orders">Orders</NavLink>
          </>
        )}

        {user?.role === 'admin' && (
          <>
            <NavLink to="/admin">Dashboard</NavLink>
            <NavLink to="/admin/products">Products</NavLink>
            <NavLink to="/admin/stores">Stores</NavLink>
            <NavLink to="/admin/inventory">Inventory</NavLink>
            <NavLink to="/admin/orders">Orders</NavLink>
            <NavLink to="/admin/users">Users</NavLink>
          </>
        )}

        {user && (
          <button className="linklike" onClick={handleLogout}>
            Log out ({user.name.split(' ')[0]})
          </button>
        )}
      </nav>
    </header>
  );
}
