import { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL;

const styles = `
  .leaves-page h1 { margin: 0 0 16px; }
  .leaves-page .panel { background: #fff; border-radius: 10px; padding: 20px; margin-bottom: 20px; }
  .leaves-page h2 { margin: 0 0 12px; font-size: 1.1rem; }
  .leaves-page .row { display: flex; flex-wrap: wrap; gap: 10px; align-items: end; margin-bottom: 14px; }
  .leaves-page label { display: grid; gap: 6px; font-weight: 600; font-size: 0.9rem; }
  .leaves-page input, .leaves-page select { padding: 10px; font: inherit; border: 1px solid #9db3b0; border-radius: 6px; }
  .leaves-page button { padding: 10px 16px; border: 0; border-radius: 6px; background: #123c3a; color: #fff; font: inherit; cursor: pointer; }
  .leaves-page button.small { padding: 6px 10px; font-size: 0.85rem; }
  .leaves-page button.approve { background: #1d6b3a; }
  .leaves-page button.danger { background: #b3261e; }
  .leaves-page button:disabled { opacity: 0.6; cursor: default; }
  .leaves-page .table-wrap { overflow-x: auto; }
  .leaves-page table { width: 100%; border-collapse: collapse; background: #fff; }
  .leaves-page th, .leaves-page td { padding: 10px 12px; border-bottom: 1px solid #ddd; text-align: left; white-space: nowrap; }
  .leaves-page .badge { padding: 3px 8px; border-radius: 999px; font-size: 0.85rem; }
  .leaves-page .pending { background: #fde9c4; color: #8a5a00; }
  .leaves-page .approved { background: #d9f2e3; color: #1d6b3a; }
  .leaves-page .rejected { background: #f7d6d3; color: #b3261e; }
  .leaves-page .actions { display: flex; gap: 6px; }
  .leaves-page .error { color: #b3261e; }
  .leaves-page .muted { color: #6b7d7b; }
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

export default function Leaves() {
  const [types, setTypes] = useState([]);
  const [requests, setRequests] = useState([]);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [typeForm, setTypeForm] = useState({ name: '', annualQuota: '' });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  async function loadTypes() {
    setTypes(await request('/admin/leaves/types'));
  }

  async function loadRequests() {
    setLoading(true);
    try {
      const query = statusFilter ? `?status=${statusFilter}` : '';
      setRequests(await request(`/admin/leaves/requests${query}`));
      setError('');
    } catch (err) {
      setError(err.message || 'Unable to load requests');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTypes().catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    loadRequests();
  }, [statusFilter]);

  async function addType(e) {
    e.preventDefault();
    setError('');
    try {
      await request('/admin/leaves/types', {
        method: 'POST',
        body: JSON.stringify({
          name: typeForm.name,
          annualQuota: Number(typeForm.annualQuota),
        }),
      });
      setTypeForm({ name: '', annualQuota: '' });
      await loadTypes();
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeType(id) {
    setError('');
    try {
      await request(`/admin/leaves/types/${id}`, { method: 'DELETE' });
      await loadTypes();
    } catch (err) {
      setError(err.message);
    }
  }

  async function decide(id, action) {
    const note = action === 'reject' ? window.prompt('Reject reason (optional)') ?? '' : '';
    if (action === 'reject' && note === null) return;

    setBusyId(id);
    setError('');
    try {
      await request(`/admin/leaves/requests/${id}/decision`, {
        method: 'PUT',
        body: JSON.stringify({ action, note }),
      });
      await loadRequests();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="leaves-page">
      <style>{styles}</style>
      <h1>Leaves</h1>

      {error && <p className="error" role="alert">{error}</p>}

      <section className="panel">
        <h2>Leave types</h2>
        <form className="row" onSubmit={addType}>
          <label>
            Name
            <input
              value={typeForm.name}
              onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })}
              required
            />
          </label>
          <label>
            Annual quota (days)
            <input
              type="number"
              min="0"
              max="365"
              value={typeForm.annualQuota}
              onChange={(e) => setTypeForm({ ...typeForm, annualQuota: e.target.value })}
              required
            />
          </label>
          <button>Add type</button>
        </form>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Annual quota</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {types.length === 0 && (
                <tr><td colSpan="3" className="muted">No leave types yet</td></tr>
              )}
              {types.map((t) => (
                <tr key={t.id}>
                  <td>{t.name}</td>
                  <td>{t.annualQuota} days</td>
                  <td>
                    <button className="small danger" onClick={() => removeType(t.id)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h2>Leave requests</h2>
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

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Type</th>
                <th>From</th>
                <th>To</th>
                <th>Days</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan="9">Loading…</td></tr>}
              {!loading && requests.length === 0 && (
                <tr><td colSpan="9" className="muted">No requests found</td></tr>
              )}
              {!loading &&
                requests.map((r) => (
                  <tr key={r.id}>
                    <td>{r.employeeCode}</td>
                    <td>{r.name}</td>
                    <td>{r.leaveType}</td>
                    <td>{r.fromDate}</td>
                    <td>{r.toDate}</td>
                    <td>{r.days}</td>
                    <td>{r.reason || '-'}</td>
                    <td>
                      <span className={`badge ${r.status}`}>{r.status}</span>
                      {r.adminNote && <div className="muted">{r.adminNote}</div>}
                    </td>
                    <td>
                      {r.status === 'pending' && (
                        <div className="actions">
                          <button
                            className="small approve"
                            disabled={busyId === r.id}
                            onClick={() => decide(r.id, 'approve')}
                          >
                            Approve
                          </button>
                          <button
                            className="small danger"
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
      </section>
    </div>
  );
}