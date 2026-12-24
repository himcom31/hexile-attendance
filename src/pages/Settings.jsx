import { useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL;
const emptyForm = { currentPassword: '', newPassword: '', confirmPassword: '' };

const styles = `
  .settings-page h1 { margin: 0 0 16px; }
  .settings-page .panel { background: #fff; border-radius: 10px; padding: 20px; max-width: 420px; }
  .settings-page h2 { margin: 0 0 12px; font-size: 1.1rem; }
  .settings-page form { display: grid; gap: 14px; }
  .settings-page label { display: grid; gap: 6px; font-weight: 600; font-size: 0.9rem; }
  .settings-page input { padding: 10px; font: inherit; border: 1px solid #9db3b0; border-radius: 6px; }
  .settings-page button { padding: 10px 16px; border: 0; border-radius: 6px; background: #123c3a; color: #fff; font: inherit; cursor: pointer; }
  .settings-page button:disabled { opacity: 0.6; cursor: default; }
  .settings-page .msg { margin: 12px 0 0; }
  .settings-page .error { color: #b3261e; }
  .settings-page .success { color: #1d6b3a; }
`;

export default function Settings() {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  function update(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (form.newPassword !== form.confirmPassword) {
      setMessage({ type: 'error', text: 'New password and confirm password do not match' });
      return;
    }

    setSaving(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(`${API_URL}/admin/password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({
          currentPassword: form.currentPassword,
          newPassword: form.newPassword,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.message);
      setForm(emptyForm);
      setMessage({ type: 'success', text: body.message });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="settings-page">
      <style>{styles}</style>
      <h1>Settings</h1>

      <section className="panel">
        <h2>Change password</h2>
        <form onSubmit={handleSubmit}>
          <label>
            Current password
            <input
              type="password"
              value={form.currentPassword}
              onChange={(e) => update('currentPassword', e.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          <label>
            New password (min 8 characters)
            <input
              type="password"
              minLength={8}
              value={form.newPassword}
              onChange={(e) => update('newPassword', e.target.value)}
              autoComplete="new-password"
              required
            />
          </label>
          <label>
            Confirm new password
            <input
              type="password"
              minLength={8}
              value={form.confirmPassword}
              onChange={(e) => update('confirmPassword', e.target.value)}
              autoComplete="new-password"
              required
            />
          </label>
          <button disabled={saving}>{saving ? 'Saving…' : 'Change password'}</button>
        </form>
        {message.text && (
          <p className={`msg ${message.type}`} role="status">{message.text}</p>
        )}
      </section>
    </div>
  );
}