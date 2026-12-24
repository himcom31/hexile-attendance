import { useEffect, useState } from 'react';
import EnrollQR from '../components/EnrollQR.jsx';

const API_URL = import.meta.env.VITE_API_URL;

const emptyForm = {
  employeeCode: '',
  name: '',
  phone: '',
  department: '',
  designation: '',
  joiningDate: '',
  status: 'active',
};

const fields = [
  { key: 'employeeCode', label: 'Employee ID', required: true },
  { key: 'name', label: 'Name', required: true },
  { key: 'phone', label: 'Phone (10 digits)', required: true, maxLength: 10 },
  { key: 'department', label: 'Department', list: 'department-list' },
  { key: 'designation', label: 'Designation' },
  { key: 'joiningDate', label: 'Joining date', type: 'date' },
];

const styles = `
  .employees-page h1 { margin: 0 0 16px; }
  .employees-page .panel { background: #fff; border-radius: 10px; padding: 20px; margin-bottom: 20px; }
  .employees-page .panel h2 { margin: 0 0 12px; font-size: 1.1rem; }
  .employees-page .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
  .employees-page label { display: grid; gap: 6px; font-weight: 600; font-size: 0.9rem; }
  .employees-page input, .employees-page select { padding: 10px; font: inherit; border: 1px solid #9db3b0; border-radius: 6px; }
  .employees-page .actions { display: flex; gap: 8px; margin-top: 14px; flex-wrap: wrap; }
  .employees-page button { padding: 10px 16px; border: 0; border-radius: 6px; background: #123c3a; color: #fff; font: inherit; cursor: pointer; }
  .employees-page button.secondary { background: #e4ecea; color: #152b2a; }
  .employees-page button.danger { background: #b3261e; }
  .employees-page button.small { padding: 6px 10px; font-size: 0.85rem; }
  .employees-page button:disabled { opacity: 0.6; cursor: default; }
  .employees-page .table-wrap { overflow-x: auto; background: #fff; border-radius: 10px; }
  .employees-page table { width: 100%; border-collapse: collapse; }
  .employees-page th, .employees-page td { padding: 10px 12px; border-bottom: 1px solid #ddd; text-align: left; white-space: nowrap; }
  .employees-page .row-actions { display: flex; gap: 6px; flex-wrap: wrap; }
  .employees-page .badge { padding: 3px 8px; border-radius: 999px; font-size: 0.85rem; }
  .employees-page .active { background: #d9f2e3; color: #1d6b3a; }
  .employees-page .inactive { background: #eee; color: #555; }
  .employees-page .error { color: #b3261e; }
  .employees-page .muted { color: #6b7d7b; }
`;

function authHeaders() {
  return { Authorization: `Bearer ${localStorage.getItem('token')}` };
}

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.message);
  return body;
}

export default function Employees() {
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [faceFor, setFaceFor] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadEmployees() {
    setLoading(true);
    try {
      setEmployees(await request('/admin/employees'));
      setError('');
    } catch (err) {
      setError(err.message || 'Unable to load employees');
    } finally {
      setLoading(false);
    }
  }

  async function loadDepartments() {
    try {
      setDepartments(await request('/admin/employees/departments'));
    } catch {
      // Suggestions na aayein to form chalta rahega
    }
  }

  useEffect(() => {
    loadEmployees();
    loadDepartments();
  }, []);

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function startEdit(emp) {
    setEditingId(emp.id);
    setError('');
    setForm({
      employeeCode: emp.employeeCode,
      name: emp.name,
      phone: emp.phone,
      department: emp.department || '',
      designation: emp.designation || '',
      joiningDate: emp.joiningDate || '',
      status: emp.status,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
    setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingId) {
        await request(`/admin/employees/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      } else {
        await request('/admin/employees', {
          method: 'POST',
          body: JSON.stringify({
            employeeCode: form.employeeCode,
            name: form.name,
            phone: form.phone,
            department: form.department,
            designation: form.designation,
            joiningDate: form.joiningDate,
          }),
        });
      }
      setForm(emptyForm);
      setEditingId(null);
      await Promise.all([loadEmployees(), loadDepartments()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(emp) {
    setError('');
    try {
      await request(`/admin/employees/${emp.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          employeeCode: emp.employeeCode,
          name: emp.name,
          phone: emp.phone,
          department: emp.department || '',
          designation: emp.designation || '',
          joiningDate: emp.joiningDate || '',
          status: emp.status === 'active' ? 'inactive' : 'active',
        }),
      });
      await loadEmployees();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="employees-page">
      <style>{styles}</style>
      <h1>Employees</h1>

      <section className="panel">
        <h2>{editingId ? 'Edit employee' : 'Add employee'}</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            {fields.map((f) => (
              <label key={f.key}>
                {f.label}
                <input
                  type={f.type || 'text'}
                  list={f.list}
                  value={form[f.key]}
                  maxLength={f.maxLength}
                  required={f.required}
                  onChange={(e) => updateField(f.key, e.target.value)}
                />
              </label>
            ))}
            {editingId && (
              <label>
                Status
                <select value={form.status} onChange={(e) => updateField('status', e.target.value)}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </label>
            )}
          </div>
          <datalist id="department-list">
            {departments.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
          <div className="actions">
            <button disabled={saving}>
              {saving ? 'Saving…' : editingId ? 'Update employee' : 'Add employee'}
            </button>
            {editingId && (
              <button type="button" className="secondary" onClick={cancelEdit}>
                Cancel
              </button>
            )}
          </div>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
      </section>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Phone</th>
              <th>Department</th>
              <th>Designation</th>
              <th>Joining</th>
              <th>Face</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan="9">Loading…</td></tr>
            )}
            {!loading && employees.length === 0 && (
              <tr><td colSpan="9">No employees added yet</td></tr>
            )}
            {!loading &&
              employees.map((emp) => (
                <tr key={emp.id}>
                  <td>{emp.employeeCode}</td>
                  <td>{emp.name}</td>
                  <td>{emp.phone}</td>
                  <td>{emp.department || '-'}</td>
                  <td>{emp.designation || '-'}</td>
                  <td>{emp.joiningDate || '-'}</td>
                  <td className={emp.hasFace ? '' : 'muted'}>
                    {emp.hasFace ? 'Registered' : 'Not registered'}
                  </td>
                  <td>
                    <span className={`badge ${emp.status}`}>{emp.status}</span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button className="small secondary" onClick={() => setFaceFor(emp)}>
                        {emp.hasFace ? 'Re-register face' : 'Register face'}
                      </button>
                      <button className="small secondary" onClick={() => startEdit(emp)}>
                        Edit
                      </button>
                      <button
                        className={`small ${emp.status === 'active' ? 'danger' : ''}`}
                        onClick={() => toggleStatus(emp)}
                      >
                        {emp.status === 'active' ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {faceFor && (
        <EnrollQR
          employee={faceFor}
          onClose={() => setFaceFor(null)}
          onSaved={() => {
            setFaceFor(null);
            loadEmployees();
          }}
        />
      )}
    </div>
  );
}