import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';

export default function ProtectedRoute() {
  const [admin, setAdmin] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/admin/me`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(setAdmin)
      .catch(() => {})
      .finally(() => setChecking(false));
  }, []);

  if (checking) return <p className="center">Loading…</p>;
  if (!admin) return <Navigate to="/login" replace />;
  return <Outlet context={admin} />;
}