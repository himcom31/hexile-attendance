import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL;

const styles = `
  .dashboard-page h1 { margin: 0 0 4px; }
  .dashboard-page .subtitle { margin: 0 0 20px; color: #6b7d7b; }
  .dashboard-page .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin-bottom: 24px; }
  .dashboard-page .card { padding: 18px; border-radius: 10px; background: #fff; border-top: 4px solid #123c3a; }
  .dashboard-page .card strong { display: block; font-size: 1.9rem; margin-top: 6px; }
  .dashboard-page .card.late { border-top-color: #f0b44c; }
  .dashboard-page .card.absent { border-top-color: #b3261e; }
  .dashboard-page .card.leave { border-top-color: #6b7d7b; }
  .dashboard-page .card.pending { border-top-color: #1f3d7a; }
  .dashboard-page h2 { font-size: 1.1rem; margin: 0 0 10px; }
  .dashboard-page .table-wrap { overflow-x: auto; background: #fff; border-radius: 10px; margin-bottom: 24px; }
  .dashboard-page table { width: 100%; border-collapse: collapse; }
  .dashboard-page th, .dashboard-page td { padding: 10px 12px; border-bottom: 1px solid #ddd; text-align: left; white-space: nowrap; }
  .dashboard-page .badge { padding: 3px 8px; border-radius: 999px; font-size: 0.85rem; }
  .dashboard-page .present { background: #d9f2e3; color: #1d6b3a; }
  .dashboard-page .late { background: #fde9c4; color: #8a5a00; }
  .dashboard-page .error { color: #b3261e; }
  .dashboard-page .muted { color: #6b7d7b; }
`;

export default function Dashboard() {
  const admin = useOutletContext();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/admin/dashboard`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
    })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.message);
        setData(body);
      })
      .catch((err) => setError(err.message || 'Unable to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="dashboard-page">
      <style>{styles}</style>
      <h1>Dashboard</h1>
      <p className="subtitle">Welcome, {admin.email}</p>

      {error && <p className="error" role="alert">{error}</p>}
      {loading && <p className="muted">Loading…</p>}

      {data && (
        <>
          <p className="muted">Today: {data.date}{data.offDay ? ' (holiday / weekly off)' : ''}</p>

          <div className="cards">
            <div className="card">Total Employees<strong>{data.totalActive}</strong></div>
            <div className="card">Present<strong>{data.present}</strong></div>
            <div className="card late">Late<strong>{data.late}</strong></div>
            <div className="card absent">Absent<strong>{data.absent}</strong></div>
            <div className="card leave">On Leave<strong>{data.onLeave}</strong></div>
            <div className="card pending">Pending leaves<strong>{data.pendingLeaves}</strong></div>
            <div className="card pending">Pending corrections<strong>{data.pendingCorrections}</strong></div>
          </div>

          <h2>Department-wise</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Present</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {data.departments.length === 0 && (
                  <tr><td colSpan="3" className="muted">No active employees</td></tr>
                )}
                {data.departments.map((d) => (
                  <tr key={d.department}>
                    <td>{d.department}</td>
                    <td>{d.present}</td>
                    <td>{d.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2>Latest check-ins</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Department</th>
                  <th>Check In</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.recent.length === 0 && (
                  <tr><td colSpan="5" className="muted">No check-ins yet today</td></tr>
                )}
                {data.recent.map((r) => (
                  <tr key={r.id}>
                    <td>{r.employeeCode}</td>
                    <td>{r.name}</td>
                    <td>{r.department || '-'}</td>
                    <td>{r.checkIn}</td>
                    <td><span className={`badge ${r.status}`}>{r.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}