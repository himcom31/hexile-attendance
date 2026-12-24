import { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL;

const styles = `
  .corrections-page h1 { margin: 0 0 16px; }
  .corrections-page .row { display: flex; flex-wrap: wrap; gap: 10px; align-items: end; margin-bottom: 14px; }
  .corrections-page label { display: grid; gap: 6px; font-weight: 600; font-size: 0.9rem; }
  .corrections-page select { padding: 10px; font: inherit; border: 1px solid #9db3b0; border-radius: 6px; }
  .corrections-page button { padding: 6px 10px; border: 0; border-radius: 6px; background: #123c3a; color: #fff; font: inherit; font-size: 0.85rem; cursor: pointer; }
  .corrections-page button.approve { background: #1d6b3a; }
  .corrections-page button.danger { background: #b3261e; }
  .corrections-page button:disabled { opacity: 0.6; cursor: default; }
  .corrections-page .table-wrap { overflow-x: auto; background: #fff; border-radius: 10px; }
  .corrections-page table { width: 100%; border-collapse: collapse; }
  .corrections-page th, .corrections-page td { padding: 10px 12px; border-bottom: 1px solid #ddd; text-align: left; white-space: nowrap; }
  .corrections-page .badge { padding: 3px 8px; border-radius: 999px; font-size: 0.85rem; }
  .corrections-page .pending { background: #fde9c4; color: #8a5a00; }
  .corrections-page .approved { background: #d9f2e3; color: #1d6b3a; }
  .corrections-page .rejected { background: #f7d6d3; color: #b3261e; }
  .corrections-page .actions { display: flex; gap: 6px; }
  .corrections-page .error { color: #b3261e; }
  .corrections-page .muted { color: #6b7d7b; }
`;

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${localStorage.getItem('token')}`,
    },
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.message);
  return body;
}

export default function Corrections() {
  const [items, setItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    try {
      const query = statusFilter ? `?status=${statusFilter}` : '';
      setItems(await request(`/admin/corrections${query}`));
      setError('');
    } catch (err) {
      setError(err.message || 'Unable to load requests');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [statusFilter]);

  async function decide(id, action) {
    const note = action === 'reject' ? window.prompt('Reject reason (optional)') : '';
    if (action === 'reject' && note === null) return;

    setBusyId(id);
    setError('');
    try {
      await request(`/admin/corrections/${id}/decision`, {
        method: 'PUT',
        body: JSON.stringify({ action, note: note ?? '' }),
      });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="corrections-page">
      <style>{styles}</style>
      <h1>Attendance Corrections</h1>

      <div className="row">
        <label>
          Status
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="">All</option>
          </select>
        </label>
      </div>

      {error && <p className="error" role="alert">{error}</p>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Date</th>
              <th>Check In</th>
              <th>Check Out</th>
              <th>Reason</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan="8">Loading…</td></tr>}
            {!loading && items.length === 0 && (
              <tr><td colSpan="8" className="muted">No requests found</td></tr>
            )}
            {!loading &&
              items.map((r) => (
                <tr key={r.id}>
                  <td>{r.employeeCode}</td>
                  <td>{r.name}</td>
                  <td>{r.workDate}</td>
                  <td>{r.checkIn || '-'}</td>
                  <td>{r.checkOut || '-'}</td>
                  <td>{r.reason}</td>
                  <td>
                    <span className={`badge ${r.status}`}>{r.status}</span>
                    {r.adminNote && <div className="muted">{r.adminNote}</div>}
                  </td>
                  <td>
                    {r.status === 'pending' && (
                      <div className="actions">
                        <button
                          className="approve"
                          disabled={busyId === r.id}
                          onClick={() => decide(r.id, 'approve')}
                        >
                          Approve
                        </button>
                        <button
                          className="danger"
                          disabled={busyId === r.id}
                          onClick={() => decide(r.id, 'reject')}
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}