import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL;

const links = [
  { to: '/', label: 'Dashboard' },
  { to: '/employees', label: 'Employees' },
  { to: '/attendance', label: 'Attendance' },
  { to: '/corrections', label: 'Corrections', badge: 'corrections' },
  { to: '/leaves', label: 'Leaves', badge: 'leaves' },
  { to: '/shifts', label: 'Shifts & Holidays' },
  { to: '/office', label: 'Office Location' },
  { to: '/reports', label: 'Reports' },
  { to: '/settings', label: 'Settings' },
];

const styles = `
  body { margin: 0; font-family: system-ui, sans-serif; }
  .layout, .layout * { box-sizing: border-box; }
  .layout { display: flex; min-height: 100vh; background: #f3f6f5; color: #152b2a; }
  .sidebar { width: 230px; display: flex; flex-direction: column; gap: 4px; padding: 20px 12px; background: #123c3a; color: #fff; }
  .sidebar h2 { margin: 0 8px 16px; }
  .sidebar a { display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; border-radius: 6px; color: #fff; text-decoration: none; }
  .sidebar a.active { background: #f0b44c; color: #152b2a; }
  .sidebar .count { background: #f0b44c; color: #152b2a; border-radius: 999px; padding: 2px 8px; font-size: 0.8rem; font-weight: 700; }
  .sidebar a.active .count { background: #152b2a; color: #f0b44c; }
  .sidebar button { margin-top: auto; padding: 10px; border: 1px solid #fff; border-radius: 6px; background: transparent; color: #fff; font: inherit; cursor: pointer; }
  .content { flex: 1; padding: 28px; min-width: 0; }
  @media (max-width: 700px) {
    .layout { flex-direction: column; }
    .sidebar { width: 100%; }
    .content { padding: 16px; }
  }
`;

export default function Layout() {
  const admin = useOutletContext();
  const navigate = useNavigate();
  const location = useLocation();
  const [pending, setPending] = useState({ leaves: 0, corrections: 0 });

  // Har page change par pending counts refresh hote hain
  useEffect(() => {
    fetch(`${API_URL}/admin/dashboard/pending`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data && setPending(data))
      .catch(() => {});
  }, [location.pathname]);

  function logout() {
    localStorage.removeItem('token');
    navigate('/login', { replace: true });
  }

  return (
    <div className="layout">
      <style>{styles}</style>
      <aside className="sidebar">
        <h2>Attendance</h2>
        {links.map((link) => (
          <NavLink key={link.to} to={link.to} end>
            <span>{link.label}</span>
            {link.badge && pending[link.badge] > 0 && (
              <span className="count">{pending[link.badge]}</span>
            )}
          </NavLink>
        ))}
        <button onClick={logout}>Logout</button>
      </aside>
      <main className="content">
        <Outlet context={admin} />
      </main>
    </div>
  );
}