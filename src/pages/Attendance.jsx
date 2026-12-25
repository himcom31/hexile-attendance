import { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL;
const todayIST = () => new Date().toLocaleDateString('en-CA');

const FIELD_LABELS = { check_in: 'Check in', check_out: 'Check out' };

const styles = `
  .attendance-page h1 { margin: 0 0 16px; }
  .attendance-page .filters { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 16px; }
  .attendance-page input { padding: 10px; font: inherit; border: 1px solid #9db3b0; border-radius: 6px; }
  .attendance-page .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 20px; }
  .attendance-page .card { padding: 16px; border-radius: 10px; background: #fff; border-top: 4px solid #123c3a; }
  .attendance-page .card strong { display: block; font-size: 1.8rem; }
  .attendance-page .panel { background: #fff; border-radius: 10px; padding: 16px; margin-bottom: 20px; }
  .attendance-page .panel-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
  .attendance-page .panel h2 { margin: 0; font-size: 1.05rem; }
  .attendance-page .table-wrap { overflow-x: auto; background: #fff; border-radius: 10px; }
  .attendance-page table { width: 100%; border-collapse: collapse; }
  .attendance-page th, .attendance-page td { padding: 10px 12px; border-bottom: 1px solid #ddd; text-align: left; white-space: nowrap; }
  .attendance-page button { padding: 6px 10px; border: 0; border-radius: 6px; background: #123c3a; color: #fff; font: inherit; font-size: 0.85rem; cursor: pointer; }
  .attendance-page button.secondary { background: #e4ecea; color: #152b2a; }
  .attendance-page .badge { padding: 3px 8px; border-radius: 999px; font-size: 0.85rem; margin-right: 4px; }
  .attendance-page .present { background: #d9f2e3; color: #1d6b3a; }
  .attendance-page .late { background: #fde9c4; color: #8a5a00; }
  .attendance-page .mock { background: #f7d6d3; color: #b3261e; }
  .attendance-page .live { background: #dbe7ff; color: #1f3d7a; }
  .attendance-page .error { color: #b3261e; }
  .attendance-page .muted { color: #6b7d7b; }
`;

async function request(path) {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.message);
  return body;
}

function formatWorked(minutes) {
  if (minutes == null) return '-';
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export default function Attendance() {
  const [date, setDate] = useState(todayIST());
  const [department, setDepartment] = useState('');
  const [departments, setDepartments] = useState([]);
  const [data, setData] = useState(null);
  const [history, setHistory] = useState(null); // { id, rows }
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    request('/admin/employees/departments')
      .then(setDepartments)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const params = new URLSearchParams({ date, department });
    setLoading(true);
    setError('');
    setHistory(null);
    request(`/admin/attendance?${params}`)
      .then(setData)
      .catch((err) => {
        setData(null);
        setError(err.message || 'Unable to load attendance');
      })
      .finally(() => setLoading(false));
  }, [date, department]);

  async function viewHistory(id) {
    setError('');
    setHistory({ id, rows: null });
    try {
      setHistory({ id, rows: await request(`/admin/attendance/${id}/audit`) });
    } catch (err) {
      setHistory(null);
      setError(err.message);
    }
  }

  const summary = data?.summary;

  return (
    <div className="attendance-page">
      <style>{styles}</style>
      <h1>Attendance</h1>

      <div className="filters">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <input
          list="attendance-dept-list"
          placeholder="Department (blank = all)"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
        />
        <datalist id="attendance-dept-list">
          {departments.map((d) => (
            <option key={d} value={d} />
          ))}
        </datalist>
      </div>

      {error && <p className="error" role="alert">{error}</p>}

      {summary && (
        <div className="cards">
          <div className="card">Total Employees<strong>{summary.totalActive}</strong></div>
          <div className="card">Present<strong>{summary.present}</strong></div>
          <div className="card">Late<strong>{summary.late}</strong></div>
          <div className="card">Absent<strong>{summary.absent}</strong></div>
        </div>
      )}

      {history && (
        <section className="panel">
          <div className="panel-head">
            <h2>Change history</h2>
            <button className="secondary" onClick={() => setHistory(null)}>Close</button>
          </div>
          {!history.rows && <p className="muted">Loading…</p>}
          {history.rows && history.rows.length === 0 && (
            <p className="muted">No changes recorded for this entry.</p>
          )}
          {history.rows && history.rows.length > 0 && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Field</th>
                    <th>Old</th>
                    <th>New</th>
                    <th>Changed by</th>
                    <th>When</th>
                  </tr>
                </thead>
                <tbody>
                  {history.rows.map((h, i) => (
                    <tr key={i}>
                      <td>{FIELD_LABELS[h.field] || h.field}</td>
                      <td>{h.oldValue || '-'}</td>
                      <td>{h.newValue || '-'}</td>
                      <td>{h.changedBy}</td>
                      <td>{h.changedAt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Department</th>
              <th>Check In</th>
              <th>Check Out</th>
              <th>Worked</th>
              <th>Distance</th>
              <th>Flags</th>
              <th>Status</th>
              <th>History</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan="10">Loading…</td></tr>}
            {!loading && data?.records.length === 0 && (
              <tr><td colSpan="10" className="muted">No attendance for {date}</td></tr>
            )}
            {!loading &&
              data?.records.map((r) => (
                <tr key={r.id}>
                  <td>{r.employeeCode}</td>
                  <td>{r.name}</td>
                  <td>{r.department || '-'}</td>
                  <td>{r.checkIn}</td>
                  <td>{r.checkOut || '-'}</td>
                  <td>{formatWorked(r.workedMinutes)}</td>
                  <td>{r.distance != null ? `${r.distance} m` : '-'}</td>
                  <td>
                    {r.isMock ? <span className="badge mock">Mock GPS</span> : null}
                    {r.livenessPassed ? <span className="badge live">Live</span> : null}
                    {!r.isMock && !r.livenessPassed ? '-' : null}
                  </td>
                  <td>
                    <span className={`badge ${r.status}`}>{r.status}</span>
                  </td>
                  <td>
                    <button className="secondary" onClick={() => viewHistory(r.id)}>
                      History
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}