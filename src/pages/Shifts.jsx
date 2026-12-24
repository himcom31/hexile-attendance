import { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL;

const WEEK_DAYS = [
  { value: 0, label: 'Sun' },
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
];

const defaultShift = {
  checkInTime: '09:30',
  checkOutTime: '18:30',
  graceMinutes: 10,
  weeklyOffDays: [0],
};
const emptyHoliday = { name: '', date: '' };

const styles = `
  .shifts-page h1 { margin: 0 0 16px; }
  .shifts-page .panel { background: #fff; border-radius: 10px; padding: 20px; margin-bottom: 20px; }
  .shifts-page .panel h2 { margin: 0 0 12px; font-size: 1.1rem; }
  .shifts-page .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; align-items: end; }
  .shifts-page .days { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; grid-column: 1 / -1; }
  .shifts-page .days > span { font-weight: 600; font-size: 0.9rem; }
  .shifts-page .days label { display: flex; align-items: center; gap: 4px; font-weight: 400; }
  .shifts-page label { display: grid; gap: 6px; font-weight: 600; font-size: 0.9rem; }
  .shifts-page input { padding: 10px; font: inherit; border: 1px solid #9db3b0; border-radius: 6px; }
  .shifts-page button { padding: 10px 16px; border: 0; border-radius: 6px; background: #123c3a; color: #fff; font: inherit; cursor: pointer; }
  .shifts-page button.small { padding: 6px 10px; font-size: 0.85rem; background: #b3261e; }
  .shifts-page button:disabled { opacity: 0.6; cursor: default; }
  .shifts-page .table-wrap { overflow-x: auto; background: #fff; border-radius: 10px; }
  .shifts-page table { width: 100%; border-collapse: collapse; }
  .shifts-page th, .shifts-page td { padding: 10px 12px; border-bottom: 1px solid #ddd; text-align: left; }
  .shifts-page .msg { margin: 12px 0 0; }
  .shifts-page .error { color: #b3261e; }
  .shifts-page .success { color: #1d6b3a; }
  .shifts-page .muted { color: #6b7d7b; }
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

export default function Shifts() {
  const [shift, setShift] = useState(defaultShift);
  const [holidays, setHolidays] = useState([]);
  const [holiday, setHoliday] = useState(emptyHoliday);
  const [loading, setLoading] = useState(true);
  const [savingShift, setSavingShift] = useState(false);
  const [addingHoliday, setAddingHoliday] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  async function loadAll() {
    setLoading(true);
    try {
      const [savedShift, list] = await Promise.all([
        request('/admin/shift'),
        request('/admin/holidays'),
      ]);
      if (savedShift) setShift(savedShift);
      setHolidays(list);
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'Unable to load settings' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function showMessage(type, text) {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 3000);
  }

  function toggleOffDay(day) {
    setShift((prev) => ({
      ...prev,
      weeklyOffDays: prev.weeklyOffDays.includes(day)
        ? prev.weeklyOffDays.filter((d) => d !== day)
        : [...prev.weeklyOffDays, day],
    }));
  }

  async function saveShift(e) {
    e.preventDefault();
    setSavingShift(true);
    try {
      const saved = await request('/admin/shift', {
        method: 'PUT',
        body: JSON.stringify({
          checkInTime: shift.checkInTime,
          checkOutTime: shift.checkOutTime,
          graceMinutes: Number(shift.graceMinutes),
          weeklyOffDays: shift.weeklyOffDays,
        }),
      });
      setShift(saved);
      showMessage('success', 'Shift saved');
    } catch (err) {
      showMessage('error', err.message);
    } finally {
      setSavingShift(false);
    }
  }

  async function addHoliday(e) {
    e.preventDefault();
    setAddingHoliday(true);
    try {
      await request('/admin/holidays', {
        method: 'POST',
        body: JSON.stringify(holiday),
      });
      setHoliday(emptyHoliday);
      showMessage('success', 'Holiday added');
      setHolidays(await request('/admin/holidays'));
    } catch (err) {
      showMessage('error', err.message);
    } finally {
      setAddingHoliday(false);
    }
  }

  async function removeHoliday(id) {
    try {
      await request(`/admin/holidays/${id}`, { method: 'DELETE' });
      setHolidays((prev) => prev.filter((h) => h.id !== id));
      showMessage('success', 'Holiday removed');
    } catch (err) {
      showMessage('error', err.message);
    }
  }

  return (
    <div className="shifts-page">
      <style>{styles}</style>
      <h1>Shifts & Holidays</h1>

      <section className="panel">
        <h2>Office timing</h2>
        <form onSubmit={saveShift}>
          <div className="grid">
            <label>
              Check-in time
              <input
                type="time"
                value={shift.checkInTime}
                onChange={(e) => setShift({ ...shift, checkInTime: e.target.value })}
                required
              />
            </label>
            <label>
              Check-out time
              <input
                type="time"
                value={shift.checkOutTime}
                onChange={(e) => setShift({ ...shift, checkOutTime: e.target.value })}
                required
              />
            </label>
            <label>
              Grace minutes (0 to 120)
              <input
                type="number"
                min="0"
                max="120"
                value={shift.graceMinutes}
                onChange={(e) => setShift({ ...shift, graceMinutes: e.target.value })}
                required
              />
            </label>

            <div className="days">
              <span>Weekly off:</span>
              {WEEK_DAYS.map((d) => (
                <label key={d.value}>
                  <input
                    type="checkbox"
                    checked={shift.weeklyOffDays.includes(d.value)}
                    onChange={() => toggleOffDay(d.value)}
                  />
                  {d.label}
                </label>
              ))}
            </div>

            <button disabled={loading || savingShift}>
              {savingShift ? 'Saving…' : 'Save shift'}
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <h2>Holidays</h2>
        <form onSubmit={addHoliday} className="grid">
          <label>
            Holiday name
            <input
              value={holiday.name}
              onChange={(e) => setHoliday({ ...holiday, name: e.target.value })}
              required
            />
          </label>
          <label>
            Date
            <input
              type="date"
              value={holiday.date}
              onChange={(e) => setHoliday({ ...holiday, date: e.target.value })}
              required
            />
          </label>
          <button disabled={addingHoliday}>{addingHoliday ? 'Adding…' : 'Add holiday'}</button>
        </form>

        <div className="table-wrap" style={{ marginTop: 16 }}>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Name</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan="3">Loading…</td></tr>
              )}
              {!loading && holidays.length === 0 && (
                <tr><td colSpan="3" className="muted">No holidays added yet</td></tr>
              )}
              {!loading &&
                holidays.map((h) => (
                  <tr key={h.id}>
                    <td>{h.date}</td>
                    <td>{h.name}</td>
                    <td>
                      <button className="small" onClick={() => removeHoliday(h.id)}>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>

      {message.text && (
        <p className={`msg ${message.type}`} role="status">{message.text}</p>
      )}
    </div>
  );
}